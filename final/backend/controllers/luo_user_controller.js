/**
 * luoyabo | 409 | 2026-12-10 | DeepSeek-V4.1-Flash
 * 登录用户接口：收藏、我的游记、发布游记、评论、资料修改
 */
const { luoPool } = require('../config/luo_db');
const { ok, fail, wrap } = require('../middleware/luo_auth');

/* ---------------- 收藏 ---------------- */
const myFavorites = wrap(async (req, res) => {
    const [rows] = await luoPool.query(
        `SELECT f.luo_id AS fav_id, f.luo_created_at AS fav_at,
                g.luo_id, g.luo_title, g.luo_cover, g.luo_days, g.luo_cost, g.luo_likes,
                d.luo_name AS luo_dest
           FROM luo_favorite f
           JOIN luo_guide g ON g.luo_id = f.luo_guide_id
           LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
          WHERE f.luo_user_id = ? ORDER BY f.luo_id DESC`, [req.luoUser.id]);
    ok(res, { total: rows.length, list: rows });
});

const favAdd = wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return fail(res, 'id 不合法');
    const [g] = await luoPool.query('SELECT luo_id FROM luo_guide WHERE luo_id = ?', [id]);
    if (!g.length) return fail(res, '攻略不存在', 4004);

    await luoPool.query(
        'INSERT IGNORE INTO luo_favorite (luo_user_id, luo_guide_id) VALUES (?, ?)',
        [req.luoUser.id, id]);

    const [[c]] = await luoPool.query(
        'SELECT COUNT(*) AS n FROM luo_favorite WHERE luo_guide_id = ?', [id]);
    ok(res, { favorited: true, total: c.n }, '已收藏');
});

const favRemove = wrap(async (req, res) => {
    const id = Number(req.params.id);
    await luoPool.query(
        'DELETE FROM luo_favorite WHERE luo_user_id = ? AND luo_guide_id = ?',
        [req.luoUser.id, id]);
    const [[c]] = await luoPool.query(
        'SELECT COUNT(*) AS n FROM luo_favorite WHERE luo_guide_id = ?', [id]);
    ok(res, { favorited: false, total: c.n }, '已取消收藏');
});

/* 详情页查询当前用户是否收藏 */
const favState = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const [[mine]] = await luoPool.query(
        'SELECT 1 AS ok FROM luo_favorite WHERE luo_user_id = ? AND luo_guide_id = ?',
        [req.luoUser.id, id]);
    const [[c]] = await luoPool.query(
        'SELECT COUNT(*) AS n FROM luo_favorite WHERE luo_guide_id = ?', [id]);
    ok(res, { favorited: !!mine, total: c.n });
});

/* ---------------- 我的游记 ---------------- */
const myGuides = wrap(async (req, res) => {
    const [rows] = await luoPool.query(
        `SELECT g.luo_id, g.luo_title, g.luo_cover, g.luo_summary, g.luo_days, g.luo_cost,
                g.luo_likes, g.luo_views, g.luo_created_at, d.luo_name AS luo_dest,
                (SELECT COUNT(*) FROM luo_comment c WHERE c.luo_guide_id = g.luo_id) AS luo_comments
           FROM luo_guide g LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
          WHERE g.luo_user_id = ? ORDER BY g.luo_id DESC`, [req.luoUser.id]);
    ok(res, { total: rows.length, list: rows });
});

const createGuide = wrap(async (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const destId = Number(b.destId) || 0;
    const content = String(b.content || '').trim();
    const summary = String(b.summary || '').trim();
    const cover = String(b.cover || 'cover1.jpg').trim();
    const days = Math.min(60, Math.max(1, Number(b.days) || 3));
    const cost = Math.max(0, Number(b.cost) || 0);

    if (title.length < 4 || title.length > 80) return fail(res, '标题 4-80 字');
    if (!destId) return fail(res, '请选择目的地');
    if (content.length < 30) return fail(res, '正文至少 30 字');

    const [d] = await luoPool.query('SELECT luo_id FROM luo_destination WHERE luo_id = ?', [destId]);
    if (!d.length) return fail(res, '目的地不存在', 4004);

    const [r] = await luoPool.query(
        `INSERT INTO luo_guide (luo_title, luo_dest_id, luo_user_id, luo_cover, luo_summary,
                                luo_content, luo_days, luo_cost, luo_likes, luo_views)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        [title, destId, req.luoUser.id, cover, summary || content.slice(0, 90),
         content, days, cost]);

    ok(res, { id: r.insertId }, '发布成功');
});

const removeMyGuide = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const [[g]] = await luoPool.query(
        'SELECT luo_user_id FROM luo_guide WHERE luo_id = ?', [id]);
    if (!g) return fail(res, '攻略不存在', 4004);
    if (g.luo_user_id !== req.luoUser.id && req.luoUser.role !== 'admin') {
        return fail(res, '只能删除自己发布的游记', 4030);
    }
    const conn = await luoPool.getConnection();
    try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM luo_comment WHERE luo_guide_id = ?', [id]);
        await conn.query('DELETE FROM luo_favorite WHERE luo_guide_id = ?', [id]);
        await conn.query('DELETE FROM luo_guide WHERE luo_id = ?', [id]);
        await conn.commit();
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
    ok(res, { deleted: true }, '已删除');
});

/* ---------------- 评论 ---------------- */
const addComment = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const content = String((req.body || {}).content || '').trim();
    const stars = Math.min(5, Math.max(1, Number((req.body || {}).stars) || 5));

    if (!id) return fail(res, 'id 不合法');
    if (content.length < 2) return fail(res, '评论至少 2 个字');
    if (content.length > 300) return fail(res, '评论最多 300 字');

    const [g] = await luoPool.query('SELECT luo_id FROM luo_guide WHERE luo_id = ?', [id]);
    if (!g.length) return fail(res, '攻略不存在', 4004);

    const [r] = await luoPool.query(
        'INSERT INTO luo_comment (luo_guide_id, luo_user_id, luo_content, luo_stars) VALUES (?, ?, ?, ?)',
        [id, req.luoUser.id, content, stars]);

    ok(res, {
        id: r.insertId,
        luo_content: content,
        luo_stars: stars,
        luo_nickname: req.luoUser.nickname || req.luoUser.username,
        luo_created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
    }, '评论成功');
});

/* ---------------- 资料 ---------------- */
const updateMe = wrap(async (req, res) => {
    const nickname = String((req.body || {}).nickname || '').trim();
    if (nickname.length < 2 || nickname.length > 16) return fail(res, '昵称 2-16 个字');

    await luoPool.query('UPDATE luo_user SET luo_nickname = ? WHERE luo_id = ?',
        [nickname, req.luoUser.id]);

    ok(res, { id: req.luoUser.id, username: req.luoUser.username, nickname, role: req.luoUser.role }, '已保存');
});

/* ---------------- 我的统计 ---------------- */
const myStats = wrap(async (req, res) => {
    const uid = req.luoUser.id;
    const [[g]] = await luoPool.query('SELECT COUNT(*) AS n FROM luo_guide WHERE luo_user_id = ?', [uid]);
    const [[f]] = await luoPool.query('SELECT COUNT(*) AS n FROM luo_favorite WHERE luo_user_id = ?', [uid]);
    const [[c]] = await luoPool.query('SELECT COUNT(*) AS n FROM luo_comment WHERE luo_user_id = ?', [uid]);
    const [[l]] = await luoPool.query(
        'SELECT COALESCE(SUM(g.luo_likes),0) AS n FROM luo_guide g WHERE g.luo_user_id = ?', [uid]);
    ok(res, { guides: g.n, favorites: f.n, comments: c.n, likes: Number(l.n) });
});

module.exports = {
    myFavorites, favAdd, favRemove, favState,
    myGuides, createGuide, removeMyGuide,
    addComment, updateMe, myStats
};

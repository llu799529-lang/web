/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 后台接口：攻略 / 目的地 / 用户 的增删改查 + 仪表盘统计（全部需登录）
 */
const crypto = require('crypto');
const { luoPool } = require('../config/luo_db');
const { ok, fail, wrap } = require('../middleware/luo_auth');

/* 与前台注册同一套 scrypt 加盐规则 */
function hashPwd(pwd) {
    const salt = crypto.randomBytes(16).toString('hex');
    return salt + ':' + crypto.scryptSync(pwd, salt, 32).toString('hex');
}

/* ---------- 仪表盘 ---------- */
const stats = wrap(async (req, res) => {
    const [[c]] = await luoPool.query(
        `SELECT (SELECT COUNT(*) FROM luo_guide) guides,
                (SELECT COUNT(*) FROM luo_destination) dests,
                (SELECT COUNT(*) FROM luo_user) users,
                (SELECT COUNT(*) FROM luo_comment) comments,
                (SELECT IFNULL(SUM(luo_views),0) FROM luo_guide) views,
                (SELECT IFNULL(SUM(luo_likes),0) FROM luo_guide) likes`);

    const [byDest] = await luoPool.query(
        `SELECT d.luo_name AS name, COUNT(g.luo_id) AS value
           FROM luo_destination d LEFT JOIN luo_guide g ON g.luo_dest_id = d.luo_id
          GROUP BY d.luo_id ORDER BY value DESC`);

    const [byDays] = await luoPool.query(
        `SELECT DATE_FORMAT(luo_created_at, '%m-%d') AS day, COUNT(*) AS value
           FROM luo_guide GROUP BY DATE_FORMAT(luo_created_at, '%m-%d'), DATE(luo_created_at)
          ORDER BY DATE(luo_created_at)`);

    const [byLength] = await luoPool.query(
        `SELECT CONCAT(luo_days, ' 天') AS day, COUNT(*) AS value
           FROM luo_guide GROUP BY luo_days ORDER BY luo_days`);

    const [top] = await luoPool.query(
        `SELECT luo_title AS title, luo_views AS views, luo_likes AS likes
           FROM luo_guide ORDER BY luo_views DESC LIMIT 5`);

    ok(res, { cards: c, byDest, byDays, byLength, top });
});

/* ---------- 攻略 ---------- */
const listGuides = wrap(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(50, Number(req.query.size) || 8);
    const kw = String(req.query.kw || '').trim();
    const where = kw ? 'WHERE g.luo_title LIKE ?' : '';
    const params = kw ? [`%${kw}%`] : [];

    const [[cnt]] = await luoPool.query(`SELECT COUNT(*) AS total FROM luo_guide g ${where}`, params);
    const [rows] = await luoPool.query(
        `SELECT g.luo_id, g.luo_title, g.luo_cover, g.luo_days, g.luo_cost, g.luo_likes, g.luo_views,
                g.luo_dest_id, g.luo_created_at, d.luo_name AS luo_dest
           FROM luo_guide g LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
           ${where} ORDER BY g.luo_id DESC LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]);
    ok(res, { total: cnt.total, page, size, list: rows });
});

const createGuide = wrap(async (req, res) => {
    const b = req.body || {};
    if (!b.title || !b.destId) return fail(res, '标题与目的地必填');
    const [r] = await luoPool.query(
        `INSERT INTO luo_guide (luo_title, luo_dest_id, luo_user_id, luo_cover, luo_summary, luo_content, luo_days, luo_cost)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.title, b.destId, req.luoUser.id, b.cover || 'snow-mountain.jpg', b.summary || '', b.content || '', b.days || 3, b.cost || 0]);
    ok(res, { id: r.insertId }, '已新增');
});

const updateGuide = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    const [r] = await luoPool.query(
        `UPDATE luo_guide SET luo_title = ?, luo_dest_id = ?, luo_summary = ?, luo_content = ?,
                luo_days = ?, luo_cost = ?, luo_cover = ? WHERE luo_id = ?`,
        [b.title, b.destId, b.summary || '', b.content || '', b.days || 3, b.cost || 0, b.cover || 'snow-mountain.jpg', id]);
    if (!r.affectedRows) return fail(res, '攻略不存在', 4004);
    ok(res, { id }, '已保存');
});

const removeGuide = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const conn = await luoPool.getConnection();
    try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM luo_comment WHERE luo_guide_id = ?', [id]);
        await conn.query('DELETE FROM luo_favorite WHERE luo_guide_id = ?', [id]);
        const [r] = await conn.query('DELETE FROM luo_guide WHERE luo_id = ?', [id]);
        if (!r.affectedRows) {
            await conn.rollback();
            return fail(res, '攻略不存在', 4004);
        }
        await conn.commit();
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
    ok(res, { id }, '已删除');
});

/* ---------- 目的地 ---------- */
const listDests = wrap(async (req, res) => {
    const kw = String(req.query.kw || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(100, Number(req.query.size) || 8);
    const where = kw ? 'WHERE d.luo_name LIKE ?' : '';
    const params = kw ? [`%${kw}%`] : [];

    const [[cnt]] = await luoPool.query(
        `SELECT COUNT(*) AS total FROM luo_destination d ${where}`, params);

    const [rows] = await luoPool.query(
        `SELECT d.*, (SELECT COUNT(*) FROM luo_guide g WHERE g.luo_dest_id = d.luo_id) AS luo_guides
           FROM luo_destination d ${where} ORDER BY d.luo_heat DESC LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]);

    ok(res, { total: cnt.total, page, size, list: rows });
});

const createDest = wrap(async (req, res) => {
    const b = req.body || {};
    if (!b.name) return fail(res, '名称必填');
    const [r] = await luoPool.query(
        `INSERT INTO luo_destination (luo_name, luo_region, luo_country, luo_tagline, luo_cover, luo_season, luo_days, luo_heat, luo_intro)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.name, b.region || '国内', b.country || '', b.tagline || '', b.cover || 'snow-mountain.jpg',
            b.season || '', b.days || 3, b.heat || 0, b.intro || '']);
    ok(res, { id: r.insertId }, '已新增');
});

const updateDest = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    const [r] = await luoPool.query(
        `UPDATE luo_destination SET luo_name = ?, luo_region = ?, luo_country = ?, luo_tagline = ?,
                luo_cover = ?, luo_season = ?, luo_days = ?, luo_heat = ?, luo_intro = ? WHERE luo_id = ?`,
        [b.name, b.region || '国内', b.country || '', b.tagline || '', b.cover || 'snow-mountain.jpg',
            b.season || '', b.days || 3, b.heat || 0, b.intro || '', id]);
    if (!r.affectedRows) return fail(res, '目的地不存在', 4004);
    ok(res, { id }, '已保存');
});

const removeDest = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const [[used]] = await luoPool.query('SELECT COUNT(*) AS n FROM luo_guide WHERE luo_dest_id = ?', [id]);
    if (used.n > 0) return fail(res, '该目的地下还有攻略，不能删除');
    await luoPool.query('DELETE FROM luo_destination WHERE luo_id = ?', [id]);
    ok(res, { id }, '已删除');
});

/* ---------- 用户 ---------- */
const listUsers = wrap(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(50, Number(req.query.size) || 8);
    const kw = String(req.query.kw || '').trim();
    const where = kw ? 'WHERE luo_username LIKE ? OR luo_nickname LIKE ?' : '';
    const params = kw ? [`%${kw}%`, `%${kw}%`] : [];

    const [[cnt]] = await luoPool.query(`SELECT COUNT(*) AS total FROM luo_user ${where}`, params);
    const [rows] = await luoPool.query(
        `SELECT luo_id, luo_username, luo_nickname, luo_role, luo_created_at FROM luo_user
         ${where} ORDER BY luo_id ASC LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]);
    ok(res, { total: cnt.total, page, size, list: rows });
});

const createUser = wrap(async (req, res) => {
    const b = req.body || {};
    if (!/^[a-zA-Z][a-zA-Z0-9_]{3,19}$/.test(String(b.username || ''))) {
        return fail(res, '用户名需 4-20 位，字母开头');
    }
    if (String(b.password || '').length < 6) return fail(res, '密码至少 6 位');

    const [has] = await luoPool.query('SELECT luo_id FROM luo_user WHERE luo_username = ?', [b.username]);
    if (has.length) return fail(res, '用户名已存在', 4009);

    const [r] = await luoPool.query(
        'INSERT INTO luo_user (luo_username, luo_nickname, luo_password, luo_role) VALUES (?, ?, ?, ?)',
        [b.username, String(b.nickname || b.username).slice(0, 32), hashPwd(b.password),
         b.role === 'admin' ? 'admin' : 'user']);
    ok(res, { id: r.insertId }, '已新增');
});

const updateUser = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    const [r] = await luoPool.query(
        'UPDATE luo_user SET luo_nickname = ?, luo_role = ? WHERE luo_id = ?',
        [b.nickname || '', b.role === 'admin' ? 'admin' : 'user', id]);
    if (!r.affectedRows) return fail(res, '用户不存在', 4004);
    ok(res, { id }, '已保存');
});

const removeUser = wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.luoUser.id) return fail(res, '不能删除当前登录账号');
    const [[used]] = await luoPool.query('SELECT COUNT(*) AS n FROM luo_guide WHERE luo_user_id = ?', [id]);
    if (used.n > 0) return fail(res, '该用户还有攻略，不能删除');
    await luoPool.query('DELETE FROM luo_user WHERE luo_id = ?', [id]);
    ok(res, { id }, '已删除');
});

/* ---------- 评论 ---------- */
const listComments = wrap(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(50, Number(req.query.size) || 8);
    const kw = String(req.query.kw || '').trim();
    const where = kw ? 'WHERE (c.luo_content LIKE ? OR g.luo_title LIKE ? OR u.luo_nickname LIKE ?)' : '';
    const params = kw ? [`%${kw}%`, `%${kw}%`, `%${kw}%`] : [];

    const [[cnt]] = await luoPool.query(
        `SELECT COUNT(*) AS total FROM luo_comment c
           LEFT JOIN luo_guide g ON g.luo_id = c.luo_guide_id
           LEFT JOIN luo_user u ON u.luo_id = c.luo_user_id ${where}`, params);

    const [rows] = await luoPool.query(
        `SELECT c.luo_id, c.luo_guide_id, c.luo_user_id, c.luo_content, c.luo_stars, c.luo_created_at,
                g.luo_title, u.luo_nickname, u.luo_username
           FROM luo_comment c
           LEFT JOIN luo_guide g ON g.luo_id = c.luo_guide_id
           LEFT JOIN luo_user u ON u.luo_id = c.luo_user_id
           ${where} ORDER BY c.luo_id DESC LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]);

    ok(res, { total: cnt.total, page, size, list: rows });
});

const createComment = wrap(async (req, res) => {
    const b = req.body || {};
    const content = String(b.content || '').trim();
    if (!b.guideId) return fail(res, '请选择游记');
    if (content.length < 2) return fail(res, '评论至少 2 个字');
    const [r] = await luoPool.query(
        'INSERT INTO luo_comment (luo_guide_id, luo_user_id, luo_content, luo_stars) VALUES (?, ?, ?, ?)',
        [b.guideId, req.luoUser.id, content, Math.min(5, Math.max(1, Number(b.stars) || 5))]);
    ok(res, { id: r.insertId }, '已添加');
});

const updateComment = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    const content = String(b.content || '').trim();
    if (content.length < 2) return fail(res, '评论至少 2 个字');
    const [r] = await luoPool.query(
        'UPDATE luo_comment SET luo_content = ?, luo_stars = ? WHERE luo_id = ?',
        [content, Math.min(5, Math.max(1, Number(b.stars) || 5)), id]);
    if (!r.affectedRows) return fail(res, '评论不存在', 4004);
    ok(res, { id }, '已保存');
});

const removeComment = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const [r] = await luoPool.query('DELETE FROM luo_comment WHERE luo_id = ?', [id]);
    if (!r.affectedRows) return fail(res, '评论不存在', 4004);
    ok(res, { id }, '已删除');
});

module.exports = {
    stats,
    listGuides, createGuide, updateGuide, removeGuide,
    listDests, createDest, updateDest, removeDest,
    listUsers, createUser, updateUser, removeUser,
    listComments, createComment, updateComment, removeComment
};

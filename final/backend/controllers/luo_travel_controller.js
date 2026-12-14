/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 前台内容接口：攻略列表 / 详情 / 搜索 / 目的地 / 点赞
 */
const { luoPool } = require('../config/luo_db');
const { ok, fail, wrap } = require('../middleware/luo_auth');

/* 简易防刷：同一来源浏览/点赞同一篇，24h 内只计一次（内存表，重启清零） */
const seen = new Map();
function once(key, ttl) {
    const now = Date.now();
    const old = seen.get(key);
    if (old && now - old < ttl) return false;
    seen.set(key, now);
    if (seen.size > 5000) {
        for (const [k, t] of seen) if (now - t > ttl) seen.delete(k);
    }
    return true;
}
function srcKey(req) {
    return (req.luoUser ? 'u' + req.luoUser.id : 'ip:' + (req.ip || '').replace(/^::ffff:/, ''));
}

const GUIDE_FIELDS = `g.luo_id, g.luo_title, g.luo_cover, g.luo_summary, g.luo_days, g.luo_cost,
                      g.luo_likes, g.luo_views, g.luo_created_at,
                      d.luo_name AS luo_dest, d.luo_region, u.luo_nickname AS luo_author`;

const listGuides = wrap(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(30, Number(req.query.size) || 9);
    const dest = String(req.query.dest || '').trim();
    const kw = String(req.query.kw || '').trim();
    /* 排序：默认按热度，new 按最新发布 */
    const order = String(req.query.sort || 'likes') === 'new'
        ? 'g.luo_id DESC'
        : 'g.luo_likes DESC';

    const where = [];
    const params = [];
    if (dest && dest !== '全部') { where.push('d.luo_name = ?'); params.push(dest); }
    if (kw) { where.push('(g.luo_title LIKE ? OR g.luo_summary LIKE ?)'); params.push(`%${kw}%`, `%${kw}%`); }
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const [[cnt]] = await luoPool.query(
        `SELECT COUNT(*) AS total FROM luo_guide g LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id ${w}`, params);

    const [rows] = await luoPool.query(
        `SELECT ${GUIDE_FIELDS} FROM luo_guide g
           LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
           LEFT JOIN luo_user u ON u.luo_id = g.luo_user_id
           ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]);

    ok(res, { total: cnt.total, page, size, list: rows });
});

const guideDetail = wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return fail(res, 'id 不合法');

    const [rows] = await luoPool.query(
        `SELECT g.*, d.luo_name AS luo_dest, d.luo_region, d.luo_season, d.luo_tagline,
                u.luo_nickname AS luo_author
           FROM luo_guide g
           LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
           LEFT JOIN luo_user u ON u.luo_id = g.luo_user_id
          WHERE g.luo_id = ?`, [id]);
    if (!rows.length) return fail(res, '攻略不存在', 4004);

    const [comments] = await luoPool.query(
        `SELECT c.luo_id, c.luo_content, c.luo_stars, c.luo_created_at, u.luo_nickname
           FROM luo_comment c LEFT JOIN luo_user u ON u.luo_id = c.luo_user_id
          WHERE c.luo_guide_id = ? ORDER BY c.luo_id DESC LIMIT 10`, [id]);

    const [related] = await luoPool.query(
        `SELECT g.luo_id, g.luo_title, g.luo_cover, g.luo_days, g.luo_cost, g.luo_likes
           FROM luo_guide g
          WHERE g.luo_dest_id = (SELECT luo_dest_id FROM luo_guide WHERE luo_id = ?) AND g.luo_id <> ?
          ORDER BY g.luo_likes DESC LIMIT 3`, [id, id]);

    /* 同一来源 30 分钟内只计一次浏览，刷新不再污染数据 */
    if (once('v:' + srcKey(req) + ':' + id, 30 * 60 * 1000)) {
        await luoPool.query('UPDATE luo_guide SET luo_views = luo_views + 1 WHERE luo_id = ?', [id]);
        rows[0].luo_views = Number(rows[0].luo_views || 0) + 1;
    }
    ok(res, { guide: rows[0], comments, related });
});

const searchGuides = wrap(async (req, res) => {
    const kw = String(req.query.kw || '').trim();
    if (!kw) return ok(res, { kw, total: 0, list: [] });
    const [rows] = await luoPool.query(
        `SELECT ${GUIDE_FIELDS} FROM luo_guide g
           LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
           LEFT JOIN luo_user u ON u.luo_id = g.luo_user_id
          WHERE g.luo_title LIKE ? OR g.luo_summary LIKE ? OR d.luo_name LIKE ?
          ORDER BY g.luo_likes DESC LIMIT 20`,
        [`%${kw}%`, `%${kw}%`, `%${kw}%`]);
    ok(res, { kw, total: rows.length, list: rows });
});

const listDests = wrap(async (req, res) => {
    const [rows] = await luoPool.query(
        `SELECT d.*, (SELECT COUNT(*) FROM luo_guide g WHERE g.luo_dest_id = d.luo_id) AS luo_guides
           FROM luo_destination d ORDER BY d.luo_heat DESC`);
    ok(res, rows);
});

const destDetail = wrap(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await luoPool.query('SELECT * FROM luo_destination WHERE luo_id = ?', [id]);
    if (!rows.length) return fail(res, '目的地不存在', 4004);
    const [guides] = await luoPool.query(
        `SELECT g.luo_id, g.luo_title, g.luo_cover, g.luo_days, g.luo_cost, g.luo_likes,
                u.luo_nickname AS luo_author
           FROM luo_guide g LEFT JOIN luo_user u ON u.luo_id = g.luo_user_id
          WHERE g.luo_dest_id = ? ORDER BY g.luo_likes DESC`, [id]);
    ok(res, { dest: rows[0], guides });
});

const likeGuide = wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return fail(res, 'id 不合法');

    /* 同一来源 24h 内只能顶一次 */
    const fresh = once('l:' + srcKey(req) + ':' + id, 24 * 3600 * 1000);
    if (fresh) {
        await luoPool.query('UPDATE luo_guide SET luo_likes = luo_likes + 1 WHERE luo_id = ?', [id]);
    }
    const [[row]] = await luoPool.query('SELECT luo_likes FROM luo_guide WHERE luo_id = ?', [id]);
    ok(res, { likes: row ? row.luo_likes : 0, counted: fresh }, fresh ? '顶成功' : '今天已经顶过了');
});

module.exports = { listGuides, guideDetail, searchGuides, listDests, destDetail, likeGuide };

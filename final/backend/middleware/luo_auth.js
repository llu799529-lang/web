/**
 * luoyabo | 409 | 2026-12-03 | DeepSeek-V4.1-Flash
 * 统一响应 + 鉴权中间件（HMAC 签名 token，无第三方 jwt 库）
 */
const crypto = require('crypto');
const SECRET = process.env.JWT_SECRET || 'luo_shiguang_409';

/* 同时输出 msg（AGENTS.md 约定）与 message（历史前端在用），两边都兼容 */
function ok(res, data, message) {
    var m = message || 'ok';
    return res.json({ code: 0, msg: m, message: m, data: data === undefined ? {} : data });
}
function fail(res, message, code) {
    var m = message || '请求失败';
    return res.json({ code: code || 4001, msg: m, message: m, data: null });
}
function wrap(fn) {
    return async (req, res) => {
        try { await fn(req, res); }
        catch (e) { console.error('[luo]', req.method, req.originalUrl, e.message); fail(res, e.message, 5000); }
    };
}

function sign(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
    return `${body}.${sig}`;
}

function verify(token) {
    if (!token || token.indexOf('.') < 0) return null;
    const [body, sig] = token.split('.');
    const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
    if (sig !== expect) return null;
    try {
        const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        if (data.exp && Date.now() > data.exp) return null;
        return data;
    } catch { return null; }
}

/* 必须登录，未登录返回 401 */
function requireAuth(req, res, next) {
    const raw = req.headers.authorization || '';
    const token = raw.startsWith('Bearer ') ? raw.slice(7) : '';
    const user = verify(token);
    if (!user) return res.status(401).json({ code: 401, message: '未登录或登录已过期', data: null });
    req.luoUser = user;
    next();
}

/* 必须是管理员 */
function requireAdmin(req, res, next) {
    if (!req.luoUser || req.luoUser.role !== 'admin') {
        return res.status(403).json({ code: 403, message: '无权限', data: null });
    }
    next();
}

module.exports = { ok, fail, wrap, sign, verify, requireAuth, requireAdmin };

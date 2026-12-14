/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 登录 / 注册 / 当前用户（scrypt 加盐，token 为 HMAC 签名）
 */
const crypto = require('crypto');
const { luoPool } = require('../config/luo_db');
const { ok, fail, wrap, sign } = require('../middleware/luo_auth');

function hashPwd(pwd) {
    const salt = crypto.randomBytes(16).toString('hex');
    return `${salt}:${crypto.scryptSync(pwd, salt, 32).toString('hex')}`;
}
function checkPwd(pwd, stored) {
    const [salt, hash] = String(stored || '').split(':');
    if (!salt || !hash) return false;
    const test = crypto.scryptSync(pwd, salt, 32).toString('hex');
    try { return crypto.timingSafeEqual(Buffer.from(test, 'hex'), Buffer.from(hash, 'hex')); }
    catch { return false; }
}

const register = wrap(async (req, res) => {
    const { username, nickname, password } = req.body || {};
    if (!/^[a-zA-Z][a-zA-Z0-9_]{3,19}$/.test(String(username || ''))) {
        return fail(res, '用户名需 4-20 位，字母开头，仅字母数字下划线');
    }
    if (String(password || '').length < 6) return fail(res, '密码至少 6 位');

    const [exists] = await luoPool.query('SELECT luo_id FROM luo_user WHERE luo_username = ?', [username]);
    if (exists.length) return fail(res, '用户名已存在', 4009);

    const [r] = await luoPool.query(
        'INSERT INTO luo_user (luo_username, luo_nickname, luo_password, luo_role) VALUES (?, ?, ?, ?)',
        [username, String(nickname || username).slice(0, 32), hashPwd(password), 'user']);

    const user = { id: r.insertId, username, nickname: nickname || username, role: 'user' };
    ok(res, { token: sign({ ...user, exp: Date.now() + 7 * 864e5 }), user }, '注册成功');
});

const login = wrap(async (req, res) => {
    const { username, password } = req.body || {};
    const [rows] = await luoPool.query(
        'SELECT luo_id, luo_username, luo_nickname, luo_password, luo_role FROM luo_user WHERE luo_username = ?',
        [username]);
    if (!rows.length || !checkPwd(String(password || ''), rows[0].luo_password)) {
        return fail(res, '用户名或密码错误', 4003);
    }
    const row = rows[0];
    const user = { id: row.luo_id, username: row.luo_username, nickname: row.luo_nickname, role: row.luo_role };
    ok(res, { token: sign({ ...user, exp: Date.now() + 7 * 864e5 }), user }, '登录成功');
});

const me = wrap(async (req, res) => ok(res, { user: req.luoUser }));

module.exports = { register, login, me };

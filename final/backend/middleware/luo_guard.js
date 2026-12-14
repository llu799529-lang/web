/**
 * luoyabo | 409 | 2026-12-10 | DeepSeek-V4.1-Flash
 * 零依赖中间件：安全响应头 / gzip / 接口限流 / 静态资源缓存
 */
const zlib = require('zlib');

/* ---------- 1. 安全头 ---------- */
function luoHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(self), camera=()');
    res.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "img-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
        "script-src 'self' 'unsafe-inline'",
        "font-src 'self' data:",
        "connect-src 'self'",
        "media-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'"
    ].join('; '));
    next();
}

/* ---------- 2. gzip：只压接口 JSON（一次性缓冲，不碰静态流） ---------- */
function luoGzip(req, res, next) {
    const ae = String(req.headers['accept-encoding'] || '');
    if (!ae.includes('gzip')) return next();

    const rawJson = res.json.bind(res);

    res.json = function (body) {
        try {
            const str = JSON.stringify(body);
            if (str.length < 900) return rawJson(body);
            const buf = zlib.gzipSync(Buffer.from(str, 'utf8'), { level: 6 });
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Vary', 'Accept-Encoding');
            return res.end(buf);
        } catch (e) {
            return rawJson(body);
        }
    };
    next();
}

/* ---------- 3. 接口限流（内存计数，1 分钟窗口） ---------- */
const bucket = new Map();

function luoLimit(req, res, next) {
    if (!req.path.startsWith('/api/')) return next();

    const key = (req.ip || 'x').replace(/^::ffff:/, '');
    const now = Date.now();
    const rec = bucket.get(key);

    if (!rec || now - rec.t0 > 60000) {
        bucket.set(key, { t0: now, n: 1 });
        if (bucket.size > 3000) {
            for (const [k, v] of bucket) if (now - v.t0 > 60000) bucket.delete(k);
        }
        return next();
    }

    rec.n++;
    if (rec.n > 180) {
        res.setHeader('Retry-After', '60');
        return res.status(429).json({ code: 4290, msg: '请求太频繁，请稍后再试', message: '请求太频繁，请稍后再试', data: null });
    }
    next();
}

/* ---------- 4. 静态资源缓存 ---------- */
function luoCache(req, res, next) {
    const p = req.path;
    if (/\.(png|jpe?g|webp|gif|svg|woff2?|ttf)$/i.test(p)) {
        res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    } else if (/\.(css|js)$/i.test(p)) {
        res.setHeader('Cache-Control', 'public, max-age=3600');
    } else if (/\.html?$/i.test(p) || p === '/') {
        res.setHeader('Cache-Control', 'no-cache');
    }
    next();
}

module.exports = { luoHeaders, luoGzip, luoLimit, luoCache };

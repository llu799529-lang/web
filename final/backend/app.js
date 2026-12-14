/**
 * luoyabo | 409 | 2026-12-03 | DeepSeek-V4.1-Flash
 * 入口：Express 托管 frontend/，接口 /api，端口 409
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const api = require('./routes/luo_api');
const guard = require('./middleware/luo_guard');
const app = express();
const PORT = Number(process.env.PORT || 409);

/* 允许跨域但仍给出安全头、gzip、限流与静态缓存 */
app.use(guard.luoHeaders);
app.use('/api', guard.luoGzip);
app.use(guard.luoCache);
app.use(cors({ origin: '*' }));
/* 图片走 base64 直传，上限放宽到 12MB */
app.use(express.json({ limit: '12mb' }));

app.use((req, res, next) => {
    const t0 = Date.now();
    req.luoId = Math.random().toString(36).slice(2, 8);
    res.setHeader('X-Request-Id', req.luoId);
    res.on('finish', () => {
        const ms = Date.now() - t0;
        const line = `[luo] ${req.luoId} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`;
        if (ms > 500) console.warn(line + '  ← 慢请求');
        else console.log(line);
    });
    next();
});

/* 接口限流挂在 /api 之前 */
app.use('/api', guard.luoLimit);

app.use('/api', api);

const fe = path.join(__dirname, '..', 'frontend');
app.use(express.static(fe));
app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(fe, 'index.html')));

app.use((req, res) => res.status(404).json({ code: 4004, message: '接口不存在', data: null }));
app.use((err, req, res, next) => {
    console.error('[luo] 未捕获', err);
    res.status(500).json({ code: 5000, message: '服务器内部错误', data: null });
});

app.listen(PORT, () => {
    console.log(`[luo] 马蜂窝 · 旅行攻略社区已启动 http://localhost:${PORT}`);
});

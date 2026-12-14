/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 大模型能力：为游记生成一段「AI 速读」摘要
 * 密钥只从 backend/.env 读取，前端永远拿不到 Key。
 */
const { luoPool } = require('../config/luo_db');
const { ok, fail, wrap } = require('../middleware/luo_auth');

const API_KEY = process.env.LLM_API_KEY || '';
const BASE_URL = (process.env.LLM_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, '');
const MODEL = process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';
/* 识图用视觉模型，语音用 SenseVoice 转写，播报用 CosyVoice 合成 */
const MODEL_VISION = process.env.LLM_VISION_MODEL || 'Qwen/Qwen3-VL-8B-Instruct';
const MODEL_ASR = process.env.LLM_ASR_MODEL || 'FunAudioLLM/SenseVoiceSmall';
const MODEL_TTS = process.env.LLM_TTS_MODEL || 'FunAudioLLM/CosyVoice2-0.5B';
const VOICE_TTS = process.env.LLM_TTS_VOICE || 'FunAudioLLM/CosyVoice2-0.5B:alex';

/* 同一篇只调用一次，避免重复消耗 token */
const cache = new Map();

const guideSummary = wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return fail(res, 'id 不合法');

    if (cache.has(id)) {
        return ok(res, { summary: cache.get(id), cached: true, model: MODEL });
    }

    const [rows] = await luoPool.query(
        `SELECT g.luo_title, g.luo_summary, g.luo_content, g.luo_days, g.luo_cost,
                d.luo_name AS luo_dest, d.luo_season, u.luo_nickname AS luo_author
           FROM luo_guide g
           LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
           LEFT JOIN luo_user u ON u.luo_id = g.luo_user_id
          WHERE g.luo_id = ?`, [id]);
    if (!rows.length) return fail(res, '攻略不存在', 4004);

    if (!API_KEY) return fail(res, '未配置大模型密钥', 5001);

    const g = rows[0];
    const body = String(g.luo_content || '').replace(/\s+/g, ' ').slice(0, 1600);

    const sys = '你是旅游攻略编辑。阅读游记后写一段 90-130 字的中文导读，'
        + '要求：先一句话点明适合谁、几天、花多少钱，再概括两到三个最有价值的信息（路线、季节、避坑）。'
        + '不要用「这篇」「本文」开头，不要分点，不要表情符号，只输出这一段正文。';

    const userMsg = `标题：${g.luo_title}
目的地：${g.luo_dest}（最佳季节 ${g.luo_season || '—'}）
天数：${g.luo_days} 天　人均：${g.luo_cost} 元　作者：${g.luo_author}
摘要：${g.luo_summary}
正文节选：${body}`;

    const t0 = Date.now();

    try {
        const r = await fetch(BASE_URL + '/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + API_KEY
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: 'system', content: sys },
                    { role: 'user', content: userMsg }
                ],
                temperature: 0.5,
                max_tokens: 400
            })
        });

        const text = await r.text();
        if (!r.ok) {
            console.error('[luo][AI] 接口返回', r.status, text.slice(0, 300));
            return fail(res, '大模型暂时不可用（' + r.status + '）', 5002);
        }

        const json = JSON.parse(text);
        const summary = String((json.choices && json.choices[0] && json.choices[0].message.content) || '').trim();
        if (!summary) return fail(res, '大模型没有返回内容', 5003);

        cache.set(id, summary);
        console.log('[luo][AI] 攻略 #' + id + ' 摘要生成 ' + (Date.now() - t0) + 'ms，'
            + summary.length + ' 字，tokens=' + JSON.stringify(json.usage || {}));

        return ok(res, { summary, cached: false, model: MODEL, ms: Date.now() - t0 });
    } catch (e) {
        console.error('[luo][AI] 调用失败', e.message);
        return fail(res, '大模型调用失败：' + e.message, 5004);
    }
});

/* ============================================================
   行程助手：流式对话（SSE），上下文里带站点真实数据
   ============================================================ */

async function buildContext(guideId) {
    const [dests] = await luoPool.query(
        `SELECT luo_name, luo_region, luo_country, luo_season, luo_days, luo_heat
           FROM luo_destination ORDER BY luo_heat DESC LIMIT 14`);

    const [guides] = await luoPool.query(
        `SELECT g.luo_title, g.luo_days, g.luo_cost, g.luo_likes, d.luo_name AS dest
           FROM luo_guide g LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
          ORDER BY g.luo_likes DESC LIMIT 12`);

    const lines = [];
    lines.push('站点在售/收录的目的地（真实数据）：');
    dests.forEach(d => {
        lines.push(`- ${d.luo_name}（${d.luo_region}/${d.luo_country}）：最佳 ${d.luo_season}，`
            + `建议 ${d.luo_days} 天，热度 ${d.luo_heat}`);
    });

    lines.push('站内高赞游记：');
    guides.forEach(g => {
        lines.push(`- 《${g.luo_title}》 ${g.dest} ${g.luo_days} 天 人均 ${g.luo_cost} 元 赞 ${g.luo_likes}`);
    });

    if (guideId) {
        const [rows] = await luoPool.query(
            `SELECT g.luo_title, g.luo_summary, g.luo_days, g.luo_cost, g.luo_content,
                    d.luo_name AS dest, d.luo_season
               FROM luo_guide g LEFT JOIN luo_destination d ON d.luo_id = g.luo_dest_id
              WHERE g.luo_id = ?`, [guideId]);
        if (rows.length) {
            const g = rows[0];
            lines.push('用户当前正在看的游记（回答可结合它）：');
            lines.push(`标题：${g.luo_title}；目的地：${g.dest}；${g.luo_days} 天；人均 ${g.luo_cost} 元；`
                + `最佳季节：${g.luo_season || '—'}`);
            lines.push('摘要：' + g.luo_summary);
            lines.push('正文节选：' + String(g.luo_content || '').replace(/\s+/g, ' ').slice(0, 700));
        }
    }

    return lines.join('\n');
}

const SYSTEM = [
    '你是「马蜂窝」旅行社区的 AI 行程助手，面向中文用户，回答要具体、可执行。',
    '【输出语言】无论用户用什么语言提问，都用简体中文回答。',
    '【回答风格】先给一句结论，再给要点；行程按「第 1 天 / 第 2 天」分段，每天 2-3 件事即可；',
    '涉及钱就给出人均预算区间并拆分交通/住宿/门票；不确定的信息要直说，不要编造班次、票价和营业时间。',
    '【长度】常规问题 200-350 字；用户要求详细时最多 600 字。不要使用表格，不要输出 Markdown 代码块。',
    '【立场】优先推荐本站已收录的目的地与游记；用户问的地方站内没有，也可以正常回答，但要说明站内暂无攻略。'
].join('\n');

const chat = wrap(async (req, res) => {
    const body = req.body || {};
    let messages = Array.isArray(body.messages) ? body.messages : [];
    messages = messages
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.content)
        .slice(-10)
        .map(m => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

    if (!messages.length) return fail(res, '缺少消息内容');
    if (!API_KEY) return fail(res, '未配置大模型密钥', 5001);

    /* 带图：换成视觉模型，把图塞进最后一条 user 消息 */
    const image = typeof body.image === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(body.image)
        ? body.image : '';
    let model = MODEL;
    const extraSys = [];

    if (image) {
        model = MODEL_VISION;
        const last = messages[messages.length - 1];
        last.content = [
            { type: 'image_url', image_url: { url: image } },
            { type: 'text', text: last.content || '看看这张图，结合旅行给我点建议。' }
        ];
        extraSys.push('【识图】用户附带了一张图片，可能是风景照、菜单、门票、路牌、地图或行程截图。'
            + '先用一句话说明你看到的画面，再回答问题；图上文字看不清就直接说不确定，不要猜。');
    }

    const ctx = await buildContext(Number(body.guideId) || 0);

    const payload = {
        model,
        stream: true,
        temperature: 0.6,
        max_tokens: 1200,
        messages: [
            { role: 'system', content: SYSTEM },
            { role: 'system', content: ctx },
            ...extraSys.map(s => ({ role: 'system', content: s })),
            ...messages
        ]
    };

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders && res.flushHeaders();

    const t0 = Date.now();
    let full = '';

    try {
        const r = await fetch(BASE_URL + '/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
            body: JSON.stringify(payload)
        });

        if (!r.ok) {
            const txt = await r.text();
            console.error('[luo][AI-流] 接口异常', r.status, txt.slice(0, 200));
            res.write('data: ' + JSON.stringify({ error: '大模型暂时不可用（' + r.status + '）' }) + '\n\n');
            return res.end();
        }

        const reader = r.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buf = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buf += decoder.decode(value, { stream: true });
            const lines = buf.split('\n');
            buf = lines.pop();

            for (const line of lines) {
                const t = line.trim();
                if (!t.startsWith('data:')) continue;
                const data = t.slice(5).trim();
                if (data === '[DONE]') continue;

                try {
                    const j = JSON.parse(data);
                    const delta = j.choices && j.choices[0] && j.choices[0].delta;
                    const piece = (delta && delta.content) || '';
                    if (piece) {
                        full += piece;
                        res.write('data: ' + JSON.stringify({ d: piece }) + '\n\n');
                    }
                } catch (e) { /* 忽略半包 */ }
            }
        }

        res.write('data: [DONE]\n\n');
        res.end();

        console.log('[luo][AI-流] 完成 ' + (Date.now() - t0) + 'ms，' + full.length + ' 字，'
            + '上下文 ' + ctx.length + ' 字');
    } catch (e) {
        console.error('[luo][AI-流] 失败', e.message);
        try {
            res.write('data: ' + JSON.stringify({ error: '生成中断：' + e.message }) + '\n\n');
            res.end();
        } catch (err) { /* 连接已断 */ }
    }
});

/* ============================================================
   语音转文字：前端录 WAV → base64 → 转发 SenseVoice
   ============================================================ */
const asr = wrap(async (req, res) => {
    const body = req.body || {};
    const raw = String(body.audio || '').replace(/^data:[^;]+;base64,/, '');
    if (!raw) return fail(res, '没有收到录音');
    if (!API_KEY) return fail(res, '未配置大模型密钥', 5001);

    const mime = /^audio\/[a-z0-9.+-]+$/i.test(body.mime || '') ? body.mime : 'audio/wav';
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 1200) return fail(res, '录音太短，按住多说两秒');
    if (buf.length > 8 * 1024 * 1024) return fail(res, '录音太长，控制在 60 秒内');

    const ext = mime.indexOf('mp3') >= 0 ? 'mp3' : (mime.indexOf('webm') >= 0 ? 'webm' : 'wav');
    const form = new FormData();
    form.append('file', new Blob([buf], { type: mime }), 'luo_voice.' + ext);
    form.append('model', MODEL_ASR);

    const t0 = Date.now();
    const r = await fetch(BASE_URL + '/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + API_KEY },
        body: form
    });

    const txt = await r.text();
    if (!r.ok) {
        console.error('[luo][ASR] 接口异常', r.status, txt.slice(0, 200));
        return fail(res, '语音识别暂时不可用（' + r.status + '）', 5005);
    }

    let json = {};
    try { json = JSON.parse(txt); } catch (e) { /* 兼容纯文本返回 */ }
    const text = String(json.text || '').trim();
    if (!text) return fail(res, '没听清，再说一遍试试', 5006);

    console.log('[luo][ASR] ' + (Date.now() - t0) + 'ms，' + text.length + ' 字：' + text.slice(0, 40));
    return ok(res, { text, model: MODEL_ASR, ms: Date.now() - t0 });
});

/* ============================================================
   文字转语音：把 AI 回复读出来（返回 audio/mpeg 二进制）
   ============================================================ */
const tts = wrap(async (req, res) => {
    const body = req.body || {};
    const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 280);
    if (!text) return fail(res, '没有要朗读的内容');
    if (!API_KEY) return fail(res, '未配置大模型密钥', 5001);

    const r = await fetch(BASE_URL + '/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
        body: JSON.stringify({
            model: MODEL_TTS,
            input: text,
            voice: VOICE_TTS,
            response_format: 'mp3'
        })
    });

    if (!r.ok) {
        const txt = await r.text();
        console.error('[luo][TTS] 接口异常', r.status, txt.slice(0, 200));
        return fail(res, '语音合成暂时不可用（' + r.status + '）', 5007);
    }

    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(buf);
});

module.exports = { guideSummary, chat, asr, tts };

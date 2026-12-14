/**
 * luoyabo | 409 | 2026-12-07 | DeepSeek-V4.1-Flash
 * 全站 AI 行程助手：悬浮入口 + 流式面板 + 识图 + 语音
 * - 流式：POST /api/ai/chat，逐段读取后打字机呈现
 * - 识图：本地压缩成 base64 后随消息发给视觉模型
 * - 语音：Web Audio 采集 → 降采样到 16k → 打包 WAV → POST /api/ai/asr
 * - 播报：POST /api/ai/tts 返回 mp3，用 Audio 播放
 */
(function () {
    'use strict';

    if (window.__luoAiLoaded) return;
    window.__luoAiLoaded = true;

    var path = location.pathname;
    var guideMatch = path.match(/guide-detail\.html/);
    var guideId = guideMatch ? (new URLSearchParams(location.search).get('id') || '') : '';

    var ICON = {
        logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17c3.2-6 6.2-6 9.4 0 2.2-4.2 4.4-5.4 6.6-3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="17" r="1.7" fill="currentColor"/><circle cx="20" cy="13.5" r="1.7" fill="currentColor"/></svg>',
        camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.4-2h7.2l1.4 2h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13.4" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
        mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
        send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 11.6 20 4.2l-7.4 15.6-2.3-6.6z" fill="currentColor"/></svg>',
        close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
        copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 5.5H6.5A1.5 1.5 0 0 0 5 7v10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
        sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8L7.2 14.5H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.6 9a4 4 0 0 1 0 6M18.2 6.6a7.4 7.4 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    };

    /* ---------- 1. 结构 ---------- */
    var fab = document.createElement('button');
    fab.className = 'luo_ai_fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'AI 行程助手');
    fab.innerHTML = '<span class="luo_ai_fab_mark">' + ICON.logo + '</span>'
        + '<span class="luo_ai_fab_txt">AI 行程助手</span>'
        + '<span class="luo_ai_fab_dot"></span>';

    var panel = document.createElement('section');
    panel.className = 'luo_ai_panel';
    panel.setAttribute('aria-label', 'AI 行程助手');
    panel.innerHTML = [
        '<header class="luo_ai_head">',
        '  <span class="luo_ai_hd_ava">' + ICON.logo + '</span>',
        '  <div class="luo_ai_hd_txt">',
        '    <b>行程助手</b>',
        '    <span><i class="luo_ai_live"></i>在线 · 能看图 · 能听语音</span>',
        '  </div>',
        '  <button class="luo_ai_close" type="button" aria-label="关闭">' + ICON.close + '</button>',
        '</header>',
        '<div class="luo_ai_body" id="luoAiBody"></div>',
        '<div class="luo_ai_dock">',
        '  <div class="luo_ai_attach" id="luoAiAttach"></div>',
        '  <form class="luo_ai_form" id="luoAiForm">',
        '    <textarea id="luoAiInput" rows="1" placeholder="问行程、预算、季节，也可以发张照片让我看…"></textarea>',
        '    <div class="luo_ai_toolbar">',
        '      <button class="luo_ai_iconbtn" type="button" id="luoAiPick" title="发图片">' + ICON.camera + '</button>',
        '      <button class="luo_ai_iconbtn" type="button" id="luoAiMic" title="语音输入">' + ICON.mic + '</button>',
        '      <span class="luo_ai_grow"></span>',
        '      <button class="luo_ai_send" type="submit" id="luoAiSend" aria-label="发送">' + ICON.send + '</button>',
        '    </div>',
        '  </form>',
        '  <div class="luo_ai_rec" id="luoAiRec">',
        '    <span class="luo_ai_rec_dot"></span>',
        '    <span class="luo_ai_wave"><i></i><i></i><i></i><i></i><i></i></span>',
        '    <b id="luoAiRecTime">0:00</b>',
        '    <span class="luo_ai_rec_tip">点右侧结束并发送</span>',
        '    <button class="luo_ai_rec_stop" type="button" id="luoAiRecStop" aria-label="结束录音">' + ICON.send + '</button>',
        '  </div>',
        '  <p class="luo_ai_foot">内容由大模型生成，出行前请核实开放时间与票价</p>',
        '</div>'
    ].join('');

    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';

    document.body.appendChild(fab);
    document.body.appendChild(panel);
    document.body.appendChild(fileInput);

    var body = panel.querySelector('#luoAiBody');
    var form = panel.querySelector('#luoAiForm');
    var dock = panel.querySelector('.luo_ai_dock');
    var input = panel.querySelector('#luoAiInput');
    var attachBox = panel.querySelector('#luoAiAttach');
    var recBar = panel.querySelector('#luoAiRec');
    var recTime = panel.querySelector('#luoAiRecTime');
    var micBtn = panel.querySelector('#luoAiMic');

    /* ---------- 2. 状态 ---------- */
    var KEY = 'luo_ai_history';
    var history = [];
    try { history = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { history = []; }

    var streaming = false;
    var controller = null;
    var queue = '';
    var typing = false;
    var curEl = null;
    var pendingImage = '';
    var ttsCache = {};

    var CARDS = guideId
        ? [
            { t: '几月去最合适', d: '按这篇的季节说', q: '这篇适合几月去？为什么' },
            { t: '压成 3 天', d: '保留最值得的', q: '帮我压成 3 天，只留最值得的' },
            { t: '人均要多少', d: '交通住宿门票', q: '人均预算大概多少，拆开算给我' },
            { t: '附近还能去哪', d: '顺路不折腾', q: '附近还有哪些地方可以顺路去' }
        ]
        : [
            { t: '排一版行程', d: '3 天大理怎么走', q: '3 天大理怎么安排，给一版能照着走的' },
            { t: '看张照片', d: '风景、菜单、门票都行', q: '我发张图，你帮我看看' },
            { t: '按预算选地方', d: '5000 元能去哪', q: '人均 5000，5 天，推荐去哪' },
            { t: '避开人挤人', d: '淡季与小众线', q: '11 月想找个不冷也不挤的地方' }
        ];

    function save() {
        try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-12))); } catch (e) { }
    }

    var esc = window.luoUtil.esc;

    /* 极简 markdown：加粗、换行、- / 1. 列表 */
    function fmt(t) {
        var s = esc(t);
        s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
        var lines = s.split('\n');
        var out = [], inList = false;

        lines.forEach(function (ln) {
            var m = ln.match(/^\s*[-•]\s+(.*)$/);
            var n = ln.match(/^\s*\d+[.、]\s+(.*)$/);
            if (m || n) {
                if (!inList) { out.push('<ul>'); inList = true; }
                out.push('<li>' + (m ? m[1] : n[1]) + '</li>');
            } else {
                if (inList) { out.push('</ul>'); inList = false; }
                if (ln.trim()) out.push('<p>' + ln + '</p>');
            }
        });
        if (inList) out.push('</ul>');
        return out.join('');
    }

    function scroll() { body.scrollTop = body.scrollHeight; }

    function addMsg(role, text, img) {
        var row = document.createElement('div');
        row.className = 'luo_ai_msg ' + role;

        if (role === 'ai') {
            row.innerHTML = '<span class="luo_ai_ava">' + ICON.logo + '</span>'
                + '<div class="luo_ai_stack"><div class="luo_ai_bubble"></div>'
                + '<div class="luo_ai_tools">'
                + '  <button type="button" data-act="copy">' + ICON.copy + '复制</button>'
                + '  <button type="button" data-act="tts">' + ICON.sound + '朗读</button>'
                + '</div></div>';
        } else {
            row.innerHTML = '<div class="luo_ai_stack">'
                + (img ? '<div class="luo_ai_pic"><img src="' + img + '" alt="上传的图片"></div>' : '')
                + '<div class="luo_ai_bubble"></div></div><span class="luo_ai_ava me">我</span>';
        }

        var bubble = row.querySelector('.luo_ai_bubble');
        bubble.innerHTML = fmt(text || '');
        body.appendChild(row);
        scroll();
        return bubble;
    }

    function renderWelcome() {
        body.innerHTML = '';
        var hi = document.createElement('div');
        hi.className = 'luo_ai_welcome';
        hi.innerHTML = '<b>想去哪？</b>'
            + '<p>说个目的地或天数，我给你排一版能直接照着走的；也可以发张照片，或者点麦克风直接说。</p>'
            + '<div class="luo_ai_cards">'
            + CARDS.map(function (c, i) {
                return '<button type="button" class="luo_ai_card" data-i="' + i + '">'
                    + '<b>' + esc(c.t) + '</b><span>' + esc(c.d) + '</span></button>';
            }).join('')
            + '</div>';
        body.appendChild(hi);
    }

    function renderAll() {
        body.innerHTML = '';
        if (!history.length) { renderWelcome(); return; }
        history.forEach(function (m) { addMsg(m.role === 'user' ? 'me' : 'ai', m.content); });
        scroll();
    }

    /* ---------- 3. 打字机 ---------- */
    function pump() {
        if (typing) return;
        typing = true;

        function step() {
            if (!curEl) { typing = false; return; }

            if (!queue) {
                typing = false;
                if (!streaming) {
                    curEl.classList.remove('luo_is_typing');
                    var st = curEl.parentNode.querySelector('.luo_ai_tools');
                    if (st && curEl.dataset.raw) st.classList.add('luo_is_on');
                    curEl = null;
                }
                return;
            }

            var take = Math.min(queue.length, 3);
            var chunk = queue.slice(0, take);
            queue = queue.slice(take);
            curEl.dataset.raw = (curEl.dataset.raw || '') + chunk;
            curEl.innerHTML = fmt(curEl.dataset.raw);
            scroll();
            requestAnimationFrame(step);
        }

        requestAnimationFrame(step);
    }

    /* ---------- 4. 图片 ---------- */
    function shrink(file, max, quality) {
        return new Promise(function (resolve) {
            if (!/^image\//.test(file.type)) return resolve('');
            var img = new Image();
            var url = URL.createObjectURL(file);
            img.onload = function () {
                var w = img.naturalWidth, h = img.naturalHeight;
                var scale = Math.min(1, max / Math.max(w, h));
                w = Math.max(1, Math.round(w * scale));
                h = Math.max(1, Math.round(h * scale));
                var cv = document.createElement('canvas');
                cv.width = w; cv.height = h;
                cv.getContext('2d').drawImage(img, 0, 0, w, h);
                URL.revokeObjectURL(url);
                resolve(cv.toDataURL('image/jpeg', quality || 0.82));
            };
            img.onerror = function () { URL.revokeObjectURL(url); resolve(''); };
            img.src = url;
        });
    }

    function setAttach(dataUrl) {
        pendingImage = dataUrl || '';
        if (!pendingImage) { attachBox.innerHTML = ''; attachBox.classList.remove('luo_is_on'); return; }
        attachBox.innerHTML = '<div class="luo_ai_thumb"><img src="' + pendingImage + '" alt="待发送图片">'
            + '<button type="button" aria-label="移除">' + ICON.close + '</button></div>'
            + '<span class="luo_ai_attach_tip">图片已附带，说点什么或直接发送</span>';
        attachBox.classList.add('luo_is_on');
        attachBox.querySelector('button').addEventListener('click', function () { setAttach(''); });
    }

    panel.querySelector('#luoAiPick').addEventListener('click', function () { fileInput.click(); });

    fileInput.addEventListener('change', function () {
        var f = this.files && this.files[0];
        this.value = '';
        if (!f) return;
        shrink(f, 1280, 0.82).then(function (u) {
            if (u) setAttach(u);
            else alert('这个文件不是图片');
        });
    });

    /* 拖拽图片进面板 */
    panel.addEventListener('dragover', function (e) { e.preventDefault(); panel.classList.add('luo_is_drag'); });
    panel.addEventListener('dragleave', function () { panel.classList.remove('luo_is_drag'); });
    panel.addEventListener('drop', function (e) {
        e.preventDefault();
        panel.classList.remove('luo_is_drag');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) shrink(f, 1280, 0.82).then(function (u) { if (u) setAttach(u); });
    });

    /* 粘贴图片 */
    input.addEventListener('paste', function (e) {
        var items = (e.clipboardData || {}).items || [];
        for (var i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image/') === 0) {
                e.preventDefault();
                shrink(items[i].getAsFile(), 1280, 0.82).then(function (u) { if (u) setAttach(u); });
                return;
            }
        }
    });

    /* ---------- 5. 语音 ---------- */
    function encodeWav(samples, rate) {
        var buf = new ArrayBuffer(44 + samples.length * 2);
        var v = new DataView(buf);
        function str(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
        str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
        str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
        str(36, 'data'); v.setUint32(40, samples.length * 2, true);
        var o = 44;
        for (var i = 0; i < samples.length; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
            o += 2;
        }
        return new Blob([buf], { type: 'audio/wav' });
    }

    function downsample(data, inRate, outRate) {
        if (outRate >= inRate) return data;
        var ratio = inRate / outRate;
        var len = Math.round(data.length / ratio);
        var out = new Float32Array(len);
        for (var i = 0; i < len; i++) {
            var s = Math.round(i * ratio), e = Math.min(data.length, Math.round((i + 1) * ratio));
            var sum = 0, n = 0;
            for (var j = s; j < e; j++) { sum += data[j]; n++; }
            out[i] = n ? sum / n : 0;
        }
        return out;
    }

    function blobToBase64(blob) {
        return new Promise(function (resolve) {
            var fr = new FileReader();
            fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
            fr.onerror = function () { resolve(''); };
            fr.readAsDataURL(blob);
        });
    }

    var rec = { on: false, ctx: null, src: null, proc: null, stream: null, chunks: [], t0: 0, timer: null, rate: 44100 };

    function stopTracks() {
        try { rec.stream && rec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
        try { rec.src && rec.src.disconnect(); rec.proc && rec.proc.disconnect(); } catch (e) { }
        try { rec.ctx && rec.ctx.close(); } catch (e) { }
        rec.ctx = rec.src = rec.proc = rec.stream = null;
    }

    async function startRec() {
        if (rec.on) return;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert('当前浏览器不支持录音，换个 Chrome 或 Edge 试试');
            return;
        }

        try {
            rec.stream = await navigator.mediaDevices.getUserMedia({
                audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }
            });
        } catch (e) {
            alert('没有拿到麦克风权限，请在地址栏允许后重试');
            return;
        }

        var AC = window.AudioContext || window.webkitAudioContext;
        rec.ctx = new AC();
        rec.rate = rec.ctx.sampleRate;
        rec.src = rec.ctx.createMediaStreamSource(rec.stream);
        rec.proc = rec.ctx.createScriptProcessor(4096, 1, 1);
        rec.chunks = [];

        rec.proc.onaudioprocess = function (e) {
            rec.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        rec.src.connect(rec.proc);
        rec.proc.connect(rec.ctx.destination);

        rec.on = true;
        rec.t0 = Date.now();
        dock.classList.add('luo_is_rec');
        recTime.textContent = '0:00';

        rec.timer = setInterval(function () {
            var s = Math.floor((Date.now() - rec.t0) / 1000);
            recTime.textContent = '0:' + (s < 10 ? '0' : '') + s;
            if (s >= 60) stopRec(true);
        }, 250);

        console.log('[luo] 开始录音，采样率 ' + rec.rate);
    }

    async function stopRec(autoSend) {
        if (!rec.on) return;
        rec.on = false;
        clearInterval(rec.timer);
        dock.classList.remove('luo_is_rec');

        var rate = rec.rate;
        var total = rec.chunks.reduce(function (n, c) { return n + c.length; }, 0);
        var all = new Float32Array(total);
        var off = 0;
        rec.chunks.forEach(function (c) { all.set(c, off); off += c.length; });

        stopTracks();

        var secs = total / rate;
        if (secs < 0.6) { console.warn('[luo] 录音太短'); return; }

        var data = downsample(all, rate, 16000);
        var blob = encodeWav(data, 16000);
        var b64 = await blobToBase64(blob);
        if (!b64) return;

        dock.classList.add('luo_is_asr');
        try {
            var r = await fetch('/api/ai/asr', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ audio: b64, mime: 'audio/wav' })
            });
            var j = await r.json();
            if (j.code !== 0 || !j.data || !j.data.text) throw new Error(j.message || '没听清');
            console.log('[luo] 语音识别：' + j.data.text);
            input.value = j.data.text;
            input.dispatchEvent(new Event('input'));
            if (autoSend !== false) send();
        } catch (e) {
            console.error('[luo] 语音识别失败', e);
            alert('没听清：' + e.message);
        } finally {
            dock.classList.remove('luo_is_asr');
        }
    }

    micBtn.addEventListener('click', function () {
        if (streaming) return;
        if (rec.on) stopRec(true); else startRec();
    });
    panel.querySelector('#luoAiRecStop').addEventListener('click', function () { stopRec(true); });

    /* 静态演示用的预置回答（不是模型输出，页面会标注） */
    function luoDemoAnswer(q) {
        var head = '【静态演示 · 预置示例，非模型实时生成】\n\n';
        if (/大理/.test(q)) {
            return head +
                'D1 古城—才村：上午大理古城（南门进、复兴路出），午饭人民路；下午骑行才村码头，日落回古城。\n' +
                'D2 环海西路—喜洲：包车或骑行，龙龛码头→海舌公园→喜洲古镇，晚饭吃破酥粑粑和乳扇。\n' +
                'D3 双廊—返程：上午双廊玉几岛，中午挖色镇吃饭，下午回下关坐车。\n\n' +
                '预算：包车两天约 700—900 元，骑行租车 50—80 元/天；早晚温差大，带一件外套。\n\n' +
                '要真正对话，请在本机按 README 启动后端（端口 409），前端会改为调用 /api/ai/chat。';
        }
        return head +
            '这条是预置示例：静态站没有后端接口，所以不会产生模型回答。\n\n' +
            '按攻略列表里的「天数 + 目的地」组合，一般这样排：第一天落地先逛近的，第二天走核心景点，第三天留半天机动再返程。\n\n' +
            '要真跑模型：双击项目里的 start.bat（或 npm start）启动 409 端口的后端，再打开 http://127.0.0.1:409 ，AI 面板就会走 /api/ai/chat 实时生成。';
    }

    /* ---------- 6. 发送 ---------- */
    async function send() {
        var text = input.value.trim();
        var img = pendingImage;
        if ((!text && !img) || streaming) return;

        input.value = '';
        input.style.height = 'auto';
        setAttach('');

        var wel = body.querySelector('.luo_ai_welcome');
        if (wel) wel.remove();

        addMsg('me', text || (img ? '看看这张图' : ''), img);
        var userTurn = { role: 'user', content: text || '看看这张图' };
        history.push(userTurn);

        curEl = addMsg('ai', '');
        curEl.classList.add('luo_is_typing');
        curEl.dataset.raw = '';
        queue = '';
        streaming = true;
        controller = new AbortController();

        var payload = { messages: history.slice(-8), guideId: guideId };
        if (img) payload.image = img;

        /* 静态托管（GitHub Pages）没有 /api/ai/chat：给出明确标注的预置示例，避免空白气泡 */
        if (/\.github\.io$/i.test(location.hostname)) {
            queue = luoDemoAnswer(text || '');
            pump();
            return;
        }

        try {
            var res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            if (!res.ok || !res.body) {
                var j = await res.json().catch(function () { return {}; });
                throw new Error(j.message || ('HTTP ' + res.status));
            }

            var reader = res.body.getReader();
            var decoder = new TextDecoder('utf-8');
            var buf = '';

            while (true) {
                var r = await reader.read();
                if (r.done) break;

                buf += decoder.decode(r.value, { stream: true });
                var lines = buf.split('\n');
                buf = lines.pop();

                lines.forEach(function (line) {
                    var t = line.trim();
                    if (!t || t.indexOf('data:') !== 0) return;

                    var data = t.slice(5).trim();
                    if (data === '[DONE]') return;

                    try {
                        var o = JSON.parse(data);
                        if (o.error) throw new Error(o.error);
                        if (o.d) { queue += o.d; pump(); }
                    } catch (err) {
                        if (err.message && err.message !== 'Unexpected end of JSON input') {
                            queue += '\n（' + err.message + '）';
                            pump();
                        }
                    }
                });
            }
        } catch (e) {
            if (e.name !== 'AbortError') {
                queue += (queue ? '\n\n' : '') + '出错了：' + e.message;
                pump();
            }
        } finally {
            streaming = false;
            controller = null;

            var wait = setInterval(function () {
                if (typing || queue) return;
                clearInterval(wait);
                if (curEl) {
                    if (!curEl.dataset.raw) {
                        curEl.dataset.raw = '（没有返回内容：静态演示版需后端，或后端未启动）';
                        curEl.innerHTML = fmt(curEl.dataset.raw);
                    }
                    curEl.classList.remove('luo_is_typing');
                    var st = curEl.parentNode.querySelector('.luo_ai_tools');
                    if (st && curEl.dataset.raw) st.classList.add('luo_is_on');
                    history.push({ role: 'assistant', content: curEl.dataset.raw || '' });
                    save();
                    curEl = null;
                }
            }, 120);
        }
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (streaming) { controller && controller.abort(); return; }
        send();
    });

    input.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = Math.min(92, this.scrollHeight) + 'px';
    });

    input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
        }
    });

    /* ---------- 7. 复制 / 朗读 ---------- */
    body.addEventListener('click', function (e) {
        var card = e.target.closest('.luo_ai_card');
        if (card) {
            var c = CARDS[Number(card.dataset.i)];
            if (!c) return;
            input.value = c.q;
            send();
            return;
        }

        var btn = e.target.closest('[data-act]');
        if (!btn) return;

        var bubble = btn.closest('.luo_ai_stack').querySelector('.luo_ai_bubble');
        var text = bubble.dataset.raw || bubble.textContent || '';

        if (btn.dataset.act === 'copy') {
            navigator.clipboard && navigator.clipboard.writeText(text.trim())
                .then(function () { btn.classList.add('luo_is_ok'); setTimeout(function () { btn.classList.remove('luo_is_ok'); }, 1200); })
                .catch(function () { });
            return;
        }

        if (btn.dataset.act === 'tts') speak(text);
    });

    function speak(text) {
        var clean = String(text).replace(/[#*`>]/g, '').trim().slice(0, 260);
        if (!clean) return;

        if (ttsCache[clean]) { playAudio(ttsCache[clean]); return; }

        var old = document.querySelector('.luo_ai_tts_tip');
        if (old) old.parentNode.removeChild(old);

        var tip = document.createElement('div');
        tip.className = 'luo_ai_tts_tip';
        tip.textContent = '正在合成语音…';
        panel.appendChild(tip);

        fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean })
        }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.blob();
        }).then(function (b) {
            if (b.size < 1200) throw new Error('没有声音');
            var url = URL.createObjectURL(b);
            ttsCache[clean] = url;
            playAudio(url);
        }).catch(function (e) {
            console.error('[luo] 朗读失败', e);
            if (window.speechSynthesis) {
                var u = new SpeechSynthesisUtterance(clean);
                u.lang = 'zh-CN';
                speechSynthesis.speak(u);
            }
        }).finally(function () {
            tip.parentNode && tip.parentNode.removeChild(tip);
        });
    }

    var player = null;
    function playAudio(url) {
        if (player) { player.pause(); player = null; }
        player = new Audio(url);
        player.play().catch(function () { });
        player.onended = function () { player = null; };
    }

    /* ---------- 8. 开合 ---------- */
    function openPanel() {
        panel.classList.add('luo_is_on');
        fab.classList.add('luo_is_hide');
        renderAll();
        setTimeout(function () { input.focus(); }, 180);
    }

    function closePanel() {
        panel.classList.remove('luo_is_on');
        fab.classList.remove('luo_is_hide');
        if (rec.on) stopRec(false);
    }

    fab.addEventListener('click', openPanel);
    panel.querySelector('.luo_ai_close').addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && panel.classList.contains('luo_is_on')) closePanel();
    });

    console.log('[luo] AI 助手就绪' + (guideId ? '（当前游记 #' + guideId + '）' : '') + '｜识图 + 语音 + 播报');
})();

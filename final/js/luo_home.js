/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 首页：首屏五图轮播、搜索跳转、热门/最新切换、游记列表分页
 * 版式与尺寸按马蜂窝真站实测（首屏 472、缩略图 110×62、游记图 220×150）
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    /* ---------- 1. 首屏轮播 ---------- */
    (function focus() {
        var box = $('luoFocus');
        var thumbBox = $('luoThumbs');
        if (!box || !thumbBox) return;

        var slides = Array.prototype.slice.call(box.querySelectorAll('.luo_ix_slide'));
        var thumbs = Array.prototype.slice.call(thumbBox.children);
        var idx = 0;
        var timer = null;
        var DUR = 5500;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function show(i) {
            idx = (i + slides.length) % slides.length;
            slides.forEach(function (el, k) { el.classList.toggle('luo_is_on', k === idx); });
            thumbs.forEach(function (el, k) { el.classList.toggle('luo_is_on', k === idx); });
        }

        function start() {
            if (reduce) return;
            stop();
            timer = setInterval(function () { show(idx + 1); }, DUR);
        }
        function stop() { if (timer) { clearInterval(timer); timer = null; } }

        thumbs.forEach(function (el, i) {
            el.addEventListener('click', function () { show(i); start(); });
        });

        box.addEventListener('mouseenter', stop);
        box.addEventListener('mouseleave', start);
        document.addEventListener('visibilitychange', function () {
            document.hidden ? stop() : start();
        });

        show(0);
        start();
        console.log('[luo] 首屏轮播：' + slides.length + ' 张，间隔 ' + DUR + 'ms');
    })();

    /* ---------- 1.5 canvas 飘雪（动画项：canvas） ---------- */
    (function snow() {
        var cv = $('luoSnow');
        if (!cv) return;

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            cv.style.display = 'none';
            return;
        }

        var ctx = cv.getContext('2d');
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        var W = 0, H = 0, dots = [];
        var raf = null;

        function resize() {
            var r = cv.parentElement.getBoundingClientRect();
            W = r.width; H = r.height;
            cv.width = W * dpr;
            cv.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            var n = Math.round(W / 26);
            dots = [];
            for (var i = 0; i < n; i++) {
                dots.push({
                    x: Math.random() * W,
                    y: Math.random() * H,
                    r: Math.random() * 1.6 + 0.6,
                    vy: Math.random() * 0.35 + 0.15,
                    vx: Math.random() * 0.18 - 0.06,
                    a: Math.random() * 0.45 + 0.25,
                    p: Math.random() * Math.PI * 2
                });
            }
        }

        function frame(t) {
            ctx.clearRect(0, 0, W, H);
            for (var i = 0; i < dots.length; i++) {
                var d = dots[i];
                d.y += d.vy;
                d.x += d.vx + Math.sin((t / 2600) + d.p) * 0.16;
                if (d.y > H + 4) { d.y = -4; d.x = Math.random() * W; }
                if (d.x < -4) d.x = W + 4;
                if (d.x > W + 4) d.x = -4;

                ctx.beginPath();
                ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,' + d.a + ')';
                ctx.fill();
            }
            raf = requestAnimationFrame(frame);
        }

        function start() {
            if (raf) return;
            raf = requestAnimationFrame(frame);
        }
        function stop() {
            if (raf) { cancelAnimationFrame(raf); raf = null; }
        }

        window.addEventListener('resize', function () { resize(); });
        document.addEventListener('visibilitychange', function () {
            document.hidden ? stop() : start();
        });

        resize();
        start();
        console.log('[luo] canvas 飘雪：' + dots.length + ' 个粒子');
    })();

    /* ---------- 2. 搜索 ---------- */
    (function search() {
        var form = $('luoSearch');
        if (!form) return;

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var kw = $('luoKw').value.trim();
            if (!kw) return;

            var his = [];
            try { his = JSON.parse(localStorage.getItem('luo_search_his') || '[]'); } catch (err) { his = []; }
            his = [kw].concat(his.filter(function (x) { return x !== kw; })).slice(0, 8);
            localStorage.setItem('luo_search_his', JSON.stringify(his));

            console.log('[luo] 搜索', kw);
            location.href = 'guide-list.html?kw=' + encodeURIComponent(kw);
        });

        var tabs = $('luoSTabs');
        if (tabs) {
            Array.prototype.forEach.call(tabs.children, function (el) {
                el.addEventListener('click', function () {
                    Array.prototype.forEach.call(tabs.children, function (x) { x.classList.remove('luo_is_on'); });
                    el.classList.add('luo_is_on');
                });
            });
        }
    })();

    /* ---------- 3. 游记列表 ---------- */
    var list = { page: 1, size: 10, sort: 'likes', total: 0 };

    function noteHtml(g) {
        return '<article class="luo_ix_note">' +
            '<a class="luo_ix_note_img" href="guide-detail.html?id=' + g.luo_id + '">' +
                '<img src="images/' + esc(g.luo_cover) + '" alt="' + esc(g.luo_title) + '" loading="lazy">' +
            '</a>' +
            '<div class="luo_ix_note_main">' +
                '<h3><a href="guide-detail.html?id=' + g.luo_id + '">' + esc(g.luo_title) + '</a></h3>' +
                '<p>' + esc(g.luo_summary) + '</p>' +
                '<div class="luo_ix_meta">' +
                    '<span class="luo_m_place"><i class="luo_ix_micon"></i>' + esc(g.luo_dest) + '</span>' +
                    '<span class="luo_m_user">by ' + esc(g.luo_author) + '</span>' +
                    '<span class="luo_m_nums"><i class="luo_ix_micon eye"></i>' + g.luo_views + '/' + g.luo_days + '</span>' +
                    '<span class="luo_m_ding"><em>' + g.luo_likes + '</em><span>顶</span></span>' +
                '</div>' +
            '</div>' +
        '</article>';
    }

    function pagerHtml() {
        var pages = Math.max(1, Math.ceil(list.total / list.size));
        var html = '<button ' + (list.page <= 1 ? 'disabled' : '') + ' data-p="' + (list.page - 1) + '">上一页</button>';
        for (var i = 1; i <= pages; i++) {
            if (pages > 7 && i > 2 && i < pages - 1 && Math.abs(i - list.page) > 1) {
                if (i === 3) html += '<button disabled>…</button>';
                continue;
            }
            html += '<button class="' + (i === list.page ? 'luo_is_on' : '') + '" data-p="' + i + '">' + i + '</button>';
        }
        html += '<button ' + (list.page >= pages ? 'disabled' : '') + ' data-p="' + (list.page + 1) + '">下一页</button>';
        return html;
    }

    async function loadNotes() {
        var box = $('luoNotes');
        box.innerHTML = '<div class="luo_empty">正在加载游记…</div>';

        try {
            var d = await window.luoApi.guides({ page: list.page, size: list.size, sort: list.sort });
            list.total = d.total;

            box.innerHTML = (d.list || []).map(noteHtml).join('') ||
                '<div class="luo_empty">还没有游记</div>';

            $('luoPager').innerHTML = pagerHtml();
            console.log('[luo] 游记列表', list.sort, '第' + list.page + '页', d.list.length + '条');
        } catch (e) {
            box.innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
        }
    }

    $('luoPager').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-p]');
        if (!b || b.disabled) return;
        list.page = Number(b.dataset.p);
        loadNotes();
        window.scrollTo({ top: 420, behavior: 'smooth' });
    });

    $('luoFTabs').addEventListener('click', function (e) {
        var li = e.target.closest('li');
        if (!li) return;
        Array.prototype.forEach.call(this.children, function (x) { x.classList.remove('luo_is_on'); });
        li.classList.add('luo_is_on');

        list.sort = li === this.children[1] ? 'new' : 'likes';
        list.page = 1;
        loadNotes();
    });

    /* ---------- 4. 登录态 ---------- */
    (function authState() {
        var user = null;
        try { user = JSON.parse(localStorage.getItem('luo_user') || 'null'); } catch (e) { user = null; }
        if (!user || !localStorage.getItem('luo_token')) return;

        var login = document.querySelector('.luo_header__login');
        var reg = document.querySelector('.luo_header__reg');
        if (login) { login.textContent = user.nickname || '我的'; login.href = 'profile.html'; }
        if (reg) {
            reg.textContent = '退出';
            reg.href = 'javascript:void(0)';
            reg.addEventListener('click', function (e) {
                e.preventDefault();
                localStorage.removeItem('luo_token');
                localStorage.removeItem('luo_user');
                location.reload();
            });
        }
    })();

    loadNotes();
    console.log('[luo] 首页就绪 · 轮播/搜索/热门最新/分页');
})();

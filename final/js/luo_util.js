/**
 * luoyabo | 409 | 2026-12-10 | DeepSeek-V4.1-Flash
 * 全站公共工具：HTML 转义 / 极简 markdown / 查询串 / 滚动增强
 * 所有页面在业务脚本之前引入本文件
 */
(function (g) {
    'use strict';

    if (g.luoUtil) return;

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    /* 极简 markdown：加粗、换行、- 列表、1. 列表 */
    function fmt(t) {
        var s = esc(t);
        s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
        var lines = s.split('\n');
        var out = [];
        var inList = false;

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

    function qs(name) {
        return new URLSearchParams(location.search).get(name) || '';
    }

    function debounce(fn, wait) {
        var t = 0;
        return function () {
            var ctx = this, args = arguments;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(ctx, args); }, wait || 120);
        };
    }

    g.luoUtil = { esc: esc, fmt: fmt, qs: qs, debounce: debounce };

    /* ---------- onscroll：头部投影 + 回到顶部 ---------- */
    function initScroll() {
        var hd = document.querySelector('.luo_ix_hd') || document.querySelector('.luo_header');
        var btn = document.createElement('button');
        btn.className = 'luo_backtop';
        btn.type = 'button';
        btn.setAttribute('aria-label', '回到顶部');
        btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        document.body.appendChild(btn);

        btn.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        var ticking = false;
        function paint() {
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            if (hd) hd.classList.toggle('luo_is_scrolled', y > 8);
            btn.classList.toggle('luo_is_on', y > 640);
            ticking = false;
        }
        window.addEventListener('scroll', function () {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(paint);
        }, { passive: true });

        paint();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initScroll);
    } else {
        initScroll();
    }

    /* ---------- 移动端预览：一点即切，满屏手机视图 ---------- */
    function initMobilePreview() {
        if (window.self !== window.top) return;
        if (document.body && document.body.dataset && document.body.dataset.page) return;

        var btn = document.createElement('button');
        btn.className = 'luo_mview_btn';
        btn.type = 'button';
        btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="18.4" r="0.9" fill="currentColor"/></svg><span>手机预览</span>';
        document.body.appendChild(btn);

        var mask = document.createElement('div');
        mask.className = 'luo_mview_mask';
        mask.innerHTML = '<button type="button" class="luo_mview_close" aria-label="退出手机预览">退出手机预览</button>'
            + '<div class="luo_mview_phone"><iframe title="手机预览"></iframe></div>';
        document.body.appendChild(mask);

        var frame = mask.querySelector('iframe');

        function open() {
            frame.src = location.pathname + location.search;
            mask.classList.add('luo_is_on');
            document.documentElement.style.overflow = 'hidden';
            document.body.classList.add('luo_is_previewing');
        }

        function close() {
            mask.classList.remove('luo_is_on');
            document.body.classList.remove('luo_is_previewing');
            document.documentElement.style.overflow = '';
            frame.src = 'about:blank';
        }

        btn.addEventListener('click', open);
        mask.querySelector('.luo_mview_close').addEventListener('click', close);
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && mask.classList.contains('luo_is_on')) close();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMobilePreview);
    } else {
        initMobilePreview();
    }
})(window);

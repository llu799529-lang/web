/**
 * luoyabo | 409 | 2026-12-14 | DeepSeek-V4.1-Flash
 * 功能：APP 下载页 —— 分享按钮与下载按钮的演示提示
 */
(function () {
    'use strict';

    function luoTip(msg) {
        var t = document.getElementById('luoAppTip');
        if (!t) {
            t = document.createElement('div');
            t.id = 'luoAppTip';
            t.style.cssText = 'position:fixed;left:50%;bottom:40px;transform:translateX(-50%);' +
                'padding:10px 22px;background:#333;color:#fff;font-size:13px;border-radius:3px;z-index:999;opacity:0;transition:opacity .25s';
            document.body.appendChild(t);
        }
        t.textContent = msg;
        requestAnimationFrame(function () { t.style.opacity = '1'; });
        clearTimeout(t._timer);
        t._timer = setTimeout(function () { t.style.opacity = '0'; }, 1800);
    }

    /* 装饰用二维码图案（演示占位，不可扫描） */
    function luoFakeQr() {
        var box = document.querySelector('.luo_app_qr_box');
        if (!box) return;
        var n = 21, cells = [], i, j;
        function finder(r, c) {
            return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
        }
        var seed = 20261214;
        function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
        for (i = 0; i < n; i++) {
            for (j = 0; j < n; j++) {
                var on = false;
                if (finder(i, j)) {
                    var lr = i < 7 ? i : i - (n - 7), lc = j < 7 ? j : j - (n - 7);
                    on = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
                } else {
                    on = rnd() > 0.5;
                }
                if (on) cells.push('<i style="left:' + (j * 100 / n) + '%;top:' + (i * 100 / n) + '%;width:' + (100 / n) + '%;height:' + (100 / n) + '%"></i>');
            }
        }
        box.style.position = 'relative';
        box.style.background = '#fff';
        box.innerHTML = cells.join('');
    }
    luoFakeQr();

    document.addEventListener('click', function (e) {
        var share = e.target.closest('[data-share]');
        if (share) { luoTip('演示页面：分享到' + share.dataset.share + '为占位功能'); return; }
        if (e.target.closest('#luoAppStore')) luoTip('演示页面：下载入口为占位功能');
    });
})();

/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 登录 / 注册：前端正则校验 + 接口提交 + token 持久化
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var RE_USER = /^[a-zA-Z][a-zA-Z0-9_]{3,19}$/;

    function setErr(id, msg) {
        var el = $(id);
        if (el) el.textContent = msg || '';
    }

    function save(data) {
        localStorage.setItem('luo_token', data.token);
        localStorage.setItem('luo_user', JSON.stringify(data.user));
    }

    function back() {
        var to = new URLSearchParams(location.search).get('to');
        location.href = to ? decodeURIComponent(to) : 'index.html';
    }

    /* ---------- 登录 ---------- */
    var loginForm = $('luoLoginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function (e) {
            e.preventDefault();

            var u = $('luoUsername').value.trim();
            var p = $('luoPassword').value;
            var ok = true;

            if (!RE_USER.test(u)) {
                setErr('luoErrUser', '用户名需 4-20 位，字母开头');
                ok = false;
            } else {
                setErr('luoErrUser', '');
            }

            if (p.length < 6) {
                setErr('luoErrPwd', '密码至少 6 位');
                ok = false;
            } else {
                setErr('luoErrPwd', '');
            }

            if (!ok) return;

            try {
                var d = await window.luoApi.login({ username: u, password: p });
                save(d);
                console.log('[luo] 登录成功', d.user);
                back();
            } catch (err) {
                setErr('luoErrPwd', err.message);
            }
        });
    }

    /* ---------- 注册 ---------- */
    var regForm = $('luoRegForm');
    if (regForm) {
        regForm.addEventListener('submit', async function (e) {
            e.preventDefault();

            var u = $('luoUsername').value.trim();
            var n = $('luoNickname').value.trim();
            var p = $('luoPassword').value;
            var p2 = $('luoPassword2').value;
            var ok = true;

            if (!RE_USER.test(u)) {
                setErr('luoErrUser', '用户名需 4-20 位，字母开头');
                ok = false;
            } else {
                setErr('luoErrUser', '');
            }

            if (n.length < 1) {
                setErr('luoErrNick', '请填写昵称');
                ok = false;
            } else {
                setErr('luoErrNick', '');
            }

            if (p.length < 6) {
                setErr('luoErrPwd', '密码至少 6 位');
                ok = false;
            } else {
                setErr('luoErrPwd', '');
            }

            if (p !== p2) {
                setErr('luoErrPwd2', '两次输入的密码不一致');
                ok = false;
            } else {
                setErr('luoErrPwd2', '');
            }

            if (!ok) return;

            try {
                var d = await window.luoApi.register({ username: u, nickname: n, password: p });
                save(d);
                console.log('[luo] 注册成功', d.user);
                location.href = 'profile.html';
            } catch (err) {
                setErr('luoErrUser', err.message);
            }
        });
    }
})();

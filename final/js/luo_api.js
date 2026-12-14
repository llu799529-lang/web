/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 接口封装：统一 {code,message,data}；请求结果与错误都打到控制台
 */
(function (g) {
    'use strict';
    var BASE = '/api';

    async function req(path, opt) {
        var t0 = Date.now();
        var res = await fetch(BASE + path, opt || {});
        var json = await res.json().catch(function () { return { code: 5000, message: '返回不是 JSON', data: null }; });
        var ms = Date.now() - t0;
        if (json.code !== 0) {
            console.error('[luo][失败]', path, json.code, json.message, ms + 'ms');
            throw new Error(json.message || ('code=' + json.code));
        }
        console.log('[luo][成功]', path, ms + 'ms', json.data);
        return json.data;
    }

    var token = function () { return localStorage.getItem('luo_token') || ''; };

    g.luoApi = {
        guides: function (q) { return req('/guides?' + new URLSearchParams(q || {}).toString()); },
        guide: function (id) { return req('/guides/' + id); },
        search: function (kw) { return req('/guides/search?kw=' + encodeURIComponent(kw)); },
        like: function (id) { return req('/guides/' + id + '/like', { method: 'POST' }); },
        dests: function () { return req('/destinations'); },
        dest: function (id) { return req('/destinations/' + id); },

        login: function (body) {
            return req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        },
        register: function (body) {
            return req('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        },
        me: function () {
            return req('/auth/me', { headers: { Authorization: 'Bearer ' + token() } });
        },

        /* 后台 */
        admin: function (path, opt) {
            var o = opt || {};
            o.headers = Object.assign({}, o.headers, { Authorization: 'Bearer ' + token() });
            if (o.body && typeof o.body !== 'string') {
                o.headers['Content-Type'] = 'application/json';
                o.body = JSON.stringify(o.body);
            }
            return req('/admin' + path, o);
        }
    };

    /* 头部登录态：登录后把「登录 | 注册」换成昵称，点进去是个人中心 */
    function luoSyncHeader() {
        var tok = localStorage.getItem('luo_token');
        var user = null;
        try { user = JSON.parse(localStorage.getItem('luo_user') || 'null'); } catch (e) { user = null; }
        if (!tok || !user) return;

        var login = document.querySelector('.luo_header__login');
        var reg = document.querySelector('.luo_header__reg');
        var split = document.querySelector('.luo_ix_split');
        if (login) {
            login.textContent = user.nickname || user.username;
            login.href = 'profile.html';
            login.title = '进入个人中心';
        }
        if (reg) reg.hidden = true;
        if (split) split.hidden = true;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', luoSyncHeader);
    } else {
        luoSyncHeader();
    }
})(window);

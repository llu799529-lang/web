/**
 * luoyabo | 409 | 2026-12-14 | DeepSeek-V4.1-Flash
 * 静态演示层：仅在 GitHub Pages 域名（或 ?mock=1）下接管 /api 请求，
 * 数据来自 js/luo_mock_data.js（由本地 MySQL 导出），不改变本地真实联调。
 */
(function () {
    'use strict';

    var host = location.hostname || '';
    var on = /\.github\.io$/i.test(host) || /[?&]mock=1/.test(location.search);
    if (!on || !window.__LUO_MOCK_DATA__) return;

    var D = window.__LUO_MOCK_DATA__;
    var realFetch = window.fetch.bind(window);
    var KEY_FAV = 'luo_mock_fav';
    var KEY_USER = 'luo_mock_user';

    function wrap(data, msg) {
        return { code: 0, msg: msg || 'ok', message: msg || 'ok', data: data };
    }

    function reply(obj, status) {
        return Promise.resolve(new Response(JSON.stringify(obj), {
            status: status || 200,
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
        }));
    }

    function qs(url) {
        var i = url.indexOf('?');
        return new URLSearchParams(i >= 0 ? url.slice(i) : '');
    }

    function readFav() {
        try { return JSON.parse(localStorage.getItem(KEY_FAV) || '[]'); } catch (e) { return []; }
    }

    function writeFav(list) {
        localStorage.setItem(KEY_FAV, JSON.stringify(list));
    }

    function readUser() {
        try { return JSON.parse(localStorage.getItem(KEY_USER) || 'null'); } catch (e) { return null; }
    }

    function filterGuides(p) {
        var list = (D.guides || []).slice();
        var dest = p.get('dest') || '';
        var kw = (p.get('kw') || '').trim();
        var sort = p.get('sort') || 'likes';

        if (dest && dest !== '全部') {
            list = list.filter(function (g) { return g.luo_dest === dest; });
        }
        if (kw) {
            var k = kw.toLowerCase();
            list = list.filter(function (g) {
                return String(g.luo_title || '').toLowerCase().indexOf(k) >= 0
                    || String(g.luo_summary || '').toLowerCase().indexOf(k) >= 0;
            });
        }
        list.sort(function (a, b) {
            return sort === 'new' ? b.luo_id - a.luo_id : (b.luo_likes || 0) - (a.luo_likes || 0);
        });

        var page = Math.max(1, Number(p.get('page')) || 1);
        var size = Math.min(30, Number(p.get('size')) || 9);
        return {
            total: list.length, page: page, size: size,
            list: list.slice((page - 1) * size, page * size)
        };
    }

    window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();

        if (url.indexOf('/api/') < 0) return realFetch(input, init);

        var path = url.split('/api/')[1].split('?')[0].replace(/\/$/, '');
        var p = qs(url);
        var seg = path.split('/');

        try {
            /* ---- 列表 / 搜索 ---- */
            if (path === 'guides' && method === 'GET') {
                return reply(wrap(filterGuides(p)));
            }
            if (path === 'guides/search' && method === 'GET') {
                var kw = (p.get('kw') || '').trim();
                var hit = kw ? (D.guides || []).filter(function (g) {
                    return (g.luo_title + g.luo_summary + g.luo_dest).indexOf(kw) >= 0;
                }) : [];
                return reply(wrap({ kw: kw, total: hit.length, list: hit }));
            }

            /* ---- 详情 ---- */
            if (seg[0] === 'guides' && seg.length === 2 && method === 'GET') {
                var d = D.details[seg[1]];
                return d ? reply(wrap({ guide: d.guide, comments: d.comments, related: d.related }))
                         : reply({ code: 4004, msg: '攻略不存在', message: '攻略不存在', data: null });
            }

            /* ---- 点赞 / 收藏 / 评论 / AI 速读 ---- */
            if (seg[0] === 'guides' && seg[2] === 'like') {
                var g1 = (D.guides || []).filter(function (x) { return String(x.luo_id) === seg[1]; })[0];
                return reply(wrap({ likes: (g1 ? g1.luo_likes : 0) + 1, counted: true }, '顶成功'));
            }
            if (seg[0] === 'guides' && seg[2] === 'favorite') {
                var id = Number(seg[1]);
                var fav = readFav();
                var has = fav.indexOf(id) >= 0;
                if (method === 'POST' && !has) { fav.push(id); writeFav(fav); has = true; }
                if (method === 'DELETE' && has) {
                    fav = fav.filter(function (x) { return x !== id; }); writeFav(fav); has = false;
                }
                return reply(wrap({ favorited: has, total: fav.length }));
            }
            if (seg[0] === 'guides' && seg[2] === 'comments' && method === 'POST') {
                var body = {};
                try { body = JSON.parse((init && init.body) || '{}'); } catch (e) { }
                var u = readUser() || { nickname: '演示用户' };
                return reply(wrap({
                    id: Date.now(), luo_content: String(body.content || ''), luo_stars: 5,
                    luo_nickname: u.nickname, luo_created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
                }, '评论成功'));
            }
            if (seg[0] === 'guides' && seg[2] === 'ai') {
                var dd = D.details[seg[1]];
                var txt = dd ? ('【静态演示】' + dd.guide.luo_title + '：' + dd.guide.luo_summary
                    + '。' + String(dd.guide.luo_content || '').replace(/\s+/g, '').slice(0, 90)
                    + '…（部署到本地后由 DeepSeek-V4-Flash 实时生成）')
                    : '【静态演示】AI 速读需要本地后端。';
                return reply(wrap({ summary: txt, model: 'static-demo' }));
            }

            /* ---- 目的地 ---- */
            if (path === 'destinations' && method === 'GET') return reply(wrap(D.dests || []));
            if (seg[0] === 'destinations' && seg.length === 2 && method === 'GET') {
                var dst = D.destDetails[seg[1]];
                return dst ? reply(wrap(dst))
                           : reply({ code: 4004, msg: '目的地不存在', message: '目的地不存在', data: null });
            }

            /* ---- 登录 / 我的 ---- */
            if (path === 'auth/login' || path === 'auth/register') {
                var demo = { id: 1, username: 'luo_demo', nickname: '演示用户', role: 'admin' };
                localStorage.setItem(KEY_USER, JSON.stringify(demo));
                return reply(wrap({ token: 'mock-token', user: demo }, '演示账号已登录'));
            }
            if (path === 'auth/me') {
                var me = readUser() || { id: 1, username: 'luo_demo', nickname: '演示用户', role: 'admin' };
                if (method === 'PUT') {
                    var b2 = {};
                    try { b2 = JSON.parse((init && init.body) || '{}'); } catch (e) { }
                    if (b2.nickname) { me.nickname = b2.nickname; localStorage.setItem(KEY_USER, JSON.stringify(me)); }
                }
                return reply(wrap({ user: me }));
            }
            if (path === 'my/favorites') {
                var ids = readFav();
                var rows = (D.guides || []).filter(function (g) { return ids.indexOf(g.luo_id) >= 0; })
                    .map(function (g) { return Object.assign({ fav_at: '2026-12-14 10:00:00' }, g); });
                return reply(wrap({ total: rows.length, list: rows }));
            }
            if (path === 'my/guides') {
                var mine = (D.guides || []).slice(0, 3).map(function (g) {
                    return Object.assign({ luo_comments: 1 }, g);
                });
                return reply(wrap({ total: mine.length, list: mine }));
            }
            if (path === 'my/stats') {
                return reply(wrap({ guides: 3, favorites: readFav().length, comments: 2, likes: 12 }));
            }

            /* ---- AI 语音/流式：静态环境不支持 ---- */
            if (path.indexOf('ai/') === 0) {
                return reply({ code: 5001, msg: '静态演示环境不支持该功能，请在本地运行后端', message: '静态演示环境不支持该功能，请在本地运行后端', data: null }, 200);
            }

            /* ---- 其他写操作 ---- */
            return reply({ code: 4001, msg: '静态演示环境仅支持浏览', message: '静态演示环境仅支持浏览', data: null });
        } catch (e) {
            console.error('[luo][mock] 处理失败', path, e);
            return reply({ code: 5000, msg: String(e.message || e), message: String(e.message || e), data: null });
        }
    };

    console.log('[luo] 已启用静态演示数据（GitHub Pages），接口由本地 JSON 代替');
})();

/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 我的：登录态校验 + 收藏 + 搜索历史 + 账号设置
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };

    var token = localStorage.getItem('luo_token');
    var user = null;
    try { user = JSON.parse(localStorage.getItem('luo_user') || 'null'); } catch (e) { user = null; }

    if (!token || !user) {
        location.href = 'login.html?to=' + encodeURIComponent('profile.html');
        return;
    }

    var esc = window.luoUtil.esc;

    function readFav() {
        try { return JSON.parse(localStorage.getItem('luo_fav') || '[]'); } catch (e) { return []; }
    }

    function readHis() {
        try { return JSON.parse(localStorage.getItem('luo_search_his') || '[]'); } catch (e) { return []; }
    }

    /* ---------- 头部信息 ---------- */
    $('luoAvatar').textContent = String(user.nickname || '行').charAt(0);
    $('luoNickname').textContent = user.nickname || user.username;
    $('luoSubline').textContent = '@' + user.username + ' · ' + (user.role === 'admin' ? '管理员' : '普通用户');

    if (user.role === 'admin') {
        var entry = $('luoAdminEntry');
        var line = $('luoAdminLine');
        if (entry) entry.hidden = false;
        if (line) line.hidden = false;
    }

    $('luoFavCount').textContent = readFav().length;
    $('luoHisCount').textContent = readHis().length;

    /* 统计改为服务端口径：收藏 / 我发布的游记 / 评论 */
    fetch('/api/my/stats', { headers: { Authorization: 'Bearer ' + token } })
        .then(function (r) { return r.json(); })
        .then(function (j) {
            if (j.code !== 0) return;
            $('luoFavCount').textContent = j.data.favorites;
            $('luoHisCount').textContent = j.data.guides;
            var el = document.getElementById('luoHisLabel');
            if (el) el.textContent = '我发布的游记';
        })
        .catch(function () { });

    /* ---------- 三个面板 ---------- */
    function noteCard(g, sub) {
        return '<article class="luo_note">' +
            '<a class="luo_note__link" href="guide-detail.html?id=' + g.luo_id + '">' +
                '<img class="luo_note__pic" src="images/' + esc(g.luo_cover) + '" alt="' + esc(g.luo_title) + '" loading="lazy">' +
                '<div class="luo_note__body">' +
                    '<h2 class="luo_note__title">' + esc(g.luo_title) + '</h2>' +
                    '<p class="luo_note__desc">' + sub + '</p>' +
                '</div>' +
            '</a>' +
        '</article>';
    }

    async function renderFav() {
        $('luoPanel').innerHTML = '<div class="luo_empty">加载收藏…</div>';
        try {
            var r = await fetch('/api/my/favorites', { headers: { Authorization: 'Bearer ' + token } });
            var j = await r.json();
            if (j.code !== 0) throw new Error(j.message);
            var list = j.data.list || [];
            if (!list.length) {
                $('luoPanel').innerHTML = '<div class="luo_empty">还没有收藏。在游记详情页点「收藏」就会出现在这里。</div>';
                return;
            }
            $('luoPanel').innerHTML = '<div class="luo_rows">' + list.map(function (g) {
                return noteCard(g, esc(g.luo_dest || '') + ' · ' + g.luo_days + ' 天　收藏于 '
                    + String(g.fav_at || '').slice(0, 10));
            }).join('') + '</div>';
        } catch (e) {
            $('luoPanel').innerHTML = '<div class="luo_empty">收藏加载失败：' + esc(e.message) + '</div>';
        }
    }

    async function renderMine() {
        $('luoPanel').innerHTML = '<div class="luo_empty">加载我的游记…</div>';
        try {
            var r = await fetch('/api/my/guides', { headers: { Authorization: 'Bearer ' + token } });
            var j = await r.json();
            if (j.code !== 0) throw new Error(j.message);
            var list = j.data.list || [];
            var head = '<div class="luo_my_bar"><span>共 ' + list.length + ' 篇</span>'
                + '<button class="luo_btn luo_is_primary" id="luoNewGuide" type="button">写游记</button></div>';

            if (!list.length) {
                $('luoPanel').innerHTML = head + '<div class="luo_empty">还没发布过游记。</div>';
            } else {
                $('luoPanel').innerHTML = head + '<div class="luo_rows">' + list.map(function (g) {
                    return noteCard(g, esc(g.luo_dest || '') + ' · ' + g.luo_days + ' 天　'
                        + g.luo_views + ' 浏览 · ' + g.luo_comments + ' 评论')
                        .replace('</article>', '<button class="luo_del" data-id="' + g.luo_id + '" type="button">删除</button></article>');
                }).join('') + '</div>';
            }

            var nb = $('luoNewGuide');
            if (nb) nb.addEventListener('click', function () { location.href = 'publish.html'; });

            Array.prototype.forEach.call($('luoPanel').querySelectorAll('.luo_del'), function (b) {
                b.addEventListener('click', async function () {
                    if (!confirm('删除这篇游记？评论与收藏会一起删除。')) return;
                    var rr = await fetch('/api/guides/' + b.dataset.id, {
                        method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
                    });
                    var jj = await rr.json();
                    if (jj.code !== 0) { alert(jj.message); return; }
                    renderMine();
                });
            });
        } catch (e) {
            $('luoPanel').innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
        }
    }

    function renderHis() {
        var his = readHis();

        $('luoPanel').innerHTML = his.length
            ? '<div class="luo_filter_opts">' + his.map(function (k) {
                return '<a href="guide-list.html?kw=' + encodeURIComponent(k) + '">' + esc(k) + '</a>';
            }).join('') + '</div>'
            : '<div class="luo_empty">还没有搜索记录</div>';
    }

    function renderSet() {
        $('luoPanel').innerHTML =
            '<div class="luo_auth_card" style="width:460px;padding:26px 28px">' +
                '<div class="luo_field" style="margin-top:0">' +
                    '<label>用户名</label><input value="' + esc(user.username) + '" disabled>' +
                '</div>' +
                '<div class="luo_field">' +
                    '<label>昵称</label><input id="luoNickInput" value="' + esc(user.nickname) + '">' +
                '</div>' +
                '<div class="luo_field">' +
                    '<label>角色</label><input value="' + esc(user.role) + '" disabled>' +
                '</div>' +
                '<button class="luo_btn luo_is_primary" id="luoSaveNick" style="width:100%;height:40px;margin-top:8px">保存</button>' +
                '<div class="luo_tip">昵称修改保存在本地浏览器；如需入库，可在后台用户管理中修改。</div>' +
            '</div>';

        $('luoSaveNick').addEventListener('click', async function () {
            var v = $('luoNickInput').value.trim();
            if (v.length < 2 || v.length > 16) { alert('昵称 2-16 个字'); return; }

            var btn = this;
            btn.disabled = true;
            try {
                var r = await fetch('/api/auth/me', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                    body: JSON.stringify({ nickname: v })
                });
                var j = await r.json();
                if (j.code !== 0) throw new Error(j.message);

                user.nickname = v;
                localStorage.setItem('luo_user', JSON.stringify(user));
                $('luoNickname').textContent = v;
                $('luoAvatar').textContent = v.charAt(0);
                btn.textContent = '已保存';
                setTimeout(function () { btn.textContent = '保存'; }, 1200);
                console.log('[luo] 昵称已入库', v);
            } catch (e) {
                alert(e.message);
            } finally {
                btn.disabled = false;
            }
        });
    }

    $('luoTabs').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;

        Array.prototype.forEach.call(this.children, function (x) { x.classList.remove('luo_is_on'); });
        b.classList.add('luo_is_on');

        ({ fav: renderFav, mine: renderMine, his: renderHis, set: renderSet })[b.dataset.tab]();
    });

    var logout = $('luoLogout');
    if (logout) {
        logout.addEventListener('click', function () {
            localStorage.removeItem('luo_token');
            localStorage.removeItem('luo_user');
            location.href = 'index.html';
        });
    }

    renderFav();
    console.log('[luo] 我的页面', user);
})();

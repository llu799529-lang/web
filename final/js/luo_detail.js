/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 游记详情页：URL 取 id → /api/guides/:id → 渲染头图、正文、评论、相关
 * 额外：/api/guides/:id/ai 生成「AI 速读」，失败时静默隐藏，不影响正文
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var id = new URLSearchParams(location.search).get('id');
    var guide = null;

    var esc = window.luoUtil.esc;

    /* 正文：第一段作导语，其余按段落排版 */
    function renderArticle(text) {
        var paras = String(text || '').split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean);
        if (!paras.length) return '<p>这篇游记还没有正文。</p>';

        var html = '<p class="luo_lead">' + esc(paras[0]) + '</p>';
        paras.slice(1).forEach(function (p, i) {
            /* 每三段插一个小标题，阅读节奏更像游记 */
            if (i === 2) html += '<h2>路上的细节</h2>';
            if (i === 4) html += '<h2>花费与建议</h2>';
            html += '<p>' + esc(p) + '</p>';
        });
        return html;
    }

    function renderComments(list, gid) {
        var token = localStorage.getItem('luo_token');
        var items = (list || []).map(function (c) {
            return '<div class="luo_cm">' +
                '<div class="luo_cm_head"><b>' + esc(c.luo_nickname) + '</b>' +
                '<span class="luo_stars">' + '★'.repeat(c.luo_stars) +
                '<em>' + String(c.luo_created_at || '').slice(0, 10) + '</em></span></div>' +
                '<p>' + esc(c.luo_content) + '</p>' +
            '</div>';
        }).join('');

        var html = '<h2 id="comment">网友评论</h2>'
            + '<div id="luoCmList">' + (items || '<p class="luo_cm_empty">还没有评论，来说两句。</p>') + '</div>';

        if (token) {
            html += '<form class="luo_cm_form" id="luoCmForm">'
                + '<textarea id="luoCmInput" rows="3" maxlength="300" placeholder="说说你的经验：季节、预算、避坑…"></textarea>'
                + '<div class="luo_cm_ops"><span id="luoCmTip">0/300</span>'
                + '<button class="luo_btn luo_is_primary" type="submit">发表评论</button></div>'
                + '</form>';
        } else {
            html += '<p class="luo_cm_login"><a href="login.html?to='
                + encodeURIComponent('guide-detail.html?id=' + gid) + '">登录</a> 后可以发表评论</p>';
        }
        return html;
    }

    function bindComment(gid) {
        var form = $('luoCmForm');
        if (!form) return;

        var input = $('luoCmInput');
        var tip = $('luoCmTip');
        input.addEventListener('input', function () {
            tip.textContent = this.value.length + '/300';
        });

        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            var content = input.value.trim();
            if (content.length < 2) { alert('评论至少 2 个字'); return; }

            var btn = form.querySelector('button');
            btn.disabled = true;
            btn.textContent = '发表中…';

            try {
                var r = await fetch('/api/guides/' + gid + '/comments', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: 'Bearer ' + localStorage.getItem('luo_token')
                    },
                    body: JSON.stringify({ content: content, stars: 5 })
                });
                var j = await r.json();
                if (j.code !== 0) throw new Error(j.message || '发表失败');

                var d = j.data;
                var box = $('luoCmList');
                var empty = box.querySelector('.luo_cm_empty');
                if (empty) empty.remove();
                box.insertAdjacentHTML('afterbegin',
                    '<div class="luo_cm is_new"><div class="luo_cm_head"><b>' + esc(d.luo_nickname) + '</b>'
                    + '<span class="luo_stars">★★★★★<em>' + String(d.luo_created_at).slice(0, 10) + '</em></span></div>'
                    + '<p>' + esc(d.luo_content) + '</p></div>');

                input.value = '';
                tip.textContent = '0/300';
                console.log('[luo] 评论成功', d);
            } catch (err) {
                alert(err.message);
            } finally {
                btn.disabled = false;
                btn.textContent = '发表评论';
            }
        });
    }

    function bindFavorite(gid) {
        var btn = $('luoFavBtn');
        if (!btn) return;

        var token = localStorage.getItem('luo_token');
        var on = false;

        function paint() {
            $('luoFavIc').textContent = on ? '★' : '☆';
            $('luoFavTxt').textContent = on ? '已收藏' : '收藏';
            btn.classList.toggle('luo_is_on', on);
        }

        if (token) {
            fetch('/api/guides/' + gid + '/favorite', {
                headers: { Authorization: 'Bearer ' + token }
            }).then(function (r) { return r.json(); }).then(function (j) {
                if (j.code === 0) { on = !!j.data.favorited; paint(); }
            }).catch(function () { });
        }

        btn.addEventListener('click', async function () {
            if (!token) {
                location.href = 'login.html?to=' + encodeURIComponent('guide-detail.html?id=' + gid);
                return;
            }
            btn.disabled = true;
            try {
                var r = await fetch('/api/guides/' + gid + '/favorite', {
                    method: on ? 'DELETE' : 'POST',
                    headers: { Authorization: 'Bearer ' + token }
                });
                var j = await r.json();
                if (j.code !== 0) throw new Error(j.message || '操作失败');
                on = !!j.data.favorited;
                paint();
                console.log('[luo] 收藏状态', on, j.message);
            } catch (e) {
                alert(e.message);
            } finally {
                btn.disabled = false;
            }
        });
    }

    async function loadAiSummary() {
        var article = $('luoArticle');
        if (!article) return;

        var box = document.createElement('div');
        box.className = 'luo_ai_box';
        box.innerHTML = '<h4>AI 速读 <span style="font-weight:normal;color:#c99a56">生成中…</span></h4>'
            + '<p>正在让大模型读这篇游记，稍等一下。</p>';
        article.insertBefore(box, article.firstChild);

        try {
            var r = await fetch('/api/guides/' + id + '/ai', { method: 'POST' });
            var j = await r.json();
            if (j.code !== 0) throw new Error(j.message || ('code=' + j.code));

            box.innerHTML = '<h4>AI 速读</h4><p>' + esc(j.data.summary) + '</p>'
                + '<div class="luo_ai_tip">由 ' + esc(j.data.model) + ' 生成，仅供参考</div>';
            console.log('[luo][AI] 摘要就绪', j.data);
        } catch (e) {
            box.parentNode.removeChild(box);
            console.warn('[luo][AI] 摘要不可用：' + e.message);
        }
    }

    async function load() {
        if (!id) {
            $('luoArticle').innerHTML = '<div class="luo_empty">缺少 id 参数，请从列表页进入</div>';
            return;
        }

        try {
            var d = await window.luoApi.guide(id);
            var g = d.guide;
            guide = g;

            document.title = g.luo_title + ' - 马蜂窝';

            $('luoCoverImg').src = 'images/' + g.luo_cover;
            $('luoTitle').textContent = g.luo_title;
            $('luoMeta').innerHTML =
                '<span>' + esc(g.luo_dest) + ' · ' + esc(g.luo_region) + '</span>' +
                '<span>' + g.luo_days + ' 天</span>' +
                '<span>人均 ' + g.luo_cost + ' 元</span>' +
                '<span>' + g.luo_views + ' 次浏览</span>';
            $('luoCrumbs').innerHTML = '<a href="guide-list.html?dest=' + encodeURIComponent(g.luo_dest) + '">'
                + esc(g.luo_dest) + '</a>';

            $('luoArticle').innerHTML = renderArticle(g.luo_content) + renderComments(d.comments, id);
            bindComment(id);
            bindFavorite(id);

            $('luoAvatar').textContent = String(g.luo_author || '行').charAt(0).toUpperCase();
            $('luoAuthor').textContent = g.luo_author || '匿名';
            $('luoAuthorSub').textContent = '写于 ' + String(g.luo_created_at || '').slice(0, 10);
            $('luoLikeNum').textContent = g.luo_likes;

            $('luoFacts').innerHTML =
                '行程天数：<b>' + g.luo_days + ' 天</b><br>' +
                '人均花费：<b>' + g.luo_cost + ' 元</b><br>' +
                '最佳季节：' + esc(g.luo_season || '四季皆宜') + '<br>' +
                '目的地：' + esc(g.luo_dest);

            $('luoRelBox').innerHTML = (d.related || []).map(function (r) {
                return '<a class="luo_rel" href="guide-detail.html?id=' + r.luo_id + '">' +
                    '<img src="images/' + esc(r.luo_cover) + '" alt="">' +
                    '<span><b>' + esc(r.luo_title) + '</b>' +
                    '<span>' + r.luo_days + ' 天 · ' + r.luo_likes + ' 赞</span></span></a>';
            }).join('') || '<p style="font-size:12px;color:#999">暂无</p>';

            /* 正文渲染完再异步补 AI 摘要 */
            loadAiSummary();
        } catch (e) {
            $('luoArticle').innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
        }
    }

    $('luoLikeBtn').addEventListener('click', async function () {
        if (!id) return;
        try {
            var r = await window.luoApi.like(id);
            $('luoLikeNum').textContent = r.likes;
            this.classList.add('luo_is_on');
        } catch (e) {
            console.warn('[luo] 点赞失败', e.message);
        }
    });

    load();
    console.log('[luo] 详情页就绪 id=' + id);
})();

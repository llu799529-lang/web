/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 攻略列表页：目的地 / 天数 / 排序筛选，关键词搜索，分页，URL 参数联动
 * 渲染结构沿用首页的游记卡片（.luo_note），保证版式与还原页一致。
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var state = { dest: '全部', days: 0, sort: 'likes', kw: '', page: 1, size: 6 };

    var esc = window.luoUtil.esc;

    /* URL 里带的筛选条件（首页跳转过来的 kw / sort） */
    function readUrl() {
        var sp = new URLSearchParams(location.search);
        if (sp.get('dest')) state.dest = sp.get('dest');
        if (sp.get('kw')) state.kw = sp.get('kw');
        if (sp.get('sort')) state.sort = sp.get('sort');
        if (sp.get('page')) state.page = Math.max(1, Number(sp.get('page')) || 1);
    }

    /* 一条游记卡片：与首页 HTML 结构一致 */
    function noteHtml(g) {
        return '<article class="luo_note">' +
            '<a href="guide-detail.html?id=' + g.luo_id + '" class="luo_note__link">' +
                '<img src="images/' + esc(g.luo_cover) + '" alt="' + esc(g.luo_title) + '" class="luo_note__pic" loading="lazy">' +
                '<div class="luo_note__body">' +
                    '<h2 class="luo_note__title">' + esc(g.luo_title) + '</h2>' +
                    '<p class="luo_note__desc">' + esc(g.luo_summary) + '</p>' +
                    '<div class="luo_note__meta">' +
                        '<span class="luo_note__place">' + esc(g.luo_dest) + '</span>' +
                        '<span class="luo_note__author">by ' + esc(g.luo_author) + '</span>' +
                        '<span class="luo_note__views">' + g.luo_views + '/' + g.luo_days + '</span>' +
                        '<span class="luo_note__like">' + g.luo_likes + '</span>' +
                    '</div>' +
                '</div>' +
            '</a>' +
        '</article>';
    }

    async function load() {
        $('luoRows').innerHTML = '<div class="luo_empty">正在加载…</div>';

        try {
            var d = await window.luoApi.guides({
                dest: state.dest,
                kw: state.kw,
                page: state.page,
                size: state.size,
                sort: state.sort
            });

            var list = d.list || [];

            /* 天数筛选在前端收敛（接口只保证分页与关键词） */
            if (state.days) {
                list = list.filter(function (g) { return g.luo_days <= state.days; });
            }

            $('luoListTitle').textContent = state.kw
                ? ('搜索「' + state.kw + '」')
                : (state.dest === '全部' ? '全部攻略' : state.dest + ' 攻略');
            $('luoListCount').textContent = '共 ' + d.total + ' 篇';

            $('luoRows').innerHTML = list.length
                ? list.map(noteHtml).join('')
                : '<div class="luo_empty">没有符合条件的内容，换个筛选条件试试</div>';

            renderPager(d.total);
        } catch (e) {
            $('luoRows').innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
        }
    }

    function renderPager(total) {
        var pages = Math.max(1, Math.ceil(total / state.size));
        var html = '<button ' + (state.page <= 1 ? 'disabled' : '') + ' data-p="' + (state.page - 1) + '">上一页</button>';

        for (var i = 1; i <= pages; i++) {
            html += '<button class="' + (i === state.page ? 'luo_is_on' : '') + '" data-p="' + i + '">' + i + '</button>';
        }

        html += '<button ' + (state.page >= pages ? 'disabled' : '') + ' data-p="' + (state.page + 1) + '">下一页</button>';
        $('luoPager').innerHTML = html;
    }

    /* 目的地筛选项由接口生成 */
    async function initDests() {
        try {
            var list = await window.luoApi.dests();
            var box = $('luoFiltDest');

            box.innerHTML = '<button data-dest="全部">全部</button>' +
                list.map(function (x) {
                    return '<button data-dest="' + esc(x.luo_name) + '">' + esc(x.luo_name) + '</button>';
                }).join('');

            Array.prototype.forEach.call(box.children, function (b) {
                if (b.dataset.dest === state.dest) b.classList.add('luo_is_on');
            });
        } catch (e) {
            console.warn('[luo] 目的地筛选加载失败', e.message);
        }
    }

    function bindGroup(id, key, cast) {
        var box = $(id);
        if (!box) return;

        box.addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;

            Array.prototype.forEach.call(box.children, function (x) { x.classList.remove('luo_is_on'); });
            b.classList.add('luo_is_on');

            state[key] = cast ? cast(b.dataset[key]) : b.dataset[key];
            state.page = 1;
            load();
        });
    }

    /* 分页 */
    $('luoPager').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-p]');
        if (!b || b.disabled) return;

        state.page = Number(b.dataset.p);
        var sp = new URLSearchParams(location.search);
        sp.set('page', state.page);
        history.replaceState(null, '', '?' + sp.toString());

        load();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    /* 关键词搜索 */
    $('luoListSearch').addEventListener('submit', function (e) {
        e.preventDefault();
        state.kw = $('luoListKw').value.trim();
        state.page = 1;
        load();
    });

    /* 热门 / 最新 标签 */
    $('luoListTabs').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-tab]');
        if (!b) return;

        Array.prototype.forEach.call(this.querySelectorAll('.luo_feed__tab'), function (x) {
            x.classList.remove('luo_feed__tab--active');
        });
        b.parentElement.classList.add('luo_feed__tab--active');

        state.sort = b.dataset.tab;
        state.page = 1;
        load();
    });

    readUrl();
    if (state.kw) $('luoListKw').value = state.kw;

    /* 排序按钮与 URL 同步 */
    Array.prototype.forEach.call($('luoFiltSort').children, function (b) {
        b.classList.toggle('luo_is_on', b.dataset.sort === state.sort);
    });
    Array.prototype.forEach.call($('luoListTabs').querySelectorAll('.luo_feed__tab'), function (li, i) {
        li.classList.toggle('luo_feed__tab--active', (i === 0) === (state.sort !== 'new'));
    });

    bindGroup('luoFiltDest', 'dest');
    bindGroup('luoFiltDays', 'days', Number);
    bindGroup('luoFiltSort', 'sort');

    initDests();
    load();

    console.log('[luo] 攻略列表页就绪', state);
})();

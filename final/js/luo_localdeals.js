/**
 * luoyabo | 409 | 2026-12-14 | DeepSeek-V4.1-Flash
 * 功能：去旅行 · 当地游 —— 商品卡片渲染、品类/地区/关键词筛选、品类导航浮层
 * 数据：/api/guides（真实后端），接口不可用时回退本地演示数据
 */
(function () {
    'use strict';

    var LUO_PAGE_SIZE = 12;
    var luoState = { list: [], dests: [], type: '全部', dest: '人气推荐', kw: '' };

    function luoEsc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function luoNum(n) {
        n = Number(n) || 0;
        return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(n);
    }

    /* 行程天数 → 原站角标 */
    function luoTagOf(days) {
        return Number(days) <= 1 ? '一日游' : '多日游';
    }

    /* 把攻略数据映射成原站的「当地游商品」结构 */
    function luoToProduct(g) {
        return {
            id: g.luo_id,
            title: g.luo_title,
            cover: 'images/' + g.luo_cover,
            price: g.luo_cost,
            sold: g.luo_views,
            shop: g.luo_author,
            dest: g.luo_dest,
            region: g.luo_region,
            days: g.luo_days,
            likes: g.luo_likes,
            tag: luoTagOf(g.luo_days)
        };
    }

    function luoFiltered() {
        var kw = luoState.kw.trim().toLowerCase();
        return luoState.list.filter(function (p) {
            if (luoState.type !== '全部' && p.tag !== luoState.type) return false;
            if (luoState.dest !== '人气推荐' && p.dest !== luoState.dest) return false;
            if (kw && (p.title + p.dest + p.shop).toLowerCase().indexOf(kw) < 0) return false;
            return true;
        });
    }

    function luoRenderTabs() {
        var counts = {};
        luoState.list.forEach(function (p) { counts[p.dest] = (counts[p.dest] || 0) + 1; });
        var tops = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
        var names = ['人气推荐'].concat(tops);
        var box = document.getElementById('luoLdTabs');
        box.innerHTML = names.map(function (n) {
            return '<li><button type="button" data-dest="' + luoEsc(n) + '"' +
                (n === luoState.dest ? ' class="luo_is_on"' : '') + '>' + luoEsc(n) + '</button></li>';
        }).join('');
    }

    function luoRenderCards() {
        var rows = luoFiltered().slice(0, LUO_PAGE_SIZE);
        var box = document.getElementById('luoLdCards');
        if (!rows.length) {
            box.innerHTML = '<li class="luo_ld_empty">没有匹配的产品，换个筛选条件试试</li>';
            return;
        }
        box.innerHTML = rows.map(function (p) {
            return '<li><a href="guide-detail.html?id=' + p.id + '">' +
                '<div class="luo_ld_img"><img src="' + luoEsc(p.cover) + '" alt="' + luoEsc(p.title) + '" loading="lazy">' +
                '<span class="luo_ld_tag">' + luoEsc(p.tag) + '</span></div>' +
                '<div class="luo_ld_cap"><h3>' + luoEsc(p.title) + '</h3>' +
                '<span class="luo_ld_price"><b>￥' + luoEsc(p.price) + '</b> 起</span>' +
                '<span class="luo_ld_sell">已售 ' + luoNum(p.sold) + ' |店铺:' + luoEsc(p.shop) + '</span>' +
                '</div></a></li>';
        }).join('');
    }

    function luoRenderGuides() {
        var rows = luoState.list.slice().sort(function (a, b) { return b.likes - a.likes; }).slice(0, 3);
        document.getElementById('luoLdGuides').innerHTML = rows.map(function (p) {
            return '<li><a href="guide-detail.html?id=' + p.id + '">' +
                '<img src="' + luoEsc(p.cover) + '" alt="' + luoEsc(p.title) + '" loading="lazy">' +
                '<span class="luo_ld_more">查看详情</span><p>' + luoEsc(p.title) + '</p></a></li>';
        }).join('');
    }

    /* 品类导航浮层：按大区列出站内目的地 */
    function luoRenderPanel(group) {
        var map = { '国内': '国内', '日韩': '海外', '东南亚': '海外', '港澳台': '海外', '欧美': '海外', '澳非': '海外' };
        var want = map[group] || '国内';
        var rows = luoState.dests.filter(function (d) { return d.luo_region === want; });
        var bd = document.getElementById('luoLdPanelBd');
        if (!rows.length) {
            bd.innerHTML = '<p style="color:#999">暂无该区域目的地</p>';
            return;
        }
        bd.innerHTML = '<dl class="luo_ld_dl"><dt>' + luoEsc(group) + '</dt><dd>' +
            rows.map(function (d) {
                return '<a href="destination-detail.html?id=' + d.luo_id + '">' + luoEsc(d.luo_name) + '</a>';
            }).join('<span class="luo_ld_split"></span>') + '</dd></dl>';
    }

    function luoBind() {
        var cat = document.getElementById('luoLdCat');
        var panel = document.getElementById('luoLdPanel');
        cat.addEventListener('mouseover', function (e) {
            var li = e.target.closest('li');
            if (!li) return;
            Array.prototype.forEach.call(cat.children, function (n) { n.classList.toggle('luo_is_on', n === li); });
            luoRenderPanel(li.dataset.group);
            panel.classList.add('luo_is_show');
        });
        cat.addEventListener('mouseleave', function () {
            panel.classList.remove('luo_is_show');
            Array.prototype.forEach.call(cat.children, function (n) { n.classList.remove('luo_is_on'); });
        });

        document.getElementById('luoLdTabs').addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;
            luoState.dest = b.dataset.dest;
            luoRenderTabs();
            luoRenderCards();
        });

        document.getElementById('luoLdNavbar').addEventListener('click', function (e) {
            var a = e.target.closest('a');
            if (!a) return;
            e.preventDefault();
            luoState.type = a.dataset.type;
            Array.prototype.forEach.call(this.children, function (li) { li.classList.toggle('luo_is_on', li === a.parentNode); });
            luoRenderCards();
        });

        var kw = document.getElementById('luoLdKw');
        function luoSearch() {
            luoState.kw = kw.value;
            luoRenderCards();
        }
        document.getElementById('luoLdBtn').addEventListener('click', luoSearch);
        kw.addEventListener('keydown', function (e) { if (e.key === 'Enter') luoSearch(); });
    }

    function luoLocalGuides() {
        var m = window.__LUO_MOCK_DATA__ || {};
        return { guides: m.guides || [], dests: m.dests || [] };
    }

    async function luoBoot() {
        var guides = [];
        var dests = [];
        try {
            guides = await window.luoApi.guides({ pageSize: 40 });
            dests = await window.luoApi.dests();
        } catch (err) {
            console.warn('[luo] 接口不可用，使用本地演示数据', err);
            var local = luoLocalGuides();
            guides = local.guides;
            dests = local.dests;
        }
        guides = (guides && guides.list) || guides || [];
        dests = (dests && dests.list) || dests || [];
        luoState.list = guides.map(luoToProduct);
        luoState.dests = dests;
        luoRenderTabs();
        luoRenderCards();
        luoRenderGuides();
        luoBind();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', luoBoot);
    else luoBoot();
})();

/**
 * luoyabo | 409 | 2026-12-14 | DeepSeek-V4.1-Flash
 * 功能：目的地页 —— 大区切换、关键词搜索、目的地卡片渲染
 * 数据：/api/destinations（真实后端），接口不可用时回退本地演示数据
 */
(function () {
    'use strict';

    /* 原站大区顺序；国家 → 大区映射 */
    var LUO_GROUPS = ['国内', '港澳台', '日韩', '东南亚', '南亚 西亚', '欧洲 美洲', '澳洲 非洲'];
    var LUO_COUNTRY_MAP = {
        '中国香港': '港澳台', '中国澳门': '港澳台', '中国台湾': '港澳台', '香港': '港澳台', '澳门': '港澳台', '台湾': '港澳台',
        '日本': '日韩', '韩国': '日韩',
        '泰国': '东南亚', '新加坡': '东南亚', '马来西亚': '东南亚', '越南': '东南亚', '印度尼西亚': '东南亚', '菲律宾': '东南亚',
        '印度': '南亚 西亚', '尼泊尔': '南亚 西亚', '斯里兰卡': '南亚 西亚', '迪拜': '南亚 西亚', '阿联酋': '南亚 西亚', '土耳其': '南亚 西亚',
        '法国': '欧洲 美洲', '西班牙': '欧洲 美洲', '意大利': '欧洲 美洲', '德国': '欧洲 美洲', '英国': '欧洲 美洲',
        '瑞士': '欧洲 美洲', '冰岛': '欧洲 美洲', '挪威': '欧洲 美洲', '希腊': '欧洲 美洲', '美国': '欧洲 美洲', '加拿大': '欧洲 美洲',
        '澳大利亚': '澳洲 非洲', '新西兰': '澳洲 非洲', '摩洛哥': '澳洲 非洲', '南非': '澳洲 非洲', '埃及': '澳洲 非洲', '肯尼亚': '澳洲 非洲'
    };

    var luoState = { list: [], group: '国内', kw: '' };

    function luoEsc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function luoGroupOf(d) {
        if (d.luo_region === '国内') return '国内';
        return LUO_COUNTRY_MAP[d.luo_country] || '欧洲 美洲';
    }

    function luoVisible() {
        var kw = luoState.kw.trim().toLowerCase();
        return luoState.list.filter(function (d) {
            if (!kw) return d.__group === luoState.group;
            return (d.luo_name + d.luo_country + (d.luo_tagline || '')).toLowerCase().indexOf(kw) >= 0;
        });
    }

    function luoRenderTabs() {
        var has = {};
        luoState.list.forEach(function (d) { has[d.__group] = true; });
        var names = LUO_GROUPS.filter(function (g) { return has[g]; });
        if (names.indexOf(luoState.group) < 0) luoState.group = names[0] || '国内';
        document.getElementById('luoMddTabs').innerHTML = names.map(function (g) {
            return '<li><button type="button" data-group="' + luoEsc(g) + '"' +
                (g === luoState.group ? ' class="luo_is_on"' : '') + '>' + luoEsc(g) + '</button></li>';
        }).join('');
    }

    function luoRenderPanel() {
        var rows = luoVisible();
        var box = document.getElementById('luoMddPanel');
        if (!rows.length) {
            box.innerHTML = '<div class="luo_mdd_empty">没有找到匹配的目的地</div>';
            return;
        }
        var head = luoState.kw.trim()
            ? '搜索结果'
            : luoEsc(luoState.group) + '<span>共 ' + rows.length + ' 个目的地</span>';
        box.innerHTML = '<div class="luo_mdd_item_hd">' + head + '</div>' +
            '<ul class="luo_mdd_list clearfix">' + rows.map(function (d) {
                return '<li><a href="destination-detail.html?id=' + d.luo_id + '">' +
                    '<img src="images/' + luoEsc(d.luo_cover) + '" alt="' + luoEsc(d.luo_name) + '" loading="lazy">' +
                    '<div class="luo_mdd_mask"><span class="luo_mdd_name">' + luoEsc(d.luo_name) + '</span>' +
                    '<span class="luo_mdd_tag">' + luoEsc(d.luo_tagline || d.luo_country) + '</span></div></a></li>';
            }).join('') + '</ul>';
    }

    function luoBind() {
        document.getElementById('luoMddTabs').addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;
            luoState.group = b.dataset.group;
            luoState.kw = '';
            document.getElementById('luoMddKw').value = '';
            luoRenderTabs();
            luoRenderPanel();
        });
        var kw = document.getElementById('luoMddKw');
        function luoSearch() {
            luoState.kw = kw.value;
            luoRenderPanel();
        }
        document.getElementById('luoMddBtn').addEventListener('click', luoSearch);
        kw.addEventListener('keydown', function (e) { if (e.key === 'Enter') luoSearch(); });
    }

    async function luoBoot() {
        var rows = [];
        try {
            rows = await window.luoApi.dests();
        } catch (err) {
            console.warn('[luo] 接口不可用，使用本地演示数据', err);
            rows = ((window.__LUO_MOCK_DATA__ || {}).dests) || [];
        }
        rows = (rows && rows.list) || rows || [];
        rows.sort(function (a, b) { return (b.luo_heat || 0) - (a.luo_heat || 0); });
        rows.forEach(function (d) { d.__group = luoGroupOf(d); });
        luoState.list = rows;
        luoRenderTabs();
        luoRenderPanel();
        luoBind();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', luoBoot);
    else luoBoot();
})();

/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 目的地列表 / 详情共用脚本
 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };

    var esc = window.luoUtil.esc;

    var isDetail = !!document.querySelector('.luo_dest_hero');

    /* ================= 列表 ================= */
    if (!isDetail) {
        var cache = [];

        async function loadList() {
            try {
                cache = await window.luoApi.dests();
                render('全部');
            } catch (e) {
                $('luoDestList').innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
            }
        }

        function render(region) {
            var list = region === '全部'
                ? cache
                : cache.filter(function (d) { return d.luo_region === region; });

            $('luoDestList').innerHTML = list.map(function (d) {
                return '<a class="luo_dcard" href="destination-detail.html?id=' + d.luo_id + '">' +
                    '<div class="luo_dcard__img">' +
                        '<img src="images/' + esc(d.luo_cover) + '" alt="' + esc(d.luo_name) + '" loading="lazy">' +
                    '</div>' +
                    '<div class="luo_dcard__body">' +
                        '<h3>' + esc(d.luo_name) + '</h3>' +
                        '<p>' + esc(d.luo_tagline) + '</p>' +
                        '<div class="luo_dcard__meta">' +
                            '<span>' + esc(d.luo_region) + '</span>' +
                            '<span>' + d.luo_days + ' 天</span>' +
                            '<span>' + d.luo_guides + ' 篇</span>' +
                        '</div>' +
                    '</div></a>';
            }).join('') || '<div class="luo_empty">这个区域还没有目的地</div>';
        }

        $('luoRegionFilter').addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;

            Array.prototype.forEach.call(this.children, function (x) { x.classList.remove('luo_is_on'); });
            b.classList.add('luo_is_on');
            render(b.dataset.region);
        });

        loadList();
        console.log('[luo] 目的地列表页就绪');
        return;
    }

    /* ================= 详情 ================= */
    var id = new URLSearchParams(location.search).get('id');

    async function loadDetail() {
        if (!id) {
            $('luoDestIntro').innerHTML = '<div class="luo_empty">缺少 id 参数</div>';
            return;
        }

        try {
            var d = await window.luoApi.dest(id);
            var x = d.dest;

            document.title = x.luo_name + '旅游攻略 - 马蜂窝';

            $('luoDestCover').src = 'images/' + x.luo_cover;
            $('luoDestName').textContent = x.luo_name;
            $('luoDestTag').textContent = x.luo_tagline;
            $('luoDestCrumb').textContent = x.luo_name;
            $('luoDestFacts').innerHTML =
                '<span>' + esc(x.luo_region) + ' · ' + esc(x.luo_country) + '</span>' +
                '<span>最佳季节 ' + esc(x.luo_season) + '</span>' +
                '<span>建议 ' + x.luo_days + ' 天</span>' +
                '<span>' + d.guides.length + ' 篇游记</span>';

            $('luoDestIntro').innerHTML =
                '<h2>关于' + esc(x.luo_name) + '</h2>' +
                String(x.luo_intro || '').split('\n').filter(Boolean)
                    .map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');

            $('luoDestTips').innerHTML =
                '最佳季节：<b>' + esc(x.luo_season) + '</b><br>' +
                '建议天数：<b>' + x.luo_days + ' 天</b><br>' +
                '所属区域：' + esc(x.luo_region);

            $('luoDestGuides').innerHTML = d.guides.map(function (g) {
                return '<a class="luo_rel" href="guide-detail.html?id=' + g.luo_id + '">' +
                    '<img src="images/' + esc(g.luo_cover) + '" alt="">' +
                    '<span><b>' + esc(g.luo_title) + '</b>' +
                    '<span>' + g.luo_days + ' 天 · ' + g.luo_likes + ' 赞</span></span></a>';
            }).join('') || '<p style="font-size:12px;color:#999">暂无游记</p>';
        } catch (e) {
            $('luoDestIntro').innerHTML = '<div class="luo_empty">加载失败：' + esc(e.message) + '</div>';
        }
    }

    loadDetail();
    console.log('[luo] 目的地详情 id=' + id);
})();

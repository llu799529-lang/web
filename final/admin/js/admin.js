/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 后台共用脚本：登录校验、侧栏高亮、仪表盘图表、三个实体的增删改查
 * 说明：所有数据都来自 /api/admin/*，未登录由后端返回 401，前端跳登录页。
 */
(function () {
    'use strict';

    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    var token = localStorage.getItem('luo_token');
    var user = null;
    try { user = JSON.parse(localStorage.getItem('luo_user') || 'null'); } catch (e) { user = null; }

    /* ---------- 1. 登录校验：非管理员一律挡在门外 ---------- */
    if (!token || !user || user.role !== 'admin') {
        document.body.innerHTML =
            '<div class="luo_adm_deny">' +
                '<h2>需要管理员登录</h2>' +
                '<p>后台所有接口都要求登录，未登录访问 /api/admin/* 会被服务端拒绝（401）。<br>' +
                '演示账号：luo_admin / admin123</p>' +
                '<a class="luo_btn luo_is_primary" href="../login.html?to=' +
                encodeURIComponent('admin/index.html') + '">去登录</a>' +
            '</div>';
        console.warn('[luo] 未以管理员身份登录，已拦截后台页面');
        return;
    }

    /* 顶栏显示当前账号 */
    var who = $('#admWho');
    if (who) who.textContent = user.nickname + '（' + user.username + '）';

    /* 侧栏高亮 */
    var page = document.body.dataset.page || '';
    $$('.luo_adm_menu a').forEach(function (a) {
        if (a.dataset.nav === page) a.classList.add('luo_is_on');
    });

    /* ---------- 2. 通用工具 ---------- */
    var esc = window.luoUtil.esc;

    var toastTimer = null;
    function toast(msg, isErr) {
        var el = $('#admToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'admToast';
            el.className = 'luo_adm_toast';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.className = 'luo_adm_toast luo_is_on' + (isErr ? ' err' : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.className = 'luo_adm_toast'; }, 2400);
    }

    /* 覆盖 luoApi：401 直接回登录页 */
    async function api(path, opt) {
        try {
            return await window.luoApi.admin(path, opt);
        } catch (e) {
            if (/401|登录|登录已过期/.test(e.message)) {
                location.href = '../login.html?to=' + encodeURIComponent('admin/index.html');
            }
            throw e;
        }
    }

    /* ---------- 3. 仪表盘 ---------- */
    function drawBar(canvas, data) {
        if (!canvas) return;
        var dpr = window.devicePixelRatio || 1;
        var w = canvas.clientWidth || 600, h = 260;
        canvas.width = w * dpr; canvas.height = h * dpr;
        var ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        var left = 74, right = 16, top = 12, bottom = 22;
        var iw = w - left - right, ih = h - top - bottom;
        var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([1]));
        var bh = ih / data.length;

        ctx.font = '11px "PingFang SC", sans-serif';
        ctx.textBaseline = 'middle';

        data.forEach(function (d, i) {
            var y = top + i * bh + bh * 0.18;
            var hh = bh * 0.64;
            var bw = iw * d.value / max;

            ctx.fillStyle = '#8b95a5';
            ctx.textAlign = 'right';
            ctx.fillText(d.name, left - 10, y + hh / 2);

            var g = ctx.createLinearGradient(left, 0, left + bw, 0);
            g.addColorStop(0, '#ffb340');
            g.addColorStop(1, '#ff9d00');
            ctx.fillStyle = g;
            ctx.fillRect(left, y, Math.max(bw, 1), hh);

            ctx.fillStyle = '#5b6472';
            ctx.textAlign = 'left';
            ctx.fillText(d.value, left + bw + 6, y + hh / 2);
        });
    }

    function drawLine(canvas, data) {
        if (!canvas) return;
        var dpr = window.devicePixelRatio || 1;
        var w = canvas.clientWidth || 420, h = 260;
        canvas.width = w * dpr; canvas.height = h * dpr;
        var ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        var left = 34, right = 14, top = 14, bottom = 26;
        var iw = w - left - right, ih = h - top - bottom;
        var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([1]));

        ctx.strokeStyle = '#eef1f5';
        ctx.lineWidth = 1;
        for (var i = 0; i <= 4; i++) {
            var y = top + ih * i / 4;
            ctx.beginPath();
            ctx.moveTo(left, y);
            ctx.lineTo(left + iw, y);
            ctx.stroke();
        }

        if (!data.length) return;

        var pts = data.map(function (d, i) {
            return {
                x: left + (data.length === 1 ? iw / 2 : iw * i / (data.length - 1)),
                y: top + ih - ih * d.value / max,
                v: d.value,
                k: d.day
            };
        });

        /* 面积 */
        var area = ctx.createLinearGradient(0, top, 0, top + ih);
        area.addColorStop(0, 'rgba(255,157,0,.28)');
        area.addColorStop(1, 'rgba(255,157,0,.02)');
        ctx.beginPath();
        ctx.moveTo(pts[0].x, top + ih);
        pts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
        ctx.lineTo(pts[pts.length - 1].x, top + ih);
        ctx.closePath();
        ctx.fillStyle = area;
        ctx.fill();

        /* 折线 */
        ctx.beginPath();
        pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
        ctx.strokeStyle = '#ff9d00';
        ctx.lineWidth = 2;
        ctx.stroke();

        /* 点与标签 */
        ctx.font = '10px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        pts.forEach(function (p, i) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();
            ctx.strokeStyle = '#ff9d00';
            ctx.lineWidth = 2;
            ctx.stroke();

            if (i % Math.ceil(pts.length / 6) === 0 || i === pts.length - 1) {
                ctx.fillStyle = '#9aa3b2';
                ctx.fillText(p.k, p.x, top + ih + 14);
            }
        });
    }

    async function initDashboard() {
        try {
            var d = await api('/stats');
            var c = d.cards;

            $('#admGuides').textContent = c.guides;
            $('#admAests').textContent = c.dests;
            $('#admUsers').textContent = c.users;
            $('#admViews').textContent = Number(c.views).toLocaleString();
            $('#admComment').textContent = c.comments + ' 条评论';
            $('#admLikes').textContent = Number(c.likes).toLocaleString() + ' 次点赞';

            drawBar($('#admChartDest'), d.byDest.filter(function (x) { return x.value > 0; }));
            drawLine($('#admChartDays'), d.byLength || d.byDays);

            $('#admTop').innerHTML = d.top.map(function (t, i) {
                return '<tr><td class="num">' + (i + 1) + '</td>' +
                    '<td>' + esc(t.title) + '</td>' +
                    '<td class="num">' + Number(t.views).toLocaleString() + '</td>' +
                    '<td class="num">' + t.likes + '</td></tr>';
            }).join('');

            console.log('[luo] 仪表盘数据', d);
        } catch (e) {
            toast('统计加载失败：' + e.message, true);
        }
    }

    /* ---------- 4. 实体管理 ---------- */
    var IMAGES = ['snow-village.jpg', 'snow-mountain.jpg', 'snow-lake.jpg', 'snow-cabin.jpg',
        'temple-gate.jpg', 'kyoto-street.jpg', 'old-town.jpg', 'coast-cliff.jpg',
        'canyon-road.jpg', 'desert-dune.jpg', 'desert-road.jpg', 'valley.jpg',
        'waterfall.jpg', 'lake-mirror.jpg', 'dali-lake.jpg', 'qinghai-lake.jpg',
        'island-sea.jpg', 'bali-beach.jpg', 'alps.jpg', 'peach-blossom.jpg',
        'pottery.jpg', 'street-food.jpg', 'tokyo-city.jpg', 'banner.jpg'];

    var ENTITY = {
        guides: {
            title: '攻略',
            cols: ['ID', '封面', '标题', '目的地', '天数', '人均', '点赞', '浏览', '操作'],
            fields: [
                { k: 'title', label: '标题', type: 'text', full: true },
                { k: 'destId', label: '目的地', type: 'select', options: [] },
                { k: 'cover', label: '封面图', type: 'image' },
                { k: 'summary', label: '摘要', type: 'text', full: true },
                { k: 'days', label: '天数', type: 'number' },
                { k: 'cost', label: '人均花费', type: 'number' },
                { k: 'content', label: '正文', type: 'textarea', full: true }
            ],
            row: function (g) {
                return '<tr>' +
                    '<td class="num">' + g.luo_id + '</td>' +
                    '<td><img class="luo_adm_thumb" src="../images/' + esc(g.luo_cover) + '" alt=""></td>' +
                    '<td>' + esc(g.luo_title) + '</td>' +
                    '<td>' + esc(g.luo_dest) + '</td>' +
                    '<td class="num">' + g.luo_days + '</td>' +
                    '<td class="num">' + g.luo_cost + '</td>' +
                    '<td class="num">' + g.luo_likes + '</td>' +
                    '<td class="num">' + g.luo_views + '</td>' +
                    '<td><div class="luo_adm_ops">' +
                        '<button data-act="edit" data-id="' + g.luo_id + '">编辑</button>' +
                        '<button data-act="del" data-id="' + g.luo_id + '" class="danger">删除</button>' +
                    '</div></td></tr>';
            },
            payload: function (f) {
                return {
                    title: f.title, destId: Number(f.destId), cover: f.cover,
                    summary: f.summary, content: f.content,
                    days: Number(f.days) || 3, cost: Number(f.cost) || 0
                };
            }
        },

        dests: {
            title: '目的地',
            cols: ['ID', '封面', '名称', '区域', '国家', '最佳季节', '天数', '热度', '攻略数', '操作'],
            fields: [
                { k: 'name', label: '名称', type: 'text' },
                { k: 'region', label: '区域', type: 'select', options: ['国内', '海外'] },
                { k: 'country', label: '国家/省份', type: 'text' },
                { k: 'cover', label: '封面图', type: 'image' },
                { k: 'tagline', label: '一句话', type: 'text', full: true },
                { k: 'season', label: '最佳季节', type: 'text' },
                { k: 'days', label: '建议天数', type: 'number' },
                { k: 'heat', label: '热度', type: 'number' },
                { k: 'intro', label: '介绍', type: 'textarea', full: true }
            ],
            row: function (d) {
                return '<tr>' +
                    '<td class="num">' + d.luo_id + '</td>' +
                    '<td><img class="luo_adm_thumb" src="../images/' + esc(d.luo_cover) + '" alt=""></td>' +
                    '<td>' + esc(d.luo_name) + '</td>' +
                    '<td>' + esc(d.luo_region) + '</td>' +
                    '<td>' + esc(d.luo_country) + '</td>' +
                    '<td>' + esc(d.luo_season) + '</td>' +
                    '<td class="num">' + d.luo_days + '</td>' +
                    '<td class="num">' + d.luo_heat + '</td>' +
                    '<td class="num">' + d.luo_guides + '</td>' +
                    '<td><div class="luo_adm_ops">' +
                        '<button data-act="edit" data-id="' + d.luo_id + '">编辑</button>' +
                        '<button data-act="del" data-id="' + d.luo_id + '" class="danger">删除</button>' +
                    '</div></td></tr>';
            },
            payload: function (f) {
                return {
                    name: f.name, region: f.region, country: f.country, cover: f.cover,
                    tagline: f.tagline, season: f.season,
                    days: Number(f.days) || 3, heat: Number(f.heat) || 0, intro: f.intro
                };
            }
        },

        comments: {
            title: '评论',
            cols: ['ID', '所属游记', '用户', '评论内容', '星级', '时间', '操作'],
            fields: [
                { k: 'guideId', label: '游记 ID', type: 'number', createOnly: true },
                { k: 'content', label: '评论内容', type: 'textarea', full: true },
                { k: 'stars', label: '星级 1-5', type: 'number' }
            ],
            row: function (c) {
                var txt = String(c.luo_content || '');
                return '<tr>' +
                    '<td class="num">' + c.luo_id + '</td>' +
                    '<td>' + esc(c.luo_title || '#' + c.luo_guide_id) + '</td>' +
                    '<td>' + esc(c.luo_nickname || c.luo_username || '—') + '</td>' +
                    '<td title="' + esc(txt) + '">' + esc(txt.length > 24 ? txt.slice(0, 24) + '…' : txt) + '</td>' +
                    '<td class="num">' + '★'.repeat(Math.min(5, Number(c.luo_stars) || 0)) + '</td>' +
                    '<td class="num">' + String(c.luo_created_at || '').slice(0, 10) + '</td>' +
                    '<td><div class="luo_adm_ops">' +
                        '<button data-act="edit" data-id="' + c.luo_id + '">编辑</button>' +
                        '<button data-act="del" data-id="' + c.luo_id + '" class="danger">删除</button>' +
                    '</div></td></tr>';
            },
            payload: function (f, isNew) {
                var o = { content: f.content, stars: Number(f.stars) || 5 };
                if (isNew) o.guideId = Number(f.guideId) || 0;
                return o;
            }
        },

        users: {
            title: '用户',
            cols: ['ID', '用户名', '昵称', '角色', '注册时间', '操作'],
            fields: [
                { k: 'username', label: '用户名', type: 'text', createOnly: true },
                { k: 'password', label: '初始密码', type: 'password', createOnly: true },
                { k: 'nickname', label: '昵称', type: 'text' },
                { k: 'role', label: '角色', type: 'select', options: ['user', 'admin'] }
            ],
            row: function (u) {
                return '<tr>' +
                    '<td class="num">' + u.luo_id + '</td>' +
                    '<td>' + esc(u.luo_username) + '</td>' +
                    '<td>' + esc(u.luo_nickname) + '</td>' +
                    '<td><span class="luo_adm_badge' + (u.luo_role === 'admin' ? ' admin' : '') + '">'
                        + esc(u.luo_role) + '</span></td>' +
                    '<td class="num">' + String(u.luo_created_at).slice(0, 10) + '</td>' +
                    '<td><div class="luo_adm_ops">' +
                        '<button data-act="edit" data-id="' + u.luo_id + '">编辑</button>' +
                        '<button data-act="del" data-id="' + u.luo_id + '" class="danger">删除</button>' +
                    '</div></td></tr>';
            },
            payload: function (f, isNew) {
                var o = { nickname: f.nickname, role: f.role };
                if (isNew) { o.username = f.username; o.password = f.password; }
                return o;
            }
        }
    };

    /* 目的地实体在接口里叫 destinations */
    function apiPath() { return state.ent === 'dests' ? 'destinations' : state.ent; }

    var state = { ent: '', page: 1, size: 8, kw: '', total: 0, list: [], editing: null, destOptions: [] };

    async function loadDests() {
        try {
            var d = await api('/destinations?size=100&page=1');
            var rows = d.list || [];
            state.destOptions = rows.map(function (x) {
                return { id: x.luo_id, name: x.luo_name };
            });
        } catch (e) { /* 忽略 */ }
    }

    async function load() {
        var tbody = $('#admTbody');
        tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:#9aa3b2;padding:32px">加载中…</td></tr>';

        try {
            var path = state.ent === 'dests' ? 'destinations' : state.ent;
            var d = await api('/' + path + '?kw=' + encodeURIComponent(state.kw)
                + '&page=' + state.page + '&size=' + state.size);
            state.list = d.list;
            state.total = d.total;

            tbody.innerHTML = d.list.map(ENTITY[state.ent].row).join('') ||
                '<tr><td colspan="12" style="text-align:center;color:#9aa3b2;padding:32px">暂无数据</td></tr>';

            renderPager();
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:#c0392b;padding:32px">'
                + esc(e.message) + '</td></tr>';
        }
    }

    function renderPager() {
        var pages = Math.max(1, Math.ceil(state.total / state.size));
        var html = '<span>共 ' + state.total + ' 条　第 ' + state.page + '/' + pages + ' 页</span>';
        html += '<button data-p="' + (state.page - 1) + '" ' + (state.page <= 1 ? 'disabled' : '') + '>上一页</button>';

        for (var i = 1; i <= pages; i++) {
            if (pages > 7 && i > 2 && i < pages - 1 && Math.abs(i - state.page) > 1) {
                if (i === 3) html += '<button disabled>…</button>';
                continue;
            }
            html += '<button data-p="' + i + '" class="' + (i === state.page ? 'luo_is_on' : '') + '">' + i + '</button>';
        }

        html += '<button data-p="' + (state.page + 1) + '" ' + (state.page >= pages ? 'disabled' : '') + '>下一页</button>';
        $('#admPager').innerHTML = html;
    }

    /* 弹窗表单 */
    function openModal(record) {
        var ent = ENTITY[state.ent];
        var isNew = !record;
        state.editing = record || null;

        $('#admDialogTitle').textContent = (isNew ? '新增' : '编辑') + ent.title;

        var html = '';
        ent.fields.forEach(function (f) {
            if (f.createOnly && !isNew) return;
            var val = record ? record[f.k] : '';

            if (f.k === 'destId') {
                val = record ? record.luo_dest_id : '';
            }
            if (f.k === 'name') val = record ? record.luo_name : '';
            if (f.k === 'region') val = record ? record.luo_region : '国内';
            if (f.k === 'country') val = record ? record.luo_country : '';
            if (f.k === 'tagline') val = record ? record.luo_tagline : '';
            if (f.k === 'season') val = record ? record.luo_season : '';
            if (f.k === 'heat') val = record ? record.luo_heat : 0;
            if (f.k === 'intro') val = record ? record.luo_intro : '';
            if (f.k === 'nickname') val = record ? record.luo_nickname : '';
            if (f.k === 'role') val = record ? record.luo_role : 'user';
            if (f.k === 'days') val = record ? (record.luo_days || '') : 3;
            if (f.k === 'cost') val = record ? (record.luo_cost || '') : 0;
            if (f.k === 'title') val = record ? record.luo_title : '';
            if (f.k === 'summary') val = record ? record.luo_summary : '';
            if (f.k === 'content') val = record ? record.luo_content : '';
            if (f.k === 'cover') val = record ? record.luo_cover : 'snow-mountain.jpg';

            var input = '';

            if (f.type === 'textarea') {
                input = '<textarea name="' + f.k + '">' + esc(val) + '</textarea>';
            } else if (f.type === 'select') {
                var opts = f.k === 'destId'
                    ? state.destOptions.map(function (o) { return { v: o.id, t: o.name }; })
                    : (f.options || []).map(function (o) { return { v: o, t: o }; });

                input = '<select name="' + f.k + '">' + opts.map(function (o) {
                    return '<option value="' + esc(o.v) + '"' +
                        (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.t) + '</option>';
                }).join('') + '</select>';
            } else if (f.type === 'image') {
                input = '<select name="' + f.k + '">' + IMAGES.map(function (n) {
                    return '<option value="' + n + '"' + (n === val ? ' selected' : '') + '>' + n + '</option>';
                }).join('') + '</select>';
            } else {
                input = '<input type="' + f.type + '" name="' + f.k + '" value="' + esc(val) + '">';
            }

            html += '<div class="luo_adm_field"' + (f.full ? ' style="grid-column:1/-1"' : '') + '>' +
                '<label>' + f.label + '</label>' + input + '</div>';
        });

        $('#admForm').innerHTML = html;
        $('#admModal').classList.add('luo_is_on');
    }

    function closeModal() {
        $('#admModal').classList.remove('luo_is_on');
        state.editing = null;
    }

    async function save() {
        var form = $('#admForm');
        var f = {};
        $$('[name]', form).forEach(function (el) { f[el.name] = el.value; });

        var isNew = !state.editing;
        var payload = ENTITY[state.ent].payload(f, isNew);
        var id = state.editing && (state.editing.luo_id);

        try {
            if (isNew) {
                await api('/' + apiPath(), { method: 'POST', body: payload });
                toast('已新增');
            } else {
                await api('/' + apiPath() + '/' + id, { method: 'PUT', body: payload });
                toast('已保存');
            }
            closeModal();
            if (state.ent === 'dests') await loadDests();
            load();
        } catch (e) {
            toast(e.message, true);
        }
    }

    async function remove(id) {
        if (!confirm('确定删除这条记录吗？删除后不可恢复。')) return;
        try {
            await api('/' + apiPath() + '/' + id, { method: 'DELETE' });
            toast('已删除');
            if (state.ent === 'dests') await loadDests();
            load();
        } catch (e) {
            toast(e.message, true);
        }
    }

    function initEntity(ent) {
        state.ent = ent;

        $('#admAdd').addEventListener('click', function () { openModal(null); });
        $('#admSearchBtn').addEventListener('click', function () {
            state.kw = $('#admKw').value.trim();
            state.page = 1;
            load();
        });
        $('#admKw').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { state.kw = this.value.trim(); state.page = 1; load(); }
        });

        $('#admTbody').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-act]');
            if (!b) return;
            var id = Number(b.dataset.id);
            var rec = state.list.filter(function (x) { return x.luo_id === id; })[0];

            if (b.dataset.act === 'edit') openModal(rec);
            else remove(id);
        });

        $('#admPager').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-p]');
            if (!b || b.disabled) return;
            state.page = Number(b.dataset.p);
            load();
        });

        $('#admDialogClose').addEventListener('click', closeModal);
        $('#admCancel').addEventListener('click', closeModal);
        $('#admSave').addEventListener('click', save);
        $('#admModal').addEventListener('click', function (e) {
            if (e.target === this) closeModal();
        });

        loadDests().then(load);
    }

    /* ---------- 5. 入口 ---------- */
    if (page === 'dashboard') {
        initDashboard();
        window.addEventListener('resize', function () {
            clearTimeout(window.__luoResize);
            window.__luoResize = setTimeout(initDashboard, 220);
        });
    } else if (ENTITY[page]) {
        initEntity(page);
    }

    console.log('[luo] 后台就绪 · 页面=' + page + ' · 账号=' + user.username);
})();

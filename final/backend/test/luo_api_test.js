/**
 * luoyabo | 409 | 2026-12-10 | DeepSeek-V4.1-Flash
 * 接口回归测试：node test/luo_api_test.js
 * 覆盖前台 13 个 + 后台 13 个接口，输出 PASS / FAIL / SKIP
 */
const BASE = 'http://127.0.0.1:409';

let pass = 0, fail = 0, skip = 0;
const rows = [];

async function hit(name, path, opt) {
    const t0 = Date.now();
    try {
        const r = await fetch(BASE + path, opt || {});
        const ms = Date.now() - t0;
        const ct = r.headers.get('content-type') || '';
        let body = null;
        if (ct.includes('json')) body = await r.json();
        else body = { _raw: ct };

        const good = r.status === 200 && (!body || body.code === 0 || body._raw);
        const rec = { name, path, status: r.status, ms, ok: good };
        rows.push(rec);
        if (good) pass++; else fail++;
        return body && body.data ? body.data : null;
    } catch (e) {
        rows.push({ name, path, status: 'ERR', ms: Date.now() - t0, ok: false, err: e.message });
        fail++;
        return null;
    }
}

async function expectFail(name, path, opt, wantStatus) {
    const r = await fetch(BASE + path, opt || {});
    const ok = r.status === wantStatus;
    rows.push({ name, path, status: r.status, ms: 0, ok });
    if (ok) pass++; else fail++;
}

(async () => {
    /* ---------- 前台 ---------- */
    const list = await hit('攻略列表', '/api/guides?page=1&size=3');
    const gid = list && list.list && list.list[0] ? list.list[0].luo_id : 1;

    await hit('攻略搜索', '/api/guides/search?kw=%E5%A4%A7%E7%90%86');
    const detail = await hit('攻略详情', '/api/guides/' + gid);
    await expectFail('攻略不存在', '/api/guides/99999', {}, 200); // 业务错误也是 200 + code 4004
    await hit('点赞', '/api/guides/' + gid + '/like', { method: 'POST' });

    const dests = await hit('目的地列表', '/api/destinations');
    const did = dests && dests[0] ? dests[0].luo_id : 1;
    await hit('目的地详情', '/api/destinations/' + did);

    await expectFail('未登录访问 me', '/api/auth/me', {}, 401);
    await expectFail('未登录访问后台', '/api/admin/stats', {}, 401);

    /* ---------- 登录 ---------- */
    const login = await hit('登录', '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'luo_admin', password: 'admin123' })
    });
    const token = login && login.token;
    if (!token) { console.log('登录失败，后台部分跳过'); skip += 14; }
    const H = { Authorization: 'Bearer ' + token };
    const HJ = { ...H, 'Content-Type': 'application/json' };

    if (token) {
        await hit('当前用户', '/api/auth/me', { headers: H });

        /* 收藏 */
        await hit('收藏', '/api/guides/' + gid + '/favorite', { method: 'POST', headers: H });
        await hit('收藏状态', '/api/guides/' + gid + '/favorite', { headers: H });
        await hit('我的收藏', '/api/my/favorites', { headers: H });
        await hit('取消收藏', '/api/guides/' + gid + '/favorite', { method: 'DELETE', headers: H });

        /* 评论：发完删掉，避免污染数据（自测评论清理） */
        const cmt = await hit('发表评论', '/api/guides/' + gid + '/comments', {
            method: 'POST', headers: HJ,
            body: JSON.stringify({ content: '接口自测评论，可删。', stars: 5 })
        });
        if (cmt && cmt.id) {
            await hit('删除评论', '/api/admin/comments/' + cmt.id, { method: 'DELETE', headers: H });
        }

        await hit('我的游记', '/api/my/guides', { headers: H });
        await hit('我的统计', '/api/my/stats', { headers: H });
        await hit('改昵称', '/api/auth/me', {
            method: 'PUT', headers: HJ, body: JSON.stringify({ nickname: '罗亚博' })
        });

        /* 发布后立刻删除，避免污染数据 */
        const created = await hit('发布游记', '/api/guides', {
            method: 'POST', headers: HJ,
            body: JSON.stringify({
                title: '自测用游记标题', destId: did, days: 2, cost: 100,
                summary: '接口自测生成，稍后自动删除。',
                content: '这是一条用于接口自测的正文，长度必须超过三十个字，所以这里再多写一些内容凑够长度。'
            })
        });
        if (created && created.id) {
            await hit('删除我的游记', '/api/guides/' + created.id, { method: 'DELETE', headers: H });
        } else { skip++; }

        /* 后台 */
        await hit('仪表盘', '/api/admin/stats', { headers: H });
        await hit('后台攻略', '/api/admin/guides?kw=&page=1&size=5', { headers: H });
        await hit('后台目的地', '/api/admin/destinations?kw=&page=1&size=5', { headers: H });
        await hit('后台用户', '/api/admin/users?kw=&page=1&size=5', { headers: H });
        await hit('后台评论', '/api/admin/comments?kw=&page=1&size=5', { headers: H });
    }

    /* ---------- 输出 ---------- */
    const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
    console.log('\n' + pad('结果', 6) + pad('接口', 16) + pad('路径', 46) + 'HTTP   耗时');
    console.log('-'.repeat(88));
    rows.forEach(r => {
        console.log(pad(r.ok ? 'PASS' : 'FAIL', 6) + pad(r.name, 16) + pad(r.path, 46)
            + pad(String(r.status), 7) + (r.ms || 0) + 'ms');
    });
    console.log('-'.repeat(88));
    console.log(`合计 ${pass + fail + skip}　通过 ${pass}　失败 ${fail}　跳过 ${skip}`);
    process.exit(fail ? 1 : 0);
})();

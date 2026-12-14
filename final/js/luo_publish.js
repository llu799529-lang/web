/**
 * luoyabo | 409 | 2026-12-10 | DeepSeek-V4.1-Flash
 * 发布游记：登录校验 + 目的地下拉 + 前端校验 + 提交入库
 */
(function () {
    'use strict';

    var token = localStorage.getItem('luo_token');
    var $ = function (id) { return document.getElementById(id); };

    if (!token) {
        location.replace('login.html?to=' + encodeURIComponent('publish.html'));
        return;
    }

    /* ---------- 目的地下拉 ---------- */
    window.luoApi.dests().then(function (list) {
        $('luoPubDest').innerHTML = (list || []).map(function (d) {
            return '<option value="' + d.luo_id + '">' + d.luo_name + '（' + d.luo_region + '）</option>';
        }).join('');
        console.log('[luo] 目的地选项', list.length);
    }).catch(function (e) {
        console.error('[luo] 目的地加载失败', e);
        $('luoPubDest').innerHTML = '<option value="">加载失败</option>';
    });

    /* ---------- 字数提示 ---------- */
    var content = $('luoPubContent');
    var tip = $('luoPubTip');
    content.addEventListener('input', function () {
        var n = this.value.trim().length;
        tip.textContent = n < 30 ? ('正文还差 ' + (30 - n) + ' 字') : ('正文 ' + n + ' 字');
        tip.style.color = n < 30 ? '#d9534f' : '#8b95a5';
    });

    /* ---------- 提交 ---------- */
    $('luoPubForm').addEventListener('submit', async function (e) {
        e.preventDefault();

        var title = $('luoPubTitle').value.trim();
        var destId = Number($('luoPubDest').value);
        var days = Number($('luoPubDays').value);
        var cost = Number($('luoPubCost').value);
        var cover = $('luoPubCover').value;
        var summary = $('luoPubSummary').value.trim();
        var text = content.value.trim();

        if (title.length < 4) { alert('标题至少 4 个字'); return; }
        if (!destId) { alert('请选择目的地'); return; }
        if (text.length < 30) { alert('正文至少 30 字'); return; }

        var btn = $('luoPubSubmit');
        btn.disabled = true;
        btn.textContent = '发布中…';

        try {
            var r = await fetch('/api/guides', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                body: JSON.stringify({
                    title: title, destId: destId, days: days, cost: cost,
                    cover: cover, summary: summary, content: text
                })
            });
            var j = await r.json();
            if (j.code !== 0) throw new Error(j.message || '发布失败');

            console.log('[luo] 发布成功', j.data);
            location.href = 'guide-detail.html?id=' + j.data.id;
        } catch (err) {
            console.error('[luo] 发布失败', err);
            alert(err.message);
            btn.disabled = false;
            btn.textContent = '发布';
        }
    });

    console.log('[luo] 写游记页面就绪');
})();

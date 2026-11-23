'use strict';
/**
 * 姓名：罗亚博 | 学号：409
 * 时间：2026-11-23 | 大模型：DeepSeek-V4.1-Flash
 * 功能：新闻列表页逻辑 —— 直连 Supabase PostgREST 读取 news 表，
 *      筛选/排序/搜索/分页/详情抽屉/收藏；未配置 key 时读 data/luo_news_supabase.json。
 */

const state = {
  category: '全部',
  sort: 'latest',
  q: '',
  page: 1,
  pageSize: (window.LUO_SB_CONFIG && window.LUO_SB_CONFIG.pageSize) || 6,
  items: [],
  total: 0,
  hasMore: false,
  loading: false,
  source: 'local',
  bookmarks: new Set(JSON.parse(localStorage.getItem('dr:bookmarks') || '[]'))
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const el = {
  channels: $('#channels'),
  list: $('#newsList'),
  empty: $('#emptyState'),
  loadmore: $('#loadmore'),
  moreBtn: $('#moreBtn'),
  loadmoreHint: $('#loadmoreHint'),
  streamTitle: $('#streamTitle'),
  streamCount: $('#streamCount'),
  leadMain: $('#leadMain'),
  leadPick: $('#leadPick'),
  wireList: $('#wireList'),
  ranking: $('#ranking'),
  briefs: $('#briefs'),
  search: $('#searchInput'),
  sorter: $$('.sorter__btn'),
  drawer: $('#drawer'),
  drawerBody: $('#drawerBody'),
  scrim: $('#scrim'),
  closeDrawer: $('#closeDrawer'),
  toast: $('#toast'),
  masthead: $('#masthead'),
  progress: $('#progressBar')
};

/* ----------------------------- 工具 ----------------------------- */
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function fmtNum(n) {
  n = Number(n) || 0;
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万';
  if (n >= 1000) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return String(n);
}

function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.round(hr / 24);
  if (day === 1) return '昨天';
  if (day < 7) return `${day} 天前`;
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

function fmtClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hm = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(d);
  const day = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit'
  }).format(d).replace(/\//g, '-');
  const now = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit'
  }).format(new Date()).replace(/\//g, '-');
  return day === now ? hm : `${day} ${hm}`;
}

function toast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  requestAnimationFrame(() => el.toast.classList.add('is-show'));
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    el.toast.classList.remove('is-show');
    setTimeout(() => { el.toast.hidden = true; }, 260);
  }, 1900);
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons({ attrs: { 'stroke-width': 1.6 } });
}

/* ----------------------------- 数据层 ----------------------------- */
/* 优先直连 Supabase PostgREST；未配置 key 时读取本地 data/news.json。
   两条路径返回的数据结构一致，页面逻辑无需区分。 */
const CFG = window.LUO_SB_CONFIG || {};
const SB_ON = Boolean(CFG.url && CFG.key);
const LIST_COLS = 'id,slug,title,excerpt,category,tags,cover_url,author,source,location,' +
  'reading_minutes,views,comments_count,is_headline,is_featured,published_at';

const normal = (r) => ({
  ...r,
  tags: r.tags || [],
  reading_minutes: Number(r.reading_minutes) || 3,
  views: Number(r.views) || 0,
  comments_count: Number(r.comments_count) || 0,
  is_headline: Boolean(r.is_headline),
  is_featured: Boolean(r.is_featured)
});

async function sb(table, params) {
  const url = new URL(`${CFG.url}/rest/v1/${table}`);
  Object.entries(params || {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, {
    headers: {
      apikey: CFG.key,
      Authorization: `Bearer ${CFG.key}`,
      Accept: 'application/json',
      Prefer: 'count=exact'
    }
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return { rows: await res.json(), total: Number((res.headers.get('content-range') || '').split('/')[1]) };
}

let localCache = null;
async function localRows() {
  if (!localCache) {
    const res = await fetch(CFG.localData || 'data/luo_news_supabase.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('本地演示数据读取失败');
    localCache = await res.json();
  }
  return localCache;
}

async function fetchList({ category, sort, q, page, pageSize }) {
  if (SB_ON) {
    try {
      const params = {
        select: LIST_COLS,
        order: sort === 'hot' ? 'views.desc,published_at.desc' : 'published_at.desc',
        limit: String(pageSize),
        offset: String((page - 1) * pageSize)
      };
      if (category && category !== '全部') params.category = `eq.${category}`;
      if (q) params.or = `(title.ilike.*${q}*,excerpt.ilike.*${q}*,author.ilike.*${q}*)`;
      const { rows, total } = await sb(CFG.table, params);
      const items = rows.map(normal);
      return {
        items, total, page, pageSize,
        hasMore: (page - 1) * pageSize + items.length < total,
        source: 'supabase'
      };
    } catch (err) {
      console.warn('[深读] Supabase 读取失败，回退本地数据：', err.message);
    }
  }
  let rows = await localRows();
  if (category && category !== '全部') rows = rows.filter((r) => r.category === category);
  if (q) {
    const key = q.toLowerCase();
    rows = rows.filter((r) => (r.title + r.excerpt + (r.tags || []).join('') + (r.author || ''))
      .toLowerCase().includes(key));
  }
  rows = [...rows].sort((a, b) => (sort === 'hot'
    ? b.views - a.views
    : new Date(b.published_at) - new Date(a.published_at)));
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize).map(normal),
    total: rows.length, page, pageSize,
    hasMore: start + pageSize < rows.length,
    source: 'local'
  };
}

async function fetchItem(slug) {
  if (SB_ON) {
    try {
      const { rows } = await sb(CFG.table, { select: '*', slug: `eq.${slug}`, limit: '1' });
      if (rows.length) {
        const item = normal(rows[0]);
        const rel = await fetchList({ category: item.category, sort: 'latest', q: '', page: 1, pageSize: 4 });
        return { item, related: rel.items.filter((r) => r.slug !== slug).slice(0, 3), source: 'supabase' };
      }
    } catch (err) {
      console.warn('[深读] Supabase 详情读取失败，回退本地：', err.message);
    }
  }
  const rows = await localRows();
  const found = rows.find((r) => r.slug === slug);
  if (!found) throw new Error('稿件不存在');
  return {
    item: normal(found),
    related: rows.filter((r) => r.category === found.category && r.slug !== slug).slice(0, 3).map(normal),
    source: 'local'
  };
}

async function fetchMeta() {
  let rows;
  let source = 'local';
  if (SB_ON) {
    try {
      const res = await sb(CFG.table, { select: 'category,views,comments_count', limit: '1000' });
      rows = res.rows;
      source = 'supabase';
    } catch (err) {
      console.warn('[深读] Supabase 统计失败，回退本地：', err.message);
    }
  }
  if (!rows) rows = await localRows();
  const counts = {};
  let views = 0;
  let comments = 0;
  rows.forEach((r) => {
    counts[r.category] = (counts[r.category] || 0) + 1;
    views += Number(r.views) || 0;
    comments += Number(r.comments_count) || 0;
  });
  const order = ['城市', '科技', '文化', '商业', '影像', '观点'];
  const categories = order.filter((c) => counts[c]).map((c) => ({ name: c, count: counts[c] }));
  return { categories, total: rows.length, views, comments, source };
}

async function loadMeta() {
  try {
    const meta = await fetchMeta();
    state.source = meta.source;
    const all = { name: '全部', count: meta.total };
    const list = [all, ...meta.categories];
    el.channels.innerHTML = list.map((c) => `
      <button class="channel${c.name === state.category ? ' is-active' : ''}" data-cat="${esc(c.name)}" type="button">
        ${esc(c.name)}<em>${c.count}</em>
      </button>`).join('');
    $('#statTotal').textContent = meta.total;
    $('#statViews').textContent = fmtNum(meta.views);
    $('#statComments').textContent = fmtNum(meta.comments);
    const src = $('#statSource');
    src.textContent = meta.source === 'supabase' ? 'Supabase' : '本地演示';
    src.classList.toggle('tag--src', true);
    $('#dataSource').textContent = `今日 ${meta.total} 条深度报道`;
  } catch (err) {
    console.warn(err);
    el.channels.innerHTML = ['全部', '城市', '科技', '文化', '商业', '影像', '观点']
      .map((c) => `<button class="channel${c === state.category ? ' is-active' : ''}" data-cat="${c}" type="button">${c}</button>`)
      .join('');
  }
}

function showSkeleton(n = 4) {
  const tpl = $('#skeletonRow');
  el.list.innerHTML = '';
  for (let i = 0; i < n; i++) el.list.append(tpl.content.cloneNode(true));
}

function rowHtml(item, index) {
  const saved = state.bookmarks.has(item.slug);
  const hot = item.views >= 15000;
  return `
  <article class="row" data-slug="${esc(item.slug)}" tabindex="0" role="button"
           aria-label="打开稿件：${esc(item.title)}">
    <div class="row__num">${String(index).padStart(2, '0')}</div>
    <div class="row__body">
      <div class="row__top">
        <span class="tag">${esc(item.category)}</span>
        ${hot ? '<span class="tag tag--hot">热议</span>' : ''}
        <span class="row__time">${esc(fmtTime(item.published_at))}</span>
      </div>
      <h3 class="row__title"><span>${esc(item.title)}</span></h3>
      <p class="row__excerpt">${esc(item.excerpt)}</p>
      <div class="row__meta">
        <span><i data-lucide="pen-line" class="ico"></i>${esc(item.author || '编辑部')}</span>
        <span><i data-lucide="clock" class="ico"></i>${item.reading_minutes} 分钟</span>
        <span><i data-lucide="eye" class="ico"></i>${fmtNum(item.views)}</span>
        <span><i data-lucide="message-square" class="ico"></i>${fmtNum(item.comments_count)}</span>
      </div>
    </div>
    <div class="row__thumb">
      <img src="${esc(item.cover_url || '/assets/img/lead-newsroom.jpg')}" alt="${esc(item.title)}" loading="lazy" />
      <button class="bookmark${saved ? ' is-on' : ''}" type="button" data-save="${esc(item.slug)}"
              aria-label="${saved ? '取消收藏' : '收藏'}">
        <i data-lucide="bookmark" class="ico"></i>
      </button>
    </div>
  </article>`;
}

function renderList(append = false) {
  if (!append) el.list.innerHTML = '';
  const offset = append ? el.list.children.length : 0;
  const html = state.items.map((it, i) => rowHtml(it, offset + i + 1)).join('');
  el.list.insertAdjacentHTML('beforeend', html);
  revealRows();
  refreshIcons();
}

function renderHeadline() {
  const headline = state.items.find((i) => i.is_headline) || state.items[0];
  if (!headline) return;
  el.leadMain.hidden = false;
  el.leadMain.innerHTML = `
    <a class="lead__figure" href="#${esc(headline.slug)}" data-open="${esc(headline.slug)}">
      <img src="${esc(headline.cover_url)}" alt="${esc(headline.title)}" />
      <span class="lead__flag">头条</span>
    </a>
    <div class="lead__kicker">
      <span>${esc(headline.category)}</span><i class="rule"></i>
      <span>${esc(headline.source || '深读')}</span>
      ${headline.location ? `<span>· ${esc(headline.location)}</span>` : ''}
    </div>
    <h2 class="lead__title"><a href="#${esc(headline.slug)}" data-open="${esc(headline.slug)}">${esc(headline.title)}</a></h2>
    <p class="lead__excerpt">${esc(headline.excerpt)}</p>
    <div class="meta">
      <span class="meta__author">${esc(headline.author)}</span>
      <span>·</span>
      <span>${esc(fmtTime(headline.published_at))}</span>
      <span class="meta__item"><i data-lucide="clock" class="ico"></i>${headline.reading_minutes} 分钟阅读</span>
      <span class="meta__item"><i data-lucide="eye" class="ico"></i>${fmtNum(headline.views)}</span>
    </div>`;

  /* 快讯：取头条之后的 4 条，按时间排序 */
  const wire = state.items.filter((i) => i.slug !== headline.slug).slice(0, 4);
  el.wireList.innerHTML = wire.map((i) => `
    <li class="wire__item" data-open="${esc(i.slug)}">
      <time>${esc(fmtClock(i.published_at))}</time>
      <span class="wire__text">${esc(i.title)}</span>
    </li>`).join('');

  /* 编辑推荐：优先 is_featured，且不与头条、快讯重复 */
  const used = new Set([headline.slug, ...wire.map((w) => w.slug)]);
  const pick = state.items.find((i) => i.is_featured && !used.has(i.slug)) || state.items[5] || null;
  if (pick) {
    el.leadPick.hidden = false;
    el.leadPick.innerHTML = `
      <h3 class="pick__title"><a href="#${esc(pick.slug)}" data-open="${esc(pick.slug)}">${esc(pick.title)}</a></h3>
      <p class="pick__excerpt">${esc(pick.excerpt)}</p>
      <div class="meta"><span>${esc(pick.category)}</span><span>·</span><span>${esc(fmtTime(pick.published_at))}</span></div>`;
  }
  refreshIcons();
}

function renderRail() {
  const top = [...state.items].sort((a, b) => b.views - a.views).slice(0, 5);
  el.ranking.innerHTML = top.map((i) => `
    <li class="ranking__item" data-open="${esc(i.slug)}">
      <div>
        <div class="ranking__title">${esc(i.title)}</div>
        <span class="ranking__meta">${esc(i.category)} · ${fmtNum(i.views)} 阅读</span>
      </div>
    </li>`).join('');

  /* 编辑推荐列表避开头条与快讯，减少重复 */
  const usedSlugs = new Set([(state.items.find((i) => i.is_headline) || state.items[0] || {}).slug]);
  state.items.slice(1, 5).forEach((i) => usedSlugs.add(i.slug));
  const briefs = state.items.filter((i) => !usedSlugs.has(i.slug)).slice(0, 4);
  el.briefs.innerHTML = briefs.map((i) => `
    <li class="briefs__item" data-open="${esc(i.slug)}">
      <div class="briefs__title">${esc(i.title)}</div>
      <div class="briefs__thumb"><img src="${esc(i.cover_url)}" alt="" loading="lazy" /></div>
    </li>`).join('');
}

async function loadList({ append = false } = {}) {
  if (state.loading) return;
  state.loading = true;
  if (!append) {
    state.page = 1;
    showSkeleton(4);
    el.loadmore.hidden = true;
    el.empty.hidden = true;
  } else {
    el.moreBtn.disabled = true;
    el.moreBtn.querySelector('span').textContent = '加载中…';
  }

  try {
    const data = await fetchList({
      category: state.category,
      sort: state.sort,
      q: state.q,
      page: state.page,
      pageSize: state.pageSize
    });
    state.total = data.total;
    state.hasMore = data.hasMore;
    state.source = data.source;
    if (append) state.items = state.items.concat(data.items);
    else state.items = data.items;

    if (!append) {
      renderHeadline();
      el.list.innerHTML = '';
    }
    renderList(append);
    renderRail();

    el.streamTitle.innerHTML = `${esc(state.category === '全部' ? '全部报道' : state.category)}<small>${state.sort === 'hot' ? '按热度' : '按时间'}</small>`;
    el.streamCount.textContent = state.q
      ? `“${state.q}” · 命中 ${state.total} 条`
      : `共 ${state.total} 条 · 已显示 ${state.items.length} 条`;

    el.empty.hidden = state.total > 0;
    el.loadmore.hidden = state.total === 0;
    el.moreBtn.disabled = false;
    el.moreBtn.querySelector('span').textContent = state.hasMore ? '加载更多' : '已到末尾';
    el.moreBtn.disabled = !state.hasMore;
    el.loadmoreHint.textContent = state.hasMore
      ? `还有 ${state.total - state.items.length} 条`
      : `已读完 ${state.total} 条 · 数据来源 ${state.source === 'supabase' ? 'Supabase' : '本地演示库'}`;
  } catch (err) {
    console.error(err);
    if (!append) {
      el.list.innerHTML = '';
      el.empty.hidden = false;
      el.empty.querySelector('.empty__title').textContent = '读取失败';
      el.empty.querySelector('.empty__sub').textContent = '数据读取失败，请检查网络或 Supabase 配置。';
    }
    toast('加载失败，请稍后重试');
  } finally {
    state.loading = false;
  }
}

/* ----------------------------- 抽屉 ----------------------------- */
async function openArticle(slug) {
  el.drawer.hidden = false;
  el.scrim.hidden = false;
  document.body.classList.add('is-locked');
  requestAnimationFrame(() => {
    el.drawer.classList.add('is-open');
    el.scrim.classList.add('is-open');
  });
  el.drawerBody.innerHTML = '<div style="padding:40px 0"><div class="sk sk--title"></div><div class="sk sk--line"></div><div class="sk sk--line sk--short"></div></div>';

  try {
    const data = await fetchItem(slug);
    const { item, related } = data;
    const paras = String(item.content || '').split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('');
    el.drawerBody.innerHTML = `
      <div class="lead__kicker"><span>${esc(item.category)}</span><i class="rule"></i><span>${esc(item.source || '')}</span></div>
      <h1 class="drawer__h1">${esc(item.title)}</h1>
      <p class="drawer__excerpt">${esc(item.excerpt)}</p>
      <div class="meta" style="margin-bottom:26px">
        <span class="meta__author">${esc(item.author)}</span><span>·</span>
        <span>${esc(new Date(item.published_at).toLocaleString('zh-CN', { hour12: false }))}</span>
        <span class="meta__item"><i data-lucide="clock" class="ico"></i>${item.reading_minutes} 分钟</span>
        <span class="meta__item"><i data-lucide="eye" class="ico"></i>${fmtNum(item.views)}</span>
        <span class="meta__item"><i data-lucide="map-pin" class="ico"></i>${esc(item.location || '—')}</span>
      </div>
      <figure class="drawer__figure">
        <img src="${esc(item.cover_url)}" alt="${esc(item.title)}" />
        <figcaption>图 / 深读资料图 · 演示配图</figcaption>
      </figure>
      <div class="drawer__content">${paras}</div>
      <div class="drawer__tags">${(item.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>
      <div class="drawer__related">
        <h4>相关阅读</h4>
        <ol class="ranking">${related.map((r) => `
          <li class="ranking__item" data-open="${esc(r.slug)}">
            <div>
              <div class="ranking__title">${esc(r.title)}</div>
              <span class="ranking__meta">${esc(r.category)} · ${esc(fmtTime(r.published_at))}</span>
            </div>
          </li>`).join('')}</ol>
      </div>`;
    el.drawerBody.scrollTop = 0;
    refreshIcons();
    history.replaceState(null, '', `#${slug}`);
  } catch (err) {
    console.error(err);
    el.drawerBody.innerHTML = '<p style="padding:40px 0;color:#6E737C">稿件读取失败，请稍后再试。</p>';
  }
}

function closeArticle() {
  el.drawer.classList.remove('is-open');
  el.scrim.classList.remove('is-open');
  document.body.classList.remove('is-locked');
  setTimeout(() => {
    el.drawer.hidden = true;
    el.scrim.hidden = true;
    el.drawerBody.innerHTML = '';
  }, 340);
  if (location.hash) history.replaceState(null, '', location.pathname);
}

/* ----------------------------- 动画 ----------------------------- */
let io;
function revealRows() {
  if (!io) {
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  }
  const rows = $$('.row:not(.row--skeleton)');
  rows.forEach((r) => io.observe(r));
  /* 兜底：已经在视口内的行直接显示，避免不触发回调的环境下整片空白 */
  requestAnimationFrame(() => {
    const vh = window.innerHeight;
    rows.forEach((r) => {
      if (r.getBoundingClientRect().top < vh * 1.05) r.classList.add('is-in');
    });
  });
}

/* ----------------------------- 事件 ----------------------------- */
document.addEventListener('click', (e) => {
  const saveBtn = e.target.closest('[data-save]');
  if (saveBtn) {
    e.stopPropagation();
    const slug = saveBtn.dataset.save;
    if (state.bookmarks.has(slug)) {
      state.bookmarks.delete(slug);
      saveBtn.classList.remove('is-on');
      toast('已取消收藏');
    } else {
      state.bookmarks.add(slug);
      saveBtn.classList.add('is-on');
      toast('已收藏，稍后再读');
    }
    localStorage.setItem('dr:bookmarks', JSON.stringify([...state.bookmarks]));
    return;
  }

  const opener = e.target.closest('[data-open]');
  if (opener) {
    e.preventDefault();
    openArticle(opener.dataset.open);
    return;
  }

  const row = e.target.closest('.row');
  if (row) { openArticle(row.dataset.slug); return; }

  const channel = e.target.closest('.channel');
  if (channel) {
    if (channel.dataset.cat === state.category) return;
    state.category = channel.dataset.cat;
    $$('.channel').forEach((c) => c.classList.toggle('is-active', c === channel));
    loadList();
    return;
  }

  const sortBtn = e.target.closest('.sorter__btn');
  if (sortBtn) {
    if (sortBtn.dataset.sort === state.sort) return;
    state.sort = sortBtn.dataset.sort;
    $$('.sorter__btn').forEach((b) => b.classList.toggle('is-active', b === sortBtn));
    loadList();
    return;
  }

  const scrollTarget = e.target.closest('[data-scroll-to]');
  if (scrollTarget) {
    const node = document.getElementById(scrollTarget.dataset.scrollTo);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
});

el.moreBtn.addEventListener('click', () => {
  state.page += 1;
  loadList({ append: true });
});

el.closeDrawer.addEventListener('click', closeArticle);
el.scrim.addEventListener('click', closeArticle);
el.search.addEventListener('input', () => {
  clearTimeout(el.search._t);
  el.search._t = setTimeout(() => {
    state.q = el.search.value.trim();
    loadList();
  }, 320);
});
$('#resetBtn').addEventListener('click', () => {
  state.q = '';
  state.category = '全部';
  state.sort = 'latest';
  el.search.value = '';
  $$('.channel').forEach((c) => c.classList.toggle('is-active', c.dataset.cat === '全部'));
  $$('.sorter__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.sort === 'latest'));
  loadList();
});
/* 顶栏订阅按钮（本页没有，存在才绑定） */
const subBtn = $('#subscribeBtn');
if (subBtn) subBtn.addEventListener('click', () => toast('演示页面，暂无订阅功能'));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (el.drawer.classList.contains('is-open')) closeArticle();
    else if (document.activeElement === el.search) { el.search.value = ''; state.q = ''; el.search.blur(); loadList(); }
  }
  if (e.key === '/' && document.activeElement !== el.search) {
    e.preventDefault();
    el.search.focus();
  }
  if (e.key === 'Enter' && document.activeElement?.classList.contains('row')) {
    openArticle(document.activeElement.dataset.slug);
  }
});

/* 滚动：报头阴影 + 阅读进度 */
let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    el.masthead.classList.toggle('is-stuck', y > 8);
    const h = document.documentElement.scrollHeight - window.innerHeight;
    el.progress.style.width = h > 0 ? `${Math.min(100, (y / h) * 100)}%` : '0%';
    ticking = false;
  });
}, { passive: true });

/* 启动 */
(async function boot() {
  const d = new Date();
  const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  $('#todayText').textContent = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${week}`;
  await loadMeta();
  await loadList();
  if (location.hash.length > 1) openArticle(decodeURIComponent(location.hash.slice(1)));
})();

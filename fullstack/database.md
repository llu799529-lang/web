# 数据库说明 · 新闻列表（Supabase）

> 罗亚博 · 学号 409 · 计算机 24004 · 2026-11-23
> 高级网页设计作业：新闻列表的设计与实现
> 本文件记录数据库连接信息、表结构、建表与灌数据脚本。前端文件全部在 `fullstack/frontend/`，本次没有改动 `fullstack/backend/` 任何文件。

---

## 1. 连接信息

| 项目 | 值 |
| --- | --- |
| 服务商 | Supabase（托管 PostgreSQL） |
| Project Ref | `cozagpexixoqugzxnoys` |
| Project URL | `https://cozagpexixoqugzxnoys.supabase.co` |
| 数据库版本 | PostgreSQL 17.12 |
| Schema | `public` |
| 数据表 | `news` |
| 数据量 | 20 条模拟新闻 |
| REST 端点 | `https://cozagpexixoqugzxnoys.supabase.co/rest/v1/news` |
| 控制台 | https://supabase.com/dashboard/project/cozagpexixoqugzxnoys |
| 表编辑器 | https://supabase.com/dashboard/project/cozagpexixoqugzxnoys/editor |

### 前端用哪个密钥

前端只用 **anon / publishable key**（可以公开，权限受 RLS 限制），位置：

```
fullstack/frontend/js/luo_sb_config.js   →   key: '...'
```

获取：Dashboard → Project Settings → API → `anon public`。

> ⚠️ `service_role` / `secret key` 能绕过 RLS 直接读写整库，只能放在服务端，**不要写进前端、不要提交到仓库**。

未填 key 时页面自动回退到 `frontend/data/luo_news_supabase.json`（20 条同结构数据），方便离线演示；填上即切换为真库读取，页面右上角的 `Supabase` 标记与侧栏「本报数据」会显示真实统计。

---

## 2. 建表脚本（在 SQL Editor 整段执行，可重复执行）

```sql
create table if not exists public.news (
  id               bigint generated always as identity primary key,
  slug             text        not null unique,
  title            text        not null,
  excerpt          text        not null,
  content          text        not null,
  category         text        not null,
  tags             text[]      not null default '{}',
  cover_url        text,
  author           text,
  source           text,
  location         text,
  reading_minutes  integer     not null default 3 check (reading_minutes > 0),
  views            integer     not null default 0 check (views >= 0),
  comments_count   integer     not null default 0 check (comments_count >= 0),
  is_headline      boolean     not null default false,
  is_featured      boolean     not null default false,
  published_at     timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

comment on table  public.news is '新闻稿件（列表 + 详情），前台按分类/热度/时间检索';
comment on column public.news.tags is '标签数组，前台做小标签展示，可用于 GIN 检索';
comment on column public.news.is_headline is '是否进入首页头条区（建议同一时间只保留 1 条）';

create index if not exists news_published_at_idx on public.news (published_at desc);
create index if not exists news_category_time_idx on public.news (category, published_at desc);
create index if not exists news_views_idx        on public.news (views desc);
create index if not exists news_tags_gin_idx     on public.news using gin (tags);

alter table public.news enable row level security;

drop policy if exists "news_public_read" on public.news;
create policy "news_public_read"
  on public.news
  for select
  to anon, authenticated
  using (true);

grant select on public.news to anon, authenticated;
```

### 表结构逐字段说明

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `bigint` identity PK | 自增主键 |
| `slug` | `text` unique | 稿件英文标识，详情抽屉用它定位 |
| `title` | `text` | 标题 |
| `excerpt` | `text` | 导语，列表页截两行 |
| `content` | `text` | 正文，段落用空行分隔 |
| `category` | `text` | 城市 / 科技 / 文化 / 商业 / 影像 / 观点 |
| `tags` | `text[]` | 标签数组，详情页展示 |
| `cover_url` | `text` | 封面图路径（`images/news-*.jpg`，已随页面本地化） |
| `author` | `text` | 作者 |
| `source` | `text` | 栏目来源，如「深读·城市观察」 |
| `location` | `text` | 报道地点 |
| `reading_minutes` | `integer` | 预计阅读分钟数 |
| `views` | `integer` | 阅读量，用于「最热」与热门榜 |
| `comments_count` | `integer` | 评论数 |
| `is_headline` | `boolean` | 是否头条 |
| `is_featured` | `boolean` | 是否编辑推荐 |
| `published_at` | `timestamptz` | 发布时间，列表默认倒序 |
| `created_at` | `timestamptz` | 入库时间 |

### RLS 策略

`news_public_read`：`for select to anon, authenticated using (true)` —— 公开数据任何人可读；
写入只能由 `service_role`（SQL Editor、后端脚本）执行。这是新闻类公开表的最小权限配置。

---

## 3. 灌数据

20 条模拟数据在仓库的 `fullstack/frontend/data/luo_news_supabase.json`，可直接导入表：

**方式 A（SQL）**：用下面这段把 JSON 变成 INSERT（`psql` 或 SQL Editor 都可）——

```sql
-- 示例：一条完整记录
insert into public.news
  (slug, title, excerpt, content, category, tags, cover_url, author, source, location,
   reading_minutes, views, comments_count, is_headline, is_featured, published_at)
values
  ('urban-renewal-liugai',
   '城市更新进入「留改拆」并重阶段：老街区如何留住人间烟火',
   '过去十年，推倒重建是最省事的答案……',
   '在城南的老街，最先被保留下来的不是房子，而是那棵长在巷口的梧桐。……',
   '城市', array['城市更新','老街区','公共空间'],
   'images/news-city-street.jpg', '沈知远', '深读·城市观察', '城南 · 文昌街',
   7, 18420, 96, true, true, '2026-11-23T09:10:00+08:00')
on conflict (slug) do update set
  title = excluded.title, excerpt = excluded.excerpt, content = excluded.content,
  cover_url = excluded.cover_url, views = excluded.views;
```

**方式 B（脚本，推荐）**：Node 一次性导入，20 条都走同一段逻辑：

```js
// node scripts/seed-news.js  （service_role key 从环境变量读，不要写死在文件里）
const rows = require('../fullstack/frontend/data/luo_news_supabase.json');
const url = 'https://cozagpexixoqugzxnoys.supabase.co/rest/v1/news';
const key = process.env.SUPABASE_SERVICE_KEY;
fetch(url, {
  method: 'POST',
  headers: { apikey: key, Authorization: `Bearer ${key}`,
             'Content-Type': 'application/json',
             Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify(rows.map((r) => ({ ...r, cover_url: r.cover_url })))
}).then((r) => console.log('status', r.status));
```

导入后自检：

```sql
select count(*) as total,
       count(*) filter (where is_headline) as headline,
       count(distinct category) as categories
from public.news;   -- 期望 20 / 1 / 6
```

---

## 4. 前端实际发出的请求

`frontend/js/luo_news.js` 里的 `sb()` 封装了 PostgREST 调用，等价于：

```bash
# 列表：分页 + 频道 + 排序
curl "https://cozagpexixoqugzxnoys.supabase.co/rest/v1/news?select=id,slug,title,excerpt,category,tags,cover_url,author,source,location,reading_minutes,views,comments_count,is_headline,is_featured,published_at&order=published_at.desc&limit=6&offset=0" \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>"

# 频道：&category=eq.科技     排序：&order=views.desc
# 搜索：&or=(title.ilike.*城市*,excerpt.ilike.*城市*,author.ilike.*城市*)
# 详情：&slug=eq.urban-renewal-liugai&limit=1
```

总条数从响应头 `Content-Range: 0-5/20` 读取（请求带 `Prefer: count=exact`），因此「共 20 条 · 已显示 6 条」与「加载更多」都能与库内数据保持一致。

---

## 5. 排错对照

| 现象 | 原因 / 处理 |
| --- | --- |
| 侧栏显示「本地演示」 | `luo_sb_config.js` 的 key 为空或错误 → 回退本地 JSON |
| 控制台 401 | key 不属于该项目；或项目休眠（免费版 7 天无访问），Dashboard 点 Restore |
| 返回 `[]` 但表里有数据 | RLS 未开 select 策略，或漏了 `grant select to anon` |
| 404 / 405 | 表名不是 `news`，检查 `luo_sb_config.js` 里的 `table` |
| 图片 404 | 封面路径应为 `images/news-*.jpg`（相对 `frontend/`） |

# 马蜂窝 · 旅行攻略社区

高级网页设计 I 期末大作业　｜　luoyabo　409


> **提交物速览（老师请先看这里）**
>
> | 内容 | 位置 |
> |---|---|
> | 源代码（前端 + 后端） | 本仓库根目录 `frontend/`、`backend/` |
> | 本地运行 | 双击 `start.bat`，或按下方「三、本地运行」 |
> | 数据库导出 | [`docs/luo_travel.sql`](docs/luo_travel.sql)、[`backend/luo_database.md`](backend/luo_database.md) |
> | 提示词记录 | [`luoyabo_prompt.md`](luoyabo_prompt.md) |
> | 接口文档 | [`backend/luo_interface.md`](backend/luo_interface.md) |
> | 项目报告 | 随提交包 `03-项目报告/24001010409罗亚博.docx` |
> | 演示视频 | 随提交包 `02-演示视频/` |

参考站：马蜂窝旅游网（www.mafengwo.cn）。首页、攻略列表页、攻略详情页三页按参考站原版结构做高精度还原；目的地、登录、注册、个人中心、关于与整个后台为原创设计，沿用同一套视觉规范。

## 一、项目概况

| 项 | 内容 |
|---|---|
| 前台页面 | 10 页（首页 / 攻略列表 / 攻略详情 / 目的地 / 目的地详情 / 登录 / 注册 / 个人中心 / 关于 / 写游记） |
| 后台页面 | 5 页（仪表盘 / 攻略管理 / 目的地管理 / 评论管理 / 用户管理） |
| 数据实体 | 攻略、目的地、用户、评论、收藏 |
| 后端 | Node.js 18 + Express 4，端口 409 |
| 数据库 | MySQL 8.0，库名 `luo_travel`，5 张表 |
| 接口 | 40 个（前台 23 + 后台 17），统一返回 `{code, msg, message, data}` |
| 大模型 | 硅基流动 DeepSeek-V4-Flash：详情页「AI 速读」+ 全站流式「AI 行程助手」 |
| 前端依赖 | 无框架、无 CDN，仅本地 iconfont 字体与本地图片 |

## 二、技术架构

```
浏览器（原生 HTML/CSS/JS）
        │  fetch /api/*
        ▼
Express（app.js，端口 409）
 ├─ express.static(frontend)      静态托管前台与后台页面
 ├─ routes/luo_api.js             /api 前台、/api/admin 后台
 ├─ middleware/luo_auth.js        统一响应 + HMAC token 鉴权
 ├─ controllers/                  业务逻辑（攻略/目的地/用户/鉴权/大模型）
 └─ config/luo_db.js              mysql2 连接池
        │
        ▼
MySQL 8.0（luo_travel）
 ├─ luo_guide            攻略（22 条）
 ├─ luo_destination      目的地（14 条）
 ├─ luo_user             用户（8 条，密码 scrypt 加盐）
 └─ luo_comment          评论（18 条）
```

## 三、运行步骤

1. 确认本机已安装 **Node.js 18+** 与 **MySQL 8.0**，MySQL 账号密码为 `root / root`。
   把 `backend/.env.example` 复制为 `backend/.env`，填上数据库密码与硅基流动 API Key（`.env` 不会入库）。
2. 进入 `backend/`，安装依赖：

   ```bash
   cd backend
   npm install
   ```

3. 初始化数据库（幂等，可反复执行）：

   ```bash
   node seed/luo_init_db.js
   ```

4. 启动服务：

   ```bash
   node app.js
   ```

5. 浏览器打开 **http://localhost:409/**。

### 演示账号

| 账号 | 密码 | 角色 |
|---|---|---|
| luo_snow | 123456 | 普通用户 |
| luo_admin | admin123 | 管理员（可进后台 `http://localhost:409/admin/index.html`） |

## 四、目录结构

```
luoyabo-bigwork/
├─ agents.md                项目规则（命名/目录/代码风格/安全）
├─ README.md                本文件
├─ luoyabo_prompt.md        提示词记录（14 条）
├─ frontend/
│  ├─ index.html            首页（还原马蜂窝）
│  ├─ guide-list.html       攻略列表（还原马蜂窝）
│  ├─ guide-detail.html     攻略详情（还原马蜂窝，URL 传参）
│  ├─ destinations.html     目的地（原创）
│  ├─ destination-detail.html 目的地详情（原创，URL 传参）
│  ├─ login.html / register.html / profile.html / about.html
│  ├─ publish.html          写游记（登录后）
│  ├─ css/luoyabo.css       全站唯一外部样式表（含 iconfont 声明）
│  ├─ js/luo_api.js         接口封装
│  ├─ js/luo_home.js        首页交互（五图自动轮播 / 缩略图切换 / 搜索历史 / 导航下拉 / canvas 飘雪）
│  ├─ js/luo_list.js        列表筛选/搜索/分页
│  ├─ js/luo_detail.js      详情渲染 + AI 速读
│  ├─ js/luo_dest.js        目的地列表/详情
│  ├─ js/luo_auth.js        登录注册校验
│  ├─ js/luo_profile.js     个人中心（收藏 / 我的游记 / 账号设置）
│  ├─ js/luo_publish.js     发布游记
│  ├─ images/               本地图片（英文命名）
│  ├─ fonts/                iconfont 字体
│  └─ admin/                后台四页 + js/admin.js
├─ backend/                 见 agents.md
└─ docs/                    截图与文档素材
```

## 五、还原与原创的划分

| 页面 | 做法 | 关键还原点 |
|---|---|---|
| 首页 | 还原 | 橙色导航（#ff9d00）、1100px 版心、400px 大图首屏叠日期与标题、右侧竖排三张缩略图、居中半透明搜索条（标签用圆点区分选中）、六宫格服务入口（带细分隔线）、四列热门目的地、「左侧攻略+资讯 / 右侧游记」两栏、236×148 图文横向卡片 |
| 攻略列表 | 还原 | 同款顶栏与面包屑、左侧白色筛选卡、右侧「热门游记 / 最新发表」标签行（选中项 2px 橙线）、同款游记卡片、橙色实底分页 |
| 攻略详情 | 还原 | 420px 全宽头图压标题与元信息、正文白卡、右侧作者卡与同目的地推荐、底部评论 |
| 目的地 / 登录 / 注册 / 个人中心 / 关于 | 原创 | 沿用同一套色彩、字号、圆角、间距与卡片规则 |
| 后台 4 页 | 原创 | 深色侧栏 + 浅灰工作区，橙色作为选中态 |

## 六、已实现的交互与动画

**JavaScript 效果（共 10 个，覆盖要求中的 5 类）**

| # | 效果 | 类型 | 位置 |
|---|---|---|---|
| 1 | 首屏 5 图自动轮播（5.5s）+ 缩略图点选 + 左右切换 | 轮播图 | `js/luo_home.js` |
| 2 | 个人中心三个面板切换（收藏 / 搜索历史 / 账号设置） | tab 选项卡 | `js/luo_profile.js` |
| 3 | 搜索词写入 `localStorage`，重进首页显示「最近搜索」并可清除 | 本地存储 | `js/luo_home.js` |
| 4 | 登录 / 注册实时校验（手机号、密码强度、两次密码一致、失焦提示） | 表单校验 | `js/luo_auth.js` |
| 5 | 列表页关键词 + 目的地 + 排序多条件过滤，同步 URL | 搜索过滤 | `js/luo_list.js` |
| 6 | 搜索历史读取 / 去重 / 上限 8 条 | 搜索历史 | `js/luo_home.js` |
| 7 | 顶部导航悬停展开二级下拉 | 菜单交互 | `js/luo_home.js` |
| 8 | 列表与后台表格分页（上一页 / 页码 / 下一页） | 分页 | `js/luo_list.js`、`admin/js/admin.js` |
| 9 | AI 回复逐字打字机 + 流式读取可中断 | 流式渲染 | `js/luo_ai.js` |
| 10 | 后台弹窗新增 / 编辑 / 删除确认、行内搜索 | CRUD 交互 | `admin/js/admin.js` |

**动画（3 种全用，共 20+ 处）**

| 类型 | 实现 |
|---|---|
| `canvas` | 首页全屏飘雪粒子（`#luoSnow`，DPR 适配、`visibilitychange` 暂停、`prefers-reduced-motion` 降级）；后台仪表盘两张手绘图表（横向条形图 + 折线图） |
| `transition` | 卡片悬停抬升 + 图片缩放、按钮与分页颜色过渡、下拉菜单展开、AI 面板滑入、首屏大图淡入淡出 |
| `animation` | 首屏大图 Ken Burns 缓慢推拉（`@keyframes`）、搜索框聚焦光标呼吸、加载骨架闪动、弹窗缩放入场 |

> 要求「动画不少于 3 处、含 canvas / transition / animation 至少 2 种」——本项目三种齐全。

## 七、大模型的使用

攻略详情页顶部有「AI 速读」：后端读取该篇游记的标题、目的地、天数、花费与正文节选，调用 DeepSeek-V4-Flash 生成 90–130 字导读，说明适合谁、几天、多少钱、要注意什么。

- 接口：`POST /api/guides/:id/ai`
- 密钥：仅存在于 `backend/.env` 的 `LLM_API_KEY`，前端无法获取
- 缓存：同一篇只调用一次，命中内存缓存直接返回
- 降级：模型不可用时前端静默隐藏该模块，不影响正文

**AI 行程助手（流式）**

- 入口：全站右下角悬浮按钮「AI 行程助手」，点开是 392×600 的对话面板
- 接口：`POST /api/ai/chat`，`text/event-stream` 真流式，前端逐段读取并用打字机呈现
- 上下文：服务端注入本站 14 个目的地（季节/天数/热度）与 12 篇高赞游记；在游记详情页会自动带上该篇正文节选
- 交互：快捷问题、Enter 发送 / Shift+Enter 换行、生成中可中断、会话存 sessionStorage 翻页不丢

## 八、接口与数据库文档

- 接口清单与示例：`backend/luo_interface.md`（40 个接口）
- 表结构与种子数据：`backend/luo_database.md`（4 表 + 建表 SQL + 测试数据）
- 数据库导出文件：`docs/luo_travel.sql`（`mysqldump` 全库导出，可直接 `mysql < docs/luo_travel.sql` 重建）

## 九、对照《高级网页设计 I》期末大作业要求

| 要求 | 本项目的实现 |
|---|---|
| 前端 ≥ 8 页，后台另算 | 前台 9 页 + 后台 4 页 |
| ≥ 1 页模仿已有实现 | 首页、攻略列表、攻略详情 3 页按马蜂窝原版还原 |
| 必须含首页 / 列表页 / 详情页 / 登录 / 注册 / 我的 | 首页 `index`、列表 `guide-list`、详情 `guide-detail?id=`、`login`、`register`、`profile` |
| 详情页 URL 传参按 id 加载 | `guide-detail.html?id=1`、`destination-detail.html?id=1` |
| 原生技术栈，禁框架 / 禁 CDN | 仅 HTML + CSS + 原生 ES6；无 Vue / React / jQuery / Bootstrap，无任何 CDN |
| 图片 / 图标 / 字体全本地 | `frontend/images`、`frontend/fonts`（本地 iconfont），全站 0 外链 |
| 自定义图标不少于 3 处 | iconfont 全站 40+ 处（搜索 / 发现 / 我的 / 更多等） |
| 命名以姓名拼音开头 | CSS 类、JS 变量、函数、表名、字段全部 `luo_` / `luo_adm_` 前缀 |
| 前端接口 ≥ 5 个，含列表 / 详情 / 搜索 | 40 个接口（前台 23 + 后台 17），列表 / 详情 / 搜索 / 点赞 / 评论齐全 |
| JS 效果 ≥ 6 个（含 3 类） | 10 个，覆盖轮播 / tab / 本地存储 / 表单校验 / 搜索过滤 + 历史 |
| 动画 ≥ 3 处（含 2 种） | canvas + transition + animation 三种齐全 |
| 后台 3 实体增删改查 + 搜索 + 分页 | 攻略 / 目的地 / 用户，均含搜索、分页、弹窗表单 |
| 未登录访问管理接口须拦截 | `/api/admin/*` 全部 `requireAuth + requireAdmin`，未登录返回 401 |
| 后台含仪表盘 | `admin/index.html`：4 统计卡 + 2 张 canvas 图表 + Top5 榜单 |
| 真实后端 + 真实数据库 | Node.js + Express + MySQL 8（`luo_travel`，4 表），端口 409 |
| 接口文档 / 数据库文档 | `backend/luo_interface.md`、`backend/luo_database.md`、`docs/luo_travel.sql` |
| README 含本地运行步骤 | 见「三、运行步骤」 |
| 提示词记录 | `luoyabo_prompt.md`（14 条，时间 + 原文 + 模型） |
| 不提交 node_modules | `.gitignore` 已排除 |

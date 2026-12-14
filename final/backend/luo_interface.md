# 接口文档 · 马蜂窝

> luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
>
> 基础路径 `http://localhost:409/api`　｜　统一响应 `{ code, message, data }`，`code = 0` 为成功
> 鉴权方式：请求头 `Authorization: Bearer <token>`，token 由登录接口返回，有效期 7 天

## 一、接口总览

| 方法 | 路径 | 说明 | 是否需登录 |
|---|---|---|---|
| GET | `/guides` | 攻略列表（分页 + 目的地 + 关键词 + 排序） | 否 |
| GET | `/guides/search` | 关键词搜索 | 否 |
| GET | `/guides/:id` | 攻略详情（含评论与相关推荐） | 否 |
| POST | `/guides/:id/like` | 点赞 +1 | 否 |
| POST | `/guides/:id/ai` | 生成「AI 速读」 | 否 |
| POST | `/ai/chat` | AI 行程助手（SSE 流式） | 否 |
| GET | `/destinations` | 目的地列表（含攻略数） | 否 |
| GET | `/destinations/:id` | 目的地详情（含该地攻略） | 否 |
| POST | `/auth/register` | 注册 | 否 |
| POST | `/auth/login` | 登录 | 否 |
| GET | `/auth/me` | 当前用户 | 是 |
| POST | `/ai/asr` | 语音转文字（WAV base64） | 否 |
| POST | `/ai/tts` | 文字转语音（返回 mp3） | 否 |
| GET | `/admin/stats` | 仪表盘统计 | 管理员 |
| GET/POST | `/admin/guides` | 攻略列表 / 新增 | 管理员 |
| PUT/DELETE | `/admin/guides/:id` | 修改 / 删除攻略 | 管理员 |
| GET/POST | `/admin/destinations` | 目的地列表 / 新增 | 管理员 |
| PUT/DELETE | `/admin/destinations/:id` | 修改 / 删除目的地 | 管理员 |
| GET/POST | `/admin/users` | 用户列表 / 新增 | 管理员 |
| PUT/DELETE | `/admin/users/:id` | 修改 / 删除用户 | 管理员 |

---

## 二、前台接口

### 1. GET /guides

查询参数：

| 参数 | 类型 | 默认 | 说明 |
|---|---|---|---|
| page | int | 1 | 页码 |
| size | int | 9 | 每页条数，最大 30 |
| dest | string | — | 目的地名称，「全部」等同不传 |
| kw | string | — | 关键词，匹配标题与摘要 |
| sort | string | likes | `likes` 按热度，`new` 按最新 |

响应示例（截取）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 22,
    "page": 1,
    "size": 2,
    "list": [
      {
        "luo_id": 3,
        "luo_title": "京都五日：避开人潮的八个时刻",
        "luo_cover": "temple-gate.jpg",
        "luo_summary": "早上六点的伏见稻荷，傍晚的鸭川，雨天的南禅寺。",
        "luo_days": 5,
        "luo_cost": 7400,
        "luo_likes": 1650,
        "luo_views": 31200,
        "luo_dest": "京都",
        "luo_region": "海外",
        "luo_author": "风过"
      }
    ]
  }
}
```

### 2. GET /guides/:id

响应包含 `guide`（完整正文）、`comments`（最近 10 条）、`related`（同目的地 3 条）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "guide": { "luo_id": 9, "luo_title": "大理四日：环海西路慢慢骑", "luo_content": "……", "luo_days": 4, "luo_cost": 2800 },
    "comments": [{ "luo_nickname": "雪落", "luo_stars": 4, "luo_content": "照着走的，雪天那段路确实要留缓冲。" }],
    "related": [{ "luo_id": 10, "luo_title": "洱海边住哪儿：六个村子对比", "luo_days": 2, "luo_likes": 926 }]
  }
}
```

不存在的 id 返回 `{ "code": 4004, "message": "攻略不存在" }`。

### 3. POST /guides/:id/like

```json
{ "code": 0, "message": "ok", "data": { "likes": 1529 } }
```

### 4. POST /guides/:id/ai

无请求体。成功：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "summary": "适合想慢下来、只在洱海边待几天的旅行者，4 天人均约 2800 元。",
    "cached": false,
    "model": "deepseek-ai/DeepSeek-V4-Flash",
    "ms": 3860
  }
}
```

未配置密钥返回 `code = 5001`，模型不可用返回 `5002`。

### 5. GET /destinations

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    { "luo_id": 5, "luo_name": "大理", "luo_region": "国内", "luo_country": "云南",
      "luo_tagline": "苍山雪，洱海月，和慢下来的日子", "luo_cover": "dali-lake.jpg",
      "luo_season": "3月-5月 / 9月-11月", "luo_days": 4, "luo_heat": 11200, "luo_guides": 2 }
  ]
}
```

### 6. GET /destinations/:id

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "dest": { "luo_id": 5, "luo_name": "大理", "luo_intro": "大理适合什么都不做……" },
    "guides": [{ "luo_id": 9, "luo_title": "大理四日：环海西路慢慢骑", "luo_likes": 1528 }]
  }
}
```

### 6.5 POST /ai/chat（SSE 流式）

请求：

```json
{
  "messages": [{ "role": "user", "content": "3天大理怎么安排？预算多少" }],
  "guideId": 9
}
```

`guideId` 可选：传了会把该篇游记的标题、摘要与正文节选注入上下文。

响应为 `text/event-stream`，每行一个 JSON：

```
data: {"d":"3 天在大理会比较紧凑"}
data: {"d":"，建议把海西线作为主线"}
...
data: [DONE]
```

出错时返回 `data: {"error":"大模型暂时不可用（503）"}`。

服务端注入的上下文包括：14 个目的地的区域、最佳季节、建议天数、热度；12 篇高赞游记的标题、天数、人均与点赞；当前游记（如传 guideId）。

---

## 三、登录与注册

### 7. POST /auth/register

```json
{ "username": "luo_test", "nickname": "测试", "password": "123456" }
```

成功返回 token 与用户信息：

```json
{
  "code": 0,
  "message": "注册成功",
  "data": {
    "token": "eyJpZCI6OSwidXNlcm5hbWUiOiJsdW9fdGVzdCIsInJvbGUiOiJ1c2VyIn0.xxxx",
    "user": { "id": 9, "username": "luo_test", "nickname": "测试", "role": "user" }
  }
}
```

用户名规则：字母开头，4–20 位字母数字下划线；密码至少 6 位。

### 8. POST /auth/login

```json
{ "username": "luo_admin", "password": "admin123" }
```

### 9. GET /auth/me

需请求头。返回当前用户对象。

---

## 四、后台接口（均需管理员 token）

### 10. GET /admin/stats

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "cards": { "guides": 22, "dests": 14, "users": 8, "comments": 18, "views": "442300", "likes": "24276" },
    "byDest": [{ "name": "北海道", "value": 2 }],
    "byDays": [{ "day": "12-06", "value": 22 }],
    "byLength": [{ "day": "2 天", "value": 3 }],
    "top": [{ "title": "重庆三日：轻轨、火锅与江边夜景", "views": 32600, "likes": 1584 }]
  }
}
```

### 11. GET /admin/guides?kw=&page=&size=

返回 `total / page / size / list`，`list` 含 `luo_cover`、`luo_dest_id`，供后台表格与编辑表单使用。

### 12. POST /admin/guides

```json
{
  "title": "测试用攻略",
  "destId": 11,
  "cover": "island-sea.jpg",
  "summary": "摘要",
  "days": 3,
  "cost": 1000,
  "content": "正文第一段\n\n第二段"
}
```

返回 `{ "code": 0, "message": "已新增", "data": { "id": 23 } }`。

### 13. PUT /admin/guides/:id

请求体同上，成功返回 `{ "code": 0, "message": "已保存" }`；id 不存在返回 `4004`。

### 14. DELETE /admin/guides/:id

成功返回 `{ "code": 0, "message": "已删除", "data": { "id": 23 } }`。

### 15. GET /admin/destinations?kw=

不分页，返回全部目的地，含 `luo_guides`（该地攻略数）。

### 16. POST /admin/destinations

```json
{ "name": "婺源", "region": "国内", "country": "江西", "tagline": "油菜花与徽派村落",
  "cover": "valley.jpg", "season": "3月-4月", "days": 3, "heat": 5000, "intro": "……" }
```

### 17. PUT /admin/destinations/:id

同上。删除时若该目的地仍有攻略，返回 `{ "code": 4001, "message": "该目的地下还有攻略，不能删除" }`。

### 18. GET /admin/users?kw=&page=&size=

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 8,
    "list": [{ "luo_id": 1, "luo_username": "luo_admin", "luo_nickname": "luoyabo",
               "luo_role": "admin", "luo_created_at": "2026-12-06T05:43:00.000Z" }]
  }
}
```

### 19. POST /admin/users

```json
{ "username": "luo_new", "password": "123456", "nickname": "新用户", "role": "user" }
```

### 20. PUT /admin/users/:id

```json
{ "nickname": "改过的昵称", "role": "user" }
```

删除限制：不能删除当前登录账号；用户仍有攻略时不允许删除。

---

## 五、错误码

| code | 含义 |
|---|---|
| 0 | 成功 |
| 4001 | 参数错误 / 业务校验失败 |
| 4004 | 资源不存在 |
| 4009 | 用户名已存在 |
| 4010 | 未登录或 token 失效（HTTP 401） |
| 4030 | 非管理员（HTTP 403） |
| 5001 | 未配置大模型密钥 |
| 5002 | 大模型接口返回异常 |
| 5003 | 大模型无返回内容 |
| 5004 | 大模型调用失败 |
| 5005 | 语音识别接口异常 |
| 5006 | 语音识别无结果 |
| 5007 | 语音合成接口异常 |
| 5000 | 服务端未捕获异常 |

---

## 六、识图与语音（2026-12-07 新增）

### 21. POST /ai/chat（增加 image 字段）

在原流式对话基础上支持带图提问。带图时后端自动切换到视觉模型 `Qwen/Qwen3-VL-8B-Instruct`，
其余行为（SSE 分块、上下文注入）不变。

```json
{
  "messages": [{ "role": "user", "content": "这张图适合几月去？" }],
  "guideId": 9,
  "image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABA..."
}
```

响应：`text/event-stream`，逐段 `data: {"d":"…"}`，结束 `data: [DONE]`。

| 参数 | 类型 | 说明 |
|---|---|---|
| messages | array | 最近 10 条，content 最长 2000 字 |
| guideId | number | 可选，当前游记 id，会注入该篇正文节选 |
| image | string | 可选，`data:image/(jpeg\|png\|webp);base64,` 开头，前端压缩到 1280px 再传 |

### 22. POST /ai/asr

语音转文字。前端用 Web Audio 采集、降采样到 16kHz 单声道、打包成 WAV 后以 base64 上传。

```json
{ "audio": "UklGRiQAAABXQVZF...", "mime": "audio/wav" }
```

```json
{ "code": 0, "message": "ok", "data": { "text": "你好，我是行程助手。", "model": "FunAudioLLM/SenseVoiceSmall", "ms": 349 } }
```

限制：音频 ≤ 8MB、时长建议 60 秒内；判空逻辑在服务端，太短会返回 4001。

### 23. POST /ai/tts

把 AI 回复读出来，直接返回二进制音频（不是 JSON）。

```json
{ "text": "大理三天怎么玩，我给你排一版路线。" }
```

响应头 `Content-Type: audio/mpeg`，正文为 mp3 字节流；文本截断到 280 字。

---

## 七、登录用户与评论管理（2026-12-10 新增）

| 方法 | 路径 | 需登录 | 说明 |
|---|---|---|---|
| POST | `/guides/:id/favorite` | 是 | 收藏游记，重复收藏返回 `favorited:true` 不报错 |
| DELETE | `/guides/:id/favorite` | 是 | 取消收藏 |
| GET | `/guides/:id/favorite` | 是 | 当前用户是否已收藏 + 总收藏数 |
| GET | `/my/favorites` | 是 | 我的收藏（含游记封面、天数、目的地） |
| GET | `/my/guides` | 是 | 我发布的游记（含评论数） |
| GET | `/my/stats` | 是 | 我的游记数 / 收藏数 / 评论数 / 获赞数 |
| POST | `/guides` | 是 | 发布游记：`{title, destId, days, cost, summary, content, cover}` |
| DELETE | `/guides/:id` | 是 | 删除自己的游记（管理员可删任意；事务内连带评论与收藏） |
| POST | `/guides/:id/comments` | 是 | 发表评论：`{content, stars}` |
| PUT | `/auth/me` | 是 | 修改昵称：`{nickname}` |
| GET/POST | `/admin/comments` | 管理员 | 评论列表（支持关键词）/ 新增 |
| PUT/DELETE | `/admin/comments/:id` | 管理员 | 修改 / 删除评论 |

响应体统一同时包含 `msg` 与 `message`，两者同值，兼容旧前端。

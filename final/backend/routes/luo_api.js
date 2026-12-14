/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 路由：/api 前台，/api/admin 后台（需登录）
 */
const express = require('express');
const travel = require('../controllers/luo_travel_controller');
const auth = require('../controllers/luo_auth_controller');
const admin = require('../controllers/luo_admin_controller');
const ai = require('../controllers/luo_ai_controller');
const mine = require('../controllers/luo_user_controller');
const { requireAuth, requireAdmin } = require('../middleware/luo_auth');

const r = express.Router();

/* 前台 */
r.get('/guides', travel.listGuides);
r.get('/guides/search', travel.searchGuides);
r.get('/guides/:id', travel.guideDetail);
r.post('/guides/:id/like', travel.likeGuide);
r.post('/guides/:id/comments', requireAuth, mine.addComment);

/* 登录用户：收藏 / 我的游记 / 资料 */
r.get('/my/favorites', requireAuth, mine.myFavorites);
r.get('/my/guides', requireAuth, mine.myGuides);
r.get('/my/stats', requireAuth, mine.myStats);
r.post('/guides', requireAuth, mine.createGuide);
r.delete('/guides/:id', requireAuth, mine.removeMyGuide);
r.post('/guides/:id/favorite', requireAuth, mine.favAdd);
r.delete('/guides/:id/favorite', requireAuth, mine.favRemove);
r.get('/guides/:id/favorite', requireAuth, mine.favState);
r.put('/auth/me', requireAuth, mine.updateMe);
/* 大模型：生成游记导读（Key 只在后端） */
r.post('/guides/:id/ai', ai.guideSummary);
/* AI 行程助手：流式对话（可带图）+ 语音转写 + 语音播报 */
r.post('/ai/chat', ai.chat);
r.post('/ai/asr', ai.asr);
r.post('/ai/tts', ai.tts);

r.get('/destinations', travel.listDests);
r.get('/destinations/:id', travel.destDetail);

r.post('/auth/register', auth.register);
r.post('/auth/login', auth.login);
r.get('/auth/me', requireAuth, auth.me);

/* 后台：未登录一律 401 */
r.get('/admin/stats', requireAuth, requireAdmin, admin.stats);

r.get('/admin/guides', requireAuth, requireAdmin, admin.listGuides);
r.post('/admin/guides', requireAuth, requireAdmin, admin.createGuide);
r.put('/admin/guides/:id', requireAuth, requireAdmin, admin.updateGuide);
r.delete('/admin/guides/:id', requireAuth, requireAdmin, admin.removeGuide);

r.get('/admin/destinations', requireAuth, requireAdmin, admin.listDests);
r.post('/admin/destinations', requireAuth, requireAdmin, admin.createDest);
r.put('/admin/destinations/:id', requireAuth, requireAdmin, admin.updateDest);
r.delete('/admin/destinations/:id', requireAuth, requireAdmin, admin.removeDest);

r.get('/admin/comments', requireAuth, requireAdmin, admin.listComments);
r.post('/admin/comments', requireAuth, requireAdmin, admin.createComment);
r.put('/admin/comments/:id', requireAuth, requireAdmin, admin.updateComment);
r.delete('/admin/comments/:id', requireAuth, requireAdmin, admin.removeComment);

r.get('/admin/users', requireAuth, requireAdmin, admin.listUsers);
r.post('/admin/users', requireAuth, requireAdmin, admin.createUser);
r.put('/admin/users/:id', requireAuth, requireAdmin, admin.updateUser);
r.delete('/admin/users/:id', requireAuth, requireAdmin, admin.removeUser);

module.exports = r;

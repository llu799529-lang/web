/**
 * 姓名：罗亚博 | 学号：409
 * 时间：2026-11-23 | 大模型：DeepSeek-V4.1-Flash
 * 功能：Supabase 连接配置（前端只放 anon public key，受 RLS 限制，可公开）
 */
window.LUO_SB_CONFIG = {
    url: 'https://cozagpexixoqugzxnoys.supabase.co',
    key: '',                                   /* ← 填 Project Settings → API 的 anon public key */
    table: 'news',
    pageSize: 6,
    localData: 'data/luo_news_supabase.json'   /* 未填 key 时的本地演示数据 */
};

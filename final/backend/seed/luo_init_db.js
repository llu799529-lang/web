/**
 * luoyabo | 409 | 2026-12-06 | DeepSeek-V4.1-Flash
 * 建库建表 + 种子数据（幂等）：目的地 / 攻略 / 用户 / 评论
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const DB = process.env.DB_NAME || 'luo_travel';
const MD = path.join(__dirname, '..', 'luo_database.md');
const sqls = [];
const log = (s) => { sqls.push(s); return s; };

function hashPwd(pwd) {
    const salt = crypto.randomBytes(16).toString('hex');
    return `${salt}:${crypto.scryptSync(pwd, salt, 32).toString('hex')}`;
}

/* 目的地：[名称, 区域, 国家/地区, 一句话, 封面, 最佳季节, 建议天数, 热度, 长简介] */
const DESTS = [
    ['北海道', '海外', '日本', '粉雪、温泉与牛奶，冬天该有的样子', 'snow-village.jpg', '12月-2月', 7, 9860,
        '北海道的冬天从十二月开始认真下雪。二世谷的粉雪松软到能没过小腿，滑完泡个露天温泉，看雪落在肩上化掉。小樽运河的煤气灯在雪里发黄，函馆的夜景要坐缆车上去才看得完整。'],
    ['京都', '海外', '日本', '一千座寺庙，和一条走不完的鸭川', 'kyoto-street.jpg', '3月-4月 / 11月', 5, 8720,
        '京都的好要慢慢走。清晨的伏见稻荷还没有人，千本鸟居一层层往上，光从缝隙里漏下来；傍晚坐在鸭川边，看人遛狗、弹琴、发呆。樱花季与红叶季人最多，也最美。'],
    ['冰岛', '海外', '冰岛', '把车开进极光里', 'alps.jpg', '9月-3月', 9, 7410,
        '一号公路绕着整个岛，一边是海一边是苔原。九月的夜里开车，极光可能突然出现在挡风玻璃上。记得查 vedur.is 的路况与 aurora 指数，风大的时候车门会被吹折。'],
    ['喀纳斯', '国内', '新疆', '白桦林、湖水与图瓦人的木屋', 'valley.jpg', '9月中-10月初', 6, 6980,
        '九月底的喀纳斯是金色的。白桦林一片一片黄过去，湖水是那种不真实的蓝绿。禾木村的清晨有炊烟，观鱼台要爬一段台阶，但值得。'],
    ['大理', '国内', '云南', '苍山雪，洱海月，和慢下来的日子', 'dali-lake.jpg', '3月-5月 / 9月-11月', 4, 11200,
        '大理适合什么都不做。环洱海骑一段，海舌公园坐一下午，古城里吃一碗饵丝。风大，云走得快，晒着太阳会忘记时间。'],
    ['青海湖', '国内', '青海', '七月油菜花，蓝色没有尽头', 'qinghai-lake.jpg', '7月-8月', 5, 8340,
        '环湖一圈三百多公里，自驾两天刚好。七月油菜花开在湖边，黄与蓝撞在一起。茶卡盐湖人多，早点去，或者干脆不去。'],
    ['林芝', '国内', '西藏', '三月的桃花，开在雪山脚下', 'peach-blossom.jpg', '3月底-4月中', 6, 5920,
        '林芝的桃花不是公园里那种，是野生的，一树一树开在雅鲁藏布江边。索松村正对南迦巴瓦，运气好能看到日照金山。海拔不高，怕高反的人也能来。'],
    ['巴厘岛', '海外', '印度尼西亚', '稻田、海浪与一杯冰咖啡', 'island-sea.jpg', '5月-9月', 7, 10240,
        '乌布的稻田适合清晨走，水明漾的日落适合发呆。冲浪新手去库塔，老手去乌鲁瓦图。骑摩托要小心，路窄且靠左。'],
    ['少女峰', '海外', '瑞士', '坐一趟开往云端的火车', 'snow-mountain.jpg', '6月-9月', 5, 6180,
        '从因特拉肯上山，火车换两次，最后一段在隧道里，窗外的雪壁贴着玻璃。山顶有观景台和冰宫，天气好时能看到阿莱奇冰川。'],
    ['敦煌', '国内', '甘肃', '大漠、壁画与一千年的风', 'desert-dune.jpg', '5月-6月 / 9月-10月', 4, 7660,
        '莫高窟要提前预约，跟着讲解看八个窟，光线很暗，但壁画上的颜色还在。鸣沙山傍晚去，爬沙山很累，日落值得。夜里可以看星星。'],
    ['三亚', '国内', '海南', '海岛的冬天，是蓝色的', 'dest1.jpg', '11月-3月', 4, 10580,
        '三亚的冬天不用穿外套。亚龙湾的水最清，海棠湾人少但浪大，大东海离市区近、吃饭方便。出海浮潜看天气，风大的日子船会停。第一市场的海鲜要现称现做，先问价再下单。'],
    ['长白山', '国内', '吉林', '雪落无声，林海有痕', 'dest2.jpg', '12月-2月 / 7月-9月', 4, 8940,
        '冬天来长白山，主要是看天池和滑雪。天池能否看到全凭天气，上山前先问景区开放情况。万达雪场雪道分级清楚，新手请教练更省事。山下温泉是露天池，零下二十度泡着不冷。'],
    ['重庆', '国内', '重庆', '山城的夜，从不睡', 'dest3.jpg', '3月-5月 / 9月-11月', 3, 9680,
        '重庆是立体的，导航经常把你带到别人家的楼顶。洪崖洞晚上亮灯后人最多，想拍照去对岸的千厮门大桥。火锅点微辣也可能很辣，先要一碗香油蒜泥。轻轨穿楼在李子坝，站台就能看。'],
    ['景德镇', '国内', '江西', '一窑烟火，千年瓷都', 'pottery.jpg', '4月-5月 / 10月-11月', 3, 6420,
        '景德镇适合待三四天。陶溪川的周末市集能淘到年轻作者的作品，古窑民俗博览区看手工制瓷的全流程，三宝村在山谷里，工作室一家挨一家。想自己拉坯要提前预约，两小时做不出成品，但很有意思。']
];

/* 攻略：[标题, 目的地, 作者序号, 封面, 摘要, 天数, 人均, 点赞, 浏览] */
const GUIDES = [
    ['北海道七日：从札幌的雪到知床的流冰', '北海道', 1, 'snow-village.jpg', '把行程排松一点，雪天不要赶路。这篇写清楚每一段的交通、住宿和吃。', 7, 8600, 1284, 23600],
    ['二世谷滑雪新手完全指南', '北海道', 2, 'snow-mountain.jpg', '雪票、租板、教练、雪道难度，第一次去二世谷需要知道的都在这里。', 3, 5200, 962, 18400],
    ['京都五日：避开人潮的八个时刻', '京都', 3, 'temple-gate.jpg', '早上六点的伏见稻荷，傍晚的鸭川，雨天的南禅寺。', 5, 7400, 1650, 31200],
    ['京都红叶季拍摄机位记录', '京都', 4, 'kyoto-street.jpg', '东福寺、永观堂、常寂光寺，每个点的最佳时间与站位。', 4, 6800, 1120, 20100],
    ['冰岛环岛九天自驾路书', '冰岛', 5, 'snow-mountain.jpg', '一号公路顺时针，九天的营地、加油点、超市与天气备选方案。', 9, 19800, 1436, 27800],
    ['追极光的三个必要条件', '冰岛', 6, 'alps.jpg', '晴朗、KP 值、远离光污染。少一个都看不到，别怪运气。', 2, 3200, 884, 15600],
    ['喀纳斯秋色六日：禾木与白哈巴', '喀纳斯', 7, 'valley.jpg', '九月底的具体时间判断、区间车换乘、村里住宿怎么选。', 6, 5400, 1042, 19200],
    ['喀纳斯徒步线路与装备清单', '喀纳斯', 8, 'waterfall.jpg', '从贾登峪到禾木的两天徒步，鞋子、雨衣、补给怎么准备。', 3, 2600, 618, 9800],
    ['大理四日：环海西路慢慢骑', '大理', 1, 'dali-lake.jpg', '不走网红点，写一条从才村到喜洲的骑行路线与沿途吃的。', 4, 2800, 1528, 28600],
    ['洱海边住哪儿：六个村子对比', '大理', 2, 'qinghai-lake.jpg', '才村、龙龛、喜洲、双廊，安静程度、价格、出门看海的距离。', 2, 1800, 926, 17400],
    ['青海湖环湖五日自驾', '青海湖', 3, 'qinghai-lake.jpg', '西宁出发，顺时针环湖，含茶卡与祁连的延伸路线。', 5, 4200, 1130, 20800],
    ['七月去青海湖，先看这份穿衣指南', '青海湖', 4, 'qinghai-lake.jpg', '昼夜温差二十度，风大、紫外线强，带什么不带什么。', 2, 1600, 742, 12600],
    ['林芝桃花季六日：索松村的日照金山', '林芝', 5, 'peach-blossom.jpg', '花期判断、住宿预订时机、南迦巴瓦的能见度概率。', 6, 6200, 986, 16800],
    ['第一次进藏，高反怎么应对', '林芝', 6, 'snow-lake.jpg', '从海拔、节奏、药物到什么时候必须下撤，写给没去过高原的人。', 3, 3400, 1360, 25400],
    ['巴厘岛七日：乌布、水明漾与乌鲁瓦图', '巴厘岛', 7, 'island-sea.jpg', '怎么分配住的两处、包车还是骑摩托、哪里吃海鲜不踩雷。', 7, 6800, 1204, 22800],
    ['冲浪新手在库塔的第一周', '巴厘岛', 8, 'island-sea.jpg', '租板价格、教练怎么挑、离岸流要怎么看。', 5, 4600, 690, 11200],
    ['少女峰五日：从因特拉肯到格林德瓦', '少女峰', 1, 'snow-mountain.jpg', '上山火车的两种走法、天气备选、以及哪几段徒步值得走。', 5, 11800, 872, 15400],
    ['敦煌四日：莫高窟、鸣沙山与雅丹', '敦煌', 2, 'desert-dune.jpg', '预约、讲解、日落时间，以及夜里看星星的位置。', 4, 3600, 1088, 19600],
    ['三亚四日：亚龙湾、海棠湾与第一市场', '三亚', 3, 'dest1.jpg', '三个湾怎么选、海鲜怎么点、什么时候下海最舒服。', 4, 5600, 1246, 21400],
    ['长白山滑雪四日：雪道、温泉与天池', '长白山', 4, 'dest2.jpg', '新手选哪条道、请教练多少钱、天池看不看得到。', 4, 6200, 1032, 17800],
    ['重庆三日：轻轨、火锅与江边夜景', '重庆', 5, 'dest3.jpg', '不走回头路的路线，避开人潮的机位，以及微辣到底有多辣。', 3, 2800, 1584, 32600],
    ['景德镇三日：陶溪川、古窑与三宝村', '景德镇', 6, 'pottery.jpg', '市集什么时候开、拉坯怎么预约、瓷器怎么寄回家。', 3, 2400, 892, 14200]
];

const USERS = [
    ['luo_admin', 'luoyabo', 'admin', 'admin123'],
    ['luo_snow', '雪落', 'user', '123456'],
    ['luo_wind', '风过', 'user', '123456'],
    ['luo_lake', '湖心', 'user', '123456'],
    ['luo_road', '在路', 'user', '123456'],
    ['luo_dawn', '晨线', 'user', '123456'],
    ['luo_dusk', '暮色', 'user', '123456'],
    ['luo_star', '星野', 'user', '123456']
];

const DDL = [
    log(`CREATE DATABASE IF NOT EXISTS \`${DB}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;`),

    log(`CREATE TABLE IF NOT EXISTS luo_destination (
  luo_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  luo_name      VARCHAR(40) NOT NULL COMMENT '目的地名称',
  luo_region    ENUM('国内','海外') NOT NULL DEFAULT '国内',
  luo_country   VARCHAR(40) NOT NULL DEFAULT '' COMMENT '国家或地区',
  luo_tagline   VARCHAR(80) NOT NULL DEFAULT '' COMMENT '一句话',
  luo_cover     VARCHAR(60) NOT NULL DEFAULT '' COMMENT '封面图文件名',
  luo_season    VARCHAR(40) NOT NULL DEFAULT '' COMMENT '最佳季节',
  luo_days      TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '建议天数',
  luo_heat      INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '热度',
  luo_intro     VARCHAR(600) NOT NULL DEFAULT '' COMMENT '简介',
  PRIMARY KEY (luo_id),
  UNIQUE KEY uk_luo_dest_name (luo_name)
) ENGINE=InnoDB COMMENT='目的地';`),

    log(`CREATE TABLE IF NOT EXISTS luo_user (
  luo_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  luo_username  VARCHAR(32) NOT NULL,
  luo_nickname  VARCHAR(32) NOT NULL,
  luo_password  VARCHAR(128) NOT NULL COMMENT 'scrypt 加盐哈希',
  luo_role      ENUM('admin','user') NOT NULL DEFAULT 'user',
  luo_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (luo_id),
  UNIQUE KEY uk_luo_user_name (luo_username)
) ENGINE=InnoDB COMMENT='用户';`),

    log(`CREATE TABLE IF NOT EXISTS luo_guide (
  luo_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  luo_title     VARCHAR(80) NOT NULL COMMENT '标题',
  luo_dest_id   INT UNSIGNED NOT NULL COMMENT '目的地',
  luo_user_id   INT UNSIGNED NOT NULL COMMENT '作者',
  luo_cover     VARCHAR(60) NOT NULL DEFAULT '' COMMENT '封面图',
  luo_summary   VARCHAR(200) NOT NULL DEFAULT '' COMMENT '摘要',
  luo_content   TEXT NOT NULL COMMENT '正文',
  luo_days      TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '天数',
  luo_cost      INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '人均花费',
  luo_likes     INT UNSIGNED NOT NULL DEFAULT 0,
  luo_views     INT UNSIGNED NOT NULL DEFAULT 0,
  luo_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (luo_id),
  KEY idx_luo_guide_dest (luo_dest_id),
  KEY idx_luo_guide_user (luo_user_id),
  KEY idx_luo_guide_time (luo_created_at),
  CONSTRAINT fk_luo_guide_dest FOREIGN KEY (luo_dest_id) REFERENCES luo_destination (luo_id),
  CONSTRAINT fk_luo_guide_user FOREIGN KEY (luo_user_id) REFERENCES luo_user (luo_id)
) ENGINE=InnoDB COMMENT='攻略';`),

    log(`CREATE TABLE IF NOT EXISTS luo_comment (
  luo_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  luo_guide_id  INT UNSIGNED NOT NULL,
  luo_user_id   INT UNSIGNED NOT NULL,
  luo_content   VARCHAR(300) NOT NULL,
  luo_stars     TINYINT UNSIGNED NOT NULL DEFAULT 5,
  luo_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (luo_id),
  KEY idx_luo_cm_guide (luo_guide_id),
  CONSTRAINT fk_luo_cm_guide FOREIGN KEY (luo_guide_id) REFERENCES luo_guide (luo_id) ON DELETE CASCADE,
  CONSTRAINT fk_luo_cm_user FOREIGN KEY (luo_user_id) REFERENCES luo_user (luo_id)
) ENGINE=InnoDB COMMENT='评论';`)
];

/* 正文用模板拼，保证每篇有结构且带目的地细节 */
function buildContent(g, dest) {
    const [title, destName, , , summary, days, cost] = g;
    return [
        summary,
        `行程一共 ${days} 天，人均花费约 ${cost} 元。这个数字包含交通、住宿和门票，不含购物。预算紧的话，住宿从景区里换到镇上，能省三分之一。`,
        `${destName}的最佳季节是 ${dest.luo_season}。${dest.luo_tagline}。${dest.luo_intro}`,
        `第一天建议不要安排太满。落地或到站之后先适应，把住处周边的路走一遍，找好超市和早餐店，比赶景点有用。`,
        `交通上，能提前订的尽量提前订。旺季的住宿和车票涨价很快，尤其是周末。当地包车按天算，人多更划算，但要把行程和司机讲清楚，避免临时加点。`,
        `吃这件事别迷信榜单。问住宿老板本地人常去哪家，通常比攻略里的推荐更稳。点菜前先看分量，两个人点三个菜足够。`,
        `最后一天留半天空档。天气或交通有变化时，这半天能救命。返程前把充电宝、证件、房卡再检查一遍。`
    ].join('\n\n');
}

(async () => {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER, password: process.env.DB_PASSWORD,
        multipleStatements: true, allowPublicKeyRetrieval: true
    });

    await conn.query(DDL[0]);
    await conn.changeUser({ database: DB });
    for (const s of DDL.slice(1)) await conn.query(s);
    console.log('[luo] 表结构就绪');

    const [dc] = await conn.query('SELECT COUNT(*) AS n FROM luo_destination');
    if (!dc[0].n) {
        await conn.query(log('INSERT INTO luo_destination (luo_name, luo_region, luo_country, luo_tagline, luo_cover, luo_season, luo_days, luo_heat, luo_intro) VALUES '
            + DESTS.map(d => `(${conn.escape(d)})`).join(', ') + ';'));
        console.log(`[luo] 目的地 ${DESTS.length} 条`);
    }

    const [uc] = await conn.query('SELECT COUNT(*) AS n FROM luo_user');
    if (!uc[0].n) {
        const rows = USERS.map(u => [u[0], u[1], hashPwd(u[3]), u[2]]);
        await conn.query(log('INSERT INTO luo_user (luo_username, luo_nickname, luo_password, luo_role) VALUES '
            + rows.map(r => `(${conn.escape(r)})`).join(', ') + ';'));
        console.log(`[luo] 用户 ${rows.length} 条`);
    }

    const [dests] = await conn.query('SELECT luo_id, luo_name, luo_season, luo_tagline, luo_intro FROM luo_destination');
    const [users] = await conn.query('SELECT luo_id, luo_username FROM luo_user ORDER BY luo_id');
    const dMap = {}; dests.forEach(d => { dMap[d.luo_name] = d; });
    const uMap = {}; users.forEach((u, i) => { uMap[i + 1] = u.luo_id; });

    const [gc] = await conn.query('SELECT COUNT(*) AS n FROM luo_guide');
    if (!gc[0].n) {
        const rows = GUIDES.map((g, i) => {
            const dest = dMap[g[1]];
            return [
                g[0], dest.luo_id, uMap[g[2]] || users[1].luo_id, g[3], g[4],
                buildContent(g, dest), g[5], g[6], g[7], g[8]
            ];
        });
        await conn.query(log('INSERT INTO luo_guide (luo_title, luo_dest_id, luo_user_id, luo_cover, luo_summary, luo_content, luo_days, luo_cost, luo_likes, luo_views) VALUES '
            + rows.map(r => `(${conn.escape(r)})`).join(', ') + ';'));
        console.log(`[luo] 攻略 ${rows.length} 条`);
    }

    const [cc] = await conn.query('SELECT COUNT(*) AS n FROM luo_comment');
    if (!cc[0].n) {
        const texts = [
            '照着走的，雪天那段路确实要留缓冲，谢谢提醒。',
            '住宿那段很实在，景区里贵一倍，换到镇上省了不少。',
            '请问十一月初去还来得及吗？',
            '刚回来，包车师傅人很好，价格和你写的一致。',
            '照片拍得好，路线也清楚，收藏了。',
            '吃的那部分能不能再补几家？',
            '第一次去就是看这篇，没踩坑。',
            '末班车时间写错了，现在已经提前半小时。'
        ];
        const rows = [];
        for (let i = 1; i <= 18; i++) {
            rows.push([i, (i % 7) + 2, texts[i % texts.length], (i % 3) + 3]);
        }
        await conn.query(log('INSERT INTO luo_comment (luo_guide_id, luo_user_id, luo_content, luo_stars) VALUES '
            + rows.map(r => `(${conn.escape(r)})`).join(', ') + ';'));
        console.log(`[luo] 评论 ${rows.length} 条`);
    }

    if (!fs.existsSync(MD)) fs.writeFileSync(MD, '# luo_database.md\n\n> 建表 / 种子数据 SQL，按执行顺序记录，可据此重建数据库。\n', 'utf8');
    fs.appendFileSync(MD, `\n## ${new Date().toLocaleString('zh-CN')}\n\n\`\`\`sql\n${sqls.join('\n\n')}\n\`\`\`\n`, 'utf8');

    const [[st]] = await conn.query(
        'SELECT (SELECT COUNT(*) FROM luo_destination) d, (SELECT COUNT(*) FROM luo_guide) g, (SELECT COUNT(*) FROM luo_user) u, (SELECT COUNT(*) FROM luo_comment) c');
    console.log('[luo] 完成：', st);
    await conn.end();
})().catch(e => { console.error('[luo] 初始化失败：', e.message); process.exit(1); });

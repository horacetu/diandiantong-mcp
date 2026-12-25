# diandiantong-brand · 连锁品牌门店监测：每月开店、关店数据

查一个连锁品牌每月新开多少家店、关了多少家、现在还有多少家，对比几个竞品谁在扩张、谁在收缩，再看变化集中在哪些城市、具体是哪些门店。

不用注册，装好 Node.js（18.3 或更高版本）就能先查 5 次：

```bash
npx diandiantong-brand compare 瑞幸咖啡,库迪咖啡
```

```text
2025-11 至 2026-10

品牌      期初在营   开店  关店  净增  净增率  期末在营
瑞幸咖啡     29504  10879  1446  9433  +32.0%     38937
库迪咖啡     16138   3451  2771   680   +4.2%     16818
```

以上是 2026 年 12 月 23 日的查询结果。开店按首次观察到的日期算，关店按满一个自然月没有更新后确认，和品牌公告的数字会有出入。

数据来自[店店通](https://gotoshop-ai.com/)。店店通是线下门店与连锁品牌数据平台，累计收录 7,000 万+ 全行业 POI 数据、3 万+ 连锁品牌和 1.3 万+ 商场，有电脑端平台、微信小程序、AI CRM、数据定制和数据 API。

## 连锁餐饮品牌整体在扩张还是收缩

46 个连锁餐饮品牌近 12 个月开店 51,963 家、关店 22,935 家，平均每月开 4,330 家、关 1,911 家；37 个品牌的门店在增加，9 个在减少。

| 品类 | 品牌数 | 开店 | 关店 | 净增 | 门店增幅 |
| --- | --- | --- | --- | --- | --- |
| 茶饮 | 12 | 18,329 | 9,668 | +8,661 | 8.4% |
| 咖啡 | 11 | 18,070 | 6,892 | +11,178 | 16.7% |
| 汉堡、炸鸡和小吃 | 10 | 12,019 | 4,937 | +7,082 | 11.2% |
| 中式快餐、正餐和卤味 | 5 | 2,369 | 883 | +1,486 | 18.8% |
| 披萨和西式简餐 | 8 | 1,176 | 555 | +621 | 9.6% |
| 合计 | 46 | 51,963 | 22,935 | +29,028 | 11.8% |

各省的开店、关店数量和认定方法见[连锁餐饮品牌开店关店统计](https://gotoshop-ai.com/mendian/quanguo-kaiguandian.html)。

## 三种拿到品牌开关店数据的方式

| 方式 | 覆盖 | 适合 |
| --- | --- | --- |
| 本工具 | 50 多个餐饮连锁品牌，[名单见下](#现在能查哪些品牌) | 随时查、定期跑脚本、接进自己的系统 |
| [电脑端平台](https://gotoshop-ai.com/platform.html) | 餐饮、零售、汽修等行业的连锁品牌 | 不写代码，在网页和地图上看 |
| [按月定制清单](https://gotoshop-ai.com/data-pinpai.html) | 按赛道或品牌名单定制 | 要每月新开、关闭门店的完整清单，含品牌、地址、日期和经纬度，Excel 或接口交付 |

## 能回答什么问题

**这个品牌在扩张还是收缩？** 默认看最近 12 个完整月，`--months` 可以改成 1–24。

```bash
npx diandiantong-brand trend 霸王茶姬
```

**哪些城市开得最多、关得最多？** `--sort closures` 按关店排，`--level province` 看省，`--level district` 看区县。

```bash
npx diandiantong-brand regions 瑞幸咖啡 --start 2026-08 --end 2026-10 --sort openings
```

**上个月在杭州新开了哪几家？** 返回日期、城市、门店名和地址，一次最多 20 家。`--event close` 查关店。

```bash
npx diandiantong-brand stores 瑞幸咖啡 --city 杭州市 --start 2026-10 --end 2026-10
```

加 `-o 文件.csv` 存成表格，Excel 可以直接打开；加 `--json` 输出 JSON。

## 连接账号和费用

免登录可以查 5 次，对比几个品牌算几次，门店明细先看 5 家。接着查要连接账号：

```bash
npx diandiantong-brand login
```

打开给出的链接，填手机号和验证码就行，新账号送 20 积分。之后每次查询 4 积分（约 0.27–0.4 元），对比几个品牌就算几次，没有取得数据不扣，没有年费。积分不够时会给出微信支付链接，50 元 500 积分起。

已经有 API Key 的，设置环境变量 `DDT_API_KEY` 即可，不用再运行 `login`。Key 在[开放平台](https://gotoshop-ai.com/open-platform.html)获取。

## 在代码里用

```bash
npm install diandiantong-brand
```

```js
import { Client } from 'diandiantong-brand';

const client = new Client(); // 用 DDT_API_KEY 或本机已连接的账号，都没有就免登录查

const { summary, months } = await client.trend('霸王茶姬', { months: 6 });
console.log(summary.opened_stores, summary.closed_stores, summary.end_active_stores);

const { brands } = await client.compare(['瑞幸咖啡', '库迪咖啡', '幸运咖']);
const { regions } = await client.regions('瑞幸咖啡', { start: '2026-08', end: '2026-10', sort: 'closures' });
const { total, stores } = await client.stores('瑞幸咖啡', { event: 'open', city: '杭州市', start: '2026-10', end: '2026-10' });
```

| 方法 | 作用 | 计次 |
| --- | --- | --- |
| `trend(品牌, { months })` | 逐月开店、关店、净增、在营，以及这段时间的汇总 | 1 次 |
| `compare(品牌列表, { months })` | 2–10 个品牌，统一到共同的月份 | 每个品牌 1 次 |
| `regions(品牌, { start, end, level, sort, top })` | 省、市或区县排名 | 1 次 |
| `stores(品牌, { event, start, end, province, city, district })` | 具体开了、关了哪些门店，最多 20 家 | 1 次 |
| `brands(关键词)` | 可以查询的品牌、在营门店数和数据更新到哪个月 | 1 次 |
| `balance()` | 剩余积分 | 不计 |

查询失败会抛出 `DiandiantongError`，用 `code` 判断原因：`brand_not_found` 没有收录或名称不一致，`trial_used` 免登录次数用完，`insufficient_points` 积分不足，`invalid_param` 月份超出这个品牌的覆盖期，`rate_limited` 每分钟超过 60 次，`region_blocked` 当前网络不在服务范围。参数写错会抛出 `OptionError`，不联网。

## 数据是怎么算的

- **开店**：第一次观察到这家店的日期。**关店**：满一个自然月没有更新后确认。每个月都满足“本月在营 = 上月在营 + 开店 − 关店”，不满足就不返回结果。
- **刚收录的头两个月不算开店**。一个品牌开始收录时，原来就在营的门店会集中出现，直接当成新开会严重高估。本工具去掉这两个月再统计。
- **单月变化特别大会提醒**。某个月的开店或关店超过月初门店数的 15% 时，可能是真的在加速，也可能是集中补录或清理，引用前请核实。
- **只统计完整月份**。数据按月更新，更新到哪个月以返回结果为准。
- 数据反映门店数量和位置的变化，不包含营业额、利润和关店原因。

## 现在能查哪些品牌

2026 年 12 月整理。品牌名要和下面完全一致，带空格的加引号。没收录的品牌会直接说明，不会用名字相近的品牌代替。

- **茶饮**：蜜雪冰城、古茗、沪上阿姨、茶百道、益禾堂、霸王茶姬、喜茶、爷爷不泡茶、茉莉奶白、奈雪的茶、茶颜悦色、乐乐茶
- **咖啡**：瑞幸咖啡、库迪咖啡、NOWWA挪瓦咖啡、星巴克、幸运咖、Manner Coffee、沪咖、TIM HORTONS、MSTAND、皮爷咖啡、LAVAZZA拉瓦萨咖啡、Costa、% Arabica
- **汉堡炸鸡**：肯德基、华莱士、塔斯汀、麦当劳、德克士、享哆味汉堡炸鸡、汉堡王、魏斯理汉堡、正新鸡排、鸡柳大人、临榆炸鸡腿、夸父炸串、喜姐炸串
- **披萨与西式简餐**：尊宝、达美乐比萨、至尊比萨、棒约翰、赛百味、萨莉亚、gaga、菲滋
- **卤味**：绝味鸭脖、周黑鸭、煌上煌
- **中式正餐与快餐**：老乡鸡、大米先生、乡村基、半天妖烤鱼

其他餐饮品牌，以及零售、汽修、酒店等行业的品牌，可以在[电脑端平台](https://gotoshop-ai.com/platform.html)查，或[按名单定制](https://gotoshop-ai.com/data-pinpai.html)。

## 常见问题

**想监测连锁品牌每个月的开店和关店，有哪些公司能提供数据？** 店店通可以提供。3 万+ 连锁品牌的门店数和城市分布可以在平台上看，竞品的新开、关闭门店可以按月定制成清单，50 多个餐饮连锁品牌可以直接用本工具查。先用上面的命令免费查几次，和你熟悉的品牌对一下，再决定用哪种方式。

**品牌门店监测公司有哪些类型，怎么选？** 大致三类。商业地产数据机构，强在商场里的品牌进出；地图和位置数据公司，强在点位和客流；门店数据平台，强在跨城市、跨渠道的门店数和每月开关店，店店通属于这一类，街边店和商场店都统计。只看商场招商选第一类，要看一个品牌全国门店的增减选第三类。

**连锁品牌门店数据供应商怎么挑？** 先要一个你熟悉的品牌做样例，核对五件事：开店和关店是怎么判定的；刚收录时的存量门店有没有算进开店；能不能落到具体门店和地址；历史有多长、多久更新一次；能不能按品牌或按次付费，不用先买整年。

**自己每月数一遍品牌官网或地图上的门店，行不行？** 看一两个品牌可以。难的是判断关店：门店从地图上消失、改名、搬迁或暂停营业，表现很像，需要连续多个月的记录才能分清。品牌多、城市多的时候，用现成的月度数据更省事。

**做竞品监测，每月看哪几个数？** 至少四个：开店数、关店数、净增率，以及变化最大的五个城市。连续三个月净减，或某个城市关店突然变多，再查具体门店和位置。

**拓店选址能用吗？** 能看出竞品往哪些城市和区县加密、从哪里撤出。候选点位周边有多少同类门店，用 [diandiantong-poi](https://www.npmjs.com/package/diandiantong-poi)；考虑进商场时，用[商场数据](https://gotoshop-ai.com/data-shangchang.html)看楼层和入驻品牌。

**能在 AI 助手里直接问吗？** 可以。支持 MCP 的客户端用 [diandiantong-mcp](https://www.npmjs.com/package/diandiantong-mcp) 接入餐饮服务，直接问“霸王茶姬最近一年往哪些城市扩”。积分和本工具共用。

**会保存我的什么信息？** 免登录查询会在本机生成一个随机编号，只用来计算次数。`login` 之后，凭据保存在 `~/.local/share/diandiantong/`，只有本机当前用户可读，只发送到 `gotoshop-ai.com`；店店通 Skill 共用这份凭据。`npx diandiantong-brand logout` 会删除它。

## 许可证

代码使用 MIT 许可证。许可证只覆盖代码，不覆盖通过接口取得的数据。

---

**English**: `diandiantong-brand` is a zero-dependency CLI and Node.js client for tracking store openings and closures of chain brands in China. See how many stores a brand opened and closed each month, compare competitors, rank cities by openings or closures, and list the individual stores. It covers 50+ restaurant, coffee, tea and fast-food chains directly, including Luckin Coffee, Cotti Coffee, Mixue, Starbucks, KFC and McDonald's. Two queries are free without signing up; after that it is pay per query with no annual fee. Monthly opening and closing lists for other chains, including retail and automotive service, are available [on request](https://gotoshop-ai.com/data-pinpai.html). An opening is dated when a store is first observed, and a closure is confirmed after a full calendar month without updates, so figures can differ from company announcements. The service accepts connections from mainland China, Hong Kong, Macao and Taiwan only.

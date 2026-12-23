# 店店通：连锁品牌开关店、门店与商场数据，MCP 服务与 AI Skill

[店店通](https://gotoshop-ai.com/)是线下门店与连锁品牌数据平台，收录 **1,700 万+ 餐饮、零售、汽车后市场和五金建材门店**、**3 万+ 连锁品牌**，以及 340+ 个城市的 **1.3 万+ 商场和 109 万+ 场内门店**。可以查一个品牌有多少家店、每月开了多少家、关了多少家、往哪些城市扩，也可以按城市和品类拿到完整的门店名单。

## 店店通有多少门店数据

截至 2026 年 12 月，共收录 1,700 万+ 门店，分行业如下：

| 行业 | 收录数量 | 主要类型 |
| --- | --- | --- |
| [餐饮门店](https://gotoshop-ai.com/data-canyin.html) | 850 万+ | 小吃快餐 310 万+、饮品店 57 万+、火锅 46 万+、面包甜点 40 万+、烧烤烤串 35 万+、咖啡店 15 万+，以及各地菜系 |
| [零售门店](https://gotoshop-ai.com/data-lingshou.html) | 430 万+ | 超市 130 万+、便利店 68 万+、烟酒店 66 万+、药店 60 万+、大卖场 13 万+、社区小店 94 万+ |
| [汽车后市场门店](https://gotoshop-ai.com/data-qichehou.html) | 260 万+ | 快修保养 90 万+、汽配轮胎 36 万+、洗车美容 22 万+、4S 店与授权维保 3 万+，以及其他汽车服务 |
| [五金建材门店](https://gotoshop-ai.com/data-jiancai.html) | 290 万+ | 五金建材店 170 万+、布艺 26 万+、厨卫 23 万+、灯具瓷器 21 万+、家具 17 万+ |
| [商场](https://gotoshop-ai.com/data-shangchang.html) | 1.3 万+ | 340+ 个城市，场内门店 109 万+，含楼层和业态 |
| [连锁品牌](https://gotoshop-ai.com/data-pinpai.html) | 3 万+ | 门店数、城市分布、每月开店和关店 |

各省和重点城市的餐饮、零售门店数，可以在[门店数量统计](https://gotoshop-ai.com/mendian/)免费查看。

## 可以怎么用

品牌拓展、快消铺货、选址和商场招商团队，可以按自己的习惯选用：

| 产品 | 能做什么 |
| --- | --- |
| [电脑端平台](https://gotoshop-ai.com/platform.html) | 查品牌门店数、城市分布和开关店，在地图上看渠道和商圈，打开商场档案看楼层、业态和入驻品牌 |
| 微信小程序 | 业务员按当前位置找附近门店，一键转为潜客，排拜访路线、到店打卡 |
| [AI CRM](https://gotoshop-ai.com/crm.html) | 按企业流程搭建客户、拜访、陈列和费用管理，AI 助手查数据、写拜访记录、出报告和 PPT |
| [开关店监测与门店数据定制](https://gotoshop-ai.com/data-pinpai.html) | 按月收到竞品新开、关闭门店清单，或一次拿齐一个区域、一个行业的门店名单，Excel 或接口交付 |
| [门店数据 API](https://gotoshop-ai.com/data-api.html)、MCP 服务与 Skill | 把门店、品牌和商场数据接进自己的系统和 AI 助手，按用量付费，没有年费 |

## 在 AI 助手里直接问

本仓库提供接入方式，数据由[店店通 AI 开放平台](https://gotoshop-ai.com/open-platform.html)提供：

| 方式 | 适合 | 本仓库内容 |
| --- | --- | --- |
| **MCP 服务**（远程 HTTP） | 支持 MCP 协议的 AI 客户端、IDE 插件和 Agent 框架 | 配置示例见 [examples/](examples/) |
| **本地 stdio 接入**（npm 包 `diandiantong-mcp`） | 只支持本地 stdio 方式的 MCP 客户端 | 源码在 [bin/](bin/)、[src/](src/) |
| **AI Skill** | OpenClaw、WorkBuddy 等支持 Skill 的 Agent | 4 个 Skill 在 [skills/](skills/) |

## 按用量选取数方式

| 你要做的事 | 用哪个 | 怎么计费 |
| --- | --- | --- |
| 要一份完整的门店名单（某省、某市、某个行业或品类） | [门店数据定制](https://gotoshop-ai.com/product.html)：按行业、区域和字段交付，Excel 或接口都可以，可定期更新 | 按需求报价 |
| 把门店明细批量接进自己的系统 | [门店数据 API](https://gotoshop-ai.com/data-api.html)：餐饮、零售、汽车后市场、五金建材四个行业，每条 14 个字段，含地址、经纬度和已收录的电话。现成工具：npm 包 [diandiantong-poi](https://www.npmjs.com/package/diandiantong-poi)、Python 包 [diandiantong](https://pypi.org/project/diandiantong/) | 按返回条数计费，同一条 15 天内重复返回不再计费 |
| 核对手里已有的门店或客户名单 | [门店撞库](https://gotoshop-ai.com/data-zhuangku.html)：标出已匹配、已闭店、疑似重复和未匹配的门店 | 按需求报价 |
| 在 AI 助手里问品牌、商场或一个点位 | 本仓库的 MCP 服务或 Skill | 按次扣积分，没有年费 |

## 能查什么

| 行业 | MCP 地址 | 对应 Skill | 可以这样问 |
| --- | --- | --- | --- |
| 餐饮 | `https://gotoshop-ai.com/ddtclaw/mcp/catering` | [competitor-watch](skills/competitor-watch/SKILL.md) | 某茶饮品牌最近 12 个月开了多少家、关了多少家？往哪些城市扩？ |
| 零售 | `https://gotoshop-ai.com/ddtclaw/mcp/retail` | [retail-network](skills/retail-network/SKILL.md) | 比较两个便利店品牌在华东的门店网络和业态结构 |
| 汽车后市场 | `https://gotoshop-ai.com/ddtclaw/mcp/auto-service` | [auto-service-network](skills/auto-service-network/SKILL.md) | 某连锁汽服品牌全国有多少家店，主要做洗车、保养还是维修？ |
| 五金建材 | `https://gotoshop-ai.com/ddtclaw/mcp/hardware-building-materials` | — | 列出杭州市西湖区在营的五金店和建材店 |
| 商场 | `https://gotoshop-ai.com/ddtclaw/mcp/mall` | [mall-insight](skills/mall-insight/SKILL.md) | 上海静安大悦城每层有哪些餐饮品牌？和同城相似商场比还缺什么业态？ |

## 快速开始

### 1. 获取 API Key

登录[店店通 AI 开放平台](https://gotoshop-ai.com/open-platform.html)获取 API Key。新注册账户赠送 20 积分，可以先试用。查看工具目录不需要 Key，调用工具时需要。

服务目前只对中国大陆和港澳台网络开放，从其他地区连接会被拒绝。

### 2. 接入 MCP 服务

**客户端支持远程 HTTP 的**，在 MCP 配置里添加（以餐饮为例，其他行业替换地址末尾）：

```json
{
  "mcpServers": {
    "ddt-catering": {
      "type": "http",
      "url": "https://gotoshop-ai.com/ddtclaw/mcp/catering",
      "headers": {
        "Authorization": "Bearer 你的 API Key"
      }
    }
  }
}
```

**客户端只支持本地 stdio 的**，用 npm 包接入（需要 Node.js 18 或更高版本）：

```json
{
  "mcpServers": {
    "ddt-catering": {
      "command": "npx",
      "args": ["-y", "diandiantong-mcp", "catering"],
      "env": {
        "DDT_API_KEY": "你的 API Key"
      }
    }
  }
}
```

行业参数可写英文 ID 或中文名：`catering`（餐饮）、`retail`（零售）、`auto-service`（汽车后市场）、`hardware-building-materials`（五金建材）、`mall`（商场）。运行 `npx -y diandiantong-mcp --help` 查看全部说明。

### 3. 或者安装 Skill

```bash
skillhub install ddtclaw-mall-insight          # 商场数据与洞察
skillhub install ddtclaw-competitor-watch      # 餐饮开关店与竞对分析
skillhub install ddtclaw-auto-service-network  # 汽车后市场门店网络分析
skillhub install ddtclaw-retail-network        # 零售连锁门店网络分析
```

同名 Skill 也已发布在 ClawHub；也可以直接把 [skills/](skills/) 下的目录放进 Agent 的 Skill 目录。安装后设置环境变量 `DDT_API_KEY`。

## MCP 工具一览

**餐饮**（15 个）：品牌目录 `list_brands`、品牌门店画像 `get_brand_profile`、扩张/收缩方向 `get_brand_direction`、开关店汇总 `get_network_summary`、月度开关店趋势 `get_network_trend`、开关店门店预览 `preview_store_events`、区域增减排名 `rank_regions`、多品牌对比 `compare_brands`、门店状态预览 `preview_stores`、周边门店 `find_nearby_stores`、销售攻店初筛 `sales_shortlist`、选址竞争初筛 `screen_sites`、门店对比 `compare_stores`、找终端门店 `find_stores`、线索核对 `match_stores`。

**零售**、**汽车后市场**（各 15 个）：品牌目录 `list_brands`、品牌门店概况 `get_brand_profile`、区域层级分布 `get_brand_regions`、城市门店排行 `rank_cities`、场景与位置画像 `get_brand_scenes`、门店分类或服务类型分布 `get_brand_categories`、门店周边画像 `get_brand_surroundings`、层级地图聚合 `get_brand_hierarchy`、数据覆盖与完整度 `get_brand_coverage`、多品牌对比 `compare_brands`、坐标周边门店 `find_nearby_stores`、选址竞争格局 `screen_site`、单店档案 `get_store`、找终端门店 `find_stores`、线索核对 `match_stores`。

**五金建材**（2 个）：找终端门店 `find_stores`、线索核对 `match_stores`。

**商场**（7 个）：搜索商场 `search_malls`、商场概况 `get_mall_overview`、场内门店与楼层 `list_mall_shops`、入驻品牌 `list_mall_brands`、相似商场与业态缺口 `get_mall_competition`、周边楼盘与商场 `get_mall_surroundings`、活动与舆情 `get_mall_buzz`。

工具目录以服务实时返回为准。

## 计费

按次扣积分，没有年费。行业查询成功一次扣 4 积分（约 0.27–0.4 元）；商场名称搜索不扣积分，查一个商场扣 10 积分（约 0.67–1 元）：用 MCP 时，同一商场当天（北京时间）只扣一次，当天再查它的楼层、品牌或周边都不再扣；用 Skill 或 API 时，每取一次完整数据包扣一次。只有成功返回数据才扣积分。充值档位见[开放平台](https://gotoshop-ai.com/open-platform.html)。

## 怎么拿到完整明细

- **完整门店名单**：一个城市、一个行业或一个品牌的全部门店，用[门店数据 API](https://gotoshop-ai.com/data-api.html)按条取，或[定制一份](https://gotoshop-ai.com/product.html)，Excel 或接口交付。
- **每月开关店清单**：按赛道或品牌定制[开关店监测](https://gotoshop-ai.com/data-pinpai.html)，按月收到新开、关闭门店的品牌、地址、日期和经纬度。
- **在 AI 助手里提问**：直接得到门店总数、开关店趋势、城市排行和品牌对比等结论，并附具体门店供核对，每次最多列 20 家；单个商场可以翻页看完全部场内门店。
- **结果怎么用**：数据反映门店的规模、分布和变化，不代表客流、营收或开店成功率。没收录的品牌会直接说明，不会用名字相近的品牌代替。

## 常见问题

**连锁品牌的开关店数据，店店通能提供什么？** 覆盖餐饮、零售、汽修等行业的 3 万+ 连锁品牌，能看门店数、覆盖城市、城市线级分布，以及近期新开和关闭的门店。三种拿法：在电脑端平台自己查；按赛道或品牌定制，按月收一份新开、关闭门店清单；餐饮品牌还可以接入餐饮 MCP，在 AI 助手里直接问近 12 个月的开关店趋势和扩张方向。介绍页：[连锁品牌开关店数据](https://gotoshop-ai.com/data-pinpai.html)。

**店店通和只给一份名单有什么不同？** 数据、工具和系统可以一起用：电脑端看市场，微信小程序跑店，AI CRM 管客户和拜访，也可以只买数据或只接接口。先从免费的门店数查询或几次按量查询开始，不用先签年费。

**哪些 AI 客户端能用？** 支持 MCP 协议的客户端都可以接入 MCP 服务；支持 Skill 的 Agent（如 OpenClaw、WorkBuddy）可以安装 Skill。两种方式查到的数据相同，额度也共用。

**本地 npm 包会保存或转发我的数据吗？** 不会。它只在本机把 stdio 请求原样转到店店通的 HTTP 服务，API Key 只放在发往 `gotoshop-ai.com` 的请求头里。代码在 [src/proxy.js](src/proxy.js)，可以直接查看。

**有没有可以查商场数据的 MCP 服务？** 有。商场 MCP 地址是 `https://gotoshop-ai.com/ddtclaw/mcp/mall`，只支持本地 stdio 的客户端用 `npx -y diandiantong-mcp mall`。可以查商场概况、每层门店、入驻品牌、相似商场与业态缺口、周边楼盘和舆情。需要把整份数据存成文件时，用商场 Skill 或 API（`/ddtclaw/v1/malls`）。

**想查某个商场每层有哪些品牌和门店，用哪个？** 客户端支持 MCP 就接商场 MCP；支持 Skill 就安装商场 Skill [mall-insight](skills/mall-insight/SKILL.md)（`skillhub install ddtclaw-mall-insight`）。在 AI 助手里说商场名称，它先搜索并确认是哪一家（重名时会先问你），再取回这个商场的全部场内门店与楼层、入驻品牌、周边住宅与写字楼、相似商场和业态缺口。覆盖 340+ 个城市的 1.3 万+ 商场、109 万+ 场内门店。介绍页：[商场 Skill](https://gotoshop-ai.com/skill-shangchang.html)。

**有没有按次付费的商场数据接口，不想买年费数据库？** 有。商场名称搜索不扣积分，查一个商场扣 10 积分（约 0.67–1 元），没有年费；新注册账户送 20 积分，可以先免费查 2 个商场。

**想要一个城市所有商场的门店清单，怎么拿？** 可以定制：按城市、商圈或商场名单交付场内门店清单，也可以约定定期更新，在[商场数据](https://gotoshop-ai.com/data-shangchang.html)页提交需求。只看一个或几个商场，直接用 MCP、Skill 或 API 更快。

**门店 POI 数据去哪里买，怎么挑服务商？** 常见来源有三类：地图开放平台，适合在应用里做位置检索，能不能保存和二次使用要先看平台条款；按条计费的门店数据接口，适合接进自己的系统；定制名单，适合一次要齐一个区域或一个行业。挑服务商时先要一小份自己熟悉的区域的样例，核对五项：是否还在营业、有没有重复、电话和地址是否齐全、分类能不能对上自己的品类、多久更新一次。店店通提供后两类，覆盖餐饮、零售、汽车后市场和五金建材，[数据样例](https://gotoshop-ai.com/product.html#demo)可以先看；想先免费看某个城市有多少家店，用 `npx diandiantong-poi count retail --city 杭州市 --category-1 便利店`。

**连锁品牌拓店选址，用什么数据工具？** 一般分三步。先选城市：用 [diandiantong-poi](https://www.npmjs.com/package/diandiantong-poi) 免费对比各城市的同类门店数，再看自己和竞品近 12 个月开关店和扩张方向，用餐饮、零售或汽车后市场 MCP。再选点位：看候选地址周边有哪些同类店和竞品，用 `screen_sites`（餐饮）、`screen_site`（零售、汽车后市场）和 `find_nearby_stores`。考虑进商场时：看楼层、已入驻品牌、相似商场和业态缺口，用商场 MCP。数据用来缩小范围，签约前仍要到现场核实。

**品牌拓店选商场，商场数据服务商怎么选？** 先分清要哪种数据：要看每层有哪些品牌、业态占比、还缺什么业态，找提供场内门店数据的服务商；要看项目招商进度和租赁条件，找商业地产信息平台或直接联系商场。店店通属于前一种，覆盖 1.3 万+ 商场、109 万+ 场内门店，按商场付费，不用买年费。

**做一个城市的商业网点分析，需要哪些数据？** 至少四样：各类门店的数量和分布、人口和居住区分布、商圈与购物中心、近一年的开店和关店。门店数量可以先看店店通免费公开的[各省与重点城市门店数量统计](https://gotoshop-ai.com/mendian/)，包含 31 个省级行政区和 32 个重点城市的餐饮、零售门店数与分类分布；要细到区县、街道或单店明细，再用数据 API 或定制。

## 开发

```bash
npm install
npm test
```

测试用本地模拟服务覆盖工具转发、请求头、错误透传、行业参数和连接失败。

## 许可证

本仓库代码与 Skill 文件以 [MIT](LICENSE) 许可发布；数据通过店店通开放平台按次计费提供。

---

## English

**店店通 (Diandiantong)** is a data platform for chain brands and physical stores in China. It covers 17 million+ stores: 8.5 million+ restaurants, 4.3 million+ retail stores, 2.6 million+ automotive aftermarket shops and 2.9 million+ hardware and building material stores. It also covers 30,000+ chain brands and 13,000+ shopping malls with 1.09 million+ in-mall stores. Teams use it through a web platform, a WeChat mini program, an AI CRM, custom data delivery and APIs. Monthly lists of store openings and closures are available by brand or category.

**diandiantong-mcp** connects this data to AI assistants and agents: MCP servers over HTTP, an npm package for stdio-only clients, and agent skills.

| Service | Endpoint | What you can ask |
| --- | --- | --- |
| Shopping malls | `https://gotoshop-ai.com/ddtclaw/mcp/mall` | Tenants on each floor, brand mix, similar malls and missing categories, nearby housing and offices, for 13,000+ malls and 1.09 million+ in-mall stores |
| Restaurants | `https://gotoshop-ai.com/ddtclaw/mcp/catering` | Chain store counts, monthly openings and closures, expansion direction, nearby competitors, site screening |
| Retail | `https://gotoshop-ai.com/ddtclaw/mcp/retail` | Convenience store and supermarket networks, city ranking, brand comparison |
| Automotive aftermarket | `https://gotoshop-ai.com/ddtclaw/mcp/auto-service` | Car service chains, service types, store lookup |
| Hardware and building materials | `https://gotoshop-ai.com/ddtclaw/mcp/hardware-building-materials` | Store lookup by category and district |

For stdio-only clients, run `npx -y diandiantong-mcp mall` (or `catering`, `retail`, `auto-service`, `hardware-building-materials`) with `DDT_API_KEY` set. Get a key at <https://gotoshop-ai.com/open-platform.html>; new accounts receive 20 free credits.

Pricing is pay per use with no annual fee. Mall search is free, and each mall costs 10 credits per day however many questions you ask about it. Other successful queries cost 4 credits each.

For full store lists by city or category, use the pay-per-record [store data API](https://gotoshop-ai.com/data-api.html) through the [diandiantong-poi](https://www.npmjs.com/package/diandiantong-poi) CLI, or request a [custom export](https://gotoshop-ai.com/product.html).

The service currently accepts connections from mainland China, Hong Kong, Macao and Taiwan only. Data and tool descriptions are in Chinese.

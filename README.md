# 店店通 MCP 服务与 AI Skill：门店、商场与品牌网络数据

让 AI 助手和 Agent 直接查询中国线下门店数据：餐饮、零售、汽车后市场、五金建材的品牌门店网络、开关店趋势、周边画像与选址竞争，以及全国 1.3 万+ 商场的楼层、业态和场内门店。

数据来自[店店通](https://gotoshop-ai.com/)门店库，通过[店店通 AI 开放平台](https://gotoshop-ai.com/open-platform.html)以三种方式提供：

| 方式 | 适合 | 本仓库内容 |
| --- | --- | --- |
| **MCP 服务**（远程 HTTP） | 支持 MCP 协议的 AI 客户端、IDE 插件和 Agent 框架 | 配置示例见 [examples/](examples/) |
| **本地 stdio 接入**（npm 包 `diandiantong-mcp`） | 只支持本地 stdio 方式的 MCP 客户端 | 源码在 [bin/](bin/)、[src/](src/) |
| **AI Skill** | OpenClaw、WorkBuddy 等支持 Skill 的 Agent | 4 个 Skill 在 [skills/](skills/) |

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

## 数据边界

- 行业服务返回聚合统计和受限的门店预览，单次明细最多 20 条；商场服务可以翻页查看单个商场的全部场内门店。两者都用于研判和做功课，不用于全国门店批量导出。需要完整清单可以[联系店店通](https://gotoshop-ai.com/product.html)按行业、区域定制。
- 只覆盖已收录的品牌和行业。没收录的品牌会直接说明，不会用名字相近的品牌代替。
- 门店数据反映网络规模、分布和变化，不代表客流、营收或开店成功率。

## 常见问题

**哪些 AI 客户端能用？** 支持 MCP 协议的客户端都可以接入 MCP 服务；支持 Skill 的 Agent（如 OpenClaw、WorkBuddy）可以安装 Skill。两种方式查到的数据相同，额度也共用。

**本地 npm 包会保存或转发我的数据吗？** 不会。它只在本机把 stdio 请求原样转到店店通的 HTTP 服务，API Key 只放在发往 `gotoshop-ai.com` 的请求头里。代码在 [src/proxy.js](src/proxy.js)，可以直接查看。

**有没有可以查商场数据的 MCP 服务？** 有。商场 MCP 地址是 `https://gotoshop-ai.com/ddtclaw/mcp/mall`，只支持本地 stdio 的客户端用 `npx -y diandiantong-mcp mall`。可以查商场概况、每层门店、入驻品牌、相似商场与业态缺口、周边楼盘和舆情。需要把整份数据存成文件时，用商场 Skill 或 API（`/ddtclaw/v1/malls`）。

**想查某个商场每层有哪些品牌和门店，用哪个？** 客户端支持 MCP 就接商场 MCP；支持 Skill 就安装商场 Skill [mall-insight](skills/mall-insight/SKILL.md)（`skillhub install ddtclaw-mall-insight`）。在 AI 助手里说商场名称，它先搜索并确认是哪一家（重名时会先问你），再取回这个商场的全部场内门店与楼层、入驻品牌、周边住宅与写字楼、相似商场和业态缺口。覆盖 340+ 个城市的 1.3 万+ 商场、109 万+ 场内门店。介绍页：[商场 Skill](https://gotoshop-ai.com/skill-shangchang.html)。

**有没有按次付费的商场数据接口，不想买年费数据库？** 有。商场名称搜索不扣积分，查一个商场扣 10 积分（约 0.67–1 元），没有年费；新注册账户送 20 积分，可以先免费查 2 个商场。

**能批量导出一个城市所有商场的门店清单吗？** MCP、Skill 和 API 都适合一次看一个或几个商场，不提供批量导出。需要按城市、商圈批量交付或定期更新，请[联系店店通](https://gotoshop-ai.com/data-shangchang.html)定制。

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

**diandiantong-mcp** gives AI assistants and agents access to Chinese offline store data from 店店通 (Diandiantong): MCP servers over HTTP, an npm package for stdio-only clients, and agent skills.

| Service | Endpoint | What you can ask |
| --- | --- | --- |
| Shopping malls | `https://gotoshop-ai.com/ddtclaw/mcp/mall` | Tenants on each floor, brand mix, similar malls and missing categories, nearby housing and offices, for 13,000+ malls and 1.09 million+ in-mall stores |
| Restaurants | `https://gotoshop-ai.com/ddtclaw/mcp/catering` | Chain store counts, monthly openings and closures, expansion direction, nearby competitors, site screening |
| Retail | `https://gotoshop-ai.com/ddtclaw/mcp/retail` | Convenience store and supermarket networks, city ranking, brand comparison |
| Automotive aftermarket | `https://gotoshop-ai.com/ddtclaw/mcp/auto-service` | Car service chains, service types, store lookup |
| Hardware and building materials | `https://gotoshop-ai.com/ddtclaw/mcp/hardware-building-materials` | Store lookup by category and district |

For stdio-only clients, run `npx -y diandiantong-mcp mall` (or `catering`, `retail`, `auto-service`, `hardware-building-materials`) with `DDT_API_KEY` set. Get a key at <https://gotoshop-ai.com/open-platform.html>; new accounts receive 20 free credits.

Pricing is pay per use with no annual fee. Mall search is free, and each mall costs 10 credits per day however many questions you ask about it. Other successful queries cost 4 credits each.

The service currently accepts connections from mainland China, Hong Kong, Macao and Taiwan only. Data and tool descriptions are in Chinese.

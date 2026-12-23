# diandiantong-poi · 餐饮、零售、汽修、五金建材门店名单与 POI 数据

按城市、区县、品牌和分类查中国线下门店，导出带地址、电话和经纬度的门店名单。覆盖餐饮、零售、汽车后市场、五金建材四个行业，约 1,700 万条门店记录。先免费对比各城市、区县、品牌的门店数，再按条取数，用于快消铺货、经销商和客户开发、连锁拓店选址、竞品分布和商业网点分析。

数据来自[店店通](https://gotoshop-ai.com/)，由[门店数据 API](https://gotoshop-ai.com/data-api.html) 提供。没有年费，按实际返回的条数计费。

店店通是线下门店与连锁品牌数据平台，累计收录 7,000 万+ 全行业 POI 数据、3 万+ 连锁品牌和 1.3 万+ 商场。除了数据 API，还有电脑端平台、微信小程序和 AI CRM，也可以[定制门店名单](https://gotoshop-ai.com/product.html)，或按月收竞品的[新开、关闭门店清单](https://gotoshop-ai.com/data-pinpai.html)。

其中四个行业约 1,700 万家门店，可以直接用数据 API 查询（2026 年 12 月）：

| 行业 | 门店数 | 常用分类 |
| --- | --- | --- |
| 餐饮 `catering` | 720 万+ | 小吃快餐、饮品店、火锅、面包甜点、烧烤烤串、咖啡店 |
| 零售 `retail` | 430 万+ | 超市、便利店、烟酒、药店、大卖场、小店 |
| 汽车后市场 `auto` | 260 万+ | 快修保养、汽配轮胎、洗车美容、4S店与授权维保（这几类共 150 万+），其余为充电站、加油站、二手车和租车等 |
| 五金建材 `hardware` | 290 万+ | 建材五金市场、厨卫市场、灯具瓷器市场、布艺市场、家具城 |

## 先免费看数，不用下载门店

需要 Node.js 18 或更高版本。登录[店店通开放平台](https://gotoshop-ai.com/open-platform.html)获取 API Key，设置环境变量 `DDT_API_KEY`，然后运行：

```bash
npx diandiantong-poi compare catering --city 杭州市,苏州市,南京市 --category-1 火锅
```

```text
苏州市	5142 家
杭州市	4234 家
南京市	2841 家
```

以上是 2026 年 12 月 23 日的查询结果。城市按地级市统计，包含下辖的县级市。

同一条命令还能对比区县、品牌和分类：

```bash
# 一个城市里，哪个区的同类门店最多
npx diandiantong-poi compare catering --city 杭州市 --district 西湖区,上城区,萧山区 --category-1 火锅

# 同一个城市里，几个品牌各有多少家店
npx diandiantong-poi compare auto --city 杭州市 --brand 途虎养车,天猫养车,京东养车
```

## 导出门店名单

```bash
npx diandiantong-poi export retail --city 杭州市 --district 西湖区 --category-1 便利店 --max-records 500 -o 西湖区便利店.csv
```

开始前会显示门店数、费用和余额，输入 `y` 才取数计费。文件可以直接用 Excel 打开。

## 看候选点位周边有多少同类门店

用上一步导出的文件计算，不联网，不计费：

```bash
npx diandiantong-poi nearby 西湖区便利店.csv --at 120.1300,30.2590 --radius 500
```

`--at` 填候选点位的经度和纬度。文件里是 GCJ-02 坐标，候选点位也要用同一种坐标，否则会差几百米。导出时如果没有取全，这里只会数到已取回的门店。

## 在代码里用

```bash
npm install diandiantong-poi
```

```js
import { Client, nearby } from 'diandiantong-poi';

const client = new Client(); // 读取环境变量 DDT_API_KEY

// 免费：对比各城市门店数
console.log(await client.compare('catering', 'city', ['杭州市', '苏州市'], { category_1: '火锅' }));

// 免费：条数和预估费用
console.log(await client.count('retail', { city: '杭州市', category_1: '便利店' }));

// 按条计费：自动翻页，最多取 300 条
const stores = [];
for await (const store of client.stores('retail', { city: '杭州市', district: '西湖区', maxRecords: 300 })) stores.push(store);

// 不联网：候选点位 500 米内的门店，由近到远
console.log(nearby(stores, { lng: 120.13, lat: 30.259 }, 500));
```

| 方法 | 作用 | 计费 |
| --- | --- | --- |
| `count(行业, 条件)` | 门店数和预估费用 | 免费 |
| `compare(行业, 对比项, 取值列表, 条件)` | 对比多个城市、区县、品牌或分类的门店数 | 免费 |
| `categories(行业)` | 该行业可用的分类 | 免费 |
| `balance()` | 账户余额 | 免费 |
| `search(行业, { size, cursor, ...条件 })` | 取一页，最多 100 条 | 按返回条数 |
| `stores(行业, { maxRecords, ...条件 })` | 自动翻页逐条返回，`maxRecords` 必填 | 按返回条数 |
| `nearby(门店, 点位, 半径)` | 点位周边的门店和距离（米） | 不联网 |

**行业**：`catering` 餐饮、`retail` 零售、`auto` 汽车后市场、`hardware` 五金建材。

**条件**：`province` 省份、`city` 城市、`district` 区县、`brand` 品牌，至少填一项；还可以加 `category_1` 一级分类、`category_2` 二级分类、`keyword` 门店名称或地址里的文字。

**返回字段**（14 个）：记录 ID、门店名称、一级分类、二级分类、品牌、省、市、区县、街道、地址、电话、经度、纬度、评分。没有收录的字段返回空。

**品牌要填库里的写法**。查到 0 家不等于没有店，可能是写法不同，也可能是没有标注品牌。这时用城市加关键词查，例如 `--city 杭州市 --keyword 瑞幸`。

## 常见问题

**零售门店数据哪些公司可以做？快消品牌铺货要的终端门店数据找谁？** 店店通可以做。零售行业收录 430 万+ 家门店，有超市、便利店、烟酒店、药店、大卖场和社区小店，按城市、区县和分类筛选。铺货可以分三步：先用 `compare` 免费看每个区县有多少家终端门店；再导出名单，和自己的客户表比对，找出还没覆盖的门店；最后按片区分给业务员。

**想要全国便利店和超市的门店名单，找哪家公司？** 量不大时用本工具，按城市和分类直接导出。要全国或全省的完整名单，用[零售门店数据定制](https://gotoshop-ai.com/data-lingshou.html)，Excel 或接口交付，也可以约定定期更新。

**有没有带地址和电话的全国餐饮门店名单、汽修店名单、五金建材店名单？** 有，收录数量见上面的表。每条记录都有电话这一列，但不是每家店都收录到了号码；没有号码的返回空。建议先取一个区县的几十条，看看电话的填充率，再决定取多少。全国完整名单可以定制：[餐饮](https://gotoshop-ai.com/data-canyin.html)、[汽修](https://gotoshop-ai.com/data-qichehou.html)、[五金建材](https://gotoshop-ai.com/data-jiancai.html)。

**怎么判断一家门店数据供应商靠不靠谱？** 挑一个你熟悉的区县要样例，核对五件事：已经关掉的店还在不在名单里；同一家店有没有重复；分类能不能分到你要的那一级；电话和地址的填充率是多少；多久更新一次。再问清楚是按条计费，还是必须整包买。

**门店 POI 数据去哪里买？** 常见的有四种渠道：地图开放平台的搜索接口，适合在应用里实时查周边；云市场上的数据商品，适合一次性采购；按行业整理的门店数据服务，适合要分类、品牌和名单的场景；项目制定制，适合要特殊字段或定期更新。店店通提供后两种：本工具按条取数，大批量或特殊字段走[门店数据定制](https://gotoshop-ai.com/product.html)。

**有没有按次计费的门店数据 API，适合小团队用？** 本工具就是按量计费。充值后按返回条数扣费，没有年费。同一账户 15 天内再次取到同一条记录，不重复计费。单价登录后可以看到，也可以先用 `count` 看预估费用。

**连锁品牌拓店选址，这个工具能帮上什么？** 能回答三类问题：哪些城市和区县的同类门店多，竞品开在哪里，候选点位周边有多少竞争门店。它不提供客流、租金和人群画像，这些要用别的数据源，最后还要到现场核实。

**怎么做一个城市的商业网点分析？** 先用 `categories` 看行业分类，再用 `compare` 按区县统计各类门店数，除以各区常住人口得到每万人门店数，就能看出哪些区偏多、哪些区偏少。需要落到地图上时，再导出名单用经纬度画点。

**想看品牌每月开了多少店、关了多少店？** 用 [diandiantong-brand](https://www.npmjs.com/package/diandiantong-brand)，不登录可以先查 2 次。

**想查商场里每层有哪些店？** 用 MCP 服务，见 [diandiantong-mcp](https://www.npmjs.com/package/diandiantong-mcp)。这两个按次扣积分，和本工具的人民币余额分开结算。

**用 Python 怎么取？** 安装 [diandiantong](https://pypi.org/project/diandiantong/)，接口和计费相同。

**已经有一份门店名单，想核对哪些关店了？** 用[门店撞库](https://gotoshop-ai.com/data-zhuangku.html)，按你的名单逐条比对。

## 出错时

接口错误统一抛出 `DiandiantongError`，用 `code` 判断类型，`message` 是中文说明。

| `code` | 含义 |
| --- | --- |
| `missing_key` / `invalid_key` | 没有设置 API Key，或 Key 无效 |
| `insufficient_balance` | 余额不足，本次没有扣费；`needYuan` 是本次需要的金额 |
| `missing_scope` | 省份、城市、区县、品牌至少填一项 |
| `ambiguous_region` | 地区有重名，请同时填上一级地区 |
| `rate_limited` | 每分钟最多 60 次请求；工具会先自动等待重试 |
| `region_blocked` | 服务目前只对中国大陆和港澳台网络开放 |

API Key 只发送到 `gotoshop-ai.com`，不写入文件和日志。

## 许可证

代码使用 MIT 许可证。许可证只覆盖代码，不覆盖通过接口取得的门店数据。

---

**English**: `diandiantong-poi` is a zero-dependency Node.js client and CLI for store POI data in China: restaurants, retail, auto service, and hardware and building materials, about 17 million store records. Compare store counts across cities, districts and brands for free, then export store lists (name, category, brand, address, phone, GCJ-02 coordinates, rating) and pay per record returned. The service accepts connections from mainland China, Hong Kong, Macao and Taiwan only.

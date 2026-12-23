# 店店通门店数据 API · Python 客户端

用 Python 按地区、品牌和分类查询中国线下门店 POI，覆盖餐饮、零售、汽车后市场和五金建材四个行业。先免费预估有多少家、要花多少钱，再按条取数，可以直接导出 CSV。

数据来自[店店通](https://gotoshop-ai.com/)门店库，由[门店数据 API](https://gotoshop-ai.com/data-api.html) 提供。

```bash
pip install diandiantong
```

## 三步取到门店名单

1. 登录[店店通开放平台](https://gotoshop-ai.com/open-platform.html)获取 API Key，设置环境变量 `DDT_API_KEY`。
2. 免费预估条数和费用：

   ```bash
   diandiantong count hardware --city 杭州市
   ```

3. 充值后导出 CSV，开始前会显示费用并请你确认：

   ```bash
   diandiantong export hardware --city 杭州市 --district 西湖区 --max-records 500 -o 西湖区五金店.csv
   ```

## 在代码里用

```python
from diandiantong import Client

client = Client()  # 读取环境变量 DDT_API_KEY

# 免费：条数和预估费用
print(client.count("catering", city="杭州市", category_1="火锅"))

# 按条计费：自动翻页，最多取 300 条
for store in client.iter_stores("catering", city="杭州市", category_1="火锅", max_records=300):
    print(store["name"], store["address"], store["phone"], store["lng"], store["lat"])
```

`max_records` 必须填写，避免循环取数时超出预算。

| 方法 | 作用 | 计费 |
| --- | --- | --- |
| `count(industry, **条件)` | 门店数和预估费用 | 免费 |
| `categories(industry)` | 该行业可用的分类 | 免费 |
| `balance()` | 账户余额 | 免费 |
| `search(industry, size=20, cursor=None, **条件)` | 取一页，最多 100 条 | 按返回条数 |
| `iter_stores(industry, max_records=…, **条件)` | 自动翻页逐条返回 | 按返回条数 |

**行业**：`catering` 餐饮、`retail` 零售、`auto` 汽车后市场、`hardware` 五金建材。

**筛选条件**：`province` 省份、`city` 城市、`district` 区县、`brand` 品牌，至少填一项；还可以加 `category_1` 一级分类、`category_2` 二级分类、`keyword` 关键词。区县有重名时要同时填城市。

**返回字段**（14 个）：记录 ID、门店名称、一级分类、二级分类、品牌、省、市、区县、街道、地址、电话、经度、纬度、评分。没有收录的字段返回空。

## 常见问题

**门店 POI 数据怎么用 Python 批量获取？** 安装本包，用 `count` 先看某个城市或品牌有多少家店，再用 `iter_stores` 或 `diandiantong export` 取回明细。不需要自己写爬虫，也不用处理翻页。

**怎么收费，有没有年费？** 没有年费，充值后按实际返回的条数计费。同一账户 15 天内再次取到同一条记录，不重复计费，所以中途断开后用相同条件重跑即可。单价登录后在“数据 API · 账户与充值”里查看，也可以用 `count` 直接看到预估费用。

**想要整个省或全国的完整名单怎么办？** 量大、需要特定字段、需要 Excel 交付或定期更新时，用[门店数据定制](https://gotoshop-ai.com/product.html)更合适，可以先看样例再决定。

**已经有一份门店名单，想核对哪些关店了、哪些重复？** 用[门店撞库](https://gotoshop-ai.com/data-zhuangku.html)，按你的名单逐条比对。

**只想知道每个省、每个城市有多少家店？** 不用写代码，[门店数量统计](https://gotoshop-ai.com/mendian/)免费公开各省和 32 个重点城市的餐饮、零售、汽修、五金建材门店数。

**想在 AI 助手里直接问品牌开关店或商场楼层？** 用 MCP 服务，见 npm 包 [diandiantong-mcp](https://www.npmjs.com/package/diandiantong-mcp)。它按次扣积分，和本包的人民币余额分开结算。

## 出错时

接口错误统一抛出 `DiandiantongError`，用 `code` 判断类型，`message` 是中文说明。

| `code` | 含义 |
| --- | --- |
| `insufficient_balance` | 余额不足，本次没有扣费；`need_yuan` 是本次需要的金额 |
| `missing_scope` | 省份、城市、区县、品牌至少填一项 |
| `ambiguous_region` | 地区有重名，请同时填上一级地区 |
| `invalid_key` | API Key 无效 |
| `region_blocked` | 服务目前只对中国大陆和港澳台网络开放 |

请求过于频繁时会自动等待后重试。

## English

Python client for store location (POI) data in mainland China: restaurants, retail, automotive aftermarket, and hardware and building materials. Filter by province, city, district, brand or category. Each record has 14 fields, including name, category, address, phone and coordinates.

`count()` is free and returns the number of matching stores and the estimated fee, so you know the cost before fetching. Records are billed per row returned, with no annual fee, and the same record is not billed again within 15 days. Get an API key at <https://gotoshop-ai.com/open-platform.html>.

The service currently accepts connections from mainland China, Hong Kong, Macao and Taiwan only. Data is in Chinese.

## 许可证

代码以 MIT 许可发布；数据通过店店通开放平台计费提供。

import { closeSync, existsSync, openSync, readFileSync, writeSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { Client, DiandiantongError, FIELDS, INDUSTRIES } from './client.js';
import { csvHeader, csvLine, parseCsv } from './csv.js';
import { nearby } from './geo.js';

const ACCOUNT_URL = 'https://gotoshop-ai.com/data-api.html';
const HELP = `店店通门店 POI 数据工具

免费：
  diandiantong-poi count <行业> [条件]          门店数和预估费用
  diandiantong-poi compare <行业> [条件]        对比多个城市、区县、品牌或分类，用逗号隔开
  diandiantong-poi categories <行业>            行业分类
  diandiantong-poi balance                      账户余额
  diandiantong-poi nearby <CSV> --at 经度,纬度 [--radius 米]
                                                候选点位周边的门店，读取已导出的文件
按条计费：
  diandiantong-poi export <行业> [条件] --max-records 条数 -o 文件.csv [-y]

行业：${Object.entries(INDUSTRIES).map(([code, name]) => `${code} ${name}`).join('、')}
条件：--province --city --district --brand --category-1 --category-2 --keyword
      省份、城市、区县、品牌至少填一项

示例：
  diandiantong-poi compare catering --city 杭州市,苏州市,南京市 --category-1 火锅

API Key 从环境变量 DDT_API_KEY 读取，在 https://gotoshop-ai.com/open-platform.html 登录后获取。
`;
const text = { type: 'string' };
const OPTIONS = {
  province: text, city: text, district: text, brand: text, 'category-1': text, 'category-2': text, keyword: text,
  'max-records': text, output: { type: 'string', short: 'o' }, yes: { type: 'boolean', short: 'y' },
  at: text, radius: text, help: { type: 'boolean', short: 'h' },
};
const FILTER_FLAGS = ['province', 'city', 'district', 'brand', 'category-1', 'category-2', 'keyword'];

class UsageError extends Error {}

async function confirm(question) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await terminal.question(question)).trim().toLowerCase() === 'y';
  } finally {
    terminal.close();
  }
}

const list = (value) => value.split(/[,，]/).map((item) => item.trim()).filter(Boolean);
const positive = (value, name) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) throw new UsageError(`${name} 要填大于 0 的整数`);
  return number;
};

async function compare(client, industry, filters, out) {
  const several = Object.entries(filters).filter(([key, value]) => key !== 'keyword' && list(value).length > 1);
  if (several.length !== 1) throw new UsageError('compare 需要一个条件填多个值，用逗号隔开，例如 --city 杭州市,苏州市');
  const [[by, values]] = several;
  const rows = await client.compare(industry, by, list(values), filters);
  for (const { value, total } of rows) out(`${value}\t${total} 家`);
  if (by === 'brand' && rows.some((row) => !row.total)) out(BRAND_HINT);
}

const BRAND_HINT = '品牌名要和库里的写法完全一致。查到 0 家时，可以改用 --city 加 --keyword 按店名查。';

async function exportCsv(client, industry, filters, options, out, ask) {
  const limit = positive(options['max-records'], '--max-records');
  const file = options.output;
  if (!file) throw new UsageError('缺少 -o 文件.csv');
  if (existsSync(file)) throw new UsageError(`文件已存在，没有覆盖：${file}`);
  const { total, estimated_fee_yuan: fee } = await client.count(industry, filters);
  const planned = Math.min(limit, total);
  out(`符合条件 ${total} 家，全部取回约 ${fee} 元；本次最多取 ${planned} 条，余额 ${await client.balance()} 元。`);
  if (!planned) return;
  if (!options.yes && !await ask('开始取数并计费？输入 y 继续：')) {
    out('已取消，没有计费。');
    return;
  }
  let handle;
  let written = 0;
  try {
    for await (const store of client.stores(industry, { ...filters, maxRecords: planned })) {
      if (handle === undefined) {
        handle = openSync(file, 'wx');
        writeSync(handle, csvHeader(FIELDS));
      }
      writeSync(handle, csvLine(FIELDS.map((field) => store[field])));
      written += 1;
    }
  } finally {
    if (handle !== undefined) closeSync(handle);
    out(written ? `已写入 ${written} 条到 ${file}` : '没有取到门店。');
  }
}

function around(file, options, out) {
  const [lng, lat, ...rest] = list(options.at || '').map(Number);
  if (rest.length || !(Math.abs(lng) <= 180) || !(Math.abs(lat) <= 90)) {
    throw new UsageError('--at 要填 经度,纬度，例如 --at 120.1300,30.2590');
  }
  const radius = positive(options.radius || '1000', '--radius');
  const stores = parseCsv(readFileSync(file, 'utf8'));
  if (!stores.length || !('lng' in stores[0])) throw new UsageError('文件里没有 lng、lat 列，请使用 export 导出的 CSV');
  const found = nearby(stores, { lng, lat }, radius);
  out(`${radius} 米内有 ${found.length} 家（文件共 ${stores.length} 家）`);
  for (const store of found.slice(0, 20)) out(`${store.distance} 米\t${store.name}\t${store.address}`);
  if (found.length > 20) out(`只列出最近的 20 家，另有 ${found.length - 20} 家。`);
}

/** 返回退出码：0 成功，1 接口错误，2 用法错误。 */
export async function main(argv, { out = console.log, err = console.error, ask = confirm, client } = {}) {
  try {
    let parsed;
    try {
      parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
    } catch (error) {
      throw new UsageError(error.message);
    }
    const { values, positionals: [command, target, ...rest] } = parsed;
    if (values.help || !command) {
      out(HELP);
      return 0;
    }
    if (rest.length) throw new UsageError(`多余的参数：${rest.join(' ')}`);
    if (command === 'nearby') {
      if (!target) throw new UsageError('缺少 CSV 文件');
      around(target, values, out);
      return 0;
    }
    if (!['balance', 'categories', 'count', 'compare', 'export'].includes(command)) throw new UsageError(`没有这个命令：${command}`);
    if (command !== 'balance' && !Object.hasOwn(INDUSTRIES, target ?? '')) {
      throw new UsageError(`行业要填：${Object.keys(INDUSTRIES).join('、')}`);
    }
    const api = client || new Client();
    const filters = Object.fromEntries(FILTER_FLAGS.filter((flag) => values[flag])
      .map((flag) => [flag.replace('-', '_'), values[flag]]));
    if (command === 'balance') out(`${await api.balance()} 元`);
    else if (command === 'categories') {
      for (const item of await api.categories(target)) {
        out(item.category_1 + (item.category_2.length ? `：${item.category_2.join('、')}` : ''));
      }
    } else if (command === 'compare') await compare(api, target, filters, out);
    else if (command === 'export') await exportCsv(api, target, filters, values, out, ask);
    else {
      const result = await api.count(target, filters);
      out(`${result.total} 家，全部取回约 ${result.estimated_fee_yuan} 元`);
      if (filters.brand && !result.total) out(BRAND_HINT);
    }
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      err(`${error.message}\n用 diandiantong-poi --help 查看用法`);
      return 2;
    }
    if (error instanceof DiandiantongError) {
      err(`${error.message}（${error.code}）`);
      if (error.code === 'insufficient_balance') err(`充值入口：${ACCOUNT_URL}`);
      return 1;
    }
    if (error.code === 'ENOENT' || error.code === 'EACCES' || error.code === 'EEXIST') {
      err(`文件无法读写：${error.path}`);
      return 2;
    }
    throw error;
  }
}

import { existsSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Client, DiandiantongError, OptionError, POINTS_PER_QUERY } from './client.js';
import { csv, table } from './output.js';

const ACCOUNT_URL = 'https://gotoshop-ai.com/open-platform.html';
const LIST_URL = 'https://gotoshop-ai.com/data-pinpai.html';
const HELP = `店店通连锁品牌门店监测：每月开店、关店、净增和在营门店数

  diandiantong-brand trend <品牌> [--months 12]        逐月开店、关店和在营
  diandiantong-brand compare <品牌1,品牌2,…> [--months 12]
                                                       对比 2–10 个品牌
  diandiantong-brand regions <品牌> [条件]             哪些省、市、区县开得多、关得多
  diandiantong-brand stores <品牌> [条件]              具体开了、关了哪些门店，最多 20 家
  diandiantong-brand brands [关键词]                   可以查询的品牌

  diandiantong-brand login                             连接店店通账号（手机号加验证码）
  diandiantong-brand balance                           剩余积分
  diandiantong-brand logout                            断开账号，删除本机保存的凭据

regions 条件：--level province|city|district  --sort openings|closures|net|end  --top 20
stores 条件： --event open|close|reopen|all  --province --city --district
两者都可以加：--start 2026-08 --end 2026-10，不填为最近一年
输出：        -o 文件.csv 存成表格，--json 输出 JSON

示例：
  diandiantong-brand compare 瑞幸咖啡,库迪咖啡
  diandiantong-brand stores 瑞幸咖啡 --city 杭州市 --start 2026-10 --end 2026-10

不登录可以先查 2 次。连接账号后每次查询 ${POINTS_PER_QUERY} 积分，新账号送 20 积分；没有取得数据不扣。
`;
const text = { type: 'string' };
const OPTIONS = {
  months: text, level: text, sort: text, top: text, event: text, province: text, city: text, district: text,
  start: text, end: text, output: { type: 'string', short: 'o' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
};
const DEFINITION = '开店按首次观察到的日期算，关店按满一个自然月没有更新后确认，和品牌公告的数字会有出入。';
const INITIAL = '这段时间包含品牌刚收录的头两个月，开店数里有原来就在营的门店。请把 --start 往后调两个月再看。';

class UsageError extends Error {}

const list = (value) => value.split(/[,，、]/).map((item) => item.trim()).filter(Boolean);
const signed = (value) => (value > 0 ? `+${value}` : String(value));
const percent = (value) => (value === null ? '—' : `${value > 0 ? '+' : ''}${(value * 100).toFixed(1)}%`);
function integer(value, name) {
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(value)) throw new UsageError(`${name} 要填整数`);
  return Number(value);
}
const chosen = (options) => Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));

const unusual = (brand, months) => (months.length
  ? [`${brand} ${months.join('、')} 单月变化特别大，可能是集中补录或清理，引用前请核实。`] : []);

/** 每个查询命令返回 { data, title, header, rows, notes }，由 show 统一输出。 */
const QUERIES = {
  async trend(client, brand, { months }) {
    const data = await client.trend(brand, chosen({ months: integer(months, '--months') }));
    const { summary } = data;
    return {
      data,
      title: `${data.brand} ${summary.start_month} 至 ${summary.end_month}：开店 ${summary.opened_stores}，关店 ${summary.closed_stores}，`
        + `净增 ${signed(summary.net_new_stores)}（${percent(summary.net_growth_rate)}），期末在营 ${summary.end_active_stores}`,
      header: ['月份', '开店', '关店', '净增', '在营'],
      rows: data.months.map((row) => [row.month, row.opened_stores, row.closed_stores, row.net_new_stores, row.active_stores]),
      notes: [...unusual(data.brand, data.unusual_months), DEFINITION],
    };
  },
  async compare(client, target, { months }) {
    const names = list(target);
    if (names.length < 2) throw new UsageError('compare 需要 2–10 个品牌，用逗号隔开，例如 compare 瑞幸咖啡,库迪咖啡');
    const data = await client.compare(names, chosen({ months: integer(months, '--months') }));
    return {
      data,
      title: `${data.start_month} 至 ${data.end_month}`,
      header: ['品牌', '期初在营', '开店', '关店', '净增', '净增率', '期末在营'],
      rows: data.brands.map(({ brand, summary }) => [brand, summary.beginning_active_stores, summary.opened_stores,
        summary.closed_stores, summary.net_new_stores, percent(summary.net_growth_rate), summary.end_active_stores]),
      notes: [...data.failed.map(({ brand, message }) => `${brand}：${message}`),
        ...data.brands.flatMap(({ brand, unusual_months }) => unusual(brand, unusual_months)), DEFINITION],
    };
  },
  async regions(client, brand, { start, end, level, sort, top }) {
    const data = await client.regions(brand, chosen({ start, end, level, sort, top: integer(top, '--top') }));
    return {
      data,
      title: `${data.brand} ${data.start_month} 至 ${data.end_month}，共 ${data.total_regions} 个地区，列出 ${data.regions.length} 个`,
      header: ['地区', '开店', '关店', '净增', '期末在营'],
      rows: data.regions.map((row) => [row.region, row.opened_stores, row.closed_stores, row.net_new_stores, row.end_active_stores]),
      notes: [...(data.includes_initial ? [INITIAL] : []), DEFINITION],
    };
  },
  async stores(client, brand, { event, start, end, province, city, district }) {
    const data = await client.stores(brand, chosen({ event, start, end, province, city, district }));
    const more = data.total > data.stores.length;
    const trial = client.trialLeft !== null;
    return {
      data,
      title: `${data.brand}：符合条件 ${data.total} 家，列出 ${data.stores.length} 家`,
      header: ['日期', '类型', '城市', '门店', '地址'],
      rows: data.stores.map((row) => [row.event_date, row.event, row.city, row.store_name, row.address]),
      notes: [...(more ? [`${trial ? '免登录一次看 5 家，连接账号后一次看 20 家。' : '想看更多，缩小时间或地区再查。'}要每月完整清单，可以定制：${LIST_URL}`] : []),
        ...(data.includes_initial ? [INITIAL] : []), DEFINITION],
    };
  },
  async brands(client, keyword) {
    const data = await client.brands(keyword);
    return {
      data,
      title: `找到 ${data.length} 个品牌`,
      header: ['品牌', '在营门店', '覆盖城市', '数据到'],
      rows: data.map((row) => [row.name, row.active_stores, row.city_count, row.complete_through]),
      notes: [],
    };
  },
};

function usage(client) {
  if (client.trialLeft === null) return `本次 ${client.queries} 次查询，共 ${client.queries * POINTS_PER_QUERY} 积分。`;
  const next = '连接账号后可以接着查：npx diandiantong-brand login';
  return client.trialLeft ? `免登录查询，还能再查 ${client.trialLeft} 次。${next}` : `免登录的次数用完了。${next}`;
}

function show(result, { json, output }, client, out) {
  if (json) out(JSON.stringify(result.data, null, 2));
  else {
    out(result.title);
    if (result.rows.length) out(`\n${table(result.header, result.rows)}\n`);
    for (const note of result.notes) out(note);
    out(usage(client));
  }
  // 最后才写文件：万一写不进去，已经查到的结果也显示过了。
  if (output) writeFileSync(output, csv(result.header, result.rows), { flag: 'wx' });
  if (output && !json) out(`已写入 ${output}`);
}

const ACCOUNT = {
  async login(client, out) {
    if (process.env.DDT_API_KEY) {
      out('已经设置了环境变量 DDT_API_KEY，会优先使用它，不需要再连接。');
      return;
    }
    const { points, gift } = await client.login(({ url, code }) => out(
      `用浏览器打开下面的链接，填手机号和验证码：\n\n${url}\n\n连接码 ${code}，10 分钟内有效。正在等待确认…`,
    ));
    out(`已连接${gift ? '，送你 20 积分' : ''}，现有 ${points} 积分。`);
  },
  async balance(client, out) {
    out(`剩余 ${await client.balance()} 积分`);
  },
  async logout(client, out) {
    client.logout();
    out('已断开，本机保存的凭据已删除。同一台电脑上的店店通 Skill 也要重新连接。');
  },
};

async function advice(error, client) {
  if (['trial_used', 'invalid_key', 'not_connected'].includes(error.code)) {
    return process.env.DDT_API_KEY ? `请检查环境变量 DDT_API_KEY：${ACCOUNT_URL}`
      : '连接店店通账号后接着查，新账号送 20 积分：npx diandiantong-brand login';
  }
  if (error.code === 'brand_not_found') return '查可用的品牌名：npx diandiantong-brand brands 关键词';
  if (error.code === 'invalid_param') return '月份用 --start、--end 指定，例如 --start 2026-08 --end 2026-10';
  if (error.code === 'insufficient_points') {
    const url = await client.rechargeLink().catch(() => ACCOUNT_URL);
    return `充值后接着查，50 元 500 积分起，微信支付：${url}`;
  }
  return '';
}

/** 返回退出码：0 成功，1 没有取得结果，2 用法错误。 */
export async function main(argv, { out = console.log, err = console.error, client = new Client() } = {}) {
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
    if (rest.length) throw new UsageError(`多余的参数：${rest.join(' ')}。品牌名带空格时加引号，多个品牌用逗号隔开`);
    if (Object.hasOwn(ACCOUNT, command)) {
      await ACCOUNT[command](client, out);
      return 0;
    }
    if (!Object.hasOwn(QUERIES, command)) throw new UsageError(`没有这个命令：${command}`);
    if (!target && command !== 'brands') throw new UsageError('缺少品牌名');
    // 先看文件能不能写，免得扣了积分却存不下来。
    if (values.output && existsSync(values.output)) throw new UsageError(`文件已存在，没有覆盖：${values.output}`);
    show(await QUERIES[command](client, target, values), values, client, out);
    return 0;
  } catch (error) {
    if (error instanceof UsageError || error instanceof OptionError) {
      err(`${error.message}\n用 npx diandiantong-brand --help 查看用法`);
      return 2;
    }
    if (error instanceof DiandiantongError) {
      const hint = await advice(error, client);
      err(`${error.message}（${error.code}）${hint && `\n${hint}`}`);
      return 1;
    }
    if (error.syscall) {
      err(`文件无法读写：${error.path}`);
      return 2;
    }
    throw error;
  }
}

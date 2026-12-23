import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'node:test';
import { main } from '../src/cli.js';
import { DiandiantongError } from '../src/index.js';
import { csv, table } from '../src/output.js';

let folder;
const environmentKey = process.env.DDT_API_KEY;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'brand-cli-')); delete process.env.DDT_API_KEY; });
afterEach(() => {
  rmSync(folder, { recursive: true });
  if (environmentKey !== undefined) process.env.DDT_API_KEY = environmentKey;
});

const summary = {
  start_month: '2026-09', end_month: '2026-10', beginning_active_stores: 100, opened_stores: 12, closed_stores: 20,
  net_new_stores: -8, end_active_stores: 92, net_growth_rate: -0.08,
};
const months = [
  { month: '2026-09', opened_stores: 10, closed_stores: 2, net_new_stores: 8, active_stores: 108 },
  { month: '2026-10', opened_stores: 2, closed_stores: 18, net_new_stores: -16, active_stores: 92 },
];
const stores = [{ event_date: '2026-10-28', event: '开店观察', city: '杭州市', store_name: '=甲店', address: '一路 1 号, 2 层' }];

function fake(overrides = {}) {
  const calls = [];
  const record = (name, value) => async (...args) => { calls.push([name, ...args]); return value; };
  return {
    calls,
    queries: 1,
    trialLeft: null,
    trend: record('trend', { brand: '甲', summary, months, unusual_months: ['2026-10'] }),
    compare: record('compare', {
      start_month: '2026-09', end_month: '2026-10', brands: [{ brand: '甲', summary, unusual_months: [] }],
      failed: [{ brand: '乙', code: 'brand_not_found', message: '没有查到“乙”' }],
    }),
    regions: record('regions', {
      brand: '甲', start_month: '2026-09', end_month: '2026-10', total_regions: 30, includes_initial: true,
      regions: [{ region: '杭州市', opened_stores: 3, closed_stores: 1, net_new_stores: 2, end_active_stores: 9 }],
    }),
    stores: record('stores', { brand: '甲', total: 23, stores, includes_initial: false }),
    brands: record('brands', [{ name: '甲', active_stores: 92, city_count: 3, complete_through: '2026-10' }]),
    balance: record('balance', 16),
    logout() { calls.push(['logout']); },
    login: async (onLink) => { onLink({ url: 'https://example.com/connect?c=1', code: 'ACEF' }); return { points: 20, gift: true }; },
    rechargeLink: async () => 'https://example.com/pay',
    ...overrides,
  };
}
async function run(argv, client = fake()) {
  const lines = [];
  const status = await main(argv, { out: (line) => lines.push(line), err: (line) => lines.push(line), client });
  return { status, text: lines.join('\n'), calls: client.calls };
}
const failing = (code) => fake({ trend: async () => { throw new DiandiantongError(code, '说明'); } });

test('trend 列出每个月，并提醒异常月份和口径', async () => {
  const { status, text, calls } = await run(['trend', '甲', '--months', '2']);
  assert.equal(status, 0);
  assert.deepEqual(calls, [['trend', '甲', { months: 2 }]]);
  assert.match(text, /开店 12，关店 20，净增 -8（-8\.0%），期末在营 92/);
  assert.match(text, /2026-09 +10 +2 +8 +108/);
  assert.match(text, /甲 2026-10 单月变化特别大/);
  assert.match(text, /会有出入/);
  assert.match(text, /本次 1 次查询，共 4 积分/);
});

test('compare 识别各种逗号，并说明没查到的品牌', async () => {
  const { text, calls } = await run(['compare', '甲，乙、丙']);
  assert.deepEqual(calls, [['compare', ['甲', '乙', '丙'], {}]]);
  assert.match(text, /乙：没有查到“乙”/);
});

test('regions 和 stores 只传用户填过的条件', async () => {
  const regions = await run(['regions', '甲', '--start', '2026-09', '--top', '5']);
  assert.deepEqual(regions.calls, [['regions', '甲', { start: '2026-09', top: 5 }]]);
  assert.match(regions.text, /头两个月/);
  const found = await run(['stores', '甲', '--event', 'close', '--city', '杭州市']);
  assert.deepEqual(found.calls, [['stores', '甲', { event: 'close', city: '杭州市' }]]);
  assert.match(found.text, /符合条件 23 家，列出 1 家/);
  assert.match(found.text, /缩小时间或地区/);
});

test('免登录时说明剩余次数和怎么继续', async () => {
  assert.match((await run(['trend', '甲'], fake({ trialLeft: 1 }))).text, /还能再查 1 次.*login/);
  assert.match((await run(['trend', '甲'], fake({ trialLeft: 0 }))).text, /次数用完了.*login/);
  assert.match((await run(['stores', '甲'], fake({ trialLeft: 1 }))).text, /免登录一次看 5 家/);
});

test('-o 写出 Excel 能直接打开的表格，不覆盖已有文件', async () => {
  const file = join(folder, '开店.csv');
  assert.equal((await run(['stores', '甲', '-o', file])).status, 0);
  assert.equal(readFileSync(file, 'utf8'), '\ufeff日期,类型,城市,门店,地址\r\n2026-10-28,开店观察,杭州市,\'=甲店,"一路 1 号, 2 层"\r\n');
  const again = await run(['stores', '甲', '-o', file]);
  assert.deepEqual([again.status, again.calls], [2, []]);
});

test('文件写不进去时，查到的结果仍然显示', async () => {
  const { status, text } = await run(['trend', '甲', '-o', join(folder, '没有这个目录', 'a.csv')]);
  assert.equal(status, 2);
  assert.match(text, /期末在营 92[\s\S]*文件无法读写/);
});

test('--json 只输出 JSON', async () => {
  const file = join(folder, 'a.csv');
  assert.deepEqual(JSON.parse((await run(['trend', '甲', '--json', '-o', file])).text).months, months);
  assert.ok(existsSync(file));
});

test('用法错误返回 2，不联网', async () => {
  for (const argv of [['trend'], ['compare', '甲'], ['open', '甲'], ['trend', '甲', '乙'], ['trend', '甲', '--months', 'x'], ['trend', '甲', '--mouths', '3'], ['toString']]) {
    const { status, calls } = await run(argv);
    assert.deepEqual([status, calls], [2, []], argv.join(' '));
  }
});

test('出错时告诉用户下一步', async () => {
  for (const [code, hint] of [['trial_used', /login/], ['invalid_key', /login/], ['brand_not_found', /brands/], ['invalid_param', /--start/], ['insufficient_points', /example\.com\/pay/]]) {
    const { status, text } = await run(['trend', '甲'], failing(code));
    assert.equal(status, 1);
    assert.match(text, hint, code);
  }
  const offline = failing('insufficient_points');
  offline.rechargeLink = async () => { throw new DiandiantongError('network_error', '断网'); };
  assert.match((await run(['trend', '甲'], offline)).text, /open-platform\.html/);
  process.env.DDT_API_KEY = 'k';
  assert.match((await run(['trend', '甲'], failing('invalid_key'))).text, /环境变量 DDT_API_KEY/);
});

test('程序自身的错误不当成用法错误', async () => {
  await assert.rejects(run(['trend', '甲'], fake({ trend: async () => { throw new TypeError('bug'); } })), /bug/);
});

test('login、balance、logout', async () => {
  assert.match((await run(['login'])).text, /connect\?c=1[\s\S]*ACEF[\s\S]*送你 20 积分，现有 20 积分/);
  assert.match((await run(['balance'])).text, /剩余 16 积分/);
  assert.deepEqual((await run(['logout'])).calls, [['logout']]);
  process.env.DDT_API_KEY = 'k';
  assert.match((await run(['login'])).text, /不需要再连接/);
});

test('表格按中文宽度对齐，数字右对齐', () => {
  assert.equal(table(['品牌', '开店'], [['甲', 5], ['Costa', 120]]), ['品牌   开店', '甲        5', 'Costa   120'].join('\n'));
  assert.equal(csv(['a'], [[-5], ['-5'], [null]]), "\ufeffa\r\n-5\r\n'-5\r\n\r\n");
});

test('命令行入口可以运行', () => {
  const entry = fileURLToPath(new URL('../bin/diandiantong-brand.js', import.meta.url));
  const help = spawnSync(process.execPath, [entry, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  for (const word of ['trend', 'compare', 'regions', 'stores', 'brands', 'login']) assert.ok(help.stdout.includes(word), word);
  assert.equal(spawnSync(process.execPath, [entry, 'nothing'], { encoding: 'utf8' }).status, 2);
});

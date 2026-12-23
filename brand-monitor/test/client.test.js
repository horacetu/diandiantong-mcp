import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { read, save } from '../src/account.js';
import { Client, DiandiantongError, OptionError } from '../src/index.js';

let server;
let baseUrl;
let requests;
let replies;
let home;
const environmentKey = process.env.DDT_API_KEY;

const months = (list) => list.map(([month, active, opened, closed, complete = true]) => ({
  month, active_stores: active, opened_stores: opened, closed_stores: closed, net_new_stores: opened - closed, period_complete: complete, balance_ok: true,
}));
const INITIAL = [['2026-05', 90, 90, 0], ['2026-06', 100, 12, 2]];
const trend = (brand, list = [['2026-07', 105, 10, 5], ['2026-08', 109, 6, 2]], extra = {}) => [200, { ok: true, brand, trend: months([...INITIAL, ...list]), manifest: { coverage_start: '2026-05-01' }, ...extra }];
const missing = (brand) => [200, { ok: false, status: 'not_materialized', brand, error: '该品牌尚未发布' }];
const failure = (status, error, extra = {}) => [status, { ok: false, error, ...extra }];
const code = (expected) => (error) => error instanceof DiandiantongError && error.code === expected;

// 固定成常见的默认权限，否则在更严格的环境里测不出凭据文件的权限写错。
process.umask(0o022);

before(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push({ method: req.method, url: new URL(req.url, 'http://local'), headers: req.headers, body: body && JSON.parse(body) });
    const [status, reply, headers = {}] = replies.shift() || [500, 'no reply'];
    res.writeHead(status, headers).end(typeof reply === 'string' ? reply : JSON.stringify(reply));
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => {
  requests = [];
  replies = [];
  home = mkdtempSync(join(tmpdir(), 'brand-'));
  delete process.env.DDT_API_KEY;
});
afterEach(() => {
  rmSync(home, { recursive: true });
  if (environmentKey !== undefined) process.env.DDT_API_KEY = environmentKey;
});

const client = (options = {}) => new Client({ apiKey: 'test-key', baseUrl, home, sleep: async () => {}, ...options });
const guest = (options = {}) => client({ apiKey: undefined, ...options });
const query = (index = 0) => Object.fromEntries(requests[index].url.searchParams);

test('trend 去掉收录头两个月，只取最近几个完整月', async () => {
  replies = [trend('甲', [['2026-07', 105, 10, 5], ['2026-08', 109, 6, 2], ['2026-09', 108, 0, 1, false]])];
  const api = client();
  const data = await api.trend('甲', { months: 1 });
  assert.deepEqual(data.months.map(({ month }) => month), ['2026-08']);
  assert.equal(data.summary.beginning_active_stores, 105);
  assert.equal(requests[0].url.pathname, '/v1/network/trend');
  assert.deepEqual(query(), { brand: '甲' });
  assert.equal(requests[0].headers.authorization, 'Bearer test-key');
  assert.equal(requests[0].headers['x-ddt-trial'], undefined);
  assert.deepEqual([api.queries, api.trialLeft], [1, null]);
});

test('刚收录的品牌不拿存量门店当新开', async () => {
  replies = [[200, { ok: true, brand: '甲', trend: months(INITIAL), manifest: { coverage_start: '2026-05-01' } }]];
  await assert.rejects(client().trend('甲'), code('no_data'));
});

test('compare 统一到共同月份', async () => {
  replies = [
    trend('甲', [['2026-07', 105, 10, 5], ['2026-08', 109, 6, 2], ['2026-09', 119, 10, 0]]),
    trend('乙', [['2026-07', 101, 1, 0], ['2026-08', 99, 0, 2]]),
  ];
  const data = await client().compare(['甲', '乙', '甲'], { months: 1 });
  assert.deepEqual([data.start_month, data.end_month], ['2026-08', '2026-08']);
  assert.deepEqual(data.brands.map(({ brand, summary }) => [brand, summary.opened_stores, summary.end_active_stores]), [['甲', 6, 109], ['乙', 0, 99]]);
  assert.equal(requests.length, 2);
});

test('compare 里查不到的品牌单独列出，次数用完后不再请求', async () => {
  replies = [trend('甲'), missing('乙'), failure(402, 'trial_used', { message: '免登录的次数用完了' })];
  const data = await client().compare(['甲', '乙', '丙', '丁']);
  assert.deepEqual(data.brands.map(({ brand }) => brand), ['甲']);
  assert.deepEqual(data.failed.map(({ brand, code: reason }) => [brand, reason]), [['乙', 'brand_not_found'], ['丙', 'trial_used'], ['丁', 'trial_used']]);
  assert.equal(requests.length, 3);
});

test('compare 一个品牌都没查到时报错', async () => {
  replies = [missing('甲'), missing('乙')];
  await assert.rejects(client().compare(['甲', '乙']), code('brand_not_found'));
  replies = [failure(429, 'insufficient points')];
  await assert.rejects(client().compare(['甲', '乙']), code('insufficient_points'));
  assert.equal(requests.length, 3);
});

test('regions 和 stores 发送的条件，以及收录初期提醒', async () => {
  replies = [
    [200, { ok: true, brand: '甲', start_month: '2026-08', end_month: '2026-10', total_regions: 9, regions: [], manifest: { coverage_start: '2026-07-01' } }],
    [200, { ok: true, brand: '甲', total: 0, events: [], manifest: { coverage_start: '2020-01-01' } }],
  ];
  const regions = await client().regions('甲', { start: '2026-08', end: '2026-10', sort: 'closures', top: 5 });
  assert.equal(regions.includes_initial, true);
  assert.deepEqual(query(), { brand: '甲', start: '2026-08', end: '2026-10', level: 'city', sort: 'closures', top: '5' });
  const stores = await client().stores('甲', { event: 'close', start: '2026-02', end: '2026-02', city: '杭州市' });
  assert.equal(stores.includes_initial, false);
  assert.deepEqual(query(1), { brand: '甲', event: 'close', start: '2026-02-01', end: '2026-02-28', city: '杭州市', size: '20' });
});

test('写错的参数在联网前就报错', async () => {
  const api = client();
  for (const wrong of [
    () => api.trend('甲', { months: 25 }), () => api.trend('甲', { months: 1.5 }), () => api.compare(['甲', '甲']),
    () => api.regions('甲', { start: '2026-13' }), () => api.regions('甲', { start: '2026-10', end: '2026-08' }),
    () => api.regions('甲', { level: 'street' }), () => api.stores('甲', { event: 'opened' }),
  ]) await assert.rejects(wrong, OptionError);
  assert.equal(requests.length, 0);
});

test('没有账号时按免登录查询，编号固定且只有本人可读', async () => {
  replies = [trend('甲', undefined, { trial: { left: 1 } }), trend('甲', undefined, { trial: { left: 0 } })];
  const api = guest();
  await api.trend('甲');
  assert.deepEqual([api.queries, api.trialLeft], [0, 1]);
  await guest().trend('甲');
  assert.match(requests[0].headers['x-ddt-trial'], /^[0-9a-f]{32}$/);
  assert.equal(requests[1].headers['x-ddt-trial'], requests[0].headers['x-ddt-trial']);
  assert.equal(requests[0].headers.authorization, undefined);
  if (process.platform !== 'win32') assert.equal(statSync(join(home, 'device.json')).mode & 0o777, 0o600);
});

test('凭据优先级：传入的 Key、环境变量、本机账号', async () => {
  save(home, 'account.json', { key: 'saved' });
  replies = [trend('甲'), trend('甲'), trend('甲')];
  await guest().trend('甲');
  process.env.DDT_API_KEY = 'from-env';
  await guest().trend('甲');
  await client().trend('甲');
  assert.deepEqual(requests.map(({ headers }) => headers.authorization), ['Bearer saved', 'Bearer from-env', 'Bearer test-key']);
});

test('错误转成稳定的错误码', async () => {
  for (const [reply, expected] of [
    [failure(401, 'invalid or missing API key'), 'invalid_key'],
    [failure(402, 'trial_busy', { message: '今天的名额用完了' }), 'trial_used'],
    [failure(429, 'insufficient points'), 'insufficient_points'],
    [failure(402, 'x', { required_points: 4 }), 'insufficient_points'],
    [failure(400, 'invalid param: 查询月份必须位于覆盖期'), 'invalid_param'],
    [failure(502, 'data quality check failed'), 'data_quality'],
    [failure(503, 'search backend unavailable'), 'unavailable'],
    [[502, '<html>'], 'unavailable'],
    [[200, '<html>'], 'bad_response'],
    [[302, '', { location: 'https://example.com/' }], 'region_blocked'],
  ]) {
    replies = [reply];
    await assert.rejects(client().trend('甲'), code(expected), expected);
  }
  await assert.rejects(client({ baseUrl: 'http://127.0.0.1:1' }).trend('甲'), code('network_error'));
});

test('限流时等一会儿再试，最后仍不行就报错', async () => {
  const waits = [];
  const sleep = async (seconds) => { waits.push(seconds); };
  replies = [failure(429, 'rate limited (60/min)'), trend('甲')];
  await client({ sleep }).trend('甲');
  assert.deepEqual(waits, [5]);
  replies = Array.from({ length: 4 }, () => failure(429, 'rate limited (60/min)'));
  await assert.rejects(client({ sleep }).trend('甲'), code('rate_limited'));
  assert.deepEqual(waits, [5, 5, 15, 45]);
});

test('login 只交出口令摘要，确认后保存凭据', async () => {
  replies = [
    [200, { ok: true, url: `${baseUrl}/connect?c=1`, code: 'ACEF', expires_in: 600 }],
    [200, { ok: true, state: 'pending' }],
    [200, { ok: true, state: 'connected', key: 'new-key', points: 20, gift: true }],
  ];
  const links = [];
  const api = guest();
  assert.deepEqual(await api.login((link) => links.push(link)), { points: 20, gift: true });
  assert.deepEqual(links, [{ url: `${baseUrl}/connect?c=1`, code: 'ACEF' }]);
  assert.equal(requests[0].body.challenge, createHash('sha256').update(requests[1].body.verifier).digest('hex'));
  assert.equal(requests[0].body.skill, 'diandiantong-brand');
  assert.deepEqual(read(home, 'account.json'), { key: 'new-key' });
  assert.equal(existsSync(join(home, 'pending.json')), false);
  replies = [trend('甲')];
  await api.trend('甲');
  assert.equal(requests.at(-1).headers.authorization, 'Bearer new-key');
  api.logout();
  assert.equal(existsSync(join(home, 'account.json')), false);
});

test('login 中断后继续用还有效的链接，快过期的换新', async () => {
  const pending = { verifier: 'v', url: `${baseUrl}/connect?c=old`, code: 'OLDX', expires_at: Date.now() / 1000 + 400 };
  save(home, 'pending.json', pending);
  replies = [[200, { ok: true, state: 'connected', key: 'k', points: 1 }]];
  const links = [];
  await guest().login((link) => links.push(link.code));
  save(home, 'pending.json', { ...pending, expires_at: Date.now() / 1000 + 60 });
  replies = [[200, { ok: true, url: `${baseUrl}/connect?c=new`, code: 'NEWX', expires_in: 600 }], [200, { ok: true, state: 'connected', key: 'k', points: 1 }]];
  await guest().login((link) => links.push(link.code));
  assert.deepEqual(links, ['OLDX', 'NEWX']);
});

test('login 不接受别的网站的链接，过期后要重新发起', async () => {
  replies = [[200, { ok: true, url: 'https://example.com/connect?c=1', code: 'X', expires_in: 600 }]];
  await assert.rejects(guest().login(() => assert.fail('不该给出链接')), code('bad_response'));
  replies = [[200, { ok: true, url: `${baseUrl}/connect?c=1`, code: 'X', expires_in: 600 }], failure(410, '连接已过期，请重新发起')];
  await assert.rejects(guest().login(() => {}), code('login_failed'));
  assert.equal(existsSync(join(home, 'pending.json')), false);
});

test('余额和充值链接要先连接账号', async () => {
  await assert.rejects(guest().balance(), code('not_connected'));
  replies = [[200, { ok: true, points: 16 }], [200, { ok: true, url: `${baseUrl}/connect/pay#t` }], [200, { ok: true, url: 'https://example.com/#t' }]];
  assert.equal(await client().balance(), 16);
  assert.equal(await client().rechargeLink(), `${baseUrl}/connect/pay#t`);
  assert.equal(requests[1].method, 'POST');
  await assert.rejects(client().rechargeLink(), code('bad_response'));
});

test('本机文件损坏时当作没有', () => {
  writeFileSync(join(home, 'account.json'), '{');
  assert.deepEqual(read(home, 'account.json'), {});
});

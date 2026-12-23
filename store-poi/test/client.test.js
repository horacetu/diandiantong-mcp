import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { Client, DiandiantongError } from '../src/index.js';

let server;
let baseUrl;
let requests;
let replies;

const store = (id) => ({ record_id: String(id), name: `门店${id}` });
const page = (items, next = null) => [200, { ok: true, data: { items, next_cursor: next } }];
const failure = (status, code, extra = {}) => [status, { ok: false, request_id: 'r_1', error: { code, message: '说明', ...extra } }];

before(async () => {
  server = createServer((req, res) => {
    requests.push({ url: new URL(req.url, 'http://local'), headers: req.headers });
    const [status, body, headers = {}] = replies.shift();
    res.writeHead(status, headers).end(typeof body === 'string' ? body : JSON.stringify(body));
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => { requests = []; replies = []; });

const client = (options = {}) => new Client({ apiKey: 'test-key', baseUrl, sleep: async () => {}, ...options });
const code = (expected) => (error) => error instanceof DiandiantongError && error.code === expected;

test('筛选条件和 Key 按约定发送，空条件不发送', async () => {
  replies = [[200, { ok: true, data: { total: 3, estimated_fee_yuan: '0.30' } }]];
  assert.deepEqual(await client().count('retail', { city: '杭州市', brand: '' }), { total: 3, estimated_fee_yuan: '0.30' });
  assert.equal(requests[0].url.pathname, '/data/v1/stores/count');
  assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { industry: 'retail', city: '杭州市' });
  assert.equal(requests[0].headers.authorization, 'Bearer test-key');
});

test('写错的条件名在发请求前就报错', async () => {
  await assert.rejects(client().count('retail', { cityy: '杭州市' }), /cityy/);
  assert.equal(requests.length, 0);
});

test('compare 逐个查询、去掉重复值并按门店数排序', async () => {
  replies = [10, 30].map((total) => [200, { ok: true, data: { total } }]);
  const rows = await client().compare('catering', 'city', ['甲市', '乙市', '甲市'], { category_1: '火锅' });
  assert.deepEqual(rows, [{ value: '乙市', total: 30 }, { value: '甲市', total: 10 }]);
  assert.ok(requests.every(({ url }) => url.pathname.endsWith('/stores/count') && url.searchParams.get('category_1') === '火锅'));
});

test('compare 不接受不能对比的条件', async () => {
  await assert.rejects(client().compare('catering', 'keyword', ['甲']), TypeError);
  assert.equal(requests.length, 0);
});

test('自动翻页，且不会多取', async () => {
  replies = [page(Array.from({ length: 100 }, (_, i) => store(i)), 'c1'), page(Array.from({ length: 50 }, (_, i) => store(100 + i)), 'c2')];
  const got = [];
  for await (const item of client().stores('catering', { city: '杭州市', maxRecords: 150 })) got.push(item.record_id);
  assert.equal(new Set(got).size, 150);
  assert.deepEqual(requests.map(({ url }) => [url.searchParams.get('size'), url.searchParams.get('cursor')]), [['100', null], ['50', 'c1']]);
});

test('最后一页取完就停', async () => {
  replies = [page([store(1)], 'c1'), page([])];
  const got = [];
  for await (const item of client().stores('catering', { city: '杭州市', maxRecords: 500 })) got.push(item);
  assert.equal(got.length, 1);
  assert.equal(requests.length, 2);
});

test('没有填 maxRecords 时不发请求', async () => {
  await assert.rejects(client().stores('catering', { city: '杭州市' }).next(), /maxRecords/);
  assert.equal(requests.length, 0);
});

test('余额不足时带回金额', async () => {
  replies = [failure(402, 'insufficient_balance', { need_yuan: '2.00', balance_yuan: '0.50' })];
  await assert.rejects(client().search('retail', { city: '杭州市' }), (error) => {
    assert.deepEqual([error.code, error.needYuan, error.balanceYuan, error.requestId, error.status], ['insufficient_balance', '2.00', '0.50', 'r_1', 402]);
    return true;
  });
  assert.equal(requests.length, 1);
});

test('限流时等待后继续，一直限流则报错', async () => {
  const waits = [];
  const sleep = async (seconds) => { waits.push(seconds); };
  replies = [failure(429, 'rate_limited'), [200, { ok: true, data: { total: 1 } }]];
  assert.equal((await client({ sleep }).count('retail', { city: '杭州市' })).total, 1);
  replies = Array.from({ length: 4 }, () => failure(429, 'rate_limited'));
  await assert.rejects(client({ sleep }).count('retail', { city: '杭州市' }), code('rate_limited'));
  assert.deepEqual(waits, [5, 5, 15, 45]);
});

test('不跟随跳转，Key 不会带到别的地址', async () => {
  replies = [[302, '', { Location: `${baseUrl}/elsewhere` }]];
  await assert.rejects(client().balance(), code('region_blocked'));
  assert.equal(requests.length, 1);
});

test('看不懂的返回和网关错误', async () => {
  replies = [[200, '<html>'], [200, '{}'], [502, 'bad gateway']];
  await assert.rejects(client().balance(), code('bad_response'));
  await assert.rejects(client().balance(), code('bad_response'));
  await assert.rejects(client().balance(), code('http_error'));
});

test('连接不上时报网络错误，错误里不含 Key', async () => {
  await assert.rejects(client({ baseUrl: 'http://127.0.0.1:1' }).balance(), (error) => code('network_error')(error) && !error.message.includes('test-key'));
});

test('没有 Key 时直接说明怎么获取', () => {
  const saved = process.env.DDT_API_KEY;
  delete process.env.DDT_API_KEY;
  try {
    assert.throws(() => new Client(), code('missing_key'));
  } finally {
    if (saved !== undefined) process.env.DDT_API_KEY = saved;
  }
});

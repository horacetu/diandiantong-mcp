import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'node:test';
import { main } from '../src/cli.js';
import { csvHeader, csvLine, parseCsv } from '../src/csv.js';
import { DiandiantongError, distance, nearby } from '../src/index.js';

let folder;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'poi-')); });
afterEach(() => rmSync(folder, { recursive: true }));

const STORES = [
  { record_id: '1', name: '甲, "老店"', address: '一路 1 号', lng: 120.13, lat: 30.26, phone: '0571-80000001' },
  { record_id: '2', name: '乙', address: '二路 2 号', lng: 120.14, lat: 30.26, brand: null },
];
function fake({ total = 2, failAfter = Infinity } = {}) {
  const calls = [];
  return {
    calls,
    balance: async () => '9.00',
    count: async (...args) => { calls.push(['count', ...args]); return { total, estimated_fee_yuan: '0.20' }; },
    compare: async (...args) => { calls.push(['compare', ...args]); return [{ value: '乙市', total: 3 }, { value: '甲市', total: 0 }]; },
    async* stores(...args) {
      calls.push(['stores', ...args]);
      for (const [index, store] of STORES.entries()) {
        if (index >= failAfter) throw new DiandiantongError('insufficient_balance', '余额不足');
        yield store;
      }
    },
  };
}
async function run(argv, { client = fake(), ask = async () => true } = {}) {
  const lines = [];
  const status = await main(argv, { out: (line) => lines.push(line), err: (line) => lines.push(line), ask, client });
  return { status, text: lines.join('\n'), client };
}

test('compare 识别出填了多个值的条件', async () => {
  const { status, text, client } = await run(['compare', 'catering', '--city', '甲市，乙市', '--category-1', '火锅']);
  assert.equal(status, 0);
  assert.deepEqual(client.calls[0].slice(1, 4), ['catering', 'city', ['甲市', '乙市']]);
  assert.match(text, /乙市\t3 家\n甲市\t0 家/);
  assert.doesNotMatch(text, /品牌名/);
});

test('品牌查到 0 家时给出改查办法', async () => {
  assert.match((await run(['compare', 'catering', '--city', '甲市', '--brand', '甲,乙'])).text, /--keyword/);
  assert.match((await run(['count', 'catering', '--brand', '甲'], { client: fake({ total: 0 }) })).text, /--keyword/);
});

test('compare 没有或有两个多值条件时不查询', async () => {
  for (const argv of [['--city', '甲市'], ['--city', '甲市,乙市', '--brand', '甲,乙']]) {
    const { status, client } = await run(['compare', 'catering', ...argv]);
    assert.equal(status, 2);
    assert.equal(client.calls.length, 0);
  }
});

test('导出的 CSV 能原样读回', async () => {
  const file = join(folder, 'a.csv');
  const { status, text, client } = await run(['export', 'catering', '--city', '甲市', '--max-records', '50', '-o', file]);
  assert.equal(status, 0);
  assert.match(text, /已写入 2 条/);
  assert.equal(client.calls.at(-1)[2].maxRecords, 2);
  const rows = parseCsv(readFileSync(file, 'utf8'));
  assert.deepEqual(rows.map((row) => [row.name, row.lng, row.brand]), [['甲, "老店"', '120.13', ''], ['乙', '120.14', '']]);
});

test('文件已存在、不同意计费、条数不对时都不取数', async () => {
  const file = join(folder, 'a.csv');
  const argv = ['export', 'catering', '--city', '甲市', '--max-records', '5', '-o', file];
  const declined = await run(argv, { ask: async () => false });
  assert.equal(declined.status, 0);
  assert.ok(!existsSync(file));
  const invalid = await run([...argv.slice(0, 5), '0', '-o', file]);
  assert.equal(invalid.status, 2);
  writeFileSync(file, '原内容');
  const existing = await run(argv);
  assert.equal(existing.status, 2);
  assert.equal(readFileSync(file, 'utf8'), '原内容');
  for (const { client } of [declined, invalid, existing]) assert.ok(!client.calls.some(([name]) => name === 'stores'));
});

test('中途失败保留已写入的部分，一条都没取到则不留文件', async () => {
  const argv = (file) => ['export', 'catering', '--city', '甲市', '--max-records', '5', '-y', '-o', file];
  const partial = await run(argv(join(folder, 'a.csv')), { client: fake({ failAfter: 1 }) });
  assert.equal(partial.status, 1);
  assert.match(partial.text, /已写入 1 条[\s\S]*充值入口/);
  assert.equal(parseCsv(readFileSync(join(folder, 'a.csv'), 'utf8')).length, 1);
  assert.equal((await run(argv(join(folder, 'b.csv')), { client: fake({ failAfter: 0 }) })).status, 1);
  assert.ok(!existsSync(join(folder, 'b.csv')));
});

test('nearby 读取导出的文件，不联网', async () => {
  const file = join(folder, 'a.csv');
  writeFileSync(file, csvHeader(['name', 'address', 'lng', 'lat']) + STORES.map((s) => csvLine([s.name, s.address, s.lng, s.lat])).join(''));
  const { status, text, client } = await run(['nearby', file, '--at', '120.13,30.26', '--radius', '500']);
  assert.equal(status, 0);
  assert.match(text, /500 米内有 1 家（文件共 2 家）\n0 米\t甲/);
  assert.equal(client.calls.length, 0);
  assert.equal((await run(['nearby', file, '--at', '120.13'])).status, 2);
  assert.equal((await run(['nearby', join(folder, '没有.csv'), '--at', '120.13,30.26'])).status, 2);
});

test('距离计算与没有坐标的门店', () => {
  assert.ok(Math.abs(distance({ lng: 120.13, lat: 30.26 }, { lng: 120.14, lat: 30.26 }) - 960.5) < 1);
  assert.deepEqual(nearby([{ name: '无坐标', lng: '', lat: '' }, ...STORES], { lng: 120.14, lat: 30.26 }, 2000).map((s) => s.name), ['乙', '甲, "老店"']);
});

test('命令行入口：帮助和用法错误的退出码', () => {
  const bin = fileURLToPath(new URL('../bin/diandiantong-poi.js', import.meta.url));
  const cli = (...argv) => spawnSync(process.execPath, [bin, ...argv], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(cli('--help').status, 0);
  for (const argv of [['不存在'], ['count', '服装'], ['count', 'retail', '--城市', '甲']]) assert.equal(cli(...argv).status, 2);
  assert.equal(cli('balance').status, 1);
});

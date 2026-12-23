import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isInitial, lastDay, shiftMonth, summarize, thisMonth, unusualMonths, usableMonths } from '../src/months.js';

export const row = (month, active, opened, closed, complete = true) => ({
  month, active_stores: active, opened_stores: opened, closed_stores: closed, net_new_stores: opened - closed, period_complete: complete,
});

test('月份加减跨年', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-10', -12), '2025-10');
  assert.equal(thisMonth(new Date(2026, 0, 31)), '2026-01');
});

test('月末按大小月和闰年取', () => {
  assert.deepEqual(['2026-02', '2028-02', '2026-04', '2026-12'].map(lastDay), ['2026-02-28', '2028-02-29', '2026-04-30', '2026-12-31']);
});

test('收录的头两个月和不完整的月份不参与统计', () => {
  const all = [row('2026-03', 3000, 3000, 0), row('2026-04', 9000, 6100, 100), row('2026-05', 8990, 10, 20), row('2026-06', 8980, 5, 15, false)];
  const rows = usableMonths(all, '2026-03-01');
  assert.deepEqual(rows.map(({ month }) => month), ['2026-05']);
  assert.deepEqual(usableMonths(all.slice(2), '2026-03-01'), rows, '返回里已经没有头两个月时，不能再多去掉两个月');
  assert.deepEqual(Object.keys(rows[0]).sort(), ['active_stores', 'closed_stores', 'month', 'net_new_stores', 'opened_stores']);
});

test('汇总满足 期末 = 期初 + 开店 - 关店', () => {
  const total = summarize([row('2026-05', 110, 20, 10), row('2026-06', 105, 5, 10)]);
  assert.deepEqual(total, {
    start_month: '2026-05', end_month: '2026-06', beginning_active_stores: 100, opened_stores: 25, closed_stores: 20,
    net_new_stores: 5, end_active_stores: 105, net_growth_rate: 0.05, closure_rate: 0.16,
  });
  assert.equal(summarize([row('2026-05', 3, 3, 0)]).net_growth_rate, null);
});

test('收录初期以收录起点后两个月为界，跨年也对', () => {
  assert.equal(isInitial('2026-04', '2026-03-01'), true);
  assert.equal(isInitial('2026-05', '2026-03-01'), false);
  assert.equal(isInitial('2026-01', '2025-12-01'), true);
});

test('单月变化超过月初 15% 才提醒，小品牌不提醒', () => {
  assert.deepEqual(unusualMonths([row('2026-01', 1150, 150, 0), row('2026-02', 1100, 200, 250), row('2026-03', 30, 10, 0)]), ['2026-02']);
});

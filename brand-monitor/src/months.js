/** 品牌刚收录的头两个月，开店数里大多是原来就在营的门店，不当作新开。 */
export const INITIAL_MONTHS = 2;
const UNUSUAL_RATE = 0.15;
const UNUSUAL_MIN_STORES = 30;

export function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export const thisMonth = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

export function lastDay(month) {
  const [year, number] = month.split('-').map(Number);
  return `${month}-${new Date(Date.UTC(year, number, 0)).getUTCDate()}`;
}

/** 这个月份是否早于可以统计开关店的起点，即品牌收录日期之后的第三个月。 */
export const isInitial = (month, coverageStart) => month < shiftMonth(coverageStart.slice(0, 7), INITIAL_MONTHS);

/** 可以用来统计开关店的完整月份。 */
export const usableMonths = (trend, coverageStart) => trend
  .filter((row) => row.period_complete && !isInitial(row.month, coverageStart))
  .map(({ month, active_stores, opened_stores, closed_stores, net_new_stores }) => (
    { month, active_stores, opened_stores, closed_stores, net_new_stores }));

const ratio = (value, base) => (base > 0 ? Number((value / base).toFixed(4)) : null);
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
const beginning = (row) => row.active_stores - row.net_new_stores;

export function summarize(rows) {
  const opened = sum(rows, 'opened_stores');
  const closed = sum(rows, 'closed_stores');
  const before = beginning(rows[0]);
  return {
    start_month: rows[0].month,
    end_month: rows.at(-1).month,
    beginning_active_stores: before,
    opened_stores: opened,
    closed_stores: closed,
    net_new_stores: opened - closed,
    end_active_stores: rows.at(-1).active_stores,
    net_growth_rate: ratio(opened - closed, before),
    closure_rate: ratio(closed, before + opened),
  };
}

/** 单月开店或关店超过月初在营数 15% 的月份。可能是真的大幅变化，也可能是集中补录或清理，引用前要核实。 */
export const unusualMonths = (rows) => rows.filter((row) => beginning(row) >= UNUSUAL_MIN_STORES
  && Math.max(row.opened_stores, row.closed_stores) > beginning(row) * UNUSUAL_RATE).map((row) => row.month);

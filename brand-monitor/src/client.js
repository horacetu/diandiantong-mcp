import { createHash, randomBytes } from 'node:crypto';
import { HOME, deviceId, forget, read, save } from './account.js';
import { isInitial, lastDay, shiftMonth, summarize, thisMonth, unusualMonths, usableMonths } from './months.js';

const DEFAULT_BASE_URL = 'https://gotoshop-ai.com/ddtclaw';
export const POINTS_PER_QUERY = 4;
const RATE_LIMIT_WAITS = [5, 15, 45];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const EVENTS = ['open', 'close', 'reopen', 'all'];
const LEVELS = ['province', 'city', 'district'];
const SORTS = ['openings', 'closures', 'net', 'end'];
// 换一个品牌也不会成功的错误，对比时遇到就停。
const FINAL = ['trial_used', 'insufficient_points', 'invalid_key', 'rate_limited', 'region_blocked', 'network_error'];

/** 查询失败。code 是稳定的错误码，message 是中文说明。 */
export class DiandiantongError extends Error {
  constructor(code, message, { status, requestId, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'DiandiantongError';
    Object.assign(this, { code, status, requestId });
  }
}

/** 参数写错，在联网之前抛出。 */
export class OptionError extends TypeError {}

export class Client {
  /** 已经计入积分的查询次数。 */
  queries = 0;

  /** 免登录查询时还剩的次数；用账号查询时为 null。 */
  trialLeft = null;

  #key;
  #base;
  #timeout;
  #sleep;
  #home;

  /** apiKey 不传时，依次用环境变量 DDT_API_KEY、本机已连接的账号；都没有就按免登录查询。 */
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, timeout = 60_000, sleep, home = HOME } = {}) {
    this.#key = (apiKey || process.env.DDT_API_KEY || '').trim();
    this.#base = baseUrl.replace(/\/+$/, '');
    this.#timeout = timeout;
    this.#sleep = sleep || ((seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); }));
    this.#home = home;
  }

  /** 可以查询的品牌，按名称关键词查找。 */
  async brands(keyword = '') {
    const found = [];
    for (let page = 1; ; page += 1) {
      const data = await this.#query('brands', { q: keyword, page, size: 100 });
      found.push(...data.brands);
      if (!data.has_more) return found;
    }
  }

  /** 一个品牌最近几个完整月的在营、开店、关店和净增。 */
  async trend(brand, { months = 12 } = {}) {
    checkMonths(months);
    const { name, rows } = await this.#months(brand);
    return result(name, rows.slice(-months));
  }

  /**
   * 对比 2–10 个品牌，统一到共同的月份。每个品牌算一次查询。
   * 个别品牌查不到时放进 failed，不影响其他品牌。
   */
  async compare(brands, { months = 12 } = {}) {
    checkMonths(months);
    const names = [...new Set(brands)];
    if (names.length < 2 || names.length > 10) throw new OptionError('对比需要 2–10 个不同的品牌');
    const got = [];
    const failed = [];
    let stopped;
    for (const brand of names) {
      try {
        if (stopped) throw stopped;
        got.push(await this.#months(brand));
      } catch (error) {
        if (!(error instanceof DiandiantongError)) throw error;
        if (FINAL.includes(error.code)) stopped = error;
        failed.push({ brand, code: error.code, message: error.message });
        if (!got.length && (stopped || failed.length === names.length)) throw error;
      }
    }
    const end = got.map(({ rows }) => rows.at(-1).month).sort()[0];
    const start = [shiftMonth(end, 1 - months), ...got.map(({ rows }) => rows[0].month)].sort().at(-1);
    if (start > end) throw new DiandiantongError('no_common_months', '这几个品牌没有共同的完整月份，请分开查');
    return {
      start_month: start,
      end_month: end,
      brands: got.map(({ name, rows }) => result(name, rows.filter(({ month }) => month >= start && month <= end))),
      failed,
    };
  }

  /** 各省、市或区县的开店、关店和净增排名。start、end 为 YYYY-MM，默认最近一年。 */
  async regions(brand, { start = yearAgo(), end, level = 'city', sort = 'openings', top = 20 } = {}) {
    checkRange(start, end);
    oneOf('level', level, LEVELS);
    oneOf('sort', sort, SORTS);
    const data = await this.#query('regions', { brand, start, end, level, sort, top });
    return {
      brand: data.brand,
      start_month: data.start_month,
      end_month: data.end_month,
      total_regions: data.total_regions,
      regions: data.regions,
      includes_initial: isInitial(data.start_month, data.manifest.coverage_start),
    };
  }

  /** 具体是哪些门店开了、关了，最多 20 家。total 是符合条件的总数。 */
  async stores(brand, { event = 'open', start = yearAgo(), end, province, city, district, size = 20 } = {}) {
    checkRange(start, end);
    oneOf('event', event, EVENTS);
    const data = await this.#query('events', {
      brand, event, start: `${start}-01`, end: end && lastDay(end), province, city, district, size,
    });
    return {
      brand: data.brand,
      total: data.total,
      stores: data.events,
      includes_initial: isInitial(start, data.manifest.coverage_start),
    };
  }

  /** 账号剩余积分，不扣积分。 */
  async balance() {
    return (await this.#account('GET', 'connect/balance')).points;
  }

  /** 微信支付的充值链接，30 分钟内有效，打开就能付，不用再登录。 */
  async rechargeLink() {
    return this.#trusted((await this.#account('POST', 'connect/recharge')).url, '/connect/pay#');
  }

  /**
   * 连接店店通账号。onLink 收到 { url, code }，把链接给用户打开；用户确认后凭据存在本机。
   * 中途断开后再次调用，会继续用同一个还有效的链接。返回 { points, gift }。
   */
  async login(onLink) {
    let pending = read(this.#home, 'pending.json');
    if (!pending.verifier || !(pending.expires_at - Date.now() / 1000 > 180)) {
      const verifier = randomBytes(32).toString('hex');
      const { status, body } = await this.#send('POST', 'connect/start', {
        json: { challenge: createHash('sha256').update(verifier).digest('hex'), skill: 'diandiantong-brand' },
      });
      if (status !== 200) throw new DiandiantongError('login_failed', body.error || '没能生成连接链接，请稍后再试', { status });
      pending = {
        verifier, url: this.#trusted(body.url, '/connect?'), code: body.code, expires_at: Date.now() / 1000 + body.expires_in,
      };
      save(this.#home, 'pending.json', pending);
    }
    onLink({ url: pending.url, code: pending.code });
    while (Date.now() / 1000 < pending.expires_at) {
      const { status, body } = await this.#send('POST', 'connect/token', { json: { verifier: pending.verifier } })
        .catch((error) => { if (error.code === 'network_error') return { status: 0, body: {} }; throw error; });
      if (status === 200 && body.state === 'connected') {
        save(this.#home, 'account.json', { key: body.key });
        forget(this.#home, 'pending.json');
        return { points: body.points, gift: Boolean(body.gift) };
      }
      if ([400, 403, 410].includes(status)) {
        forget(this.#home, 'pending.json');
        throw new DiandiantongError('login_failed', body.error || '连接没有完成，请重新发起', { status });
      }
      await this.#sleep(3);
    }
    forget(this.#home, 'pending.json');
    throw new DiandiantongError('login_failed', '链接过期了，请重新发起');
  }

  /** 断开账号，删除本机保存的凭据。同一台电脑上的店店通 Skill 也会断开。 */
  logout() {
    for (const name of ['account.json', 'pending.json', 'recharge.json']) forget(this.#home, name);
  }

  get #credential() {
    return this.#key || String(read(this.#home, 'account.json').key || '');
  }

  #trusted(url, path) {
    if (String(url || '').startsWith(`${this.#base}${path}`)) return url;
    throw new DiandiantongError('bad_response', '服务返回了无法识别的链接，请稍后重试');
  }

  async #months(brand) {
    const data = await this.#query('trend', { brand });
    const rows = usableMonths(data.trend, data.manifest.coverage_start);
    if (!rows.length) throw new DiandiantongError('no_data', `${data.brand} 收录时间还短，暂时不能统计开关店`);
    return { name: data.brand, rows };
  }

  async #account(method, path) {
    const key = this.#credential;
    if (!key) throw new DiandiantongError('not_connected', '还没有连接店店通账号');
    const { status, body } = await this.#send(method, path, { key });
    if (status !== 200) throw this.#failure(status, body);
    return body;
  }

  async #query(path, params) {
    const key = this.#credential;
    const identity = key ? { key } : { device: deviceId(this.#home) };
    for (const wait of [...RATE_LIMIT_WAITS, 0]) {
      const { status, body, requestId } = await this.#send('GET', `network/${path}`, { params, ...identity });
      if (status === 200 && body.ok) {
        this.trialLeft = body.trial ? body.trial.left : null;
        if (!body.trial) this.queries += 1;
        return body;
      }
      const error = this.#failure(status, body, requestId);
      if (error.code !== 'rate_limited' || !wait) throw error;
      await this.#sleep(wait);
    }
  }

  #failure(status, body, requestId) {
    const text = String(body.error || '');
    const fail = (code, message) => new DiandiantongError(code, message, { status, requestId });
    if (status === 200 && body.status === 'not_materialized') {
      return fail('brand_not_found', `没有查到“${body.brand}”，没有扣积分。名称要和库里完全一致`);
    }
    if (text === 'trial_used' || text === 'trial_busy') return fail('trial_used', body.message);
    if (status === 401) return fail('invalid_key', '账号连接已失效，或 API Key 无效');
    if (text.includes('insufficient') || body.required_points) return fail('insufficient_points', '积分不足，这次没有查询');
    if (status === 429) return fail('rate_limited', '查询太频繁，每分钟最多 60 次，请稍后再试');
    if (status === 400) return fail('invalid_param', text.replace(/^invalid param: /, '') || '参数不正确');
    if (text === 'data quality check failed') return fail('data_quality', '这个品牌的月度数据没有通过校验，本次不给结果，也没有扣积分');
    return fail('unavailable', `服务暂时不可用（HTTP ${status}），没有取得数据`);
  }

  async #send(method, path, { params = {}, json, key, device } = {}) {
    const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== '')).toString();
    let response;
    let text;
    try {
      response = await fetch(`${this.#base}/v1/${path}${search && `?${search}`}`, {
        method,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'diandiantong-brand',
          ...(key && { Authorization: `Bearer ${key}` }),
          ...(device && { 'X-DDT-Trial': device }),
          ...(json && { 'Content-Type': 'application/json' }),
        },
        body: json && JSON.stringify(json),
        // 服务区域外的请求会被转到说明页；跟随跳转还会把凭据带到别的地址。
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#timeout),
      });
      text = await response.text();
    } catch (error) {
      throw new DiandiantongError('network_error', `连接店店通失败：${error.cause?.message || error.message}`, { cause: error });
    }
    const { status } = response;
    if (status >= 300 && status < 400) {
      throw new DiandiantongError('region_blocked', '服务目前只对中国大陆和港澳台网络开放', { status });
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      if (response.ok) throw new DiandiantongError('bad_response', '服务返回了无法识别的内容，请稍后重试', { status });
    }
    return { status, body: body || {}, requestId: response.headers.get('x-request-id') || undefined };
  }
}

const yearAgo = () => shiftMonth(thisMonth(), -12);
const result = (brand, months) => ({ brand, summary: summarize(months), months, unusual_months: unusualMonths(months) });

function checkMonths(months) {
  if (!Number.isInteger(months) || months < 1 || months > 24) throw new OptionError('months 为 1–24 的整数');
}
function checkRange(start, end) {
  for (const month of [start, end]) if (month !== undefined && !MONTH.test(month)) throw new OptionError(`月份要写成 2026-10 这样：${month}`);
  if (end && start > end) throw new OptionError('开始月份不能晚于结束月份');
}
function oneOf(name, value, allowed) {
  if (!allowed.includes(value)) throw new OptionError(`${name} 可用：${allowed.join('、')}`);
}

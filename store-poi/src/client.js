const DEFAULT_BASE_URL = 'https://gotoshop-ai.com/ddtclaw';
export const INDUSTRIES = { catering: '餐饮', retail: '零售', auto: '汽车后市场', hardware: '五金建材' };
export const FIELDS = ['record_id', 'name', 'category_1', 'category_2', 'brand', 'province', 'city',
  'district', 'street', 'address', 'phone', 'lng', 'lat', 'rating'];
export const MAX_PAGE_SIZE = 100;
const FILTERS = ['province', 'city', 'district', 'category_1', 'category_2', 'brand', 'keyword'];
const COMPARABLE = ['province', 'city', 'district', 'brand', 'category_1', 'category_2'];
const RATE_LIMIT_WAITS = [5, 15, 45];

/** 接口返回的错误。code 是稳定的错误码，needYuan 只在余额不足时有值。 */
export class DiandiantongError extends Error {
  constructor(code, message, { status, requestId, needYuan, balanceYuan, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'DiandiantongError';
    Object.assign(this, { code, status, requestId, needYuan, balanceYuan });
  }
}

export class Client {
  #key;
  #base;
  #timeout;
  #sleep;

  /** apiKey 不传时读取环境变量 DDT_API_KEY。 */
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, timeout = 60_000, sleep } = {}) {
    this.#key = (apiKey || process.env.DDT_API_KEY || '').trim();
    if (!this.#key) {
      throw new DiandiantongError('missing_key', '缺少 API Key：传入 apiKey，或设置环境变量 DDT_API_KEY。'
        + '在 https://gotoshop-ai.com/open-platform.html 登录后获取。');
    }
    this.#base = baseUrl.replace(/\/+$/, '');
    this.#timeout = timeout;
    this.#sleep = sleep || ((seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); }));
  }

  /** 账户余额（元），免费。 */
  async balance() {
    return (await this.#get('balance', {})).data.balance_yuan;
  }

  /** 该行业可用的分类，免费。 */
  async categories(industry) {
    return (await this.#get('categories', { industry })).data.categories;
  }

  /** 符合条件的门店数和预估费用，免费。返回 { total, estimated_fee_yuan }。 */
  async count(industry, filters = {}) {
    return (await this.#get('stores/count', query(industry, filters))).data;
  }

  /**
   * 同一条件下，对比多个城市、区县、品牌或分类的门店数，免费。
   * by 是要对比的条件名，values 是取值列表。按门店数从多到少返回 [{ value, total }]。
   */
  async compare(industry, by, values, filters = {}) {
    if (!COMPARABLE.includes(by)) throw new TypeError(`by 可用：${COMPARABLE.join('、')}`);
    const rows = [];
    for (const value of new Set(values)) {
      const { total } = await this.count(industry, { ...filters, [by]: value });
      rows.push({ value, total });
    }
    return rows.sort((a, b) => b.total - a.total);
  }

  /** 取一页门店，按返回条数计费。返回完整响应，含 data 与 billing。 */
  search(industry, { size = 20, cursor, ...filters } = {}) {
    const params = { ...query(industry, filters), size: String(size) };
    if (cursor) params.cursor = cursor;
    return this.#get('stores', params);
  }

  /**
   * 逐条返回门店，自动翻页，最多 maxRecords 条。
   * maxRecords 必填，因为每条都计费。同一账户 15 天内再次取到同一条不重复计费，中断后用相同条件重跑即可。
   */
  async* stores(industry, { maxRecords, ...filters } = {}) {
    if (!Number.isInteger(maxRecords) || maxRecords < 1) throw new TypeError('maxRecords 必填，且至少为 1');
    let left = maxRecords;
    let cursor;
    while (left > 0) {
      const { data } = await this.search(industry, { ...filters, size: Math.min(left, MAX_PAGE_SIZE), cursor });
      yield* data.items;
      left -= data.items.length;
      cursor = data.next_cursor;
      if (!cursor || !data.items.length) return;
    }
  }

  async #get(path, params) {
    for (const wait of RATE_LIMIT_WAITS) {
      try {
        return await this.#request(path, params);
      } catch (error) {
        if (error.code !== 'rate_limited') throw error;
      }
      await this.#sleep(wait);
    }
    return this.#request(path, params);
  }

  async #request(path, params) {
    const search = new URLSearchParams(params).toString();
    let response;
    let body;
    try {
      response = await fetch(`${this.#base}/data/v1/${path}${search ? `?${search}` : ''}`, {
        headers: { Authorization: `Bearer ${this.#key}`, Accept: 'application/json', 'User-Agent': 'diandiantong-poi' },
        // 服务区域外的请求会被转到说明页；跟随跳转还会把 API Key 带到别的地址。
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#timeout),
      });
      body = await response.text();
    } catch (error) {
      throw new DiandiantongError('network_error', `连接店店通失败：${error.cause?.message || error.message}`, { cause: error });
    }
    const { status } = response;
    if (status >= 300 && status < 400) {
      throw new DiandiantongError('region_blocked', '服务目前只对中国大陆和港澳台网络开放', { status });
    }
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      payload = null;
    }
    if (response.ok && payload?.data) return payload;
    if (payload?.error?.code) {
      const { code, message, need_yuan: needYuan, balance_yuan: balanceYuan } = payload.error;
      throw new DiandiantongError(code, message, { status, requestId: payload.request_id, needYuan, balanceYuan });
    }
    if (response.ok) throw new DiandiantongError('bad_response', '服务返回了无法识别的内容，请稍后重试', { status });
    throw new DiandiantongError('http_error', `服务返回 HTTP ${status}`, { status });
  }
}

function query(industry, filters) {
  const unknown = Object.keys(filters).filter((key) => !FILTERS.includes(key)).sort();
  if (unknown.length) throw new TypeError(`不支持的筛选条件：${unknown.join('、')}；可用：${FILTERS.join('、')}`);
  return { industry, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) };
}

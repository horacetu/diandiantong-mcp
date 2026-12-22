from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, Iterator, List, Optional

DEFAULT_BASE_URL = "https://gotoshop-ai.com/ddtclaw"
INDUSTRIES = {"catering": "餐饮", "retail": "零售", "auto": "汽车后市场", "hardware": "五金建材"}
FIELDS = ("record_id", "name", "category_1", "category_2", "brand", "province", "city",
          "district", "street", "address", "phone", "lng", "lat", "rating")
MAX_PAGE_SIZE = 100
_FILTERS = ("province", "city", "district", "category_1", "category_2", "brand", "keyword")
_RATE_LIMIT_WAITS = (5, 15, 45)


class DiandiantongError(Exception):
    """接口返回的错误。``code`` 是稳定的错误码，``need_yuan`` 只在余额不足时有值。"""

    def __init__(self, code: str, message: str, *, status: Optional[int] = None,
                 request_id: Optional[str] = None, need_yuan: Optional[str] = None,
                 balance_yuan: Optional[str] = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.request_id = request_id
        self.need_yuan = need_yuan
        self.balance_yuan = balance_yuan


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    # 服务区域外的请求会被转到说明页；跟随跳转还会把 API Key 带到别的地址。
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


class Client:
    """``api_key`` 不传时读取环境变量 ``DDT_API_KEY``。"""

    def __init__(self, api_key: Optional[str] = None, *, base_url: str = DEFAULT_BASE_URL,
                 timeout: float = 60):
        self._key = (api_key or os.environ.get("DDT_API_KEY") or "").strip()
        if not self._key:
            raise DiandiantongError(
                "missing_key", "缺少 API Key：传入 api_key，或设置环境变量 DDT_API_KEY。"
                "在 https://gotoshop-ai.com/open-platform.html 登录后获取。")
        self._base = base_url.rstrip("/")
        self._timeout = timeout
        self._opener = urllib.request.build_opener(_NoRedirect)

    def balance(self) -> str:
        """账户余额（元），免费。"""
        return self._get("balance", {})["data"]["balance_yuan"]

    def categories(self, industry: str) -> List[Dict[str, Any]]:
        """该行业可用的分类，免费。"""
        return self._get("categories", {"industry": industry})["data"]["categories"]

    def count(self, industry: str, **filters: Optional[str]) -> Dict[str, Any]:
        """符合条件的门店数和预估费用，免费。返回 ``total`` 与 ``estimated_fee_yuan``。"""
        return self._get("stores/count", self._query(industry, filters))["data"]

    def search(self, industry: str, *, size: int = 20, cursor: Optional[str] = None,
               **filters: Optional[str]) -> Dict[str, Any]:
        """取一页门店，按返回条数计费。返回完整响应，含 ``data`` 与 ``billing``。"""
        query = self._query(industry, filters)
        query["size"] = str(size)
        if cursor:
            query["cursor"] = cursor
        return self._get("stores", query)

    def iter_stores(self, industry: str, *, max_records: int,
                    **filters: Optional[str]) -> Iterator[Dict[str, Any]]:
        """逐条返回门店，自动翻页，最多 ``max_records`` 条。

        ``max_records`` 必填，因为每条都计费。同一账户 15 天内再次取到同一条不重复计费，
        中断后用相同条件重跑即可。
        """
        if max_records < 1:
            raise ValueError("max_records 至少为 1")
        left, cursor = max_records, None
        while left > 0:
            data = self.search(industry, size=min(left, MAX_PAGE_SIZE), cursor=cursor, **filters)["data"]
            yield from data["items"]
            left -= len(data["items"])
            cursor = data.get("next_cursor")
            if not cursor or not data["items"]:
                return

    @staticmethod
    def _query(industry: str, filters: Dict[str, Optional[str]]) -> Dict[str, str]:
        unknown = sorted(set(filters) - set(_FILTERS))
        if unknown:
            raise TypeError("不支持的筛选条件：" + "、".join(unknown) + "；可用：" + "、".join(_FILTERS))
        return {"industry": industry, **{k: str(v) for k, v in filters.items() if v}}

    def _get(self, path: str, query: Dict[str, str]) -> Dict[str, Any]:
        for wait in (*_RATE_LIMIT_WAITS, None):
            try:
                return self._request(path, query)
            except DiandiantongError as exc:
                if exc.code != "rate_limited" or wait is None:
                    raise
            time.sleep(wait)
        raise AssertionError("unreachable")

    def _request(self, path: str, query: Dict[str, str]) -> Dict[str, Any]:
        url = f"{self._base}/data/v1/{path}"
        if query:
            url += "?" + urllib.parse.urlencode(query)
        request = urllib.request.Request(url, headers={
            "Authorization": f"Bearer {self._key}", "Accept": "application/json",
            "User-Agent": "diandiantong-python"})
        try:
            with self._opener.open(request, timeout=self._timeout) as response:
                return json.loads(response.read())
        except urllib.error.HTTPError as exc:
            with exc:
                raise _error(exc) from None
        except (urllib.error.URLError, TimeoutError) as exc:
            raise DiandiantongError("network_error", f"连接店店通失败：{getattr(exc, 'reason', exc)}") from exc
        except ValueError as exc:
            raise DiandiantongError("bad_response", "服务返回了无法识别的内容，请稍后重试") from exc


def _error(exc: urllib.error.HTTPError) -> DiandiantongError:
    if 300 <= exc.code < 400:
        return DiandiantongError("region_blocked", "服务目前只对中国大陆和港澳台网络开放", status=exc.code)
    try:
        payload = json.loads(exc.read())
        error = payload["error"]
        return DiandiantongError(error["code"], error["message"], status=exc.code,
                                 request_id=payload.get("request_id"), need_yuan=error.get("need_yuan"),
                                 balance_yuan=error.get("balance_yuan"))
    except (ValueError, KeyError, TypeError):
        return DiandiantongError("http_error", f"服务返回 HTTP {exc.code}", status=exc.code)

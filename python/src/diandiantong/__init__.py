"""店店通门店数据 API 的 Python 客户端。"""

from .client import FIELDS, INDUSTRIES, Client, DiandiantongError

__version__ = "0.1.2"
__all__ = ["Client", "DiandiantongError", "FIELDS", "INDUSTRIES", "__version__"]

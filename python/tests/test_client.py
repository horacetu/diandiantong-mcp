import csv
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock
from urllib.parse import parse_qs, urlsplit

from diandiantong import Client, DiandiantongError
from diandiantong import cli, client as client_module


class Service(BaseHTTPRequestHandler):
    total, seen, failures = 250, [], []

    def do_GET(self):
        url = urlsplit(self.path)
        query = {k: v[0] for k, v in parse_qs(url.query).items()}
        type(self).seen.append((url.path, query, self.headers.get("Authorization")))
        if self.failures:
            status, body = type(self).failures.pop(0)
            return self.reply(status, body)
        name = url.path.rsplit("/data/v1/", 1)[-1]
        if name == "balance":
            return self.reply(200, {"ok": True, "data": {"balance_yuan": "8.00"}})
        if name == "stores/count":
            return self.reply(200, {"ok": True, "data": {"total": self.total, "estimated_fee_yuan": "25.00"}})
        if name == "categories":
            return self.reply(200, {"ok": True, "data": {"categories": [{"category_1": "火锅", "category_2": ["川渝火锅"]}]}})
        start, size = int(query.get("cursor", 0)), int(query["size"])
        items = [{"record_id": f"r{i}", "name": f"门店{i}", "phone": None} for i in range(start, min(start + size, self.total))]
        after = start + len(items)
        self.reply(200, {"ok": True, "data": {"total": self.total, "items": items,
                                               "next_cursor": str(after) if len(items) == size else None}})

    def reply(self, status, body):
        self.send_response(status)
        if status == 302:
            self.send_header("Location", "/403.html")
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def log_message(self, *args):
        pass


def error(code, message="说明", **extra):
    return {"ok": False, "request_id": "r_1", "error": {"code": code, "message": message, **extra}}


class ClientTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Service)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}/ddtclaw"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        Service.total, Service.seen, Service.failures = 250, [], []
        self.client = Client("k1", base_url=self.base)

    def stores_requests(self):
        return [q for path, q, _ in Service.seen if path.endswith("/stores")]

    def test_filters_and_key_are_sent(self):
        self.assertEqual(self.client.count("catering", city="杭州市", brand=None)["total"], 250)
        self.assertEqual(Service.seen, [("/ddtclaw/data/v1/stores/count", {"industry": "catering", "city": "杭州市"}, "Bearer k1")])

    def test_misspelled_filter_is_rejected_before_any_request(self):
        with self.assertRaises(TypeError):
            self.client.search("catering", ctiy="杭州市")
        self.assertEqual(Service.seen, [])

    def test_iter_follows_cursor_to_the_end(self):
        names = [s["name"] for s in self.client.iter_stores("retail", max_records=9999, city="杭州市")]
        self.assertEqual(names, [f"门店{i}" for i in range(250)])

    def test_iter_never_requests_more_than_the_limit(self):
        self.assertEqual(len(list(self.client.iter_stores("retail", max_records=130, city="杭州市"))), 130)
        self.assertEqual([q["size"] for q in self.stores_requests()], ["100", "30"])

    def test_iter_stops_when_total_is_a_multiple_of_page_size(self):
        Service.total = 200
        self.assertEqual(len(list(self.client.iter_stores("retail", max_records=9999, city="杭州市"))), 200)

    def test_insufficient_balance_carries_amounts(self):
        Service.failures = [(402, error("insufficient_balance", need_yuan="2.00", balance_yuan="0.00"))]
        with self.assertRaises(DiandiantongError) as caught:
            self.client.search("retail", city="杭州市")
        self.assertEqual((caught.exception.code, caught.exception.need_yuan, caught.exception.request_id),
                         ("insufficient_balance", "2.00", "r_1"))
        self.assertEqual(len(Service.seen), 1)

    def test_rate_limit_waits_then_continues(self):
        Service.failures = [(429, error("rate_limited"))]
        with mock.patch.object(client_module.time, "sleep") as sleep:
            self.assertEqual(self.client.balance(), "8.00")
        sleep.assert_called_once_with(5)

    def test_rate_limit_gives_up(self):
        Service.failures = [(429, error("rate_limited"))] * 4
        with mock.patch.object(client_module.time, "sleep"), self.assertRaises(DiandiantongError):
            self.client.balance()

    def test_redirect_is_not_followed(self):
        Service.failures = [(302, b"")]
        with self.assertRaises(DiandiantongError) as caught:
            self.client.balance()
        self.assertEqual(caught.exception.code, "region_blocked")
        self.assertEqual(len(Service.seen), 1)

    def test_unreadable_responses(self):
        Service.failures = [(200, b"<html>"), (502, b"<html>")]
        for code in ("bad_response", "http_error"):
            with self.assertRaises(DiandiantongError) as caught:
                self.client.balance()
            self.assertEqual(caught.exception.code, code)

    def test_missing_key(self):
        with mock.patch.dict("os.environ", {"DDT_API_KEY": ""}), self.assertRaises(DiandiantongError) as caught:
            Client()
        self.assertEqual(caught.exception.code, "missing_key")

    def run_cli(self, *args):
        with mock.patch.object(cli, "Client", lambda: self.client), mock.patch("builtins.print"):
            return cli.main(list(args))

    def test_export_writes_csv(self):
        with TemporaryDirectory() as folder:
            path = Path(folder, "a.csv")
            self.assertEqual(self.run_cli("export", "retail", "--city", "杭州市", "--max-records", "120", "-o", str(path), "-y"), 0)
            with open(path, encoding="utf-8-sig", newline="") as handle:
                rows = list(csv.DictReader(handle))
        self.assertEqual((len(rows), rows[0]["name"], rows[0]["phone"]), (120, "门店0", ""))

    def test_export_does_not_overwrite_or_charge(self):
        with TemporaryDirectory() as folder:
            path = Path(folder, "a.csv")
            path.write_text("keep")
            self.assertEqual(self.run_cli("export", "retail", "--city", "杭州市", "--max-records", "5", "-o", str(path), "-y"), 2)
            self.assertEqual(path.read_text(), "keep")
        self.assertEqual(self.stores_requests(), [])

    def test_export_declined_does_not_charge(self):
        with TemporaryDirectory() as folder, mock.patch("builtins.input", return_value="n"):
            path = Path(folder, "a.csv")
            self.assertEqual(self.run_cli("export", "retail", "--city", "杭州市", "--max-records", "5", "-o", str(path)), 0)
            self.assertFalse(path.exists())
        self.assertEqual(self.stores_requests(), [])

    def test_export_keeps_rows_fetched_before_a_failure(self):
        original = self.client.search
        calls = []

        def flaky(*args, **kwargs):
            calls.append(1)
            if len(calls) == 2:
                raise DiandiantongError("network_error", "断开")
            return original(*args, **kwargs)

        with TemporaryDirectory() as folder, mock.patch.object(self.client, "search", flaky):
            path = Path(folder, "a.csv")
            self.assertEqual(self.run_cli("export", "retail", "--city", "杭州市", "--max-records", "200", "-o", str(path), "-y"), 1)
            with open(path, encoding="utf-8-sig", newline="") as handle:
                self.assertEqual(len(list(csv.DictReader(handle))), 100)

    def test_export_without_balance_leaves_no_file(self):
        def broke(*args, **kwargs):
            raise DiandiantongError("insufficient_balance", "余额不足")

        with TemporaryDirectory() as folder, mock.patch.object(self.client, "search", broke):
            path = Path(folder, "a.csv")
            self.assertEqual(self.run_cli("export", "retail", "--city", "杭州市", "--max-records", "5", "-o", str(path), "-y"), 1)
            self.assertFalse(path.exists())


if __name__ == "__main__":
    unittest.main()

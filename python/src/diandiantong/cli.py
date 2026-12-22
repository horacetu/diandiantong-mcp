from __future__ import annotations

import argparse
import csv
import os
import sys
from typing import List, Optional

from .client import FIELDS, INDUSTRIES, Client, DiandiantongError

ACCOUNT_URL = "https://gotoshop-ai.com/data-api.html"


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="diandiantong", description="查询和导出店店通门店数据")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("balance", help="查看余额（免费）")
    categories = sub.add_parser("categories", help="查看行业分类（免费）")
    categories.add_argument("industry", choices=INDUSTRIES)
    for name, text in (("count", "预估门店数和费用（免费）"), ("export", "导出 CSV（按条计费）")):
        command = sub.add_parser(name, help=text)
        command.add_argument("industry", choices=INDUSTRIES)
        for flag, label in (("province", "省份"), ("city", "城市"), ("district", "区县"), ("brand", "品牌"),
                            ("category-1", "一级分类"), ("category-2", "二级分类"), ("keyword", "关键词")):
            command.add_argument(f"--{flag}", help=label)
        if name == "export":
            command.add_argument("--max-records", type=int, required=True, help="最多取多少条")
            command.add_argument("-o", "--output", required=True, help="CSV 文件路径，已存在时不覆盖")
            command.add_argument("-y", "--yes", action="store_true", help="不再询问，直接开始")
    return parser


def _export(client: Client, args: argparse.Namespace, filters: dict) -> int:
    if args.max_records < 1:
        print("--max-records 至少为 1", file=sys.stderr)
        return 2
    if os.path.exists(args.output):
        print(f"文件已存在，没有覆盖：{args.output}", file=sys.stderr)
        return 2
    total = client.count(args.industry, **filters)
    planned = min(args.max_records, total["total"])
    print(f"符合条件 {total['total']} 家，全部取回约 {total['estimated_fee_yuan']} 元；"
          f"本次最多取 {planned} 条，余额 {client.balance()} 元。", flush=True)
    if not planned:
        return 0
    if not args.yes and input("开始取数并计费？输入 y 继续：").strip().lower() != "y":
        print("已取消，没有计费。")
        return 0
    stores = client.iter_stores(args.industry, max_records=planned, **filters)
    first = next(stores, None)
    if first is None:
        print("没有取到门店。")
        return 0
    written = 0
    # utf-8-sig：Excel 直接打开中文不乱码
    with open(args.output, "x", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, FIELDS, extrasaction="ignore")
        writer.writeheader()
        try:
            while first is not None:
                writer.writerow(first)
                written += 1
                first = next(stores, None)
        except DiandiantongError:
            print(f"已写入 {written} 条到 {args.output}，后面的没有取到。", file=sys.stderr)
            raise
    print(f"已写入 {written} 条到 {args.output}")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    args = _parser().parse_args(argv)
    try:
        client = Client()
        if args.command == "balance":
            print(f"{client.balance()} 元")
        elif args.command == "categories":
            for item in client.categories(args.industry):
                children = "、".join(item["category_2"])
                print(item["category_1"] + (f"：{children}" if children else ""))
        else:
            filters = {key: getattr(args, key) for key in
                       ("province", "city", "district", "brand", "category_1", "category_2", "keyword")}
            if args.command == "export":
                return _export(client, args, filters)
            result = client.count(args.industry, **filters)
            print(f"{result['total']} 家，全部取回约 {result['estimated_fee_yuan']} 元")
    except DiandiantongError as exc:
        print(f"{exc.message}（{exc.code}）", file=sys.stderr)
        if exc.code == "insufficient_balance":
            print(f"充值入口：{ACCOUNT_URL}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

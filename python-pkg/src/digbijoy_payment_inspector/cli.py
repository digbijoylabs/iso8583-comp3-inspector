"""CLI entrypoint for digbijoy-payment-inspector.

Author: Jay Thorne (Digbijoy Labs)
License: MIT
"""

from __future__ import annotations

import argparse
import json
import sys
from decimal import Decimal
from typing import Any

from . import __version__
from .inspector import (
    decode_comp3,
    encode_comp3,
    estimate_4hra_msu,
    explain_iso8583_response_code,
    parse_iso8583_bitmap,
)


def _json_default(obj: Any) -> Any:
    if isinstance(obj, Decimal):
        return format(obj, "f")
    raise TypeError(f"Object of type {type(obj).__name__} is not JSON serializable")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="payment-inspector",
        description="ISO 8583, COBOL COMP-3 & IBM Z 4HRA MSU Inspector (Jay Thorne / Digbijoy Labs)",
    )
    parser.add_argument("-v", "--version", action="version", version=__version__)
    sub = parser.add_subparsers(dest="command", required=True)

    p_bm = sub.add_parser("bitmap", help="Parse a 16- or 32-char ISO 8583 hex bitmap")
    p_bm.add_argument("hex_str", help="Hex bitmap string")
    p_bm.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output")

    p_code = sub.add_parser("code", help="Explain an ISO 8583 DE 39 response code")
    p_code.add_argument("code", help="2-character DE 39 response code")
    p_code.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output")

    p_dec = sub.add_parser("comp3-decode", help="Decode IBM COBOL COMP-3 packed decimal hex")
    p_dec.add_argument("hex_str", help="COMP-3 hex bytes")
    p_dec.add_argument("--scale", type=int, default=2, help="Implied decimal places (default: 2)")
    p_dec.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output")

    p_enc = sub.add_parser("comp3-encode", help="Encode decimal value into IBM COBOL COMP-3 hex")
    p_enc.add_argument("value", help="Decimal string (e.g., -123.45)")
    p_enc.add_argument("--digits", type=int, default=None, help="Total digits")
    p_enc.add_argument("--unsigned", action="store_true", help="Use unsigned sign nibble F")
    p_enc.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output")

    p_msu = sub.add_parser("msu", help="Compute IBM Z Rolling 4-Hour Average (4HRA) MSU")
    p_msu.add_argument("values", help="Comma-separated hourly MSU numbers")
    p_msu.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if args.command == "bitmap":
            res = parse_iso8583_bitmap(args.hex_str)
            if args.as_json:
                print(json.dumps(res, indent=2, default=_json_default))
            else:
                print(f"ISO 8583 Bitmap: {res['bitmap_hex']}")
                print(f"Active Data Elements ({res['field_count']}):")
                for f in res["fields"]:
                    print(f"  DE {f['de']:>3} : {f['name']}")
            return 0

        if args.command == "code":
            res = explain_iso8583_response_code(args.code)
            if args.as_json:
                print(json.dumps(res, indent=2, default=_json_default))
            else:
                print(f"ISO 8583 DE 39 = {res['code']} — {res['name']}")
                print(f"Retry Safety : {res['retry_safety']}")
                print(f"Guidance     : {res['operator_guidance']}")
            return 0

        if args.command == "comp3-decode":
            res = decode_comp3(args.hex_str, scale=args.scale)
            if args.as_json:
                print(json.dumps(res, indent=2, default=_json_default))
            else:
                print(f"COBOL COMP-3 Hex : {res['hex']} ({res['byte_length']} bytes, sign={res['sign_nibble']})")
                print(f"Exact Decimal    : {res['decimal_str']}")
                print(f"COBOL Picture    : {res['cobol_pic']}")
            return 0

        if args.command == "comp3-encode":
            res = encode_comp3(args.value, total_digits=args.digits, signed=not args.unsigned)
            if args.as_json:
                print(json.dumps(res, indent=2, default=_json_default))
            else:
                print(f"Decimal Input : {res['input']}")
                print(f"COMP-3 Hex    : {res['hex']} ({res['byte_length']} bytes, sign={res['sign_nibble']})")
            return 0

        if args.command == "msu":
            nums = [float(x.strip()) for x in args.values.split(",") if x.strip()]
            res = estimate_4hra_msu(nums)
            if args.as_json:
                print(json.dumps(res, indent=2, default=_json_default))
            else:
                pw = res["peak_window"]
                print(f"Peak 4HRA MSU   : {res['peak_4hra_msu']} MSU ({pw['hour_range']}, slice={pw['values']})")
                print(f"Peak Hourly MSU : {res['peak_hourly_msu']} MSU | Mean: {res['mean_hourly_msu']} MSU")
            return 0

        return 1
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

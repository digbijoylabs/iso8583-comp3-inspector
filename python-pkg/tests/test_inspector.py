"""Comprehensive unittest suite for digbijoy-payment-inspector."""

from __future__ import annotations

import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from decimal import Decimal
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from digbijoy_payment_inspector import (  # noqa: E402
    decode_comp3,
    encode_comp3,
    estimate_4hra_msu,
    explain_iso8583_response_code,
    parse_iso8583_bitmap,
)
from digbijoy_payment_inspector.cli import main as cli_main  # noqa: E402


class TestPaymentInspector(unittest.TestCase):
    def test_primary_iso8583_bitmap(self) -> None:
        # 723000010A800000 -> bits: 2,3,4,7,11,12,32,37,39,41
        res = parse_iso8583_bitmap("723000010A800000")
        self.assertFalse(res["has_secondary_bitmap"])
        self.assertFalse(res["secondary_bitmap_missing"])
        self.assertEqual(res["active_field_numbers"], [2, 3, 4, 7, 11, 12, 32, 37, 39, 41])
        field_map = {f["de"]: f["name"] for f in res["fields"]}
        self.assertEqual(field_map[2], "Primary Account Number (PAN)")
        self.assertEqual(field_map[11], "Systems Trace Audit Number (STAN)")
        self.assertEqual(field_map[39], "Response Code")

    def test_secondary_iso8583_bitmap(self) -> None:
        # Bit 1 set (F2...) + secondary bitmap setting DE 70, DE 90, DE 100, DE 128
        # Secondary 65..128: bit 70 (pos 6 => 0x04), bit 90 (pos 26 => byte 4 bit 2 => 0x00000040),
        # bit 100 (pos 36 => nibble 9 => 0x10), bit 128 (last bit => 0x01)
        # Let's construct exact 64-bit secondary mask:
        sec_int = (1 << (128 - 70)) | (1 << (128 - 90)) | (1 << (128 - 100)) | (1 << (128 - 128))
        sec_hex = f"{sec_int:016X}"
        res = parse_iso8583_bitmap("F23000010A800000" + sec_hex)
        self.assertTrue(res["has_secondary_bitmap"])
        self.assertFalse(res["secondary_bitmap_missing"])
        for de in (2, 3, 4, 7, 11, 12, 32, 37, 39, 41, 70, 90, 100, 128):
            self.assertIn(de, res["active_field_numbers"])

    def test_missing_secondary_bitmap_flagged(self) -> None:
        res = parse_iso8583_bitmap("F23000010A800000")
        self.assertTrue(res["has_secondary_bitmap"])
        self.assertTrue(res["secondary_bitmap_missing"])

    def test_invalid_bitmap_raises(self) -> None:
        with self.assertRaises(ValueError):
            parse_iso8583_bitmap("ZZZZ000000000000")
        with self.assertRaises(ValueError):
            parse_iso8583_bitmap("1234")

    def test_de39_response_codes_and_retry_safety(self) -> None:
        self.assertEqual(explain_iso8583_response_code("00")["retry_safety"], "NEVER_RETRY")
        self.assertEqual(explain_iso8583_response_code("01")["retry_safety"], "CONTACT_ISSUER")
        self.assertEqual(explain_iso8583_response_code("91")["retry_safety"], "SEND_0400_REVERSAL_FIRST")
        self.assertEqual(explain_iso8583_response_code("68")["retry_safety"], "SEND_0400_REVERSAL_FIRST")
        self.assertEqual(explain_iso8583_response_code("94")["retry_safety"], "NEVER_RETRY")
        self.assertEqual(explain_iso8583_response_code("92")["retry_safety"], "SAFE_WITH_IDEMPOTENCY_KEY")
        self.assertEqual(explain_iso8583_response_code("DE39:51")["code"], "51")
        unknown = explain_iso8583_response_code("ZZ")
        self.assertFalse(unknown["known"])
        self.assertEqual(unknown["retry_safety"], "SEND_0400_REVERSAL_FIRST")

    def test_decode_comp3_exact_decimal_no_float_drift(self) -> None:
        pos = decode_comp3("0012345C", scale=2)
        self.assertEqual(pos["decimal"], Decimal("123.45"))
        self.assertEqual(pos["decimal_str"], "123.45")
        self.assertEqual(pos["sign_nibble"], "C")

        neg = decode_comp3("0012345D", scale=2)
        self.assertEqual(neg["decimal"], Decimal("-123.45"))
        self.assertEqual(neg["decimal_str"], "-123.45")

        unsigned = decode_comp3("0000099F", scale=2)
        self.assertEqual(unsigned["decimal"], Decimal("0.99"))
        self.assertFalse(unsigned["is_signed"])

        # 25-digit precision well beyond IEEE-754 double (~15-17 digits)
        huge = decode_comp3("9999999999999999999999912C", scale=2)
        self.assertEqual(huge["decimal_str"], "99999999999999999999999.12")

    def test_decode_comp3_invalid_nibbles_rejected(self) -> None:
        with self.assertRaises(ValueError):
            decode_comp3("001A345C", scale=2)
        with self.assertRaises(ValueError):
            decode_comp3("0012345B", scale=2)
        with self.assertRaises(ValueError):
            decode_comp3("123C", scale=-1)

    def test_encode_comp3_roundtrip(self) -> None:
        enc = encode_comp3("-123.45", total_digits=7, signed=True)
        self.assertEqual(enc["hex"], "0012345D")
        self.assertEqual(decode_comp3(enc["hex"], scale=2)["decimal_str"], "-123.45")

        enc_u = encode_comp3("42.00", total_digits=5, signed=False)
        self.assertEqual(enc_u["hex"], "04200F")

        with self.assertRaises(ValueError):
            encode_comp3("-1.00", total_digits=5, signed=False)
        with self.assertRaises(ValueError):
            encode_comp3("123456.78", total_digits=5, signed=True)

    def test_estimate_4hra_msu_sliding_window(self) -> None:
        hourly = [100, 120, 200, 300, 320, 280, 140, 110]
        res = estimate_4hra_msu(hourly)
        # Peak 4-hour slice is indices 2..5: [200, 300, 320, 280] -> avg 275.0
        self.assertEqual(res["peak_4hra_msu"], 275.0)
        self.assertEqual(res["peak_window"]["start_index"], 2)
        self.assertEqual(res["peak_window"]["end_index"], 5)
        self.assertEqual(res["peak_window"]["values"], [200.0, 300.0, 320.0, 280.0])

    def test_cli_json_commands(self) -> None:
        buf = io.StringIO()
        with redirect_stdout(buf):
            rc = cli_main(["code", "91", "--json"])
        self.assertEqual(rc, 0)
        parsed = json.loads(buf.getvalue())
        self.assertEqual(parsed["retry_safety"], "SEND_0400_REVERSAL_FIRST")

        buf2 = io.StringIO()
        with redirect_stdout(buf2):
            rc2 = cli_main(["comp3-decode", "0012345D", "--scale", "2", "--json"])
        self.assertEqual(rc2, 0)
        parsed2 = json.loads(buf2.getvalue())
        self.assertEqual(parsed2["decimal"], "-123.45")


if __name__ == "__main__":
    unittest.main()

"""Zero-dependency ISO 8583, COBOL COMP-3, and IBM Z 4HRA MSU inspector.

Author: Jay Thorne (Digbijoy Labs)
License: MIT
"""

from __future__ import annotations

import math
import re
from decimal import Decimal, InvalidOperation
from typing import Any, Sequence

ISO8583_FIELDS: dict[int, str] = {
    1: "Secondary Bitmap",
    2: "Primary Account Number (PAN)",
    3: "Processing Code",
    4: "Amount, Transaction",
    5: "Amount, Settlement",
    6: "Amount, Cardholder Billing",
    7: "Transmission Date & Time",
    8: "Amount, Cardholder Billing Fee",
    9: "Conversion Rate, Settlement",
    10: "Conversion Rate, Cardholder Billing",
    11: "Systems Trace Audit Number (STAN)",
    12: "Time, Local Transaction",
    13: "Date, Local Transaction",
    14: "Date, Expiration",
    15: "Date, Settlement",
    16: "Date, Conversion",
    17: "Date, Capture",
    18: "Merchant Type (MCC)",
    19: "Acquiring Institution Country Code",
    20: "PAN Extended, Country Code",
    21: "Forwarding Institution Country Code",
    22: "Point of Service Entry Mode",
    23: "Application PAN Sequence Number",
    24: "Function Code / Network International ID (NII)",
    25: "Point of Service Condition Code",
    26: "Point of Service Capture Code",
    27: "Authorizing Identification Response Length",
    28: "Amount, Transaction Fee",
    29: "Amount, Settlement Fee",
    30: "Amount, Transaction Processing Fee",
    31: "Amount, Settlement Processing Fee",
    32: "Acquiring Institution Identification Code",
    33: "Forwarding Institution Identification Code",
    34: "Primary Account Number, Extended",
    35: "Track 2 Data",
    36: "Track 3 Data",
    37: "Retrieval Reference Number (RRN)",
    38: "Authorization Identification Response",
    39: "Response Code",
    40: "Service Restriction Code",
    41: "Card Acceptor Terminal Identification",
    42: "Card Acceptor Identification Code",
    43: "Card Acceptor Name/Location",
    44: "Additional Response Data",
    45: "Track 1 Data",
    46: "Additional Data (ISO)",
    47: "Additional Data (National)",
    48: "Additional Data (Private)",
    49: "Currency Code, Transaction",
    50: "Currency Code, Settlement",
    51: "Currency Code, Cardholder Billing",
    52: "Personal Identification Number (PIN) Data",
    53: "Security Related Control Information",
    54: "Additional Amounts",
    55: "Integrated Circuit Card (ICC / EMV) System Related Data",
    56: "Reserved (ISO)",
    57: "Reserved (National)",
    58: "Reserved (National)",
    59: "Reserved (National)",
    60: "Reserved (Private)",
    61: "Reserved (Private)",
    62: "Reserved (Private)",
    63: "Reserved (Private)",
    64: "Message Authentication Code (MAC)",
    65: "Extended Bitmap",
    66: "Settlement Code",
    67: "Extended Payment Code",
    68: "Receiving Institution Country Code",
    69: "Settlement Institution Country Code",
    70: "Network Management Information Code",
    71: "Message Number",
    72: "Message Number, Last",
    73: "Date, Action",
    74: "Credits, Number",
    75: "Credits, Reversal Number",
    76: "Debits, Number",
    77: "Debits, Reversal Number",
    78: "Transfer, Number",
    79: "Transfer, Reversal Number",
    80: "Inquiries, Number",
    81: "Authorizations, Number",
    82: "Credits, Processing Fee Amount",
    83: "Credits, Transaction Fee Amount",
    84: "Debits, Processing Fee Amount",
    85: "Debits, Transaction Fee Amount",
    86: "Credits, Amount",
    87: "Credits, Reversal Amount",
    88: "Debits, Amount",
    89: "Debits, Reversal Amount",
    90: "Original Data Elements",
    91: "File Update Code",
    92: "File Security Code",
    93: "Response Indicator",
    94: "Service Indicator",
    95: "Replacement Amounts",
    96: "Message Security Code",
    97: "Amount, Net Settlement",
    98: "Payee",
    99: "Settlement Institution Identification Code",
    100: "Receiving Institution Identification Code",
    101: "File Name",
    102: "Account Identification 1",
    103: "Account Identification 2",
    104: "Transaction Description",
    105: "Reserved for ISO Use (105)",
    106: "Reserved for ISO Use (106)",
    107: "Reserved for ISO Use (107)",
    108: "Reserved for ISO Use (108)",
    109: "Reserved for ISO Use (109)",
    110: "Reserved for ISO Use (110)",
    111: "Reserved for ISO Use (111)",
    112: "Reserved for National Use (112)",
    113: "Reserved for National Use (113)",
    114: "Reserved for National Use (114)",
    115: "Reserved for National Use (115)",
    116: "Reserved for National Use (116)",
    117: "Reserved for National Use (117)",
    118: "Reserved for National Use (118)",
    119: "Reserved for National Use (119)",
    120: "Reserved for Private Use (120)",
    121: "Reserved for Private Use (121)",
    122: "Reserved for Private Use (122)",
    123: "Reserved for Private Use (123)",
    124: "Reserved for Private Use (124)",
    125: "Reserved for Private Use (125)",
    126: "Reserved for Private Use (126)",
    127: "Reserved for Private Use (127)",
    128: "Secondary Message Authentication Code (MAC)",
}

RETRY_SAFETY: dict[str, str] = {
    "NEVER_RETRY": "NEVER_RETRY",
    "SAFE_WITH_IDEMPOTENCY_KEY": "SAFE_WITH_IDEMPOTENCY_KEY",
    "SEND_0400_REVERSAL_FIRST": "SEND_0400_REVERSAL_FIRST",
    "CONTACT_ISSUER": "CONTACT_ISSUER",
}

ISO8583_RESPONSE_CODES: dict[str, dict[str, str]] = {
    "00": {
        "name": "Approved or completed successfully",
        "category": "APPROVED",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Transaction was authorized and recorded by the issuer.",
        "operator_guidance": "Commit the authorization and return success. Re-sending creates a duplicate charge.",
    },
    "01": {
        "name": "Refer to card issuer",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["CONTACT_ISSUER"],
        "explanation": "Issuer requests voice or manual referral before honoring the card.",
        "operator_guidance": "Do not auto-retry. Ask the cardholder to contact the issuing bank.",
    },
    "02": {
        "name": "Refer to card issuer, special condition",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["CONTACT_ISSUER"],
        "explanation": "Issuer requires special verification before permitting authorization.",
        "operator_guidance": "Do not auto-retry. Direct the cardholder to the issuing institution.",
    },
    "03": {
        "name": "Invalid merchant",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card acceptor / merchant ID (DE 42) is unrecognized or inactive on the rail.",
        "operator_guidance": "Fix merchant onboarding or MID configuration before attempting new transactions.",
    },
    "04": {
        "name": "Pick up card (no fraud)",
        "category": "FRAUD_OR_PICKUP",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Issuer instructed the acquirer to retain or permanently block the card.",
        "operator_guidance": "Hard stop. Never retry; suppress stored credentials immediately.",
    },
    "05": {
        "name": "Do not honor",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Generic issuer refusal without disclosing a specific policy reason.",
        "operator_guidance": "Treat as a final decline for this attempt; excessive retries incur scheme penalties.",
    },
    "06": {
        "name": "Error (unspecified host error)",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SEND_0400_REVERSAL_FIRST"],
        "explanation": "Ambiguous processing error; issuer ledger state may be uncertain.",
        "operator_guidance": "Dispatch an ISO 8583 0400/0420 reversal referencing original DE 90 before any retry.",
    },
    "12": {
        "name": "Invalid transaction",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Processing code (DE 3) or message type is unsupported for this card or channel.",
        "operator_guidance": "Correct the MTI or processing code; blind retries will fail identically.",
    },
    "13": {
        "name": "Invalid amount",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Transaction amount (DE 4) is zero, malformed, or outside permitted bounds.",
        "operator_guidance": "Validate minor-unit scaling and currency exponent before resubmitting.",
    },
    "14": {
        "name": "Invalid card number (no such number)",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "PAN (DE 2) failed Luhn validation or does not exist at the issuer.",
        "operator_guidance": "Do not retry. Request a corrected payment instrument from the customer.",
    },
    "15": {
        "name": "No such issuer",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "BIN routing table has no valid issuer destination for this PAN.",
        "operator_guidance": "Verify BIN tables and scheme routing configuration; do not auto-retry.",
    },
    "19": {
        "name": "Re-enter transaction",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SAFE_WITH_IDEMPOTENCY_KEY"],
        "explanation": "Temporary switch or issuer condition where a clean re-submission is permitted.",
        "operator_guidance": "Retry once using the same business idempotency key and fresh STAN (DE 11) with ledger dedupe.",
    },
    "21": {
        "name": "No action taken",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SAFE_WITH_IDEMPOTENCY_KEY"],
        "explanation": "Target record could not be reversed or updated because no prior match existed.",
        "operator_guidance": "Reconcile state with an idempotency key before issuing any follow-up call.",
    },
    "25": {
        "name": "Unable to locate record on file",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Referenced original transaction or account record does not exist at the host.",
        "operator_guidance": "Verify original RRN (DE 37) and STAN (DE 11) before manual intervention.",
    },
    "30": {
        "name": "Format error",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Message bitmap, field lengths, or EMV TLV structure violated the rail specification.",
        "operator_guidance": "Inspect the bitmap and LLVAR/LLLVAR framing; never retry an identical malformed payload.",
    },
    "41": {
        "name": "Lost card, pick up",
        "category": "FRAUD_OR_PICKUP",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card has been reported lost by the cardholder.",
        "operator_guidance": "Hard stop. Revoke stored tokens and never retry.",
    },
    "43": {
        "name": "Stolen card, pick up",
        "category": "FRAUD_OR_PICKUP",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card has been reported stolen.",
        "operator_guidance": "Hard stop. Block retries immediately and flag the session for fraud review.",
    },
    "51": {
        "name": "Insufficient funds",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Account balance or credit limit is insufficient to cover DE 4.",
        "operator_guidance": "Do not immediate-retry; prompt for an alternate funding source or scheduled dunning.",
    },
    "54": {
        "name": "Expired card",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card expiration date (DE 14) is in the past.",
        "operator_guidance": "Do not retry with the same expiry; invoke account updater or request new card details.",
    },
    "55": {
        "name": "Incorrect PIN",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Encrypted PIN block (DE 52) failed issuer HSM verification.",
        "operator_guidance": "Never auto-retry; repeated failures lock the card (DE 39 = 75).",
    },
    "57": {
        "name": "Transaction not permitted to cardholder",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card product profile disallows this MCC, channel, or cross-border flow.",
        "operator_guidance": "Permanent policy decline for this card on this flow; do not retry.",
    },
    "58": {
        "name": "Transaction not permitted to terminal",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Terminal ID (DE 41) lacks entitlement for this transaction type.",
        "operator_guidance": "Update terminal capability profile with the acquirer before retrying.",
    },
    "59": {
        "name": "Suspected fraud",
        "category": "FRAUD_OR_PICKUP",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Issuer risk engine blocked the authorization due to suspected fraud.",
        "operator_guidance": "Hard decline. Do not retry automatically; require strong customer authentication or another method.",
    },
    "61": {
        "name": "Exceeds withdrawal / activity amount limit",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Amount exceeds daily or per-transaction cardholder limit.",
        "operator_guidance": "Do not auto-retry the same amount; advise cardholder to confirm limits.",
    },
    "62": {
        "name": "Restricted card",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Card is restricted by region, merchant category, or issuer policy.",
        "operator_guidance": "Permanent decline for this context; do not retry.",
    },
    "63": {
        "name": "Security violation",
        "category": "FRAUD_OR_PICKUP",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "MAC (DE 64/128), CVV/CVC, or cryptographic verification failed.",
        "operator_guidance": "Do not retry; inspect key rotation, HSM state, or card security code.",
    },
    "65": {
        "name": "Exceeds withdrawal frequency limit / SCA required",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Velocity limit hit or issuer demands Strong Customer Authentication (3DS / PIN).",
        "operator_guidance": "Do not blindly retry; step up to authenticated flow (3DS2 or chip+PIN).",
    },
    "68": {
        "name": "Response received too late (timeout)",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SEND_0400_REVERSAL_FIRST"],
        "explanation": "Issuer may have posted the debit after the acquirer timeout window expired.",
        "operator_guidance": "OUTCOME UNKNOWN. Emit a 0400/0420 reversal advice for the original STAN/RRN before any retry.",
    },
    "75": {
        "name": "Allowable number of PIN tries exceeded",
        "category": "ISSUER_DECLINE",
        "retry_safety": RETRY_SAFETY["CONTACT_ISSUER"],
        "explanation": "Card PIN counter is exhausted and locked by the issuer.",
        "operator_guidance": "Do not retry. Cardholder must contact the issuer to reset the PIN counter.",
    },
    "91": {
        "name": "Issuer or switch inoperative",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SEND_0400_REVERSAL_FIRST"],
        "explanation": "Downstream issuer or stand-in switch was unreachable or timed out mid-flight.",
        "operator_guidance": "OUTCOME UNKNOWN. Send a 0400/0420 reversal advice before retrying or failing over.",
    },
    "92": {
        "name": "Financial institution or intermediate network facility cannot be found for routing",
        "category": "FORMAT_OR_ROUTING",
        "retry_safety": RETRY_SAFETY["SAFE_WITH_IDEMPOTENCY_KEY"],
        "explanation": "Switch could not route the message to the destination before reaching the issuer.",
        "operator_guidance": "No issuer debit occurred; safe to retry via backup route using a strict idempotency key.",
    },
    "94": {
        "name": "Duplicate transmission",
        "category": "DUPLICATE_OR_SYSTEM",
        "retry_safety": RETRY_SAFETY["NEVER_RETRY"],
        "explanation": "Host detected a duplicate STAN/RRN/transmission matching an earlier message.",
        "operator_guidance": "Stop retrying immediately and reconcile against the original authorization record.",
    },
    "96": {
        "name": "System malfunction",
        "category": "UNKNOWN_OUTCOME_OR_NETWORK",
        "retry_safety": RETRY_SAFETY["SEND_0400_REVERSAL_FIRST"],
        "explanation": "Internal host failure with indeterminate commit state.",
        "operator_guidance": "OUTCOME UNKNOWN. Trigger 0400/0420 reversal and status reconciliation prior to any retry.",
    },
}


def _clean_hex(value: str) -> str:
    if not isinstance(value, str):
        raise TypeError("Hex input must be a string.")
    cleaned = re.sub(r"^0x", "", value.strip(), flags=re.IGNORECASE)
    return re.sub(r"[\s_-]+", "", cleaned).upper()


def parse_iso8583_bitmap(hex_str: str) -> dict[str, Any]:
    """Parse a 16-char primary or 32-char primary+secondary ISO 8583 hex bitmap."""
    normalized = _clean_hex(hex_str)
    if not normalized or not re.fullmatch(r"[0-9A-F]+", normalized):
        raise ValueError(f'Invalid ISO 8583 bitmap: contains non-hex characters ("{hex_str}").')
    if len(normalized) not in (16, 32):
        raise ValueError(
            f"Invalid ISO 8583 bitmap length: expected 16 or 32 hex chars, got {len(normalized)}."
        )

    primary_hex = normalized[:16]
    secondary_hex = normalized[16:32] if len(normalized) == 32 else None

    bits: list[int] = []
    for ch in normalized:
        nibble = int(ch, 16)
        bits.extend(((nibble >> 3) & 1, (nibble >> 2) & 1, (nibble >> 1) & 1, nibble & 1))

    has_secondary = bits[0] == 1
    secondary_missing = has_secondary and secondary_hex is None
    max_bit = 128 if (has_secondary and secondary_hex is not None) else 64

    active_field_numbers: list[int] = []
    fields: list[dict[str, Any]] = []
    for de in range(2, max_bit + 1):
        if bits[de - 1] == 1:
            active_field_numbers.append(de)
            fields.append({"de": de, "name": ISO8583_FIELDS.get(de, f"Data Element {de}")})

    return {
        "bitmap_hex": normalized,
        "primary_hex": primary_hex,
        "secondary_hex": secondary_hex,
        "has_secondary_bitmap": has_secondary,
        "secondary_bitmap_missing": secondary_missing,
        "active_field_numbers": active_field_numbers,
        "fields": fields,
        "field_count": len(fields),
    }


def explain_iso8583_response_code(code: str | int) -> dict[str, Any]:
    """Explain an ISO 8583 DE 39 response code with retry-safety classification."""
    if code is None:
        raise TypeError("Response code is required.")
    raw = str(code).strip().upper()
    raw = re.sub(r"^DE\s*39\s*[:=]?\s*", "", raw, flags=re.IGNORECASE)
    if re.fullmatch(r"\d", raw):
        raw = raw.zfill(2)
    if not re.fullmatch(r"[0-9A-Z]{2}", raw):
        raise ValueError(f'Invalid ISO 8583 DE 39 response code: "{code}". Expected 2 alphanumeric chars.')

    match = ISO8583_RESPONSE_CODES.get(raw)
    if match is None:
        return {
            "code": raw,
            "known": False,
            "name": "Unrecognized / Private-Use Response Code",
            "category": "UNKNOWN",
            "retry_safety": RETRY_SAFETY["SEND_0400_REVERSAL_FIRST"],
            "explanation": f'DE 39 code "{raw}" is not in the standard ISO 8583:1987/1993 table or is scheme-private.',
            "operator_guidance": "Treat outcome as unknown; check scheme specification and reconcile/reverse before retrying.",
        }

    return {"code": raw, "known": True, **match}


def decode_comp3(hex_str: str, scale: int = 2) -> dict[str, Any]:
    """Decode IBM COBOL COMP-3 packed decimal hex into exact Decimal without float drift."""
    if not isinstance(scale, int) or isinstance(scale, bool) or scale < 0:
        raise ValueError(f"Scale must be a non-negative integer, got {scale!r}.")

    normalized = _clean_hex(hex_str)
    if len(normalized) < 2 or len(normalized) % 2 != 0:
        raise ValueError(
            f"Invalid COMP-3 hex length: expected a non-empty even number of hex chars, got {len(normalized)}."
        )
    if not re.fullmatch(r"[0-9A-F]+", normalized):
        raise ValueError(f'Invalid COMP-3 hex: contains non-hex characters ("{hex_str}").')

    digit_nibbles = normalized[:-1]
    sign_nibble = normalized[-1]

    for idx, ch in enumerate(digit_nibbles):
        if ch < "0" or ch > "9":
            raise ValueError(
                f'Invalid COMP-3 digit nibble "{ch}" at nibble index {idx}: packed decimal digits must be 0-9.'
            )

    if sign_nibble not in ("C", "D", "F"):
        raise ValueError(
            f'Invalid COMP-3 sign nibble "{sign_nibble}": expected C (positive), D (negative), or F (unsigned).'
        )

    is_negative = sign_nibble == "D"
    is_signed = sign_nibble != "F"
    sign = "-" if is_negative else "+"

    unscaled_int = int(digit_nibbles)
    if is_negative and unscaled_int != 0:
        unscaled_int = -unscaled_int

    decimal_val = Decimal(unscaled_int).scaleb(-scale)
    if scale > 0:
        quant = Decimal(1).scaleb(-scale)
        decimal_val = decimal_val.quantize(quant)

    decimal_str = format(decimal_val, "f")
    int_digits = max(0, len(digit_nibbles) - scale)
    pic_prefix = "S" if is_signed else ""
    cobol_pic = (
        f"PIC {pic_prefix}9({len(digit_nibbles)}) COMP-3"
        if scale == 0
        else f"PIC {pic_prefix}9({int_digits})V9({scale}) COMP-3"
    )

    return {
        "hex": normalized,
        "byte_length": len(normalized) // 2,
        "sign_nibble": sign_nibble,
        "sign": sign,
        "is_signed": is_signed,
        "raw_digits": digit_nibbles,
        "total_digits": len(digit_nibbles),
        "scale": scale,
        "decimal": decimal_val,
        "decimal_str": decimal_str,
        "cobol_pic": cobol_pic,
    }


def encode_comp3(
    decimal_value: str | int | Decimal,
    total_digits: int | None = None,
    signed: bool = True,
) -> dict[str, Any]:
    """Encode an exact decimal string or Decimal into IBM COBOL COMP-3 hex."""
    if decimal_value is None:
        raise TypeError("Decimal value is required.")

    trimmed = str(decimal_value).strip()
    match = re.fullmatch(r"([+-])?(\d+)(?:\.(\d+))?", trimmed)
    if not match:
        raise ValueError(f'Invalid decimal string "{decimal_value}". Expected optional sign and digits.')

    # Validate parseability with Decimal as an extra guard
    try:
        dec_obj = Decimal(trimmed)
    except InvalidOperation as exc:
        raise ValueError(f'Invalid decimal value "{decimal_value}".') from exc

    sign_char = match.group(1) or "+"
    int_digits = match.group(2)
    frac_digits = match.group(3) or ""
    scale = len(frac_digits)
    combined = f"{int_digits}{frac_digits}"
    is_zero = dec_obj == 0
    is_negative = sign_char == "-" and not is_zero

    if is_negative and not signed:
        raise ValueError("Cannot encode a negative value as unsigned COMP-3 (signed=False).")

    target_digits = len(combined) if total_digits is None else total_digits
    if not isinstance(target_digits, int) or isinstance(target_digits, bool) or target_digits < 1:
        raise ValueError(f"total_digits must be a positive integer, got {target_digits!r}.")

    minimal_int = int_digits.lstrip("0") or ("" if frac_digits else "0")
    significant = f"{minimal_int}{frac_digits}"
    if len(significant) > target_digits:
        raise ValueError(
            f'Overflow: "{trimmed}" requires at least {len(significant)} digits, exceeding total_digits={target_digits}.'
        )

    byte_length = math.ceil((target_digits + 1) / 2)
    stored_digits = byte_length * 2 - 1
    padded_digits = significant.zfill(stored_digits)
    sign_nibble = "F" if not signed else ("D" if is_negative else "C")
    hex_str = f"{padded_digits}{sign_nibble}"

    return {
        "input": trimmed,
        "hex": hex_str,
        "byte_length": byte_length,
        "total_digits": target_digits,
        "stored_digits": stored_digits,
        "scale": scale,
        "sign_nibble": sign_nibble,
        "signed": signed,
    }


def estimate_4hra_msu(hourly_msu_values: Sequence[float | int | Decimal]) -> dict[str, Any]:
    """Compute IBM Z Rolling 4-Hour Average (4HRA) peak MSU window and exact peak slice."""
    if not hourly_msu_values:
        raise ValueError("hourly_msu_values must be a non-empty sequence of non-negative numbers.")

    values: list[float] = []
    for idx, val in enumerate(hourly_msu_values):
        num = float(val)
        if not math.isfinite(num) or num < 0:
            raise ValueError(f"Invalid MSU value at index {idx}: {val!r}. Expected finite non-negative number.")
        values.append(num)

    window_size = min(4, len(values))
    windows: list[dict[str, Any]] = []
    for start in range(0, len(values) - window_size + 1):
        sl = values[start : start + window_size]
        avg = round(sum(sl) / window_size, 2)
        windows.append(
            {
                "start_index": start,
                "end_index": start + window_size - 1,
                "hour_range": f"H{start + 1}-H{start + window_size}",
                "values": sl,
                "average_msu": avg,
            }
        )

    peak_window = max(windows, key=lambda w: w["average_msu"])
    peak_hourly = max(values)
    mean_hourly = round(sum(values) / len(values), 2)
    peak_to_mean = round(peak_window["average_msu"] / mean_hourly, 2) if mean_hourly > 0 else 0.0

    return {
        "hours_analyzed": len(values),
        "window_size": window_size,
        "peak_4hra_msu": peak_window["average_msu"],
        "peak_hourly_msu": peak_hourly,
        "mean_hourly_msu": mean_hourly,
        "peak_to_mean_ratio": peak_to_mean,
        "peak_window": peak_window,
        "windows": windows,
    }

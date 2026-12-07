/**
 * @digbijoylabs/payment-inspector — Core Library
 * Zero-dependency ISO 8583 bitmap/DE39 inspector, IBM COBOL COMP-3
 * packed-decimal codec, and IBM Z Rolling 4-Hour Average (4HRA) MSU estimator.
 *
 * Author: Jay Thorne (Digbijoy Labs)
 * License: MIT
 */

export const ISO8583_FIELDS = Object.freeze({
  1: 'Secondary Bitmap',
  2: 'Primary Account Number (PAN)',
  3: 'Processing Code',
  4: 'Amount, Transaction',
  5: 'Amount, Settlement',
  6: 'Amount, Cardholder Billing',
  7: 'Transmission Date & Time',
  8: 'Amount, Cardholder Billing Fee',
  9: 'Conversion Rate, Settlement',
  10: 'Conversion Rate, Cardholder Billing',
  11: 'Systems Trace Audit Number (STAN)',
  12: 'Time, Local Transaction',
  13: 'Date, Local Transaction',
  14: 'Date, Expiration',
  15: 'Date, Settlement',
  16: 'Date, Conversion',
  17: 'Date, Capture',
  18: 'Merchant Type (MCC)',
  19: 'Acquiring Institution Country Code',
  20: 'PAN Extended, Country Code',
  21: 'Forwarding Institution Country Code',
  22: 'Point of Service Entry Mode',
  23: 'Application PAN Sequence Number',
  24: 'Function Code / Network International ID (NII)',
  25: 'Point of Service Condition Code',
  26: 'Point of Service Capture Code',
  27: 'Authorizing Identification Response Length',
  28: 'Amount, Transaction Fee',
  29: 'Amount, Settlement Fee',
  30: 'Amount, Transaction Processing Fee',
  31: 'Amount, Settlement Processing Fee',
  32: 'Acquiring Institution Identification Code',
  33: 'Forwarding Institution Identification Code',
  34: 'Primary Account Number, Extended',
  35: 'Track 2 Data',
  36: 'Track 3 Data',
  37: 'Retrieval Reference Number (RRN)',
  38: 'Authorization Identification Response',
  39: 'Response Code',
  40: 'Service Restriction Code',
  41: 'Card Acceptor Terminal Identification',
  42: 'Card Acceptor Identification Code',
  43: 'Card Acceptor Name/Location',
  44: 'Additional Response Data',
  45: 'Track 1 Data',
  46: 'Additional Data (ISO)',
  47: 'Additional Data (National)',
  48: 'Additional Data (Private)',
  49: 'Currency Code, Transaction',
  50: 'Currency Code, Settlement',
  51: 'Currency Code, Cardholder Billing',
  52: 'Personal Identification Number (PIN) Data',
  53: 'Security Related Control Information',
  54: 'Additional Amounts',
  55: 'Integrated Circuit Card (ICC / EMV) System Related Data',
  56: 'Reserved (ISO)',
  57: 'Reserved (National)',
  58: 'Reserved (National)',
  59: 'Reserved (National)',
  60: 'Reserved (Private)',
  61: 'Reserved (Private)',
  62: 'Reserved (Private)',
  63: 'Reserved (Private)',
  64: 'Message Authentication Code (MAC)',
  65: 'Extended Bitmap',
  66: 'Settlement Code',
  67: 'Extended Payment Code',
  68: 'Receiving Institution Country Code',
  69: 'Settlement Institution Country Code',
  70: 'Network Management Information Code',
  71: 'Message Number',
  72: 'Message Number, Last',
  73: 'Date, Action',
  74: 'Credits, Number',
  75: 'Credits, Reversal Number',
  76: 'Debits, Number',
  77: 'Debits, Reversal Number',
  78: 'Transfer, Number',
  79: 'Transfer, Reversal Number',
  80: 'Inquiries, Number',
  81: 'Authorizations, Number',
  82: 'Credits, Processing Fee Amount',
  83: 'Credits, Transaction Fee Amount',
  84: 'Debits, Processing Fee Amount',
  85: 'Debits, Transaction Fee Amount',
  86: 'Credits, Amount',
  87: 'Credits, Reversal Amount',
  88: 'Debits, Amount',
  89: 'Debits, Reversal Amount',
  90: 'Original Data Elements',
  91: 'File Update Code',
  92: 'File Security Code',
  93: 'Response Indicator',
  94: 'Service Indicator',
  95: 'Replacement Amounts',
  96: 'Message Security Code',
  97: 'Amount, Net Settlement',
  98: 'Payee',
  99: 'Settlement Institution Identification Code',
  100: 'Receiving Institution Identification Code',
  101: 'File Name',
  102: 'Account Identification 1',
  103: 'Account Identification 2',
  104: 'Transaction Description',
  105: 'Reserved for ISO Use (105)',
  106: 'Reserved for ISO Use (106)',
  107: 'Reserved for ISO Use (107)',
  108: 'Reserved for ISO Use (108)',
  109: 'Reserved for ISO Use (109)',
  110: 'Reserved for ISO Use (110)',
  111: 'Reserved for ISO Use (111)',
  112: 'Reserved for National Use (112)',
  113: 'Reserved for National Use (113)',
  114: 'Reserved for National Use (114)',
  115: 'Reserved for National Use (115)',
  116: 'Reserved for National Use (116)',
  117: 'Reserved for National Use (117)',
  118: 'Reserved for National Use (118)',
  119: 'Reserved for National Use (119)',
  120: 'Reserved for Private Use (120)',
  121: 'Reserved for Private Use (121)',
  122: 'Reserved for Private Use (122)',
  123: 'Reserved for Private Use (123)',
  124: 'Reserved for Private Use (124)',
  125: 'Reserved for Private Use (125)',
  126: 'Reserved for Private Use (126)',
  127: 'Reserved for Private Use (127)',
  128: 'Secondary Message Authentication Code (MAC)',
});

export const RETRY_SAFETY = Object.freeze({
  NEVER_RETRY: 'NEVER_RETRY',
  SAFE_WITH_IDEMPOTENCY_KEY: 'SAFE_WITH_IDEMPOTENCY_KEY',
  SEND_0400_REVERSAL_FIRST: 'SEND_0400_REVERSAL_FIRST',
  CONTACT_ISSUER: 'CONTACT_ISSUER',
});

export const ISO8583_RESPONSE_CODES = Object.freeze({
  '00': {
    name: 'Approved or completed successfully',
    category: 'APPROVED',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Transaction was authorized and recorded by the issuer.',
    operatorGuidance: 'Commit the authorization and return success. Re-sending creates a duplicate charge.',
  },
  '01': {
    name: 'Refer to card issuer',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.CONTACT_ISSUER,
    explanation: 'Issuer requests voice or manual referral before honoring the card.',
    operatorGuidance: 'Do not auto-retry. Ask the cardholder to contact the issuing bank.',
  },
  '02': {
    name: 'Refer to card issuer, special condition',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.CONTACT_ISSUER,
    explanation: 'Issuer requires special verification before permitting authorization.',
    operatorGuidance: 'Do not auto-retry. Direct the cardholder to the issuing institution.',
  },
  '03': {
    name: 'Invalid merchant',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card acceptor / merchant ID (DE 42) is unrecognized or inactive on the rail.',
    operatorGuidance: 'Fix merchant onboarding or MID configuration before attempting new transactions.',
  },
  '04': {
    name: 'Pick up card (no fraud)',
    category: 'FRAUD_OR_PICKUP',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Issuer instructed the acquirer to retain or permanently block the card.',
    operatorGuidance: 'Hard stop. Never retry; suppress stored credentials immediately.',
  },
  '05': {
    name: 'Do not honor',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Generic issuer refusal without disclosing a specific policy reason.',
    operatorGuidance: 'Treat as a final decline for this attempt; excessive retries incur scheme penalties.',
  },
  '06': {
    name: 'Error (unspecified host error)',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SEND_0400_REVERSAL_FIRST,
    explanation: 'Ambiguous processing error; issuer ledger state may be uncertain.',
    operatorGuidance: 'Dispatch an ISO 8583 0400/0420 reversal referencing original DE 90 before any retry.',
  },
  '12': {
    name: 'Invalid transaction',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Processing code (DE 3) or message type is unsupported for this card or channel.',
    operatorGuidance: 'Correct the MTI or processing code; blind retries will fail identically.',
  },
  '13': {
    name: 'Invalid amount',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Transaction amount (DE 4) is zero, malformed, or outside permitted bounds.',
    operatorGuidance: 'Validate minor-unit scaling and currency exponent before resubmitting.',
  },
  '14': {
    name: 'Invalid card number (no such number)',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'PAN (DE 2) failed Luhn validation or does not exist at the issuer.',
    operatorGuidance: 'Do not retry. Request a corrected payment instrument from the customer.',
  },
  '15': {
    name: 'No such issuer',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'BIN routing table has no valid issuer destination for this PAN.',
    operatorGuidance: 'Verify BIN tables and scheme routing configuration; do not auto-retry.',
  },
  '19': {
    name: 'Re-enter transaction',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SAFE_WITH_IDEMPOTENCY_KEY,
    explanation: 'Temporary switch or issuer condition where a clean re-submission is permitted.',
    operatorGuidance: 'Retry once using the same business idempotency key and fresh STAN (DE 11) with ledger dedupe.',
  },
  '21': {
    name: 'No action taken',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SAFE_WITH_IDEMPOTENCY_KEY,
    explanation: 'Target record could not be reversed or updated because no prior match existed.',
    operatorGuidance: 'Reconcile state with an idempotency key before issuing any follow-up call.',
  },
  '25': {
    name: 'Unable to locate record on file',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Referenced original transaction or account record does not exist at the host.',
    operatorGuidance: 'Verify original RRN (DE 37) and STAN (DE 11) before manual intervention.',
  },
  '30': {
    name: 'Format error',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Message bitmap, field lengths, or EMV TLV structure violated the rail specification.',
    operatorGuidance: 'Inspect the bitmap and LLVAR/LLLVAR framing; never retry an identical malformed payload.',
  },
  '41': {
    name: 'Lost card, pick up',
    category: 'FRAUD_OR_PICKUP',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card has been reported lost by the cardholder.',
    operatorGuidance: 'Hard stop. Revoke stored tokens and never retry.',
  },
  '43': {
    name: 'Stolen card, pick up',
    category: 'FRAUD_OR_PICKUP',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card has been reported stolen.',
    operatorGuidance: 'Hard stop. Block retries immediately and flag the session for fraud review.',
  },
  '51': {
    name: 'Insufficient funds',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Account balance or credit limit is insufficient to cover DE 4.',
    operatorGuidance: 'Do not immediate-retry; prompt for an alternate funding source or scheduled dunning.',
  },
  '54': {
    name: 'Expired card',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card expiration date (DE 14) is in the past.',
    operatorGuidance: 'Do not retry with the same expiry; invoke account updater or request new card details.',
  },
  '55': {
    name: 'Incorrect PIN',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Encrypted PIN block (DE 52) failed issuer HSM verification.',
    operatorGuidance: 'Never auto-retry; repeated failures lock the card (DE 39 = 75).',
  },
  '57': {
    name: 'Transaction not permitted to cardholder',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card product profile disallows this MCC, channel, or cross-border flow.',
    operatorGuidance: 'Permanent policy decline for this card on this flow; do not retry.',
  },
  '58': {
    name: 'Transaction not permitted to terminal',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Terminal ID (DE 41) lacks entitlement for this transaction type.',
    operatorGuidance: 'Update terminal capability profile with the acquirer before retrying.',
  },
  '59': {
    name: 'Suspected fraud',
    category: 'FRAUD_OR_PICKUP',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Issuer risk engine blocked the authorization due to suspected fraud.',
    operatorGuidance: 'Hard decline. Do not retry automatically; require strong customer authentication or another method.',
  },
  '61': {
    name: 'Exceeds withdrawal / activity amount limit',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Amount exceeds daily or per-transaction cardholder limit.',
    operatorGuidance: 'Do not auto-retry the same amount; advise cardholder to confirm limits.',
  },
  '62': {
    name: 'Restricted card',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Card is restricted by region, merchant category, or issuer policy.',
    operatorGuidance: 'Permanent decline for this context; do not retry.',
  },
  '63': {
    name: 'Security violation',
    category: 'FRAUD_OR_PICKUP',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'MAC (DE 64/128), CVV/CVC, or cryptographic verification failed.',
    operatorGuidance: 'Do not retry; inspect key rotation, HSM state, or card security code.',
  },
  '65': {
    name: 'Exceeds withdrawal frequency limit / SCA required',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Velocity limit hit or issuer demands Strong Customer Authentication (3DS / PIN).',
    operatorGuidance: 'Do not blindly retry; step up to authenticated flow (3DS2 or chip+PIN).',
  },
  '68': {
    name: 'Response received too late (timeout)',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SEND_0400_REVERSAL_FIRST,
    explanation: 'Issuer may have posted the debit after the acquirer timeout window expired.',
    operatorGuidance: 'OUTCOME UNKNOWN. Emit a 0400/0420 reversal advice for the original STAN/RRN before any retry.',
  },
  '75': {
    name: 'Allowable number of PIN tries exceeded',
    category: 'ISSUER_DECLINE',
    retrySafety: RETRY_SAFETY.CONTACT_ISSUER,
    explanation: 'Card PIN counter is exhausted and locked by the issuer.',
    operatorGuidance: 'Do not retry. Cardholder must contact the issuer to reset the PIN counter.',
  },
  '91': {
    name: 'Issuer or switch inoperative',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SEND_0400_REVERSAL_FIRST,
    explanation: 'Downstream issuer or stand-in switch was unreachable or timed out mid-flight.',
    operatorGuidance: 'OUTCOME UNKNOWN. Send a 0400/0420 reversal advice before retrying or failing over.',
  },
  '92': {
    name: 'Financial institution or intermediate network facility cannot be found for routing',
    category: 'FORMAT_OR_ROUTING',
    retrySafety: RETRY_SAFETY.SAFE_WITH_IDEMPOTENCY_KEY,
    explanation: 'Switch could not route the message to the destination before reaching the issuer.',
    operatorGuidance: 'No issuer debit occurred; safe to retry via backup route using a strict idempotency key.',
  },
  '94': {
    name: 'Duplicate transmission',
    category: 'DUPLICATE_OR_SYSTEM',
    retrySafety: RETRY_SAFETY.NEVER_RETRY,
    explanation: 'Host detected a duplicate STAN/RRN/transmission matching an earlier message.',
    operatorGuidance: 'Stop retrying immediately and reconcile against the original authorization record.',
  },
  '96': {
    name: 'System malfunction',
    category: 'UNKNOWN_OUTCOME_OR_NETWORK',
    retrySafety: RETRY_SAFETY.SEND_0400_REVERSAL_FIRST,
    explanation: 'Internal host failure with indeterminate commit state.',
    operatorGuidance: 'OUTCOME UNKNOWN. Trigger 0400/0420 reversal and status reconciliation prior to any retry.',
  },
});

function cleanHex(input) {
  if (typeof input !== 'string') {
    throw new TypeError('Hex input must be a string.');
  }
  return input.replace(/^0x/i, '').replace(/[\s_-]+/g, '').toUpperCase();
}

/**
 * Parses a 16-char primary or 32-char primary+secondary ISO 8583 hex bitmap.
 * @param {string} hexStr
 */
export function parseIso8583Bitmap(hexStr) {
  const normalized = cleanHex(hexStr);
  if (!/^[0-9A-F]+$/.test(normalized)) {
    throw new Error(`Invalid ISO 8583 bitmap: contains non-hex characters ("${hexStr}").`);
  }
  if (normalized.length !== 16 && normalized.length !== 32) {
    throw new Error(
      `Invalid ISO 8583 bitmap length: expected 16 (primary) or 32 (primary+secondary) hex chars, got ${normalized.length}.`,
    );
  }

  const primaryHex = normalized.slice(0, 16);
  const secondaryHex = normalized.length === 32 ? normalized.slice(16, 32) : null;

  const bits = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const nibble = parseInt(normalized[i], 16);
    bits.push((nibble >> 3) & 1, (nibble >> 2) & 1, (nibble >> 1) & 1, nibble & 1);
  }

  const hasSecondaryBitmap = bits[0] === 1;
  const secondaryBitmapMissing = hasSecondaryBitmap && secondaryHex === null;
  const maxBit = hasSecondaryBitmap && secondaryHex !== null ? 128 : 64;

  const activeFieldNumbers = [];
  const fields = [];
  for (let de = 2; de <= maxBit; de += 1) {
    if (bits[de - 1] === 1) {
      activeFieldNumbers.push(de);
      fields.push({
        de,
        name: ISO8583_FIELDS[de] ?? `Data Element ${de}`,
      });
    }
  }

  return {
    bitmapHex: normalized,
    primaryHex,
    secondaryHex,
    hasSecondaryBitmap,
    secondaryBitmapMissing,
    activeFieldNumbers,
    fields,
    fieldCount: fields.length,
  };
}

/**
 * Explains an ISO 8583 DE 39 response code with retry-safety classification.
 * @param {string|number} code
 */
export function explainIso8583ResponseCode(code) {
  if (code === null || code === undefined) {
    throw new TypeError('Response code is required.');
  }
  let raw = String(code).trim().toUpperCase();
  raw = raw.replace(/^DE\s*39\s*[:=]?\s*/i, '');
  if (/^\d$/.test(raw)) {
    raw = raw.padStart(2, '0');
  }
  if (!/^[0-9A-Z]{2}$/.test(raw)) {
    throw new Error(`Invalid ISO 8583 DE 39 response code: "${code}". Expected 2 alphanumeric characters.`);
  }

  const match = ISO8583_RESPONSE_CODES[raw];
  if (!match) {
    return {
      code: raw,
      known: false,
      name: 'Unrecognized / Private-Use Response Code',
      category: 'UNKNOWN',
      retrySafety: RETRY_SAFETY.SEND_0400_REVERSAL_FIRST,
      explanation: `DE 39 code "${raw}" is not in the standard ISO 8583:1987/1993 table or is scheme-private.`,
      operatorGuidance: 'Treat outcome as unknown; check scheme specification and reconcile/reverse before retrying.',
    };
  }

  return {
    code: raw,
    known: true,
    ...match,
  };
}

/**
 * Decodes IBM COBOL PIC S9(...) COMP-3 packed decimal hex bytes without IEEE-754 float drift.
 * @param {string} hexStr
 * @param {number} [scale=2]
 */
export function decodeComp3(hexStr, scale = 2) {
  if (!Number.isInteger(scale) || scale < 0) {
    throw new RangeError(`Scale must be a non-negative integer, got ${scale}.`);
  }
  const normalized = cleanHex(hexStr);
  if (normalized.length < 2 || normalized.length % 2 !== 0) {
    throw new Error(
      `Invalid COMP-3 hex length: expected a non-empty even number of hex chars, got ${normalized.length}.`,
    );
  }
  if (!/^[0-9A-F]+$/.test(normalized)) {
    throw new Error(`Invalid COMP-3 hex: contains non-hex characters ("${hexStr}").`);
  }

  const digitNibbles = normalized.slice(0, -1);
  const signNibble = normalized.slice(-1);

  for (let i = 0; i < digitNibbles.length; i += 1) {
    const ch = digitNibbles[i];
    if (ch < '0' || ch > '9') {
      throw new Error(
        `Invalid COMP-3 digit nibble "${ch}" at nibble index ${i}: packed decimal digits must be 0-9.`,
      );
    }
  }

  if (signNibble !== 'C' && signNibble !== 'D' && signNibble !== 'F') {
    throw new Error(
      `Invalid COMP-3 sign nibble "${signNibble}": expected C (positive), D (negative), or F (unsigned).`,
    );
  }

  const isNegative = signNibble === 'D';
  const isSigned = signNibble !== 'F';
  const sign = isNegative ? '-' : '+';

  let decimal;
  if (scale === 0) {
    const intPart = digitNibbles.replace(/^0+/, '') || '0';
    decimal = isNegative && intPart !== '0' ? `-${intPart}` : intPart;
  } else {
    const padded = digitNibbles.padStart(scale + 1, '0');
    const splitAt = padded.length - scale;
    const rawInt = padded.slice(0, splitAt);
    const fracPart = padded.slice(splitAt);
    const intPart = rawInt.replace(/^0+/, '') || '0';
    const isZero = intPart === '0' && /^0+$/.test(fracPart);
    decimal = `${isNegative && !isZero ? '-' : ''}${intPart}.${fracPart}`;
  }

  const intDigits = Math.max(0, digitNibbles.length - scale);
  const picPrefix = isSigned ? 'S' : '';
  const cobolPic =
    scale === 0
      ? `PIC ${picPrefix}9(${digitNibbles.length}) COMP-3`
      : `PIC ${picPrefix}9(${intDigits})V9(${scale}) COMP-3`;

  return {
    hex: normalized,
    byteLength: normalized.length / 2,
    signNibble,
    sign,
    isSigned,
    rawDigits: digitNibbles,
    totalDigits: digitNibbles.length,
    scale,
    decimal,
    cobolPic,
  };
}

/**
 * Encodes an exact decimal string into IBM COBOL COMP-3 packed decimal hex.
 * @param {string|number|bigint} decimalStr
 * @param {number} [totalDigits]
 * @param {boolean} [signed=true]
 */
export function encodeComp3(decimalStr, totalDigits, signed = true) {
  if (decimalStr === null || decimalStr === undefined) {
    throw new TypeError('Decimal value is required.');
  }
  const trimmed = String(decimalStr).trim();
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid decimal string "${decimalStr}". Expected optional sign and digits.`);
  }

  const signChar = match[1] ?? '+';
  const intDigits = match[2];
  const fracDigits = match[3] ?? '';
  const scale = fracDigits.length;
  const combinedDigits = `${intDigits}${fracDigits}`;
  const isAllZero = /^0+$/.test(combinedDigits);
  const isNegative = signChar === '-' && !isAllZero;

  if (isNegative && !signed) {
    throw new Error('Cannot encode a negative value as unsigned COMP-3 (signed=false).');
  }

  const targetDigits = totalDigits === undefined || totalDigits === null ? combinedDigits.length : totalDigits;
  if (!Number.isInteger(targetDigits) || targetDigits < 1) {
    throw new RangeError(`totalDigits must be a positive integer, got ${targetDigits}.`);
  }

  // Strip leading zeros only to check whether value genuinely overflows totalDigits.
  const minimalInt = intDigits.replace(/^0+/, '') || (fracDigits.length > 0 ? '' : '0');
  const significantDigits = `${minimalInt}${fracDigits}`;
  if (significantDigits.length > targetDigits) {
    throw new Error(
      `Overflow: "${trimmed}" requires at least ${significantDigits.length} digits, exceeding totalDigits=${targetDigits}.`,
    );
  }

  const byteLength = Math.ceil((targetDigits + 1) / 2);
  const storedDigits = byteLength * 2 - 1;
  const paddedDigits = significantDigits.padStart(storedDigits, '0');
  const signNibble = !signed ? 'F' : isNegative ? 'D' : 'C';
  const hex = `${paddedDigits}${signNibble}`;

  return {
    input: trimmed,
    hex,
    byteLength,
    totalDigits: targetDigits,
    storedDigits,
    scale,
    signNibble,
    signed,
  };
}

/**
 * Computes IBM Z Rolling 4-Hour Average (4HRA) peak MSU window and exact peak slice.
 * @param {number[]} hourlyMsuArray
 */
export function estimate4hraMsu(hourlyMsuArray) {
  if (!Array.isArray(hourlyMsuArray) || hourlyMsuArray.length === 0) {
    throw new Error('hourlyMsuArray must be a non-empty array of non-negative numbers.');
  }
  const values = hourlyMsuArray.map((v, idx) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) {
      throw new Error(`Invalid MSU value at index ${idx}: "${v}". Expected a finite non-negative number.`);
    }
    return n;
  });

  const windowSize = Math.min(4, values.length);
  const windows = [];
  for (let start = 0; start <= values.length - windowSize; start += 1) {
    const slice = values.slice(start, start + windowSize);
    const sum = slice.reduce((acc, x) => acc + x, 0);
    const avg = sum / windowSize;
    windows.push({
      startIndex: start,
      endIndex: start + windowSize - 1,
      hourRange: `H${start + 1}-H${start + windowSize}`,
      values: slice,
      averageMsu: Number(avg.toFixed(2)),
    });
  }

  let peakWindow = windows[0];
  for (const w of windows) {
    if (w.averageMsu > peakWindow.averageMsu) {
      peakWindow = w;
    }
  }

  const peakHourlyMsu = Math.max(...values);
  const meanHourlyMsu = Number((values.reduce((acc, x) => acc + x, 0) / values.length).toFixed(2));
  const peakToMeanRatio = meanHourlyMsu > 0 ? Number((peakWindow.averageMsu / meanHourlyMsu).toFixed(2)) : 0;

  return {
    hoursAnalyzed: values.length,
    windowSize,
    peak4hraMsu: peakWindow.averageMsu,
    peakHourlyMsu,
    meanHourlyMsu,
    peakToMeanRatio,
    peakWindow,
    windows,
  };
}

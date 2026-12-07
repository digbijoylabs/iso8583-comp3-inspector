/**
 * ISO 8583 & COBOL COMP-3 Inspector — VS Code Extension
 * Publisher: digbijoylabs | Author: Jay Thorne (Digbijoy Labs)
 * Zero external runtime dependencies — self-contained for clean `vsce package`.
 * License: MIT
 */

'use strict';

const vscode = require('vscode');

const ISO8583_FIELDS = Object.freeze({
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
  128: 'Secondary Message Authentication Code (MAC)',
});

const ISO8583_RESPONSE_CODES = Object.freeze({
  '00': { name: 'Approved or completed successfully', retrySafety: 'NEVER_RETRY', guidance: 'Commit authorization. Resending causes a duplicate charge.' },
  '01': { name: 'Refer to card issuer', retrySafety: 'CONTACT_ISSUER', guidance: 'Do not auto-retry; cardholder must contact issuer.' },
  '02': { name: 'Refer to card issuer, special condition', retrySafety: 'CONTACT_ISSUER', guidance: 'Do not auto-retry; special issuer referral required.' },
  '03': { name: 'Invalid merchant', retrySafety: 'NEVER_RETRY', guidance: 'Fix merchant MID configuration before sending again.' },
  '04': { name: 'Pick up card (no fraud)', retrySafety: 'NEVER_RETRY', guidance: 'Hard stop. Suppress stored credentials immediately.' },
  '05': { name: 'Do not honor', retrySafety: 'NEVER_RETRY', guidance: 'Generic issuer decline; do not auto-retry.' },
  '06': { name: 'Error (unspecified host error)', retrySafety: 'SEND_0400_REVERSAL_FIRST', guidance: 'Outcome unknown; emit 0400/0420 reversal before any retry.' },
  '12': { name: 'Invalid transaction', retrySafety: 'NEVER_RETRY', guidance: 'Fix MTI or DE 3 processing code before resubmitting.' },
  '13': { name: 'Invalid amount', retrySafety: 'NEVER_RETRY', guidance: 'Verify minor-unit scaling in DE 4.' },
  '14': { name: 'Invalid card number (no such number)', retrySafety: 'NEVER_RETRY', guidance: 'Request a valid card number from the customer.' },
  '15': { name: 'No such issuer', retrySafety: 'NEVER_RETRY', guidance: 'Verify BIN routing tables; do not retry.' },
  '19': { name: 'Re-enter transaction', retrySafety: 'SAFE_WITH_IDEMPOTENCY_KEY', guidance: 'Retry once with same business idempotency key and fresh STAN.' },
  '21': { name: 'No action taken', retrySafety: 'SAFE_WITH_IDEMPOTENCY_KEY', guidance: 'Reconcile state with an idempotency key before follow-up.' },
  '25': { name: 'Unable to locate record on file', retrySafety: 'NEVER_RETRY', guidance: 'Verify original RRN (DE 37) and STAN (DE 11).' },
  '30': { name: 'Format error', retrySafety: 'NEVER_RETRY', guidance: 'Fix bitmap or LLVAR/LLLVAR framing before resending.' },
  '41': { name: 'Lost card, pick up', retrySafety: 'NEVER_RETRY', guidance: 'Hard stop. Revoke tokens and never retry.' },
  '43': { name: 'Stolen card, pick up', retrySafety: 'NEVER_RETRY', guidance: 'Hard stop. Block retries and flag for fraud review.' },
  '51': { name: 'Insufficient funds', retrySafety: 'NEVER_RETRY', guidance: 'Do not immediate-retry; prompt for another payment method.' },
  '54': { name: 'Expired card', retrySafety: 'NEVER_RETRY', guidance: 'Do not retry with expired date; invoke account updater.' },
  '55': { name: 'Incorrect PIN', retrySafety: 'NEVER_RETRY', guidance: 'Do not auto-retry; repeated failures lock card (DE 39 = 75).' },
  '57': { name: 'Transaction not permitted to cardholder', retrySafety: 'NEVER_RETRY', guidance: 'Permanent policy decline for this flow.' },
  '58': { name: 'Transaction not permitted to terminal', retrySafety: 'NEVER_RETRY', guidance: 'Update terminal entitlements with acquirer.' },
  '59': { name: 'Suspected fraud', retrySafety: 'NEVER_RETRY', guidance: 'Hard decline; do not auto-retry.' },
  '61': { name: 'Exceeds withdrawal / activity amount limit', retrySafety: 'NEVER_RETRY', guidance: 'Do not auto-retry same amount.' },
  '62': { name: 'Restricted card', retrySafety: 'NEVER_RETRY', guidance: 'Permanent restriction decline.' },
  '63': { name: 'Security violation', retrySafety: 'NEVER_RETRY', guidance: 'Inspect MAC/CVV/HSM key state.' },
  '65': { name: 'Exceeds withdrawal frequency / SCA required', retrySafety: 'NEVER_RETRY', guidance: 'Step up to Strong Customer Authentication (3DS2 / chip+PIN).' },
  '68': { name: 'Response received too late (timeout)', retrySafety: 'SEND_0400_REVERSAL_FIRST', guidance: 'OUTCOME UNKNOWN. Send 0400/0420 reversal advice before any retry.' },
  '75': { name: 'Allowable number of PIN tries exceeded', retrySafety: 'CONTACT_ISSUER', guidance: 'Card PIN locked; customer must contact issuer.' },
  '91': { name: 'Issuer or switch inoperative', retrySafety: 'SEND_0400_REVERSAL_FIRST', guidance: 'OUTCOME UNKNOWN. Send 0400/0420 reversal advice before retry or failover.' },
  '92': { name: 'Destination cannot be found for routing', retrySafety: 'SAFE_WITH_IDEMPOTENCY_KEY', guidance: 'No issuer debit occurred; retry via backup route with idempotency key.' },
  '94': { name: 'Duplicate transmission', retrySafety: 'NEVER_RETRY', guidance: 'Stop retrying immediately; reconcile original authorization.' },
  '96': { name: 'System malfunction', retrySafety: 'SEND_0400_REVERSAL_FIRST', guidance: 'OUTCOME UNKNOWN. Reverse and reconcile before any retry.' },
});

function cleanHex(input) {
  return String(input || '').replace(/^0x/i, '').replace(/[\s_-]+/g, '').toUpperCase();
}

function parseIso8583Bitmap(hexStr) {
  const normalized = cleanHex(hexStr);
  if (!/^[0-9A-F]+$/.test(normalized) || (normalized.length !== 16 && normalized.length !== 32)) {
    throw new Error('Expected 16 (primary) or 32 (primary+secondary) hex characters.');
  }
  const bits = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const n = parseInt(normalized[i], 16);
    bits.push((n >> 3) & 1, (n >> 2) & 1, (n >> 1) & 1, n & 1);
  }
  const hasSecondary = bits[0] === 1;
  const maxBit = hasSecondary && normalized.length === 32 ? 128 : 64;
  const fields = [];
  for (let de = 2; de <= maxBit; de += 1) {
    if (bits[de - 1] === 1) {
      fields.push({ de, name: ISO8583_FIELDS[de] || `Data Element ${de}` });
    }
  }
  return {
    bitmapHex: normalized,
    hasSecondaryBitmap: hasSecondary,
    secondaryBitmapMissing: hasSecondary && normalized.length === 16,
    fields,
  };
}

function decodeComp3(hexStr, scale = 2) {
  const normalized = cleanHex(hexStr);
  if (normalized.length < 2 || normalized.length % 2 !== 0 || !/^[0-9A-F]+$/.test(normalized)) {
    throw new Error('Expected a non-empty even-length hex string.');
  }
  const digits = normalized.slice(0, -1);
  const signNibble = normalized.slice(-1);
  for (let i = 0; i < digits.length; i += 1) {
    if (digits[i] < '0' || digits[i] > '9') {
      throw new Error(`Invalid COMP-3 digit nibble "${digits[i]}" at index ${i}.`);
    }
  }
  if (signNibble !== 'C' && signNibble !== 'D' && signNibble !== 'F') {
    throw new Error(`Invalid COMP-3 sign nibble "${signNibble}" (expected C, D, or F).`);
  }
  const isNegative = signNibble === 'D';
  const padded = scale === 0 ? digits : digits.padStart(scale + 1, '0');
  let decimal;
  if (scale === 0) {
    const intPart = padded.replace(/^0+/, '') || '0';
    decimal = isNegative && intPart !== '0' ? `-${intPart}` : intPart;
  } else {
    const intPart = padded.slice(0, padded.length - scale).replace(/^0+/, '') || '0';
    const fracPart = padded.slice(padded.length - scale);
    const isZero = intPart === '0' && /^0+$/.test(fracPart);
    decimal = `${isNegative && !isZero ? '-' : ''}${intPart}.${fracPart}`;
  }
  return {
    hex: normalized,
    signNibble,
    decimal,
    rawInteger: `${isNegative && digits.replace(/^0+/, '') ? '-' : ''}${digits.replace(/^0+/, '') || '0'}`,
  };
}

function explainIso8583ResponseCode(rawInput) {
  let code = String(rawInput || '').trim().toUpperCase().replace(/^DE\s*39\s*[:=]?\s*/i, '');
  if (/^\d$/.test(code)) code = code.padStart(2, '0');
  if (!/^[0-9A-Z]{2}$/.test(code)) {
    throw new Error(`Invalid DE 39 code "${rawInput}".`);
  }
  const info = ISO8583_RESPONSE_CODES[code];
  if (!info) {
    return {
      code,
      name: 'Unrecognized / Private-Use Response Code',
      retrySafety: 'SEND_0400_REVERSAL_FIRST',
      guidance: 'Treat outcome as unknown; consult scheme guide and reconcile before retrying.',
    };
  }
  return { code, ...info };
}

function getSelectedText() {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) return '';
  return editor.document.getText(editor.selection).trim();
}

function activate(context) {
  const output = vscode.window.createOutputChannel('ISO 8583 & COMP-3 Inspector');

  const decodeCmd = vscode.commands.registerCommand('paymentInspector.decodeComp3Selection', async () => {
    const initial = getSelectedText();
    const hexInput = initial || (await vscode.window.showInputBox({
      prompt: 'Enter COBOL COMP-3 packed decimal hex bytes (e.g., 0012345C or 00042000D)',
      placeHolder: '0012345C',
    }));
    if (!hexInput) return;

    const scaleInput = await vscode.window.showInputBox({
      prompt: 'Implied decimal scale (default 2 for currency cents)',
      value: '2',
    });
    if (scaleInput === undefined) return;
    const scale = Number.parseInt(scaleInput, 10);
    if (!Number.isInteger(scale) || scale < 0) {
      vscode.window.showErrorMessage('Scale must be a non-negative integer.');
      return;
    }

    try {
      const res = decodeComp3(hexInput, scale);
      output.appendLine(`[COMP-3] ${res.hex} (scale=${scale}, sign=${res.signNibble}) => ${res.decimal}`);
      output.show(true);
      vscode.window.showInformationMessage(`COMP-3 ${res.hex} => ${res.decimal} (sign ${res.signNibble})`);
    } catch (err) {
      vscode.window.showErrorMessage(`COMP-3 decode failed: ${err.message}`);
    }
  });

  const bitmapCmd = vscode.commands.registerCommand('paymentInspector.parseIso8583Bitmap', async () => {
    const initial = getSelectedText();
    const hexInput = initial || (await vscode.window.showInputBox({
      prompt: 'Enter 16-char (primary) or 32-char (primary+secondary) ISO 8583 hex bitmap',
      placeHolder: '723000010A800000',
    }));
    if (!hexInput) return;

    try {
      const res = parseIso8583Bitmap(hexInput);
      output.appendLine(`[ISO 8583 Bitmap] ${res.bitmapHex} (${res.fields.length} active fields)`);
      if (res.secondaryBitmapMissing) {
        output.appendLine('  WARNING: Bit 1 is set, indicating a secondary bitmap (DE 65-128) is expected.');
      }
      for (const f of res.fields) {
        output.appendLine(`  DE ${String(f.de).padStart(3, ' ')} : ${f.name}`);
      }
      output.show(true);
      const summary = res.fields.map((f) => `DE${f.de}`).join(', ');
      vscode.window.showInformationMessage(`ISO 8583 Active Fields (${res.fields.length}): ${summary}`);
    } catch (err) {
      vscode.window.showErrorMessage(`ISO 8583 bitmap parse failed: ${err.message}`);
    }
  });

  const codeCmd = vscode.commands.registerCommand('paymentInspector.lookupIso8583Code', async () => {
    const initial = getSelectedText();
    const codeInput = initial || (await vscode.window.showInputBox({
      prompt: 'Enter ISO 8583 DE 39 response code (e.g., 00, 05, 68, 91, 94)',
      placeHolder: '91',
    }));
    if (!codeInput) return;

    try {
      const res = explainIso8583ResponseCode(codeInput);
      output.appendLine(`[ISO 8583 DE 39 = ${res.code}] ${res.name} | Retry Safety: ${res.retrySafety}`);
      output.appendLine(`  Guidance: ${res.guidance}`);
      output.show(true);
      vscode.window.showInformationMessage(`DE 39 = ${res.code} (${res.name}) — ${res.retrySafety}`);
    } catch (err) {
      vscode.window.showErrorMessage(`DE 39 lookup failed: ${err.message}`);
    }
  });

  const hoverProvider = vscode.languages.registerHoverProvider(
    [{ scheme: 'file' }, { scheme: 'untitled' }],
    {
      provideHover(document, position) {
        const line = document.lineAt(position.line).text;
        const wordRange = document.getWordRangeAtPosition(position, /(?:DE\s*39[:=][0-9A-Za-z]{2}|COMP-?3[:=][0-9A-Fa-f]+|BITMAP[:=][0-9A-Fa-f]{16,32}|[0-9]{3,31}[CDFcdf])/);
        if (!wordRange) return null;
        const token = document.getText(wordRange);

        const de39Match = /^DE\s*39[:=]([0-9A-Za-z]{2})$/i.exec(token);
        if (de39Match) {
          const info = explainIso8583ResponseCode(de39Match[1]);
          const md = new vscode.MarkdownString();
          md.appendMarkdown(`**ISO 8583 DE 39 = \`${info.code}\` — ${info.name}**\n\n`);
          md.appendMarkdown(`- **Retry Safety:** \`${info.retrySafety}\`\n`);
          md.appendMarkdown(`- **Guidance:** ${info.guidance}\n`);
          return new vscode.Hover(md, wordRange);
        }

        const bitmapMatch = /^BITMAP[:=]([0-9A-Fa-f]{16}|[0-9A-Fa-f]{32})$/i.exec(token);
        if (bitmapMatch) {
          try {
            const parsed = parseIso8583Bitmap(bitmapMatch[1]);
            const md = new vscode.MarkdownString();
            md.appendMarkdown(`**ISO 8583 Bitmap** (\`${parsed.fields.length}\` fields)\n\n`);
            parsed.fields.slice(0, 12).forEach((f) => {
              md.appendMarkdown(`- \`DE ${f.de}\`: ${f.name}\n`);
            });
            if (parsed.fields.length > 12) {
              md.appendMarkdown(`- _...and ${parsed.fields.length - 12} more fields_\n`);
            }
            return new vscode.Hover(md, wordRange);
          } catch {
            return null;
          }
        }

        const comp3Labeled = /^COMP-?3[:=]([0-9A-Fa-f]+)$/i.exec(token);
        const comp3Raw = !comp3Labeled && /COMP-?3/i.test(line) && /^[0-9]+[CDFcdf]$/.test(token) && token.length % 2 === 0
          ? token
          : null;
        const hexCandidate = comp3Labeled ? comp3Labeled[1] : comp3Raw;
        if (hexCandidate) {
          try {
            const dec2 = decodeComp3(hexCandidate, 2);
            const md = new vscode.MarkdownString();
            md.appendMarkdown(`**COBOL COMP-3 Packed Decimal** (\`${dec2.hex}\`)\n\n`);
            md.appendMarkdown(`- **Scale 2 (Currency):** \`${dec2.decimal}\`\n`);
            md.appendMarkdown(`- **Scale 0 (Integer):** \`${dec2.rawInteger}\`\n`);
            md.appendMarkdown(`- **Sign Nibble:** \`${dec2.signNibble}\`\n`);
            return new vscode.Hover(md, wordRange);
          } catch {
            return null;
          }
        }

        return null;
      },
    },
  );

  context.subscriptions.push(output, decodeCmd, bitmapCmd, codeCmd, hoverProvider);
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  parseIso8583Bitmap,
  decodeComp3,
  explainIso8583ResponseCode,
};

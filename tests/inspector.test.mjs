import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ISO8583_RESPONSE_CODES,
  RETRY_SAFETY,
  decodeComp3,
  encodeComp3,
  estimate4hraMsu,
  explainIso8583ResponseCode,
  parseIso8583Bitmap,
} from '../core/inspector.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const CLI_PATH = join(REPO_ROOT, 'cli', 'bin.mjs');

function runCli(args) {
  return execFileSync(process.execPath, [CLI_PATH, ...args], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
  });
}

test('parseIso8583Bitmap decodes primary 16-char hex bitmap accurately', () => {
  // 0x723000010A800000 => DE 2,3,4,7,11,12,32,37,39,41
  const res = parseIso8583Bitmap('723000010A800000');
  assert.equal(res.hasSecondaryBitmap, false);
  assert.equal(res.secondaryBitmapMissing, false);
  assert.deepEqual(res.activeFieldNumbers, [2, 3, 4, 7, 11, 12, 32, 37, 39, 41]);
  assert.equal(res.fieldCount, 10);

  const byDe = Object.fromEntries(res.fields.map((f) => [f.de, f.name]));
  assert.equal(byDe[2], 'Primary Account Number (PAN)');
  assert.equal(byDe[3], 'Processing Code');
  assert.equal(byDe[4], 'Amount, Transaction');
  assert.equal(byDe[11], 'Systems Trace Audit Number (STAN)');
  assert.equal(byDe[37], 'Retrieval Reference Number (RRN)');
  assert.equal(byDe[39], 'Response Code');
  assert.equal(byDe[41], 'Card Acceptor Terminal Identification');
});

test('parseIso8583Bitmap decodes 32-char primary+secondary bitmap when bit 1 is set', () => {
  // Secondary bitmap setting DE 70, DE 90, DE 100, DE 128
  const secBits = (1n << 58n) | (1n << 38n) | (1n << 28n) | 1n;
  const secHex = secBits.toString(16).toUpperCase().padStart(16, '0');
  const res = parseIso8583Bitmap(`F23000010A800000${secHex}`);

  assert.equal(res.hasSecondaryBitmap, true);
  assert.equal(res.secondaryBitmapMissing, false);
  for (const de of [2, 3, 4, 7, 11, 12, 32, 37, 39, 41, 70, 90, 100, 128]) {
    assert.ok(res.activeFieldNumbers.includes(de), `Expected DE ${de} to be active`);
  }
  const byDe = Object.fromEntries(res.fields.map((f) => [f.de, f.name]));
  assert.equal(byDe[70], 'Network Management Information Code');
  assert.equal(byDe[90], 'Original Data Elements');
  assert.equal(byDe[128], 'Secondary Message Authentication Code (MAC)');
});

test('parseIso8583Bitmap flags missing secondary bitmap when bit 1 is set on 16-char input', () => {
  const res = parseIso8583Bitmap('F23000010A800000');
  assert.equal(res.hasSecondaryBitmap, true);
  assert.equal(res.secondaryBitmapMissing, true);
  assert.equal(res.activeFieldNumbers.every((de) => de <= 64), true);
});

test('parseIso8583Bitmap rejects invalid lengths and non-hex characters', () => {
  assert.throws(() => parseIso8583Bitmap('7230'), /length/i);
  assert.throws(() => parseIso8583Bitmap('ZZZZ000000000000'), /non-hex/i);
});

test('explainIso8583ResponseCode covers 30+ critical codes with strict retry-safety classes', () => {
  assert.ok(Object.keys(ISO8583_RESPONSE_CODES).length >= 30);

  assert.equal(explainIso8583ResponseCode('00').retrySafety, RETRY_SAFETY.NEVER_RETRY);
  assert.equal(explainIso8583ResponseCode('01').retrySafety, RETRY_SAFETY.CONTACT_ISSUER);
  assert.equal(explainIso8583ResponseCode('04').retrySafety, RETRY_SAFETY.NEVER_RETRY);
  assert.equal(explainIso8583ResponseCode('05').retrySafety, RETRY_SAFETY.NEVER_RETRY);
  assert.equal(explainIso8583ResponseCode('51').retrySafety, RETRY_SAFETY.NEVER_RETRY);
  assert.equal(explainIso8583ResponseCode('68').retrySafety, RETRY_SAFETY.SEND_0400_REVERSAL_FIRST);
  assert.equal(explainIso8583ResponseCode('91').retrySafety, RETRY_SAFETY.SEND_0400_REVERSAL_FIRST);
  assert.equal(explainIso8583ResponseCode('92').retrySafety, RETRY_SAFETY.SAFE_WITH_IDEMPOTENCY_KEY);
  assert.equal(explainIso8583ResponseCode('94').retrySafety, RETRY_SAFETY.NEVER_RETRY);
  assert.equal(explainIso8583ResponseCode('96').retrySafety, RETRY_SAFETY.SEND_0400_REVERSAL_FIRST);

  // Prefix normalization and fail-safe unknown code
  assert.equal(explainIso8583ResponseCode('DE39:91').code, '91');
  const unknown = explainIso8583ResponseCode('Z9');
  assert.equal(unknown.known, false);
  assert.equal(unknown.retrySafety, RETRY_SAFETY.SEND_0400_REVERSAL_FIRST);
});

test('decodeComp3 decodes positive C, negative D, unsigned F, and 25+ digit exact decimals without float drift', () => {
  const pos = decodeComp3('0012345C', 2);
  assert.equal(pos.decimal, '123.45');
  assert.equal(pos.signNibble, 'C');
  assert.equal(pos.isSigned, true);

  const neg = decodeComp3('0012345D', 2);
  assert.equal(neg.decimal, '-123.45');
  assert.equal(neg.signNibble, 'D');

  const unsigned = decodeComp3('0000099F', 2);
  assert.equal(unsigned.decimal, '0.99');
  assert.equal(unsigned.isSigned, false);

  const zeroNeg = decodeComp3('0000000D', 2);
  assert.equal(zeroNeg.decimal, '0.00');

  // Precision far beyond IEEE-754 float64 (Number.MAX_SAFE_INTEGER = 9007199254740991)
  const huge = decodeComp3('9999999999999999999999912C', 2);
  assert.equal(huge.decimal, '99999999999999999999999.12');

  const intMode = decodeComp3('00420C', 0);
  assert.equal(intMode.decimal, '420');
});

test('decodeComp3 rejects invalid digit nibbles (A-F) and invalid sign nibbles', () => {
  assert.throws(() => decodeComp3('001A345C', 2), /digit nibble/i);
  assert.throws(() => decodeComp3('0012345B', 2), /sign nibble/i);
  assert.throws(() => decodeComp3('00123', 2), /even/i);
  assert.throws(() => decodeComp3('0012345C', -1), /non-negative/i);
});

test('encodeComp3 round-trips signed, negative, and unsigned decimals and guards overflow', () => {
  const neg = encodeComp3('-123.45', 7, true);
  assert.equal(neg.hex, '0012345D');
  assert.equal(neg.byteLength, 4);
  assert.equal(decodeComp3(neg.hex, 2).decimal, '-123.45');

  const pos = encodeComp3('123.45', 7, true);
  assert.equal(pos.hex, '0012345C');

  const uns = encodeComp3('42.00', 5, false);
  assert.equal(uns.hex, '04200F');
  assert.equal(decodeComp3(uns.hex, 2).decimal, '42.00');

  assert.throws(() => encodeComp3('-5.00', 5, false), /unsigned/i);
  assert.throws(() => encodeComp3('123456.78', 5, true), /overflow/i);
});

test('estimate4hraMsu computes IBM Z Rolling 4-Hour Average peak window accurately', () => {
  const hourly = [100, 120, 200, 300, 320, 280, 140, 110];
  const res = estimate4hraMsu(hourly);

  assert.equal(res.hoursAnalyzed, 8);
  assert.equal(res.windowSize, 4);
  assert.equal(res.peak4hraMsu, 275);
  assert.equal(res.peakWindow.startIndex, 2);
  assert.equal(res.peakWindow.endIndex, 5);
  assert.equal(res.peakWindow.hourRange, 'H3-H6');
  assert.deepEqual(res.peakWindow.values, [200, 300, 320, 280]);
  assert.equal(res.windows.length, 5);

  const short = estimate4hraMsu([80, 100]);
  assert.equal(short.windowSize, 2);
  assert.equal(short.peak4hraMsu, 90);

  assert.throws(() => estimate4hraMsu([]), /non-empty/i);
  assert.throws(() => estimate4hraMsu([10, -5, 20]), /non-negative/i);
});

test('CLI executes all five commands and emits valid JSON with --json', () => {
  const bmJson = JSON.parse(runCli(['bitmap', '723000010A800000', '--json']));
  assert.deepEqual(bmJson.activeFieldNumbers, [2, 3, 4, 7, 11, 12, 32, 37, 39, 41]);

  const codeJson = JSON.parse(runCli(['code', '91', '--json']));
  assert.equal(codeJson.retrySafety, 'SEND_0400_REVERSAL_FIRST');

  const decJson = JSON.parse(runCli(['comp3-decode', '0012345D', '--scale', '2', '--json']));
  assert.equal(decJson.decimal, '-123.45');

  const encJson = JSON.parse(runCli(['comp3-encode', '-123.45', '--digits', '7', '--json']));
  assert.equal(encJson.hex, '0012345D');

  const msuJson = JSON.parse(runCli(['msu', '100,120,200,300,320,280,140,110', '--json']));
  assert.equal(msuJson.peak4hraMsu, 275);
});

test('VS Code extension manifest declares publisher, 3 commands, and zero runtime dependencies', () => {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'vscode-extension', 'package.json'), 'utf8'));
  assert.equal(pkg.publisher, 'digbijoylabs');
  assert.equal(pkg.name, 'iso8583-comp3-inspector');
  const cmds = pkg.contributes.commands.map((c) => c.command);
  assert.deepEqual(cmds, [
    'paymentInspector.decodeComp3Selection',
    'paymentInspector.parseIso8583Bitmap',
    'paymentInspector.lookupIso8583Code',
  ]);
  assert.equal(pkg.dependencies, undefined);
});

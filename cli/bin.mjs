#!/usr/bin/env node
/**
 * @digbijoylabs/payment-inspector CLI
 * Zero-dependency command-line tool for ISO 8583, COBOL COMP-3, and IBM Z 4HRA MSU.
 *
 * Author: Jay Thorne (Digbijoy Labs)
 * License: MIT
 */

import {
  decodeComp3,
  encodeComp3,
  estimate4hraMsu,
  explainIso8583ResponseCode,
  parseIso8583Bitmap,
} from '../core/inspector.mjs';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`payment-inspector v${VERSION} — ISO 8583, COBOL COMP-3 & IBM Z 4HRA Inspector
Author: Jay Thorne (Digbijoy Labs) | https://digbijoylabs.com/

Usage:
  payment-inspector bitmap <hex> [--json]
  payment-inspector code <DE39> [--json]
  payment-inspector comp3-decode <hex> [--scale N] [--json]
  payment-inspector comp3-encode <decimal> [--digits N] [--unsigned] [--json]
  payment-inspector msu <comma-separated-hourly-values> [--json]

Options:
  --json       Emit machine-readable JSON output
  --scale N    Implied decimal places for comp3-decode (default: 2)
  --digits N   Total digit count for comp3-encode
  --unsigned   Use unsigned sign nibble F instead of C/D for comp3-encode
  -h, --help   Show this help message
  -v, --version Show version`);
}

function getFlagValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1) {
    if (idx + 1 >= args.length) {
      throw new Error(`Missing value after ${flag}`);
    }
    return args[idx + 1];
  }
  const prefixed = args.find((a) => a.startsWith(`${flag}=`));
  if (prefixed) {
    return prefixed.slice(flag.length + 1);
  }
  return undefined;
}

function getPositionalArgs(args) {
  const positionals = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--scale' || a === '--digits') {
      i += 1;
      continue;
    }
    if (a.startsWith('--')) continue;
    positionals.push(a);
  }
  return positionals;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
    printHelp();
    process.exit(0);
  }
  if (argv.includes('-v') || argv.includes('--version')) {
    console.log(VERSION);
    process.exit(0);
  }

  const command = argv[0];
  const rest = argv.slice(1);
  const asJson = rest.includes('--json');
  const positionals = getPositionalArgs(rest);

  try {
    if (command === 'bitmap') {
      const hex = positionals[0];
      if (!hex) throw new Error('Usage: payment-inspector bitmap <hex> [--json]');
      const res = parseIso8583Bitmap(hex);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`ISO 8583 Bitmap: ${res.bitmapHex}`);
        console.log(`Secondary Bitmap Present: ${res.hasSecondaryBitmap ? (res.secondaryBitmapMissing ? 'BIT 1 SET (SECONDARY MISSING)' : 'YES') : 'NO'}`);
        console.log(`Active Data Elements (${res.fieldCount}):`);
        for (const f of res.fields) {
          console.log(`  DE ${String(f.de).padStart(3, ' ')} : ${f.name}`);
        }
      }
      return;
    }

    if (command === 'code') {
      const code = positionals[0];
      if (!code) throw new Error('Usage: payment-inspector code <DE39> [--json]');
      const res = explainIso8583ResponseCode(code);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`ISO 8583 DE 39 = ${res.code} — ${res.name}`);
        console.log(`Category      : ${res.category}`);
        console.log(`Retry Safety  : ${res.retrySafety}`);
        console.log(`Explanation   : ${res.explanation}`);
        console.log(`Guidance      : ${res.operatorGuidance}`);
      }
      return;
    }

    if (command === 'comp3-decode') {
      const hex = positionals[0];
      if (!hex) throw new Error('Usage: payment-inspector comp3-decode <hex> [--scale N] [--json]');
      const scaleRaw = getFlagValue(rest, '--scale');
      const scale = scaleRaw === undefined ? 2 : Number(scaleRaw);
      const res = decodeComp3(hex, scale);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`COBOL COMP-3 Hex : ${res.hex} (${res.byteLength} bytes, sign=${res.signNibble})`);
        console.log(`Exact Decimal    : ${res.decimal}`);
        console.log(`COBOL Picture    : ${res.cobolPic}`);
      }
      return;
    }

    if (command === 'comp3-encode') {
      const val = positionals[0];
      if (!val) throw new Error('Usage: payment-inspector comp3-encode <decimal> [--digits N] [--unsigned] [--json]');
      const digitsRaw = getFlagValue(rest, '--digits');
      const totalDigits = digitsRaw === undefined ? undefined : Number(digitsRaw);
      const signed = !rest.includes('--unsigned');
      const res = encodeComp3(val, totalDigits, signed);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`Decimal Input : ${res.input}`);
        console.log(`COMP-3 Hex    : ${res.hex} (${res.byteLength} bytes, sign=${res.signNibble})`);
      }
      return;
    }

    if (command === 'msu') {
      const raw = positionals[0];
      if (!raw) throw new Error('Usage: payment-inspector msu <comma-separated-hourly-values> [--json]');
      const arr = raw.split(',').map((s) => Number(s.trim()));
      const res = estimate4hraMsu(arr);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`IBM Z Rolling 4-Hour Average (4HRA) MSU Analysis (${res.hoursAnalyzed} hours)`);
        console.log(`Peak 4HRA MSU     : ${res.peak4hraMsu} MSU (${res.peakWindow.hourRange}, slice=[${res.peakWindow.values.join(', ')}])`);
        console.log(`Peak Hourly MSU   : ${res.peakHourlyMsu} MSU`);
        console.log(`Mean Hourly MSU   : ${res.meanHourlyMsu} MSU (Peak/Mean ratio: ${res.peakToMeanRatio}x)`);
      }
      return;
    }

    throw new Error(`Unknown command "${command}". Run "payment-inspector --help" for usage.`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();

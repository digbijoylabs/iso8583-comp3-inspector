# ISO 8583 & COBOL COMP-3 Inspector

> **1-Click Downloads (1.0.0):** [VS Code .vsix Extension](https://github.com/digbijoylabs/iso8583-comp3-inspector/releases/download/v1.0.0/iso8583-comp3-inspector-1.0.0.vsix) · [Node CLI .tgz](https://github.com/digbijoylabs/iso8583-comp3-inspector/releases/download/v1.0.0/digbijoylabs-payment-inspector-1.0.0.tgz) · [Free Payments & Mainframe Debug Manual](https://github.com/digbijoylabs/iso8583-comp3-inspector/releases/tag/v1.0.0)


**Zero-dependency payment rail & mainframe inspection toolkit** — Node.js ESM library & CLI (`@digbijoylabs/payment-inspector`), Python PyPI package (`digbijoy-payment-inspector`), and VS Code extension (`digbijoylabs.iso8583-comp3-inspector`).

**Author:** Jay Thorne — Digbijoy Labs (`contact@digbijoylabs.com`)  
**Reference Hub:** https://digbijoylabs.com/  
**Companion Field Manuals:**
- *The Physics of Payments* — ISO 8583, ISO 20022, UPI, Pix, FedNow, and timeout/reversal state machines
- *The Iron–Silicon Bridge* — Mainframe modernization, COBOL `COMP-3` decimal precision, CICS/VSAM boundaries, and IBM Z 4HRA MSU economics

---

## Capabilities

1. **ISO 8583 Hex Bitmap Parser (`parseIso8583Bitmap`)** — Decodes 16-char primary and 32-char primary+secondary ISO 8583:1987/1993 bitmaps into active Data Elements (DE 2–128) with canonical field names.
2. **ISO 8583 DE 39 Response Code & Retry-Safety Inspector (`explainIso8583ResponseCode`)** — Covers 33 critical response codes (`00`, `01`, `04`, `05`, `12`, `13`, `14`, `30`, `41`, `43`, `51`, `54`, `55`, `57`, `58`, `59`, `61`, `65`, `68`, `91`, `92`, `94`, `96`, etc.) classified into four explicit operational retry postures:
   - `NEVER_RETRY`
   - `SAFE_WITH_IDEMPOTENCY_KEY`
   - `SEND_0400_REVERSAL_FIRST`
   - `CONTACT_ISSUER`
3. **IBM COBOL `COMP-3` Packed Decimal Codec (`decodeComp3` / `encodeComp3`)** — Exact arbitrary-precision string (JS) and `decimal.Decimal` (Python) conversion with zero IEEE-754 floating-point drift. Strictly validates digit nibbles (`0–9`) and sign nibbles (`C` positive, `D` negative, `F` unsigned).
4. **IBM Z Rolling 4-Hour Average (4HRA) MSU Estimator (`estimate4hraMsu`)** — Computes the exact 4-hour sliding window peak MSU slice governing IBM Z sub-capacity MLC software billing.

---

## Quick Start

### Node.js CLI & Library (Node.js ≥ 20, Zero Dependencies)

```bash
# Parse an ISO 8583 primary hex bitmap
node cli/bin.mjs bitmap 723000010A800000

# Inspect DE 39 = 91 (Issuer or switch inoperative) with retry-safety rule
node cli/bin.mjs code 91 --json

# Decode IBM COBOL PIC S9(5)V99 COMP-3 packed decimal hex
node cli/bin.mjs comp3-decode 0012345D --scale 2

# Encode exact decimal string back to COMP-3 hex
node cli/bin.mjs comp3-encode -123.45 --digits 7

# Compute IBM Z Rolling 4-Hour Average (4HRA) MSU peak slice
node cli/bin.mjs msu 100,120,200,300,320,280,140,110

# Run full test suite
npm test
```

### Python Package (`python-pkg/`, Python ≥ 3.10, Zero Dependencies)

```bash
python -m unittest discover -s python-pkg/tests -v
```

### VS Code Extension (`vscode-extension/`)

- Publisher: `digbijoylabs`
- Name: `iso8583-comp3-inspector`
- Commands: `paymentInspector.decodeComp3Selection`, `paymentInspector.parseIso8583Bitmap`, `paymentInspector.lookupIso8583Code`
- Hover Provider: Instant inline tooltips for `DE39:91`, `COMP-3:0012345D`, and `BITMAP:...` tokens.

---

## Citation

See [`CITATION.cff`](./CITATION.cff) or cite:

> Thorne, J. (2026). *ISO 8583 & COBOL COMP-3 Inspector*. Digbijoy Labs. https://digbijoylabs.com/

## License

MIT © Digbijoy Labs

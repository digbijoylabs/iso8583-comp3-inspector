# ISO 8583 & COBOL COMP-3 Inspector (VS Code Extension)

**Author:** Jay Thorne — Digbijoy Labs (`contact@digbijoylabs.com`)  
**Homepage:** https://digbijoylabs.com/  
**Repository:** https://github.com/digbijoylabs/iso8583-comp3-inspector

Instant, zero-dependency payment rail and mainframe inspection directly inside VS Code.

## Features

- **Commands (Command Palette):**
  - `ISO 8583 / COMP-3: Decode Selected COBOL COMP-3 Hex` (`paymentInspector.decodeComp3Selection`)
  - `ISO 8583 / COMP-3: Parse ISO 8583 Hex Bitmap` (`paymentInspector.parseIso8583Bitmap`)
  - `ISO 8583 / COMP-3: Lookup ISO 8583 DE 39 Response Code` (`paymentInspector.lookupIso8583Code`)
- **Live Hover Inspection:**
  - Hover over `DE39:91`, `DE39:68`, `DE39:05`, etc. to see canonical ISO 8583 meanings and retry-safety rules (`SEND_0400_REVERSAL_FIRST`, `NEVER_RETRY`, `SAFE_WITH_IDEMPOTENCY_KEY`, `CONTACT_ISSUER`).
  - Hover over `COMP-3:0012345C` (or packed-decimal hex tokens on lines referencing `COMP-3`) to decode exact decimals without IEEE-754 float drift.
  - Hover over `BITMAP:723000010A800000` to inspect active ISO 8583 Data Elements.

## Packaging Locally

```bash
npx @vscode/vsce package
```

## Companion Reference Manuals

- *The Physics of Payments* — Jay Thorne (Digbijoy Labs)
- *The Iron–Silicon Bridge* — Jay Thorne (Digbijoy Labs)

## License

MIT © Digbijoy Labs

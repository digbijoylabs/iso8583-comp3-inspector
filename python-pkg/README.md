# digbijoy-payment-inspector

Zero-dependency Python library and CLI for inspecting **ISO 8583** bitmaps & DE 39 response codes, encoding/decoding **IBM COBOL `COMP-3`** packed decimals using `decimal.Decimal` (zero IEEE-754 float drift), and estimating **IBM Z Rolling 4-Hour Average (4HRA) MSU** peaks.

**Author:** Jay Thorne — Digbijoy Labs (`contact@digbijoylabs.com`)  
**Homepage:** https://digbijoylabs.com/  
**Repository:** https://github.com/digbijoylabs/iso8583-comp3-inspector

## Quick Start

```python
from digbijoy_payment_inspector import (
    parse_iso8583_bitmap,
    explain_iso8583_response_code,
    decode_comp3,
    encode_comp3,
    estimate_4hra_msu,
)

print(parse_iso8583_bitmap("723000010A800000")["active_field_numbers"])
print(explain_iso8583_response_code("91")["retry_safety"])
print(decode_comp3("0012345C", scale=2)["decimal"])  # Decimal('123.45')
print(encode_comp3("-123.45", total_digits=7)["hex"])  # '0012345D'
print(estimate_4hra_msu([120, 140, 260, 310, 290, 280, 150])["peak_4hra_msu"])
```

## CLI

```bash
payment-inspector bitmap 723000010A800000
payment-inspector code 91 --json
payment-inspector comp3-decode 0012345C --scale 2
payment-inspector comp3-encode -123.45 --digits 7
payment-inspector msu 120,140,260,310,290,280,150
```

## License

MIT © Digbijoy Labs

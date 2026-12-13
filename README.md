# J&T Express — Warehouse Order Converter

A static, 100% browser-side web application that converts **J&T VIP** (English, Arabic, Chinese) and **JMS** order sheets into the warehouse outbound import sheet (`出库单导入`), with one row per SKU and quantity.

- **Zero backend / zero uploads**: all `.xlsx` reading, parsing, validation, and exporting happen locally in the browser.
- **Zero CDN dependencies**: Tailwind CSS is precompiled to `dist/styles.css` and ExcelJS / SheetJS are vendored under `vendor/`.
- **Ready for GitHub Pages**: deploy directly from `main` via `.github/workflows/deploy.yml` (or serve the repository root as static files).

> **Full Documentation:** See [`DOCUMENTATION.md`](./DOCUMENTATION.md) for the complete operational and technical guide (workflow, SKU parsing rules, validation/error recovery, editable review table, customer catalog management, and export details).

## Quick Start

Serve the repository folder over HTTP (required so browser ES modules and `fetch()` can load `config/`, `data/`, and `template/`):

```bash
# Example with Node
npx serve .
# Or Python
python -m http.server 8080
```

Then open `http://localhost:8080`.

### Development Scripts

```bash
npm install
npm run build:css   # Recompile dist/styles.css with Tailwind CLI
npm run watch:css   # Watch CSS changes during development
```

## How to Maintain `data/customers.json`

Customers, SKUs, aliases, and ignored digital-service names are stored in `data/customers.json`.

### Option A: Use the Web App (Recommended)
1. Upload an orders sheet in the app.
2. If unknown SKUs appear, click **Add to Customer (Session)** (or **Copy as JSON**), or add a new customer via **+ New Customer**.
3. Click **customers.json** in the top bar (or inside the SKU panel) to download the merged `customers.json`.
4. Replace `data/customers.json` in this repository and commit & push to GitHub.

### Option B: Edit `data/customers.json` Directly

```json
{
  "customers": [
    {
      "code": "EG01-EG021",
      "name": "Fayroz",
      "skus": [
        { "sku": "Tb-6000", "label": "6000 Sentences Book", "aliases": [] },
        { "sku": "Tb-Accent", "label": "Accent Kit", "aliases": ["Tb-Accentbox"] }
      ],
      "ignoredNames": ["تقييم النطق بالذكاء الاصطناعي"],
      "nameToSku": { "Accent Kit": "Tb-Accent" }
    }
  ]
}
```

- **`code`**: Maps to the `Shipper Code` column in the warehouse output sheet.
- **`skus[].aliases`**: Alternative codes sent by merchants that automatically normalize to the canonical warehouse `sku`.
- **`ignoredNames`**: Non-physical / digital items with empty SKUs to skip silently instead of flagging as errors.
- **`nameToSku`**: Optional fallback mapping when an item has a known product name but an empty SKU code.

## Adding New Header Variants

Edit `config/headers.json` to add new language or column header variants for `waybill`, `pickup`, or `remarks` without modifying JavaScript code. Header matching is always exact (after Unicode/punctuation normalization) so lookalike columns like `Customer's pickup number` are never misidentified.

## Brand Logo

The header icon and favicon use `./logo.png`. To update the logo, replace `logo.png` in the project root (and optionally tune brand colors in `tailwind.config.js`, then run `npm run build:css`).

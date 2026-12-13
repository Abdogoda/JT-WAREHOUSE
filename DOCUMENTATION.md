# J&T Express — Warehouse Order Converter Documentation

Comprehensive technical and operational guide for the **J&T Express Warehouse Order Converter** — a 100% browser-side web application that transforms raw **J&T VIP** and **JMS** order exports into ready-to-import **WMS Warehouse Outbound Import Sheets (`出库单导入`)**.

---

## Table of Contents

1. [What This Tool Is & Why It Exists](#1-what-this-tool-is--why-it-exists)
2. [Key Features](#2-key-features)
3. [Step-by-Step User Workflow](#3-step-by-step-user-workflow)
4. [System Architecture & Data Flow](#4-system-architecture--data-flow)
5. [Workbook Reading & Header Detection](#5-workbook-reading--header-detection)
6. [SKU & Quantity Parsing Rules](#6-sku--quantity-parsing-rules)
7. [Validation, Error Recovery & Editable Review Table](#7-validation-error-recovery--editable-review-table)
8. [Customer Catalog Management (`customers.json`)](#8-customer-catalog-management-customersjson)
9. [Warehouse Excel Export & Template Settings](#9-warehouse-excel-export--template-settings)
10. [Browser Storage (`localStorage`) Reference](#10-browser-storage-localstorage-reference)
11. [Project Structure, Development & Deployment](#11-project-structure-development--deployment)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. What This Tool Is & Why It Exists

### The Operational Problem
Orders exported from **J&T VIP** (English, Arabic, or Chinese) and **JMS** store one shipment per row, with all items packed into a single free-text or JSON cell inside **Customer's pickup information** or **Remarks** — often using inconsistent merchant formats, Arabic/Persian digits, typos, aliases, or non-physical digital add-ons.

By contrast, the **J&T Warehouse Management System (WMS)** requires a strict **48-column outbound import sheet** (`出库单导入`) where:
- Every **SKU** in an order must be expanded onto its **own row** with a valid positive integer **Order Quantity**.
- Each row must carry the waybill across `Platform Order No.`, `ERP Order No.`, and `Master Tracking No.`, the customer's `Shipper Code`, canonical warehouse `Goods Code` / `Goods Name`, and 40+ standardized warehouse fields, formatting, date formats, and Excel dropdown validations.

Doing this manually in Excel is slow and error-prone.

### What the Converter Does
The **Warehouse Order Converter** automates the entire conversion locally inside the browser:
- **Ingests** `.xlsx` and `.xls` order sheets from VIP (EN/AR/ZH) or JMS.
- **Splits & normalizes** packed item strings and JSON arrays into one clean row per `(Waybill, SKU, Quantity)`.
- **Validates** SKUs, quantities, waybills, and duplicate orders against customer catalogs.
- **Provides interactive tools** to fix missing SKUs/quantities/waybills inline, edit any cell directly in the review table, or discard error rows in one click.
- **Exports** a formatted `.xlsx` workbook built from the official `warehouse_template.xlsx`, preserving headers, styles, column widths, date number formats, and Excel dropdown validations.

---

## 2. Key Features

- **100% Local & Private:** Zero backend servers and zero file uploads — all Excel reading, parsing, validation, and `.xlsx` generation run locally in the browser using vendored `ExcelJS` and `SheetJS`.
- **Zero External CDN Dependencies:** Tailwind CSS is precompiled to `dist/styles.css` and all JS libraries are vendored under `vendor/`.
- **Multilingual UI (AR / EN / ZH):** Full support for Arabic (default, RTL), English (LTR), and Chinese (LTR), translating all UI labels, dynamic issue reasons, template field names, CSV headers, and toast notifications live without reloading.
- **Light, Dark & Device Themes:** Persisted theme preference with FOUC prevention before first paint.
- **High-Throughput Chunked Parsing:** Processes large sheets (thousands of orders) in non-blocking 250-order chunks with live progress feedback.
- **Customer Catalog CRUD:** Search, add, edit, and delete customers and their SKUs/aliases/ignored names in `localStorage`, with automatic mismatch detection against the repository's `data/customers.json` and one-click JSON export.
- **Interactive Review & Recovery:** View and edit all rows in place, add or delete rows, pick SKUs from a floating dropdown (showing both customer SKUs and SKUs detected in the current sheet), fix any error type inline, or discard all errors to export only valid rows.

---

## 3. Step-by-Step User Workflow

```mermaid
flowchart LR
    A["Step 1: Select or Add Customer (Required)"] --> B["Step 2: Upload VIP / JMS Sheet (.xlsx / .xls)"]
    B --> C["Step 3: Review Table & Resolve/Discard Issues"]
    C --> D["Step 4: Download Warehouse Sheet (.xlsx)"]
```

### Step 1 — Select or Add Customer (Required)
- Search by customer code or name in the combobox (e.g., `EG01-EG021 — Fayroz`), or click **New Customer** (`+ عميل جديد`) to add a new customer by **Customer / Shipper Code** (and optional known SKUs).
- Selecting a customer is **required** before Step 2 unlocks and before downloading, guaranteeing the `Shipper Code` column is always populated in the exported warehouse sheet.
- From the selected customer bar, you can **View SKUs** (searchable list of SKUs, labels, and aliases), **Edit** the customer, or **Delete** it from local storage.

### Step 2 — Upload Orders Sheet
- Drag & drop or browse for an `.xlsx` or `.xls` export from J&T VIP or JMS.
- The app automatically validates required columns, detects the sheet system (`VIP (English)`, `VIP (Arabic)`, `VIP (Chinese)`, or `JMS`), and runs the parsing and validation pipeline.

### Step 3 — Review, Edit & Resolve Issues
- **Status Strip:** Shows uploaded filename, detected sheet type, total orders, total item rows, and overall validation status (`Passed`, `Warnings`, or `Errors`).
- **Editable Review Table (All Items):**
  - Displays **all** parsed item rows (paginated at 200 rows/page for very large sheets) with live search and status filter (`All`, `OK`, `Warnings`, `Errors`).
  - Every **Waybill**, **SKU**, and **Quantity** cell is directly editable inline.
  - Clicking the `▾` button on any SKU input opens a searchable SKU picker listing both the customer's registered SKUs and all SKUs detected in the current sheet.
  - Use **+ Add Row** to append custom rows, `×` to remove a row, **Reset Edits** to revert table changes, and **Show Details** to toggle the **Status** and **Original Item Text** columns.
- **Issues & Errors Panel:**
  - Filter between **Errors** (blocking) and **Warnings** (non-blocking), or export all issues via **Export Errors CSV**.
  - **Fix inline:** Every error card supports inline correction (SKU + Quantity for `MISSING_SKU` / `INVALID_QTY` / `EMPTY_ORDER` / `EMPTY_ALL_IGNORED`, with bulk-apply for matching missing product names; Waybill input for `MISSING_WAYBILL`).
  - **Discard:** Skip individual errors with **Discard** (`تجاهل`), or click **Discard All Errors** / **Discard Errors & Keep Valid** to drop all error/missing rows at once and unlock export. Discarded errors can be undone anytime via **Restore All**.
  - **Unknown SKUs Box:** Shows any unrecognized/unverified SKUs as a ready-to-copy JSON snippet, with one-click **Add to Customer (Session)**.

### Step 4 — Download Warehouse Sheet
- Click **Download Warehouse Sheet** (`تنزيل شيت المستودع`) to generate `{ShipperCode}_outbound_YYYY-MM-DD.xlsx`.
- Adjust template defaults (Warehouse Code, Receiver, Address, Carrier, Dates, etc.) or export toggles anytime via the **Settings** modal in the top bar.

---

## 4. System Architecture & Data Flow

```mermaid
flowchart TD
    FILE[".xlsx / .xls Upload"] --> HDR["src/headers.js\nreadOrderSheet + detectHeaders + detectSheetType"]
    HDR --> RAW["rawOrders\n{ excelRow, waybill, pickup, remarks }"]
    CUST["data/customers.json + localStorage\nsrc/customers.js"] --> PARSE
    MANUAL["Manual Fixes & Discarded Errors\n(state.manualSkus / manualWaybills / discardedErrors)"] --> PARSE
    RAW --> PARSE["src/parser.js\nparseOrdersChunked → parseOrderRow"]
    PARSE --> VAL["src/validator.js\nvalidateParsedOrders"]
    EDITS["Inline Review Table Edits\n(state.tableEdits)"] --> VAL
    VAL --> UI["src/app.js + src/ui.js\nReview Table, Issues Panel, KPIs"]
    VAL --> EXP["src/exporter.js\ngenerateWarehouseWorkbook"]
    TPL["template/warehouse_template.xlsx\n+ config/template.json + Settings"] --> EXP
    EXP --> OUT["{ShipperCode}_outbound_YYYY-MM-DD.xlsx"]
```

### Module Responsibilities

| File | Responsibility |
| :--- | :--- |
| `index.html` | Single-page UI layout, RTL/theme FOUC prevention script, modals (Settings, Edit Customer), floating SKU picker, vendored script includes. |
| `src/app.js` | Central state store, event wiring, customer combobox, upload gate, chunked pipeline orchestration, editable review table, inline error fixes/discards, floating SKU picker, export triggers. |
| `src/headers.js` | Workbook reading (`ExcelJS` with `SheetJS` fallback for `.xls`), Unicode/punctuation header normalization, exact whole-header matching, VIP/JMS detection, row extraction. |
| `src/parser.js` | Pure, DOM-free multi-format item parser: text normalization, customer SKU index building, JSON and text chunk splitting, SKU/quantity extraction, manual overrides, error discarding, duplicate merging. |
| `src/validator.js` | Flattens parsed orders into `outputRows` with stable `rowKey`s, detects duplicate waybills across the sheet, aggregates unknown/unverified SKUs, computes KPI summary, generates RFC 4180 CSV & JSON snippets. |
| `src/exporter.js` | Loads `warehouse_template.xlsx`, clears template sample rows, maps 48 template columns, applies Row 2 styles and Excel date/number types, re-applies dropdown validations, writes `.xlsx` buffer. |
| `src/customers.js` | `localStorage` customer catalog persistence seeded from `data/customers.json`, CRUD helpers, canonical catalog diffing (mismatch detection), `customers.json` serialization. |
| `src/i18n.js` | Complete English (`en`), Arabic (`ar`), and Chinese (`zh`) dictionaries, RTL/LTR switching, parameter interpolation, dynamic issue reason & field label translation. |
| `src/theme.js` | Light / Dark / Device theme controller with OS preference listener. |
| `src/ui.js` | Safe HTML escaping, toast notifications, KPI count-up animation, browser file download trigger, dynamic Settings form renderer. |

---

## 5. Workbook Reading & Header Detection

### Supported Files & Libraries
- `.xlsx` files are read with **ExcelJS** first for highest fidelity (handling rich text, formula results, and preserving 1-based Excel row numbers).
- Legacy `.xls` files (or workbooks ExcelJS cannot read) automatically fall back to **SheetJS (`XLSX`)**.

### Required Columns (`config/headers.json`)
Headers are normalized (stripping invisible bidi characters, converting full-width ASCII to half-width, removing punctuation, collapsing whitespace, and lowercasing) and matched **whole-header only** — never by substring — so lookalike columns like `Customer's pickup number` are never misidentified.

| Logical Field | VIP (English) | VIP (Arabic) | VIP (Chinese) | JMS (English) |
| :--- | :--- | :--- | :--- | :--- |
| **Waybill** | `Waybill NO.` | `رقم بوليصة الشحن` | `运单编号` | `Waybill Number` |
| **Pickup Info** | `Customer's pickup information` | `معلومات انتقاء البضائع للعميل` | `客户拣货信息` | `Customer's pickup information` |
| **Remarks** | `Remarks` | `ملاحظات` | `备注` | `Receiver's Remarks` |

### Sheet Type Auto-Detection
- Detected as **JMS** if a JMS header (`Waybill Number` or `Receiver's Remarks`) is matched **or** any pickup cell contains JSON (`[` / `{`).
- Otherwise detected as **VIP** with its matched header language (`English`, `Arabic`, or `Chinese`).

---

## 6. SKU & Quantity Parsing Rules

All parsing logic lives in `src/parser.js` and runs in strict priority order.

### 6.1 Source Priority & JSON Handling
1. Uses **`Customer's pickup information`** if non-empty; otherwise falls back to **`Remarks`**.
2. If the text starts with `[` or `{`, the parser attempts **JSON parsing** (`name`/`title`/`productName`, `sku`/`SKU`/`code`, `quantity`/`qty`/`count`). If the JSON is malformed or truncated, a `MALFORMED_JSON_FALLBACK` warning is logged and the text parser runs automatically.

### 6.2 Text Normalization (`normalizeItemText`)
Before splitting or matching:
- Strips invisible Unicode bidi and zero-width characters (`U+200B..U+200F`, `U+202A..U+202E`, `U+2066..U+2069`, `U+FEFF`).
- Converts full-width ASCII (`U+FF01..U+FF5E`) and ideographic spaces (`U+3000`) to standard ASCII.
- Converts Arabic-Indic (`٠-٩`) and Eastern Arabic-Indic (`۰-۹`) digits to ASCII `0-9`.
- Converts Arabic semicolon `؛` to `;`.
- Converts `×` and multiplication `x`/`X` (`SKU x 2`, `SKU x2`, `2x SKU`, `name x 1 x SKU`) to `*` **without** touching `x` inside SKU codes (e.g., `Tb-Accentbox`) and **without** changing SKU letter casing.

### 6.3 Multi-Item Splitting (`splitIntoChunks` & `splitSpaceSeparatedTokens`)
A single order cell is split into individual item chunks in this order:
1. **Primary delimiters:** `;`, line breaks (`\r`/`\n`), and `|`.
2. **Comma-separated `SKU-qty:Name` items:** When a segment begins with `<SKU>-<qty>:` (using `-`, `–`, or `—`), splits on `,` or `،` only when followed by another `<SKU>-<qty>:` (preserving commas inside product names).
   - Example: `411-1:عسل جينسينج (عبوتين),403-2:خلطه الجينسينج` → `411` (qty `1`) + `403` (qty `2`).
3. **Comma-separated `*` or `+` items:**
   - First checks `*`: if all comma-separated parts contain `*`, splits on `,` / `،`.
   - Fallback when no `*` exists: if all comma-separated parts contain `+`, splits on `,` / `،`.
4. **Compact multi-pair splitting (`SKU*qty` / `qty*SKU`, then `+` fallback):**
   - **With `*` first:** If 2+ `SKU*qty` or `qty*SKU` pairs cover the entire chunk separated only by spaces or `-`, `–`, `—`, `+`, `/`, `&`, `,`, `،`, each pair becomes its own item chunk.
     - Examples: `H6224001450129*1 - H6224001450051*1`, `Tb-GR*1 Tb-6000*1`, `Tb-6000*1 + Tb-GR*2`.
   - **With `+` fallback (only when no `*` is present):** Splits 2+ `SKU+qty` or `qty+SKU` pairs separated by spaces or `-`, `–`, `—`, `/`, `&`, `,`, `،`.

### 6.4 Per-Item Extraction Priority (`parseTextChunk`)

| Priority | Format | Example | Extracted Result |
| :---: | :--- | :--- | :--- |
| **1** | **3-part VIP (`name * qty * code`)** | `Book * 2 * Tb-6000` | SKU `Tb-6000`, Qty `2`. If `code` is empty, checks `ignoredNames` → `nameToSku` → `MISSING_SKU`. |
| **2** | **Colon-prefixed (`SKU-qty:Name`)** | `2005-1:الزيت الافغاني (قطعتين)` | SKU `2005`, Qty `1` (supports `-`, `–`, `—`). |
| **3** | **Customer Known SKU / Alias (longest match first)** | `بوكس الطلاقة Tb-Accentbox * 1` | Canonical SKU `Tb-Accent` (mapped from alias `Tb-Accentbox`), Qty `1`. Looks for `*` qty first, then `+` qty if no `*`, else defaults to `1` (`DEFAULT_QTY`). |
| **4** | **2-part `*` (`SKU * qty` or `qty * SKU`)** | `كتاب HM20 * 6` or `2 * HC1` | Extracts ASCII code attached to `*` (ignoring Arabic/Chinese names) and validates quantity. |
| **5** | **`+` Fallback (only when no `*` exists)** | `otaderol plus+3`, `SKU123+2`, `3+SKU123`, `Name + 2 + SKU123` | Extracts quantity on numeric side. For Arabic/Chinese text or English prefix before an alphanumeric/hyphen code (`Classic T-Shirt HM585+2`), extracts the code (`HM585`); for plain multi-word Latin phrases (`otaderol plus+3`), keeps the full phrase (`otaderol plus`, Qty `3`). |
| **6** | **Single-part chunk (no `*` or `+`)** | `Tb-6000` | Checks `ignoredNames` → `nameToSku` → standalone ASCII code containing letters + digits/hyphen (default Qty `1` + `DEFAULT_QTY`), else flags `MISSING_SKU`. |

### 6.5 Duplicate SKU Merging
- Controlled by **Settings → Merge duplicate SKUs within the same waybill** (default: **Off**).
- When enabled, repeated SKUs (case-insensitive) within the same waybill are merged into a single row by summing their quantities, preserving first-seen order and casing.

---

## 7. Validation, Error Recovery & Editable Review Table

### Issue Severity Reference

| Code | Severity | Meaning | Recovery Options |
| :--- | :---: | :--- | :--- |
| `MISSING_SKU` | **Error** (blocking) | Item chunk has no recognizable SKU code. | Enter SKU + Qty inline (with bulk-apply to matching rows), or Discard. |
| `INVALID_QTY` | **Error** (blocking) | Quantity is `0`, negative, decimal, or non-numeric. | Fix SKU + Qty inline (SKU pre-filled when detected), or Discard. |
| `MISSING_WAYBILL` | **Error** (blocking) | Order row has an empty waybill column. | Enter Waybill inline, or Discard (drops the un-exportable order). |
| `EMPTY_ORDER` | **Error** (blocking) | Both Pickup Info and Remarks are empty. | Add manual SKU + Qty inline, or Discard. |
| `EMPTY_ALL_IGNORED` | **Error** (blocking) | Every entry in the order matched `ignoredNames` (no shippable items left). | Add manual SKU + Qty inline, or Discard. |
| `UNKNOWN_SKU` | **Warning** | Extracted SKU is not in the selected customer's registered SKU list. | Non-blocking; can add to customer via Unknown SKUs box. |
| `UNVERIFIED_SKU` | **Warning** | Customer has no SKU list, so pattern extraction was used. | Non-blocking; can add to customer via Unknown SKUs box. |
| `DEFAULT_QTY` | **Warning** | Quantity was omitted and defaulted to `1`. | Non-blocking; editable directly in the Review Table. |
| `DUPLICATE_WAYBILL` | **Warning** | Same waybill appears on multiple rows in the uploaded sheet. | Non-blocking; highlighted with all row numbers. |
| `MALFORMED_JSON_FALLBACK` | **Warning** | Pickup cell looked like JSON but failed to parse; text parser ran instead. | Non-blocking; verify parsed items in Review Table. |

### Interactive Recovery Tools
- **Inline Error Fixes:** Every error card includes an inline fix form. Manual SKU fixes appear in the **Manually Added SKUs** box with individual **Undo** and **Clear All**, and are tagged with a **Manual** (`يدوي`) badge in the review table.
- **Discard Single / Discard All / Restore All:** Discard any single error card, or click **Discard All Errors** / **Discard Errors & Keep Valid** to drop all error/missing rows (and any invalid blank table edits) and immediately unlock downloading. A **Discarded Errors** strip lets you click **Restore All** at any time.
- **Full Editable Review Table:**
  - All items are displayed (200 rows/page pagination for large sheets) with inline inputs for **Waybill**, **SKU** (with custom floating `▾` picker), and **Quantity**.
  - Invalid/empty cells highlight in red and block download until corrected.
  - Supports **+ Add Row**, per-row delete (`×`), and **Reset Edits**.
  - Table edits persist across re-parses (e.g., when fixing an error or switching customers) and reset cleanly when a new file is uploaded.
- **Export Errors CSV:** Downloads `warehouse_order_issues.csv` (UTF-8 with BOM for clean Arabic/Chinese display in Excel) containing localized severity, Excel row, waybill, code, reason, and original text.

---

## 8. Customer Catalog Management (`customers.json`)

The base customer catalog is stored in `data/customers.json` and seeded into browser `localStorage` on first visit.

### Schema
```json
{
  "customers": [
    {
      "code": "EG01-EG021",
      "name": "Fayroz",
      "skus": [
        {
          "sku": "Tb-6000",
          "label": "6000 Sentences Book",
          "aliases": []
        },
        {
          "sku": "Tb-Accent",
          "label": "Accent Kit",
          "aliases": ["Tb-Accentbox"]
        }
      ],
      "ignoredNames": [
        "تقييم النطق بالذكاء الاصطناعي"
      ],
      "nameToSku": {
        "Accent Kit": "Tb-Accent"
      }
    }
  ]
}
```

- **`code` (required):** Exported into the `Shipper Code` column of the warehouse sheet.
- **`name` (optional):** Display label if present in `customers.json`; new customers added in the UI require only `code`.
- **`skus[].sku` / `label` / `aliases`:** Canonical warehouse SKU, optional description shown in the SKU picker/reference panel, and merchant typo/variant aliases that auto-normalize to the canonical SKU.
- **`ignoredNames`:** Non-physical or digital items with empty SKUs that are skipped silently instead of raising `MISSING_SKU`.
- **`nameToSku`:** Maps known product names to canonical SKUs when a merchant omits the SKU code.

### Sync & Mismatch Indicator
- Whenever the local `localStorage` catalog differs from the repository's `data/customers.json` (added, modified, or deleted customers), an amber warning icon appears on the **customers.json** button in the header with a hover/tap popover detailing the diff.
- Clicking **Download customers.json** exports a clean, formatted `customers.json` ready to replace `data/customers.json` in the repository and commit.

---

## 9. Warehouse Excel Export & Template Settings

### How Export Works (`src/exporter.js`)
1. Loads the bundled `template/warehouse_template.xlsx` via **ExcelJS** so the target sheet (`出库单导入`), all 48 exact headers, comments, column widths, and Row 2 cell styles are preserved.
2. Snapshots Row 2 styles (`row2StyleMap`), then removes all template sample rows below Row 1 (`worksheet._rows.length = 1` + clears merges on rows `>= 2`) — avoiding ExcelJS's `spliceRows` trailing-row deletion bug.
3. Writes each output row starting at Row 2 using `config/template.json` + user Settings overrides:
   - **Dynamic columns per item row:**
     - `Platform Order No.`, `ERP Order No.`, `Master Tracking No.` ← `itemRow.waybill`
     - `Shipper Code` ← selected customer `code`
     - `Goods Code`, `Goods Name` ← `itemRow.sku`
     - `Order Quantity` ← `Number(itemRow.quantity)`
   - **Configurable default columns (19 fields):** `Warehouse Code` (`EG-CAI-01`), `Outbound Order Type` (`BFCK`), `Receiver`, `Phone No.`, `Country` (`EGY`), `Province`, `City`, `District`, `Detailed Address`, `Short Address`, `Order Payment Time`, `Promised Delivery Time`, `Carrier` (`J&T`), `Inventory Status` (`ZP`), `Production Date`, `Expiry Date`, `Inbound Date`, `Production Batch No.`, `Production Batch`.
   - **Typed formatting:** Pure numeric fields are written as Excel numbers; date/datetime strings are converted to timezone-independent UTC `Date` objects with exact `yyyy/mm/d h:mm:ss` and `yyyy/m/d;@` number formats.
4. Re-applies Excel list data validations (dropdowns) on columns `E`, `Z`, `AI`, `AO`, `AP` across rows `2..max(183, rowCount + 1)`.
5. Downloads the file as `{ShipperCode}_outbound_YYYY-MM-DD.xlsx`.

### Export Settings Toggles
- **Merge duplicate SKUs within the same waybill** (default: Off)
- **Allow downloading valid rows when errors exist** (default: Off — when enabled, allows exporting valid rows from non-errored orders without discarding errors first)

---

## 10. Browser Storage (`localStorage`) Reference

| Key | Purpose |
| :--- | :--- |
| `jnt_woc_customers_catalog_v1` | Active customer catalog (seeded from `data/customers.json`, updated on CRUD). |
| `jnt_woc_selected_customer_v1` | Last selected customer code. |
| `jnt_woc_settings_v1` | Template default field values and export toggles (`mergeDuplicateSkus`, `allowDownloadWithErrors`). |
| `jnt_woc_lang_v1` | Selected UI language (`ar`, `en`, or `zh`; default `ar`). |
| `jnt_woc_theme_v1` | Selected UI theme (`light`, `dark`, or `system`; default `light`). |

> Note: Uploaded order files, manual SKU/waybill fixes, discarded errors, and review table edits exist **only in memory** for the current session and are never persisted or uploaded anywhere.

---

## 11. Project Structure, Development & Deployment

```text
JT-WAREHOUSE/
├── index.html                        # Main single-page application
├── logo.png / mascot.jpg             # Brand assets
├── package.json                      # Tailwind CLI scripts & devDependencies
├── tailwind.config.js                # J&T brand palette, animations, dark mode
├── README.md                         # Quick-start guide
├── DOCUMENTATION.md                  # Full operational & technical documentation
├── .github/workflows/deploy.yml      # GitHub Pages automated CI/CD workflow
├── config/
│   ├── headers.json                  # Exact-match input column header variants
│   └── template.json                 # 48 output headers, defaults, dropdowns, types
├── data/
│   └── customers.json                # Base customer & SKU catalog
├── template/
│   └── warehouse_template.xlsx       # Bundled WMS Excel template
├── vendor/
│   ├── exceljs.min.js                # Vendored ExcelJS (no CDN)
│   └── xlsx.full.min.js              # Vendored SheetJS fallback (no CDN)
├── dist/
│   └── styles.css                    # Precompiled minified Tailwind CSS
└── src/
    ├── app.js                        # Main UI controller & state management
    ├── headers.js                    # Workbook reading & header/system detection
    ├── parser.js                     # Multi-format SKU & quantity parser
    ├── validator.js                  # Validation, issue aggregation & CSV builder
    ├── exporter.js                   # Warehouse .xlsx workbook generator
    ├── customers.js                  # Catalog persistence, CRUD & diffing
    ├── i18n.js                       # AR / EN / ZH translations
    ├── theme.js                      # Light / Dark / Device theme manager
    ├── ui.js                         # Toast, animations & Settings form helpers
    └── styles/input.css              # Tailwind source styles & custom components
```

### Running Locally
Because the app uses ES modules and `fetch()` for `config/`, `data/`, and `template/`, serve the project root over HTTP (do not open `index.html` directly via `file://`):

```bash
# Using Node
npx serve .

# Or using Python
python -m http.server 8080
```

### Rebuilding CSS (When Adding New Tailwind Utility Classes)
```bash
npm install
npm run build:css   # Compiles src/styles/input.css -> dist/styles.css
npm run watch:css   # Watches for changes during development
```

### Deployment (GitHub Pages)
Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs `npm ci`, compiles `dist/styles.css` via `npm run build:css`, packages `index.html`, `logo.png`, `mascot.jpg`, `src/`, `config/`, `data/`, `template/`, `vendor/`, and `dist/` into `_site/`, and deploys automatically to GitHub Pages.

---

## 12. Troubleshooting

| Symptom | Cause & Solution |
| :--- | :--- |
| **"Initialization Error" on load** | Opened directly via `file://`. Serve the folder over HTTP (`npx serve .`, `python -m http.server`, or GitHub Pages). |
| **Step 2 upload area is locked** | Select an existing customer or add a new customer code in Step 1 first. |
| **"Missing Required Columns" banner** | The uploaded file lacks one of the 3 required columns (`Waybill`, `Customer's pickup information`, `Remarks`), or uses a new header label not yet in `config/headers.json`. Add the exact header string to `config/headers.json`. |
| **Recent parser/UI updates not visible** | Browser cached ES modules. Perform a hard refresh (`Ctrl + Shift + R`). |
| **Amber warning icon on `customers.json`** | Local changes were made to customers/SKUs in `localStorage`. Click **customers.json** → **Download customers.json** and update `data/customers.json` in the repo to keep everyone in sync. |

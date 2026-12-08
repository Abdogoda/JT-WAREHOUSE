# Warehouse Order Converter: Build Specification

*Brand: GNT Express. Static web app (HTML, Tailwind CSS, JavaScript). Hosted on GitHub Pages. All processing happens in the browser.*

## 1. Purpose

Warehouse employees download an orders sheet from the J&T VIP system or the JMS system. This tool converts that sheet into the warehouse outbound import sheet (`出库单导入`) with one row per item (SKU and quantity), ready to upload to the warehouse system.

The employee uploads only the orders sheet and picks a customer. The warehouse template is built into the app and is never uploaded by the user.

## 2. Goals and non-goals

**Goals**

- Accept VIP exports (Arabic, English, Chinese headers) and JMS sheets, detected automatically.
- Find the required columns by header name, in any position and any supported language.
- Extract only the SKU and quantity of every item, whatever format the merchant used.
- Produce the warehouse sheet with the same 48 headers and all template defaults.
- Report every problem precisely (row number, waybill, reason).
- Look professional: GNT Express branding, Tailwind, glass effects, animations.

**Non-goals**

- No backend, no database, no login. No order data leaves the browser.
- Product names are never used in the output.

## 3. User workflow

1. Open the page. Select a customer from a searchable dropdown, or type a new customer code.
2. Drag and drop (or browse for) the orders sheet. One upload area serves both VIP and JMS.
3. The tool detects the sheet type and validates the required columns.
4. The tool parses all orders and shows a preview table and a summary.
5. Problems are listed (blocking errors and warnings).
6. The user optionally opens Settings to change any template value.
7. The user clicks Download and receives the warehouse `.xlsx`.

## 4. Input sheets

### 4.1 Required columns

Three columns are mandatory in every sheet, and they can be anywhere in the sheet. If any is missing, processing stops with a clear error naming the missing column and listing the headers that were found.

| Field | VIP English | VIP Arabic | VIP Chinese | JMS |
| --- | --- | --- | --- | --- |
| Waybill | Waybill NO. | رقم بوليصة الشحن | 运单编号 | Waybill Number |
| Pickup information | Customer's pickup information | معلومات انتقاء البضائع للعميل | 客户拣货信息 | Customer's pickup information |
| Remarks | Remarks | ملاحظات | 备注 | Receiver's Remarks |

Header matching rules:

- Normalize before comparing: trim, lowercase, collapse spaces, unify apostrophes, remove punctuation and invisible Unicode marks (RLM, LRM).
- Match the whole header, never a substring. JMS also has a column called `Customer's pickup number`, which must NOT be mistaken for the pickup information column.
- Keep the header dictionary in `config/headers.json` so new variants can be added without code changes.
- Sheet type: if `Waybill Number` is present or the pickup column contains JSON, treat as JMS. Otherwise treat as VIP. Show the detected type in the UI.
- Read the first worksheet. Skip fully empty rows. Remember the original Excel row number of every order for error messages.

### 4.2 Pickup information formats

**VIP (text).** Items are written as `name * quantity * code;` separated by semicolons or line breaks. Names can be Arabic, English or Chinese. The code can be empty.

- `Oversized Cotton T-Shirt - Blue * 1 * 0000;`
- `كتاب أهم 6000 جملة في اللغة الانجليزية * 1 * Tb-6000;`
- `بوكس الطلاقة - Accent Kit * 1 * Tb-Accentbox;`
- Multiple items in one cell, for example `Tb-6000` plus `Tb-1000`, are separated by `;`.
- Some items have no code, for example `تقييم النطق بالذكاء الاصطناعي * 1 * ;`.

**JMS (JSON).** An array of objects with `name`, `quantity` and `sku`, for example `[{"name":"...","quantity":1,"sku":"Tb-..."}]`. Parse with JSON.parse and read only `sku` and `quantity`. If the JSON is broken or truncated, fall back to the text parser.

**Other merchant formats (must be handled).**

- `SKU*qty`
- `name SKU*qty`
- `SKU*qty name`
- `name * qty * SKU`
- Separators can be space, comma, semicolon, new line or `|`.

**Remarks fallback.** Remarks can carry the items instead, for example `Tb-GR*1 Tb-6000*1 Tb-1000*1 Tb-Accent*1 Tb-Accentboxcover*1` (format `code*qty`, space separated).

## 5. Parsing specification

### 5.1 Normalization (before parsing)

- Convert Arabic-Indic digits (٠-٩) and full-width characters to ASCII.
- Treat `×`, `x` and `X` between tokens, `*`, and `＊` as the multiplication sign.
- Remove RLM, LRM and zero-width characters.
- Convert full-width and Arabic semicolons (`；`, `؛`) to `;`.
- Never change the case of a SKU in the output. Compare SKUs case-insensitively.

### 5.2 Algorithm for each order

1. Take the pickup information cell. If empty, use the Remarks cell. If both are empty, the row is an error.
2. If the text starts with `[` or `{`, try JSON.
3. Otherwise split into item chunks by `;`, new line or `|`. Inside a remarks string, also split by spaces when each token looks like `code*qty`.
4. For each chunk, find the SKU and the quantity:
   - **Known SKU match first.** If a customer is selected, search the chunk for any SKU or alias in the customer's list (longest match first, case-insensitive). The matched text is the SKU. This makes the parser reliable regardless of the order of name, SKU and quantity.
   - **Pattern fallback** for unknown SKUs: split by `*`. Three parts means name, quantity, SKU. Two parts means SKU and quantity (or the reverse, whichever side is a pure integer is the quantity). Among the remaining tokens, the SKU is the token without spaces that contains letters and digits or a hyphen, directly attached to the `*`. Arabic or Chinese text is always treated as the name.
   - Quantity is the integer next to the multiplication sign. If none is found, default to 1 and raise a warning.
5. Items with no SKU (empty code, name only) are errors unless the name is in the customer's `ignoredNames` or `aliases` list (see section 7).
6. Keep items in the order they appear in the sheet. Keep orders in the sheet order.
7. A quantity above 1 stays as one row with that quantity. It is not expanded. An optional setting merges duplicate SKUs inside the same waybill (default off).

### 5.3 Row outcome

| Outcome | Meaning |
| --- | --- |
| OK | All items found with SKU and quantity |
| Warning | Items found but something is uncertain (default quantity, unverified SKU, unknown SKU) |
| Error | No items found in pickup information or remarks, or an item has no SKU |

## 6. Output: warehouse sheet

Sheet name `出库单导入`. Exactly these 48 headers in this order:

Platform Order No., ERP Order No., Warehouse Code, Shipper Code, Outbound Order Type, Source Platform Code, Receiver, Phone No., Landline, Country, Province, City, District, Town, StreetNumber, TaxNumber, IeNumber, Zip Code, Detailed Address, Address Text, Short Address, Order Payment Time, Promised Delivery Time, Seller Remarks, Buyer Remarks, Source Erp, Carrier, Master Tracking No., AWB, Goods Code, Goods Name, FNSKU, Order Quantity, ItemPrice, Inventory Status, Production Date, Expiry Date, Inbound Date, Production Batch No., Production Batch, InvoiceType, DocType, InvoiceNumber, InvoiceSerialNumber, InvoiceMoney, TaxCode, InvoiceAccessKey, InvoiceIssueDate.

### 6.1 Values that change per row

| Column | Value |
| --- | --- |
| Platform Order No. | Waybill |
| ERP Order No. | Waybill |
| Master Tracking No. | Waybill |
| Goods Code | SKU |
| Goods Name | SKU (same value as Goods Code) |
| Order Quantity | Quantity |
| Shipper Code | Customer code (see open question 1) |

The waybill is repeated on every item row of the same order.

### 6.2 Default values (from the reference sheet `fAYROUZ_2.xlsx`)

| Column | Default |
| --- | --- |
| Warehouse Code | EG-CAI-01 |
| Outbound Order Type | BFCK |
| Receiver | Chris |
| Phone No. | 15274912288 |
| Country | EGY |
| Province | مدينة الشيخ زايد |
| City | الجيزة |
| District | كمباوند جنة |
| Detailed Address | xxxxxxxx |
| Short Address | xxxx |
| Order Payment Time | 2025-08-15 12:09:09 |
| Promised Delivery Time | 2025-08-15 12:09:09 |
| Carrier | J&T |
| Inventory Status | ZP |
| Production Date | 2025-09-01 |
| Expiry Date | 2025-09-01 |
| Inbound Date | 2025-09-01 |
| Production Batch No. | 123456 |
| Production Batch | 123456 |

All other columns stay empty. The agent must re-read the reference sheet and copy values exactly, including the cell types (phone as number, dates as real dates). Keep the Province, City and District values exactly as in the template even if they look swapped.

### 6.3 Template handling

- Bundle the template at `template/warehouse_template.xlsx`. The user never uploads it.
- Inspect the template for dropdown lists (data validation), column widths and styles, and reproduce them in the output. Prefer ExcelJS to load the template and write the rows so formatting and dropdowns are kept. Fall back to SheetJS only if ExcelJS cannot do it.
- Vendor all libraries in the repo (no CDN) so the app works offline on GitHub Pages.

## 7. Customers and SKU data

Data lives in `data/customers.json`. Editing this file and pushing to GitHub is how SKUs and customers are maintained.

```json
{
  "customers": [
    {
      "code": "EG01-EG021",
      "name": "Customer name",
      "skus": [
        { "sku": "Tb-6000", "label": "6000 words book", "aliases": [] },
        { "sku": "Tb-Accent", "label": "Accent Kit", "aliases": ["Tb-Accentbox"] }
      ],
      "ignoredNames": ["تقييم النطق بالذكاء الاصطناعي"],
      "nameToSku": { "Accent Kit": "Tb-Accent" }
    }
  ]
}
```

- Selecting a customer loads its SKU list into a searchable panel (live filter as you type).
- **Unknown SKU in an order:** still generate the sheet. Show a warning panel listing each unknown SKU, how many times it appeared and the waybills. Provide a Copy as JSON button that outputs a ready snippet to paste into `customers.json`.
- **New customer:** the user types a customer code and name, and optionally pastes SKUs (one per line or comma separated). Without a SKU list, the parser uses the pattern fallback and marks SKUs as unverified.
- Provide a Download updated customers.json button that merges new customers and SKUs the user entered during the session, so they can commit it to the repo.
- Persist the last selected customer and session additions in localStorage.

## 8. Settings panel

Everything in section 6.2 is editable in a collapsible Settings panel, with the defaults preselected so nothing needs to be touched.

- Dropdowns for Warehouse Code, Outbound Order Type, Carrier, Inventory Status and Country, with options from `config/template.json` (also taken from the template's dropdown lists).
- Text and number inputs for the other defaults. Date pickers for all date fields.
- Toggle: merge duplicate SKUs within the same waybill (default off).
- Toggle: when errors exist, allow downloading only the valid rows (default off, so errors block the download).
- Reset to defaults button. Settings are remembered in localStorage.

## 9. Validation and error messages

| Situation | Behavior |
| --- | --- |
| Required column missing | Stop. Message: the sheet must include the Waybill, Customer's pickup information and Remarks columns. Name the missing ones. |
| Not an Excel file, empty file or no data rows | Stop with a clear message. |
| Order has no items in pickup information or remarks | Error with Excel row number and waybill. |
| Item has no SKU | Error with row number, waybill and the item text. |
| Duplicate waybill in the sheet | Warning (do not drop rows). |
| SKU not in the customer list | Warning, list for the JSON update. |
| Quantity missing or invalid | Default to 1 and warn. |
| Quantity not a positive integer | Error. |

Show errors in a table (row, waybill, reason, original text) with an Export errors as CSV button. The Download button is disabled while blocking errors exist unless the valid-rows toggle is on.

## 10. UI and design requirements

- Brand: **GNT Express** style and theme. The logo and brand assets will be provided. Derive the color palette, typography and tone from the logo.
- Professional dashboard look built with **Tailwind CSS**. Compile Tailwind with the CLI and commit the generated CSS so GitHub Pages serves static files (no runtime build needed).
- Glassmorphism cards (translucent background, backdrop blur, soft borders and shadows) over a branded gradient background.
- Animations: smooth page-load transitions, hover and focus effects on cards and buttons, animated drag-and-drop zone, progress animation while parsing, animated count-up for the summary numbers, toast notifications. Respect `prefers-reduced-motion`.
- Layout: header with logo, a stepper (Customer, Upload, Review, Download), summary cards (orders, items, warnings, errors), preview table with sticky header and search, collapsible Settings panel.
- Fully responsive (desktop first, usable on tablet).
- Correct right-to-left rendering for Arabic text in tables (use `dir=auto` on cells).
- Accessible: keyboard navigation, visible focus states, sufficient contrast.
- UI language: English.

## 11. Technical architecture

```
/index.html
/src/        app.js, headers.js, parser.js, validator.js, exporter.js, ui.js
/config/     headers.json, template.json
/data/       customers.json
/template/   warehouse_template.xlsx
/vendor/     ExcelJS / SheetJS (local copies)
/dist/       compiled Tailwind CSS
/tests/      sample sheets and parser unit tests
```

- Vanilla JavaScript modules, no backend. Keep parser, validator and exporter as pure functions that can be unit tested.
- Deploy with GitHub Pages (a GitHub Action can build Tailwind and publish).
- Privacy: no network requests with order data. Show a small note that files are processed locally.
- Performance: handle a few thousand orders smoothly (parse in chunks, do not freeze the UI).

## 12. Test cases and acceptance criteria

The agent receives all sample files and screenshots and must pass these checks:

1. **VIP English export** (14 rows including header): 13 orders. 6 have pickup information (26 item rows in total: two orders with 14 and 8 items, four with 1 item). 7 have empty pickup information and empty remarks, so they must be reported as errors with their row numbers.
2. **VIP Arabic and Chinese exports:** each has 1 order, waybill `JEG000592702489`, one item with SKU `0000` and quantity 1. Headers are found in their language.
3. **Arabic VIP screenshot:** items such as `Tb-6000`, `Tb-1000`, `Tb-Accentbox` are extracted even though the name is Arabic and shown right to left. Items with an empty code (the AI pronunciation assessment) are reported according to `ignoredNames` or as errors.
4. **Remarks example:** `Tb-GR*1 Tb-6000*1 Tb-1000*1 Tb-Accent*1 Tb-Accentboxcover*1` produces 5 rows, quantity 1 each, in that order.
5. **JMS sheet:** the JSON pickup information is parsed, and `Receiver's Remarks` is used as the remarks column.
6. **Column position independence:** shuffle the columns of any sample and get identical output.
7. **Missing column:** remove the waybill, pickup or remarks column and confirm the tool stops with the correct message.
8. **Output format:** compare against `fAYROUZ_2.xlsx`: same sheet name, same 48 headers in order, same defaults. For its 6 waybills, one with 5 items must output 5 consecutive rows with the same waybill.
9. Unknown SKU produces a warning list and a copyable JSON snippet, and the sheet still downloads.

## 13. Open questions (please confirm)

1. Is the **customer code** the template's `Shipper Code` column (for example `EG01-EG021`)? This spec assumes yes.
2. The Accent Kit appears as `Tb-Accentbox` in pickup information but as `Tb-Accent` in remarks and the warehouse sheet. Are they the same product? If yes, add the alias as shown in section 7.
3. Items with an empty code, such as the AI pronunciation assessment, are probably digital services. Should they be ignored silently, or reported as errors?
4. Are the codes `0000` and `000` in the English sample real SKUs or test data?

## 14. Milestones

1. Project setup, branding, layout and Tailwind build.
2. Header detection and validation for VIP and JMS.
3. Parser (all formats) with unit tests against the sample files.
4. Customer data, SKU panel, unknown SKU report and new customer flow.
5. Template-based exporter and Settings panel.
6. Error reporting, animations, responsive and accessibility polish.
7. GitHub Pages deployment and a short README explaining how to update `customers.json`.

## 15. Files to give the agent

All sample sheets (VIP in three languages, JMS), the reference warehouse sheet `fAYROUZ_2.xlsx`, all screenshots, the GNT Express logo and brand assets, and this document.

/**
 * Warehouse Outbound Import Sheet (.xlsx) exporter.
 * Loads the bundled template (template/warehouse_template.xlsx) via ExcelJS
 * to preserve sheet name, exact 48 headers, comments, column widths, styles,
 * cell types, date formats, and dropdown data validations.
 */

const SETTINGS_STORAGE_KEY = 'jnt_woc_settings_v1';

/**
 * Parse a YYYY-MM-DD or YYYY-MM-DD HH:mm:ss string into a UTC Date object
 * so Excel serial dates are timezone-independent across browsers and OS locales.
 */
export function parseExcelDate(value, isDateTime = false) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  const str = String(value ?? '').trim();
  if (!str) return null;

  // Match "YYYY-MM-DD" or "YYYY/MM/DD" with optional "HH:mm" or "HH:mm:ss" (or ISO "T")
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(str);
  if (!m) return str;

  const year = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10) - 1;
  const day = Number.parseInt(m[3], 10);
  const hour = isDateTime && m[4] !== undefined ? Number.parseInt(m[4], 10) : 0;
  const minute = isDateTime && m[5] !== undefined ? Number.parseInt(m[5], 10) : 0;
  const second = isDateTime && m[6] !== undefined ? Number.parseInt(m[6], 10) : 0;

  return new Date(Date.UTC(year, month, day, hour, minute, second));
}

/**
 * Convert numeric strings like "15274912288" or "123456" to numbers,
 * preserving strings if the user enters non-digits (e.g. "+20-010...").
 */
export function parseNumericIfPure(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^\d+$/.test(str)) {
    const n = Number(str);
    if (Number.isSafeInteger(n)) return n;
  }
  return str;
}

/**
 * Build default settings state from config/template.json.
 */
export function createDefaultSettings(templateConfig) {
  return {
    defaults: { ...(templateConfig?.defaults || {}) },
    mergeDuplicateSkus: false,
    allowDownloadWithErrors: false
  };
}

export function loadSettings(templateConfig, storage = globalThis.localStorage) {
  const base = createDefaultSettings(templateConfig);
  try {
    const raw = storage?.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    return {
      defaults: { ...base.defaults, ...(saved.defaults || {}) },
      mergeDuplicateSkus: Boolean(saved.mergeDuplicateSkus),
      allowDownloadWithErrors: Boolean(saved.allowDownloadWithErrors)
    };
  } catch {
    return base;
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Build the 48-column row values object for a single output item row.
 */
export function buildWarehouseRowMap(itemRow, customerCode, settings, templateConfig) {
  const d = { ...(templateConfig?.defaults || {}), ...(settings?.defaults || {}) };
  const fieldTypes = templateConfig?.fieldTypes || {};
  const rowMap = {};

  for (const header of templateConfig.headers) {
    let val = '';
    switch (header) {
      case 'Platform Order No.':
      case 'ERP Order No.':
      case 'Master Tracking No.':
        val = itemRow.waybill;
        break;
      case 'Shipper Code':
        val = customerCode || '';
        break;
      case 'Goods Code':
      case 'Goods Name':
        val = itemRow.sku;
        break;
      case 'Order Quantity':
        val = Number(itemRow.quantity);
        break;
      default:
        val = d[header] !== undefined && d[header] !== null ? d[header] : '';
        break;
    }

    if (val !== '') {
      const fType = fieldTypes[header];
      if (fType === 'number') {
        val = parseNumericIfPure(val);
      } else if (fType === 'datetime') {
        val = parseExcelDate(val, true);
      } else if (fType === 'date') {
        val = parseExcelDate(val, false);
      }
    }

    rowMap[header] = val;
  }

  return rowMap;
}

/**
 * Clone a cell style object cleanly to prevent shared-reference mutations in ExcelJS.
 */
function cloneStyle(style) {
  if (!style) return {};
  return JSON.parse(JSON.stringify(style));
}

/**
 * Generate the warehouse .xlsx workbook as an ArrayBuffer (browser) or Buffer (Node).
 * Uses ExcelJS with the bundled template to preserve comments, widths, styles, and dropdowns.
 */
export async function generateWarehouseWorkbook({
  outputRows,
  customerCode,
  settings,
  templateConfig,
  templateBuffer,
  ExcelJS
}) {
  if (!ExcelJS) {
    throw new Error('ExcelJS library is not loaded.');
  }

  const rowsToWrite = settings?.allowDownloadWithErrors
    ? outputRows.filter((r) => !r.orderHasError && !r.hasInvalidEdit)
    : outputRows;

  const workbook = new ExcelJS.Workbook();
  let worksheet;
  const row2StyleMap = new Map();

  if (templateBuffer) {
    await workbook.xlsx.load(templateBuffer);
    worksheet = workbook.getWorksheet(templateConfig.sheetName) || workbook.worksheets[0];
    if (!worksheet) {
      throw new Error('Bundled warehouse template is missing the target worksheet.');
    }
    if (worksheet.name !== templateConfig.sheetName) {
      worksheet.name = templateConfig.sheetName;
    }

    // Snapshot Row 2 cell styles (fonts, fills, borders, numFmts) before clearing template rows
    const templateRow2 = worksheet.getRow(2);
    for (let col = 1; col <= templateConfig.headers.length; col++) {
      const cell = templateRow2.getCell(col);
      if (cell.style && Object.keys(cell.style).length > 0) {
        row2StyleMap.set(col, cloneStyle(cell.style));
      }
    }

    // Remove all existing rows below header row 1.
    // Note: ExcelJS's spliceRows(2, rowCount - 1) has a known bug when start + count > _rows.length
    // where the internal shift loop performs 0 iterations, leaving all template rows intact.
    // Truncating _rows to length 1 cleanly removes rows 2..N while preserving Row 1 (headers,
    // styles, comments, column widths, and worksheet properties).
    if (Array.isArray(worksheet._rows) && worksheet._rows.length > 1) {
      worksheet._rows.length = 1;
    }
    if (worksheet._merges && typeof worksheet._merges === 'object') {
      for (const key of Object.keys(worksheet._merges)) {
        const range = worksheet._merges[key];
        if (range && (range.bottom >= 2 || range.top >= 2)) {
          delete worksheet._merges[key];
        }
      }
    }
  } else {
    // Fallback if templateBuffer is omitted (e.g. isolated unit test)
    worksheet = workbook.addWorksheet(templateConfig.sheetName);
    worksheet.addRow(templateConfig.headers);
  }

  const headers = templateConfig.headers;
  const fieldTypes = templateConfig.fieldTypes || {};
  const dateFormats = templateConfig.dateFormats || {
    datetime: 'yyyy/mm/d h:mm:ss',
    date: 'yyyy/m/d;@'
  };

  // Write each item row
  for (let i = 0; i < rowsToWrite.length; i++) {
    const excelRowNum = i + 2;
    const rowMap = buildWarehouseRowMap(rowsToWrite[i], customerCode, settings, templateConfig);
    const row = worksheet.getRow(excelRowNum);

    for (let c = 0; c < headers.length; c++) {
      const colIdx = c + 1;
      const header = headers[c];
      const val = rowMap[header];
      const cell = row.getCell(colIdx);

      // Apply template Row 2 style if available
      if (row2StyleMap.has(colIdx)) {
        cell.style = cloneStyle(row2StyleMap.get(colIdx));
      }

      if (val !== '' && val !== null && val !== undefined) {
        cell.value = val;
        // Guarantee exact date/datetime display number formats
        if (fieldTypes[header] === 'datetime') {
          cell.numFmt = dateFormats.datetime;
        } else if (fieldTypes[header] === 'date') {
          cell.numFmt = dateFormats.date;
        }
      } else {
        cell.value = null;
      }
    }
    row.commit();
  }

  // Re-apply and extend Excel dropdown data validations across all written rows
  const maxValRow = Math.max(183, rowsToWrite.length + 1);
  const validations = templateConfig.excelValidations || {};
  if (worksheet.dataValidations) {
    worksheet.dataValidations.model = {};
    for (const [colLetter, formula] of Object.entries(validations)) {
      const range = `${colLetter}2:${colLetter}${maxValRow}`;
      worksheet.dataValidations.add(range, {
        type: 'list',
        allowBlank: true,
        formulae: [formula]
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return {
    buffer,
    rowCount: rowsToWrite.length,
    sheetName: worksheet.name
  };
}

/**
 * Build a clean filename for the downloaded warehouse sheet.
 */
export function buildOutputFilename(customerCode) {
  const safeCode = (customerCode || 'warehouse')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '_');
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${safeCode}_outbound_${yyyy}-${mm}-${dd}.xlsx`;
}

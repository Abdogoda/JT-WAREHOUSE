/**
 * Header normalization, exact-match column detection, sheet-type detection,
 * and browser/Node workbook ingestion for VIP (EN/AR/ZH) and JMS sheets.
 */

const INVISIBLE_MARKS_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const APOSTROPHE_RE = /[\u2018\u2019\u201A\u201B\u02BC\uFF07`´']/g;
const PUNCTUATION_RE = /[.,:;!?'"()[\]{}\-_\/\\،؛؟]/g;

/**
 * Normalize a header label before exact comparison:
 * - strip invisible Unicode bidi/zero-width marks (RLM, LRM, etc.)
 * - convert full-width ASCII to half-width
 * - unify apostrophes and strip punctuation
 * - collapse whitespace, trim, and lowercase
 */
export function normalizeHeader(raw) {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  // Full-width ASCII -> half-width
  str = str.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)
  );
  str = str.replace(/\u3000/g, ' ');
  str = str.replace(INVISIBLE_MARKS_RE, '');
  str = str.replace(APOSTROPHE_RE, '');
  str = str.replace(PUNCTUATION_RE, ' ');
  str = str.replace(/\s+/g, ' ').trim().toLowerCase();
  return str;
}

/**
 * Safely extract plain text from an ExcelJS or SheetJS cell value.
 */
export function extractCellText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((seg) => seg.text ?? '').join('');
    }
    if ('result' in value && value.result !== undefined) {
      return extractCellText(value.result);
    }
    if ('text' in value && value.text !== undefined) {
      return extractCellText(value.text);
    }
    if ('v' in value && value.v !== undefined) {
      return extractCellText(value.v);
    }
  }
  return String(value);
}

/**
 * Detect required columns using exact normalized whole-header matching.
 * Never matches substrings (e.g., "Customer's pickup number" will NOT match pickup info).
 */
export function detectHeaders(rawHeaderRow, headersConfig) {
  const fields = headersConfig?.fields || {};
  const variantLookup = new Map();

  for (const [fieldKey, fieldDef] of Object.entries(fields)) {
    for (const variant of fieldDef.variants || []) {
      const norm = normalizeHeader(variant.text);
      if (norm && !variantLookup.has(norm)) {
        variantLookup.set(norm, { fieldKey, variant });
      }
    }
  }

  const columns = {};
  const matches = {};
  const foundHeaders = [];

  for (let idx = 0; idx < rawHeaderRow.length; idx++) {
    const raw = extractCellText(rawHeaderRow[idx]).trim();
    if (raw) {
      foundHeaders.push(raw);
    }
    const norm = normalizeHeader(raw);
    if (!norm) continue;
    const hit = variantLookup.get(norm);
    if (hit && columns[hit.fieldKey] === undefined) {
      columns[hit.fieldKey] = idx;
      matches[hit.fieldKey] = {
        index: idx,
        rawHeader: raw,
        system: hit.variant.system,
        language: hit.variant.language
      };
    }
  }

  const missing = [];
  for (const [fieldKey, fieldDef] of Object.entries(fields)) {
    if (fieldDef.required && columns[fieldKey] === undefined) {
      missing.push({ key: fieldKey, label: fieldDef.label });
    }
  }

  if (missing.length > 0) {
    const missingNames = missing.map((m) => m.label).join(', ');
    const foundPreview = foundHeaders.length > 0
      ? foundHeaders.join(', ')
      : '(no headers found)';
    return {
      ok: false,
      missing,
      columns,
      matches,
      foundHeaders,
      errorMessage:
        `The sheet must include the Waybill, Customer's pickup information, and Remarks columns. ` +
        `Missing: ${missingNames}. Found headers: ${foundPreview}.`
    };
  }

  return {
    ok: true,
    missing: [],
    columns,
    matches,
    foundHeaders,
    errorMessage: null
  };
}

/**
 * Detect whether the uploaded sheet is JMS or VIP (and its language).
 * Rule: if "Waybill Number" (or JMS remarks header) is present, OR any pickup cell contains JSON,
 * treat as JMS. Otherwise treat as VIP.
 */
export function detectSheetType(headerResult, orders) {
  const waybillMatch = headerResult?.matches?.waybill;
  const remarksMatch = headerResult?.matches?.remarks;
  const pickupMatch = headerResult?.matches?.pickup;

  const hasJmsHeader =
    waybillMatch?.system === 'JMS' || remarksMatch?.system === 'JMS';

  let hasJsonPickup = false;
  for (const order of orders || []) {
    const p = (order.pickup || '').trim();
    if (p.startsWith('[') || p.startsWith('{')) {
      try {
        const parsed = JSON.parse(p);
        if (parsed && typeof parsed === 'object') {
          hasJsonPickup = true;
          break;
        }
      } catch {
        // Check if it looks like truncated JSON with "sku" or "quantity"
        if (/"(sku|quantity|name)"\s*:/i.test(p)) {
          hasJsonPickup = true;
          break;
        }
      }
    }
  }

  if (hasJmsHeader || hasJsonPickup) {
    return {
      system: 'JMS',
      language: 'English',
      label: 'JMS',
      reason: hasJmsHeader && hasJsonPickup
        ? 'JMS headers and JSON pickup data'
        : hasJmsHeader
          ? `Matched JMS header "${waybillMatch?.system === 'JMS' ? waybillMatch.rawHeader : remarksMatch.rawHeader}"`
          : 'JSON detected in pickup information'
    };
  }

  const lang =
    waybillMatch?.language ||
    pickupMatch?.language ||
    remarksMatch?.language ||
    'English';

  return {
    system: 'VIP',
    language: lang,
    label: `VIP (${lang})`,
    reason: `Matched VIP ${lang} headers`
  };
}

/**
 * Read an Excel file ArrayBuffer into structured rows preserving 1-based Excel row numbers.
 * Uses ExcelJS first (best fidelity for .xlsx), with optional SheetJS fallback for legacy .xls.
 */
export async function readOrderSheet(arrayBuffer, { ExcelJS, XLSX } = {}) {
  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    throw new Error('The uploaded file is empty.');
  }

  let sheetName = '';
  let headerRow = [];
  let rawRows = [];

  let excelJsError = null;
  if (ExcelJS) {
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        throw new Error('The workbook does not contain any worksheets.');
      }
      sheetName = worksheet.name || 'Sheet1';

      const maxCol = Math.max(worksheet.columnCount || 0, worksheet.actualColumnCount || 0);
      const rowCount = worksheet.rowCount || 0;
      if (rowCount === 0) {
        throw new Error('The worksheet is empty.');
      }

      // Find the first non-empty row as header row (typically row 1)
      let headerRowNum = 0;
      for (let r = 1; r <= rowCount; r++) {
        const row = worksheet.getRow(r);
        const vals = [];
        let hasAny = false;
        const limit = Math.max(maxCol, row.cellCount || 0);
        for (let c = 1; c <= limit; c++) {
          const text = extractCellText(row.getCell(c).value);
          vals.push(text);
          if (text.trim() !== '') hasAny = true;
        }
        if (hasAny) {
          if (headerRowNum === 0) {
            headerRowNum = r;
            headerRow = vals;
          } else {
            rawRows.push({ excelRow: r, values: vals });
          }
        }
      }
    } catch (err) {
      excelJsError = err;
    }
  }

  if ((!ExcelJS || excelJsError) && XLSX) {
    try {
      const wb = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array', raw: false });
      const firstName = wb.SheetNames?.[0];
      if (!firstName) {
        throw new Error('The workbook does not contain any worksheets.');
      }
      sheetName = firstName;
      const ws = wb.Sheets[firstName];
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: true });
      headerRow = [];
      rawRows = [];
      let foundHeader = false;
      for (let i = 0; i < matrix.length; i++) {
        const vals = (matrix[i] || []).map((v) => extractCellText(v));
        const hasAny = vals.some((v) => v.trim() !== '');
        if (!hasAny) continue;
        if (!foundHeader) {
          foundHeader = true;
          headerRow = vals;
        } else {
          rawRows.push({ excelRow: i + 1, values: vals });
        }
      }
      excelJsError = null;
    } catch (xlsxErr) {
      throw new Error(
        `Could not read Excel file. Make sure it is a valid .xlsx or .xls workbook. (${xlsxErr.message})`
      );
    }
  } else if (excelJsError) {
    throw new Error(
      `Could not read Excel file. Make sure it is a valid .xlsx workbook. (${excelJsError.message})`
    );
  }

  if (headerRow.length === 0) {
    throw new Error('The worksheet is empty and has no header row.');
  }
  if (rawRows.length === 0) {
    throw new Error('The worksheet contains headers but no data rows.');
  }

  return { sheetName, headerRow, rawRows };
}

/**
 * Project raw workbook rows into order objects using detected column indices.
 */
export function extractOrdersFromRows(rawRows, columns) {
  const orders = [];
  for (const row of rawRows) {
    const waybill = extractCellText(row.values[columns.waybill]).trim();
    const pickup = extractCellText(row.values[columns.pickup]).trim();
    const remarks = extractCellText(row.values[columns.remarks]).trim();
    // Skip rows where all three key fields and all other cells are blank
    if (!waybill && !pickup && !remarks) {
      const anyNonEmpty = row.values.some((v) => extractCellText(v).trim() !== '');
      if (!anyNonEmpty) continue;
    }
    orders.push({
      excelRow: row.excelRow,
      waybill,
      pickup,
      remarks
    });
  }
  return orders;
}

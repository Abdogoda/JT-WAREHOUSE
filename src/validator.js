/**
 * Order-level & batch-level validation, duplicate waybill detection,
 * unknown SKU aggregation with copyable JSON snippets, and CSV error export.
 */

/**
 * Validate parsed orders and produce flattened output rows, issues list,
 * unknown SKU summary, and KPI totals.
 */
export function validateParsedOrders(parsedOrders) {
  const errors = [];
  const warnings = [];
  const outputRows = [];
  const unknownSkuMap = new Map();
  const waybillRowsMap = new Map();

  let okOrderCount = 0;
  let warningOrderCount = 0;
  let errorOrderCount = 0;
  let ignoredItemCount = 0;
  let discardedErrorCount = 0;

  // First pass: detect duplicate waybills across the sheet
  for (const order of parsedOrders) {
    if (!order.waybill) continue;
    const key = order.waybill.toLowerCase();
    if (!waybillRowsMap.has(key)) {
      waybillRowsMap.set(key, []);
    }
    waybillRowsMap.get(key).push(order.excelRow);
  }

  // Second pass: collect issues, unknown SKUs, and flat output rows
  for (const order of parsedOrders) {
    const orderWarnings = [...order.warnings];
    const orderErrors = [...order.errors];
    ignoredItemCount += order.ignored?.length || 0;
    discardedErrorCount += order.discardedCount || 0;

    if (order.waybill) {
      const occurrences = waybillRowsMap.get(order.waybill.toLowerCase()) || [];
      if (occurrences.length > 1) {
        const otherRows = occurrences.filter((r) => r !== order.excelRow);
        orderWarnings.push({
          code: 'DUPLICATE_WAYBILL',
          meta: { otherRows },
          reason: `Duplicate waybill in sheet (also on row${otherRows.length > 1 ? 's' : ''} ${otherRows.join(', ')})`,
          rawText: order.waybill
        });
      }
    }

    for (const err of orderErrors) {
      errors.push({
        severity: 'ERROR',
        excelRow: order.excelRow,
        waybill: order.waybill || '—',
        code: err.code,
        meta: err.meta || {},
        reason: err.reason,
        rawText: err.rawText || order.rawText || ''
      });
    }

    for (const warn of orderWarnings) {
      warnings.push({
        severity: 'WARNING',
        excelRow: order.excelRow,
        waybill: order.waybill || '—',
        code: warn.code,
        sku: warn.sku,
        meta: warn.meta || (warn.sku ? { sku: warn.sku } : {}),
        reason: warn.reason,
        rawText: warn.rawText || order.rawText || ''
      });
    }

    const orderOutcome =
      orderErrors.length > 0 ? 'ERROR' : orderWarnings.length > 0 ? 'WARNING' : 'OK';

    if (orderOutcome === 'ERROR') errorOrderCount++;
    else if (orderOutcome === 'WARNING') warningOrderCount++;
    else okOrderCount++;

    for (let itemIdx = 0; itemIdx < order.items.length; itemIdx++) {
      const item = order.items[itemIdx];
      if (item.verification === 'unknown' || item.verification === 'unverified') {
        const key = item.sku.toLowerCase();
        if (!unknownSkuMap.has(key)) {
          unknownSkuMap.set(key, {
            sku: item.sku,
            verification: item.verification,
            count: 0,
            totalQuantity: 0,
            waybills: []
          });
        }
        const entry = unknownSkuMap.get(key);
        entry.count += 1;
        entry.totalQuantity += item.quantity;
        if (order.waybill && !entry.waybills.includes(order.waybill)) {
          entry.waybills.push(order.waybill);
        }
      }

      const rowKey = item.fixKey ? `manual:${item.fixKey}` : `row:${order.excelRow}:${itemIdx}`;

      outputRows.push({
        rowKey,
        excelRow: order.excelRow,
        waybill: order.waybill,
        sku: item.sku,
        quantity: item.quantity,
        source: order.source,
        verification: item.verification,
        aliasFrom: item.aliasFrom || null,
        manual: Boolean(item.manual),
        fixKey: item.fixKey || null,
        rawText: item.rawText || order.rawText,
        orderHasError: orderErrors.length > 0,
        status: orderErrors.length > 0
          ? 'ERROR'
          : ((item.verification !== 'verified' && item.verification !== 'manual') || orderWarnings.length > 0 ? 'WARNING' : 'OK')
      });
    }
  }

  const unknownSkus = [...unknownSkuMap.values()].sort((a, b) => b.count - a.count);

  const summary = {
    totalOrders: parsedOrders.length,
    okOrders: okOrderCount,
    warningOrders: warningOrderCount,
    errorOrders: errorOrderCount,
    totalItems: outputRows.length,
    validItems: outputRows.filter((r) => !r.orderHasError).length,
    totalQuantity: outputRows.reduce((sum, r) => sum + r.quantity, 0),
    warningCount: warnings.length,
    errorCount: errors.length,
    unknownSkuCount: unknownSkus.length,
    ignoredItemCount,
    discardedErrorCount
  };

  return {
    summary,
    outputRows,
    errors,
    warnings,
    issues: [...errors, ...warnings],
    unknownSkus
  };
}

/**
 * Format unknown SKUs as a ready-to-paste JSON array snippet for data/customers.json.
 */
export function buildUnknownSkusJsonSnippet(unknownSkus) {
  const entries = (unknownSkus || []).map((u) => ({
    sku: u.sku,
    label: '',
    aliases: []
  }));
  return JSON.stringify(entries, null, 2);
}

/**
 * Escape a CSV field per RFC 4180.
 */
function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generate a UTF-8 BOM CSV string for errors (and optionally warnings).
 * Supports optional localized headers and reason/severity formatters.
 */
export function buildIssuesCsv(issues, options = {}) {
  const header = options.headers || ['Severity', 'Excel Row', 'Waybill', 'Code', 'Reason', 'Original Text'];
  const formatReason = options.formatReason || ((issue) => issue.reason);
  const formatSeverity = options.formatSeverity || ((issue) => issue.severity);

  const lines = [header.map(escapeCsv).join(',')];
  for (const issue of issues || []) {
    lines.push(
      [
        formatSeverity(issue),
        issue.excelRow,
        issue.waybill,
        issue.code,
        formatReason(issue),
        issue.rawText
      ].map(escapeCsv).join(',')
    );
  }
  return '\uFEFF' + lines.join('\r\n');
}

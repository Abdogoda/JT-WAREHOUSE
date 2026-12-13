/**
 * Multi-format warehouse order item parser.
 * Pure functions — zero DOM dependencies so it can be unit-tested directly.
 */

const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const NON_LATIN_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u4E00-\u9FFF\u3400-\u4DBF\u3000-\u303F]/g;

/**
 * Normalize raw cell text before parsing:
 * - Convert Arabic-Indic and Eastern Arabic-Indic digits to ASCII
 * - Convert full-width ASCII characters to half-width
 * - Remove RLM, LRM, zero-width marks
 * - Convert Arabic/full-width semicolons to ';'
 * - Convert multiplication symbols (×, ＊, standalone x/X between tokens) to '*'
 * - NEVER changes the letter case of SKUs
 */
export function normalizeItemText(raw) {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);

  // Strip invisible bidi / zero-width chars
  text = text.replace(INVISIBLE_RE, '');

  // Convert full-width ASCII (U+FF01..U+FF5E) to half-width ASCII
  text = text.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)
  );
  text = text.replace(/\u3000/g, ' ');

  // Convert Arabic-Indic and Eastern Arabic-Indic digits to ASCII 0-9
  text = text.replace(/[\u0660-\u0669]/g, (ch) =>
    String(ARABIC_INDIC_DIGITS.indexOf(ch))
  );
  text = text.replace(/[\u06F0-\u06F9]/g, (ch) =>
    String(EASTERN_ARABIC_DIGITS.indexOf(ch))
  );

  // Convert Arabic semicolon to standard semicolon
  text = text.replace(/؛/g, ';');

  // Convert × to *
  text = text.replace(/×/g, '*');

  // Convert x / X used as multiplication operator without touching SKUs like Tb-Accentbox
  // 1) "name x 1 x SKU" or "SKU x 2"
  text = text.replace(/(\s)[xX](\s)/g, '$1*$2');
  // 2) "SKU x2"
  text = text.replace(/(\s)[xX](\d+)(?=\s|$|;|,|\|)/g, ' * $2');
  // 3) "2x SKU" or "2 x SKU"
  text = text.replace(/(^|\s)(\d+)\s*[xX]\s+(?=\S)/g, '$1$2 * ');

  return text.trim();
}

/**
 * Normalize a product name for case-insensitive / whitespace-tolerant lookup
 * against ignoredNames and nameToSku.
 */
function normalizeNameKey(name) {
  return normalizeItemText(name).replace(/\s+/g, ' ').trim().toLowerCase();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a fast, longest-match-first lookup index for a selected customer.
 */
export function buildCustomerIndex(customer) {
  if (!customer) {
    return {
      hasCustomer: false,
      hasSkuList: false,
      customerCode: '',
      entries: [],
      byLower: new Map(),
      ignoredNames: [],
      nameToSku: []
    };
  }

  const entries = [];
  const byLower = new Map();
  const seenKeys = new Set();

  for (const item of customer.skus || []) {
    const canonical = String(item.sku || '').trim();
    if (!canonical) continue;
    const lowerCanonical = canonical.toLowerCase();
    byLower.set(lowerCanonical, canonical);
    if (!seenKeys.has(lowerCanonical)) {
      seenKeys.add(lowerCanonical);
      entries.push({ key: canonical, lower: lowerCanonical, canonicalSku: canonical, isAlias: false });
    }
    for (const alias of item.aliases || []) {
      const a = String(alias || '').trim();
      if (!a) continue;
      const lowerAlias = a.toLowerCase();
      if (!byLower.has(lowerAlias)) {
        byLower.set(lowerAlias, canonical);
      }
      if (!seenKeys.has(lowerAlias)) {
        seenKeys.add(lowerAlias);
        entries.push({ key: a, lower: lowerAlias, canonicalSku: canonical, isAlias: true });
      }
    }
  }

  // Sort longest first so e.g. "Tb-Accentboxcover" matches before "Tb-Accentbox" and "Tb-Accent"
  entries.sort((a, b) => b.key.length - a.key.length);

  // Precompile token-bounded regexes once per customer index
  for (const entry of entries) {
    entry.regex = new RegExp(
      `(?<![A-Za-z0-9_-])${escapeRegExp(entry.key)}(?![A-Za-z0-9_-])`,
      'i'
    );
  }

  const ignoredNames = (customer.ignoredNames || [])
    .map((n) => normalizeNameKey(n))
    .filter(Boolean);

  const nameToSku = Object.entries(customer.nameToSku || {})
    .map(([name, sku]) => ({
      rawName: name,
      normalizedName: normalizeNameKey(name),
      canonicalSku: byLower.get(String(sku).trim().toLowerCase()) || String(sku).trim()
    }))
    .filter((entry) => entry.normalizedName && entry.canonicalSku)
    .sort((a, b) => b.normalizedName.length - a.normalizedName.length);

  return {
    hasCustomer: true,
    hasSkuList: entries.length > 0,
    customerCode: customer.code || '',
    entries,
    byLower,
    ignoredNames,
    nameToSku
  };
}

/**
 * Validate a raw quantity token.
 * Returns { valid, missing, value, reason }
 */
function parseQuantityToken(raw) {
  if (raw === null || raw === undefined) {
    return { valid: true, missing: true, value: 1 };
  }
  const str = normalizeItemText(raw).trim();
  if (str === '') {
    return { valid: true, missing: true, value: 1 };
  }
  if (/^\d+$/.test(str)) {
    const n = Number.parseInt(str, 10);
    if (n > 0 && Number.isSafeInteger(n)) {
      return { valid: true, missing: false, value: n };
    }
    return { valid: false, missing: false, value: null, rawQty: str, reason: `Quantity "${str}" must be a positive integer` };
  }
  // Explicit negative or decimal number
  if (/^[+-]?\d+(\.\d+)?$/.test(str)) {
    return { valid: false, missing: false, value: null, rawQty: str, reason: `Quantity "${str}" must be a positive integer` };
  }
  return { valid: false, missing: false, value: null, rawQty: str, reason: `Invalid quantity "${str}"` };
}

function isIgnoredName(text, customerIndex) {
  if (!customerIndex || customerIndex.ignoredNames.length === 0) return false;
  const norm = normalizeNameKey(text);
  if (!norm) return false;
  return customerIndex.ignoredNames.some((ign) => norm === ign || norm.includes(ign));
}

function matchNameToSku(text, customerIndex) {
  if (!customerIndex || customerIndex.nameToSku.length === 0) return null;
  const norm = normalizeNameKey(text);
  if (!norm) return null;
  for (const mapping of customerIndex.nameToSku) {
    if (norm === mapping.normalizedName || norm.includes(mapping.normalizedName)) {
      return mapping.canonicalSku;
    }
  }
  return null;
}

/**
 * Resolve a raw SKU candidate against the customer's known SKU / alias list.
 */
function resolveSkuCandidate(rawSku, customerIndex) {
  const cleaned = String(rawSku || '').trim();
  if (!cleaned) return null;

  if (!customerIndex || !customerIndex.hasCustomer) {
    return { sku: cleaned, matchedFrom: 'pattern', verification: 'unverified', aliasFrom: null };
  }

  const lower = cleaned.toLowerCase();
  const canonical = customerIndex.byLower.get(lower);
  if (canonical) {
    return {
      sku: canonical,
      matchedFrom: 'known',
      verification: 'verified',
      aliasFrom: canonical.toLowerCase() !== lower ? cleaned : null
    };
  }

  return {
    sku: cleaned,
    matchedFrom: 'pattern',
    verification: customerIndex.hasSkuList ? 'unknown' : 'unverified',
    aliasFrom: null
  };
}

/**
 * Resolve a manually entered SKU + quantity for a missing-SKU slot.
 * If the SKU (or alias) exists in the selected customer's list, normalizes it to canonical casing.
 */
function resolveManualItem(manualEntry, customerIndex, rawText, fixKey) {
  const cleanedSku = String(manualEntry?.sku ?? '').trim();
  if (!cleanedSku) return null;

  const parsedQty = Number.parseInt(String(manualEntry?.quantity ?? 1), 10);
  const quantity = Number.isSafeInteger(parsedQty) && parsedQty > 0 ? parsedQty : 1;

  let sku = cleanedSku;
  let verification = 'manual';
  let aliasFrom = null;

  if (customerIndex?.hasCustomer) {
    const lower = cleanedSku.toLowerCase();
    const canonical = customerIndex.byLower.get(lower);
    if (canonical) {
      sku = canonical;
      verification = 'verified';
      aliasFrom = canonical.toLowerCase() !== lower ? cleanedSku : null;
    }
  }

  return {
    sku,
    quantity,
    verification,
    aliasFrom,
    manual: true,
    fixKey,
    rawText: rawText || ''
  };
}

/**
 * Search a text chunk for any known SKU or alias (longest match first, case-insensitive, token-bounded).
 */
function findKnownSkuInChunk(chunk, customerIndex) {
  if (!customerIndex || customerIndex.entries.length === 0) return null;

  for (const entry of customerIndex.entries) {
    const match = entry.regex.exec(chunk);
    if (match) {
      return {
        canonicalSku: entry.canonicalSku,
        matchedText: match[0],
        index: match.index,
        endIndex: match.index + match[0].length,
        isAlias: entry.isAlias
      };
    }
  }
  return null;
}

/**
 * Extract an ASCII SKU-like code token directly attached to '*' on a side string.
 * Arabic and Chinese text are always treated as product names and ignored.
 */
function extractAttachedCodeToken(sideText, attachmentSide) {
  const stripped = sideText.replace(NON_LATIN_SCRIPT_RE, ' ').trim();
  if (!stripped) return '';
  const tokens = stripped.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';

  const candidate = (attachmentSide === 'end' ? tokens[tokens.length - 1] : tokens[0])
    .replace(/^[,.:;()[\]{}]+|[,.:;()[\]{}]+$/g, '');

  // Accept alphanumeric/hyphen/underscore/dot codes (no spaces, at least 1 letter or digit)
  if (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(candidate)) {
    return candidate;
  }
  return '';
}

const COLON_SKU_QTY_RE = /^([A-Za-z0-9][A-Za-z0-9._-]*)\s*[-–—]\s*([+-]?\d+(?:\.\d+)?)\s*:/;
const COLON_SKU_QTY_SPLIT_RE = /[,،]\s*(?=[A-Za-z0-9][A-Za-z0-9._-]*\s*[-–—]\s*[+-]?\d+(?:\.\d+)?\s*:)/;

/**
 * Split normalized text into individual item chunks.
 * Handles ';', newlines, '|', comma-separated items (both '*' and 'SKU-qty:name' formats),
 * and space/delimiter-separated remarks like "Tb-GR*1 Tb-6000*1".
 */
export function splitIntoChunks(normalizedText) {
  const primaryParts = normalizedText
    .split(/[;\r\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];

  for (const part of primaryParts) {
    // Check comma separation for "SKU-qty:name,SKU-qty:name" format
    if ((part.includes(',') || part.includes('،')) && COLON_SKU_QTY_RE.test(part)) {
      const colonParts = part.split(COLON_SKU_QTY_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
      if (colonParts.length >= 2) {
        for (const cp of colonParts) {
          chunks.push(cp);
        }
        continue;
      }
    }

    // Check comma separation when multiple comma-separated segments each contain '*'
    if (part.includes(',') || part.includes('،')) {
      const commaParts = part.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
      if (commaParts.length >= 2 && commaParts.every((p) => p.includes('*'))) {
        for (const cp of commaParts) {
          splitSpaceSeparatedTokens(cp, chunks);
        }
        continue;
      }
      // Fallback when no '*' is present: comma-separated segments each containing '+'
      if (!part.includes('*') && commaParts.length >= 2 && commaParts.every((p) => p.includes('+'))) {
        for (const cp of commaParts) {
          splitSpaceSeparatedTokens(cp, chunks);
        }
        continue;
      }
    }
    splitSpaceSeparatedTokens(part, chunks);
  }

  return chunks;
}

/**
 * Inside a chunk (especially Remarks or compact pickup text), split multiple
 * "SKU*qty" (or "qty*SKU") pairs separated by spaces or item delimiters
 * such as '-', '–', '—', '+', '/', '&', ',', '،' when 2+ pairs cover the chunk.
 * If no '*' is present, falls back to splitting multiple "SKU+qty" / "qty+SKU" pairs.
 */
function splitSpaceSeparatedTokens(chunk, out) {
  const sepOnlyRe = /^[\s\-–—+/&,،]*$/;

  const pairRe = /([^\s*,;|+/&،–—-][^\s*,;|+/&،]*)\s*\*\s*([+-]?\d+(?:\.\d+)?)/g;
  const matches = [...chunk.matchAll(pairRe)];
  if (matches.length >= 2) {
    const remainder = chunk.replace(pairRe, '').trim();
    if (sepOnlyRe.test(remainder)) {
      for (const m of matches) {
        out.push(`${m[1]}*${m[2]}`);
      }
      return;
    }
  }

  const revPairRe = /(\d+)\s*\*\s*([A-Za-z0-9][A-Za-z0-9._-]*)/g;
  const revMatches = [...chunk.matchAll(revPairRe)];
  if (revMatches.length >= 2) {
    const remainder = chunk.replace(revPairRe, '').trim();
    if (sepOnlyRe.test(remainder)) {
      for (const m of revMatches) {
        out.push(`${m[2]}*${m[1]}`);
      }
      return;
    }
  }

  // Fallback when no '*' is present: split 2+ "SKU+qty" or "qty+SKU" pairs separated by spaces / '-', '/', '&', ','
  if (!chunk.includes('*') && chunk.includes('+')) {
    const plusSepOnlyRe = /^[\s\-–—/&,،]*$/;

    const plusPairRe = /([^\s*+,;|/&،–—-][^\s*+,;|/&،]*)\s*\+\s*(\d+(?:\.\d+)?)/g;
    const plusMatches = [...chunk.matchAll(plusPairRe)];
    if (plusMatches.length >= 2) {
      const remainder = chunk.replace(plusPairRe, '').trim();
      if (plusSepOnlyRe.test(remainder)) {
        for (const m of plusMatches) {
          out.push(`${m[1]}+${m[2]}`);
        }
        return;
      }
    }

    const revPlusPairRe = /(\d+(?:\.\d+)?)\s*\+\s*([A-Za-z0-9][A-Za-z0-9._-]*)/g;
    const revPlusMatches = [...chunk.matchAll(revPlusPairRe)];
    if (revPlusMatches.length >= 2) {
      const remainder = chunk.replace(revPlusPairRe, '').trim();
      if (plusSepOnlyRe.test(remainder)) {
        for (const m of revPlusMatches) {
          out.push(`${m[2]}+${m[1]}`);
        }
        return;
      }
    }
  }

  out.push(chunk);
}

/**
 * Parse a single text chunk into an item, ignored entry, or error.
 */
function parseTextChunk(chunk, customerIndex) {
  const starParts = chunk.split('*').map((s) => s.trim());

  // --- 1. Explicit 3-part VIP structure: "name * qty * code" ---
  if (starParts.length >= 3) {
    const namePart = starParts.slice(0, -2).join(' * ').trim();
    const qtyPart = starParts[starParts.length - 2];
    const codePart = starParts[starParts.length - 1];

    // If the code slot is empty (e.g., "000 * 1 * ;" or "تقييم النطق بالذكاء الاصطناعي * 1 * ;")
    if (!codePart) {
      if (isIgnoredName(namePart, customerIndex)) {
        return { kind: 'ignored', name: namePart, rawText: chunk };
      }
      const mappedSku = matchNameToSku(namePart, customerIndex);
      if (mappedSku) {
        const qtyRes = parseQuantityToken(qtyPart);
        if (!qtyRes.valid) {
          return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? '', suggestedSku: mappedSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
        }
        const warnings = [];
        if (qtyRes.missing) {
          warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk });
        }
        return {
          kind: 'item',
          item: { sku: mappedSku, quantity: qtyRes.value, verification: 'verified', rawText: chunk },
          warnings
        };
      }
      const suggestedQtyRes = parseQuantityToken(qtyPart);
      return {
        kind: 'error',
        code: 'MISSING_SKU',
        reason: 'Item has no SKU',
        rawText: chunk,
        meta: {
          itemName: namePart || chunk,
          suggestedQty: suggestedQtyRes.valid ? suggestedQtyRes.value : 1
        }
      };
    }

    // Code slot is present
    const qtyRes = parseQuantityToken(qtyPart);
    if (!qtyRes.valid) {
      const knownInCodeErr = findKnownSkuInChunk(codePart, customerIndex);
      const suggestedSku = knownInCodeErr ? knownInCodeErr.canonicalSku : (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(codePart) ? codePart : '');
      return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? '', suggestedSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
    }

    // Prefer known SKU match inside codePart first, else clean codePart
    const knownInCode = findKnownSkuInChunk(codePart, customerIndex);
    const resolved = knownInCode
      ? {
          sku: knownInCode.canonicalSku,
          verification: 'verified',
          aliasFrom: knownInCode.isAlias ? knownInCode.matchedText : null
        }
      : resolveSkuCandidate(codePart, customerIndex);

    const warnings = [];
    if (qtyRes.missing) {
      warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk });
    }
    if (resolved.verification === 'unknown') {
      warnings.push({
        code: 'UNKNOWN_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is not in the customer's SKU list`,
        rawText: chunk
      });
    } else if (resolved.verification === 'unverified') {
      warnings.push({
        code: 'UNVERIFIED_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`,
        rawText: chunk
      });
    }

    return {
      kind: 'item',
      item: {
        sku: resolved.sku,
        quantity: qtyRes.value,
        verification: resolved.verification,
        aliasFrom: resolved.aliasFrom || null,
        rawText: chunk
      },
      warnings
    };
  }

  // --- 1b. Colon-prefixed "SKU-qty:Product Name" structure (e.g., "411-1:عسل جينسينج (عبوتين)") ---
  if (starParts.length < 3) {
    const colonMatch = COLON_SKU_QTY_RE.exec(chunk);
    if (colonMatch) {
      const rawSku = colonMatch[1].trim();
      const rawQty = colonMatch[2].trim();
      const qtyRes = parseQuantityToken(rawQty);
      if (!qtyRes.valid) {
        return {
          kind: 'error',
          code: 'INVALID_QTY',
          meta: { qty: qtyRes.rawQty ?? rawQty, suggestedSku: rawSku, suggestedQty: 1 },
          reason: qtyRes.reason,
          rawText: chunk
        };
      }
      const resolved = resolveSkuCandidate(rawSku, customerIndex);
      const warnings = [];
      if (resolved.verification === 'unknown') {
        warnings.push({
          code: 'UNKNOWN_SKU',
          sku: resolved.sku,
          reason: `SKU "${resolved.sku}" is not in the customer's SKU list`,
          rawText: chunk
        });
      } else if (resolved.verification === 'unverified') {
        warnings.push({
          code: 'UNVERIFIED_SKU',
          sku: resolved.sku,
          reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`,
          rawText: chunk
        });
      }
      return {
        kind: 'item',
        item: {
          sku: resolved.sku,
          quantity: qtyRes.value,
          verification: resolved.verification,
          aliasFrom: resolved.aliasFrom || null,
          rawText: chunk
        },
        warnings
      };
    }
  }

  // --- 2. Known SKU match first (reliable regardless of token order) ---
  const knownMatch = findKnownSkuInChunk(chunk, customerIndex);
  if (knownMatch) {
    const before = chunk.slice(0, knownMatch.index);
    const after = chunk.slice(knownMatch.endIndex);
    const warnings = [];
    let qtyRes = null;

    // Look for "* <qty>" directly after the SKU
    const afterStar = /^\s*\*\s*([^\s*]+)/.exec(after);
    // Look for "<qty> *" directly before the SKU
    const beforeStar = /([^\s*]+)\s*\*\s*$/.exec(before);

    if (afterStar) {
      qtyRes = parseQuantityToken(afterStar[1]);
    } else if (beforeStar) {
      qtyRes = parseQuantityToken(beforeStar[1]);
    } else if (starParts.length === 2) {
      const [left, right] = starParts;
      const otherSide = left.toLowerCase().includes(knownMatch.matchedText.toLowerCase())
        ? right
        : left;
      const numToken = otherSide.split(/\s+/)[0] || '';
      qtyRes = parseQuantityToken(numToken);
    } else if (!chunk.includes('*') && chunk.includes('+')) {
      // Fallback when no '*' is found: look for "+ <qty>" or "<qty> +"
      const afterPlus = /^\s*\+\s*([+-]?\d+(?:\.\d+)?)(?=\s|$)/.exec(after);
      const beforePlus = /(?:^|\s)([+-]?\d+(?:\.\d+)?)\s*\+\s*$/.exec(before);
      const trailingPlus = /\+\s*([+-]?\d+(?:\.\d+)?)\s*$/.exec(after);
      if (afterPlus) {
        qtyRes = parseQuantityToken(afterPlus[1]);
      } else if (beforePlus) {
        qtyRes = parseQuantityToken(beforePlus[1]);
      } else if (trailingPlus) {
        qtyRes = parseQuantityToken(trailingPlus[1]);
      } else {
        qtyRes = { valid: true, missing: true, value: 1 };
      }
    } else {
      qtyRes = { valid: true, missing: true, value: 1 };
    }

    if (!qtyRes.valid) {
      return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? '', suggestedSku: knownMatch.canonicalSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
    }
    if (qtyRes.missing) {
      warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk });
    }

    return {
      kind: 'item',
      item: {
        sku: knownMatch.canonicalSku,
        quantity: qtyRes.value,
        verification: 'verified',
        aliasFrom: knownMatch.isAlias ? knownMatch.matchedText : null,
        rawText: chunk
      },
      warnings
    };
  }

  // --- 3. Pattern fallback for 2-part chunks ("SKU*qty", "name SKU*qty", "SKU*qty name", "qty*SKU") ---
  if (starParts.length === 2) {
    const [left, right] = starParts;
    const warnings = [];

    const rightFirstToken = (right.split(/\s+/)[0] || '').trim();
    const leftLastToken = (left.split(/\s+/).pop() || '').trim();
    const numLikeRe = /^[+-]?\d+(?:\.\d+)?$/;

    let rawSku = '';
    let rawQty = null;

    // Case 3a: "SKU * qty" or "name SKU * qty" or "SKU * qty name"
    if (rightFirstToken && numLikeRe.test(rightFirstToken)) {
      rawQty = rightFirstToken;
      rawSku = extractAttachedCodeToken(left, 'end');
    } else if (leftLastToken && numLikeRe.test(leftLastToken)) {
      // Case 3b: "qty * SKU" or "name qty * SKU"
      rawQty = leftLastToken;
      rawSku = extractAttachedCodeToken(right, 'start');
    } else if (!right && left) {
      // e.g. "SKU *" (missing qty)
      rawSku = extractAttachedCodeToken(left, 'end');
      rawQty = '';
    } else {
      // Neither side is numeric; check if right is an invalid qty for a code on the left
      const leftCode = extractAttachedCodeToken(left, 'end');
      const rightCode = extractAttachedCodeToken(right, 'start');
      if (leftCode && right && !NON_LATIN_SCRIPT_RE.test(right) && !right.includes(' ')) {
        return {
          kind: 'error',
          code: 'INVALID_QTY',
          meta: { qty: right, suggestedSku: leftCode, suggestedQty: 1 },
          reason: `Quantity "${right}" must be a positive integer`,
          rawText: chunk
        };
      }
      if (leftCode && !rightCode) {
        rawSku = leftCode;
        rawQty = '';
      } else if (rightCode && !leftCode) {
        rawSku = rightCode;
        rawQty = '';
      }
    }

    if (!rawSku) {
      if (isIgnoredName(chunk, customerIndex)) {
        return { kind: 'ignored', name: chunk, rawText: chunk };
      }
      const mappedSku = matchNameToSku(chunk, customerIndex);
      if (mappedSku) {
        const qtyRes = parseQuantityToken(rawQty);
        if (!qtyRes.valid) {
          return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? '', suggestedSku: mappedSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
        }
        if (qtyRes.missing) {
          warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk });
        }
        return {
          kind: 'item',
          item: { sku: mappedSku, quantity: qtyRes.value, verification: 'verified', rawText: chunk },
          warnings
        };
      }
      const suggestedQtyRes = parseQuantityToken(rawQty);
      const inferredName =
        rawQty !== null && rawQty !== ''
          ? (rightFirstToken === rawQty ? left : leftLastToken === rawQty ? right : chunk).trim() || chunk
          : chunk;
      return {
        kind: 'error',
        code: 'MISSING_SKU',
        reason: 'Item has no SKU',
        rawText: chunk,
        meta: {
          itemName: inferredName,
          suggestedQty: suggestedQtyRes.valid ? suggestedQtyRes.value : 1
        }
      };
    }

    const qtyRes = parseQuantityToken(rawQty);
    if (!qtyRes.valid) {
      return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? '', suggestedSku: rawSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
    }
    if (qtyRes.missing) {
      warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk });
    }

    const resolved = resolveSkuCandidate(rawSku, customerIndex);
    if (resolved.verification === 'unknown') {
      warnings.push({
        code: 'UNKNOWN_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is not in the customer's SKU list`,
        rawText: chunk
      });
    } else if (resolved.verification === 'unverified') {
      warnings.push({
        code: 'UNVERIFIED_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`,
        rawText: chunk
      });
    }

    return {
      kind: 'item',
      item: {
        sku: resolved.sku,
        quantity: qtyRes.value,
        verification: resolved.verification,
        aliasFrom: resolved.aliasFrom || null,
        rawText: chunk
      },
      warnings
    };
  }

  // --- 3b. '+' fallback when no '*' separator is present (e.g., "otaderol plus+3", "SKU+2", "3+SKU", "name + 2 + SKU") ---
  if (chunk.includes('+')) {
    const plusParts = chunk.split('+').map((s) => s.trim());
    const numLikeRe = /^[+-]?\d+(?:\.\d+)?$/;

    // 3-part '+' structure: "name + qty + code" when qty slot is numeric
    if (plusParts.length >= 3) {
      const namePart = plusParts.slice(0, -2).join(' + ').trim();
      const qtyPart = plusParts[plusParts.length - 2];
      const codePart = plusParts[plusParts.length - 1];
      if (numLikeRe.test(qtyPart)) {
        if (!codePart) {
          if (isIgnoredName(namePart, customerIndex)) {
            return { kind: 'ignored', name: namePart, rawText: chunk };
          }
          const mapped = matchNameToSku(namePart, customerIndex);
          if (mapped) {
            const qtyRes = parseQuantityToken(qtyPart);
            if (!qtyRes.valid) {
              return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? qtyPart, suggestedSku: mapped, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
            }
            return {
              kind: 'item',
              item: { sku: mapped, quantity: qtyRes.value, verification: 'verified', rawText: chunk },
              warnings: []
            };
          }
          const suggestedQtyRes = parseQuantityToken(qtyPart);
          return {
            kind: 'error',
            code: 'MISSING_SKU',
            reason: 'Item has no SKU',
            rawText: chunk,
            meta: { itemName: namePart || chunk, suggestedQty: suggestedQtyRes.valid ? suggestedQtyRes.value : 1 }
          };
        }

        const qtyRes = parseQuantityToken(qtyPart);
        if (!qtyRes.valid) {
          const knownInCode = findKnownSkuInChunk(codePart, customerIndex);
          const suggestedSku = knownInCode ? knownInCode.canonicalSku : codePart;
          return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? qtyPart, suggestedSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
        }
        const knownInCode = findKnownSkuInChunk(codePart, customerIndex);
        const resolved = knownInCode
          ? { sku: knownInCode.canonicalSku, verification: 'verified', aliasFrom: knownInCode.isAlias ? knownInCode.matchedText : null }
          : resolveSkuCandidate(codePart, customerIndex);
        const warnings = [];
        if (resolved.verification === 'unknown') {
          warnings.push({ code: 'UNKNOWN_SKU', sku: resolved.sku, reason: `SKU "${resolved.sku}" is not in the customer's SKU list`, rawText: chunk });
        } else if (resolved.verification === 'unverified') {
          warnings.push({ code: 'UNVERIFIED_SKU', sku: resolved.sku, reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`, rawText: chunk });
        }
        return {
          kind: 'item',
          item: { sku: resolved.sku, quantity: qtyRes.value, verification: resolved.verification, aliasFrom: resolved.aliasFrom || null, rawText: chunk },
          warnings
        };
      }
    }

    // 2-part '+' structure: "SKU/name + qty" or "qty + SKU/name"
    if (plusParts.length === 2) {
      const [left, right] = plusParts;
      const rightFirstToken = (right.split(/\s+/)[0] || '').trim();
      const leftLastToken = (left.split(/\s+/).pop() || '').trim();

      let skuSide = '';
      let attachSide = 'end';
      let rawQty = null;

      if (rightFirstToken && numLikeRe.test(rightFirstToken)) {
        rawQty = rightFirstToken;
        skuSide = left;
        attachSide = 'end';
      } else if (leftLastToken && numLikeRe.test(leftLastToken)) {
        rawQty = leftLastToken;
        skuSide = right;
        attachSide = 'start';
      }

      if (rawQty !== null && skuSide) {
        if (isIgnoredName(skuSide, customerIndex)) {
          return { kind: 'ignored', name: skuSide, rawText: chunk };
        }
        const mapped = matchNameToSku(skuSide, customerIndex);
        if (mapped) {
          const qtyRes = parseQuantityToken(rawQty);
          if (!qtyRes.valid) {
            return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? rawQty, suggestedSku: mapped, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
          }
          return {
            kind: 'item',
            item: { sku: mapped, quantity: qtyRes.value, verification: 'verified', rawText: chunk },
            warnings: []
          };
        }

        let rawSku = '';
        if (NON_LATIN_SCRIPT_RE.test(skuSide)) {
          rawSku = extractAttachedCodeToken(skuSide, attachSide);
        } else {
          const cleanedSide = skuSide.replace(/\s+/g, ' ').trim();
          const words = cleanedSide.split(' ').filter(Boolean);
          if (words.length === 1) {
            rawSku = extractAttachedCodeToken(cleanedSide, attachSide);
          } else if (words.length > 1) {
            const edgeToken = extractAttachedCodeToken(cleanedSide, attachSide);
            // If the edge token looks like an explicit alphanumeric/hyphen code (e.g. "Classic T-Shirt HM585"), take it;
            // otherwise keep the full Latin phrase as the SKU (e.g. "otaderol plus")
            if (edgeToken && /[\d-]/.test(edgeToken)) {
              rawSku = edgeToken;
            } else if (/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/.test(cleanedSide)) {
              rawSku = cleanedSide;
            }
          }
        }

        if (!rawSku) {
          const suggestedQtyRes = parseQuantityToken(rawQty);
          return {
            kind: 'error',
            code: 'MISSING_SKU',
            reason: 'Item has no SKU',
            rawText: chunk,
            meta: { itemName: skuSide, suggestedQty: suggestedQtyRes.valid ? suggestedQtyRes.value : 1 }
          };
        }

        const qtyRes = parseQuantityToken(rawQty);
        if (!qtyRes.valid) {
          return { kind: 'error', code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? rawQty, suggestedSku: rawSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunk };
        }

        const resolved = resolveSkuCandidate(rawSku, customerIndex);
        const warnings = [];
        if (resolved.verification === 'unknown') {
          warnings.push({ code: 'UNKNOWN_SKU', sku: resolved.sku, reason: `SKU "${resolved.sku}" is not in the customer's SKU list`, rawText: chunk });
        } else if (resolved.verification === 'unverified') {
          warnings.push({ code: 'UNVERIFIED_SKU', sku: resolved.sku, reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`, rawText: chunk });
        }

        return {
          kind: 'item',
          item: {
            sku: resolved.sku,
            quantity: qtyRes.value,
            verification: resolved.verification,
            aliasFrom: resolved.aliasFrom || null,
            rawText: chunk
          },
          warnings
        };
      }
    }
  }

  // --- 4. 1-part chunk (no '*' or '+' separator) ---
  if (isIgnoredName(chunk, customerIndex)) {
    return { kind: 'ignored', name: chunk, rawText: chunk };
  }
  const mappedSku = matchNameToSku(chunk, customerIndex);
  if (mappedSku) {
    return {
      kind: 'item',
      item: { sku: mappedSku, quantity: 1, verification: 'verified', rawText: chunk },
      warnings: [{ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk }]
    };
  }

  // Single SKU-like code containing letters+digits or hyphen with no spaces (e.g., "Tb-6000")
  if (!chunk.includes(' ') && !NON_LATIN_SCRIPT_RE.test(chunk) && /^(?=.*[A-Za-z])(?=.*[\d-])[A-Za-z0-9._-]+$/.test(chunk)) {
    const resolved = resolveSkuCandidate(chunk, customerIndex);
    const warnings = [
      { code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunk }
    ];
    if (resolved.verification === 'unknown') {
      warnings.push({
        code: 'UNKNOWN_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is not in the customer's SKU list`,
        rawText: chunk
      });
    } else if (resolved.verification === 'unverified') {
      warnings.push({
        code: 'UNVERIFIED_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`,
        rawText: chunk
      });
    }
    return {
      kind: 'item',
      item: { sku: resolved.sku, quantity: 1, verification: resolved.verification, rawText: chunk },
      warnings
    };
  }

  return {
    kind: 'error',
    code: 'MISSING_SKU',
    reason: 'Item has no SKU',
    rawText: chunk,
    meta: {
      itemName: chunk,
      suggestedQty: 1
    }
  };
}

/**
 * Parse a JMS JSON pickup string. Returns null if JSON parsing fails (triggering text fallback).
 */
function tryParseJsonItems(rawText, customerIndex, excelRow, manualSkus, isDiscarded) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  const list = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' ? [parsed] : null);
  if (!list) return null;

  const items = [];
  const errors = [];
  const warnings = [];
  const ignored = [];
  let discardedCount = 0;

  for (let idx = 0; idx < list.length; idx++) {
    const entry = list[idx];
    const fixKey = `${excelRow}:json:${idx}`;

    if (!entry || typeof entry !== 'object') {
      const rawEntry = JSON.stringify(entry);
      const manualItem = manualSkus?.[fixKey]
        ? resolveManualItem(manualSkus[fixKey], customerIndex, rawEntry, fixKey)
        : null;
      if (manualItem) {
        items.push(manualItem);
      } else if (isDiscarded(fixKey)) {
        discardedCount++;
      } else {
        errors.push({
          code: 'MISSING_SKU',
          reason: 'Invalid JSON item entry',
          rawText: rawEntry,
          meta: { fixKey, errorKey: fixKey, itemName: rawEntry, suggestedQty: 1 }
        });
      }
      continue;
    }

    const rawName = String(entry.name ?? entry.title ?? entry.productName ?? '').trim();
    const rawSku = String(entry.sku ?? entry.SKU ?? entry.code ?? '').trim();
    const rawQty = entry.quantity ?? entry.qty ?? entry.count;
    const chunkLabel = rawSku ? `${rawName ? rawName + ' | ' : ''}${rawSku} * ${rawQty ?? ''}` : (rawName || JSON.stringify(entry));

    if (!rawSku) {
      if (isIgnoredName(rawName, customerIndex)) {
        ignored.push({ name: rawName, rawText: chunkLabel });
        continue;
      }
      const mapped = matchNameToSku(rawName, customerIndex);
      if (!mapped) {
        const manualItem = manualSkus?.[fixKey]
          ? resolveManualItem(manualSkus[fixKey], customerIndex, chunkLabel, fixKey)
          : null;
        if (manualItem) {
          items.push(manualItem);
          continue;
        }
        if (isDiscarded(fixKey)) {
          discardedCount++;
          continue;
        }
        const suggestedQtyRes = parseQuantityToken(rawQty);
        errors.push({
          code: 'MISSING_SKU',
          reason: 'Item has no SKU',
          rawText: chunkLabel,
          meta: {
            fixKey,
            errorKey: fixKey,
            itemName: rawName || chunkLabel,
            suggestedQty: suggestedQtyRes.valid ? suggestedQtyRes.value : 1
          }
        });
        continue;
      }
      const qtyRes = parseQuantityToken(rawQty);
      if (!qtyRes.valid) {
        const manualItem = manualSkus?.[fixKey]
          ? resolveManualItem(manualSkus[fixKey], customerIndex, chunkLabel, fixKey)
          : null;
        if (manualItem) {
          items.push(manualItem);
          continue;
        }
        if (isDiscarded(fixKey)) {
          discardedCount++;
          continue;
        }
        errors.push({ code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? rawQty, fixKey, errorKey: fixKey, suggestedSku: mapped, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunkLabel });
        continue;
      }
      if (qtyRes.missing) {
        warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunkLabel });
      }
      items.push({ sku: mapped, quantity: qtyRes.value, verification: 'verified', rawText: chunkLabel });
      continue;
    }

    const qtyRes = parseQuantityToken(rawQty);
    if (!qtyRes.valid) {
      const manualItem = manualSkus?.[fixKey]
        ? resolveManualItem(manualSkus[fixKey], customerIndex, chunkLabel, fixKey)
        : null;
      if (manualItem) {
        items.push(manualItem);
        continue;
      }
      if (isDiscarded(fixKey)) {
        discardedCount++;
        continue;
      }
      errors.push({ code: 'INVALID_QTY', meta: { qty: qtyRes.rawQty ?? rawQty, fixKey, errorKey: fixKey, suggestedSku: rawSku, suggestedQty: 1 }, reason: qtyRes.reason, rawText: chunkLabel });
      continue;
    }
    if (qtyRes.missing) {
      warnings.push({ code: 'DEFAULT_QTY', reason: 'Quantity missing; defaulted to 1', rawText: chunkLabel });
    }

    const resolved = resolveSkuCandidate(rawSku, customerIndex);
    if (resolved.verification === 'unknown') {
      warnings.push({
        code: 'UNKNOWN_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is not in the customer's SKU list`,
        rawText: chunkLabel
      });
    } else if (resolved.verification === 'unverified') {
      warnings.push({
        code: 'UNVERIFIED_SKU',
        sku: resolved.sku,
        reason: `SKU "${resolved.sku}" is unverified (no customer SKU list)`,
        rawText: chunkLabel
      });
    }

    items.push({
      sku: resolved.sku,
      quantity: qtyRes.value,
      verification: resolved.verification,
      aliasFrom: resolved.aliasFrom || null,
      rawText: chunkLabel
    });
  }

  return { items, errors, warnings, ignored, discardedCount };
}

/**
 * Optionally merge duplicate SKUs (case-insensitive) within the same waybill,
 * preserving first-seen order and casing.
 */
export function mergeOrderItems(items) {
  const merged = [];
  const byLower = new Map();

  for (const item of items) {
    const key = item.sku.toLowerCase();
    const existing = byLower.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      if (item.manual) existing.manual = true;
    } else {
      const clone = { ...item };
      byLower.set(key, clone);
      merged.push(clone);
    }
  }
  return merged;
}

/**
 * Parse a single order row ({ excelRow, waybill, pickup, remarks }).
 */
export function parseOrderRow(order, customerIndex, options = {}) {
  const manualWaybill = options.manualWaybills?.[order.excelRow];
  const waybill = String(manualWaybill || order.waybill || '').trim();
  const pickupRaw = String(order.pickup || '').trim();
  const remarksRaw = String(order.remarks || '').trim();

  const items = [];
  const errors = [];
  const warnings = [];
  const ignored = [];
  let discardedCount = 0;

  const manualSkus = options.manualSkus || null;
  const discardedSet = options.discardedErrors || null;
  const discardAllErrors = Boolean(options.discardAllErrors);
  const isDiscarded = (key) => Boolean(discardAllErrors || (discardedSet && discardedSet.has(key)));

  const source = pickupRaw ? 'pickup' : remarksRaw ? 'remarks' : null;
  const rawText = pickupRaw || remarksRaw;

  if (!waybill) {
    const wbKey = `${order.excelRow}:missing_waybill`;
    if (isDiscarded(wbKey)) {
      // Discarding a missing-waybill row drops the entire un-exportable order cleanly
      return {
        excelRow: order.excelRow,
        waybill: '',
        source: null,
        rawText,
        items: [],
        errors: [],
        warnings: [],
        ignored: [],
        discardedCount: 1,
        outcome: 'OK'
      };
    }
    errors.push({
      code: 'MISSING_WAYBILL',
      reason: 'Missing waybill number',
      meta: { errorKey: wbKey },
      rawText: pickupRaw || remarksRaw
    });
  }

  if (!source) {
    const fixKey = `${order.excelRow}:empty`;
    const manualItem = manualSkus?.[fixKey]
      ? resolveManualItem(manualSkus[fixKey], customerIndex, '', fixKey)
      : null;

    if (manualItem) {
      items.push(manualItem);
    } else if (isDiscarded(fixKey)) {
      discardedCount++;
    } else {
      errors.push({
        code: 'EMPTY_ORDER',
        reason: 'No items found in pickup information or remarks',
        rawText: '',
        meta: { fixKey, errorKey: fixKey, itemName: '', suggestedQty: 1 }
      });
    }

    const outcome =
      errors.length > 0 ? 'ERROR' : warnings.length > 0 ? 'WARNING' : 'OK';

    return {
      excelRow: order.excelRow,
      waybill,
      source: manualItem ? 'manual' : null,
      rawText: '',
      items,
      errors,
      warnings,
      ignored,
      discardedCount,
      outcome
    };
  }

  // Try JSON path first when text starts with [ or {
  let handledByJson = false;
  if (rawText.startsWith('[') || rawText.startsWith('{')) {
    const jsonResult = tryParseJsonItems(rawText, customerIndex, order.excelRow, manualSkus, isDiscarded);
    if (jsonResult) {
      handledByJson = true;
      items.push(...jsonResult.items);
      errors.push(...jsonResult.errors);
      warnings.push(...jsonResult.warnings);
      ignored.push(...jsonResult.ignored);
      discardedCount += jsonResult.discardedCount || 0;
    } else {
      warnings.push({
        code: 'MALFORMED_JSON_FALLBACK',
        reason: 'Malformed or truncated JSON in pickup information; fell back to text parser',
        rawText
      });
    }
  }

  if (!handledByJson) {
    const normalized = normalizeItemText(rawText);
    const chunks = splitIntoChunks(normalized);

    if (chunks.length === 0) {
      const fixKey = `${order.excelRow}:empty`;
      const manualItem = manualSkus?.[fixKey]
        ? resolveManualItem(manualSkus[fixKey], customerIndex, rawText, fixKey)
        : null;
      if (manualItem) {
        items.push(manualItem);
      } else if (isDiscarded(fixKey)) {
        discardedCount++;
      } else {
        errors.push({
          code: 'EMPTY_ORDER',
          reason: 'No items found in pickup information or remarks',
          rawText,
          meta: { fixKey, errorKey: fixKey, itemName: '', suggestedQty: 1 }
        });
      }
    } else {
      for (let chunkIdx = 0; chunkIdx < chunks.length; chunkIdx++) {
        const chunk = chunks[chunkIdx];
        const res = parseTextChunk(chunk, customerIndex);
        if (res.kind === 'item') {
          items.push(res.item);
          if (res.warnings?.length) warnings.push(...res.warnings);
        } else if (res.kind === 'ignored') {
          ignored.push({ name: res.name, rawText: res.rawText });
        } else if (res.kind === 'error') {
          const errorKey = `${order.excelRow}:chunk:${chunkIdx}`;
          if (res.code === 'MISSING_SKU' || res.code === 'INVALID_QTY') {
            const manualItem = manualSkus?.[errorKey]
              ? resolveManualItem(manualSkus[errorKey], customerIndex, res.rawText, errorKey)
              : null;
            if (manualItem) {
              items.push(manualItem);
            } else if (isDiscarded(errorKey)) {
              discardedCount++;
            } else {
              errors.push({
                code: res.code,
                reason: res.reason,
                meta: { ...(res.meta || {}), fixKey: errorKey, errorKey },
                rawText: res.rawText
              });
            }
          } else if (isDiscarded(errorKey)) {
            discardedCount++;
          } else {
            errors.push({
              code: res.code,
              reason: res.reason,
              meta: { ...(res.meta || {}), errorKey },
              rawText: res.rawText
            });
          }
        }
      }
    }
  }

  // If every chunk in the order was ignored and no items/errors/discards exist, flag empty order
  if (items.length === 0 && errors.length === 0 && discardedCount === 0) {
    const fixKey = `${order.excelRow}:ignored`;
    const manualItem = manualSkus?.[fixKey]
      ? resolveManualItem(manualSkus[fixKey], customerIndex, rawText, fixKey)
      : null;
    if (manualItem) {
      items.push(manualItem);
    } else if (isDiscarded(fixKey)) {
      discardedCount++;
    } else {
      errors.push({
        code: 'EMPTY_ALL_IGNORED',
        reason: 'No shippable items found (all entries were ignored)',
        rawText,
        meta: { fixKey, errorKey: fixKey, itemName: '', suggestedQty: 1 }
      });
    }
  }

  const finalItems = options.mergeDuplicateSkus ? mergeOrderItems(items) : items;

  const outcome =
    errors.length > 0 ? 'ERROR' : warnings.length > 0 ? 'WARNING' : 'OK';

  return {
    excelRow: order.excelRow,
    waybill,
    source,
    rawText,
    items: finalItems,
    errors,
    warnings,
    ignored,
    discardedCount,
    outcome
  };
}

/**
 * Parse all orders synchronously (ideal for unit tests and small sheets).
 */
export function parseOrdersSync(orders, customer, options = {}) {
  const customerIndex = buildCustomerIndex(customer);
  return orders.map((order) => parseOrderRow(order, customerIndex, options));
}

/**
 * Parse thousands of orders in non-blocking chunks with progress callbacks for the browser UI.
 */
export async function parseOrdersChunked(orders, customer, options = {}, onProgress = null) {
  const customerIndex = buildCustomerIndex(customer);
  const chunkSize = options.chunkSize || 250;
  const results = new Array(orders.length);

  for (let i = 0; i < orders.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, orders.length);
    for (let j = i; j < end; j++) {
      results[j] = parseOrderRow(orders[j], customerIndex, options);
    }
    if (onProgress) {
      onProgress(end, orders.length);
    }
    if (end < orders.length) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return results;
}

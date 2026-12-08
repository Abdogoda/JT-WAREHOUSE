/**
 * Customer catalog management backed by localStorage, using data/customers.json as the base seed.
 * Supports full Add / Modify / Delete CRUD in localStorage, canonical comparison against the
 * base JSON file to detect mismatches, and clean customers.json export.
 */

const STORAGE_KEYS = {
  SELECTED_CUSTOMER: 'jnt_woc_selected_customer_v1',
  CATALOG: 'jnt_woc_customers_catalog_v1'
};

/**
 * Parse a user-pasted SKU list (one per line or comma/semicolon-separated) into SKU objects.
 * Supports optional "SKU | Label" or "SKU (alias1, alias2)" or plain "SKU" lines.
 */
export function parsePastedSkus(text) {
  if (!text || !text.trim()) return [];
  const rawTokens = text
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set();
  const skus = [];
  for (const token of rawTokens) {
    const lower = token.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    skus.push({ sku: token, label: '', aliases: [] });
  }
  return skus;
}

/**
 * Normalize a single customer record into a clean canonical shape.
 */
export function normalizeCustomerRecord(c) {
  const code = String(c?.code ?? '').trim();
  const name = String(c?.name ?? code).trim();
  const skus = (Array.isArray(c?.skus) ? c.skus : [])
    .map((s) => ({
      sku: String(s?.sku ?? '').trim(),
      label: String(s?.label ?? '').trim(),
      aliases: (Array.isArray(s?.aliases) ? s.aliases : [])
        .map((a) => String(a ?? '').trim())
        .filter(Boolean)
    }))
    .filter((s) => s.sku.length > 0);

  const ignoredNames = (Array.isArray(c?.ignoredNames) ? c.ignoredNames : [])
    .map((n) => String(n ?? '').trim())
    .filter(Boolean);

  const nameToSku = {};
  if (c?.nameToSku && typeof c.nameToSku === 'object') {
    for (const [k, v] of Object.entries(c.nameToSku)) {
      const nk = String(k).trim();
      const nv = String(v ?? '').trim();
      if (nk && nv) nameToSku[nk] = nv;
    }
  }

  return { code, name, skus, ignoredNames, nameToSku };
}

/**
 * Normalize an entire customer catalog into a canonical structure.
 */
export function normalizeCatalog(catalog) {
  const customers = (Array.isArray(catalog?.customers) ? catalog.customers : [])
    .map(normalizeCustomerRecord)
    .filter((c) => c.code.length > 0);
  return { customers };
}

/**
 * Build a deterministic canonical JSON string for accurate equality comparison
 * (insensitive to key order or formatting differences).
 */
function canonicalCustomerFingerprint(customer) {
  const c = normalizeCustomerRecord(customer);
  const sortedSkus = [...c.skus]
    .map((s) => ({
      sku: s.sku,
      label: s.label,
      aliases: [...s.aliases].sort()
    }))
    .sort((a, b) => a.sku.localeCompare(b.sku));

  const sortedIgnored = [...c.ignoredNames].sort();
  const sortedNameToSku = Object.keys(c.nameToSku)
    .sort()
    .reduce((acc, k) => {
      acc[k] = c.nameToSku[k];
      return acc;
    }, {});

  return JSON.stringify({
    code: c.code,
    name: c.name,
    skus: sortedSkus,
    ignoredNames: sortedIgnored,
    nameToSku: sortedNameToSku
  });
}

/**
 * Compare the active localStorage catalog against the base data/customers.json catalog.
 * Returns { matches, added, modified, deleted } so the UI can show a persistent mismatch warning.
 */
export function compareCustomerCatalogs(baseCatalog, localCatalog) {
  const base = normalizeCatalog(baseCatalog);
  const local = normalizeCatalog(localCatalog);

  const baseMap = new Map(base.customers.map((c) => [c.code.toLowerCase(), c]));
  const localMap = new Map(local.customers.map((c) => [c.code.toLowerCase(), c]));

  const added = [];
  const modified = [];
  const deleted = [];

  for (const [key, localCust] of localMap.entries()) {
    const baseCust = baseMap.get(key);
    if (!baseCust) {
      added.push(localCust.code);
    } else if (canonicalCustomerFingerprint(baseCust) !== canonicalCustomerFingerprint(localCust)) {
      modified.push(localCust.code);
    }
  }

  for (const [key, baseCust] of baseMap.entries()) {
    if (!localMap.has(key)) {
      deleted.push(baseCust.code);
    }
  }

  const matches = added.length === 0 && modified.length === 0 && deleted.length === 0;
  return { matches, added, modified, deleted };
}

/**
 * Load customer catalog from localStorage.
 * If localStorage has no catalog yet, seed it from baseCatalog (data/customers.json) and persist.
 */
export function loadOrSeedCatalog(baseCatalog, storage = globalThis.localStorage) {
  const normalizedBase = normalizeCatalog(baseCatalog);
  try {
    const raw = storage?.getItem(STORAGE_KEYS.CATALOG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.customers)) {
        return normalizeCatalog(parsed);
      }
    }
  } catch {
    // Corrupted localStorage entry — re-seed from base JSON
  }

  saveCatalog(normalizedBase, storage);
  return normalizedBase;
}

/**
 * Persist the full customer catalog to localStorage.
 */
export function saveCatalog(catalog, storage = globalThis.localStorage) {
  const clean = normalizeCatalog(catalog);
  try {
    storage?.setItem(STORAGE_KEYS.CATALOG, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

/**
 * Reset localStorage catalog back to base data/customers.json.
 */
export function resetCatalogToBase(baseCatalog, storage = globalThis.localStorage) {
  return saveCatalog(baseCatalog, storage);
}

/**
 * Add a new customer to the catalog (pure + returns updated catalog).
 */
export function addCustomerToCatalog(catalog, newCustomer) {
  const clean = normalizeCatalog(catalog);
  const record = normalizeCustomerRecord(newCustomer);
  if (!record.code) throw new Error('Customer code is required.');
  if (clean.customers.some((c) => c.code.toLowerCase() === record.code.toLowerCase())) {
    throw new Error(`Customer "${record.code}" already exists.`);
  }
  return { customers: [...clean.customers, record] };
}

/**
 * Modify an existing customer record (matched by originalCode) in the catalog.
 */
export function updateCustomerInCatalog(catalog, originalCode, updatedCustomer) {
  const clean = normalizeCatalog(catalog);
  const origLower = String(originalCode || '').trim().toLowerCase();
  const record = normalizeCustomerRecord(updatedCustomer);
  if (!record.code) throw new Error('Customer code is required.');

  const idx = clean.customers.findIndex((c) => c.code.toLowerCase() === origLower);
  if (idx === -1) throw new Error(`Customer "${originalCode}" not found.`);

  // Prevent renaming to another existing customer's code
  const conflict = clean.customers.findIndex(
    (c, i) => i !== idx && c.code.toLowerCase() === record.code.toLowerCase()
  );
  if (conflict !== -1) {
    throw new Error(`Customer "${record.code}" already exists.`);
  }

  const next = [...clean.customers];
  next[idx] = record;
  return { customers: next };
}

/**
 * Delete a customer by code from the catalog.
 */
export function deleteCustomerFromCatalog(catalog, code) {
  const clean = normalizeCatalog(catalog);
  const lower = String(code || '').trim().toLowerCase();
  return {
    customers: clean.customers.filter((c) => c.code.toLowerCase() !== lower)
  };
}

/**
 * Append one or more SKUs to a specific customer in the catalog (skipping duplicates).
 */
export function addSkusToCustomer(catalog, customerCode, skusToAdd) {
  const clean = normalizeCatalog(catalog);
  const lower = String(customerCode || '').trim().toLowerCase();
  const idx = clean.customers.findIndex((c) => c.code.toLowerCase() === lower);
  if (idx === -1) return { catalog: clean, addedCount: 0 };

  const cust = clean.customers[idx];
  const existing = new Set(cust.skus.map((s) => s.sku.toLowerCase()));
  const appended = [];

  for (const s of skusToAdd || []) {
    const skuStr = String(typeof s === 'string' ? s : s?.sku ?? '').trim();
    if (!skuStr || existing.has(skuStr.toLowerCase())) continue;
    existing.add(skuStr.toLowerCase());
    appended.push({
      sku: skuStr,
      label: typeof s === 'object' ? String(s?.label ?? '').trim() : '',
      aliases: typeof s === 'object' && Array.isArray(s?.aliases) ? [...s.aliases] : []
    });
  }

  if (appended.length === 0) return { catalog: clean, addedCount: 0 };

  const next = [...clean.customers];
  next[idx] = { ...cust, skus: [...cust.skus, ...appended] };
  return { catalog: { customers: next }, addedCount: appended.length };
}

/**
 * Produce clean JSON suitable for committing back to data/customers.json.
 */
export function serializeCustomersJson(catalog) {
  const clean = normalizeCatalog(catalog);
  return JSON.stringify(clean, null, 2) + '\n';
}

export function loadSelectedCustomerCode(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(STORAGE_KEYS.SELECTED_CUSTOMER) || '';
  } catch {
    return '';
  }
}

export function saveSelectedCustomerCode(code, storage = globalThis.localStorage) {
  try {
    if (code) storage?.setItem(STORAGE_KEYS.SELECTED_CUSTOMER, code);
    else storage?.removeItem(STORAGE_KEYS.SELECTED_CUSTOMER);
  } catch {
    // Ignore
  }
}

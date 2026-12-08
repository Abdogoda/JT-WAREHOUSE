/**
 * Main application controller for the J&T Express Warehouse Order Converter.
 * Wires the J&T Express hero/results layout, multilingual i18n (AR/EN/ZH),
 * Light/Dark/Device theme, localStorage-backed customer CRUD & mismatch strip,
 * Settings popup modal, chunked parsing, validation, and ExcelJS template export.
 */

import { detectHeaders, detectSheetType, extractOrdersFromRows, readOrderSheet } from './headers.js';
import { parseOrdersChunked } from './parser.js';
import {
  buildIssuesCsv,
  buildUnknownSkusJsonSnippet,
  validateParsedOrders
} from './validator.js';
import {
  addCustomerToCatalog,
  addSkusToCustomer,
  compareCustomerCatalogs,
  deleteCustomerFromCatalog,
  loadOrSeedCatalog,
  loadSelectedCustomerCode,
  parsePastedSkus,
  saveCatalog,
  saveSelectedCustomerCode,
  serializeCustomersJson,
  updateCustomerInCatalog
} from './customers.js';
import {
  buildOutputFilename,
  createDefaultSettings,
  generateWarehouseWorkbook,
  loadSettings,
  saveSettings
} from './exporter.js';
import {
  applyStaticTranslations,
  getLang,
  loadSavedLang,
  setLang,
  t,
  tIssueReason,
  tSheetType,
  TRANSLATIONS
} from './i18n.js';
import { getTheme, initTheme, setTheme } from './theme.js';
import {
  animateCountUp,
  escapeHtml,
  renderSettingsForm,
  showToast,
  triggerFileDownload
} from './ui.js';

const PAGE_SIZE = 100;
const PREVIEW_COMPACT_LIMIT = 10;

const state = {
  headersConfig: null,
  templateConfig: null,
  templateBuffer: null,
  baseCustomers: null,
  catalog: { customers: [] },
  catalogDiff: { matches: true, added: [], modified: [], deleted: [] },
  selectedCustomerCode: '',
  editingCustomerOriginalCode: '',
  settings: null,

  // Uploaded file state
  fileName: '',
  sheetName: '',
  sheetType: null,
  rawOrders: [],

  // Fatal error descriptor (re-translatable across language switches)
  fatalError: null,

  // Parsed & validated results
  parsedOrders: [],
  validation: null,

  // UI view state
  showAllItems: false,
  issuesFilter: 'ALL', // 'ALL' | 'ERROR' | 'WARNING'
  searchQuery: '',
  statusFilter: 'ALL',
  previewPage: 1,
  highlightedCustomerIdx: -1
};

function getSelectedCustomer() {
  if (!state.selectedCustomerCode) return null;
  const lower = state.selectedCustomerCode.toLowerCase();
  return state.catalog.customers.find((c) => c.code.toLowerCase() === lower) || null;
}

/* ============================================================
   Catalog Mismatch Strip (localStorage vs base customers.json)
   ============================================================ */

function syncCatalogMismatchStatus() {
  if (!state.baseCustomers) return;
  state.catalogDiff = compareCustomerCatalogs(state.baseCustomers, state.catalog);
  renderCatalogMismatchBanner();
}

function renderCatalogMismatchBanner() {
  const warnIcon = document.getElementById('customers-mismatch-icon');
  const popover = document.getElementById('customers-mismatch-popover');
  const diffEl = document.getElementById('catalog-mismatch-diff');
  const headerBtn = document.getElementById('btn-download-customers-header');
  const diff = state.catalogDiff;

  if (!warnIcon) return;

  if (diff.matches) {
    warnIcon.classList.add('hidden');
    popover?.classList.add('hidden');
    headerBtn?.classList.remove('border-amber-300/80', 'bg-amber-500/20');
    return;
  }

  warnIcon.classList.remove('hidden');
  headerBtn?.classList.add('border-amber-300/80', 'bg-amber-500/20');

  const parts = [];
  if (diff.added.length > 0) parts.push(t('catalogMismatchDiffAdded', { list: diff.added.join(', ') }));
  if (diff.modified.length > 0) parts.push(t('catalogMismatchDiffModified', { list: diff.modified.join(', ') }));
  if (diff.deleted.length > 0) parts.push(t('catalogMismatchDiffDeleted', { list: diff.deleted.join(', ') }));
  if (diffEl) diffEl.textContent = parts.join('  •  ');
}

/* ============================================================
   Language & Theme Dropdown Controls
   ============================================================ */

const THEME_ICONS = {
  light: '<svg class="w-3.5 h-3.5 text-amber-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>',
  dark: '<svg class="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>',
  system: '<svg class="w-3.5 h-3.5 text-white/90" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>'
};

function closeHeaderMenus() {
  document.getElementById('lang-menu')?.classList.add('hidden');
  document.getElementById('theme-menu')?.classList.add('hidden');
  document.getElementById('customers-mismatch-popover')?.classList.add('hidden');
  document.getElementById('btn-lang-dropdown')?.setAttribute('aria-expanded', 'false');
  document.getElementById('btn-theme-dropdown')?.setAttribute('aria-expanded', 'false');
}

const LANG_FLAGS = {
  en: '<svg class="w-4 h-3 rounded-[2px] shadow-sm ring-1 ring-white/25" viewBox="0 0 24 16"><rect width="24" height="16" fill="#B22234"/><path d="M0 2.5h24M0 5.5h24M0 8.5h24M0 11.5h24M0 14.5h24" stroke="#fff" stroke-width="1.3"/><rect width="10.5" height="8.5" fill="#3C3B6E"/><g fill="#fff"><circle cx="2" cy="2" r=".6"/><circle cx="5.2" cy="2" r=".6"/><circle cx="8.4" cy="2" r=".6"/><circle cx="3.6" cy="4.2" r=".6"/><circle cx="6.8" cy="4.2" r=".6"/><circle cx="2" cy="6.4" r=".6"/><circle cx="5.2" cy="6.4" r=".6"/><circle cx="8.4" cy="6.4" r=".6"/></g></svg>',
  ar: '<svg class="w-4 h-3 rounded-[2px] shadow-sm ring-1 ring-white/25" viewBox="0 0 24 16"><rect width="24" height="5.34" fill="#CE1126"/><rect y="5.34" width="24" height="5.32" fill="#FFFFFF"/><rect y="10.66" width="24" height="5.34" fill="#000000"/><circle cx="12" cy="8" r="1.45" fill="#C09300"/></svg>',
  zh: '<svg class="w-4 h-3 rounded-[2px] shadow-sm ring-1 ring-white/25" viewBox="0 0 24 16"><rect width="24" height="16" fill="#DE2910"/><polygon points="5,2.2 5.7,4.3 7.9,4.3 6.1,5.6 6.8,7.7 5,6.4 3.2,7.7 3.9,5.6 2.1,4.3 4.3,4.3" fill="#FFDE00"/><circle cx="9.6" cy="2.6" r=".65" fill="#FFDE00"/><circle cx="11.1" cy="4.2" r=".65" fill="#FFDE00"/><circle cx="11.1" cy="6.4" r=".65" fill="#FFDE00"/><circle cx="9.6" cy="8" r=".65" fill="#FFDE00"/></svg>'
};

function syncLanguageControls() {
  const active = getLang();
  const flagEl = document.getElementById('lang-current-flag');
  const labelEl = document.getElementById('lang-current-label');
  const shortEl = document.getElementById('lang-current-short');
  if (flagEl) flagEl.innerHTML = LANG_FLAGS[active] || LANG_FLAGS.ar;
  if (labelEl) labelEl.textContent = TRANSLATIONS[active]?._name || 'العربية';
  if (shortEl) shortEl.textContent = TRANSLATIONS[active]?._short || 'عربي';

  document.querySelectorAll('#lang-menu [data-lang]').forEach((btn) => {
    const isSelected = btn.dataset.lang === active;
    btn.setAttribute('aria-selected', String(isSelected));
    btn.classList.toggle('font-bold', isSelected);
    btn.querySelector('.lang-check')?.classList.toggle('hidden', !isSelected);
  });
}

function syncThemeControls() {
  const active = getTheme();
  const iconEl = document.getElementById('theme-current-icon');
  const labelEl = document.getElementById('theme-current-label');
  const key = active === 'light' ? 'themeLight' : active === 'dark' ? 'themeDark' : 'themeSystem';

  if (iconEl) iconEl.innerHTML = THEME_ICONS[active] || THEME_ICONS.light;
  if (labelEl) {
    labelEl.setAttribute('data-i18n', key);
    labelEl.textContent = t(key);
  }

  document.querySelectorAll('#theme-menu [data-theme]').forEach((btn) => {
    const isSelected = btn.dataset.theme === active;
    btn.setAttribute('aria-selected', String(isSelected));
    btn.classList.toggle('font-bold', isSelected);
    btn.querySelector('.theme-check')?.classList.toggle('hidden', !isSelected);
  });
}

function renderAllForLanguage() {
  applyStaticTranslations(document);
  syncLanguageControls();
  syncThemeControls();
  if (state.templateConfig && state.settings) {
    syncSettingsUi();
  }
  renderCatalogMismatchBanner();
  syncCustomerUi();
  renderFatalErrorBanner();
  if (state.validation) {
    renderResults();
  }
}

/* ============================================================
   Modal Helpers
   ============================================================ */

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.add('hidden');
  const anyOpen =
    !document.getElementById('settings-modal').classList.contains('hidden') ||
    !document.getElementById('edit-customer-modal').classList.contains('hidden');
  if (!anyOpen) {
    document.body.classList.remove('overflow-hidden');
  }
}

function hideAppLoader() {
  const loader = document.getElementById('app-loader');
  if (!loader) return;
  loader.classList.add('loader-fade-out');
  setTimeout(() => loader.classList.add('hidden'), 340);
}

function showProcessingLoader(pct, label) {
  const overlay = document.getElementById('processing-loader');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  document.getElementById('processing-loader-label').textContent = label;
  const clamped = Math.min(100, Math.max(0, Math.round(pct)));
  document.getElementById('processing-loader-pct').textContent = `${clamped}%`;
  document.getElementById('processing-loader-bar').style.width = `${clamped}%`;
}

function hideProcessingLoader() {
  document.getElementById('processing-loader')?.classList.add('hidden');
}

/* ============================================================
   Bootstrap
   ============================================================ */

async function init() {
  const loadStart = performance.now();
  initTheme(() => syncThemeControls());
  syncThemeControls();

  setLang(loadSavedLang());
  applyStaticTranslations(document);
  syncLanguageControls();

  bindHeaderSwitchers();

  try {
    const [headersRes, templateRes, customersRes, xlsxRes] = await Promise.all([
      fetch('./config/headers.json'),
      fetch('./config/template.json'),
      fetch('./data/customers.json', { cache: 'no-store' }),
      fetch('./template/warehouse_template.xlsx')
    ]);

    if (!headersRes.ok || !templateRes.ok || !customersRes.ok) {
      throw new Error('Failed to load application configuration files.');
    }

    state.headersConfig = await headersRes.json();
    state.templateConfig = await templateRes.json();
    state.baseCustomers = await customersRes.json();
    if (xlsxRes.ok) {
      state.templateBuffer = await xlsxRes.arrayBuffer();
    }

    state.catalog = loadOrSeedCatalog(state.baseCustomers);
    syncCatalogMismatchStatus();

    state.settings = loadSettings(state.templateConfig);
    state.selectedCustomerCode = loadSelectedCustomerCode();

    if (state.selectedCustomerCode && !getSelectedCustomer()) {
      state.selectedCustomerCode = '';
    }

    bindEvents();
    renderAllForLanguage();
  } catch (err) {
    console.error(err);
    setFatalError({
      titleKey: 'errInitTitle',
      msgKey: 'errInitMsg',
      params: { detail: err.message }
    });
  } finally {
    const elapsed = performance.now() - loadStart;
    const minSplash = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 0 : 420;
    const wait = Math.max(0, minSplash - elapsed);
    setTimeout(hideAppLoader, wait);
  }
}

function setFatalError(descriptor) {
  state.fatalError = descriptor;
  renderFatalErrorBanner();
}

function clearFatalError() {
  state.fatalError = null;
  document.getElementById('fatal-error-banner').classList.add('hidden');
}

function renderFatalErrorBanner() {
  const banner = document.getElementById('fatal-error-banner');
  if (!state.fatalError) {
    banner.classList.add('hidden');
    return;
  }
  const err = state.fatalError;
  document.getElementById('fatal-error-title').textContent = t(err.titleKey);
  if (err.type === 'MISSING_COLS') {
    const missingLocalized = err.missingKeys
      .map((k) => {
        if (k === 'waybill') return t('errMissingFieldWaybill');
        if (k === 'pickup') return t('errMissingFieldPickup');
        if (k === 'remarks') return t('errMissingFieldRemarks');
        return k;
      })
      .join(', ');
    const foundText = err.foundHeaders?.length ? err.foundHeaders.join(', ') : t('noHeadersFound');
    document.getElementById('fatal-error-message').textContent = t('errMissingColsMsg', {
      missing: missingLocalized,
      found: foundText
    });
  } else if (err.rawMessage) {
    document.getElementById('fatal-error-message').textContent = err.rawMessage;
  } else {
    document.getElementById('fatal-error-message').textContent = t(err.msgKey, err.params || {});
  }
  banner.classList.remove('hidden');
}

/* ============================================================
   Customer Combobox, Edit Modal, Delete & SKU Reference Panel
   ============================================================ */

function filterCustomers(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return state.catalog.customers;
  return state.catalog.customers.filter(
    (c) => c.code.toLowerCase().includes(q) || (c.name || '').toLowerCase().includes(q)
  );
}

function renderCustomerDropdown(query = '') {
  const listEl = document.getElementById('customer-dropdown-list');
  const inputEl = document.getElementById('customer-search-input');
  const matches = filterCustomers(query);
  const baseCodes = new Set(
    (state.baseCustomers?.customers || []).map((c) => c.code.toLowerCase())
  );

  listEl.innerHTML = '';
  state.highlightedCustomerIdx = matches.length > 0 ? 0 : -1;

  if (matches.length === 0) {
    const li = document.createElement('li');
    li.className = 'px-4 py-3 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2';
    li.innerHTML = `
      <span>${escapeHtml(t('noCustomerMatches', { query }))}</span>
      <button type="button" class="text-brand-600 dark:text-brand-400 font-semibold hover:underline" data-action="create-from-query">${escapeHtml(t('btnAddNewInline'))}</button>
    `;
    li.querySelector('[data-action="create-from-query"]').addEventListener('click', () => {
      closeCustomerDropdown();
      openNewCustomerForm(query.trim());
    });
    listEl.appendChild(li);
  } else {
    matches.forEach((customer, idx) => {
      const isLocalOnly = !baseCodes.has(customer.code.toLowerCase());
      const li = document.createElement('li');
      li.role = 'option';
      li.dataset.code = customer.code;
      li.className =
        'px-3.5 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs hover:bg-brand-50/80 dark:hover:bg-brand-950/40 transition-colors ' +
        (idx === 0 ? 'bg-slate-50 dark:bg-slate-800/70' : '');
      li.innerHTML = `
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-mono font-bold text-navy-900 dark:text-white" dir="ltr">${escapeHtml(customer.code)}</span>
            <span class="text-slate-700 dark:text-slate-300 font-medium truncate">${escapeHtml(customer.name)}</span>
            ${isLocalOnly ? `<span class="badge-info text-[10px] py-0 px-1.5">${escapeHtml(t('badgeNew'))}</span>` : ''}
          </div>
        </div>
        <span class="text-[11px] text-slate-400 shrink-0">${escapeHtml(t('skuCountShort', { count: customer.skus.length }))}</span>
      `;
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        selectCustomer(customer.code);
      });
      listEl.appendChild(li);
    });
  }

  listEl.classList.remove('hidden');
  inputEl.setAttribute('aria-expanded', 'true');
}

function closeCustomerDropdown() {
  document.getElementById('customer-dropdown-list').classList.add('hidden');
  document.getElementById('customer-search-input').setAttribute('aria-expanded', 'false');
}

async function selectCustomer(code) {
  state.selectedCustomerCode = code;
  saveSelectedCustomerCode(code);
  closeCustomerDropdown();
  syncCustomerUi();

  if (state.rawOrders.length > 0) {
    await runParsingPipeline();
  }
}

function syncCustomerUi() {
  const customer = getSelectedCustomer();
  const inputEl = document.getElementById('customer-search-input');
  const clearBtn = document.getElementById('btn-clear-customer');
  const activeCard = document.getElementById('selected-customer-card');
  const skuPanel = document.getElementById('sku-reference-panel');
  const toggleSkuBtn = document.getElementById('btn-toggle-sku-panel');

  if (customer) {
    inputEl.value = `${customer.code} — ${customer.name}`;
    clearBtn.classList.remove('hidden');
    activeCard.classList.remove('hidden');
    document.getElementById('active-customer-code').textContent = customer.code;
    document.getElementById('active-customer-name').textContent = customer.name;

    const aliasCount = customer.skus.reduce((sum, s) => sum + (s.aliases?.length || 0), 0);
    const ignoredCount = customer.ignoredNames?.length || 0;
    const parts = [
      t(customer.skus.length === 1 ? 'customerMetaSkus' : 'customerMetaSkusPlural', { count: customer.skus.length })
    ];
    if (aliasCount) {
      parts.push(t(aliasCount === 1 ? 'customerMetaAliases' : 'customerMetaAliasesPlural', { count: aliasCount }));
    }
    if (ignoredCount) {
      parts.push(t('customerMetaIgnored', { count: ignoredCount }));
    }
    document.getElementById('active-customer-meta').textContent = parts.join(' • ');

    const isSkuHidden = skuPanel.classList.contains('hidden');
    toggleSkuBtn.textContent = isSkuHidden ? t('btnViewSkus') : t('btnHideSkus');

    renderSkuReferenceList();
  } else {
    inputEl.value = '';
    clearBtn.classList.add('hidden');
    activeCard.classList.add('hidden');
    skuPanel.classList.add('hidden');
  }
}

function renderSkuReferenceList() {
  const customer = getSelectedCustomer();
  const container = document.getElementById('sku-list-container');
  const filterVal = (document.getElementById('sku-filter-input')?.value || '').trim().toLowerCase();
  const countBadge = document.getElementById('sku-count-badge');
  const ignoredNote = document.getElementById('sku-ignored-note');

  if (!customer || !container) return;

  const filtered = customer.skus.filter((s) => {
    if (!filterVal) return true;
    return (
      s.sku.toLowerCase().includes(filterVal) ||
      (s.label || '').toLowerCase().includes(filterVal) ||
      (s.aliases || []).some((a) => a.toLowerCase().includes(filterVal))
    );
  });

  countBadge.textContent = t('skuCountRatio', { shown: filtered.length, total: customer.skus.length });
  ignoredNote.textContent = customer.ignoredNames?.length
    ? t('skuIgnoredCount', { count: customer.ignoredNames.length })
    : t('skuIgnoredNone');

  if (filtered.length === 0) {
    container.innerHTML = `<p class="py-4 text-center text-slate-400">${escapeHtml(customer.skus.length === 0 ? t('skuEmptyNone') : t('skuEmptyFilter'))}</p>`;
    return;
  }

  container.innerHTML = filtered
    .map(
      (s) => `
      <div class="py-2 flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="font-mono font-bold text-navy-900 dark:text-white" dir="ltr">${escapeHtml(s.sku)}</div>
          ${s.label ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="auto">${escapeHtml(s.label)}</div>` : ''}
        </div>
        ${
          s.aliases?.length
            ? `<div class="flex flex-wrap gap-1 justify-end shrink-0">${s.aliases
                .map((a) => `<span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-mono text-[10px]">${escapeHtml(t('skuAliasTag', { alias: a }))}</span>`)
                .join('')}</div>`
            : ''
        }
      </div>
    `
    )
    .join('');
}

function openNewCustomerForm(prefillCode = '') {
  const form = document.getElementById('new-customer-form');
  form.classList.remove('hidden');
  if (prefillCode) {
    document.getElementById('new-customer-code').value = prefillCode;
  }
  document.getElementById('new-customer-code').focus();
}

function createEditSkuRowElement(skuObj = { sku: '', label: '', aliases: [] }) {
  const row = document.createElement('div');
  row.className = 'grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 sm:p-0 rounded-xl sm:rounded-none bg-slate-50/90 dark:bg-slate-800/60 sm:bg-transparent sm:dark:bg-transparent border sm:border-0 border-slate-200/80 dark:border-slate-700/70 edit-sku-row';
  row.innerHTML = `
    <input type="text" data-role="sku" dir="ltr" value="${escapeHtml(skuObj.sku || '')}" placeholder="${escapeHtml(t('skuColCode'))}" class="sm:col-span-3 field-input py-1.5 px-2.5 font-mono text-xs" />
    <input type="text" data-role="label" dir="auto" value="${escapeHtml(skuObj.label || '')}" placeholder="${escapeHtml(t('skuColLabel'))}" class="sm:col-span-4 field-input py-1.5 px-2.5 text-xs" />
    <div class="sm:col-span-5 flex items-center gap-1.5">
      <input type="text" data-role="aliases" dir="ltr" value="${escapeHtml((skuObj.aliases || []).join(', '))}" placeholder="${escapeHtml(t('skuColAliases'))}" class="flex-1 field-input py-1.5 px-2.5 font-mono text-xs" />
      <button type="button" data-role="remove-sku" class="btn-ghost p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0" aria-label="Remove SKU">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  `;
  row.querySelector('[data-role="remove-sku"]').addEventListener('click', () => row.remove());
  return row;
}

function openEditCustomerModal() {
  const customer = getSelectedCustomer();
  if (!customer) return;

  state.editingCustomerOriginalCode = customer.code;
  document.getElementById('edit-customer-code').value = customer.code;
  document.getElementById('edit-customer-name').value = customer.name;
  document.getElementById('edit-customer-ignored').value = (customer.ignoredNames || []).join('\n');

  const container = document.getElementById('edit-sku-rows-container');
  container.innerHTML = '';
  if (customer.skus.length > 0) {
    customer.skus.forEach((s) => container.appendChild(createEditSkuRowElement(s)));
  } else {
    container.appendChild(createEditSkuRowElement());
  }

  openModal('edit-customer-modal');
  document.getElementById('edit-customer-code').focus();
}

/* ============================================================
   Settings Modal
   ============================================================ */

function syncSettingsUi() {
  document.getElementById('toggle-merge-duplicates').checked = Boolean(state.settings.mergeDuplicateSkus);
  document.getElementById('toggle-allow-valid-only').checked = Boolean(state.settings.allowDownloadWithErrors);

  renderSettingsForm(state.templateConfig, state.settings, (fieldName, value) => {
    state.settings.defaults[fieldName] = value;
    saveSettings(state.settings);
  });
}

/* ============================================================
   File Upload & Parsing Pipeline
   ============================================================ */

async function handleFileUpload(file) {
  if (!file) return;
  clearFatalError();

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    setFatalError({
      titleKey: 'errInvalidFileTitle',
      msgKey: 'errInvalidFileMsg',
      params: { file: file.name }
    });
    showToast(t('toastInvalidFile'), 'error');
    return;
  }

  state.fileName = file.name;
  setProgress(15, t('progressReading', { file: file.name }));

  try {
    const buffer = await file.arrayBuffer();
    const { sheetName, headerRow, rawRows } = await readOrderSheet(buffer, {
      ExcelJS: window.ExcelJS,
      XLSX: window.XLSX
    });

    setProgress(35, t('progressValidatingCols'));
    const headerRes = detectHeaders(headerRow, state.headersConfig);
    if (!headerRes.ok) {
      hideProgress();
      state.rawOrders = [];
      state.sheetType = null;
      state.validation = null;
      document.getElementById('results-section').classList.add('hidden');
      setFatalError({
        type: 'MISSING_COLS',
        titleKey: 'errMissingColsTitle',
        missingKeys: headerRes.missing.map((m) => m.key),
        foundHeaders: headerRes.foundHeaders
      });
      showToast(t('toastMissingCols'), 'error');
      return;
    }

    const orders = extractOrdersFromRows(rawRows, headerRes.columns);
    if (orders.length === 0) {
      hideProgress();
      setFatalError({ titleKey: 'errEmptySheetTitle', msgKey: 'errEmptySheetMsg' });
      return;
    }

    state.sheetName = sheetName;
    state.rawOrders = orders;
    state.sheetType = detectSheetType(headerRes, orders);
    state.showAllItems = false;
    state.issuesFilter = 'ALL';

    await runParsingPipeline();
    showToast(
      t('toastParsedOk', { count: orders.length.toLocaleString(), type: tSheetType(state.sheetType) }),
      'success'
    );
  } catch (err) {
    hideProgress();
    state.rawOrders = [];
    state.sheetType = null;
    state.validation = null;
    document.getElementById('results-section').classList.add('hidden');
    setFatalError({
      titleKey: 'errReadTitle',
      rawMessage: err.message || t('errReadGeneric')
    });
    showToast(t('toastReadFailed'), 'error');
  }
}

function setProgress(pct, label) {
  const wrap = document.getElementById('parse-progress-wrap');
  wrap.classList.remove('hidden');
  document.getElementById('parse-progress-label').textContent = label;
  document.getElementById('parse-progress-pct').textContent = `${Math.round(pct)}%`;
  document.getElementById('parse-progress-bar').style.width = `${Math.min(100, Math.max(0, pct))}%`;
  showProcessingLoader(pct, label);
}

function hideProgress() {
  document.getElementById('parse-progress-wrap').classList.add('hidden');
  hideProcessingLoader();
}

async function runParsingPipeline() {
  if (state.rawOrders.length === 0) return;

  const customer = getSelectedCustomer();
  setProgress(45, t('progressParsing', { count: state.rawOrders.length.toLocaleString() }));

  state.parsedOrders = await parseOrdersChunked(
    state.rawOrders,
    customer,
    { mergeDuplicateSkus: state.settings.mergeDuplicateSkus },
    (done, total) => {
      const pct = 45 + (done / total) * 50;
      setProgress(pct, t('progressParsedCount', { done: done.toLocaleString(), total: total.toLocaleString() }));
    }
  );

  setProgress(98, t('progressValidatingOut'));
  state.validation = validateParsedOrders(state.parsedOrders);
  state.previewPage = 1;

  setProgress(100, t('progressDone'));
  setTimeout(hideProgress, 250);

  renderResults();
}

/* ============================================================
   Results Card: Status Strip, Preview Table, Issues Cards, CTA
   ============================================================ */

function renderResults() {
  const v = state.validation;
  if (!v) return;

  document.getElementById('results-section').classList.remove('hidden');

  // Top horizontal status strip
  document.getElementById('uploaded-file-name').textContent = state.fileName;
  document.getElementById('strip-detected-badge').textContent = tSheetType(state.sheetType);
  animateCountUp(document.getElementById('kpi-orders'), v.summary.totalOrders);
  animateCountUp(document.getElementById('kpi-items'), v.summary.totalItems);

  const valBadge = document.getElementById('strip-validation-badge');
  if (v.summary.errorCount > 0) {
    valBadge.className = 'badge-error';
    valBadge.textContent = t('validationErrors');
  } else if (v.summary.warningCount > 0) {
    valBadge.className = 'badge-warn';
    valBadge.textContent = t('validationWarnings');
  } else {
    valBadge.className = 'badge-ok';
    valBadge.textContent = t('validationPassed');
  }

  // Issues heading & CSV button
  document.getElementById('issues-heading-text').textContent = t('issuesHeading', {
    count: v.issues.length
  });
  document.getElementById('btn-export-errors-csv').classList.toggle('hidden', v.issues.length === 0);

  syncIssueFilterPills();
  renderUnknownSkusPanel();
  renderPreviewTable();
  renderIssuesCards();
  updateDownloadButtonState();
}

function syncIssueFilterPills() {
  const v = state.validation;
  if (!v) return;

  const errPill = document.getElementById('pill-issues-errors');
  const warnPill = document.getElementById('pill-issues-warnings');

  errPill.textContent = t('issuesErrorsPill', { count: v.summary.errorCount });
  warnPill.textContent = t('issuesWarningsPill', { count: v.summary.warningCount });

  const errActive = state.issuesFilter === 'ERROR' || state.issuesFilter === 'ALL';
  const warnActive = state.issuesFilter === 'WARNING';

  errPill.className =
    state.issuesFilter === 'ERROR'
      ? 'px-3 py-1 rounded-full text-xs font-bold bg-brand-600 text-white shadow-sm ring-2 ring-brand-300 dark:ring-brand-700 transition-all'
      : errActive
        ? 'px-3 py-1 rounded-full text-xs font-bold bg-brand-600 text-white shadow-sm transition-all'
        : 'px-3 py-1 rounded-full text-xs font-bold bg-rose-100/90 dark:bg-rose-950/60 text-brand-700 dark:text-rose-300 hover:bg-rose-200/80 transition-all';

  warnPill.className = warnActive
    ? 'px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-sm ring-2 ring-amber-300 dark:ring-amber-700 transition-all'
    : 'px-3 py-1 rounded-full text-xs font-bold bg-rose-100/90 dark:bg-amber-950/60 text-brand-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-all';
}

function updateDownloadButtonState() {
  const v = state.validation;
  const btn = document.getElementById('btn-download-xlsx');
  const hint = document.getElementById('download-status-hint');
  const showAllLabel = document.getElementById('btn-toggle-show-all-label');
  if (!v) return;

  if (showAllLabel) {
    showAllLabel.textContent = state.showAllItems ? t('btnShowFirst10') : t('btnShowAllItems');
  }

  const hasErrors = v.summary.errorCount > 0;
  const allowValidOnly = Boolean(state.settings.allowDownloadWithErrors);
  const rowsToExport = allowValidOnly ? v.summary.validItems : v.summary.totalItems;

  if (rowsToExport === 0) {
    btn.disabled = true;
    hint.textContent = t('downloadHintNoRows');
    hint.className = 'text-xs font-medium text-rose-600 dark:text-rose-400';
  } else if (hasErrors && !allowValidOnly) {
    btn.disabled = true;
    hint.textContent = t('downloadHintBlocked', { count: v.summary.errorCount });
    hint.className = 'text-xs font-medium text-rose-600 dark:text-rose-400';
  } else if (hasErrors && allowValidOnly) {
    btn.disabled = false;
    hint.textContent = t('downloadHintValidOnly', { count: rowsToExport.toLocaleString() });
    hint.className = 'text-xs font-medium text-amber-700 dark:text-amber-400';
  } else {
    btn.disabled = false;
    hint.textContent = t('downloadHintReady', { count: rowsToExport.toLocaleString() });
    hint.className = 'text-xs font-medium text-emerald-700 dark:text-emerald-400';
  }
}

function renderUnknownSkusPanel() {
  const v = state.validation;
  const section = document.getElementById('unknown-skus-section');
  const preEl = document.getElementById('unknown-skus-json-preview');
  const addBtn = document.getElementById('btn-add-unknown-session');

  if (!v || v.unknownSkus.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  addBtn.disabled = !getSelectedCustomer();
  addBtn.title = getSelectedCustomer() ? t('btnAddToSession') : t('btnAddToSessionNeedCustomer');
  preEl.textContent = buildUnknownSkusJsonSnippet(v.unknownSkus);
}

function getFilteredPreviewRows() {
  const rows = state.validation?.outputRows || [];
  if (!state.showAllItems) return rows;

  const q = state.searchQuery.trim().toLowerCase();
  const status = state.statusFilter;

  return rows.filter((r) => {
    if (status !== 'ALL' && r.status !== status) return false;
    if (!q) return true;
    return (
      r.waybill.toLowerCase().includes(q) ||
      r.sku.toLowerCase().includes(q) ||
      (r.rawText || '').toLowerCase().includes(q) ||
      String(r.excelRow).includes(q)
    );
  });
}

function renderPreviewTable() {
  const tbody = document.getElementById('preview-tbody');
  const pagination = document.getElementById('preview-pagination');
  const heading = document.getElementById('preview-heading-text');
  const searchWrap = document.getElementById('preview-search-wrap');
  const expandedCols = document.querySelectorAll('.expanded-col');

  const filtered = getFilteredPreviewRows();
  const totalCount = state.validation?.outputRows?.length || 0;

  searchWrap.classList.toggle('hidden', !state.showAllItems);
  expandedCols.forEach((col) => col.classList.toggle('hidden', !state.showAllItems));

  heading.textContent = state.showAllItems
    ? t('previewAllItems', { count: filtered.length.toLocaleString() })
    : t('previewFirst10');

  if (filtered.length === 0) {
    const span = state.showAllItems ? 6 : 4;
    tbody.innerHTML = `<tr><td colspan="${span}" class="py-8 text-center text-slate-400">${escapeHtml(t('emptyPreviewFilter'))}</td></tr>`;
    pagination.classList.add('hidden');
    return;
  }

  let pageRows;
  let startIdx = 0;

  if (!state.showAllItems) {
    pageRows = filtered.slice(0, PREVIEW_COMPACT_LIMIT);
    pagination.classList.add('hidden');
  } else {
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.previewPage > totalPages) state.previewPage = totalPages;
    startIdx = (state.previewPage - 1) * PAGE_SIZE;
    pageRows = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    if (totalPages > 1) {
      pagination.classList.remove('hidden');
      document.getElementById('preview-page-info').textContent = t('paginationInfo', {
        start: startIdx + 1,
        end: Math.min(startIdx + PAGE_SIZE, filtered.length),
        total: filtered.length.toLocaleString(),
        page: state.previewPage,
        pages: totalPages
      });
      document.getElementById('btn-prev-page').disabled = state.previewPage <= 1;
      document.getElementById('btn-next-page').disabled = state.previewPage >= totalPages;
    } else {
      pagination.classList.add('hidden');
    }
  }

  const rowsHtml = pageRows
    .map((r, i) => {
      const idxNum = startIdx + i + 1;
      const statusBadge =
        r.status === 'OK'
          ? `<span class="badge-ok">${escapeHtml(t('badgeOk'))}</span>`
          : r.status === 'WARNING'
            ? `<span class="badge-warn">${escapeHtml(t('badgeWarning'))}</span>`
            : `<span class="badge-error">${escapeHtml(t('badgeOrderErr'))}</span>`;

      const aliasTag = r.aliasFrom
        ? `<span class="ms-1 text-[10px] text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-1 py-0.5 rounded font-mono" title="${escapeHtml(t('aliasTooltip', { alias: r.aliasFrom }))}">&larr; ${escapeHtml(r.aliasFrom)}</span>`
        : '';

      return `
        <tr class="hover:bg-slate-50/90 dark:hover:bg-slate-800/60 transition-colors">
          <td class="py-2.5 px-3.5 font-mono text-slate-500 dark:text-slate-400">${idxNum}</td>
          <td class="py-2.5 px-3.5 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap" dir="ltr">${escapeHtml(r.waybill)}</td>
          <td class="py-2.5 px-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap" dir="ltr">${escapeHtml(r.sku)}${aliasTag}</td>
          <td class="py-2.5 px-3.5 font-mono font-bold text-end text-slate-800 dark:text-slate-100">${r.quantity}</td>
          ${
            state.showAllItems
              ? `<td class="py-2.5 px-3.5">${statusBadge}</td>
                 <td class="py-2.5 px-3.5 text-slate-500 dark:text-slate-400 max-w-xs truncate" dir="auto" title="${escapeHtml(r.rawText)}">${escapeHtml(r.rawText)}</td>`
              : ''
          }
        </tr>
      `;
    })
    .join('');

  const ellipsisRow =
    !state.showAllItems && totalCount > PREVIEW_COMPACT_LIMIT
      ? `<tr class="text-slate-400"><td class="py-2 px-3.5">...</td><td class="py-2 px-3.5">...</td><td class="py-2 px-3.5">...</td><td class="py-2 px-3.5 text-end">...</td></tr>`
      : '';

  tbody.innerHTML = rowsHtml + ellipsisRow;
}

function renderIssuesCards() {
  const container = document.getElementById('issues-cards-list');
  const issues = state.validation?.issues || [];

  const filtered = issues.filter((item) => {
    if (state.issuesFilter === 'ERROR') return item.severity === 'ERROR';
    if (state.issuesFilter === 'WARNING') return item.severity === 'WARNING';
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="py-7 text-center text-xs text-slate-400 dark:text-slate-500">
        ${escapeHtml(issues.length === 0 ? t('emptyIssuesNone') : t('emptyIssuesFilter'))}
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((issue) => {
      const isErr = issue.severity === 'ERROR';
      const cardCls = isErr
        ? 'rounded-xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/80 dark:border-rose-800/60 p-3'
        : 'rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 p-3';

      const iconSvg = isErr
        ? '<span class="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0 mt-0.5"><svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></span>'
        : '<span class="w-5 h-5 text-amber-500 flex items-center justify-center shrink-0 mt-0.5"><svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" /></svg></span>';

      const rowColor = isErr ? 'text-brand-700 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300';
      const reasonText = tIssueReason(issue);

      return `
        <div class="${cardCls} flex items-start gap-2.5 text-xs">
          ${iconSvg}
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="flex flex-wrap items-center gap-1.5 font-bold">
              <span class="${rowColor}">${escapeHtml(t('issueRowLabel', { row: issue.excelRow }))}</span>
              <span class="text-slate-400">|</span>
              <span class="font-mono text-slate-700 dark:text-slate-200" dir="ltr">${escapeHtml(t('issueWaybillLabel', { waybill: issue.waybill }))}</span>
            </div>
            <p class="text-slate-700 dark:text-slate-200 leading-snug">${escapeHtml(reasonText)}</p>
            ${
              issue.rawText
                ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="auto" title="${escapeHtml(issue.rawText)}">${escapeHtml(issue.rawText)}</p>`
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');
}

/* ============================================================
   Actions: Download XLSX, CSV, Customers JSON, Copy Snippet
   ============================================================ */

async function handleDownloadWorkbook() {
  if (!state.validation) return;
  const customer = getSelectedCustomer();
  const shipperCode = customer?.code || '';

  if (!shipperCode) {
    showToast(t('toastNoCustomerTip'), 'warning', 4500);
  }

  const btn = document.getElementById('btn-download-xlsx');
  const labelSpan = document.getElementById('btn-download-xlsx-label');
  btn.disabled = true;
  labelSpan.textContent = t('btnGeneratingXlsx');
  showProcessingLoader(55, t('loaderGeneratingSheet'));

  try {
    const { buffer, rowCount } = await generateWarehouseWorkbook({
      outputRows: state.validation.outputRows,
      customerCode: shipperCode,
      settings: state.settings,
      templateConfig: state.templateConfig,
      templateBuffer: state.templateBuffer,
      ExcelJS: window.ExcelJS
    });

    showProcessingLoader(100, t('progressDone'));
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const filename = buildOutputFilename(shipperCode || 'JnT');
    triggerFileDownload(blob, filename);
    showToast(t('toastDownloadedXlsx', { file: filename, count: rowCount.toLocaleString() }), 'success');
  } catch (err) {
    console.error(err);
    showToast(t('toastExportFailed', { detail: err.message }), 'error', 5000);
  } finally {
    setTimeout(hideProcessingLoader, 200);
    labelSpan.textContent = t('btnDownloadWarehouseSheet');
    updateDownloadButtonState();
  }
}

function handleDownloadCustomersJson() {
  const json = serializeCustomersJson(state.catalog);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerFileDownload(blob, 'customers.json');
  showToast(t('toastDownloadedCustomers'), 'success');
}

/* ============================================================
   Event Wiring
   ============================================================ */

function bindHeaderSwitchers() {
  const langBtn = document.getElementById('btn-lang-dropdown');
  const langMenu = document.getElementById('lang-menu');
  const themeBtn = document.getElementById('btn-theme-dropdown');
  const themeMenu = document.getElementById('theme-menu');

  langBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = langMenu.classList.contains('hidden');
    closeHeaderMenus();
    if (willOpen) {
      langMenu.classList.remove('hidden');
      langBtn.setAttribute('aria-expanded', 'true');
    }
  });

  themeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = themeMenu.classList.contains('hidden');
    closeHeaderMenus();
    if (willOpen) {
      themeMenu.classList.remove('hidden');
      themeBtn.setAttribute('aria-expanded', 'true');
    }
  });

  document.querySelectorAll('#lang-menu [data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lang;
      closeHeaderMenus();
      if (next === getLang()) return;
      setLang(next);
      renderAllForLanguage();
    });
  });

  document.querySelectorAll('#theme-menu [data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTheme(btn.dataset.theme);
      syncThemeControls();
      closeHeaderMenus();
    });
  });

  document.addEventListener('click', (e) => {
    if (
      !document.getElementById('lang-dropdown')?.contains(e.target) &&
      !document.getElementById('theme-dropdown')?.contains(e.target)
    ) {
      closeHeaderMenus();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeHeaderMenus();
  });
}

function bindEvents() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal('settings-modal');
      closeModal('edit-customer-modal');
    }
  });

  // Settings Modal Popup
  document.getElementById('btn-toggle-settings').addEventListener('click', () => {
    syncSettingsUi();
    openModal('settings-modal');
  });
  document.getElementById('btn-close-settings').addEventListener('click', () => closeModal('settings-modal'));
  document.getElementById('settings-modal-backdrop').addEventListener('click', () => closeModal('settings-modal'));
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    saveSettings(state.settings);
    closeModal('settings-modal');
    showToast(t('toastSettingsSaved'), 'success');
  });

  document.getElementById('btn-reset-settings').addEventListener('click', async () => {
    state.settings = createDefaultSettings(state.templateConfig);
    saveSettings(state.settings);
    syncSettingsUi();
    showToast(t('toastSettingsReset'), 'info');
    if (state.rawOrders.length > 0) await runParsingPipeline();
  });

  document.getElementById('toggle-merge-duplicates').addEventListener('change', async (e) => {
    state.settings.mergeDuplicateSkus = e.target.checked;
    saveSettings(state.settings);
    if (state.rawOrders.length > 0) await runParsingPipeline();
  });

  document.getElementById('toggle-allow-valid-only').addEventListener('change', (e) => {
    state.settings.allowDownloadWithErrors = e.target.checked;
    saveSettings(state.settings);
    updateDownloadButtonState();
  });

  // Customers JSON Header Button + Hover/Tap Mismatch Popover
  const custWrap = document.getElementById('customers-json-wrap');
  const custPopover = document.getElementById('customers-mismatch-popover');

  custWrap?.addEventListener('mouseenter', () => {
    if (!state.catalogDiff.matches) {
      closeHeaderMenus();
      custPopover?.classList.remove('hidden');
    }
  });
  custWrap?.addEventListener('mouseleave', () => {
    custPopover?.classList.add('hidden');
  });

  document.getElementById('btn-download-customers-header').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.catalogDiff.matches) {
      // On touch/click when mismatch exists, toggle details popover (desktop hover already shows it)
      const isHidden = custPopover.classList.contains('hidden');
      closeHeaderMenus();
      if (isHidden) custPopover.classList.remove('hidden');
      else handleDownloadCustomersJson();
    } else {
      handleDownloadCustomersJson();
    }
  });

  document.getElementById('btn-mismatch-download-json').addEventListener('click', (e) => {
    e.stopPropagation();
    handleDownloadCustomersJson();
    custPopover?.classList.add('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!custWrap?.contains(e.target)) {
      custPopover?.classList.add('hidden');
    }
  });

  // Customer combobox
  const custInput = document.getElementById('customer-search-input');
  custInput.addEventListener('focus', () => renderCustomerDropdown(''));
  custInput.addEventListener('input', (e) => renderCustomerDropdown(e.target.value));
  custInput.addEventListener('keydown', (e) => {
    const listEl = document.getElementById('customer-dropdown-list');
    const options = [...listEl.querySelectorAll('li[role="option"]')];
    if (e.key === 'Escape') {
      closeCustomerDropdown();
    } else if (e.key === 'ArrowDown' && options.length > 0) {
      e.preventDefault();
      state.highlightedCustomerIdx = (state.highlightedCustomerIdx + 1) % options.length;
      options.forEach((o, i) => {
        o.classList.toggle('bg-slate-50', i === state.highlightedCustomerIdx);
        o.classList.toggle('dark:bg-slate-800/70', i === state.highlightedCustomerIdx);
      });
    } else if (e.key === 'ArrowUp' && options.length > 0) {
      e.preventDefault();
      state.highlightedCustomerIdx = (state.highlightedCustomerIdx - 1 + options.length) % options.length;
      options.forEach((o, i) => {
        o.classList.toggle('bg-slate-50', i === state.highlightedCustomerIdx);
        o.classList.toggle('dark:bg-slate-800/70', i === state.highlightedCustomerIdx);
      });
    } else if (e.key === 'Enter' && !listEl.classList.contains('hidden') && options[state.highlightedCustomerIdx]) {
      e.preventDefault();
      selectCustomer(options[state.highlightedCustomerIdx].dataset.code);
    }
  });

  document.addEventListener('click', (e) => {
    if (!document.getElementById('customer-combobox').contains(e.target)) {
      closeCustomerDropdown();
    }
  });

  document.getElementById('btn-clear-customer').addEventListener('click', () => selectCustomer(''));

  // SKU Reference Panel toggle & live filter
  document.getElementById('btn-toggle-sku-panel').addEventListener('click', (e) => {
    const panel = document.getElementById('sku-reference-panel');
    const isHidden = panel.classList.toggle('hidden');
    e.currentTarget.setAttribute('aria-expanded', String(!isHidden));
    e.currentTarget.textContent = isHidden ? t('btnViewSkus') : t('btnHideSkus');
    if (!isHidden) document.getElementById('sku-filter-input').focus();
  });

  document.getElementById('sku-filter-input').addEventListener('input', renderSkuReferenceList);

  // Edit & Delete Customer actions
  document.getElementById('btn-edit-customer').addEventListener('click', openEditCustomerModal);
  document.getElementById('btn-close-edit-customer').addEventListener('click', () => closeModal('edit-customer-modal'));
  document.getElementById('btn-cancel-edit-customer').addEventListener('click', () => closeModal('edit-customer-modal'));
  document.getElementById('edit-customer-backdrop').addEventListener('click', () => closeModal('edit-customer-modal'));

  document.getElementById('btn-add-sku-row').addEventListener('click', () => {
    const container = document.getElementById('edit-sku-rows-container');
    const row = createEditSkuRowElement();
    container.appendChild(row);
    row.querySelector('[data-role="sku"]').focus();
  });

  document.getElementById('edit-customer-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const origCode = state.editingCustomerOriginalCode;
    const origCustomer = state.catalog.customers.find(
      (c) => c.code.toLowerCase() === origCode.toLowerCase()
    );
    const code = document.getElementById('edit-customer-code').value.trim();
    const name = document.getElementById('edit-customer-name').value.trim();
    if (!code || !name) return;

    const skus = [];
    const seen = new Set();
    document.querySelectorAll('#edit-sku-rows-container .edit-sku-row').forEach((row) => {
      const skuVal = row.querySelector('[data-role="sku"]').value.trim();
      if (!skuVal || seen.has(skuVal.toLowerCase())) return;
      seen.add(skuVal.toLowerCase());
      const labelVal = row.querySelector('[data-role="label"]').value.trim();
      const aliasesVal = row
        .querySelector('[data-role="aliases"]')
        .value.split(/[,;]+/)
        .map((a) => a.trim())
        .filter(Boolean);
      skus.push({ sku: skuVal, label: labelVal, aliases: aliasesVal });
    });

    const ignoredNames = document
      .getElementById('edit-customer-ignored')
      .value.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      state.catalog = saveCatalog(
        updateCustomerInCatalog(state.catalog, origCode, {
          code,
          name,
          skus,
          ignoredNames,
          nameToSku: origCustomer?.nameToSku || {}
        })
      );
      syncCatalogMismatchStatus();
      closeModal('edit-customer-modal');
      showToast(t('toastCustomerUpdated', { code }), 'success');
      await selectCustomer(code);
    } catch {
      showToast(t('toastCustomerCodeConflict', { code }), 'error');
    }
  });

  document.getElementById('btn-delete-customer').addEventListener('click', async () => {
    const customer = getSelectedCustomer();
    if (!customer) return;
    if (!window.confirm(t('confirmDeleteCustomer', { code: customer.code, name: customer.name }))) {
      return;
    }

    state.catalog = saveCatalog(deleteCustomerFromCatalog(state.catalog, customer.code));
    state.selectedCustomerCode = '';
    saveSelectedCustomerCode('');
    syncCatalogMismatchStatus();
    syncCustomerUi();
    showToast(t('toastCustomerDeleted', { code: customer.code }), 'info');
    if (state.rawOrders.length > 0) await runParsingPipeline();
  });

  // New customer inline form
  document.getElementById('btn-toggle-new-customer').addEventListener('click', () => {
    const form = document.getElementById('new-customer-form');
    if (form.classList.contains('hidden')) openNewCustomerForm();
    else form.classList.add('hidden');
  });

  document.getElementById('btn-cancel-new-customer').addEventListener('click', () => {
    document.getElementById('new-customer-form').classList.add('hidden');
  });

  document.getElementById('new-customer-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('new-customer-code').value.trim();
    const name = document.getElementById('new-customer-name').value.trim();
    const skusText = document.getElementById('new-customer-skus').value;

    if (!code || !name) return;

    const existing = state.catalog.customers.find((c) => c.code.toLowerCase() === code.toLowerCase());
    if (existing) {
      showToast(t('toastCustomerExists', { code }), 'info');
      document.getElementById('new-customer-form').classList.add('hidden');
      await selectCustomer(existing.code);
      return;
    }

    const skus = parsePastedSkus(skusText);
    state.catalog = saveCatalog(
      addCustomerToCatalog(state.catalog, {
        code,
        name,
        skus,
        ignoredNames: [],
        nameToSku: {}
      })
    );
    syncCatalogMismatchStatus();

    e.target.reset();
    e.target.classList.add('hidden');
    showToast(t('toastCustomerAdded', { code, count: skus.length }), 'success');
    await selectCustomer(code);
  });

  // Download updated customers.json (inline inside SKU panel)
  document.getElementById('btn-download-customers-inline').addEventListener('click', handleDownloadCustomersJson);

  // Drag & drop + browse file upload
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');

  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add('drop-zone-active');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove('drop-zone-active');
    });
  });

  dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  });

  // Show All Items toggle
  document.getElementById('btn-toggle-show-all').addEventListener('click', () => {
    state.showAllItems = !state.showAllItems;
    state.previewPage = 1;
    renderPreviewTable();
    updateDownloadButtonState();
  });

  // Issues Errors / Warnings filter pills (click active pill again to show ALL)
  document.getElementById('pill-issues-errors').addEventListener('click', () => {
    state.issuesFilter = state.issuesFilter === 'ERROR' ? 'ALL' : 'ERROR';
    syncIssueFilterPills();
    renderIssuesCards();
  });

  document.getElementById('pill-issues-warnings').addEventListener('click', () => {
    state.issuesFilter = state.issuesFilter === 'WARNING' ? 'ALL' : 'WARNING';
    syncIssueFilterPills();
    renderIssuesCards();
  });

  // Preview Search, Status Filter, Pagination
  document.getElementById('table-search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    state.previewPage = 1;
    renderPreviewTable();
  });

  document.getElementById('status-filter-select').addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    state.previewPage = 1;
    renderPreviewTable();
  });

  document.getElementById('btn-prev-page').addEventListener('click', () => {
    if (state.previewPage > 1) {
      state.previewPage--;
      renderPreviewTable();
    }
  });

  document.getElementById('btn-next-page').addEventListener('click', () => {
    state.previewPage++;
    renderPreviewTable();
  });

  // Unknown SKUs actions
  document.getElementById('btn-copy-unknown-json').addEventListener('click', async () => {
    if (!state.validation?.unknownSkus?.length) return;
    const snippet = buildUnknownSkusJsonSnippet(state.validation.unknownSkus);
    try {
      await navigator.clipboard.writeText(snippet);
      showToast(t('toastCopiedJson'), 'success');
    } catch {
      showToast(t('toastCopyFailed'), 'warning');
    }
  });

  document.getElementById('btn-add-unknown-session').addEventListener('click', async () => {
    const customer = getSelectedCustomer();
    if (!customer || !state.validation?.unknownSkus?.length) return;

    const { catalog: updated, addedCount } = addSkusToCustomer(
      state.catalog,
      customer.code,
      state.validation.unknownSkus.map((u) => u.sku)
    );
    state.catalog = saveCatalog(updated);
    syncCatalogMismatchStatus();
    syncCustomerUi();
    showToast(t('toastAddedUnknownSkus', { count: addedCount, code: customer.code }), 'success');
    await runParsingPipeline();
  });

  // Export Errors CSV
  document.getElementById('btn-export-errors-csv').addEventListener('click', () => {
    if (!state.validation?.issues?.length) return;
    const dict = TRANSLATIONS[getLang()] || TRANSLATIONS.en;
    const csv = buildIssuesCsv(state.validation.issues, {
      headers: dict.csvHeaders,
      formatSeverity: (issue) => (issue.severity === 'ERROR' ? t('badgeError') : t('badgeWarning')),
      formatReason: (issue) => tIssueReason(issue)
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerFileDownload(blob, 'warehouse_order_issues.csv');
    showToast(t('toastExportedCsv'), 'success');
  });

  // Primary Download .xlsx
  document.getElementById('btn-download-xlsx').addEventListener('click', handleDownloadWorkbook);
}

init();

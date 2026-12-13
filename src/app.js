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

const PAGE_SIZE = 200;

function createEmptyTableEdits() {
  return {
    overrides: {},
    deletedKeys: new Set(),
    addedRows: [],
    nextAddedId: 1
  };
}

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

  // User-entered manual SKUs for missing-SKU / invalid-qty rows (keyed by parser fixKey)
  manualSkus: {},
  // User-entered waybills for MISSING_WAYBILL rows (keyed by excelRow)
  manualWaybills: {},

  // User-discarded parser errors (individual keys or discard-all toggle)
  discardedErrors: new Set(),
  discardAllErrors: false,

  // User inline edits, deletions, and manually added rows in the review table
  tableEdits: createEmptyTableEdits(),

  // UI view state
  showDetailCols: false,
  issuesFilter: 'ALL', // 'ALL' | 'ERROR' | 'WARNING'
  searchQuery: '',
  statusFilter: 'ALL',
  previewPage: 1,
  highlightedCustomerIdx: -1
};

function hasTableEdits() {
  const te = state.tableEdits;
  return (
    Object.keys(te.overrides).length > 0 ||
    te.deletedKeys.size > 0 ||
    te.addedRows.length > 0
  );
}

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
  renderHelpGuide();
  if (state.validation) {
    renderResults();
  }
}

/* ============================================================
   Floating Help Rabbit Guide & Video Walkthrough Modal
   ============================================================ */

let helpLocalVideoUrl = null;
let helpLocalVideoName = '';
let helpVideoChecked = false;

function renderHelpGuide() {
  const dict = TRANSLATIONS[getLang()] || TRANSLATIONS.en;
  const steps = dict.helpSteps || TRANSLATIONS.en.helpSteps || [];
  const formats = dict.helpFormatExamples || TRANSLATIONS.en.helpFormatExamples || [];

  const stepsEl = document.getElementById('help-steps-list');
  if (stepsEl) {
    stepsEl.innerHTML = steps
      .map(
        (step, idx) => `
        <div class="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/60 p-4 space-y-2">
          <div class="flex items-start gap-2.5">
            <span class="step-num-circle mt-0.5">${idx + 1}</span>
            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-sm font-bold text-slate-900 dark:text-white leading-snug">${escapeHtml(step.title)}</h4>
              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(step.summary)}</p>
            </div>
          </div>
          <ul class="space-y-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-200">
            ${(step.bullets || [])
              .map(
                (b) => `
                <li class="flex items-start gap-2 leading-relaxed">
                  <span class="w-1.5 h-1.5 rounded-full bg-brand-600 dark:bg-brand-400 shrink-0" style="margin-top: 0.45rem;"></span>
                  <span>${escapeHtml(b)}</span>
                </li>
              `
              )
              .join('')}
          </ul>
        </div>
      `
      )
      .join('');
  }

  const formatsEl = document.getElementById('help-formats-list');
  if (formatsEl) {
    formatsEl.innerHTML = formats
      .map(
        (f) => `
        <div class="rounded-xl bg-white/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(f.label)}</span>
          <code dir="ltr" class="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-brand-700 dark:text-brand-300 break-words">${escapeHtml(f.example)}</code>
        </div>
      `
      )
      .join('');
  }

  const videoSubEl = document.getElementById('help-video-subtitle');
  if (videoSubEl && helpLocalVideoName) {
    videoSubEl.textContent = t('helpVideoLoadedLocal', { file: helpLocalVideoName });
  }
}

function setHelpVideoVisible(hasVideo) {
  const playerWrap = document.getElementById('help-video-player-wrap');
  const placeholder = document.getElementById('help-video-placeholder');
  playerWrap?.classList.toggle('hidden', !hasVideo);
  placeholder?.classList.toggle('hidden', hasVideo);
}

async function checkHelpVideoAvailability() {
  if (helpLocalVideoUrl || helpVideoChecked) return;
  helpVideoChecked = true;

  const video = document.getElementById('help-tutorial-video');
  if (!video) return;

  const candidates = ['./video/tutorial.mp4', './video/tutorial.webm', './tutorial.mp4', './tutorial.webm'];
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && !ct.includes('text/html')) {
        video.src = url;
        video.load();
        setHelpVideoVisible(true);
        return;
      }
    } catch {
      // Try next candidate
    }
  }
  setHelpVideoVisible(false);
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
  if (modalId === 'help-modal') {
    document.getElementById('help-tutorial-video')?.pause();
  }
  const anyOpen =
    !document.getElementById('settings-modal').classList.contains('hidden') ||
    !document.getElementById('edit-customer-modal').classList.contains('hidden') ||
    !document.getElementById('help-modal')?.classList.contains('hidden');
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
            ${customer.name ? `<span class="text-slate-700 dark:text-slate-300 font-medium truncate">${escapeHtml(customer.name)}</span>` : ''}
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

function getAvailableSkuOptions() {
  const options = [];
  const seen = new Set();

  const customer = getSelectedCustomer();
  for (const s of customer?.skus || []) {
    const sku = String(s?.sku || '').trim();
    if (!sku) continue;
    const key = sku.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ sku, label: String(s?.label || '').trim(), source: 'customer' });
  }

  for (const row of state.validation?.outputRows || []) {
    const sku = String(row?.sku || '').trim();
    if (!sku) continue;
    const key = sku.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ sku, label: '', source: 'sheet' });
  }

  for (const entry of Object.values(state.manualSkus || {})) {
    const sku = String(entry?.sku || '').trim();
    if (!sku) continue;
    const key = sku.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ sku, label: '', source: 'sheet' });
  }

  return options;
}

const skuPickerState = {
  activeInput: null,
  highlightedIdx: -1
};

function closeSkuPicker() {
  const menu = document.getElementById('sku-picker-dropdown');
  if (menu) menu.classList.add('hidden');
  skuPickerState.activeInput = null;
  skuPickerState.highlightedIdx = -1;
}

function positionSkuPicker(inputEl, menu) {
  const rect = inputEl.getBoundingClientRect();
  const width = Math.max(rect.width, 200);
  menu.style.width = `${width}px`;

  const spaceBelow = window.innerHeight - rect.bottom;
  const maxMenuHeight = 240;
  const menuHeight = Math.min(menu.scrollHeight || maxMenuHeight, maxMenuHeight);
  const openAbove = spaceBelow < Math.min(menuHeight + 12, 180) && rect.top > spaceBelow;

  const top = openAbove
    ? Math.max(8, rect.top - menuHeight - 4)
    : Math.min(window.innerHeight - 48, rect.bottom + 4);
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);

  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(left)}px`;
}

function openSkuPicker(inputEl, filterQuery = '') {
  const menu = document.getElementById('sku-picker-dropdown');
  if (!menu || !inputEl) return;

  const allOptions = getAvailableSkuOptions();
  const q = String(filterQuery || '').trim().toLowerCase();
  const matches = q
    ? allOptions.filter(
        (opt) => opt.sku.toLowerCase().includes(q) || opt.label.toLowerCase().includes(q)
      )
    : allOptions;

  skuPickerState.activeInput = inputEl;
  skuPickerState.highlightedIdx = matches.length > 0 ? 0 : -1;

  const currentValLower = String(inputEl.value || '').trim().toLowerCase();

  if (matches.length === 0) {
    menu.innerHTML = `<li class="px-3 py-2.5 text-xs text-slate-400 text-center">${escapeHtml(t('skuPickerEmpty'))}</li>`;
  } else {
    menu.innerHTML = matches
      .map((opt, idx) => {
        const isCurrent = currentValLower && opt.sku.toLowerCase() === currentValLower;
        const activeBg = idx === 0 ? 'bg-slate-50 dark:bg-slate-800/70' : '';
        const sourceTag =
          opt.source === 'sheet'
            ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 shrink-0">${escapeHtml(t('skuPickerSheetTag'))}</span>`
            : '';
        const checkSvg = isCurrent
          ? '<svg class="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>'
          : '';
        return `
          <li
            role="option"
            data-sku-option="${escapeHtml(opt.sku)}"
            class="px-3 py-2 cursor-pointer flex items-center justify-between gap-2 text-xs hover:bg-brand-50/80 dark:hover:bg-brand-950/40 transition-colors ${activeBg}"
          >
            <div class="min-w-0">
              <div class="font-mono font-bold text-navy-900 dark:text-white truncate" dir="ltr">${escapeHtml(opt.sku)}</div>
              ${opt.label ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="auto">${escapeHtml(opt.label)}</div>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${sourceTag}
              ${checkSvg}
            </div>
          </li>
        `;
      })
      .join('');
  }

  menu.classList.remove('hidden');
  positionSkuPicker(inputEl, menu);
}

function selectSkuPickerOption(skuValue) {
  const input = skuPickerState.activeInput;
  if (!input) return;
  input.value = skuValue;
  closeSkuPicker();
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  input.focus();
}

function syncUploadGate() {
  const hasCustomer = Boolean(getSelectedCustomer());
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const notice = document.getElementById('upload-locked-notice');

  if (notice) {
    notice.classList.toggle('hidden', hasCustomer);
  }
  if (fileInput) {
    fileInput.disabled = !hasCustomer;
  }
  if (dropZone) {
    dropZone.setAttribute('aria-disabled', String(!hasCustomer));
    dropZone.classList.toggle('opacity-40', !hasCustomer);
    dropZone.classList.toggle('cursor-pointer', hasCustomer);
    dropZone.style.cursor = hasCustomer ? '' : 'not-allowed';
  }
}

function promptCustomerRequired() {
  showToast(t('toastSelectCustomerFirst'), 'warning');
  const custInput = document.getElementById('customer-search-input');
  if (custInput) {
    custInput.focus();
    renderCustomerDropdown(custInput.value);
  }
}

function syncCustomerUi() {
  const customer = getSelectedCustomer();
  const inputEl = document.getElementById('customer-search-input');
  const clearBtn = document.getElementById('btn-clear-customer');
  const activeCard = document.getElementById('selected-customer-card');
  const skuPanel = document.getElementById('sku-reference-panel');
  const toggleSkuBtn = document.getElementById('btn-toggle-sku-panel');

  syncUploadGate();

  if (customer) {
    inputEl.value = customer.name ? `${customer.code} — ${customer.name}` : customer.code;
    clearBtn.classList.remove('hidden');
    activeCard.classList.remove('hidden');
    document.getElementById('active-customer-code').textContent = customer.code;
    const activeNameEl = document.getElementById('active-customer-name');
    activeNameEl.textContent = customer.name || '';
    activeNameEl.classList.toggle('hidden', !customer.name);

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
  if (state.validation) {
    updateDownloadButtonState();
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
  if (!getSelectedCustomer()) {
    promptCustomerRequired();
    return;
  }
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
      state.manualSkus = {};
      state.manualWaybills = {};
      state.discardedErrors = new Set();
      state.discardAllErrors = false;
      state.tableEdits = createEmptyTableEdits();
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
    state.manualSkus = {};
    state.manualWaybills = {};
    state.discardedErrors = new Set();
    state.discardAllErrors = false;
    state.tableEdits = createEmptyTableEdits();
    state.showDetailCols = false;
    state.issuesFilter = 'ALL';
    state.searchQuery = '';
    state.statusFilter = 'ALL';
    const searchInput = document.getElementById('table-search-input');
    const statusSelect = document.getElementById('status-filter-select');
    if (searchInput) searchInput.value = '';
    if (statusSelect) statusSelect.value = 'ALL';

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
    state.manualSkus = {};
    state.discardedErrors = new Set();
    state.discardAllErrors = false;
    state.tableEdits = createEmptyTableEdits();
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

async function runParsingPipeline(options = {}) {
  if (state.rawOrders.length === 0) return;

  const silent = Boolean(options.silent);
  const customer = getSelectedCustomer();
  if (!silent) {
    setProgress(45, t('progressParsing', { count: state.rawOrders.length.toLocaleString() }));
  }

  state.parsedOrders = await parseOrdersChunked(
    state.rawOrders,
    customer,
    {
      mergeDuplicateSkus: state.settings.mergeDuplicateSkus,
      manualSkus: state.manualSkus,
      manualWaybills: state.manualWaybills,
      discardedErrors: state.discardedErrors,
      discardAllErrors: state.discardAllErrors
    },
    silent
      ? null
      : (done, total) => {
          const pct = 45 + (done / total) * 50;
          setProgress(pct, t('progressParsedCount', { done: done.toLocaleString(), total: total.toLocaleString() }));
        }
  );

  if (!silent) {
    setProgress(98, t('progressValidatingOut'));
  }
  state.validation = validateParsedOrders(state.parsedOrders);
  applyTableEditsToValidation(state.validation);
  state.previewPage = 1;

  if (!silent) {
    setProgress(100, t('progressDone'));
    setTimeout(hideProgress, 250);
  }

  renderResults();
}

function evaluateRowEditValidity(row) {
  const waybillInvalid = !String(row.waybill ?? '').trim();
  const skuInvalid = !String(row.sku ?? '').trim();
  const rawQtyStr =
    row.rawQuantity !== undefined
      ? String(row.rawQuantity).trim()
      : String(row.quantity ?? '').trim();
  const parsedQty = Number.parseInt(rawQtyStr, 10);
  const qtyInvalid = !/^\d+$/.test(rawQtyStr) || !Number.isSafeInteger(parsedQty) || parsedQty <= 0;

  row.quantity = qtyInvalid ? 0 : parsedQty;
  row.invalidFields = {
    waybill: waybillInvalid,
    sku: skuInvalid,
    quantity: qtyInvalid
  };
  row.hasInvalidEdit = waybillInvalid || skuInvalid || qtyInvalid;
}

function recomputeValidationSummaryFromOutputRows(validation) {
  if (!validation) return;
  const rows = validation.outputRows || [];
  validation.summary.totalItems = rows.length;
  validation.summary.invalidEditCount = rows.filter((r) => r.hasInvalidEdit).length;
  validation.summary.validItems = rows.filter((r) => !r.orderHasError && !r.hasInvalidEdit).length;
  validation.summary.totalQuantity = rows.reduce((sum, r) => sum + (r.quantity > 0 ? r.quantity : 0), 0);
}

function applyTableEditsToValidation(validation) {
  if (!validation) return;
  const te = state.tableEdits;

  const remaining = [];
  for (const row of validation.outputRows) {
    if (te.deletedKeys.has(row.rowKey)) continue;
    const ov = te.overrides[row.rowKey];
    if (ov) {
      if (ov.waybill !== undefined) row.waybill = ov.waybill;
      if (ov.sku !== undefined) row.sku = ov.sku;
      if (ov.rawQuantity !== undefined) row.rawQuantity = ov.rawQuantity;
      if (ov.quantity !== undefined) row.quantity = ov.quantity;
      row.edited = true;
    }
    evaluateRowEditValidity(row);
    if (row.hasInvalidEdit) {
      row.status = 'ERROR';
    }
    remaining.push(row);
  }

  for (const added of te.addedRows) {
    const newRow = {
      rowKey: added.rowKey,
      excelRow: '—',
      waybill: added.waybill,
      sku: added.sku,
      quantity: added.quantity,
      rawQuantity: added.rawQuantity,
      source: 'manual',
      verification: 'manual',
      aliasFrom: null,
      manual: true,
      added: true,
      edited: true,
      fixKey: null,
      rawText: '',
      orderHasError: false,
      status: 'OK'
    };
    evaluateRowEditValidity(newRow);
    if (newRow.hasInvalidEdit) newRow.status = 'ERROR';
    remaining.push(newRow);
  }

  validation.outputRows = remaining;
  recomputeValidationSummaryFromOutputRows(validation);
}

function syncValidationBadge() {
  const v = state.validation;
  const valBadge = document.getElementById('strip-validation-badge');
  if (!v || !valBadge) return;
  if (v.summary.errorCount > 0 || (v.summary.invalidEditCount || 0) > 0) {
    valBadge.className = 'badge-error';
    valBadge.textContent = t('validationErrors');
  } else if (v.summary.warningCount > 0) {
    valBadge.className = 'badge-warn';
    valBadge.textContent = t('validationWarnings');
  } else {
    valBadge.className = 'badge-ok';
    valBadge.textContent = t('validationPassed');
  }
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

  syncValidationBadge();

  // Issues heading & CSV button
  document.getElementById('issues-heading-text').textContent = t('issuesHeading', {
    count: v.issues.length
  });
  document.getElementById('btn-export-errors-csv').classList.toggle('hidden', v.issues.length === 0);

  syncIssueFilterPills();
  renderDiscardedErrorsBanner();
  renderManualSkusPanel();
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
    showAllLabel.textContent = state.showDetailCols ? t('btnHideDetails') : t('btnShowDetails');
  }

  const hasCustomer = Boolean(getSelectedCustomer());
  const hasParserErrors = v.summary.errorCount > 0;
  const invalidEditCount = v.summary.invalidEditCount || 0;
  const hasErrors = hasParserErrors || invalidEditCount > 0;
  const allowValidOnly = Boolean(state.settings.allowDownloadWithErrors);
  const rowsToExport = allowValidOnly ? v.summary.validItems : v.summary.totalItems;

  const discardBarBtn = document.getElementById('btn-discard-and-unlock');
  if (discardBarBtn) {
    const hasValidRowsToKeep = (v.outputRows || []).some(
      (r) => !r.hasInvalidEdit && Boolean(String(r.waybill || '').trim())
    );
    const showQuickDiscard = hasCustomer && hasErrors && hasValidRowsToKeep && !allowValidOnly;
    discardBarBtn.classList.toggle('hidden', !showQuickDiscard);
  }

  if (!hasCustomer) {
    btn.disabled = true;
    hint.textContent = t('downloadHintNeedCustomer');
    hint.className = 'text-xs font-medium text-amber-700 dark:text-amber-400';
  } else if (rowsToExport === 0) {
    btn.disabled = true;
    hint.textContent = t('downloadHintNoRows');
    hint.className = 'text-xs font-medium text-rose-600 dark:text-rose-400';
  } else if (invalidEditCount > 0 && !allowValidOnly) {
    btn.disabled = true;
    hint.textContent = t('downloadHintInvalidEdits', { count: invalidEditCount });
    hint.className = 'text-xs font-medium text-rose-600 dark:text-rose-400';
  } else if (hasParserErrors && !allowValidOnly) {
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
  const q = state.searchQuery.trim().toLowerCase();
  const status = state.statusFilter;

  return rows.filter((r) => {
    if (status !== 'ALL' && r.status !== status) return false;
    if (!q) return true;
    return (
      String(r.waybill || '').toLowerCase().includes(q) ||
      String(r.sku || '').toLowerCase().includes(q) ||
      String(r.rawText || '').toLowerCase().includes(q) ||
      String(r.excelRow || '').includes(q)
    );
  });
}

const INVALID_CELL_CLASSES = [
  'border-brand-300',
  'ring-2',
  'ring-brand-300',
  'dark:ring-brand-700',
  'bg-rose-50/90',
  'dark:bg-rose-950/60'
];

function formatRowStatusBadgeHtml(row) {
  if (row.status === 'OK') {
    return `<span class="badge-ok">${escapeHtml(t('badgeOk'))}</span>`;
  }
  if (row.status === 'WARNING') {
    return `<span class="badge-warn">${escapeHtml(t('badgeWarning'))}</span>`;
  }
  return `<span class="badge-error">${escapeHtml(t('badgeOrderErr'))}</span>`;
}

function syncResetTableEditsButton() {
  const resetBtn = document.getElementById('btn-reset-table-edits');
  if (!resetBtn) return;
  resetBtn.classList.toggle('hidden', !hasTableEdits());
}

function renderPreviewTable() {
  closeSkuPicker();
  const tbody = document.getElementById('preview-tbody');
  const pagination = document.getElementById('preview-pagination');
  const heading = document.getElementById('preview-heading-text');
  const expandedCols = document.querySelectorAll('.expanded-col');

  const filtered = getFilteredPreviewRows();

  expandedCols.forEach((col) => col.classList.toggle('hidden', !state.showDetailCols));
  syncResetTableEditsButton();

  heading.textContent = t('previewAllItems', { count: filtered.length.toLocaleString() });

  if (filtered.length === 0) {
    const span = state.showDetailCols ? 7 : 5;
    tbody.innerHTML = `<tr><td colspan="${span}" class="py-8 text-center text-slate-400">${escapeHtml(t('emptyPreviewFilter'))}</td></tr>`;
    pagination.classList.add('hidden');
    return;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.previewPage > totalPages) state.previewPage = totalPages;
  const startIdx = (state.previewPage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(startIdx, startIdx + PAGE_SIZE);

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

  const invalidClsStr = INVALID_CELL_CLASSES.join(' ');
  const waybillPlaceholder = escapeHtml(t('tableWaybillPlaceholder'));
  const skuPlaceholder = escapeHtml(t('tableSkuPlaceholder'));
  const deleteAria = escapeHtml(t('ariaDeleteRow'));
  const skuPickerAria = escapeHtml(t('skuPickerToggleAria'));

  tbody.innerHTML = pageRows
    .map((r, i) => {
      const idxNum = startIdx + i + 1;
      const statusBadge = formatRowStatusBadgeHtml(r);

      const aliasTag = r.aliasFrom
        ? `<span class="text-[10px] text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-1 py-0.5 rounded font-mono" title="${escapeHtml(t('aliasTooltip', { alias: r.aliasFrom }))}">&larr; ${escapeHtml(r.aliasFrom)}</span>`
        : '';

      const manualTag = r.manual
        ? `<span class="text-[10px] text-emerald-700 dark:text-emerald-200 bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 px-1.5 py-0.5 rounded font-semibold">${escapeHtml(t('badgeManual'))}</span>`
        : '';

      const badgesRow =
        aliasTag || manualTag
          ? `<div class="flex flex-wrap items-center gap-1 mt-1">${aliasTag}${manualTag}</div>`
          : '';

      const waybillInvalidCls = r.invalidFields?.waybill ? invalidClsStr : '';
      const skuInvalidCls = r.invalidFields?.sku ? invalidClsStr : '';
      const qtyInvalidCls = r.invalidFields?.quantity ? invalidClsStr : '';
      const qtyVal = r.rawQuantity !== undefined ? r.rawQuantity : r.quantity;

      return `
        <tr data-row-key="${escapeHtml(r.rowKey)}" class="hover:bg-slate-50/90 dark:hover:bg-slate-800/60 transition-colors">
          <td class="py-1.5 px-2.5 font-mono text-slate-500 dark:text-slate-400">${idxNum}</td>
          <td class="py-1.5 px-2">
            <input
              type="text"
              data-field="waybill"
              dir="ltr"
              value="${escapeHtml(r.waybill)}"
              placeholder="${waybillPlaceholder}"
              aria-label="${escapeHtml(t('colWaybill'))}"
              style="min-width: 150px"
              class="field-input w-full py-1 px-2 rounded-lg font-mono font-semibold text-xs ${waybillInvalidCls}"
            />
          </td>
          <td class="py-1.5 px-2">
            <div class="relative flex items-center" style="min-width: 145px">
              <input
                type="text"
                data-field="sku"
                data-sku-picker="true"
                dir="ltr"
                autocomplete="off"
                value="${escapeHtml(r.sku)}"
                placeholder="${skuPlaceholder}"
                aria-label="${escapeHtml(t('colSku'))}"
                style="padding-right: 1.75rem"
                class="field-input w-full py-1 px-2 rounded-lg font-mono font-bold text-xs ${skuInvalidCls}"
              />
              <button
                type="button"
                data-action="toggle-sku-picker"
                tabindex="-1"
                aria-label="${skuPickerAria}"
                title="${skuPickerAria}"
                style="right: 0.25rem; top: 50%; transform: translateY(-50%);"
                class="absolute p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              >
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>
            ${badgesRow}
          </td>
          <td class="py-1.5 px-2 text-center">
            <input
              type="number"
              data-field="quantity"
              min="1"
              step="1"
              dir="ltr"
              value="${escapeHtml(qtyVal)}"
              aria-label="${escapeHtml(t('colQty'))}"
              class="field-input w-14 py-1 px-2 rounded-lg font-mono font-bold text-xs text-center ${qtyInvalidCls}"
            />
          </td>
          ${
            state.showDetailCols
              ? `<td data-role="status-cell" class="py-1.5 px-2.5">${statusBadge}</td>
                 <td class="py-1.5 px-2.5 text-slate-500 dark:text-slate-400 max-w-xs truncate" dir="auto" title="${escapeHtml(r.rawText)}">${escapeHtml(r.rawText)}</td>`
              : ''
          }
          <td class="py-1.5 px-2 text-center">
            <button
              type="button"
              data-action="delete-preview-row"
              aria-label="${deleteAria}"
              title="${deleteAria}"
              class="btn-ghost p-1 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </td>
        </tr>
      `;
    })
    .join('');
}

const MANUAL_FIXABLE_ERROR_CODES = new Set(['MISSING_SKU', 'INVALID_QTY', 'EMPTY_ORDER', 'EMPTY_ALL_IGNORED']);

function normalizeMatchNameKey(name) {
  return String(name ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function renderDiscardedErrorsBanner() {
  const v = state.validation;
  const discardAllBtn = document.getElementById('btn-discard-all-errors');
  const banner = document.getElementById('discarded-errors-banner');
  const textEl = document.getElementById('discarded-errors-text');
  if (!v) return;

  if (discardAllBtn) {
    discardAllBtn.classList.toggle('hidden', v.summary.errorCount === 0);
  }

  const discardedCount = v.summary.discardedErrorCount || 0;
  if (banner && textEl) {
    if (discardedCount > 0) {
      banner.classList.remove('hidden');
      textEl.textContent = t('discardedErrorsBanner', { count: discardedCount.toLocaleString() });
    } else {
      banner.classList.add('hidden');
    }
  }
}

async function handleDiscardAllErrors() {
  if (!state.validation) return;
  const prevErrorCount =
    (state.validation.summary.errorCount || 0) +
    (state.validation.summary.invalidEditCount || 0);
  if (prevErrorCount === 0) return;

  // Discard all parser errors (missing SKU, empty order, invalid qty, missing waybill)
  state.discardAllErrors = true;

  // Also discard any blank/invalid inline rows in the review table
  state.tableEdits.addedRows = state.tableEdits.addedRows.filter((a) => {
    const qtyStr = String(a.rawQuantity ?? a.quantity ?? '').trim();
    const qtyNum = Number.parseInt(qtyStr, 10);
    return (
      String(a.waybill ?? '').trim().length > 0 &&
      String(a.sku ?? '').trim().length > 0 &&
      /^\d+$/.test(qtyStr) &&
      qtyNum > 0
    );
  });

  for (const row of state.validation.outputRows || []) {
    if (row.hasInvalidEdit && !row.added) {
      state.tableEdits.deletedKeys.add(row.rowKey);
      delete state.tableEdits.overrides[row.rowKey];
    }
  }

  await runParsingPipeline({ silent: true });

  const validCount = state.validation?.summary?.totalItems || 0;
  showToast(
    t('toastDiscardedAllErrors', {
      count: prevErrorCount.toLocaleString(),
      valid: validCount.toLocaleString()
    }),
    'success',
    4000
  );
}

function renderManualSkusPanel() {
  const section = document.getElementById('manual-skus-section');
  const heading = document.getElementById('manual-skus-heading');
  const listEl = document.getElementById('manual-skus-list');
  if (!section || !heading || !listEl) return;

  const entries = Object.entries(state.manualSkus || {});
  if (entries.length === 0) {
    section.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  heading.textContent = t('manualSkusTitle', { count: entries.length });

  listEl.innerHTML = entries
    .map(([fixKey, entry]) => `
      <div class="rounded-xl bg-white/80 dark:bg-slate-900/50 border border-emerald-200/80 dark:border-emerald-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs">
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-bold text-emerald-700 dark:text-emerald-400">${escapeHtml(t('issueRowLabel', { row: entry.excelRow }))}</span>
            <span class="text-slate-400">|</span>
            <span class="font-mono text-slate-700 dark:text-slate-200 truncate" dir="ltr">${escapeHtml(entry.waybill || '—')}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">${escapeHtml(entry.sku)}</span>
            <span class="text-[11px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">&times; ${entry.quantity}</span>
            ${
              entry.rawText
                ? `<span class="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="auto" title="${escapeHtml(entry.rawText)}">${escapeHtml(entry.rawText)}</span>`
                : ''
            }
          </div>
        </div>
        <button type="button" data-action="undo-manual-sku" data-fix-key="${escapeHtml(fixKey)}" class="btn-secondary text-[11px] py-1 px-2.5 rounded-lg shrink-0">
          ${escapeHtml(t('btnUndoManualSku'))}
        </button>
      </div>
    `)
    .join('');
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

  // Count how many MISSING_SKU errors share the same normalized product name for bulk-apply option
  const missingNameCounts = new Map();
  for (const err of state.validation?.errors || []) {
    if (err.code !== 'MISSING_SKU' || !err.meta?.fixKey) continue;
    const key = normalizeMatchNameKey(err.meta?.itemName);
    if (!key) continue;
    missingNameCounts.set(key, (missingNameCounts.get(key) || 0) + 1);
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

      const canFixManually = isErr && MANUAL_FIXABLE_ERROR_CODES.has(issue.code) && Boolean(issue.meta?.fixKey);
      const canFixWaybill = isErr && issue.code === 'MISSING_WAYBILL';
      const errorKey = issue.meta?.errorKey || issue.meta?.fixKey || '';
      const fixKey = issue.meta?.fixKey || '';
      const suggestedSku = issue.meta?.suggestedSku || '';
      const suggestedQty = issue.meta?.suggestedQty || 1;
      const itemName = issue.meta?.itemName || '';
      const itemNameKey = issue.code === 'MISSING_SKU' ? normalizeMatchNameKey(itemName) : '';
      const matchingCount = itemNameKey ? (missingNameCounts.get(itemNameKey) || 0) : 0;
      const submitBtnLabel = issue.code === 'INVALID_QTY' ? t('btnFixError') : t('btnAddManualSku');

      const discardBtnHtml =
        isErr && errorKey
          ? `<button type="button" data-action="discard-single-error" data-error-key="${escapeHtml(errorKey)}" data-excel-row="${escapeHtml(issue.excelRow)}" class="btn-ghost text-[11px] py-0.5 px-2 text-rose-600 dark:text-rose-400 hover:bg-rose-200/80 dark:hover:bg-rose-950/50 shrink-0">${escapeHtml(t('btnDiscardError'))}</button>`
          : '';

      const manualFormHtml = canFixManually
        ? `
          <form
            class="manual-sku-form mt-1.5 pt-2 border-t border-rose-200/80 dark:border-rose-800/60 space-y-1.5"
            data-fix-key="${escapeHtml(fixKey)}"
            data-excel-row="${escapeHtml(issue.excelRow)}"
            data-waybill="${escapeHtml(issue.waybill)}"
            data-raw-text="${escapeHtml(issue.rawText || '')}"
            data-item-name="${escapeHtml(itemName)}"
            data-item-name-key="${escapeHtml(itemNameKey)}"
          >
            <div class="flex items-center gap-1.5">
              <div class="relative flex-1 min-w-0 flex items-center">
                <input
                  type="text"
                  data-role="manual-sku"
                  data-sku-picker="true"
                  dir="ltr"
                  autocomplete="off"
                  value="${escapeHtml(suggestedSku)}"
                  aria-label="${escapeHtml(t('manualSkuAria'))}"
                  placeholder="${escapeHtml(t('manualSkuPlaceholder'))}"
                  style="padding-right: 1.75rem"
                  class="field-input w-full py-1.5 px-2.5 font-mono text-xs"
                />
                <button
                  type="button"
                  data-action="toggle-sku-picker"
                  tabindex="-1"
                  aria-label="${escapeHtml(t('skuPickerToggleAria'))}"
                  title="${escapeHtml(t('skuPickerToggleAria'))}"
                  style="right: 0.25rem; top: 50%; transform: translateY(-50%);"
                  class="absolute p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
              <input
                type="number"
                data-role="manual-qty"
                min="1"
                step="1"
                dir="ltr"
                value="${escapeHtml(suggestedQty)}"
                aria-label="${escapeHtml(t('manualQtyAria'))}"
                placeholder="${escapeHtml(t('manualQtyPlaceholder'))}"
                title="${escapeHtml(t('manualQtyAria'))}"
                class="field-input w-14 shrink-0 py-1.5 px-2 font-mono text-xs text-center"
              />
              <button type="submit" class="btn-primary text-xs py-1.5 px-3 rounded-lg shrink-0">
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>${escapeHtml(submitBtnLabel)}</span>
              </button>
            </div>
            ${
              matchingCount > 1
                ? `
                  <label class="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input type="checkbox" data-role="apply-matching" class="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500" />
                    <span>${escapeHtml(t('manualApplyMatching', { count: matchingCount }))}</span>
                  </label>
                `
                : ''
            }
          </form>
        `
        : canFixWaybill
          ? `
            <form
              class="manual-waybill-form mt-1.5 pt-2 border-t border-rose-200/80 dark:border-rose-800/60"
              data-excel-row="${escapeHtml(issue.excelRow)}"
            >
              <div class="flex items-center gap-1.5">
                <input
                  type="text"
                  data-role="manual-waybill"
                  dir="ltr"
                  autocomplete="off"
                  aria-label="${escapeHtml(t('colWaybill'))}"
                  placeholder="${escapeHtml(t('manualWaybillPlaceholder'))}"
                  class="field-input flex-1 min-w-0 py-1.5 px-2.5 font-mono text-xs"
                />
                <button type="submit" class="btn-primary text-xs py-1.5 px-3 rounded-lg shrink-0">
                  <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>${escapeHtml(t('btnFixError'))}</span>
                </button>
              </div>
            </form>
          `
          : '';

      return `
        <div class="${cardCls} flex items-start gap-2.5 text-xs">
          ${iconSvg}
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5 font-bold min-w-0">
                <span class="${rowColor}">${escapeHtml(t('issueRowLabel', { row: issue.excelRow }))}</span>
                <span class="text-slate-400">|</span>
                <span class="font-mono text-slate-700 dark:text-slate-200" dir="ltr">${escapeHtml(t('issueWaybillLabel', { waybill: issue.waybill }))}</span>
              </div>
              ${discardBtnHtml}
            </div>
            <p class="text-slate-700 dark:text-slate-200 leading-snug">${escapeHtml(reasonText)}</p>
            ${
              issue.rawText
                ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="auto" title="${escapeHtml(issue.rawText)}">${escapeHtml(issue.rawText)}</p>`
                : ''
            }
            ${manualFormHtml}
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
      closeModal('help-modal');
    }
  });

  // Floating Help Rabbit & Step-by-Step Guide Modal
  const openHelpGuide = () => {
    renderHelpGuide();
    openModal('help-modal');
    checkHelpVideoAvailability();
  };
  document.getElementById('btn-help-rabbit')?.addEventListener('click', openHelpGuide);
  document.getElementById('btn-close-help')?.addEventListener('click', () => closeModal('help-modal'));
  document.getElementById('btn-help-done')?.addEventListener('click', () => closeModal('help-modal'));
  document.getElementById('help-modal-backdrop')?.addEventListener('click', () => closeModal('help-modal'));

  const localVideoInput = document.getElementById('help-local-video-input');
  document.getElementById('btn-preview-local-video')?.addEventListener('click', () => {
    localVideoInput?.click();
  });

  localVideoInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const video = document.getElementById('help-tutorial-video');
    if (!video) return;
    if (helpLocalVideoUrl) {
      URL.revokeObjectURL(helpLocalVideoUrl);
    }
    helpLocalVideoUrl = URL.createObjectURL(file);
    helpLocalVideoName = file.name;
    video.src = helpLocalVideoUrl;
    video.load();
    setHelpVideoVisible(true);
    const subEl = document.getElementById('help-video-subtitle');
    if (subEl) {
      subEl.textContent = t('helpVideoLoadedLocal', { file: file.name });
    }
    localVideoInput.value = '';
  });

  document.getElementById('help-tutorial-video')?.addEventListener('error', () => {
    if (!helpLocalVideoUrl) {
      setHelpVideoVisible(false);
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
    const name = origCustomer?.name || '';
    if (!code) return;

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
    const confirmMsg = customer.name
      ? t('confirmDeleteCustomer', { code: customer.code, name: customer.name })
      : t('confirmDeleteCustomerCodeOnly', { code: customer.code });
    if (!window.confirm(confirmMsg)) {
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
    const skusText = document.getElementById('new-customer-skus').value;

    if (!code) return;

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
        name: '',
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

  // Drag & drop + browse file upload (gated on selecting/adding a customer first)
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');

  dropZone.addEventListener('click', (e) => {
    if (!getSelectedCustomer()) {
      e.stopPropagation();
      promptCustomerRequired();
      return;
    }
    fileInput.click();
  });
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!getSelectedCustomer()) {
        promptCustomerRequired();
        return;
      }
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
      if (getSelectedCustomer()) {
        dropZone.classList.add('drop-zone-active');
      }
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
    if (!getSelectedCustomer()) {
      promptCustomerRequired();
      return;
    }
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  });

  // Shared floating SKU Picker dropdown interactions (Review Table + Manual Fix cards)
  const skuPickerMenu = document.getElementById('sku-picker-dropdown');

  document.addEventListener('mousedown', (e) => {
    const toggleBtn = e.target.closest('[data-action="toggle-sku-picker"]');
    if (toggleBtn) {
      e.preventDefault();
      e.stopPropagation();
      const input = toggleBtn.parentElement?.querySelector('input[data-sku-picker="true"]');
      if (!input) return;
      const isSameOpen =
        skuPickerState.activeInput === input && !skuPickerMenu.classList.contains('hidden');
      if (isSameOpen) {
        closeSkuPicker();
      } else {
        input.focus();
        // Clicking the dropdown arrow always shows ALL available SKUs unfiltered
        openSkuPicker(input, '');
      }
      return;
    }

    const optEl = e.target.closest('#sku-picker-dropdown li[data-sku-option]');
    if (optEl) {
      e.preventDefault();
      selectSkuPickerOption(optEl.dataset.skuOption);
      return;
    }

    if (
      !skuPickerMenu.contains(e.target) &&
      e.target !== skuPickerState.activeInput
    ) {
      closeSkuPicker();
    }
  });

  document.addEventListener('input', (e) => {
    const input = e.target;
    if (input?.matches?.('input[data-sku-picker="true"]') && skuPickerState.activeInput === input && !skuPickerMenu.classList.contains('hidden')) {
      openSkuPicker(input, input.value);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!skuPickerState.activeInput || skuPickerMenu.classList.contains('hidden')) return;
    const options = [...skuPickerMenu.querySelectorAll('li[data-sku-option]')];
    if (e.key === 'Escape') {
      closeSkuPicker();
    } else if (e.key === 'ArrowDown' && options.length > 0) {
      e.preventDefault();
      skuPickerState.highlightedIdx = (skuPickerState.highlightedIdx + 1) % options.length;
      options.forEach((o, i) => {
        o.classList.toggle('bg-slate-50', i === skuPickerState.highlightedIdx);
        o.classList.toggle('dark:bg-slate-800/70', i === skuPickerState.highlightedIdx);
      });
      options[skuPickerState.highlightedIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && options.length > 0) {
      e.preventDefault();
      skuPickerState.highlightedIdx = (skuPickerState.highlightedIdx - 1 + options.length) % options.length;
      options.forEach((o, i) => {
        o.classList.toggle('bg-slate-50', i === skuPickerState.highlightedIdx);
        o.classList.toggle('dark:bg-slate-800/70', i === skuPickerState.highlightedIdx);
      });
      options[skuPickerState.highlightedIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && options[skuPickerState.highlightedIdx]) {
      e.preventDefault();
      selectSkuPickerOption(options[skuPickerState.highlightedIdx].dataset.skuOption);
    }
  });

  document.getElementById('preview-table-scroll')?.addEventListener('scroll', closeSkuPicker);
  document.getElementById('issues-cards-list')?.addEventListener('scroll', closeSkuPicker);
  window.addEventListener('resize', closeSkuPicker);

  // Toggle extra detail columns (Status & Original Item Text)
  document.getElementById('btn-toggle-show-all').addEventListener('click', () => {
    state.showDetailCols = !state.showDetailCols;
    renderPreviewTable();
    updateDownloadButtonState();
  });

  // Inline editing inside Review Table (live update without losing focus)
  const previewTbody = document.getElementById('preview-tbody');

  function applyInlineCellChange(input, trimDisplay = false) {
    const tr = input.closest('tr[data-row-key]');
    if (!tr || !state.validation) return;
    const rowKey = tr.dataset.rowKey;
    const field = input.dataset.field;
    if (!rowKey || !field) return;

    const row = state.validation.outputRows.find((r) => r.rowKey === rowKey);
    if (!row) return;

    const rawVal = input.value;
    const addedEntry = state.tableEdits.addedRows.find((a) => a.rowKey === rowKey);

    if (field === 'waybill' || field === 'sku') {
      const cleaned = rawVal.trim();
      if (trimDisplay && rawVal !== cleaned) {
        input.value = cleaned;
      }
      row[field] = cleaned;
      row.edited = true;
      if (addedEntry) {
        addedEntry[field] = cleaned;
      } else {
        state.tableEdits.overrides[rowKey] = {
          ...(state.tableEdits.overrides[rowKey] || {}),
          [field]: cleaned
        };
      }
    } else if (field === 'quantity') {
      row.rawQuantity = rawVal;
      row.edited = true;
      const parsed = Number.parseInt(rawVal.trim(), 10);
      const validQty = /^\d+$/.test(rawVal.trim()) && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
      row.quantity = validQty;
      if (addedEntry) {
        addedEntry.rawQuantity = rawVal;
        addedEntry.quantity = validQty;
      } else {
        state.tableEdits.overrides[rowKey] = {
          ...(state.tableEdits.overrides[rowKey] || {}),
          rawQuantity: rawVal,
          quantity: validQty
        };
      }
    }

    evaluateRowEditValidity(row);
    if (row.hasInvalidEdit) {
      row.status = 'ERROR';
    } else if (row.orderHasError) {
      row.status = 'ERROR';
    } else if (row.added || row.verification === 'verified' || row.verification === 'manual') {
      row.status = 'OK';
    } else {
      row.status = 'WARNING';
    }

    const isFieldInvalid = Boolean(row.invalidFields?.[field]);
    INVALID_CELL_CLASSES.forEach((cls) => input.classList.toggle(cls, isFieldInvalid));

    const statusCell = tr.querySelector('[data-role="status-cell"]');
    if (statusCell) {
      statusCell.innerHTML = formatRowStatusBadgeHtml(row);
    }

    recomputeValidationSummaryFromOutputRows(state.validation);
    const kpiItemsEl = document.getElementById('kpi-items');
    if (kpiItemsEl) {
      kpiItemsEl.textContent = state.validation.summary.totalItems.toLocaleString();
      kpiItemsEl.dataset.lastVal = String(state.validation.summary.totalItems);
    }
    syncResetTableEditsButton();
    syncValidationBadge();
    updateDownloadButtonState();
  }

  previewTbody.addEventListener('input', (e) => {
    const input = e.target.closest('input[data-field]');
    if (!input) return;
    applyInlineCellChange(input, false);
  });

  previewTbody.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-field]');
    if (!input) return;
    applyInlineCellChange(input, true);
  });

  previewTbody.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-action="delete-preview-row"]');
    if (!delBtn || !state.validation) return;
    const tr = delBtn.closest('tr[data-row-key]');
    const rowKey = tr?.dataset.rowKey;
    if (!rowKey) return;

    const addedIdx = state.tableEdits.addedRows.findIndex((a) => a.rowKey === rowKey);
    if (addedIdx !== -1) {
      state.tableEdits.addedRows.splice(addedIdx, 1);
    } else {
      state.tableEdits.deletedKeys.add(rowKey);
      delete state.tableEdits.overrides[rowKey];
    }

    state.validation.outputRows = state.validation.outputRows.filter((r) => r.rowKey !== rowKey);
    recomputeValidationSummaryFromOutputRows(state.validation);
    const kpiItemsEl = document.getElementById('kpi-items');
    if (kpiItemsEl) {
      kpiItemsEl.textContent = state.validation.summary.totalItems.toLocaleString();
      kpiItemsEl.dataset.lastVal = String(state.validation.summary.totalItems);
    }
    syncValidationBadge();
    renderPreviewTable();
    updateDownloadButtonState();
    showToast(t('toastTableRowDeleted'), 'info');
  });

  // Add a brand-new editable row to the review table
  document.getElementById('btn-add-preview-row').addEventListener('click', () => {
    if (!state.validation) return;
    const newRowKey = `added:${state.tableEdits.nextAddedId++}`;
    const newEntry = {
      rowKey: newRowKey,
      waybill: '',
      sku: '',
      quantity: 1,
      rawQuantity: '1'
    };
    state.tableEdits.addedRows.push(newEntry);

    const outputRow = {
      rowKey: newRowKey,
      excelRow: '—',
      waybill: '',
      sku: '',
      quantity: 1,
      rawQuantity: '1',
      source: 'manual',
      verification: 'manual',
      aliasFrom: null,
      manual: true,
      added: true,
      edited: true,
      fixKey: null,
      rawText: '',
      orderHasError: false,
      status: 'ERROR'
    };
    evaluateRowEditValidity(outputRow);
    state.validation.outputRows.push(outputRow);
    recomputeValidationSummaryFromOutputRows(state.validation);

    // Clear active filters so the newly added row is guaranteed visible
    state.searchQuery = '';
    state.statusFilter = 'ALL';
    const searchInput = document.getElementById('table-search-input');
    const statusSelect = document.getElementById('status-filter-select');
    if (searchInput) searchInput.value = '';
    if (statusSelect) statusSelect.value = 'ALL';

    state.previewPage = Math.max(1, Math.ceil(state.validation.outputRows.length / PAGE_SIZE));
    const kpiItemsEl = document.getElementById('kpi-items');
    if (kpiItemsEl) {
      kpiItemsEl.textContent = state.validation.summary.totalItems.toLocaleString();
      kpiItemsEl.dataset.lastVal = String(state.validation.summary.totalItems);
    }
    syncValidationBadge();
    renderPreviewTable();
    updateDownloadButtonState();

    const scrollBox = document.getElementById('preview-table-scroll');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    const newRowEl = previewTbody.querySelector(`tr[data-row-key="${newRowKey}"] input[data-field="waybill"]`);
    newRowEl?.focus();
    showToast(t('toastTableRowAdded'), 'info');
  });

  // Reset all inline table edits, deletions, and added rows
  document.getElementById('btn-reset-table-edits').addEventListener('click', async () => {
    if (!hasTableEdits()) return;
    state.tableEdits = createEmptyTableEdits();
    await runParsingPipeline({ silent: true });
    showToast(t('toastTableEditsReset'), 'info');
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

  // Discard All Errors buttons (in Issues panel & bottom action bar) + Restore All
  document.getElementById('btn-discard-all-errors').addEventListener('click', handleDiscardAllErrors);
  document.getElementById('btn-discard-and-unlock').addEventListener('click', handleDiscardAllErrors);

  document.getElementById('btn-restore-discarded-errors').addEventListener('click', async () => {
    state.discardAllErrors = false;
    state.discardedErrors = new Set();
    await runParsingPipeline({ silent: true });
    showToast(t('toastRestoredDiscarded'), 'info');
  });

  // Discard single error card via event delegation
  document.getElementById('issues-cards-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action="discard-single-error"]');
    if (!btn) return;
    const errorKey = btn.dataset.errorKey;
    const excelRow = btn.dataset.excelRow;
    if (!errorKey) return;
    state.discardedErrors.add(errorKey);
    await runParsingPipeline({ silent: true });
    showToast(t('toastDiscardedSingleError', { row: excelRow }), 'info');
  });

  // Manual SKU / Waybill inline form submission (event delegation inside Issues list)
  document.getElementById('issues-cards-list').addEventListener('submit', async (e) => {
    const wbForm = e.target.closest('.manual-waybill-form');
    if (wbForm) {
      e.preventDefault();
      const wbInput = wbForm.querySelector('[data-role="manual-waybill"]');
      const waybillVal = (wbInput?.value || '').trim();
      if (!waybillVal) {
        showToast(t('toastManualWaybillRequired'), 'warning');
        wbInput?.focus();
        return;
      }
      const excelRow = Number(wbForm.dataset.excelRow) || wbForm.dataset.excelRow;
      state.manualWaybills[excelRow] = waybillVal;
      showToast(t('toastManualWaybillAdded', { waybill: waybillVal, row: excelRow }), 'success');
      await runParsingPipeline({ silent: true });
      return;
    }

    const form = e.target.closest('.manual-sku-form');
    if (!form) return;
    e.preventDefault();

    const skuInput = form.querySelector('[data-role="manual-sku"]');
    const qtyInput = form.querySelector('[data-role="manual-qty"]');
    const applyAllCheckbox = form.querySelector('[data-role="apply-matching"]');

    const sku = (skuInput?.value || '').trim();
    if (!sku) {
      showToast(t('toastManualSkuRequired'), 'warning');
      skuInput?.focus();
      return;
    }

    const qtyRaw = (qtyInput?.value || '').trim();
    const qty = Number.parseInt(qtyRaw, 10);
    if (!/^\d+$/.test(qtyRaw) || !Number.isSafeInteger(qty) || qty <= 0) {
      showToast(t('toastManualQtyInvalid'), 'warning');
      qtyInput?.focus();
      return;
    }

    const fixKey = form.dataset.fixKey;
    const excelRow = Number(form.dataset.excelRow) || form.dataset.excelRow;
    const waybill = form.dataset.waybill || '—';
    const rawText = form.dataset.rawText || '';
    const itemName = form.dataset.itemName || '';
    const itemNameKey = form.dataset.itemNameKey || '';

    if (applyAllCheckbox?.checked && itemNameKey && state.validation?.errors?.length) {
      const matching = state.validation.errors.filter(
        (err) =>
          err.code === 'MISSING_SKU' &&
          err.meta?.fixKey &&
          normalizeMatchNameKey(err.meta?.itemName) === itemNameKey
      );
      for (const m of matching) {
        const mKey = m.meta.fixKey;
        state.manualSkus[mKey] = {
          sku,
          quantity: mKey === fixKey ? qty : (m.meta?.suggestedQty || 1),
          excelRow: m.excelRow,
          waybill: m.waybill || '—',
          rawText: m.rawText || '',
          itemName: m.meta?.itemName || ''
        };
      }
      showToast(t('toastManualSkuBulkAdded', { sku, count: matching.length }), 'success');
    } else {
      state.manualSkus[fixKey] = {
        sku,
        quantity: qty,
        excelRow,
        waybill,
        rawText,
        itemName
      };
      showToast(t('toastManualSkuAdded', { sku, row: excelRow }), 'success');
    }

    await runParsingPipeline({ silent: true });
  });

  // Undo individual manually added SKU
  document.getElementById('manual-skus-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action="undo-manual-sku"]');
    if (!btn) return;
    const fixKey = btn.dataset.fixKey;
    const entry = state.manualSkus[fixKey];
    if (!entry) return;
    delete state.manualSkus[fixKey];
    state.tableEdits.deletedKeys.delete(`manual:${fixKey}`);
    delete state.tableEdits.overrides[`manual:${fixKey}`];
    showToast(t('toastManualSkuRemoved', { row: entry.excelRow }), 'info');
    await runParsingPipeline({ silent: true });
  });

  // Clear all manually added SKUs
  document.getElementById('btn-clear-manual-skus').addEventListener('click', async () => {
    if (Object.keys(state.manualSkus).length === 0) return;
    for (const fixKey of Object.keys(state.manualSkus)) {
      state.tableEdits.deletedKeys.delete(`manual:${fixKey}`);
      delete state.tableEdits.overrides[`manual:${fixKey}`];
    }
    state.manualSkus = {};
    showToast(t('toastManualSkusCleared'), 'info');
    await runParsingPipeline({ silent: true });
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

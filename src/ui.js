/**
 * Pure UI rendering utilities, toast notifications, count-up animations,
 * and safe HTML escaping for the J&T Express Warehouse Order Converter.
 */

import { t, tField } from './i18n.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Show a sleek glassmorphism toast notification.
 */
export function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const palette = {
    success: 'bg-emerald-950/90 border-emerald-500/40 text-emerald-50',
    error: 'bg-rose-950/90 border-rose-500/40 text-rose-50',
    warning: 'bg-amber-950/90 border-amber-500/40 text-amber-50',
    info: 'bg-navy-900/95 border-white/15 text-white'
  };

  const icons = {
    success: '<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />',
    error: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />',
    warning: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />',
    info: '<path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />'
  };

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-glass-lg text-xs font-medium animate-slide-in-right ${palette[type] || palette.info}`;
  toast.innerHTML = `
    <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
      ${icons[type] || icons.info}
    </svg>
    <span class="flex-1 leading-snug">${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(16px)';
    toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
    setTimeout(() => toast.remove(), 220);
  }, duration);
}

/**
 * Animated count-up for summary KPI numbers (respects prefers-reduced-motion).
 */
export function animateCountUp(el, targetValue, duration = 450) {
  if (!el) return;
  const target = Number(targetValue) || 0;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reducedMotion || duration <= 0) {
    el.textContent = target.toLocaleString();
    return;
  }

  const start = Number(el.dataset.lastVal || 0);
  el.dataset.lastVal = String(target);
  if (start === target) {
    el.textContent = target.toLocaleString();
    return;
  }

  const startTime = performance.now();
  function frame(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + (target - start) * eased);
    el.textContent = current.toLocaleString();
    if (progress < 1) {
      requestAnimationFrame(frame);
    }
  }
  requestAnimationFrame(frame);
}

/**
 * Update the 4-step workflow stepper visual states with localized subtitles.
 */
export function updateStepper({ hasCustomer, hasFile, hasResults, canDownload, customerLabel, fileLabel }) {
  const step1Sub = document.getElementById('step1-sub');
  const step2Sub = document.getElementById('step2-sub');
  const step3Sub = document.getElementById('step3-sub');
  const step4Sub = document.getElementById('step4-sub');

  if (step1Sub) step1Sub.textContent = hasCustomer ? customerLabel : t('step1SubDefault');
  if (step2Sub) step2Sub.textContent = hasFile ? fileLabel : t('step2SubDefault');
  if (step3Sub) step3Sub.textContent = hasResults ? t('step3SubDone') : t('step3SubDefault');
  if (step4Sub) step4Sub.textContent = canDownload ? t('step4SubReady') : t('step4SubDefault');

  const states = [
    hasCustomer ? 'done' : 'active',
    hasResults ? 'done' : hasCustomer ? 'active' : 'pending',
    hasResults ? (canDownload ? 'done' : 'active') : 'pending',
    canDownload ? 'active' : 'pending'
  ];

  const items = document.querySelectorAll('#workflow-stepper .step-item');
  items.forEach((item, idx) => {
    const badge = item.querySelector('.step-badge');
    const st = states[idx];
    badge.className = 'step-badge w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all duration-200';
    item.classList.remove('bg-brand-50/60', 'dark:bg-brand-950/35');

    if (st === 'done') {
      badge.classList.add('bg-emerald-600', 'text-white', 'shadow-sm');
      badge.innerHTML = '<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>';
    } else if (st === 'active') {
      badge.classList.add('bg-brand-600', 'text-white', 'shadow-brand-glow');
      badge.textContent = String(idx + 1);
      item.classList.add('bg-brand-50/60', 'dark:bg-brand-950/35');
    } else {
      badge.classList.add('bg-slate-200/90', 'dark:bg-slate-700', 'text-slate-600', 'dark:text-slate-300');
      badge.textContent = String(idx + 1);
    }
  });
}

/**
 * Trigger a browser file download from a Blob or string.
 */
export function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 100);
}

/**
 * Convert "YYYY-MM-DD HH:mm:ss" -> "YYYY-MM-DDTHH:mm:ss" for datetime-local input.
 */
export function toDateTimeLocalValue(str) {
  const s = String(str ?? '').trim();
  if (!s) return '';
  return s.replace(' ', 'T');
}

/**
 * Convert "YYYY-MM-DDTHH:mm" or "YYYY-MM-DDTHH:mm:ss" -> "YYYY-MM-DD HH:mm:ss".
 */
export function fromDateTimeLocalValue(str) {
  const s = String(str ?? '').trim();
  if (!s) return '';
  const normalized = s.replace('T', ' ');
  return normalized.length === 16 ? `${normalized}:00` : normalized;
}

/**
 * Render the collapsible Settings form fields dynamically from config/template.json
 * with localized field labels.
 */
export function renderSettingsForm(templateConfig, settings, onFieldChange) {
  const grid = document.getElementById('settings-fields-grid');
  if (!grid) return;

  const fields = Object.keys(templateConfig.defaults || {});
  const dropdowns = templateConfig.dropdowns || {};
  const fieldTypes = templateConfig.fieldTypes || {};

  grid.innerHTML = '';

  for (const fieldName of fields) {
    const val = settings.defaults?.[fieldName] ?? templateConfig.defaults[fieldName] ?? '';
    const wrapper = document.createElement('div');
    const id = `setting-${fieldName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const label = document.createElement('label');
    label.htmlFor = id;
    label.className = 'field-label';
    label.textContent = tField(fieldName);
    wrapper.appendChild(label);

    if (dropdowns[fieldName]) {
      const options = [...dropdowns[fieldName]];
      if (val && !options.includes(String(val))) {
        options.unshift(String(val));
      }
      const select = document.createElement('select');
      select.id = id;
      select.className = 'field-input text-xs';
      for (const opt of options) {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if (String(opt) === String(val)) o.selected = true;
        select.appendChild(o);
      }
      select.addEventListener('change', (e) => onFieldChange(fieldName, e.target.value));
      wrapper.appendChild(select);
    } else if (fieldTypes[fieldName] === 'datetime') {
      const input = document.createElement('input');
      input.id = id;
      input.type = 'datetime-local';
      input.step = '1';
      input.dir = 'ltr';
      input.className = 'field-input text-xs font-mono';
      input.value = toDateTimeLocalValue(val);
      input.addEventListener('change', (e) => onFieldChange(fieldName, fromDateTimeLocalValue(e.target.value)));
      wrapper.appendChild(input);
    } else if (fieldTypes[fieldName] === 'date') {
      const input = document.createElement('input');
      input.id = id;
      input.type = 'date';
      input.dir = 'ltr';
      input.className = 'field-input text-xs font-mono';
      input.value = String(val).slice(0, 10);
      input.addEventListener('change', (e) => onFieldChange(fieldName, e.target.value));
      wrapper.appendChild(input);
    } else {
      const input = document.createElement('input');
      input.id = id;
      input.type = 'text';
      input.inputMode = fieldTypes[fieldName] === 'number' ? 'numeric' : 'text';
      input.dir = fieldTypes[fieldName] === 'number' ? 'ltr' : 'auto';
      input.className = 'field-input text-xs';
      input.value = String(val);
      input.addEventListener('input', (e) => onFieldChange(fieldName, e.target.value));
      wrapper.appendChild(input);
    }

    grid.appendChild(wrapper);
  }
}

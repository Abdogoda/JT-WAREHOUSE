/**
 * Theme manager supporting Light ('light'), Dark ('dark'), and Device ('system').
 * Persists user preference in localStorage and reacts live to OS theme changes.
 */

const THEME_STORAGE_KEY = 'jnt_woc_theme_v1';
export const SUPPORTED_THEMES = ['light', 'dark', 'system'];

let currentTheme = 'system';
let mediaQuery = null;

export function loadSavedTheme(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    if (saved && SUPPORTED_THEMES.includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'system';
}

export function getTheme() {
  return currentTheme;
}

export function resolveEffectiveTheme(theme = currentTheme) {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyThemeToDocument(theme = currentTheme) {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(theme);
  document.documentElement.classList.toggle('dark', effective === 'dark');
  document.documentElement.dataset.themeMode = theme;
}

export function setTheme(theme, storage = globalThis.localStorage) {
  const next = SUPPORTED_THEMES.includes(theme) ? theme : 'system';
  currentTheme = next;
  try {
    storage?.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore
  }
  applyThemeToDocument(next);
  return next;
}

export function initTheme(onChange = null) {
  currentTheme = loadSavedTheme();
  applyThemeToDocument(currentTheme);

  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (currentTheme === 'system') {
        applyThemeToDocument('system');
        if (onChange) onChange('system');
      }
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handler);
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handler);
    }
  }
  return currentTheme;
}

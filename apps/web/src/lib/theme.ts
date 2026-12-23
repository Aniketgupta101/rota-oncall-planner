export type Theme = 'light' | 'dark' | 'system';

const storageKey = 'rota.theme';

export function readTheme(): Theme {
  if (typeof localStorage === 'undefined') return 'system';
  const stored = localStorage.getItem(storageKey);
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

/**
 * Writes the choice to the root element. `system` removes the attribute so the
 * tokens fall back to prefers-color-scheme rather than freezing whichever
 * theme happened to be active.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'system') {
    root.removeAttribute('data-theme');
    localStorage.removeItem(storageKey);
    return;
  }
  root.setAttribute('data-theme', theme);
  localStorage.setItem(storageKey, theme);
}

/**
 * Runs before paint, inlined in the document head. Without it a reader who
 * chose dark gets one white frame on every navigation.
 */
export const themeBootScript = `(function(){try{var t=localStorage.getItem('${storageKey}');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

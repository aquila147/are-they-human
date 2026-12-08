// Light/dark theme. "auto" follows prefers-color-scheme (Reddit's theme when the
// webview passes it through, otherwise the device); Settings can pin either.
export type ThemePref = 'auto' | 'light' | 'dark';
const KEY = 'ath-theme';

export const themePref = {
  get(): ThemePref {
    try {
      const v = window.localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : 'auto';
    } catch {
      return 'auto';
    }
  },
  set(v: ThemePref) {
    try {
      if (v === 'auto') window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, v);
    } catch {
      /* storage unavailable: fine */
    }
    applyTheme();
  },
};

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export const applyTheme = () => {
  const pref = themePref.get();
  const light = pref === 'light' || (pref === 'auto' && !!media?.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
};

applyTheme();
media?.addEventListener?.('change', applyTheme);

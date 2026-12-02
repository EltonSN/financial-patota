import { useCallback, useState } from 'react';

const KEY = 'patota_theme';
const COLORS = { dark: '#050304', light: '#f6f1f2' };

const read = () => {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

const apply = (theme) => {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
};

/** Tema claro/escuro, guardado neste aparelho (localStorage). O index.html aplica antes do React para não piscar. */
export function useTheme() {
  const [theme, setThemeState] = useState(() => {
    const t = read();
    apply(t);
    return t;
  });

  const setTheme = useCallback((next) => {
    apply(next);
    setThemeState(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage indisponível: vale só nesta sessão */
    }
  }, []);

  return [theme, setTheme];
}

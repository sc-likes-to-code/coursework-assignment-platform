import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);
const KEY = 'coursework_theme';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const apply = (t) => {
  document.documentElement.dataset.theme = t;
  localStorage.setItem(KEY, t);
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');

  // `origin` = the toggle button's centre, so the new theme spreads out from where you clicked.
  const toggle = useCallback(
    (origin) => {
      const next = theme === 'dark' ? 'light' : 'dark';
      const set = () => flushSync(() => { setTheme(next); apply(next); });

      if (document.startViewTransition && !reduced()) {
        const x = origin?.x ?? innerWidth / 2;
        const y = origin?.y ?? 0;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        document.startViewTransition(set).ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
          );
        });
      } else {
        // Fallback: cross-fade every colour for 300ms.
        const root = document.documentElement;
        root.classList.add('theme-fade');
        set();
        setTimeout(() => root.classList.remove('theme-fade'), 350);
      }
    },
    [theme],
  );

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

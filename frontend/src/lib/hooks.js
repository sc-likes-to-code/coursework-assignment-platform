import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

// Counts from 0 to `target` (easeOutCubic). Skips animation when reduced motion is on.
export function useCountUp(target, duration = 700) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(origin + (target - origin) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

// Reads CSS custom properties (for chart libraries); re-reads when the theme changes.
export function useCssVars(names) {
  const { theme } = useTheme();
  const read = () => Object.fromEntries(names.map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim()]));
  const [vars, setVars] = useState(read);
  useEffect(() => {
    setVars(read());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
  return vars;
}

// Relative due-date label + urgency for an assignment.
export function dueInfo(dueDate, done) {
  const ms = new Date(dueDate) - Date.now();
  const days = Math.ceil(ms / 86400000);
  if (done) return { label: 'Completed', tone: 'ok' };
  if (ms < 0) {
    const ago = Math.max(1, Math.round(-ms / 86400000));
    return { label: ago === 1 ? 'Overdue by 1 day' : `Overdue by ${ago} days`, tone: 'bad' };
  }
  if (days <= 1) return { label: 'Due today', tone: 'gold' };
  if (days <= 3) return { label: `Due in ${days} days`, tone: 'gold' };
  return { label: `Due in ${days} days`, tone: 'muted' };
}

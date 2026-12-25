import { useEffect, useRef, useState } from 'react';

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

// Relative due-date label + urgency for an assignment. Counts calendar days, not 24-hour blocks.
export function dueInfo(dueDate, done) {
  if (done) return { label: 'Completed', tone: 'ok' };
  const due = new Date(dueDate);
  const now = new Date();
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((midnight(due) - midnight(now)) / 86400000);
  if (due < now) return { label: days === 0 ? 'Was due today' : `Overdue by ${-days} day${days === -1 ? '' : 's'}`, tone: 'bad' };
  if (days === 0) return { label: 'Due today', tone: 'gold' };
  if (days === 1) return { label: 'Due tomorrow', tone: 'gold' };
  return { label: `Due in ${days} days`, tone: days <= 3 ? 'gold' : 'muted' };
}

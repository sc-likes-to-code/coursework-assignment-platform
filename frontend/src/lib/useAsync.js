import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data on mount and when `deps` change. `reload()` refetches without flashing the skeleton.
 * With `refreshMs`, also refetches on that interval and when the tab regains focus,
 * so changes made by someone else (a group leader, say) show up on their own.
 */
export function useAsync(fn, deps = [], { refreshMs } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const id = ++latest.current; // ignore responses that arrive after a newer request
    try {
      const data = await run();
      if (id === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, [run]);

  useEffect(() => {
    setState({ data: null, error: null, loading: true });
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  useEffect(() => {
    if (!refreshMs) return undefined;
    const refresh = () => document.visibilityState === 'visible' && reload();
    const timer = setInterval(refresh, refreshMs);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [reload, refreshMs]);

  return { ...state, reload };
}

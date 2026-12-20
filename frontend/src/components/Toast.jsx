import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (message, type = 'ok') => {
      const id = crypto.randomUUID();
      setToasts((t) => [...t.slice(-2), { id, message, type }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ success: (m) => push(m, 'ok'), error: (m) => push(m, 'bad') }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-surface py-2.5 pl-3.5 pr-2.5 text-sm text-ink"
            style={{ boxShadow: 'var(--shadow-pop)', animation: 'toast-in 200ms var(--ease-out)' }}
            role="status"
          >
            {t.type === 'ok' ? <CheckCircle2 size={18} className="shrink-0 text-ok" /> : <AlertCircle size={18} className="shrink-0 text-bad" />}
            <span>{t.message}</span>
            <button className="btn-quiet !p-1" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={15} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

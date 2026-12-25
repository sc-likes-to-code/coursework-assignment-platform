import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronRight, Circle, Clock3, FileQuestion, LoaderCircle, UserRound, Users } from 'lucide-react';
import { useCountUp } from '../lib/hooks';

/* ── Progress: fills from the left on mount and re-animates when the value changes ── */
export function ProgressBar({ percent = 0, label, detail, size = 'md' }) {
  const tone = percent >= 100 ? 'bg-ok' : 'bg-accent';
  return (
    <div>
      {(label || detail) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
          <span className="text-ink-2">{label}</span>
          <span className="font-medium text-ink">{detail ?? `${percent}%`}</span>
        </div>
      )}
      <div
        className={`overflow-hidden rounded-full bg-sunken ring-1 ring-inset ring-line ${size === 'sm' ? 'h-1.5' : 'h-2'}`}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <div className={`bar-fill h-full w-full rounded-full ${tone}`} style={{ transform: `scaleX(${Math.max(percent, 0) / 100})` }} />
      </div>
    </div>
  );
}

/* ── Status badges: always icon + text, so colour is never the only signal ── */
const STATUS = {
  acknowledged: { text: 'Acknowledged', icon: CheckCircle2, cls: 'bg-ok-soft text-ok' },
  submitted: { text: 'Submitted', icon: Clock3, cls: 'bg-warn-soft text-warn' },
  not_submitted: { text: 'Not submitted', icon: Circle, cls: 'bg-sunken text-ink-2 ring-1 ring-inset ring-line' },
  overdue: { text: 'Overdue', icon: AlertCircle, cls: 'bg-bad-soft text-bad' },
  late: { text: 'Late', icon: AlertCircle, cls: 'bg-bad-soft text-bad' },
};

function Badge({ icon: Icon, cls, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>
      <Icon size={14} strokeWidth={2.2} aria-hidden />
      {children}
    </span>
  );
}

// Re-keyed on status, so the badge pops whenever the status changes.
export function StatusBadge({ status, late = false, dueDate }) {
  const key = status === 'not_submitted' && dueDate && new Date(dueDate) < new Date() ? 'overdue' : status;
  const s = STATUS[key];
  return (
    <span key={key} className="pop-in inline-flex flex-wrap gap-1.5">
      <Badge icon={s.icon} cls={s.cls}>{s.text}</Badge>
      {late && <Badge icon={STATUS.late.icon} cls={STATUS.late.cls}>Late</Badge>}
    </span>
  );
}

export function TypeBadge({ type }) {
  return type === 'group' ? (
    <Badge icon={Users} cls="bg-accent-soft text-accent">Group</Badge>
  ) : (
    <Badge icon={UserRound} cls="bg-accent-soft text-accent">Individual</Badge>
  );
}

/* ── A check that draws itself when it appears ── */
export function AnimatedCheck({ size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden className="text-ok">
      <circle className="check-disc" cx="12" cy="12" r="11" fill="currentColor" />
      <path className="check-tick" d="M7 12.5l3.4 3.4L17 9" stroke="var(--surface)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
    </svg>
  );
}

/* ── Submission breakdown: one bar split by status, with the counts written out ── */
export function StatusBreakdown({ acknowledged, submitted, notSubmitted }) {
  const total = acknowledged + submitted + notSubmitted;
  const parts = [
    { label: 'Acknowledged', n: acknowledged, cls: 'bg-ok' },
    { label: 'Submitted', n: submitted, cls: 'bg-warn' },
    { label: 'Not submitted', n: notSubmitted, cls: 'bg-line-strong' },
  ];
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={parts.map((p) => `${p.label}: ${p.n}`).join(', ')}>
        {total > 0 && parts.filter((p) => p.n > 0).map((p) => <span key={p.label} className={`bar-fill h-full ${p.cls}`} style={{ flexGrow: p.n }} />)}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
        {parts.map((p) => (
          <li key={p.label} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${p.cls}`} aria-hidden />
            {p.label} <span className="font-medium text-ink">{p.n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Forms: label, control, hint and inline error wired together for screen readers ── */
export function Field({ form, name, id = name, label, hint, optional, as: Control = 'input', action, children, ...props }) {
  const error = form.errors[name];
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label} {optional && <span className="font-normal text-ink-3">(optional)</span>}
      </label>
      <div className="relative">
        <Control
          id={id}
          name={name}
          className={`input ${error ? 'input-bad' : ''} ${action ? '!pr-10' : ''}`}
          value={form.values[name]}
          onChange={(e) => form.set(name, e.target.value)}
          onBlur={() => form.blur(name)}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-help` : undefined}
          {...props}
        >
          {children}
        </Control>
        {action}
      </div>
      {(error || hint) && (
        <p id={`${id}-help`} key={error} className={`fade-in mt-1.5 text-xs ${error ? 'font-medium text-bad' : 'text-ink-3'}`}>{error || hint}</p>
      )}
    </div>
  );
}

export function Spinner({ size = 16 }) {
  return <LoaderCircle size={size} className="spin" aria-hidden />;
}

export function BusyButton({ busy, busyLabel, className = 'btn-primary', disabled, children, ...props }) {
  return (
    <button className={className} disabled={busy || disabled} aria-busy={busy} {...props}>
      {busy ? <><Spinner /> {busyLabel}</> : children}
    </button>
  );
}

/* ── Loading: skeletons that mirror the layout they stand in for ── */
export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function PageSkeleton({ rows = 3 }) {
  return (
    <div role="status" aria-label="Loading" className="fade-in">
      <Skeleton className="mb-2 h-8 w-56" />
      <Skeleton className="mb-8 h-4 w-80 max-w-full" />
      <div className="panel divide-y divide-line">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-5 p-5">
            <Skeleton className="h-14 w-14 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-4 w-3/5" />
            </div>
            <Skeleton className="hidden h-9 w-32 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Mirrors the course card grid.
export function CardGridSkeleton({ cards = 3 }) {
  return (
    <div role="status" aria-label="Loading" className="fade-in">
      <Skeleton className="mb-2 h-8 w-56" />
      <Skeleton className="mb-8 h-4 w-80 max-w-full" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="panel space-y-3 p-5">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="!mt-8 h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

// With `onRetry` it stands in for content that failed to load.
export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" key={error.message} className="shake flex items-start gap-2.5 rounded-md border border-bad/30 bg-bad-soft px-3.5 py-2.5 text-sm text-bad">
      <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden />
      <span className="flex-1">{error.message || String(error)}</span>
      {onRetry && <button type="button" className="shrink-0 font-medium underline underline-offset-2" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon: Icon = FileQuestion, title, children, action }) {
  return (
    <div className="panel enter flex flex-col items-center px-6 py-14 text-center">
      <Icon size={30} strokeWidth={1.5} className="mb-3 text-ink-3" aria-hidden />
      <p className="font-serif text-lg font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// `crumbs` is the trail above the title: [{ to, label }].
export function PageHeader({ title, subtitle, crumbs, children }) {
  return (
    <div className="enter mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-sm text-ink-3">
            {crumbs.map((c) => (
              <span key={c.to} className="inline-flex items-center gap-1">
                <Link to={c.to} className="link">{c.label}</Link>
                <ChevronRight size={14} aria-hidden />
              </span>
            ))}
          </nav>
        )}
        <h1 className="font-serif text-[1.85rem] font-semibold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-ink-2">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/* ── Ruled summary band: figures count up, separated by hairlines ── */
export function FigureBand({ figures }) {
  return (
    <dl className="panel enter mb-6 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x [&>div:nth-child(n+3)]:border-t [&>div:nth-child(n+3)]:border-line sm:[&>div:nth-child(n+3)]:border-t-0 [&>div:nth-child(even)]:border-l [&>div:nth-child(even)]:border-line sm:[&>div:nth-child(even)]:border-l-0" style={{ '--i': 1 }}>
      {figures.map((f) => (
        <Figure key={f.label} {...f} />
      ))}
    </dl>
  );
}

function Figure({ label, value, suffix = '', hint }) {
  const n = useCountUp(value);
  return (
    <div className="px-5 py-4">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-0.5 font-serif text-[2rem] font-semibold leading-tight text-ink">
        {n}
        <span className="text-xl text-ink-3">{suffix}</span>
      </dd>
      {hint && <p className="text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/* ── Segmented control with a sliding indicator (transform only) ── */
export function Segmented({ options, value, onChange, label }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div
      role="tablist"
      aria-label={label}
      className="relative inline-grid rounded-md border border-line bg-sunken p-0.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0.5 left-0.5 rounded bg-surface shadow-[var(--shadow-soft)] ring-1 ring-line transition-transform duration-200"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)`, transitionTimingFunction: 'var(--ease-out)' }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative z-10 whitespace-nowrap px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${o.value === value ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-ink-3">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, size = 32 }) {
  const initials = name.replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-medium text-accent"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/* ── Table frame: L1 panel with hairline dividers; rows enter in sequence ── */
export function DataTable({ head, children }) {
  return (
    <div className="panel enter overflow-x-auto" style={{ '--i': 1 }}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-sunken text-ink-2">
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&>tr]:transition-colors [&>tr]:duration-150 [&>tr:hover]:bg-sunken">{children}</tbody>
      </table>
    </div>
  );
}

/* ── Modal with enter + exit animation (opacity/transform), focus trap-lite, Esc to close ── */
export function Modal({ open, onClose, title, children, wide = false }) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (open) { setMounted(true); setClosing(false); }
    else if (mounted) {
      setClosing(true);
      const t = setTimeout(() => { setMounted(false); setClosing(false); }, 150);
      return () => clearTimeout(t);
    }
  }, [open, mounted]);

  const close = useCallback(() => onClose?.(), [onClose]);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.activeElement;
    ref.current?.querySelector('input, textarea, button, [href]')?.focus();
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [mounted, close]);

  if (!mounted) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      style={{ background: 'var(--scrim)', opacity: closing ? 0 : 1, transition: 'opacity 150ms var(--ease-in)', animation: 'fade 200ms var(--ease-out)' }}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`pop-in w-full ${wide ? 'max-w-lg' : 'max-w-md'} rounded-xl border border-line bg-surface p-6`}
        style={{ boxShadow: 'var(--shadow-pop)', transform: closing ? 'translateY(6px) scale(0.98)' : undefined, transition: 'transform 150ms var(--ease-in)' }}
      >
        {title && <h2 className="mb-4 font-serif text-xl font-semibold text-ink">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, body, confirmLabel, danger, busy, onConfirm, onCancel }) {
  return (
    <Modal open={open} onClose={busy ? undefined : onCancel} title={title}>
      <p className="text-ink-2">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
          {busy ? <><Spinner /> Working…</> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

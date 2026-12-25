import { useId } from 'react';

/**
 * A registrar's "Received" seal. On mount it stamps down (scale/rotate), the ring draws,
 * the check draws, and a faint ripple expands - all transform/opacity/stroke only.
 * `animate={false}` renders the static mark (used in lists).
 */
export default function Seal({ date, size = 132, animate = true }) {
  const id = useId();
  const text = `RECEIVED · ${date} · RECEIVED · ${date} · `.toUpperCase();
  return (
    <span className={`relative inline-block text-ok ${animate ? 'seal-stamp' : ''}`} style={{ width: size, height: size }} role="img" aria-label={`Submission received ${date}`}>
      {animate && <span className="seal-ripple absolute inset-0 rounded-full border-2 border-current" aria-hidden />}
      <svg viewBox="0 0 120 120" width={size} height={size} fill="none" aria-hidden>
        <circle className={animate ? 'seal-ring' : ''} cx="60" cy="60" r="55" stroke="currentColor" strokeWidth="2.5" pathLength="1" />
        <circle cx="60" cy="60" r="47" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
        <circle cx="60" cy="60" r="26" stroke="currentColor" strokeWidth="1" opacity="0.4" />
        <defs>
          <path id={id} d="M60 60 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" />
        </defs>
        <text fontSize="7.4" fontWeight="700" fill="currentColor" fontFamily="var(--font-sans)">
          {/* textLength spreads any date format evenly around the ring (2π × 38) */}
          <textPath href={`#${id}`} textLength="237" lengthAdjust="spacing">{text}</textPath>
        </text>
        <path className={animate ? 'seal-check' : ''} d="M48 61.5l8.5 8.5L73 52" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
      </svg>
    </span>
  );
}

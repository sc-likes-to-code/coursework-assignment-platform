/**
 * Coursework mark: a "C" that holds a check. Colours follow the theme by default
 * (accent tile, canvas-coloured glyph); pass `bg` / `fg` to pin them, e.g. on the navy brand panel.
 */
export function LogoMark({ size = 28, bg = 'var(--accent)', fg = 'var(--canvas)', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill={bg} />
      <path d="M43.6 20.4A16.5 16.5 0 1 0 43.6 43.6" fill="none" stroke={fg} strokeWidth="6.2" strokeLinecap="round" />
      <path d="M25.5 32.5l4.8 4.8 9.2-10.2" fill="none" stroke={fg} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 28, textClass = 'text-xl text-ink', ...mark }) {
  return (
    <span className="group inline-flex items-center gap-2.5">
      <LogoMark size={size} className="transition-transform duration-200 ease-out group-hover:-rotate-6" {...mark} />
      <span className={`font-serif font-semibold tracking-tight ${textClass}`}>Coursework</span>
    </span>
  );
}

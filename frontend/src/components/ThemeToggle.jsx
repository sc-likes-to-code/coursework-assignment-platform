import { useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme();
  const ref = useRef(null);
  const dark = theme === 'dark';

  const onClick = () => {
    const r = ref.current.getBoundingClientRect();
    toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  const icon = (on) => ({
    transition: 'transform 300ms var(--ease-out), opacity 200ms var(--ease-out)',
    transform: on ? 'rotate(0deg) scale(1)' : 'rotate(-80deg) scale(0.5)',
    opacity: on ? 1 : 0,
  });

  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`btn-quiet relative !h-9 !w-9 !p-0 ${className}`}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      <Sun size={18} className="absolute" style={icon(dark)} />
      <Moon size={18} className="absolute" style={icon(!dark)} />
    </button>
  );
}

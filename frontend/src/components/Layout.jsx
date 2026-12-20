import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BookOpenCheck, GraduationCap, LayoutDashboard, LogOut, Menu, UserRound, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';
import ThemeToggle from './ThemeToggle';

const NAV = {
  student: [
    { to: '/assignments', label: 'Assignments', icon: BookOpenCheck },
    { to: '/groups', label: 'My groups', icon: Users },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/assignments', label: 'Assignments', icon: BookOpenCheck },
    { to: '/admin/groups', label: 'Groups', icon: Users },
    { to: '/admin/students', label: 'Students', icon: UserRound },
  ],
};

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <GraduationCap size={26} strokeWidth={1.8} className="text-accent" aria-hidden />
      <span className="font-serif text-xl font-semibold tracking-tight text-ink">Coursework</span>
    </div>
  );
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-5 pt-6"><Wordmark /></div>

      <nav className="flex-1 space-y-0.5 px-3" aria-label="Main">
        {NAV[user.role].map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                isActive ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-sunken hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden
                  className="absolute inset-y-1.5 left-0 w-[3px] origin-center rounded-r bg-accent transition-transform duration-200"
                  style={{ transform: `scaleY(${isActive ? 1 : 0})`, transitionTimingFunction: 'var(--ease-out)' }}
                />
                <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} className="transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="mb-2 flex items-center gap-3 px-2 py-1.5">
          <Avatar name={user.name} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="text-xs text-ink-3">{user.role === 'admin' ? 'Professor' : 'Student'}</p>
          </div>
          <ThemeToggle />
        </div>
        <button
          className="btn-quiet w-full !justify-start"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut size={17} aria-hidden /> Log out
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const location = useLocation();

  const closeDrawer = () => {
    setLeaving(true);
    setTimeout(() => { setOpen(false); setLeaving(false); }, 150);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-sidebar px-4 py-2.5 lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button className="btn-quiet !h-9 !w-9 !p-0" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0"
            style={{ background: 'var(--scrim)', opacity: leaving ? 0 : 1, transition: 'opacity 150ms var(--ease-in)', animation: 'fade 200ms var(--ease-out)' }}
            onClick={closeDrawer}
          />
          <aside
            className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-line bg-sidebar"
            style={{
              boxShadow: 'var(--shadow-pop)',
              animation: 'slide-in-left 200ms var(--ease-out)',
              transform: leaving ? 'translateX(-100%)' : undefined,
              transition: 'transform 150ms var(--ease-in)',
            }}
            role="dialog"
            aria-label="Menu"
          >
            <button className="btn-quiet absolute right-3 top-4 !h-8 !w-8 !p-0" onClick={closeDrawer} aria-label="Close menu"><X size={18} /></button>
            <SidebarContent onNavigate={closeDrawer} />
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

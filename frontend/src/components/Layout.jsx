import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = {
  student: [
    ['/assignments', 'Assignments'],
    ['/groups', 'My Groups'],
  ],
  admin: [
    ['/admin', 'Dashboard'],
    ['/admin/assignments', 'Assignments'],
    ['/admin/groups', 'Groups'],
    ['/admin/students', 'Students'],
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const link = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">A</span>
            <span className="hidden sm:inline">Assignment Hub</span>
          </div>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/admin'} className={link}>
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-medium text-slate-800">{user.name}</p>
              <p className="text-xs capitalize text-slate-500">{user.role === 'admin' ? 'Professor' : 'Student'}</p>
            </div>
            <button
              className="btn-secondary"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              Log out
            </button>
            <button className="btn-secondary md:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              ☰
            </button>
          </div>
        </div>
        {open && (
          <nav className="flex flex-col gap-1 border-t border-slate-200 px-4 py-2 md:hidden" aria-label="Mobile">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/admin'} className={link} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

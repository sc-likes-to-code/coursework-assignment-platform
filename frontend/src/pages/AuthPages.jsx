import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Clock3, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage } from '../components/ui';
import { homeFor } from '../components/RouteGuards';
import ThemeToggle from '../components/ThemeToggle';

// Illustrative ledger shown beside the form; rows resolve in sequence.
const SAMPLE = [
  { title: 'Database Design Report', note: 'Team Phoenix', icon: CheckCircle2, text: 'Submitted', cls: 'text-emerald-300' },
  { title: 'Operating Systems Lab 3', note: 'Team Phoenix', icon: Clock3, text: 'Awaiting confirmation', cls: 'text-amber-300' },
  { title: 'Web App Prototype', note: 'Team Phoenix', icon: Circle, text: 'Due in 6 days', cls: 'text-blue-200/70' },
];

function BrandPanel() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#14264b] p-12 text-white lg:flex">
      <div className="flex items-center gap-2.5">
        <GraduationCap size={28} strokeWidth={1.7} className="text-blue-200" aria-hidden />
        <span className="font-serif text-2xl font-semibold">Coursework</span>
      </div>

      <div className="max-w-md">
        <h2 className="enter font-serif text-[2.6rem] font-semibold leading-[1.12] text-white" style={{ '--i': 1 }}>
          Group work, kept on the record.
        </h2>
        <p className="enter mt-4 text-[1.05rem] text-blue-100/75" style={{ '--i': 2 }}>
          Form your group, find each OneDrive submission link, and confirm once your work is in. Your professor sees the same record.
        </p>

        <ul className="mt-10 divide-y divide-white/10 rounded-lg border border-white/12 bg-white/[0.04]">
          {SAMPLE.map(({ title, note, icon: Icon, text, cls }, i) => (
            <li key={title} className="enter flex items-center justify-between gap-4 px-4 py-3.5" style={{ '--i': 4 + i * 2 }}>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{title}</p>
                <p className="text-xs text-blue-100/60">{note}</p>
              </div>
              <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-medium ${cls}`}>
                <Icon size={16} aria-hidden /> {text}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-blue-100/50">For students and professors.</p>
    </aside>
  );
}

function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <BrandPanel />
      <main className="relative flex items-center justify-center px-5 py-12">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <div className="w-full max-w-sm">
          <div className="enter mb-8 flex items-center gap-2.5 lg:hidden">
            <GraduationCap size={28} strokeWidth={1.7} className="text-accent" aria-hidden />
            <span className="font-serif text-2xl font-semibold">Coursework</span>
          </div>
          <h1 className="enter font-serif text-[2rem] font-semibold" style={{ '--i': 1 }}>{title}</h1>
          <p className="enter mt-1.5 text-ink-2" style={{ '--i': 2 }}>{subtitle}</p>
          <div className="enter mt-8" style={{ '--i': 3 }}>{children}</div>
          <p className="enter mt-6 text-sm text-ink-2" style={{ '--i': 4 }}>{footer}</p>
        </div>
      </main>
    </div>
  );
}

function PasswordField({ id, autoComplete, minLength, hint }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>Password</label>
      <div className="relative">
        <input id={id} name="password" type={show ? 'text' : 'password'} required minLength={minLength} maxLength={72} autoComplete={autoComplete} className="input !pr-10" />
        <button type="button" className="btn-quiet absolute right-1 top-1/2 !h-8 !w-8 -translate-y-1/2 !p-0" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

function useSubmit(action) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await action(new FormData(e.currentTarget));
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function LoginPage() {
  const { login } = useAuth();
  const { error, busy, submit } = useSubmit((f) => login(f.get('email'), f.get('password')));
  return (
    <AuthShell
      title="Log in"
      subtitle="Use the email you registered with."
      footer={<>New student? <Link className="link" to="/register">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <ErrorMessage error={error} />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="name@college.edu" />
        </div>
        <PasswordField id="password" autoComplete="current-password" />
        <button className="btn-primary w-full !py-2.5" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { error, busy, submit } = useSubmit((f) => register(f.get('name'), f.get('email'), f.get('password')));
  return (
    <AuthShell
      title="Create your account"
      subtitle="Student accounts only. Professor accounts are set up by an administrator."
      footer={<>Already registered? <Link className="link" to="/login">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <ErrorMessage error={error} />
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="name@college.edu" />
        </div>
        <PasswordField id="password" autoComplete="new-password" minLength={8} hint="At least 8 characters." />
        <button className="btn-primary w-full !py-2.5" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AuthShell>
  );
}

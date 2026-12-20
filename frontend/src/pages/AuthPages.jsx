import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage } from '../components/ui';
import { homeFor } from '../components/RouteGuards';

function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold text-white">A</span>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="card">{children}</div>
        <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
      </div>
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
      title="Welcome back"
      subtitle="Log in to manage groups and assignments"
      footer={<>New student? <Link className="font-medium text-indigo-600 hover:underline" to="/register">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <ErrorMessage error={error} />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@college.edu" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
        </div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { error, busy, submit } = useSubmit((f) => register(f.get('name'), f.get('email'), f.get('password')));
  return (
    <AuthShell
      title="Create your student account"
      subtitle="Form groups and confirm your submissions"
      footer={<>Already registered? <Link className="font-medium text-indigo-600 hover:underline" to="/login">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <ErrorMessage error={error} />
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@college.edu" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="input" />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
        </div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-4 text-xs text-slate-400">Professor accounts are provisioned by the administrator.</p>
    </AuthShell>
  );
}

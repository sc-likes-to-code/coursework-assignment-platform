import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Clock3, Eye, EyeOff, GraduationCap, Presentation } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { BusyButton, ErrorMessage, Field } from '../components/ui';
import { isEmail, useForm } from '../lib/useForm';
import ThemeToggle from '../components/ThemeToggle';

// Illustrative ledger shown beside the form; rows resolve in sequence.
const SAMPLE = [
  { title: 'Database Design Report', note: 'CS301 · Team Phoenix', icon: CheckCircle2, text: 'Acknowledged', cls: 'text-emerald-300' },
  { title: 'Full-Stack Prototype', note: 'CS340 · Merge Conflicts', icon: Clock3, text: 'Waiting for the leader', cls: 'text-amber-300' },
  { title: 'Usability Test Plan', note: 'DS210 · Individual', icon: Circle, text: 'Due in 6 days', cls: 'text-blue-200/70' },
];

function BrandPanel() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#14264b] p-12 text-white lg:flex">
      <Logo size={34} bg="#dbe6fb" fg="#14264b" textClass="text-2xl text-white" />

      <div className="max-w-md">
        <h2 className="enter font-serif text-[2.6rem] font-semibold leading-[1.12] text-white" style={{ '--i': 1 }}>
          Every course, every deadline, on the record.
        </h2>
        <p className="enter mt-4 text-[1.05rem] text-blue-100/75" style={{ '--i': 2 }}>
          Open a course, hand in your work, and acknowledge it when it&apos;s final. For group work, the leader signs off for everyone.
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
          <div className="enter mb-8 lg:hidden">
            <Logo size={34} textClass="text-2xl text-ink" />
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

function PasswordField({ form, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      form={form}
      name="password"
      label="Password"
      type={show ? 'text' : 'password'}
      action={
        <button type="button" className="btn-quiet absolute right-1 top-1/2 !h-8 !w-8 -translate-y-1/2 !p-0" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      }
      {...props}
    />
  );
}

const emailRule = (v) => (!v.trim() ? 'Enter your email address' : !isEmail(v) && 'Enter a valid email, like name@college.edu');

// Public demo accounts created by the seed script.
const DEMO = [
  { label: 'Student demo', icon: GraduationCap, email: 'student@demo.edu' },
  { label: 'Professor demo', icon: Presentation, email: 'professor@demo.edu' },
];

export function LoginPage() {
  const { login } = useAuth();
  const form = useForm({ email: '', password: '' }, { email: emailRule, password: (v) => !v && 'Enter your password' });

  return (
    <AuthShell
      title="Log in"
      subtitle="We'll take you to your student or professor dashboard."
      footer={<>New here? <Link className="link" to="/register">Create an account</Link></>}
    >
      <form onSubmit={form.submit(login)} className="space-y-4" noValidate>
        <ErrorMessage error={form.formError} />
        <Field form={form} name="email" label="Email" type="email" autoComplete="email" placeholder="name@college.edu" />
        <PasswordField form={form} autoComplete="current-password" />
        <BusyButton busy={form.busy} busyLabel="Logging in…" className="btn-primary w-full !py-2.5">Log in</BusyButton>
      </form>

      <div className="mt-6 border-t border-line pt-5">
        <p className="mb-2.5 text-sm text-ink-2">Just looking? Fill in a demo account:</p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO.map(({ label, icon: Icon, email }) => (
            <button key={email} type="button" className="btn-secondary !px-2" onClick={() => form.fill({ email, password: 'Demo@1234' })}>
              <Icon size={16} aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}

const ROLES = [
  { value: 'student', label: 'Student', hint: 'Join courses and submit work', icon: GraduationCap },
  { value: 'professor', label: 'Professor', hint: 'Run courses and assignments', icon: Presentation },
];

function RolePicker({ value, onChange }) {
  return (
    <fieldset>
      <legend className="label">I am a</legend>
      <div className="grid grid-cols-2 gap-2">
        {ROLES.map(({ value: role, label, hint, icon: Icon }) => (
          <label
            key={role}
            className="cursor-pointer rounded-md border border-line-strong bg-surface p-3 transition-colors duration-150 hover:border-ink-3 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input type="radio" name="role" value={role} checked={value === role} onChange={() => onChange(role)} className="sr-only" />
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Icon size={17} className="text-accent" aria-hidden /> {label}</span>
            <span className="mt-0.5 block text-xs text-ink-2">{hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const form = useForm(
    { role: 'student', name: '', email: '', password: '', rollNumber: '', department: '' },
    {
      name: (v) => v.trim().length < 2 && 'Enter your full name',
      email: emailRule,
      password: (v) => (v.length < 8 ? 'Use at least 8 characters' : new TextEncoder().encode(v).length > 72 && 'Use a shorter password'),
    },
  );
  const student = form.values.role === 'student';

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute." footer={<>Already registered? <Link className="link" to="/login">Log in</Link></>}>
      <form onSubmit={form.submit(register)} className="space-y-4" noValidate>
        <ErrorMessage error={form.formError} />
        <RolePicker value={form.values.role} onChange={(role) => form.set('role', role)} />
        <Field form={form} name="name" label="Full name" autoComplete="name" maxLength={100} />
        <Field form={form} name="email" label="Email" type="email" autoComplete="email" placeholder="name@college.edu" />
        <PasswordField form={form} autoComplete="new-password" hint="At least 8 characters." />
        {student ? (
          <Field key="roll" form={form} name="rollNumber" label="Roll number" optional maxLength={40} />
        ) : (
          <Field key="dept" form={form} name="department" label="Department" optional maxLength={100} />
        )}
        <BusyButton busy={form.busy} busyLabel="Creating account…" className="btn-primary w-full !py-2.5">Create account</BusyButton>
      </form>
    </AuthShell>
  );
}

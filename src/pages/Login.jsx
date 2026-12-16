import { useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, ArrowRight, Clock, Eye, EyeOff, Info, Lock, Mail, Users } from 'lucide-react';
import Button from '../components/common/Button';
import Logo from '../components/common/Logo';
import { postLoginPath } from '../utils/routes';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../utils/cn';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address, e.g. name@company.com.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

function describeLoginError(err) {
  if (err?.status === 401) return 'Incorrect email or password. Please check your details and try again.';
  if (err?.isNetworkError) return err.message;
  if (err?.status >= 500) return 'The sign-in service is unavailable right now. Please try again shortly.';
  return err?.message || 'Sign-in failed. Please try again.';
}

const HIGHLIGHTS = [
  { icon: Activity, title: 'Live occupancy', text: 'Headcounts stream in the moment someone enters or leaves.' },
  { icon: Users, title: 'Visitor insight', text: 'Footfall, dwell time and demographics for every site.' },
  { icon: Clock, title: 'Full audit trail', text: 'Every entry and exit, searchable by time and zone.' },
];

export default function Login() {
  const { login, notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const id = useId();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const [values, setValues] = useState({ email: '', password: '', remember: false });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const update = (field) => (e) => {
    const value = field === 'remember' ? e.target.checked : e.target.value;
    const next = { ...values, [field]: value };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validate(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setSubmitted(true);
    const found = validate(values);
    setErrors(found);
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    setLoading(true);
    setFormError(null);
    try {
      await login(values);
      navigate(postLoginPath(location.state), { replace: true });
    } catch (err) {
      setFormError(describeLoginError(err));
      setValues((v) => ({ ...v, password: '' }));
      passwordRef.current?.focus();
      setLoading(false);
    }
  };

  const fieldIds = { email: `${id}-email`, password: `${id}-password` };

  return (
    <div className="flex min-h-dvh bg-surface">
      {/* Form column */}
      <main className="relative flex flex-1 flex-col px-5 py-8 sm:px-10 lg:px-16">
        <Logo className="enter" />

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="enter w-full max-w-[380px]">
            <span className="eyebrow inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-2.5 py-1 normal-case tracking-normal">
              <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
              Crowd Management System
            </span>
            <h1 className="mt-5 text-[30px] leading-tight font-semibold tracking-[-0.03em] text-ink">Welcome back</h1>
            <p className="mt-2 text-[15px] text-ink-2">Sign in to monitor your sites in real time.</p>

            {notice && !formError && (
              <div role="status" className="mt-6 flex gap-2.5 rounded-xl border border-info/15 bg-info-soft px-3.5 py-3 text-[13px] text-info">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {formError && (
              <div role="alert" className="mt-6 flex gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
              <div>
                <label htmlFor={fieldIds.email} className="mb-1.5 block text-[13px] font-medium text-ink">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                  <input
                    ref={emailRef}
                    id={fieldIds.email}
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoFocus
                    placeholder="name@company.com"
                    value={values.email}
                    onChange={update('email')}
                    disabled={loading}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? `${fieldIds.email}-error` : undefined}
                    className="field-input pl-10"
                  />
                </div>
                {errors.email && (
                  <p id={`${fieldIds.email}-error`} className="mt-1.5 text-xs text-danger">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor={fieldIds.password} className="mb-1.5 block text-[13px] font-medium text-ink">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                  <input
                    ref={passwordRef}
                    id={fieldIds.password}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={values.password}
                    onChange={update('password')}
                    disabled={loading}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? `${fieldIds.password}-error` : undefined}
                    className="field-input pr-11 pl-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    aria-controls={fieldIds.password}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-ink-3 transition-colors hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                  </button>
                </div>
                {errors.password && (
                  <p id={`${fieldIds.password}-error`} className="mt-1.5 text-xs text-danger">
                    {errors.password}
                  </p>
                )}
              </div>
              <Button type="submit" size="lg" loading={loading} className={cn('group w-full', loading && 'opacity-90')}>
                {loading ? 'Signing in…' : 'Sign in'}
                {!loading && <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
              </Button>
            </form>
          </div>
        </div>

        <p className="text-xs text-ink-3">© {new Date().getFullYear()} CrowdWatch</p>
      </main>

    
      <aside className="relative hidden w-[46%] max-w-[680px] overflow-hidden bg-night lg:block">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_30%,rgb(85_72_224/0.45),transparent_70%)]" />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_60%_at_60%_40%,black,transparent)]"
        />
        <svg aria-hidden="true" viewBox="0 0 400 400" className="absolute top-[8%] right-[-12%] w-[78%] opacity-90">
          <defs>
            <linearGradient id="login-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#aaa3fb" />
              <stop offset="1" stopColor="#5548e0" />
            </linearGradient>
          </defs>
          {[150, 115, 80].map((r, i) => (
            <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="url(#login-ring)" strokeOpacity={0.25 + i * 0.25} strokeWidth={1.5 + i} strokeDasharray={i === 2 ? '330 170' : undefined} />
          ))}
          <circle cx="200" cy="200" r="22" fill="#ffffff" fillOpacity="0.95" />
          <circle cx="292" cy="112" r="7" fill="#4ade80" />
        </svg>

        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="max-w-md text-[34px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance">
            Know how busy every space is — right now.
          </p>
          <ul className="mt-10 grid max-w-md gap-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-brand-300 ring-1 ring-white/10">
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[14px] font-medium">{title}</p>
                  <p className="mt-0.5 text-[13px] text-night-text">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

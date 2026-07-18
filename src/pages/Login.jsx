import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Toast from '../components/ui/Toast';
import { FilledIcon } from '../components/ui/FilledIcon';
import PasswordInput from '../components/ui/PasswordInput';
import AuthBrandPanel from '../components/ui/AuthBrandPanel';
import { fadeUp, staggerUp, spring } from '../utils/motionTokens';

// V2-15 single-domain portal split. Each portal is a dedicated, UNLINKED route
// (1mg pattern): the consumer site links only /login; providers, corporates and
// admins reach their sign-in by direct URL shared during onboarding.
//   /login            → consumer (patient) only — provider/admin logins are rejected here
//   /provider-login   → provider NEW REGISTRATION only (no login — existing providers use /providerlogin)
//   /providerlogin    → dedicated provider/doctor login (see ProviderLogin.jsx)
//   /corporate-login  → corporate (HR; accounts created by the Super Admin)
//   /admin/login      → admin (separate AdminLogin component)
const PORTALS = {
  consumer:  { role: 'patient',   modes: ['otp', 'password', 'register'], eyebrow: null,               heading: 'Sign in to Hospitra',          sub: 'Book doctors, diagnostics, hospitals and ambulances — all in one place.' },
  provider:  { role: 'provider',  modes: ['register'],                    eyebrow: 'Provider portal',  heading: 'Register your storefront',     sub: 'Already have an account? Sign in at /providerlogin. New here? Create your storefront — it goes live after KYC verification.' },
  corporate: { role: 'corporate', modes: ['password'],                    eyebrow: 'Corporate portal', heading: 'Corporate HR sign-in',         sub: 'Your account is created by Hospitra. Sign in with the credentials shared with your HR team.' },
};
const MODES = [
  { id: 'otp',      label: 'OTP login' },
  { id: 'password', label: 'Email + password' },
  { id: 'register', label: 'Create account' },
];

export default function Login({ portal = 'consumer' }) {
  const navigate = useNavigate();
  const { hydrate, login, register, logout } = useAuth();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') || '';

  const cfg = PORTALS[portal] || PORTALS.consumer;
  const [role] = useState(cfg.role);     // fixed per portal — no role switcher
  const [mode, setMode] = useState(cfg.modes[0]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // OTP state
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('phone');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [seconds, setSeconds] = useState(30);

  // Password / Register state
  const [creds, setCreds] = useState({ name: '', email: '', phone: '', password: '', companyName: '', providerName: '' });

  const phoneValid = /^\d[\d\s]{9,}$/.test(phone.trim());
  const emailValid = /\S+@\S+\.\S+/.test(creds.email);

  const showToast = (msg, kind = 'info') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2800);
  };

  const goAfterAuth = async (data) => {
    const userRole = data?.user?.role;

    // Consumer portal (/login) is patients only — reject provider/doctor/admin/corporate accounts.
    // They must use their dedicated portals to prevent credential stuffing across roles.
    if (portal === 'consumer' && userRole && userRole !== 'patient') {
      await logout?.();
      const hint = userRole === 'admin'
        ? 'Admin accounts must sign in at /admin/login.'
        : userRole === 'corporate'
          ? 'Corporate accounts must sign in at /corporate-login.'
          : 'Provider accounts must sign in at /providerlogin.';
      showToast(hint, 'error');
      return;
    }

    // Dedicated portals (provider, corporate): reject accounts whose role doesn't match.
    if (portal !== 'consumer' && userRole && userRole !== cfg.role) {
      await logout?.();
      showToast(`That isn't a ${cfg.role} account — use the right portal to sign in.`, 'error');
      return;
    }

    const dest = redirect || data?.dashboardPath
      || (cfg.role === 'provider' ? '/provider-dashboard'
        : cfg.role === 'corporate' ? '/corporate-dashboard'
        : '/user-dashboard');
    setTimeout(() => navigate(dest), 400);
  };

  // ───── OTP flow ─────
  const sendOtp = async (e) => {
    e?.preventDefault();
    if (!phoneValid) return showToast('Enter a valid 10-digit number', 'error');
    setBusy(true);
    try {
      await api.sendOtp({ phone: phone.replace(/\s/g, ''), role });
      setStep('otp');
      setSeconds(30);
      setOtp(['', '', '', '', '', '']);
      showToast(`OTP sent to +91 ${phone}`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not send OTP', 'error');
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (step !== 'otp' || seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, seconds]);

  const handleOtpChange = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[i] = val;
    setOtp(next);
    if (val && i < otp.length - 1) document.getElementById(`otp-${i + 1}`)?.focus();
    if (next.every((d) => d) && next.join('').length === otp.length) verifyOtp(next.join(''));
  };

  const verifyOtp = async (code) => {
    if (code.length !== 6) return;
    setBusy(true);
    try {
      const res = await api.verifyOtp({ phone: phone.replace(/\s/g, ''), otp: code, role });
      hydrate(res);
      showToast('Verified — signing you in', 'success');
      goAfterAuth(res);
    } catch (err) {
      showToast(err.message || 'Invalid OTP', 'error');
      setOtp(['', '', '', '', '', '']);
      document.getElementById('otp-0')?.focus();
    } finally { setBusy(false); }
  };

  // ───── Password login ─────
  // We deliberately omit `role` here: the email + password pair uniquely
  // identifies the account, so the server should use the role stored on the
  // user record, even though the public login page only surfaces Patient /
  // Provider / Corporate.
  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (!emailValid || !creds.password) return showToast('Email and password required', 'error');
    setBusy(true);
    try {
      const res = await login({ email: creds.email, password: creds.password });
      showToast('Welcome back!', 'success');
      goAfterAuth(res);
    } catch (err) {
      showToast(err.message || 'Sign-in failed. Please check your details and try again.', 'error');
    } finally { setBusy(false); }
  };

  // ───── Register ─────
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!creds.name || !emailValid || !creds.password) return showToast('Name, email & password required', 'error');
    if (creds.password.length < 8) return showToast('Password must be at least 8 characters', 'error');
    setBusy(true);
    try {
      const payload = {
        name: role === 'provider' ? (creds.providerName || creds.name) : role === 'corporate' ? (creds.companyName || creds.name) : creds.name,
        email: creds.email.toLowerCase(),
        phone: creds.phone,
        password: creds.password,
        role,
      };
      const res = await register(payload);
      showToast('Account created. Welcome to Hospitra!', 'success');
      goAfterAuth(res);
    } catch (err) {
      showToast(err.message || 'Could not create account', 'error');
    } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-primary-50/60">
      <Toast toast={toast} />

      {/* ────────── Left: Brand panel ────────── */}
      <AuthBrandPanel />

      {/* ────────── Right: Auth forms ────────── */}
      <section className="flex-1 flex flex-col justify-center items-center p-6 lg:p-10 pt-24 lg:pt-10">
        <motion.div
          variants={staggerUp(0.07)}
          initial="hidden"
          animate="visible"
          className="w-full max-w-md rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg p-6 sm:p-8"
        >
          {/* Mobile header */}
          <div className="lg:hidden mb-8 flex items-center gap-3">
            <img src="/logo.jpeg" alt="Hospitra" className="h-12 w-12 rounded-xl object-cover" />
            <span className="font-serif text-2xl font-bold text-slate-900">Hospitra</span>
          </div>

          {/* Portal eyebrow — present only on the dedicated (unlinked) portals */}
          {cfg.eyebrow && (
            <motion.div variants={fadeUp} className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-50/80 border border-primary-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-700">
              {cfg.eyebrow}
            </motion.div>
          )}

          <motion.h2 variants={fadeUp} className="font-serif text-3xl md:text-4xl font-bold text-slate-900 mb-2">
            {mode === 'register' ? 'Create your account' : cfg.heading}
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-500 mb-6 text-sm">{cfg.sub}</motion.p>

          {/* Mode switcher — hidden when a portal offers a single mode (corporate) */}
          {cfg.modes.length > 1 && (
            <motion.div variants={fadeUp} className="mb-6 flex flex-wrap gap-2">
              {MODES.filter((m) => cfg.modes.includes(m.id)).map((m) => (
                <button
                  key={m.id}
                  onClick={() => { setMode(m.id); setStep('phone'); }}
                  className={`press rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${mode === m.id ? 'bg-gradient-to-br from-primary-700 to-primary-500 text-white shadow-glow-aqua' : 'bg-white/70 border border-white/60 text-slate-600 hover:bg-white'}`}
                >
                  {m.label}
                </button>
              ))}
            </motion.div>
          )}

          <motion.div variants={fadeUp}>
          <AnimatePresence mode="wait">
            {/* ───── OTP mode ───── */}
            {mode === 'otp' && step === 'phone' && (
              <motion.form key="otp-phone" onSubmit={sendOtp} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.25 }}>
                <Field label="Mobile number">
                  <div className="flex gap-3">
                    <div className="flex items-center gap-2 border border-slate-200/80 rounded-2xl px-4 py-3 bg-white/80">
                      <FilledIcon name="phone" className="w-4 h-4 text-primary-500" /><span className="font-semibold text-slate-700">+91</span>
                    </div>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" placeholder="9876543210" className={`flex-1 border rounded-2xl bg-white/80 px-5 py-4 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 ${phoneValid ? 'border-primary-500 ring-2 ring-primary-500/15' : 'border-slate-200/80'}`} />
                  </div>
                </Field>
                <Submit busy={busy} disabled={!phoneValid}>Send OTP →</Submit>
              </motion.form>
            )}

            {mode === 'otp' && step === 'otp' && (
              <motion.div key="otp-code" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-900 uppercase tracking-wide">Enter OTP</label>
                  <button onClick={() => setStep('phone')} className="text-xs font-semibold text-slate-500 hover:text-slate-900">← Change number</button>
                </div>
                <p className="text-sm text-slate-500 mb-5">Sent to <span className="font-semibold text-slate-900">+91 {phone}</span></p>
                <div className="flex gap-1.5 sm:gap-2 mb-4">
                  {otp.map((d, i) => (
                    <motion.input
                      key={i} id={`otp-${i}`} autoFocus={i === 0} value={d}
                      initial={{ opacity: 0, scale: 0.6, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ ...spring.bouncy, delay: 0.04 * i }}
                      whileFocus={{ scale: 1.06 }}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Backspace' && !otp[i] && i > 0) document.getElementById(`otp-${i - 1}`)?.focus(); }}
                      className="w-11 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold rounded-2xl border border-slate-200/80 bg-white/80 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 outline-none"
                      maxLength={1} inputMode="numeric"
                    />
                  ))}
                </div>
                <Submit busy={busy} disabled={otp.some((d) => !d)} onClick={() => verifyOtp(otp.join(''))}>Verify & sign in</Submit>
                <div className="mt-4 text-center text-sm text-slate-500">
                  {seconds > 0 ? <>Resend in <span className="font-bold text-slate-900">{seconds}s</span></> : <button onClick={sendOtp} className="font-bold text-primary-700 hover:underline">Resend OTP</button>}
                </div>
              </motion.div>
            )}

            {/* ───── Password login mode ───── */}
            {mode === 'password' && (
              <motion.form key="pw" onSubmit={handlePasswordLogin} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
                <Field label="Email">
                  <input type="email" value={creds.email} onChange={(e) => setCreds({ ...creds, email: e.target.value })} placeholder="you@example.com" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-4 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                </Field>
                <Field label="Password">
                  <PasswordInput value={creds.password} onChange={(e) => setCreds({ ...creds, password: e.target.value })} autoComplete="current-password" placeholder="••••••••" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-4 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                </Field>
                <Submit busy={busy} disabled={!emailValid || !creds.password}>Sign in</Submit>
              </motion.form>
            )}

            {/* ───── Register mode ───── */}
            {mode === 'register' && (
              <motion.form key="reg" onSubmit={handleRegister} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
                {role === 'provider' && (
                  <Field label="Storefront / hospital name">
                    <input value={creds.providerName} onChange={(e) => setCreds({ ...creds, providerName: e.target.value })} placeholder="Bangalore City Hospital" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                  </Field>
                )}
                {role === 'corporate' && (
                  <Field label="Company name">
                    <input value={creds.companyName} onChange={(e) => setCreds({ ...creds, companyName: e.target.value })} placeholder="Acme Technologies" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                  </Field>
                )}
                <Field label={role === 'corporate' ? 'HR contact name' : role === 'provider' ? 'Owner name' : 'Full name'}>
                  <input value={creds.name} onChange={(e) => setCreds({ ...creds, name: e.target.value })} placeholder="Jane Doe" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Email">
                    <input type="email" value={creds.email} onChange={(e) => setCreds({ ...creds, email: e.target.value })} placeholder="you@example.com" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-4 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                  </Field>
                  <Field label="Phone">
                    <input value={creds.phone} onChange={(e) => setCreds({ ...creds, phone: e.target.value })} inputMode="numeric" placeholder="9876543210" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-4 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                  </Field>
                </div>
                <Field label="Password">
                  <PasswordInput value={creds.password} onChange={(e) => setCreds({ ...creds, password: e.target.value })} autoComplete="new-password" placeholder="At least 8 characters" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
                </Field>
                <Submit busy={busy} disabled={!creds.name || !emailValid || creds.password.length < 8}>Create account</Submit>
              </motion.form>
            )}
          </AnimatePresence>
          </motion.div>

          {cfg.modes.includes('register') && (
            <motion.div variants={fadeUp} className="mt-8 text-center text-sm font-medium text-slate-500">
              {mode === 'register' ? (
                portal === 'provider'
                  ? <>Already have an account? <a href="/providerlogin" className="text-primary-700 font-bold hover:underline">Sign in at Provider Portal</a></>
                  : <>Already have an account? <button onClick={() => setMode('password')} className="text-primary-700 font-bold hover:underline">Sign in</button></>
              ) : (
                <>New to Hospitra? <button onClick={() => setMode('register')} className="text-primary-700 font-bold hover:underline">Create an account</button></>
              )}
            </motion.div>
          )}
        </motion.div>
      </section>
    </main>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-900 mb-2 uppercase tracking-wide">{label}</span>
      {children}
    </label>
  );
}

function Submit({ busy, disabled, onClick, children }) {
  return (
    <motion.button
      type={onClick ? 'button' : 'submit'}
      onClick={onClick}
      disabled={busy || disabled}
      whileHover={{ scale: disabled || busy ? 1 : 1.02 }}
      whileTap={{ scale: disabled || busy ? 1 : 0.96 }}
      className="press mt-2 w-full bg-gradient-to-br from-primary-700 to-primary-500 hover:from-primary-800 hover:to-primary-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none text-white font-bold rounded-full py-4 transition-colors shadow-glow-aqua flex justify-center items-center gap-2"
    >
      {busy ? 'Working…' : children}
    </motion.button>
  );
}

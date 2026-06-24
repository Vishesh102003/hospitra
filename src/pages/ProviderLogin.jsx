import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

// Dedicated provider login — intentionally NOT linked from the public site.
// Bookmark this URL: /providerlogin. Share with providers during onboarding.
export default function ProviderLogin() {
  const navigate = useNavigate();
  const { login, logout } = useAuth();
  const [params] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) return setError('Email and password are required.');
    setBusy(true);
    try {
      const res = await login({ email: email.trim().toLowerCase(), password });
      const role = res?.user?.role;
      if (role !== 'provider' && role !== 'doctor') {
        await logout?.();
        setError('This account does not have provider access. Use the correct portal to sign in.');
        return;
      }
      const redirect = params.get('redirect')
        || (role === 'doctor' ? '/doctor-dashboard' : '/provider-dashboard');
      navigate(redirect);
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-white p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        {/* Brand header */}
        <div className="flex items-center gap-3 mb-8">
          <img src="/logo.jpeg" alt="Hospitra" className="h-10 w-10 rounded-xl object-cover" />
          <div>
            <div className="font-serif text-xl font-bold">Hospitra</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-teal-300">Provider Portal</div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-sm p-8">
          <h1 className="font-serif text-3xl font-bold">Provider sign-in</h1>
          <p className="mt-2 text-sm text-slate-400">
            For hospitals, clinics, labs, and diagnostic centres. New storefronts go live after KYC verification.
          </p>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
                Work email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-white outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 placeholder:text-slate-500"
                placeholder="you@yourclinic.com"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
                Password
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-white outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 placeholder:text-slate-500"
                placeholder="••••••••"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-full bg-teal-500 hover:bg-teal-400 disabled:bg-slate-700 disabled:text-slate-400 text-white px-6 py-3 text-sm font-bold uppercase tracking-widest transition-colors"
            >
              {busy ? 'Verifying…' : 'Sign in to provider portal'}
            </button>
          </form>

          <p className="mt-6 text-[11px] text-slate-500 text-center">
            Not yet a partner?{' '}
            <a href="/provider-login" className="text-teal-400 hover:underline font-semibold">
              Register your storefront
            </a>{' '}
            — accounts go live after KYC review.
          </p>
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-500">
          Hospitra provider portal — unauthorized access is logged and prosecuted under the IT Act, 2000.
        </p>
      </motion.div>
    </main>
  );
}

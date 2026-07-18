import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { spring } from '../utils/motionTokens';
import PasswordInput from '../components/ui/PasswordInput';
import AuthBrandPanel from '../components/ui/AuthBrandPanel';

// Dedicated admin login route — intentionally NOT linked from the public site.
// Bookmark this URL: /admin/login. Keep it out of robots.txt + sitemap.
export default function AdminLogin() {
  const navigate = useNavigate();
  const { login, logout } = useAuth();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') || '/admin-dashboard';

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
      if (res?.user?.role !== 'admin') {
        await logout?.();
        setError('This account does not have admin access.');
        return;
      }
      navigate(redirect);
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-primary-50/60">
      <AuthBrandPanel />

      <section className="flex-1 flex flex-col justify-center items-center p-6 lg:p-10">
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={spring.card}
          className="w-full max-w-md rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg p-6 sm:p-8"
        >
          {/* Mobile header */}
          <div className="lg:hidden mb-8 flex items-center gap-3">
            <img src="/logo.jpeg" alt="Hospitra" className="h-12 w-12 rounded-xl object-cover" />
            <span className="font-serif text-2xl font-bold text-slate-900">Hospitra</span>
          </div>

          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-50/80 border border-primary-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-700">
            Internal · Platform Admin
          </div>

          <h1 className="font-serif text-3xl md:text-4xl font-bold text-slate-900 mb-2">Admin sign in</h1>
          <p className="text-slate-500 mb-6 text-sm">
            Access is restricted to verified platform operators. Activity on this account is audit-logged.
          </p>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">Work email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
                placeholder="you@hospitra.com"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">Password</span>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
                placeholder="••••••••"
              />
            </label>
            <motion.button
              type="submit"
              disabled={busy}
              whileHover={{ scale: busy ? 1 : 1.02 }}
              whileTap={{ scale: busy ? 1 : 0.96 }}
              className="press mt-2 w-full rounded-full bg-gradient-to-br from-primary-700 to-primary-500 hover:from-primary-600 hover:to-primary-500 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500 text-white px-6 py-3 text-sm font-bold uppercase tracking-widest shadow-glow-aqua"
            >
              {busy ? 'Verifying…' : 'Sign in to admin console'}
            </motion.button>
          </form>

          <p className="mt-6 text-[11px] text-slate-500 text-center">
            Locked out? Contact the on-call security engineer — admin password resets cannot be self-served.
          </p>
          <p className="mt-4 text-center text-[10px] text-slate-400">
            Hospitra internal — unauthorized access is prosecuted under the IT Act, 2000.
          </p>
        </motion.div>
      </section>
    </main>
  );
}

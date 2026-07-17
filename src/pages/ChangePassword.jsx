import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { fadeUp, staggerUp, spring } from '../utils/motionTokens';
import PasswordInput from '../components/ui/PasswordInput';

// Change-password screen. Doubles as the FORCED reset target: a user provisioned
// with a temporary credential (mustChangePassword) is routed here by the guard
// in App.jsx and can't proceed until they set their own password.
export default function ChangePassword() {
  const { user, isLoading, changePassword, dashboardPath } = useAuth();
  const navigate = useNavigate();
  const forced = Boolean(user?.mustChangePassword);

  // Don't render the form to a logged-out visitor (the backend would 401 on
  // submit) — send them to login with a return path.
  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login?redirect=/change-password', { replace: true });
  }, [isLoading, user, navigate]);

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.newPassword.length < 8) return setError('New password must be at least 8 characters.');
    if (form.newPassword !== form.confirm) return setError('Passwords do not match.');
    if (form.newPassword === form.currentPassword) return setError('New password must be different from the current one.');
    setBusy(true);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      navigate(dashboardPath || '/user-dashboard', { replace: true });
    } catch (err) {
      setError(err?.message || 'Could not update your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-primary-50/60 px-6 pt-24 pb-16">
      <motion.div
        variants={staggerUp(0.07)}
        initial="hidden"
        animate="visible"
        className="w-full max-w-md rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg p-6 sm:p-8"
      >
        {forced && (
          <motion.div variants={fadeUp} className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            For your security, please set your own password before continuing.
          </motion.div>
        )}
        <motion.h1 variants={fadeUp} className="font-serif text-3xl font-bold text-slate-900 mb-2">{forced ? 'Set your password' : 'Change password'}</motion.h1>
        <motion.p variants={fadeUp} className="text-slate-500 mb-6 text-sm">Choose a strong password of at least 8 characters.</motion.p>

        <motion.form variants={fadeUp} onSubmit={submit} className="space-y-4">
          <Field label={forced ? 'Temporary password' : 'Current password'}>
            <PasswordInput value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} autoComplete="current-password" placeholder="••••••••" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
          </Field>
          <Field label="New password">
            <PasswordInput value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} autoComplete="new-password" placeholder="At least 8 characters" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
          </Field>
          <Field label="Confirm new password">
            <PasswordInput value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" placeholder="Re-enter new password" className="w-full border border-slate-200/80 bg-white/80 rounded-2xl px-5 py-3.5 font-semibold text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
          </Field>
          {error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-sm font-semibold text-rose-600">{error}</motion.p>}
          <motion.button
            type="submit"
            disabled={busy}
            whileHover={{ scale: busy ? 1 : 1.02 }}
            whileTap={{ scale: busy ? 1 : 0.96 }}
            className="press w-full rounded-full bg-gradient-to-br from-primary-700 to-primary-500 hover:from-primary-800 hover:to-primary-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none text-white font-bold py-3.5 transition-colors shadow-glow-aqua"
          >
            {busy ? 'Updating…' : 'Update password'}
          </motion.button>
        </motion.form>
      </motion.div>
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

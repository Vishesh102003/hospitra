import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { FilledIcon } from '../components/ui/FilledIcon';
import { fadeUp, staggerUp, spring, ease, duration } from '../utils/motionTokens';

// Lightweight ambulance LEAD-CAPTURE surface (V2-13). Displays ambulance-equipped
// providers and records a lead (contact + location + need) via the existing
// emergencyRequests flow. This is NOT live dispatch — Hospitra coordinates;
// the animated live-tracking SOS experience stays on /sos and is a v2.1 concern.
export default function Ambulance() {
  const { user } = useAuth();
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', location: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.getAmbulanceProviders()
      .then((list) => { if (!cancelled) setProviders(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setProviders([]); });
    if (user) setForm((f) => ({ ...f, name: f.name || user.name || '', phone: f.phone || user.phone || '' }));
    return () => { cancelled = true; };
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.phone.trim()) return setError('A contact number is required so we can coordinate.');
    setSubmitting(true);
    try {
      const res = await api.createEmergencyRequest({
        need: 'ambulance',
        contactPhone: form.phone.trim(),
        location: form.location.trim() || undefined,
        patient: form.name.trim() ? { name: form.name.trim() } : undefined,
        symptoms: 'Ambulance requested via lead-capture form',
      });
      setDone(res?.request?.caseNumber || 'received');
    } catch (err) {
      setError(err?.message || 'Could not submit your request. Please call your local emergency number.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-6 pt-28 pb-20">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.fast, ease: ease.out }}
        className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
      >
        In a life-threatening emergency, call your local emergency number (112) first. This form requests ambulance
        coordination through Hospitra — it is not a substitute for emergency services.
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        className="font-serif text-4xl font-bold text-slate-900 mb-2"
      >
        Request an ambulance
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: 0.06 }}
        className="text-slate-600 mb-8"
      >
        Share your details and we'll coordinate an ambulance-equipped provider near you.
      </motion.p>

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          {done ? (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring.snappy} className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <h2 className="font-bold text-emerald-800">Request received</h2>
              <p className="mt-1 text-sm text-emerald-700">
                Reference <span className="font-mono font-bold">{done}</span>. Our team will call you on {form.phone} to
                coordinate. Keep your phone reachable.
              </p>
            </motion.div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Field label="Patient name (optional)">
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Who needs the ambulance?" className="w-full border border-slate-200 bg-white/70 rounded-2xl px-4 py-3 font-semibold text-slate-900 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
              <Field label="Contact number">
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" placeholder="Phone we can reach you on" className="w-full border border-slate-200 bg-white/70 rounded-2xl px-4 py-3 font-semibold text-slate-900 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
              <Field label="Pickup location">
                <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Address or landmark" className="w-full border border-slate-200 bg-white/70 rounded-2xl px-4 py-3 font-semibold text-slate-900 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
              {error && <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-sm font-semibold text-rose-600">{error}</motion.p>}
              <motion.button type="submit" disabled={submitting} whileTap={{ scale: 0.97 }} transition={spring.stiff} className="press w-full rounded-full bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold py-3.5 transition-colors">
                {submitting ? 'Submitting…' : 'Request ambulance coordination'}
              </motion.button>
            </form>
          )}
        </section>

        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">Ambulance-equipped providers</h2>
          {providers.length === 0 ? (
            <p className="text-sm text-slate-500">Loading nearby ambulance providers…</p>
          ) : (
            <motion.div className="space-y-3" variants={staggerUp(0.06)} initial="hidden" animate="visible">
              {providers.map((p) => (
                <motion.div key={p.id} variants={fadeUp} whileHover={{ y: -3 }} transition={spring.snappy} className="lift rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-glass transition-colors hover:border-primary-300">
                  <div className="flex items-center gap-2">
                    <FilledIcon name="ambulance" className="h-4 w-4 text-rose-600" />
                    <span className="font-bold text-slate-900">{p.name}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{p.location || ''}{p.traumaCenter ? ' · Trauma centre' : ''}</p>
                </motion.div>
              ))}
            </motion.div>
          )}
        </section>
      </div>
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

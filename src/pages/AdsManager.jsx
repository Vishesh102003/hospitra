import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PageHero } from '../components/ui/PageHero';
import Toast from '../components/ui/Toast';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import PaymentSuccess from '../components/ui/PaymentSuccess';
import { stagger, fadeUp, popIn, spring, cardHover } from '../utils/motionTokens';

export default function AdsManager() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [placements, setPlacements] = useState([]);
  const [myAds, setMyAds] = useState([]);
  const [form, setForm] = useState({ placementId: '', headline: '', body: '', ctaText: 'Book now', ctaUrl: '', days: 7, paymentMethod: 'UPI' });
  const [creative, setCreative] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [paidAd, setPaidAd] = useState(null); // purchased campaign → payment-success overlay

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };

  const load = () => {
    api.getAdPlacements().then(setPlacements).catch(() => {});
    api.getProviderAds().then(setMyAds).catch(() => {});
  };

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/ads-manager');
    if (user.role !== 'provider' && user.role !== 'admin') return navigate('/');
    load();
  }, [user, isLoading, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.placementId) return flash('Pick a placement', 'error');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (creative) fd.append('creative', creative);
      const ad = await api.createAd(fd);
      if (ad.total > 0) setPaidAd(ad);
      flash(`${ad.adNumber} live until ${new Date(ad.endsAt).toLocaleDateString()}`);
      setForm({ placementId: '', headline: '', body: '', ctaText: 'Book now', ctaUrl: '', days: 7, paymentMethod: 'UPI' });
      setCreative(null);
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const cancel = async (id) => {
    try { await api.cancelAd(id); flash('Ad cancelled'); load(); }
    catch (e) { flash(e.message, 'error'); }
  };

  const placement = placements.find((p) => p.id === form.placementId);
  const total = placement ? placement.pricePerDay * Number(form.days || 0) : 0;

  return (
    <main className="bg-white pb-20">
      {paidAd && (
        <PaymentSuccess
          message={paidAd.paymentStatus === 'paid' ? 'Payment successful' : 'Campaign created'}
          amountLabel={`₹${Number(paidAd.total).toLocaleString('en-IN')}`}
          reference={paidAd.adNumber}
          onClose={() => setPaidAd(null)}
        />
      )}
      <PageHero
        eyebrow="Promotions"
        title="Banner ads & video tours"
        subtitle="Reach high-intent patients with sponsored placements across Hospitra. Pay-per-day, no long-term commitment."
      />

      <section className="mx-auto max-w-[1500px] px-6 pt-12">
        <Toast toast={toast} />

        {/* Placement catalog */}
        <h2 className="text-2xl font-bold text-slate-900 mb-4">Available placements</h2>
        <motion.div
          variants={stagger(0.07)}
          initial="hidden"
          animate="visible"
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-12"
        >
          {placements.map((p) => (
            <motion.div
              key={p.id}
              variants={popIn}
              whileHover={cardHover}
              whileTap={{ scale: 0.97 }}
              onClick={() => setForm({ ...form, placementId: p.id })}
              className={`cursor-pointer rounded-3xl border p-5 transition-all will-change-transform ${form.placementId === p.id ? 'border-primary-500 bg-primary-50 ring-4 ring-primary-200' : 'border-white/60 bg-white/70 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:border-primary-300 hover:shadow-glow-aqua'}`}
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-bold text-slate-900">{p.name}</h3>
                <span className="rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase px-2 py-0.5">{p.surface}</span>
              </div>
              <p className="text-sm text-slate-600">{p.description}</p>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-xs text-slate-500">{p.dimensions}</span>
                <span className="font-bold text-primary-900">₹{p.pricePerDay}/day</span>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Booking form + active ads */}
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <form onSubmit={submit} className="rounded-3xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-md shadow-glass p-6 space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Book a campaign</h2>
            <Field label="Placement">
              <select value={form.placementId} onChange={(e) => setForm({ ...form, placementId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" required>
                <option value="">Select…</option>
                {placements.map((p) => <option key={p.id} value={p.id}>{p.name} — ₹{p.pricePerDay}/day</option>)}
              </select>
            </Field>
            <Field label="Headline">
              <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="Cardiology by experts you trust" className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            </Field>
            <Field label="Body / tagline">
              <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Up to 80 characters" rows={2} className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="CTA text">
                <input value={form.ctaText} onChange={(e) => setForm({ ...form, ctaText: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
              <Field label="CTA URL">
                <input value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} placeholder="/providers/…" className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
            </div>
            <Field label={`Creative (image or MP4 — max 25 MB)${placement?.surface === 'video' ? ' — video required' : ''}`}>
              <input type="file" accept="image/*,video/mp4,video/webm" onChange={(e) => setCreative(e.target.files?.[0])} className="block w-full text-sm" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Run for (days)">
                <input type="number" min="1" max="90" value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
              </Field>
              <Field label="Payment method">
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60">
                  {['UPI', 'Card', 'Net Banking', 'Wallet'].map((m) => <option key={m}>{m}</option>)}
                </select>
              </Field>
            </div>
            <div className="rounded-2xl bg-primary-50 border border-primary-100 p-4 flex justify-between items-center">
              <span className="text-sm text-slate-700">Total ({form.days} days × ₹{placement?.pricePerDay || 0})</span>
              <motion.span key={total} initial={{ scale: 0.92, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={spring.bouncy} className="text-2xl font-bold text-primary-900">₹{total.toLocaleString('en-IN')}</motion.span>
            </div>
            <button disabled={busy || !form.placementId} className="press w-full rounded-full bg-primary-700 hover:bg-primary-800 text-white py-3 font-bold disabled:opacity-50">
              {busy ? 'Activating…' : `Pay ₹${total.toLocaleString('en-IN')} & launch`}
            </button>
          </form>

          <div className="rounded-3xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-md shadow-glass p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Your campaigns</h2>
            {myAds.length === 0 && <p className="text-sm text-slate-500">No campaigns yet. Pick a placement on the left.</p>}
            <motion.div variants={stagger(0.08)} initial="hidden" animate="visible" className="space-y-3">
              <AnimatePresence initial={false}>
                {myAds.map((ad) => (
                  <motion.div
                    key={ad.id}
                    layout
                    variants={fadeUp}
                    exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                    className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-glass p-4 will-change-transform"
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 truncate">{ad.headline}</h3>
                        <p className="text-xs text-slate-500">{ad.placementName} · {ad.adNumber}</p>
                      </div>
                      <span className={`rounded-full text-[10px] font-bold uppercase px-2 py-0.5 ${ad.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{ad.status}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <Stat label="Spend" value={`₹${ad.total.toLocaleString('en-IN')}`} />
                      <Stat label="Impressions" value={ad.impressions || 0} />
                      <Stat label="Clicks" value={ad.clicks || 0} />
                    </div>
                    <p className="mt-2 text-xs text-slate-400">{new Date(ad.startsAt).toLocaleDateString()} → {new Date(ad.endsAt).toLocaleDateString()}</p>
                    {ad.status === 'active' && (
                      <button onClick={() => cancel(ad.id)} className="press mt-2 text-xs font-bold text-rose-700 hover:underline">Cancel campaign</button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">{label}</span>
      {children}
    </label>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2 text-center">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className="font-bold text-slate-900 text-sm"><AnimatedCounter value={String(value)} duration={1.2} /></div>
    </div>
  );
}

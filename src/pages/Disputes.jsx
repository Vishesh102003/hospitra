import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PageHero } from '../components/ui/PageHero';
import Toast from '../components/ui/Toast';
import { fadeUp, stagger } from '../utils/motionTokens';

const CATEGORIES = [
  { id: 'service_quality', label: 'Service quality' },
  { id: 'billing',         label: 'Billing / refund' },
  { id: 'no_show',         label: 'Provider no-show' },
  { id: 'unprofessional',  label: 'Unprofessional behaviour' },
  { id: 'other',           label: 'Other' },
];
const SEVERITY = ['low', 'normal', 'high', 'urgent'];
const STATUS_TONE = {
  open: 'bg-amber-100 text-amber-800 border-amber-200',
  in_review: 'bg-sky-100 text-sky-800 border-sky-200',
  resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function Disputes() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ bookingId: '', category: 'service_quality', severity: 'normal', summary: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };

  const load = () => {
    api.getUserDashboard().then((d) => setBookings(d.bookings || [])).catch(() => {});
    api.getMyDisputes().then(setList).catch(() => {});
  };

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/disputes');
    load();
  }, [user, isLoading, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.bookingId || !form.summary) return flash('Booking and summary required', 'error');
    setBusy(true);
    try {
      const d = await api.fileDispute(form);
      flash(`${d.caseNumber} filed. We'll respond within 48 hours.`);
      setForm({ bookingId: '', category: 'service_quality', severity: 'normal', summary: '' });
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <main className="bg-white pb-20">
      <PageHero
        eyebrow="Disputes"
        title="Resolution Centre"
        subtitle="File a dispute on any booking — refunds, no-shows, billing, or quality. Our admin team responds within 48 hours."
      />

      <section className="mx-auto max-w-5xl px-6 pt-12">
        <Toast toast={toast} />

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Your cases</h2>
            {list.length === 0 && <p className="text-sm text-slate-500">No disputes filed yet.</p>}
            <motion.div variants={stagger(0.07)} initial="hidden" animate="visible" className="space-y-3">
              {list.map((d) => (
                <motion.div variants={fadeUp} key={d.id} className="lift rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-md shadow-glass p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900">{d.caseNumber}</h3>
                      <p className="text-xs text-slate-500">Booking {d.bookingId} · {CATEGORIES.find((c) => c.id === d.category)?.label}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${STATUS_TONE[d.status]}`}>{d.status.replace('_', ' ')}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-700">{d.summary}</p>
                  {d.resolution && <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900"><strong>Resolution:</strong> {d.resolution}{d.refundAmount ? ` · ₹${d.refundAmount.toLocaleString('en-IN')} refund` : ''}</p>}
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-primary-700">Timeline ({d.timeline?.length || 0})</summary>
                    <ul className="mt-2 space-y-2">
                      {(d.timeline || []).map((t, i) => (
                        <li key={i} className="text-xs text-slate-600">
                          <span className="text-slate-400">{new Date(t.at).toLocaleString()}</span> — <strong>{t.label}</strong> by {t.actor}
                          {t.note && <p className="text-slate-500 mt-0.5">{t.note}</p>}
                        </li>
                      ))}
                    </ul>
                  </details>
                </motion.div>
              ))}
            </motion.div>
          </div>

          <form onSubmit={submit} className="h-fit rounded-3xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-md shadow-glass p-6 space-y-4 sticky top-28">
            <h2 className="text-xl font-bold text-slate-900">File a new dispute</h2>
            <Field label="Booking">
              <select value={form.bookingId} onChange={(e) => setForm({ ...form, bookingId: e.target.value })} required className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60">
                <option value="">Select…</option>
                {bookings.map((b) => <option key={b.id} value={b.bookingId}>{b.bookingId} — {b.provider?.name}</option>)}
              </select>
            </Field>
            <Field label="Category">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60">
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Severity">
              <div className="flex gap-2">
                {SEVERITY.map((s) => (
                  <button type="button" key={s} onClick={() => setForm({ ...form, severity: s })} className={`press relative flex-1 rounded-full px-3 py-1.5 text-xs font-bold uppercase transition-colors ${form.severity === s ? 'text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {form.severity === s && (
                      <motion.span layoutId="severity-pill" className="absolute inset-0 rounded-full bg-primary-700" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                    )}
                    <span className="relative z-10">{s}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="What happened?">
              <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required rows={5} className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-3 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" placeholder="Describe the issue. Attach any reference numbers." />
            </Field>
            <button disabled={busy} className="press w-full rounded-full bg-primary-700 hover:bg-primary-800 text-white py-3 font-bold disabled:opacity-50">
              {busy ? 'Filing…' : 'File dispute'}
            </button>
          </form>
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

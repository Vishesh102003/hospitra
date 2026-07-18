import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { generateDoctorSlots } from '../lib/slots';
import { bookingServiceLabel } from '../lib/bookings';
import Toast from '../components/ui/Toast';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { fadeUp, scaleIn, stagger, staggerUp, cardHover } from '../utils/motionTokens';

// Doctor console. A doctor logs in (provider-issued temp password → forced
// reset), then manages their profile, sees bookings under their name, and views
// their revenue-share earnings. The consumer navbar is hidden for this role
// (see CONSOLE_ROUTES in App.jsx); logout lives in the console header below.
export default function DoctorDashboard() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => { await logout(); navigate('/'); };
  const [data, setData] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ specialty: '', experience: '', fee: '', nmcRegistration: '', bio: '' });
  const [busy, setBusy] = useState(false);
  const showToast = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2600); };

  const load = () => api.getDoctorDashboard().then((d) => {
    setData(d);
    const p = d.profile || {};
    setForm({ specialty: p.specialty || '', experience: p.experience || '', fee: p.fee ?? '', nmcRegistration: p.nmcRegistration || '', bio: p.bio || '' });
  }).catch((e) => showToast(e.message, 'error'));

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/doctor-dashboard');
    if (user.role !== 'doctor') return navigate('/');
    load();
  }, [isLoading, user, navigate]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateDoctorProfile({
        specialty: form.specialty, experience: form.experience,
        nmcRegistration: form.nmcRegistration, bio: form.bio,
        fee: form.fee === '' ? undefined : Number(form.fee),
      });
      showToast('Profile updated.');
      await load();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  if (isLoading || !user || user.role !== 'doctor') return null;

  const profile = data?.profile;
  const earnings = data?.earnings;
  const bookings = data?.bookings || [];
  const availSlots = profile?.dailySlots || generateDoctorSlots(profile || {});

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white pt-10 pb-16 px-4">
      <Toast toast={toast} />
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Doctor console{data?.provider ? ` · ${data.provider.name}` : ''}</div>
            <h1 className="font-serif text-4xl font-bold text-slate-900 mt-1">{profile?.name || user.name}</h1>
            {profile?.specialty && <p className="text-slate-500 mt-1">{profile.specialty}{profile.experience ? ` · ${profile.experience}` : ''}</p>}
          </div>
          <button onClick={signOut} className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            <span className="hidden sm:inline">Log out</span>
          </button>
        </header>

        <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="grid gap-4 sm:grid-cols-3">
          <motion.div variants={scaleIn} whileHover={cardHover} className="rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Revenue share</div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={`${earnings?.revenueSharePercent ?? 0}%`} /></div>
            <p className="text-xs text-slate-400 mt-1">Set by your provider</p>
          </motion.div>
          <motion.div variants={scaleIn} whileHover={cardHover} className="rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Your earnings</div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={`₹${(earnings?.total || 0).toLocaleString('en-IN')}`} /></div>
            <p className="text-xs text-slate-400 mt-1">From confirmed / completed bookings</p>
          </motion.div>
          <motion.div variants={scaleIn} whileHover={cardHover} className="rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Bookings</div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={String(bookings.length)} /></div>
            <p className="text-xs text-slate-400 mt-1">Under your name</p>
          </motion.div>
        </motion.div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
            <h2 className="font-serif text-xl font-bold text-slate-900 mb-4">Your bookings</h2>
            {bookings.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No bookings yet.</div>}
            <motion.div variants={staggerUp(0.06)} initial="hidden" animate="visible" className="space-y-3">
              {bookings.map((b) => (
                <motion.div variants={fadeUp} key={b.id} className="lift rounded-2xl border border-slate-200/60 bg-white/90 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">{bookingServiceLabel(b)} · <span className="font-mono text-xs">{b.bookingId}</span></div>
                    <div className="text-xs text-slate-500 mt-0.5">{b.date} {b.slot} · {b.patient?.name || 'Patient'}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-slate-900">₹{(b.amount || 0).toLocaleString('en-IN')}</span>
                    <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : b.status === 'confirmed' ? 'bg-primary-400/15 text-primary-500' : ['checked_in', 'in_progress'].includes(b.status) ? 'bg-violet-500/15 text-violet-700' : (b.status === 'cancelled' || b.status === 'rejected') ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-400/20 text-amber-800'}`}>{b.status.replace('_', ' ')}</span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-xl font-bold text-slate-900">Your availability</h2>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Set by provider</span>
              </div>
              {profile?.consultationMinutes ? (
                <div className="space-y-3">
                  <div className="text-sm text-slate-600"><span className="font-bold text-slate-900">{profile.consultationMinutes}-minute</span> consultations</div>
                  {(profile.availabilityWindows || []).length > 0 ? (
                    <ul className="text-sm text-slate-600 space-y-1">
                      {profile.availabilityWindows.map((w, i) => <li key={i} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary-500" />{w.start} – {w.end}</li>)}
                    </ul>
                  ) : <p className="text-sm text-slate-400">No availability windows published yet.</p>}
                  {availSlots.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {availSlots.map((s) => <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{s}</span>)}
                    </div>
                  )}
                  <p className="text-xs text-slate-400">To change these, contact your provider.</p>
                </div>
              ) : (
                <p className="text-sm text-slate-400">Your provider hasn't set your consultation length or availability yet.</p>
              )}
            </div>

            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
            <h2 className="font-serif text-xl font-bold text-slate-900 mb-4">Your profile</h2>
            <form onSubmit={saveProfile} className="space-y-3">
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Specialty</span><input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Experience</span><input value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="12y" /></label>
                <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Consult fee (₹)</span><input type="number" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" /></label>
              </div>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">NMC registration</span><input value={form.nmcRegistration} onChange={(e) => setForm({ ...form, nmcRegistration: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" /></label>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Bio</span><textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none resize-none" /></label>
              <button disabled={busy} className="press w-full rounded-full bg-primary-700 hover:bg-primary-800 text-white font-bold py-2.5 disabled:opacity-50">{busy ? 'Saving…' : 'Save profile'}</button>
            </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

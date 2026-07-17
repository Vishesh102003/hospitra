import { useState } from 'react';
import { motion } from 'framer-motion';
import { FilledIcon } from '../components/ui/FilledIcon';
import { PageHero } from '../components/ui/PageHero';
import { api } from '../lib/api';
import { stagger, fadeUp, popIn } from '../utils/motionTokens';

// Aurora Glass palette — brand indigo / aqua / mint tokens, amber kept as the
// semantic growth accent (AA-dark: accents double as white-text flip bg).
const FEATURES = [
  { title: 'Provider dashboard',     desc: 'One control panel for bookings, slots, payouts.',  icon: 'building', tag: 'PANEL', accent: 'var(--primary-500)',  bg: '#edeff8' },  // primary-50
  { title: 'Appointment management', desc: 'Auto-scheduling, reminders, easy reschedules.',    icon: 'calendar', tag: 'BOOK',  accent: 'var(--brand-600)', bg: '#edeff8' },  // primary-50
  { title: 'Revenue tracking',       desc: 'Daily, weekly, monthly earnings in real time.',     icon: 'trending', tag: 'REV',   accent: '#047857',          bg: '#ecfdf5' },  // mint-700 / mint-50
  { title: 'Marketing visibility',   desc: 'Featured listings to active patients near you.',   icon: 'star',     tag: 'GROW',  accent: '#b45309',          bg: '#fffbeb' },  // amber-700 / amber-50
];

export default function Hospitals() {
  const [form, setForm] = useState({ name: '', providerType: 'Hospital', phone: '', email: '', city: 'Bangalore', message: '' });
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState('success');

  const submit = async (event) => {
    event.preventDefault();
    try {
      await api.createPartnerLead(form);
      setMessageKind('success');
      setMessage('Partner request submitted and visible in the admin platform.');
      setForm({ name: '', providerType: 'Hospital', phone: '', email: '', city: 'Bangalore', message: '' });
    } catch (error) {
      setMessageKind('error');
      setMessage(error.message);
    }
  };

  return (
    <main className="h-page bg-white">
      <PageHero
        eyebrow="For Hospitals / Diagnostics"
        title="Grow your healthcare business with Hospitra"
        subtitle="Join Hospitra to increase patient reach, streamline operations, and manage bookings digitally."
      >
        <motion.a
          href="#partner-form"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="group press inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-primary-900 px-7 py-3 text-sm font-bold shadow-lg shadow-amber-400/30 transition-colors"
        >
          Become a Partner <span aria-hidden="true" className="nudge-x">→</span>
        </motion.a>
      </PageHero>
      <section className="h-wrap grid gap-12 py-16 lg:grid-cols-[1fr_0.9fr] lg:items-start">
        <div>
          <motion.div
            className="grid gap-5 sm:grid-cols-2"
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            {FEATURES.map((feature) => (
              <motion.div key={feature.title} variants={popIn} className="flip-card" style={{ '--fc-accent': feature.accent, '--fc-bg': feature.bg }}>
                <div className="flip-front">
                  <FilledIcon name={feature.icon} className="flip-icon" />
                  <h3 className="flip-front-title">{feature.title}</h3>
                  <p className="flip-front-desc">{feature.desc}</p>
                </div>
                <div className="flip-content">
                  <span className="flip-tag">{feature.tag}</span>
                  <h3 className="flip-title mt-2">{feature.title}</h3>
                  <p className="flip-desc">{feature.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>

        <motion.form
          id="partner-form"
          onSubmit={submit}
          className="h-card p-8"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          <h2 className="text-2xl font-semibold text-slate-950">Provider onboarding request</h2>
          <div className="mt-6 grid gap-4">
            <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Provider name" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <select value={form.providerType} onChange={(event) => setForm({ ...form, providerType: event.target.value })} className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60">
              <option>Hospital</option><option>Diagnostic Lab</option><option>Doctor</option><option>Clinic</option>
            </select>
            <input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Phone" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="City" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <textarea value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} rows="4" placeholder="Message" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
          </div>
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} className="h-primary-btn press mt-6 px-8 py-4">Submit Request</motion.button>
          {message && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mt-4 font-medium ${messageKind === 'error' ? 'text-rose-700' : 'text-emerald-700'}`}
            >
              {message}
            </motion.p>
          )}
        </motion.form>
      </section>
    </main>
  );
}

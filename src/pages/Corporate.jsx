import { useState } from 'react';
import { motion } from 'framer-motion';
import { FilledIcon } from '../components/ui/FilledIcon';
import { PageHero } from '../components/ui/PageHero';
import { api } from '../lib/api';
import { fadeUp, scaleIn, staggerUp, spring } from '../utils/motionTokens';

// Aurora Glass palette — brand indigo / aqua / mint tokens (AA-dark accents,
// since the accent is also the white-text flip background).
const BENEFITS = [
  { title: 'Improve employee productivity', desc: 'Healthier teams take fewer sick days, focus longer.', icon: 'trending',     tag: 'PERF', accent: 'var(--primary-500)',  bg: '#edeff8' },  // primary-50
  { title: 'Reduce health risks',          desc: 'Annual screening catches issues before they escalate.', icon: 'shield-check', tag: 'PREV', accent: '#047857',          bg: '#ecfdf5' },  // mint-700 / mint-50
  { title: 'Centralized reporting',        desc: 'HR sees aggregate trends; employee data stays private.', icon: 'document',     tag: 'DATA', accent: 'var(--brand-600)', bg: '#edeff8' },  // primary-50
];
const FLOW = ['HR registers', 'Create company profile', 'Upload employees', 'Generate codes', 'Employees book care', 'Monitor reports'];

export default function Corporate() {
  const [form, setForm] = useState({ company: '', contactName: '', phone: '', email: '', employeeCount: '', services: ['Annual health checkups'], message: '' });
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState('success');

  const submit = async (event) => {
    event.preventDefault();
    try {
      await api.createCorporateRequest(form);
      setMessageKind('success');
      setMessage('Corporate plan request submitted and visible in the admin platform.');
      setForm({ company: '', contactName: '', phone: '', email: '', employeeCount: '', services: ['Annual health checkups'], message: '' });
    } catch (error) {
      setMessageKind('error');
      setMessage(error.message);
    }
  };

  return (
    <main className="h-page bg-white">
      <PageHero
        eyebrow="Corporate Health"
        title="Healthcare solutions for your workforce"
        subtitle="Hospitra provides end-to-end corporate healthcare services including annual checkups, wellness programs, and employee health tracking."
      >
        <motion.a
          href="#corporate-request"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          transition={spring.snappy}
          className="press group inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-primary-900 px-7 py-3 text-sm font-bold shadow-lg shadow-amber-400/30 transition-colors"
        >
          Request Corporate Plan <span className="nudge-x">→</span>
        </motion.a>
      </PageHero>
      <section className="h-wrap grid gap-12 py-16 lg:grid-cols-[1fr_0.9fr]">
        <div>
          <motion.div
            className="grid gap-6 md:grid-cols-3"
            variants={staggerUp(0.1)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            {BENEFITS.map((benefit) => (
              <motion.div variants={fadeUp} key={benefit.title} className="flip-card lift" style={{ '--fc-accent': benefit.accent, '--fc-bg': benefit.bg }}>
                <div className="flip-front">
                  <FilledIcon name={benefit.icon} className="flip-icon" />
                  <h3 className="flip-front-title">{benefit.title}</h3>
                  <p className="flip-front-desc">{benefit.desc}</p>
                </div>
                <div className="flip-content">
                  <span className="flip-tag">{benefit.tag}</span>
                  <h3 className="flip-title mt-2">{benefit.title}</h3>
                  <p className="flip-desc">{benefit.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>

        <motion.div
          className="h-card p-8"
          variants={scaleIn}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          <h2 className="text-2xl font-semibold text-slate-950">Corporate health flow</h2>
          <motion.div
            className="mt-6 grid gap-3"
            variants={staggerUp(0.07)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            {FLOW.map((item, index) => (
              <motion.div variants={fadeUp} key={item} whileHover={{ x: 4 }} transition={spring.snappy} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-4 transition-colors hover:border-primary-300 hover:shadow-glow-aqua">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-white">{index + 1}</span>
                <span className="font-medium text-slate-800">{item}</span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      <section id="corporate-request" className="h-wrap pb-16">
        <motion.form
          onSubmit={submit}
          className="h-card p-8"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          <h2 className="text-2xl font-semibold text-slate-950">Request Corporate Plan</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <input required value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Company" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input required value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} placeholder="Contact name" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Phone" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <input value={form.employeeCount} onChange={(event) => setForm({ ...form, employeeCount: event.target.value })} placeholder="Employee count" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60" />
            <select value={form.services[0]} onChange={(event) => setForm({ ...form, services: [event.target.value] })} className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60">
              <option>Annual health checkups</option><option>Health camps</option><option>Employee wellness tracking</option>
            </select>
            <textarea value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} rows="4" placeholder="Message" className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-4 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-200/60 md:col-span-2" />
          </div>
          <button className="press h-primary-btn mt-6 px-8 py-4">Submit Request</button>
          {message && <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`mt-4 font-medium ${messageKind === 'error' ? 'text-rose-700' : 'text-emerald-700'}`}>{message}</motion.p>}
        </motion.form>
      </section>
    </main>
  );
}

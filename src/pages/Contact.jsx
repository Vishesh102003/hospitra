import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  PaperAirplaneIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import { contact } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [status, setStatus] = useState({ state: 'idle', message: '' });

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) {
      setStatus({ state: 'error', message: 'Name, email, and message are required.' });
      return;
    }
    setStatus({ state: 'loading', message: '' });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          organization: form.phone,
          message: form.message,
          subject: 'Hospitra Website Inquiry',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatus({ state: 'success', message: data.message });
        setForm({ name: '', email: '', phone: '', message: '' });
      } else {
        setStatus({ state: 'error', message: data.message || 'Something went wrong.' });
      }
    } catch {
      setStatus({
        state: 'error',
        message: 'Could not reach the server. Please email us directly.',
      });
    }
  };

  const details = [
    { icon: EnvelopeIcon, label: 'Email', value: contact.email, href: `mailto:${contact.email}`, accent: 'blue' },
    { icon: PhoneIcon, label: 'Phone', value: contact.phone, href: `tel:${contact.phoneHref}`, accent: 'teal' },
    { icon: MapPinIcon, label: 'Location', value: contact.location, accent: 'rose' },
  ];

  return (
    <>
      <Seo title="Contact" description="Get in touch with Hospitra — support, partnerships, and corporate inquiries." path="/contact" />

      <section className="page-hero pt-32 pb-16 sm:pt-40">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="max-w-3xl">
            <motion.p variants={fadeUp} className="section-eyebrow">Contact Us</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-slate-900 leading-tight text-balance">
              We're here to <span className="gradient-text">help.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 text-lg text-slate-600 leading-relaxed">
              Questions, partnerships, or feedback — send us a message and we'll respond within 24 hours.
            </motion.p>
          </motion.div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid lg:grid-cols-[1.2fr_2fr] gap-8">
          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-4"
          >
            {details.map((d) => {
              const Icon = d.icon;
              const content = (
                <div className="card-clean p-6 flex items-start gap-4">
                  <div className={`icon-shell icon-shell-${d.accent} w-12 h-12 rounded-xl flex items-center justify-center flex-none`}>
                    <Icon className="w-6 h-6 text-primary-700" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] font-semibold text-slate-500">{d.label}</p>
                    <p className="mt-1 text-base font-semibold text-slate-900">{d.value}</p>
                  </div>
                </div>
              );
              return (
                <motion.div key={d.label} variants={fadeUp}>
                  {d.href ? (
                    <a href={d.href} className="block hover:-translate-y-1 transition-transform">
                      {content}
                    </a>
                  ) : (
                    content
                  )}
                </motion.div>
              );
            })}

            <motion.div variants={fadeUp} className="card-clean p-6">
              <p className="text-xs uppercase tracking-[0.18em] font-semibold text-slate-500">Mobile App</p>
              <p className="mt-2 text-base font-semibold text-slate-900">Download Hospitra</p>
              <p className="mt-1 text-sm text-slate-600">Available on Android &amp; iOS</p>
            </motion.div>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="premium-panel rounded-[1.75rem] p-8 lg:p-10"
          >
            <h2 className="text-2xl font-display font-bold text-slate-900">Send us a message</h2>
            <p className="mt-2 text-sm text-slate-600">We'll get back to you within one business day.</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 mb-2">Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 mb-2">Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 mb-2">Phone</label>
                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 mb-2">Message *</label>
                <textarea
                  name="message"
                  rows={5}
                  value={form.message}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 focus:outline-none resize-none"
                />
              </div>

              {status.state === 'success' && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-primary-50 border border-primary-200 text-primary-800 text-sm">
                  <CheckCircleIcon className="w-5 h-5 flex-none mt-0.5" />
                  <span>{status.message}</span>
                </div>
              )}
              {status.state === 'error' && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {status.message}
                </div>
              )}

              <button
                type="submit"
                disabled={status.state === 'loading'}
                className="btn-primary w-full sm:w-auto"
              >
                {status.state === 'loading' ? 'Sending…' : 'Send Message'}
                <PaperAirplaneIcon className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        </div>
      </section>
    </>
  );
}

import { useState } from 'react';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { fadeUp, staggerUp } from '../utils/motionTokens';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState('success');

  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await api.submitContact({ ...form, subject: 'Website inquiry' });
      setMessageKind('success');
      setMessage(result.message || 'Thank you. Your message has been received.');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (error) {
      setMessageKind('error');
      setMessage(error.message);
    }
  };

  return (
    // Full-bleed video behind every section until the footer. Mobile keeps a
    // light background (video hidden under md) to save cellular bandwidth.
    <main className="h-page relative isolate bg-primary-50 text-primary-900">
      {/* ─── Full-page background video (desktop only) ──────────────────────
          Played at native resolution / native colour. We do NOT desaturate
          the video — earlier versions stacked a heavy white wash on top
          which washed every colour out. To keep the blue text legible we
          rely on (a) subtle drop-shadow + text-shadow on the hero copy and
          (b) a strong (but white) card backdrop on the form sections. */}
      <video
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        preload="auto"
        aria-hidden="true"
        className="hidden md:block absolute inset-0 h-full w-full object-cover -z-10 pointer-events-none [image-rendering:high-quality]"
        style={{
          // Light enhancement — slight contrast + saturation lift so the
          // video pops vs the surrounding chrome. NOT a desaturate.
          filter: 'contrast(1.05) saturate(1.12) brightness(1.02)',
        }}
      >
        <source src="/contact%20us.mp4" type='video/mp4; codecs="avc1.640028"' />
        <source src="/contact%20us.mp4" type="video/mp4" />
      </video>

      {/* ─── Hero ───────────────────────────────────────────────────────── */}
      <section className="relative pt-28 pb-20 md:pt-32 md:pb-28">
        <div className="mx-auto max-w-6xl px-6">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-primary-700 uppercase"
            style={{ textShadow: '0 1px 6px rgba(255,255,255,0.85)' }}
          >
            <span className="h-px w-8 bg-gradient-to-r from-primary-700 to-transparent" />
            Contact
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="font-serif font-bold mt-3 text-4xl md:text-5xl text-primary-900"
            // White halo behind the blue headline so it's legible against any
            // frame of the video without dimming the video itself.
            style={{ textShadow: '0 2px 18px rgba(255,255,255,0.9), 0 1px 2px rgba(255,255,255,0.95)' }}
          >
            Get in touch
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="mt-4 text-lg md:text-xl text-primary-900 font-medium leading-relaxed max-w-3xl"
            style={{ textShadow: '0 1px 12px rgba(255,255,255,0.85)' }}
          >
            Talk to our patient support, partnerships team, or corporate sales — whichever fits.
          </motion.p>
        </div>
      </section>

      {/* ─── Contact info + form ──────────────────────────────────────────
          Cards use a strong white backdrop (white/85 + backdrop-blur) so
          form text is highly readable, while the video colours remain
          fully visible AROUND the cards. */}
      <motion.section
        variants={staggerUp(0.12)}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="h-wrap grid gap-12 pb-24 lg:grid-cols-[0.8fr_1fr]"
      >
        <motion.div variants={fadeUp} className="lift rounded-[28px] border border-white/60 ring-1 ring-primary-200/50 bg-white/85 backdrop-blur-xl p-8 self-start shadow-glass-lg">
          <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-primary-700">Reach us directly</h2>
          <div className="mt-5 space-y-4 text-lg text-primary-800">
            <p><span className="font-semibold text-primary-900">Email:</span> support@hospitra.com</p>
            <p><span className="font-semibold text-primary-900">Phone:</span> +91-7676082181</p>
            <p><span className="font-semibold text-primary-900">Location:</span> Bangalore</p>
          </div>
        </motion.div>

        <motion.form variants={fadeUp} className="rounded-[28px] border border-white/60 ring-1 ring-primary-200/50 bg-white/85 backdrop-blur-xl p-8 text-primary-900 shadow-glass-lg" onSubmit={submit}>
          <h2 className="font-serif text-2xl font-semibold text-primary-900">Send a message</h2>
          <p className="mt-1 text-sm text-primary-700">Our team replies within one business day.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Input label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
            <Input label="Email" type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} required />
            <Input label="Phone" type="tel" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} required />
            <label className="md:col-span-2">
              <span className="mb-2 block text-xs font-bold uppercase tracking-widest text-primary-700">Message</span>
              <textarea
                required
                minLength={10}
                rows="5"
                value={form.message}
                onChange={(event) => setForm({ ...form, message: event.target.value })}
                className="w-full rounded-2xl border border-primary-300/70 bg-white/70 px-4 py-3 text-primary-900 placeholder-primary-400 outline-none focus:border-primary-500 focus:bg-white/95 focus:ring-2 focus:ring-primary-300/50 transition-colors"
              />
            </label>
          </div>
          <motion.button
            type="submit"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            className="press group mt-6 inline-flex items-center gap-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-8 py-3.5 text-sm font-bold shadow-lg shadow-primary-300/40 transition-colors"
          >
            Send message <span className="nudge-x">→</span>
          </motion.button>
          {message && (
            <motion.p
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`mt-4 rounded-2xl border px-4 py-3 text-sm font-medium ${messageKind === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}
            >
              {message}
            </motion.p>
          )}
        </motion.form>
      </motion.section>
    </main>
  );
}

function Input({ label, type = 'text', value, onChange, required = false }) {
  return (
    <label>
      <span className="mb-2 block text-xs font-bold uppercase tracking-widest text-primary-700">{label}</span>
      <input
        required={required}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-primary-300/70 bg-white/70 px-4 py-3 text-primary-900 placeholder-primary-400 outline-none focus:border-primary-500 focus:bg-white/95 focus:ring-2 focus:ring-primary-300/50 transition-colors"
      />
    </label>
  );
}

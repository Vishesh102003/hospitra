import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { FilledIcon } from '../components/ui/FilledIcon';
import { fadeUp, popIn, staggerUp, spring } from '../utils/motionTokens';

// Telemedicine placeholder — DARK behind TELEMED_ENABLED. An inert 'coming soon'
// surface only. NO video, NO consult state machine, NO doctor routing, NO
// scheduling — those land in v2.0.5/v2.1, gated by NMC Telemedicine 2020
// compliance (DSC-signed prescriptions, identity verification, registered-doctor
// checks). The flag only swaps the marketing copy; there is no live consult here.
export default function Telemedicine() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.getPublicFlags()
      .then((f) => { if (!cancelled) setEnabled(Boolean(f?.TELEMED_ENABLED)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="max-w-2xl mx-auto px-6 pt-28 pb-24 text-center">
      <motion.div variants={staggerUp(0.1)} initial="hidden" animate="visible">
        <motion.div variants={popIn} className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-50 to-aqua-50 ring-1 ring-white/60 shadow-glass text-primary-700">
          <FilledIcon name="stethoscope" className="h-8 w-8" />
        </motion.div>
        <motion.h1 variants={fadeUp} className="mt-6 font-serif text-4xl font-bold text-slate-900">Teleconsultations</motion.h1>

        {enabled ? (
          <>
            <motion.p variants={fadeUp} className="mt-3 text-slate-600">
              Online doctor consultations are rolling out — book a teleconsult with a verified doctor and receive a
              digitally-signed prescription.
            </motion.p>
            <motion.div variants={fadeUp}>
              <Link to="/doctors" className="press group mt-8 inline-flex items-center gap-2 rounded-full bg-primary-700 hover:bg-primary-800 px-6 py-3 text-sm font-bold text-white">
                Browse doctors <span className="nudge-x">→</span>
              </Link>
            </motion.div>
          </>
        ) : (
          <>
            <motion.p variants={fadeUp} className="mt-3 text-slate-600">
              Online doctor consultations are coming soon to Hospitra — with verified doctors and digitally-signed
              prescriptions, built to comply with India's telemedicine guidelines.
            </motion.p>
            <motion.span
              variants={fadeUp}
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur-md border border-white/60 ring-1 ring-slate-200/60 shadow-glass px-5 py-2.5 text-sm font-bold text-slate-700"
            >
              <FilledIcon name="calendar" className="h-4 w-4" /> Coming soon
            </motion.span>
            <motion.div variants={fadeUp} className="mt-6">
              <Link to="/services" className="group inline-flex items-center gap-1 text-sm font-semibold text-primary-700 link-underline">
                Meanwhile, book an in-person visit <span className="nudge-x">→</span>
              </Link>
            </motion.div>
          </>
        )}
      </motion.div>
    </main>
  );
}

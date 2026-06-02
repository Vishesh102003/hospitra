import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { FilledIcon } from '../components/ui/FilledIcon';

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
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
          <FilledIcon name="stethoscope" className="h-8 w-8" />
        </div>
        <h1 className="mt-6 font-serif text-4xl font-bold text-slate-900">Teleconsultations</h1>

        {enabled ? (
          <>
            <p className="mt-3 text-slate-600">
              Online doctor consultations are rolling out — book a teleconsult with a verified doctor and receive a
              digitally-signed prescription.
            </p>
            <Link to="/doctors" className="mt-8 inline-flex rounded-full bg-primary-700 hover:bg-primary-800 px-6 py-3 text-sm font-bold text-white">
              Browse doctors
            </Link>
          </>
        ) : (
          <>
            <p className="mt-3 text-slate-600">
              Online doctor consultations are coming soon to Hospitra — with verified doctors and digitally-signed
              prescriptions, built to comply with India's telemedicine guidelines.
            </p>
            <span className="mt-8 inline-flex items-center gap-2 rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-600">
              <FilledIcon name="calendar" className="h-4 w-4" /> Coming soon
            </span>
            <div className="mt-6">
              <Link to="/services" className="text-sm font-semibold text-primary-700 hover:underline">
                Meanwhile, book an in-person visit →
              </Link>
            </div>
          </>
        )}
      </motion.div>
    </main>
  );
}

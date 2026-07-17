import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import BookingModal from '../components/booking/BookingModal';
import { fadeUp, popIn, scaleIn, spring, stagger } from '../utils/motionTokens';

// /book/:id has historically been a static booking summary mockup. Convert it
// to a thin wrapper that fetches the real provider, opens the actual
// BookingModal flow, and bounces back to the user dashboard once a booking
// completes. Any route that points here continues to "just work" but now uses
// the live backend instead of seeded mock data.
export default function BookingConfirmation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const [provider, setProvider] = useState(null);
  const [error, setError] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.getProvider(id)
      .then(setProvider)
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate(`/login?redirect=${encodeURIComponent(`/book/${id}`)}`);
  }, [isLoading, user, id, navigate]);

  if (error) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-primary-50/70 via-slate-50 to-white pt-32 pb-20">
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className="mx-auto max-w-xl px-6 text-center">
          <h1 className="font-serif text-3xl font-bold text-slate-900">Provider not found</h1>
          <p className="mt-3 text-slate-600">{error}</p>
          <button onClick={() => navigate('/services')} className="press mt-6 h-primary-btn px-6 py-3">Browse providers →</button>
        </motion.div>
      </main>
    );
  }

  if (!provider || !user) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-primary-50/70 via-slate-50 to-white pt-32 pb-20">
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className="mx-auto max-w-xl px-6 text-center text-slate-500">Loading booking…</motion.div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-50/70 via-slate-50 to-white pt-28 pb-20">
      <motion.div variants={stagger(0.12)} initial="hidden" animate="visible" className="mx-auto max-w-2xl rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg px-6 py-10 text-center">
        <motion.div
          variants={popIn}
          className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 text-mint-600"
        >
          <motion.svg
            className="h-8 w-8"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ ...spring.bouncy, delay: 0.25 }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </motion.svg>
        </motion.div>
        <motion.div variants={fadeUp} className="text-xs font-bold tracking-widest text-primary-500 uppercase">Continue booking</motion.div>
        <motion.h1 variants={fadeUp} className="mt-2 font-serif text-3xl font-bold text-slate-900">{provider.name}</motion.h1>
        <motion.p variants={fadeUp} className="mt-2 text-slate-600">{provider.location}</motion.p>
        <motion.button
          variants={scaleIn}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setBookingOpen(true)}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-primary-700 to-primary-500 hover:from-primary-800 hover:to-primary-700 text-white px-7 py-3 font-bold shadow-glow-aqua group"
        >
          Pick a service &amp; slot <span className="nudge-x">→</span>
        </motion.button>
      </motion.div>

      <BookingModal
        isOpen={bookingOpen}
        provider={provider}
        services={provider.services || []}
        service={(provider.services || [])[0]}
        onClose={() => setBookingOpen(false)}
        onBooked={() => navigate('/user-dashboard')}
      />
    </main>
  );
}

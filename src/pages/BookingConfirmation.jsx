import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import BookingModal from '../components/booking/BookingModal';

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
      <main className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white pt-32 pb-20">
        <div className="mx-auto max-w-xl px-6 text-center">
          <h1 className="font-serif text-3xl font-bold text-slate-900">Provider not found</h1>
          <p className="mt-3 text-slate-600">{error}</p>
          <button onClick={() => navigate('/services')} className="mt-6 h-primary-btn px-6 py-3">Browse providers →</button>
        </div>
      </main>
    );
  }

  if (!provider || !user) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white pt-32 pb-20">
        <div className="mx-auto max-w-xl px-6 text-center text-slate-500">Loading booking…</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white pt-28 pb-20">
      <div className="mx-auto max-w-2xl px-6 text-center">
        <div className="text-xs font-bold tracking-widest text-primary-700 uppercase">Continue booking</div>
        <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">{provider.name}</h1>
        <p className="mt-2 text-slate-600">{provider.location}</p>
        <button
          onClick={() => setBookingOpen(true)}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-7 py-3 font-bold shadow-lg shadow-primary-200"
        >
          Pick a service & slot →
        </button>
      </div>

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

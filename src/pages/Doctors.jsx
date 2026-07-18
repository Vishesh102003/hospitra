import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { FilledIcon } from '../components/ui/FilledIcon';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import { SkeletonCard } from '../components/ui/Skeleton';
import { stagger, fadeUp, cardHover, cardTap } from '../utils/motionTokens';

// Read-only doctor directory. No per-doctor "Book consult" CTA yet — that
// surface stays behind the DOCTOR_BOOKING_ENABLED flag. Cards link to the
// doctor's provider storefront, where the existing booking flow lives.
export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.getDoctors()
      .then((list) => { if (!cancelled) setDoctors(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setDoctors([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const q = query.toLowerCase().trim();
  const visible = q
    ? doctors.filter((d) => `${d.name} ${d.specialty || ''} ${d.provider?.name || ''}`.toLowerCase().includes(q))
    : doctors;

  return (
    <main className="max-w-5xl mx-auto px-6 pt-28 pb-20">
      <h1 className="font-serif text-4xl font-bold text-slate-900 mb-2">Find a doctor</h1>
      <p className="text-slate-600 mb-6">Browse verified doctors across Hospitra's hospitals and clinics.</p>

      <div className="mb-8 flex items-center gap-3 rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/75 backdrop-blur-md px-4 py-3 shadow-glass transition-shadow focus-within:ring-primary-400">
        <FilledIcon name="search" className="h-4 w-4 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, specialty or hospital"
          className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 font-medium"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} lines={3} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="text-slate-500 text-sm">No doctors match your search.</p>
      ) : (
        <motion.div
          className="grid gap-4 sm:grid-cols-2"
          variants={stagger(0.06)}
          initial="hidden"
          animate="visible"
        >
          {visible.map((d) => (
            <motion.div
              key={`${d.provider?.id}-${d.id}`}
              variants={fadeUp}
              whileHover={cardHover}
              whileTap={cardTap}
              className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-glass transition-all hover:border-primary-300 hover:shadow-glow-aqua"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{d.name}</h3>
                  {d.specialty && <p className="text-sm text-primary-700 font-semibold">{d.specialty}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {d.provider?.name}{d.provider?.location ? ` · ${d.provider.location}` : ''}
                  </p>
                  {d.provider?.verified && <VerifiedBadge className="mt-1.5" />}
                </div>
                {Number(d.rating) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                    <FilledIcon name="star" className="h-3 w-3" /> {d.rating}
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-slate-500">{d.experience || ''}</span>
                <Link to={`/providers/${d.provider?.id}`} className="group inline-flex items-center gap-1 text-sm font-semibold text-primary-700 link-underline">
                  View hospital <span aria-hidden="true" className="nudge-x">→</span>
                </Link>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </main>
  );
}

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { stagger, fadeUp, popIn } from '../utils/motionTokens';
import { NO_RATING_LABEL } from '../lib/ratings';

export default function Compare() {
  const [params] = useSearchParams();
  const [providers, setProviders] = useState([]);
  const [allProviders, setAllProviders] = useState([]);
  const [selected, setSelected] = useState(() => params.get('ids')?.split(',').filter(Boolean) || []);

  useEffect(() => { api.getCatalog().then((d) => setAllProviders(d.providers || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!selected.length) { setProviders([]); return; }
    api.compareProviders(selected).then(setProviders).catch(() => {});
  }, [selected]);

  const toggle = (id) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : current.length < 4 ? [...current, id] : current);

  const rows = [
    { label: 'Type', get: (p) => p.type },
    { label: 'Location', get: (p) => p.location },
    { label: 'Distance', get: (p) => (Number(p.distanceKm) > 0 ? `${p.distanceKm} km` : '—') },
    { label: 'Rating', get: (p) => (Number(p.rating) > 0 ? `${p.rating} (${Number(p.reviewCount) || 0})` : NO_RATING_LABEL) },
    { label: 'Min price', get: (p) => p.minPrice ? `₹${p.minPrice}` : 'Free discovery' },
    { label: 'Services', get: (p) => p.serviceCount },
    { label: 'Specialties', get: (p) => (p.specialties || []).slice(0, 3).join(', ') },
    { label: 'Emergency', get: (p) => (p.emergency ? '✓' : '—') },
    { label: 'Ambulance', get: (p) => (p.ambulance ? '✓' : '—') },
    { label: 'Verified', get: (p) => (p.verified ? '✓' : '—') },
  ];

  return (
    <main className="bg-white pb-20">
      <div className="bg-gradient-to-br from-primary-800 via-primary-700 to-primary-500 text-white pt-28 pb-12">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-xs font-bold tracking-widest text-primary-100 uppercase">Compare</div>
          <h1 className="font-serif text-4xl md:text-5xl font-bold mt-2">Compare up to 4 providers</h1>
          <p className="mt-3 text-primary-100/90">Stack hospitals, clinics, and labs side-by-side before you book.</p>
        </div>
      </div>
      <section className="mx-auto max-w-6xl px-6 pt-10">

        <motion.div
          className="mt-6 grid gap-2 md:grid-cols-3"
          variants={stagger(0.04)}
          initial="hidden"
          animate="visible"
        >
          {allProviders.map((p) => (
            <motion.label
              key={p.id}
              variants={fadeUp}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              className={`press flex items-start gap-2 rounded-2xl border p-3 cursor-pointer transition-colors ${selected.includes(p.id) ? 'border-primary-500 bg-primary-50' : 'border-slate-200 bg-white/90 hover:border-primary-300 hover:shadow-glow-aqua'}`}
            >
              <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
              <div>
                <div className="font-semibold text-slate-900 text-sm">{p.name}</div>
                <div className="text-xs text-slate-500">{p.location}</div>
              </div>
            </motion.label>
          ))}
        </motion.div>

        {providers.length > 0 && (
          <motion.div
            key={providers.map((p) => p.id).join(',')}
            className="mt-8 overflow-x-auto rounded-3xl border border-slate-200/80 bg-white/80 shadow-glass"
            variants={popIn}
            initial="hidden"
            animate="visible"
          >
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-slate-600">Attribute</th>
                  {providers.map((p) => (
                    <th key={p.id} className="px-4 py-3 text-left font-bold text-slate-900">
                      {p.name}
                      <Link to={`/providers/${p.id}`} className="group ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-primary-700 link-underline">View <span aria-hidden="true" className="nudge-x">→</span></Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-semibold text-slate-600">{r.label}</td>
                    {providers.map((p) => <td key={p.id} className="px-4 py-3 text-slate-800">{r.get(p)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        )}
      </section>
    </main>
  );
}

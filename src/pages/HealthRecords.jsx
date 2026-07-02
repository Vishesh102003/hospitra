import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fadeUp, fadeDown, popIn, slideRight, stagger, staggerUp, spring } from '../utils/motionTokens';

const KIND_TONE = {
  visit: 'bg-sky-50 border-sky-200 text-sky-800',
  report: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  rating: 'bg-amber-50 border-amber-200 text-amber-800',
};

export default function HealthRecords() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({ timeline: [], family: [] });

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/health-records');
    api.getHealthRecords().then(setData).catch(() => {});
  }, [isLoading, user, navigate]);

  return (
    <main className="bg-white pb-20">
      <div className="bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white pt-28 pb-12">
        <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="mx-auto max-w-4xl px-6">
          <motion.div variants={fadeDown} className="text-xs font-bold tracking-widest text-primary-100 uppercase">Health Records</motion.div>
          <motion.h1 variants={fadeUp} className="font-serif text-4xl md:text-5xl font-bold mt-2">Your medical timeline</motion.h1>
          <motion.p variants={fadeUp} className="mt-3 text-primary-100/90">A unified view of every visit, report, and rating across your family.</motion.p>
        </motion.div>
      </div>
      <section className="mx-auto max-w-4xl px-6 pt-10">

        {data.family.length > 0 && (
          <motion.div variants={stagger(0.05)} initial="hidden" animate="visible" className="mt-6 flex flex-wrap gap-2">
            {[{ name: user?.name || 'You', relation: 'Self' }, ...data.family].map((member, idx) => (
              <motion.span variants={popIn} key={idx} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{member.name} · {member.relation}</motion.span>
            ))}
          </motion.div>
        )}

        <motion.div variants={staggerUp(0.1)} initial="hidden" animate="visible" className="mt-10 relative border-l-2 border-slate-200 pl-6 space-y-6">
          {data.timeline.length === 0 && <p className="text-sm text-slate-500">No history yet — book a service to start your record.</p>}
          {data.timeline.map((item, idx) => (
            <motion.div variants={slideRight} key={idx} className="relative">
              <motion.span
                className="absolute -left-[34px] top-1 h-4 w-4 rounded-full bg-primary-600 ring-4 ring-white"
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ ...spring.bouncy, delay: 0.1 + idx * 0.04 }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${KIND_TONE[item.kind] || 'bg-slate-50 border-slate-200 text-slate-700'}`}>{item.kind}</span>
                <span className="text-xs text-slate-400">{item.at?.slice(0, 10)}</span>
                {item.ref && <span className="text-xs text-slate-400">· {item.ref}</span>}
              </div>
              <h3 className="mt-1 font-semibold text-slate-900">{item.title}</h3>
              {item.subtitle && <p className="text-sm text-slate-600">{item.subtitle}</p>}
              {item.summary && <p className="mt-1 text-sm text-slate-500">{item.summary}</p>}
            </motion.div>
          ))}
        </motion.div>
      </section>
    </main>
  );
}

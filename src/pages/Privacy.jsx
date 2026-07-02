import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { fadeUp } from '../utils/motionTokens';

function Section({ title, children }) {
  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      className="mt-8"
    >
      <h2 className="font-serif text-2xl font-bold text-slate-900 mb-3">{title}</h2>
      <div className="text-sm text-slate-600 leading-relaxed space-y-2">{children}</div>
    </motion.section>
  );
}

export default function Privacy() {
  const [policy, setPolicy] = useState(null);
  useEffect(() => { api.getDpdpPolicy().then(setPolicy).catch(() => {}); }, []);

  return (
    <main className="max-w-3xl mx-auto px-6 pt-28 pb-20">
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
        Interim draft — pending legal counsel ratification{policy ? ` (policy version ${policy.policyVersion})` : ''}. Not yet a final legal document.
      </motion.div>

      <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="font-serif text-4xl font-bold text-slate-900 mb-3">Privacy Policy</motion.h1>
      <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="text-slate-600">
        Hospitra is built to comply with India's Digital Personal Data Protection Act, 2023 (DPDP). This page explains
        what personal data we collect, why, how long we keep it, and the rights you have over it.
      </motion.p>

      <Section title="What we collect & why">
        {policy?.purposes ? (
          <ul className="space-y-2">
            {policy.purposes.map((p) => (
              <li key={p.key}>
                <span className="font-semibold text-slate-800">{p.label}{p.required ? ' (required)' : ''}:</span> {p.description}
              </li>
            ))}
          </ul>
        ) : (
          <p>Account &amp; security data (required), and — only with your consent — location, analytics, updates, teleconsult recording and insurance sharing.</p>
        )}
      </Section>

      <Section title="How long we keep it">
        {policy?.retentionSchedule ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wide">
                <tr><th className="px-3 py-2">Data</th><th className="px-3 py-2">Retention</th><th className="px-3 py-2">Basis</th></tr>
              </thead>
              <tbody>
                {policy.retentionSchedule.map((r) => (
                  <tr key={r.dataClass} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-semibold text-slate-800">{r.dataClass}</td>
                    <td className="px-3 py-2 text-slate-600">{r.period}</td>
                    <td className="px-3 py-2 text-slate-500">{r.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Financial and medical records are retained per Indian tax and NMC rules; other data for the life of your account.</p>
        )}
      </Section>

      <Section title="Your rights (DPDP §11–13)">
        <ul className="list-disc pl-5 space-y-1">
          <li><span className="font-semibold text-slate-800">Access &amp; portability:</span> download a full copy of your data from your dashboard.</li>
          <li><span className="font-semibold text-slate-800">Correction:</span> update your profile, or ask us to fix anything inaccurate.</li>
          <li><span className="font-semibold text-slate-800">Erasure:</span> request account deletion — a 30-day grace period applies before permanent purge.</li>
          <li><span className="font-semibold text-slate-800">Withdraw consent:</span> change your privacy choices anytime; essential processing continues only as needed to run the service.</li>
          <li><span className="font-semibold text-slate-800">Grievance:</span> email <a href="mailto:privacy@hospitra.com" className="text-primary-700 font-semibold hover:underline">privacy@hospitra.com</a> or call +91-7676082181.</li>
        </ul>
      </Section>
    </main>
  );
}

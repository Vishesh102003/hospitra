import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api';

// DPDP Act 2023 §6 first-visit consent banner. Records a granular, per-purpose
// decision — locally (source of truth for the UI) and, best-effort, to the
// server as proof-of-consent. Re-prompts when the policy version changes.
const STORE_KEY = 'hospitra_consent';
const ANON_KEY = 'hospitra_anon_id';

function anonId() {
  try {
    let v = window.localStorage.getItem(ANON_KEY);
    if (!v) {
      v = window.crypto?.randomUUID?.() || `a-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(ANON_KEY, v);
    }
    return v;
  } catch { return `a-${Date.now()}`; }
}

function storedConsent() {
  try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null'); } catch { return null; }
}

export default function ConsentBanner() {
  const [policy, setPolicy] = useState(null);
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [choices, setChoices] = useState({});

  useEffect(() => {
    let cancelled = false;
    api.getDpdpPolicy()
      .then((p) => {
        if (cancelled || !p?.purposes) return;
        setPolicy(p);
        const prior = storedConsent();
        if (!prior || prior.policyVersion !== p.policyVersion) {
          const init = {};
          p.purposes.forEach((x) => { init[x.key] = x.required ? true : Boolean(x.default); });
          setChoices(init);
          setOpen(true);
        }
      })
      .catch(() => { /* if the policy can't load, never block the page */ });
    return () => { cancelled = true; };
  }, []);

  if (!open || !policy) return null;

  const persist = (purposes) => {
    const record = { purposes, policyVersion: policy.policyVersion, at: new Date().toISOString() };
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(record)); } catch { /* ignore */ }
    api.saveConsent({ anonId: anonId(), purposes }).catch(() => { /* best-effort */ });
    setOpen(false);
  };

  const acceptAll = () => { const all = {}; policy.purposes.forEach((p) => { all[p.key] = true; }); persist(all); };
  const essentialOnly = () => { const min = {}; policy.purposes.forEach((p) => { min[p.key] = Boolean(p.required); }); persist(min); };
  const saveCustom = () => persist({ ...choices });

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[min(96%,720px)] rounded-2xl border border-slate-200 bg-white/95 backdrop-blur shadow-2xl p-5"
        role="dialog"
        aria-label="Privacy and consent"
      >
        <h3 className="text-sm font-bold text-slate-900">Your privacy choices</h3>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          We use essential data to run Hospitra, and ask your consent for the rest under India's DPDP Act 2023.
          Read our <Link to="/privacy" className="text-primary-700 font-semibold hover:underline">Privacy Policy</Link> and{' '}
          <Link to="/terms" className="text-primary-700 font-semibold hover:underline">Terms</Link>.
        </p>

        {customize && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 max-h-56 overflow-y-auto">
            {policy.purposes.map((p) => (
              <label key={p.key} className="flex items-start gap-3 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(choices[p.key])}
                  disabled={p.required}
                  onChange={(e) => setChoices((c) => ({ ...c, [p.key]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 disabled:opacity-50"
                />
                <span>
                  <span className="font-semibold text-slate-800">{p.label}{p.required ? ' (required)' : ''}</span>
                  <span className="block text-slate-500">{p.description}</span>
                </span>
              </label>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {!customize ? (
            <button onClick={() => setCustomize(true)} className="mr-auto text-xs font-semibold text-slate-500 hover:text-slate-800">Customize</button>
          ) : (
            <button onClick={saveCustom} className="mr-auto rounded-full bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200">Save choices</button>
          )}
          <button onClick={essentialOnly} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Essential only</button>
          <button onClick={acceptAll} className="rounded-full bg-primary-700 px-5 py-2 text-xs font-bold text-white hover:bg-primary-800">Accept all</button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

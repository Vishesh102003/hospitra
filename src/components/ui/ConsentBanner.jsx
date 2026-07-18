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

// Friendly privacy illustration, recoloured to the Hospitra palette (navy ink + amber).
function PrivacyArt() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" height="46" width="65" aria-hidden="true">
      <path stroke="#1b2a4e" fill="#f8c558" d="M49.157 15.69L44.58.655l-12.422 1.96L21.044.654l-8.499 2.615-6.538 5.23-4.576 9.153v11.114l4.576 8.5 7.846 5.23 10.46 1.96 7.845-2.614 9.153 2.615 11.768-2.615 7.846-7.846 1.96-5.884.655-7.191-7.846-1.308-6.537-3.922z" />
      <path fill="#2d3876" d="M32.286 3.749c-6.94 3.65-11.69 11.053-11.69 19.591 0 8.137 4.313 15.242 10.724 19.052a20.513 20.513 0 01-8.723 1.937c-11.598 0-21-9.626-21-21.5 0-11.875 9.402-21.5 21-21.5 3.495 0 6.79.874 9.689 2.42z" clipRule="evenodd" fillRule="evenodd" />
      <path fill="#1b2a4e" d="M64.472 20.305a.954.954 0 00-1.172-.824 4.508 4.508 0 01-3.958-.934.953.953 0 00-1.076-.11c-.46.252-.977.383-1.502.382a3.154 3.154 0 01-2.97-2.11.954.954 0 00-.833-.634 4.54 4.54 0 01-4.205-4.507c.002-.23.022-.46.06-.687a.952.952 0 00-.213-.767 3.497 3.497 0 01-.614-3.5.953.953 0 00-.382-1.138 3.522 3.522 0 01-1.5-3.992.951.951 0 00-.762-1.227A22.611 22.611 0 0032.3 2.16 22.41 22.41 0 0022.657.001a22.654 22.654 0 109.648 43.15 22.644 22.644 0 0032.167-22.847zM22.657 43.4a20.746 20.746 0 110-41.493c2.566-.004 5.11.473 7.501 1.407a22.64 22.64 0 00.003 38.682 20.6 20.6 0 01-7.504 1.404zm19.286 0a20.746 20.746 0 112.131-41.384 5.417 5.417 0 001.918 4.635 5.346 5.346 0 00-.133 1.182A5.441 5.441 0 0046.879 11a5.804 5.804 0 00-.028.568 6.456 6.456 0 005.38 6.345 5.053 5.053 0 006.378 2.472 6.412 6.412 0 004.05 1.12 20.768 20.768 0 01-20.716 21.897z" />
      <path fill="#1b2a4e" d="M54.962 34.3a17.719 17.719 0 01-2.602 2.378.954.954 0 001.14 1.53 19.637 19.637 0 002.884-2.634.955.955 0 00-1.422-1.274z" />
      <path strokeWidth="1.8" stroke="#1b2a4e" fill="#47589f" d="M44.5 32.829c-.512 0-1.574.215-2 .5-.426.284-.342.263-.537.736a2.59 2.59 0 104.98.99c0-.686-.458-1.241-.943-1.726-.485-.486-.814-.5-1.5-.5zm-30.916-2.5c-.296 0-.912.134-1.159.311-.246.177-.197.164-.31.459a1.725 1.725 0 00-.086.932c.058.312.2.6.41.825.21.226.477.38.768.442.291.062.593.03.867-.092s.508-.329.673-.594a1.7 1.7 0 00.253-.896c0-.428-.266-.774-.547-1.076-.281-.302-.471-.31-.869-.311zm17.805-11.375c-.143-.492-.647-1.451-1.04-1.78-.392-.33-.348-.255-.857-.31a2.588 2.588 0 10.441 5.06c.66-.194 1.064-.788 1.395-1.39.33-.601.252-.92.06-1.58zm-22 2c-.143-.492-.647-1.451-1.04-1.78-.391-.33-.347-.255-.856-.31a2.589 2.589 0 10.44 5.06c.66-.194 1.064-.788 1.395-1.39.33-.601.252-.92.06-1.58zM38.112 7.329c-.395 0-1.216.179-1.545.415-.328.236-.263.218-.415.611-.151.393-.19.826-.114 1.243.078.417.268.8.548 1.1.28.301.636.506 1.024.59.388.082.79.04 1.155-.123.366-.163.678-.438.898-.792.22-.354.337-.77.337-1.195 0-.57-.354-1.031-.73-1.434-.374-.403-.628-.415-1.158-.415zm-19.123.703c.023-.296-.062-.92-.219-1.18-.157-.26-.148-.21-.432-.347a1.726 1.726 0 00-.922-.159 1.654 1.654 0 00-.856.344 1.471 1.471 0 00-.501.73c-.085.285-.077.589.023.872.1.282.287.532.538.718a1.7 1.7 0 00.873.323c.427.033.793-.204 1.116-.46.324-.256.347-.445.38-.841z" />
      <path fill="#1b2a4e" d="M15.027 15.605a.954.954 0 00-1.553 1.108l1.332 1.863a.955.955 0 001.705-.77.955.955 0 00-.153-.34l-1.331-1.861z" />
      <path fill="#1b2a4e" d="M43.31 23.21a.954.954 0 101.553-1.11l-1.266-1.772a.954.954 0 10-1.552 1.11l1.266 1.772z" />
      <path fill="#1b2a4e" d="M19.672 35.374a.954.954 0 00-.954.953v2.363a.954.954 0 001.907 0v-2.362a.954.954 0 00-.953-.954z" />
      <path fill="#1b2a4e" d="M33.129 29.18l-2.803 1.065a.953.953 0 00-.053 1.764.957.957 0 00.73.022l2.803-1.065a.953.953 0 00-.677-1.783v-.003zm24.373-3.628l-2.167.823a.956.956 0 00-.054 1.764.954.954 0 00.73.021l2.169-.823a.954.954 0 10-.678-1.784v-.001z" />
    </svg>
  );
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
        className="fixed bottom-5 right-5 z-[90] w-[min(94%,320px)]"
        role="dialog"
        aria-label="Privacy and consent"
      >
        <div className="relative rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/85 backdrop-blur-xl shadow-glass-lg">
          <div className="relative flex flex-col items-center px-6 pb-6 pt-9">
            <span className="relative mx-auto -mt-16 mb-7">
              <PrivacyArt />
            </span>

            <h5 className="mb-2 mr-auto text-sm font-semibold text-brand-ink">Your privacy is important to us</h5>

            <p className="mb-4 w-full text-justify text-sm text-slate-600">
              We use essential data to run Hospitra, and ask your consent for the rest under India&apos;s DPDP Act 2023.
              <br />
              For more information see our{' '}
              <Link to="/privacy" className="cursor-pointer font-semibold text-brand-azure-600 underline underline-offset-2 transition-colors hover:text-brand-ink">Privacy Policy</Link>
              {' '}&amp;{' '}
              <Link to="/terms" className="cursor-pointer font-semibold text-brand-azure-600 underline underline-offset-2 transition-colors hover:text-brand-ink">Terms</Link>.
            </p>

            {customize && (
              <div className="mb-4 max-h-44 w-full space-y-2 overflow-y-auto border-t border-slate-100 pt-3">
                {policy.purposes.map((p) => (
                  <label key={p.key} className="flex items-start gap-3 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(choices[p.key])}
                      disabled={p.required}
                      onChange={(e) => setChoices((c) => ({ ...c, [p.key]: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-amber-500 disabled:opacity-50"
                    />
                    <span>
                      <span className="font-semibold text-slate-800">{p.label}{p.required ? ' (required)' : ''}</span>
                      <span className="block text-slate-500">{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            {!customize ? (
              <>
                <button
                  onClick={() => setCustomize(true)}
                  className="mb-2 mr-auto cursor-pointer text-sm font-semibold text-slate-600 underline-offset-2 transition-colors hover:text-brand-ink hover:underline"
                >
                  More Options
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="absolute bottom-6 right-6 w-max cursor-pointer rounded-lg bg-brand-amber-300 px-8 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-ink hover:text-brand-amber-300"
                >
                  Accept
                </button>
              </>
            ) : (
              <div className="flex w-full flex-wrap items-center justify-end gap-2">
                <button
                  onClick={essentialOnly}
                  className="mr-auto cursor-pointer text-sm font-semibold text-slate-500 transition-colors hover:text-brand-ink"
                >
                  Essential only
                </button>
                <button
                  onClick={saveCustom}
                  className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Save
                </button>
                <button
                  onClick={acceptAll}
                  className="cursor-pointer rounded-lg bg-brand-amber-300 px-5 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-ink hover:text-brand-amber-300"
                >
                  Accept all
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

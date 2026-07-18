import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

// Promise-based confirm/prompt dialog (a small SweetAlert-style replacement for
// window.confirm / window.prompt). Mount <ConfirmProvider> once near the app
// root, then anywhere:
//   const confirm = useConfirm();
//   if (!(await confirm({ title, message }))) return;            // confirm → boolean
//   const reason = await confirm({ input: true, title, ... });   // prompt  → string | null
//
// Options: { title, message, confirmText, cancelText, tone:'default'|'danger',
//   input:boolean, inputLabel, inputPlaceholder, required:boolean, minLength:number, defaultValue }
// It's portaled to <body> at a high z-index so it floats above the navbar and
// any full-screen console.

const ConfirmContext = createContext(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmContext);

const ICONS = {
  danger: 'M12 9v4m0 4h.01M10.29 3.86l-8.48 14.7A2 2 0 003.53 21h16.94a2 2 0 001.72-2.44L13.71 3.86a2 2 0 00-3.42 0z',
  default: 'M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
};

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null); // { opts, resolve }
  const [value, setValue] = useState('');

  const confirm = useCallback(
    (opts = {}) =>
      new Promise((resolve) => {
        setValue(opts.defaultValue || '');
        setDialog({ opts, resolve });
      }),
    [],
  );

  const o = dialog?.opts || {};
  const isInput = Boolean(o.input);
  const tone = o.tone === 'danger' ? 'danger' : 'default';
  const valid = !isInput || !o.required || value.trim().length >= (o.minLength || 1);

  const finish = (result) => {
    if (dialog) dialog.resolve(result);
    setDialog(null);
  };
  const onConfirm = () => {
    if (isInput) {
      if (!valid) return;
      finish(value);
    } else {
      finish(true);
    }
  };
  const onCancel = () => finish(isInput ? null : false);

  // Esc cancels; Enter confirms (confirm-only — in a textarea Enter is a newline).
  useEffect(() => {
    if (!dialog) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      else if (e.key === 'Enter' && !isInput) { e.preventDefault(); onConfirm(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, value, isInput, valid]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {createPortal(
        <AnimatePresence>
          {dialog && (
            <motion.div
              className="fixed inset-0 z-[80] flex items-center justify-center p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="absolute inset-0 bg-[rgba(11,18,38,0.55)] backdrop-blur-sm" onClick={onCancel} aria-hidden />
              <motion.div
                role="dialog"
                aria-modal="true"
                initial={{ scale: 0.95, y: 12, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.96, y: 8, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className="relative w-full max-w-md rounded-3xl border border-white/70 bg-white/90 backdrop-blur-2xl p-6 shadow-glass-lg"
              >
                <div className="flex items-start gap-4">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone === 'danger' ? 'bg-rose-100 text-rose-600' : 'bg-primary-100 text-primary-500'}`}>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                      <path d={ICONS[tone]} />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    {o.title && <h2 className="font-serif text-lg font-bold text-slate-900">{o.title}</h2>}
                    {o.message && <p className="mt-1 text-sm text-slate-600">{o.message}</p>}
                    {isInput && (
                      <div className="mt-3">
                        {o.inputLabel && <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">{o.inputLabel}</label>}
                        <textarea
                          autoFocus
                          rows={3}
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                          placeholder={o.inputPlaceholder || ''}
                          className="w-full resize-none rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-3">
                  <button onClick={onCancel} className="rounded-full border border-white/70 ring-1 ring-slate-200/60 bg-white/70 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-white">
                    {o.cancelText || 'Cancel'}
                  </button>
                  <button
                    onClick={onConfirm}
                    disabled={!valid}
                    autoFocus={!isInput}
                    className={`rounded-full px-5 py-2 text-sm font-bold text-white disabled:opacity-50 ${tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-gradient-to-br from-primary-700 to-primary-500 shadow-glow-aqua hover:from-primary-800 hover:to-primary-500'}`}
                  >
                    {o.confirmText || 'Confirm'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </ConfirmContext.Provider>
  );
}

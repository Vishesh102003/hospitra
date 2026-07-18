import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

// App-wide toast. Portaled to <body> so it ALWAYS floats above the fixed navbar
// (z-50) and any page-level stacking context (a child can't escape its parent's
// stacking context, which is why in-page toasts were rendering BEHIND the navbar).
// Accepts `toast` as { msg, kind } or a plain string (treated as info).
const ICONS = {
  success: 'M5 13l4 4L19 7',
  error: 'M6 18L18 6M6 6l12 12',
  info: 'M12 8h.01M11 12h1v4',
};
const SWATCH = {
  success: 'bg-mint-100 text-mint-600',
  error: 'bg-rose-100 text-rose-600',
  info: 'bg-primary-100 text-primary-500',
};

export default function Toast({ toast }) {
  const norm = typeof toast === 'string' ? (toast ? { msg: toast, kind: 'info' } : null) : toast;
  return createPortal(
    <AnimatePresence>
      {norm && norm.msg && (
        <motion.div
          key="app-toast"
          role="status"
          aria-live="polite"
          initial={{ x: -32, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -32, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="fixed bottom-6 left-6 z-[80] flex max-w-sm items-center gap-3 rounded-2xl bg-white/85 backdrop-blur-xl border border-white/60 px-4 py-3 shadow-glass-lg ring-1 ring-slate-200/60"
        >
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${SWATCH[norm.kind] || SWATCH.info}`}>
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d={ICONS[norm.kind] || ICONS.info} />
            </svg>
          </span>
          <p className="pr-1 text-sm font-semibold text-slate-800">{norm.msg}</p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

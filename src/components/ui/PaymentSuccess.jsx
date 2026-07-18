import { useEffect } from 'react';

// Full-screen payment-success overlay with an animated card-swipe / POS
// graphic (Uiverse-inspired, re-themed to Hospitra primary colors). The
// animation auto-plays on mount; Esc, backdrop click, or Done dismisses.
export default function PaymentSuccess({ amountLabel, message = 'Payment successful', reference, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(11,18,38,0.55)] backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-label="Payment successful"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white/90 backdrop-blur-2xl border border-white/60 shadow-glass-lg p-6 pt-8 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="hp-pay" aria-hidden="true">
          <div className="hp-pay-left">
            <div className="hp-pay-card">
              <div className="hp-pay-card-line" />
              <div className="hp-pay-buttons" />
            </div>
            <div className="hp-pay-post">
              <div className="hp-pay-post-line" />
              <div className="hp-pay-screen"><span className="hp-pay-rupee">₹</span></div>
              <div className="hp-pay-numbers" />
              <div className="hp-pay-numbers-line2" />
            </div>
          </div>
        </div>
        <h3 className="mt-6 text-xl font-bold text-slate-900">{message}</h3>
        {amountLabel && <p className="mt-1 text-2xl font-black text-mint-700">{amountLabel}</p>}
        {reference && <p className="mt-1 text-xs font-semibold text-slate-400">Ref {reference}</p>}
        <button
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-gradient-to-br from-primary-600 to-primary-500 py-2.5 text-sm font-bold text-white transition-colors hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua"
        >
          Done
        </button>
      </div>
    </div>
  );
}

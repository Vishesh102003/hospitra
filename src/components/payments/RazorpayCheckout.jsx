import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import PaymentSuccess from '../ui/PaymentSuccess';

// Razorpay checkout button — DARK until the public PAYMENT_ENABLED flag is on.
// Renders nothing by default; when enabled it lazy-loads checkout.js, creates a
// server order, and opens the gateway. The whole online-payment surface stays
// invisible until ops flips the flag + sets RAZORPAY_* env (see build tracker).
export default function RazorpayCheckout({ bookingId, amountLabel, onSuccess }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [paid, setPaid] = useState(false); // shows the success overlay; onSuccess fires on dismiss

  useEffect(() => {
    let cancelled = false;
    api.getPublicFlags()
      .then((f) => { if (!cancelled) setEnabled(Boolean(f?.PAYMENT_ENABLED)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (!enabled) return null; // dark by default

  const loadScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const order = await api.createPaymentOrder({ bookingId });
      const loaded = await loadScript();
      if (!loaded || !window.Razorpay) throw new Error('Could not load the payment gateway.');
      const rzp = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Hospitra',
        description: 'Booking payment',
        handler: () => { setPaid(true); },
      });
      rzp.open();
    } catch (e) {
      setError(e?.message || 'Payment could not be started.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {paid && (
        <PaymentSuccess
          amountLabel={amountLabel}
          reference={bookingId}
          onClose={() => { setPaid(false); onSuccess?.('Payment received.'); }}
        />
      )}
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold px-5 py-2 text-sm transition-colors"
      >
        {busy ? 'Opening…' : `Pay${amountLabel ? ` ${amountLabel}` : ''} securely`}
      </button>
      {error && <p className="mt-1 text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}

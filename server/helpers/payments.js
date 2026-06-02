// Razorpay payment helpers. The payment surface ships DARK behind the
// PAYMENT_ENABLED flag; this module is the boundary to the gateway.
//
// DURABILITY NOTE: payment writes must NOT rely on the debounced write-through
// proxy (touch()). Route handlers use persistItem() (immediate per-document
// flush) for every payment/order mutation so a crash can't drop a captured
// payment. When the real integration lands, prefer a direct Mongo write with
// explicit write-concern + an idempotency_keys collection.
import crypto from 'crypto';

export function paymentsConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

// HMAC-SHA256 over the RAW request body, compared timing-safely against the
// x-razorpay-signature header. False on any missing input or mismatch.
export function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !rawBody || !signature) return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// STUB order creation. The real integration calls the Razorpay Orders API
// (`new Razorpay({ key_id, key_secret }).orders.create(...)`), wired when
// PAYMENT_ENABLED is activated and RAZORPAY_* env is set. Until then this
// deterministic stub keeps the surface testable offline.
export function createOrderStub({ amount, currency = 'INR', receipt }) {
  return {
    id: `order_stub_${receipt || Date.now().toString(36)}`,
    amount, // paise
    currency,
    receipt: receipt || null,
    status: 'created',
    stub: true,
  };
}

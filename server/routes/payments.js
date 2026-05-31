// Razorpay payment surface — built DARK behind PAYMENT_ENABLED.
//
// • POST /payments/order   — auth; 503 until the flag is on; idempotent per booking
// • POST /payments/webhook — Razorpay → Hospitra; authenticated by HMAC signature
//   (NOT a session), verified over the raw body BEFORE any state mutation; idempotent
//
// Activation: flip PAYMENT_ENABLED, set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET /
// RAZORPAY_WEBHOOK_SECRET, replace createOrderStub() with the real Orders API
// call, and (recommended) exempt the webhook from the user rate limiter +
// settle via Razorpay Route so funds never pool with Hospitra (RBI PA carve-out).
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { validate } from '../middleware/validate.js';
import { auth, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { featureFlags, paymentOrders, paymentEvents, bookings } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { flagEnabled } from '../helpers/flags.js';
import { paymentsConfigured, verifyWebhookSignature, createOrderStub } from '../helpers/payments.js';
import { captureException } from '../observability.js';
import { recordAudit } from '../helpers/audit.js';

const router = Router();

const paymentsEnabled = () => flagEnabled('PAYMENT_ENABLED', featureFlags);

router.post('/payments/order', auth,
  [body('bookingId').isString().trim().notEmpty().withMessage('bookingId required.')],
  validate,
  async (req, res) => {
    if (!paymentsEnabled()) return res.status(503).json({ success: false, message: 'Online payments are not enabled yet.' });
    if (!paymentsConfigured()) return res.status(503).json({ success: false, message: 'Payment gateway is not configured.' });

    const booking = bookings.find((b) => b.id === req.body.bookingId || b.bookingId === req.body.bookingId);
    if (!booking || booking.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });

    // Idempotent: reuse an existing open order for this booking.
    let order = paymentOrders.find((o) => o.bookingId === booking.id && o.status === 'created');
    if (!order) {
      const amountPaise = Math.round((booking.amount || 0) * 100);
      const rp = createOrderStub({ amount: amountPaise, currency: 'INR', receipt: booking.bookingId });
      order = {
        id: id('payorder'),
        bookingId: booking.id,
        userId: req.user.id,
        gatewayOrderId: rp.id,
        amount: amountPaise,
        currency: 'INR',
        status: 'created',
        createdAt: now(),
      };
      paymentOrders.unshift(order);
      await persistItem('paymentOrders', order); // durable before 200 (financial record)
      recordAudit({ actorId: req.user.id, action: 'payment.order_create', entity: 'paymentOrder', entityId: order.id });
    }
    ok(res, { orderId: order.gatewayOrderId, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID || null }, 'Order created.', 201);
  }
);

router.post('/payments/webhook', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ success: false, message: 'Payment webhook not configured.' });
  if (!req.rawBody || !req.rawBody.length) {
    return res.status(400).json({ success: false, message: 'Missing request body.' });
  }
  // Verify BEFORE touching any state. Forged events can never mutate a booking.
  if (!verifyWebhookSignature(req.rawBody, req.headers['x-razorpay-signature'])) {
    // Log + Sentry: a sustained run of these usually means webhook-secret drift
    // after a rotation, which would otherwise fail silently for hours.
    console.error('[payments:webhook] signature verification failed');
    try { captureException(new Error('Razorpay webhook signature verification failed'), { kind: 'payment.webhook.badsig' }); } catch { /* ignore */ }
    return res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
  }
  // Signature valid. If payments are off, acknowledge without processing.
  if (!paymentsEnabled()) return ok(res, { ignored: true }, 'Acknowledged (payments disabled).');

  const event = req.body || {};
  const eventId = event.id || event?.payload?.payment?.entity?.id || null;
  if (eventId) {
    if (paymentEvents.find((e) => e.eventId === eventId)) return ok(res, { duplicate: true }, 'Already processed.');
    paymentEvents.unshift({ id: id('payevt'), eventId, type: event.event || null, at: now() });
    if (paymentEvents.length > 5000) paymentEvents.splice(5000);
  }

  if (event.event === 'payment.captured') {
    const orderId = event?.payload?.payment?.entity?.order_id;
    const order = orderId && paymentOrders.find((o) => o.gatewayOrderId === orderId);
    if (order) {
      order.status = 'paid';
      order.paidAt = now();
      await persistItem('paymentOrders', order); // awaited — money write must land before 200
      const booking = bookings.find((b) => b.id === order.bookingId);
      if (booking) { booking.paymentStatus = 'paid'; booking.updatedAt = now(); await persistItem('bookings', booking); }
      recordAudit({ actorId: null, action: 'payment.captured', entity: 'paymentOrder', entityId: order.id });
    }
  }
  ok(res, { received: true }, 'Webhook processed.');
});

export default router;

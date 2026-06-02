// DPDP Act 2023 §11 — data portability + erasure.
// Soft-delete with 30-day grace; the actual purge is scheduled in helpers/jobs.js.
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { validate } from '../middleware/validate.js';
import { auth, optionalAuth, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import {
  bookings, reports, invoices, reviews, notifications, disputes,
  subscriptions, emergencyRequests, chatThreads, chatMessages, dpdpDeletionRequests,
  consents, featureFlags, insurancePolicies, paymentOrders,
} from '../state/index.js';
import { maskPolicyNumber } from '../helpers/insurance.js';
import { id, now } from '../helpers/ids.js';
import { publicUser, enrichBooking } from '../helpers/enrichers.js';
import { addNotification } from '../helpers/notifications.js';
import { dpdpDeleteSchema } from '../schemas/user/index.js';
import { flagEnabled } from '../helpers/flags.js';
import { recordAudit } from '../helpers/audit.js';
import {
  POLICY_VERSION, CONSENT_PURPOSES, RETENTION_SCHEDULE, defaultConsent, normalizeConsent,
} from '../helpers/dpdp.js';

const router = Router();

// ── DPDP consent (§6) + retention notice (§8) ───────────────────────────
// GET /dpdp/policy — public: drives the consent banner + privacy page.
router.get('/dpdp/policy', (req, res) => {
  ok(res, {
    policyVersion: POLICY_VERSION,
    purposes: CONSENT_PURPOSES,
    retentionSchedule: RETENTION_SCHEDULE,
    enforced: flagEnabled('DPDP_CONSENT_ENFORCED', featureFlags),
    interim: true, // copy pending counsel ratification
  });
});

// POST /dpdp/consent — record a consent decision. Works for anonymous (first
// visit, via anonId) and signed-in users. Nothing sensitive is stored beyond
// the purpose map + policy version (proof-of-consent).
const consentSchema = [
  body('purposes').optional().isObject().withMessage('purposes must be an object.'),
  body('anonId').optional().isString().isLength({ max: 64 }),
];
router.post('/dpdp/consent', optionalAuth, consentSchema, validate, async (req, res) => {
  const subjectId = req.user ? req.user.id : `anon:${String(req.body.anonId || '').trim().slice(0, 64)}`;
  if (subjectId === 'anon:') return res.status(400).json({ success: false, message: 'anonId or authentication required.' });
  const purposes = normalizeConsent(req.body.purposes || {});
  let record = consents.find((c) => c.subjectId === subjectId);
  if (!record) {
    record = { id: id('consent'), subjectId, userId: req.user ? req.user.id : null, purposes, policyVersion: POLICY_VERSION, createdAt: now(), updatedAt: now() };
    consents.unshift(record);
  } else {
    record.purposes = purposes;
    record.policyVersion = POLICY_VERSION;
    if (req.user) record.userId = req.user.id;
    record.updatedAt = now();
  }
  await persistItem('consents', record); // durable on BOTH create + update before 200 (proof-of-consent)
  recordAudit({ actorId: req.user ? req.user.id : null, action: 'consent.record', entity: 'consent', entityId: record.subjectId });
  ok(res, { subjectId: record.subjectId, purposes: record.purposes, policyVersion: record.policyVersion }, 'Consent recorded.', 201);
});

// GET /dpdp/consent — authenticated: the caller's latest consent (or defaults).
router.get('/dpdp/consent', auth, (req, res) => {
  const record = consents.find((c) => c.userId === req.user.id || c.subjectId === req.user.id);
  ok(res, record
    ? { purposes: record.purposes, policyVersion: record.policyVersion, updatedAt: record.updatedAt }
    : { purposes: defaultConsent(), policyVersion: POLICY_VERSION, updatedAt: null });
});

// GET /user/data-export — streams a JSON attachment with the full graph.
router.get('/user/data-export', auth, (req, res) => {
  const userId = req.user.id;
  const safeUser = publicUser(req.user);
  const myBookings    = bookings.filter((b) => b.userId === userId).map(enrichBooking);
  const myReports     = reports.filter((r) => r.userId === userId);
  const myInvoices    = invoices.filter((i) => i.userId === userId);
  const myReviews     = reviews.filter((r) => r.userId === userId);
  const myNotifications = notifications.filter((n) => n.userId === userId);
  const myDisputes    = disputes.filter((d) => d.userId === userId);
  const mySubscriptions = subscriptions.filter((s) => s.userId === userId);
  const myEmergency   = emergencyRequests.filter((e) => {
    const phone = String(e.contactPhone || '').replace(/\D/g, '').slice(-10);
    const userPhone = String(req.user.phone || '').replace(/\D/g, '').slice(-10);
    return phone && userPhone && phone === userPhone;
  });
  const myChatThreads = chatThreads.filter((t) => t.userId === userId);
  const myChatMessages = chatMessages.filter((m) => myChatThreads.some((t) => t.id === m.threadId));

  const payload = {
    exportedAt: now(),
    exportFormat: 'hospitra-dpdp-v1',
    dataPrincipal: {
      legalName: safeUser.name,
      email: safeUser.email,
      phone: safeUser.phone,
      role: safeUser.role,
      createdAt: safeUser.createdAt,
      family: safeUser.family || [],
      companyCode: safeUser.corporateCode || null,
    },
    bookings: myBookings,
    medicalReports: myReports,
    invoices: myInvoices,
    reviews: myReviews,
    notifications: myNotifications,
    disputes: myDisputes,
    subscriptions: mySubscriptions,
    emergencyRequests: myEmergency,
    chatThreads: myChatThreads,
    chatMessages: myChatMessages,
    insurancePolicies: insurancePolicies.filter((p) => p.userId === userId).map((p) => ({ id: p.id, insurer: p.insurer, policyNumber: maskPolicyNumber(p.policyNumber), documentRef: p.documentRef || null, createdAt: p.createdAt })),
    paymentOrders: paymentOrders.filter((o) => o.userId === userId),
    consents: consents.filter((c) => c.userId === userId).map((c) => ({ purposes: c.purposes, policyVersion: c.policyVersion, updatedAt: c.updatedAt })),
    rights: {
      portability: 'You have a copy of all personal data Hospitra holds about you above.',
      erasure: 'To erase your account, call DELETE /api/marketplace/user/account. A 30-day grace period applies.',
      grievance: 'Contact privacy@hospitra.com or call +91-7676082181 to raise a DPDP grievance.',
      retentionNotice: 'Anonymised financial records may be retained for up to 8 years to comply with India\'s tax (Income Tax Act, 1961) and medical-records retention rules.',
    },
  };

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="hospitra-data-export-${userId}-${Date.now()}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

// DELETE /user/account — schedule a 30-day deletion. Idempotent.
router.delete('/user/account', auth, dpdpDeleteSchema, validate, async (req, res) => {
  let request = dpdpDeletionRequests.find((d) => d.userId === req.user.id && d.status === 'scheduled');
  if (!request) {
    const purgeAt = new Date(); purgeAt.setDate(purgeAt.getDate() + 30);
    request = {
      id: id('dpdp'),
      userId: req.user.id,
      email: req.user.email,
      phone: req.user.phone,
      requestedAt: now(),
      scheduledPurgeAt: purgeAt.toISOString(),
      status: 'scheduled',
      reason: String(req.body.reason || '').slice(0, 500) || null,
    };
    dpdpDeletionRequests.unshift(request);
  }
  req.user.pendingDeletion = true;
  req.user.deletionScheduledAt = request.scheduledPurgeAt;
  await persistItem('users', req.user);
  addNotification(req.user.id, 'Account deletion scheduled', `Your data will be permanently erased on ${request.scheduledPurgeAt.slice(0, 10)}. Sign in and cancel anytime before then.`, 'Email');
  ok(res, request, 'Deletion scheduled. Your account will be permanently removed in 30 days.');
});

// POST /user/account/cancel-deletion — user changes their mind.
router.post('/user/account/cancel-deletion', auth, async (req, res) => {
  const request = dpdpDeletionRequests.find((d) => d.userId === req.user.id && d.status === 'scheduled');
  if (!request) return res.status(404).json({ success: false, message: 'No pending deletion request found.' });
  request.status = 'cancelled';
  request.cancelledAt = now();
  await persistItem('dpdpDeletionRequests', request);
  req.user.pendingDeletion = false;
  req.user.deletionScheduledAt = null;
  await persistItem('users', req.user);
  addNotification(req.user.id, 'Deletion cancelled', 'Welcome back — your account deletion request has been cancelled.', 'Email');
  ok(res, request, 'Deletion request cancelled.');
});

export default router;

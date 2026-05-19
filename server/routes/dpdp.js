// DPDP Act 2023 §11 — data portability + erasure.
// Soft-delete with 30-day grace; the actual purge is scheduled in helpers/jobs.js.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import {
  bookings, reports, invoices, reviews, notifications, disputes,
  subscriptions, emergencyRequests, chatThreads, chatMessages, dpdpDeletionRequests,
} from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { publicUser, enrichBooking } from '../helpers/enrichers.js';
import { addNotification } from '../helpers/notifications.js';
import { dpdpDeleteSchema } from '../schemas/user/index.js';

const router = Router();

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
router.delete('/user/account', auth, dpdpDeleteSchema, validate, (req, res) => {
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
  persistItem('users', req.user);
  addNotification(req.user.id, 'Account deletion scheduled', `Your data will be permanently erased on ${request.scheduledPurgeAt.slice(0, 10)}. Sign in and cancel anytime before then.`, 'Email');
  ok(res, request, 'Deletion scheduled. Your account will be permanently removed in 30 days.');
});

// POST /user/account/cancel-deletion — user changes their mind.
router.post('/user/account/cancel-deletion', auth, (req, res) => {
  const request = dpdpDeletionRequests.find((d) => d.userId === req.user.id && d.status === 'scheduled');
  if (!request) return res.status(404).json({ success: false, message: 'No pending deletion request found.' });
  request.status = 'cancelled';
  request.cancelledAt = now();
  persistItem('dpdpDeletionRequests', request);
  req.user.pendingDeletion = false;
  req.user.deletionScheduledAt = null;
  persistItem('users', req.user);
  addNotification(req.user.id, 'Deletion cancelled', 'Welcome back — your account deletion request has been cancelled.', 'Email');
  ok(res, request, 'Deletion request cancelled.');
});

export default router;

// Background jobs that run on server boot.
//
// - reminderTick:     queues 24h-before WhatsApp reminders for upcoming bookings.
// - renewSubscriptions: monthly billing job, hourly check.
// - purgeExpiredDeletions: DPDP §11 — anonymise + hard-delete PII after the
//   30-day grace window. Runs hourly.
//
// Each export `init*()` wires its own setInterval. `initJobs()` calls them all
// — server/index.js invokes it on boot.

import {
  bookings, providers, users, subscriptions, dpdpDeletionRequests,
  reports, notifications, reviews, chatMessages, chatThreads,
  insurancePolicies, paymentOrders, consents,
} from '../state/index.js';
import { persistItem } from '../db/store.js';
import { addNotification } from './notifications.js';
import { id, now, subscriptionNumber } from './ids.js';

// All background timer ids, so graceful shutdown can cancel them (otherwise a
// timer could fire mid-flush and write after Mongo has disconnected).
const jobTimers = [];

// ─── Reminders: 24 h before any pending/confirmed booking ──────────────
const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
// Track which bookings we've already pinged so we don't double-send.
// IMPORTANT: we evict entries as soon as the booking is no longer eligible
// (cancelled / completed / rejected, or its date has passed). Otherwise this
// Set grows unbounded over months of operation — was a real memory leak.
const remindedBookings = new Set();

export function reminderTick() {
  const target = Date.now() + REMINDER_WINDOW_MS;
  const liveIds = new Set();
  bookings.forEach((item) => {
    const eligible = ['pending', 'confirmed'].includes(item.status) && item.date;
    if (eligible) liveIds.add(item.id);

    if (remindedBookings.has(item.id)) return;
    if (!eligible) return;
    const ts = Date.parse(`${item.date}T09:00:00`);
    if (Number.isNaN(ts)) return;
    if (ts <= target && ts > Date.now()) {
      const provider = providers.find((p) => p.id === item.providerId);
      addNotification(
        item.userId,
        'Appointment reminder',
        `Reminder: ${provider?.name || 'your appointment'} on ${item.date} ${item.slot ? 'at ' + item.slot : ''}.`,
        'WhatsApp',
      );
      if (provider?.ownerUserId) {
        addNotification(provider.ownerUserId, 'Upcoming appointment', `Reminder for booking ${item.bookingId} tomorrow.`, 'Dashboard');
      }
      remindedBookings.add(item.id);
    }
  });
  // Evict reminded-IDs that no longer point to an eligible booking. Keeps the
  // Set bounded by the number of currently-upcoming bookings.
  for (const seen of remindedBookings) {
    if (!liveIds.has(seen)) remindedBookings.delete(seen);
  }
}

export function initReminders() {
  jobTimers.push(setInterval(reminderTick, 60 * 1000));
  jobTimers.push(setTimeout(reminderTick, 2000));
}

// ─── Subscription renewal — hourly ─────────────────────────────────────
export function renewSubscriptions() {
  const today = Date.now();
  subscriptions.forEach((sub) => {
    if (sub.status !== 'active') return;
    if (Date.parse(sub.renewsAt) > today) return;
    if (sub.cancelAtPeriodEnd) {
      sub.status = 'expired';
      persistItem('subscriptions', sub);
      addNotification(sub.userId, 'Subscription ended', `${sub.planName} ended. Re-subscribe anytime.`, 'Email');
    } else {
      const next = new Date(sub.renewsAt); next.setMonth(next.getMonth() + 1);
      sub.renewsAt = next.toISOString();
      sub.invoices.unshift({ id: id('subinv'), invoiceNumber: `INVSUB-${Date.now().toString(36)}`, amount: sub.priceMonthly, paidAt: now(), method: sub.paymentMethod, status: 'paid' });
      persistItem('subscriptions', sub);
      addNotification(sub.userId, 'Subscription renewed', `₹${sub.priceMonthly} charged. Next renewal ${next.toDateString()}.`, 'Email');
    }
  });
}

export function initSubscriptionRenewal() {
  jobTimers.push(setInterval(renewSubscriptions, 60 * 60 * 1000));
}

// ─── DPDP purge — daily anonymisation after 30-day grace ───────────────
export function purgeExpiredDeletions() {
  const nowMs = Date.now();
  for (const req of [...dpdpDeletionRequests]) {
    if (req.status !== 'scheduled') continue;
    if (Date.parse(req.scheduledPurgeAt) > nowMs) continue;
    const u = users.find((x) => x.id === req.userId);
    if (!u) {
      req.status = 'purged';
      req.purgedAt = now();
      persistItem('dpdpDeletionRequests', req);
      continue;
    }
    const suffix = id('deleted');
    u.name = `Deleted user (${suffix})`;
    u.email = `${suffix}@purged.hospitra.local`;
    u.phone = '';
    u.family = [];
    u.password = `deleted-${Date.now()}`;
    u.deletedAt = now();
    u.pendingDeletion = false;
    persistItem('users', u);
    for (const b of bookings) {
      if (b.userId === u.id) {
        b.patient = { name: 'Anonymised', phone: '', email: '' };
        persistItem('bookings', b);
      }
    }
    [...reports].forEach((r) => { if (r.userId === u.id) reports.splice(reports.indexOf(r), 1); });
    [...notifications].forEach((n) => { if (n.userId === u.id) notifications.splice(notifications.indexOf(n), 1); });
    [...reviews].forEach((r) => { if (r.userId === u.id) reviews.splice(reviews.indexOf(r), 1); });
    [...chatMessages].forEach((m) => { if (m.authorId === u.id) chatMessages.splice(chatMessages.indexOf(m), 1); });
    [...chatThreads].forEach((t) => { if (t.userId === u.id) chatThreads.splice(chatThreads.indexOf(t), 1); });
    // DPDP §11 erasure must reach the new PHI/financial/consent stores too.
    [...insurancePolicies].forEach((p) => { if (p.userId === u.id) insurancePolicies.splice(insurancePolicies.indexOf(p), 1); });
    [...paymentOrders].forEach((o) => { if (o.userId === u.id) paymentOrders.splice(paymentOrders.indexOf(o), 1); });
    [...consents].forEach((c) => { if (c.userId === u.id) consents.splice(consents.indexOf(c), 1); });
    // TODO: anonymous consents (subjectId 'anon:...') aren't tied to a user — they need a separate time-based retention job.
    req.status = 'purged';
    req.purgedAt = now();
    persistItem('dpdpDeletionRequests', req);
    console.log(`[dpdp] purged user ${u.id} (scheduled at ${req.scheduledPurgeAt})`);
  }
}

export function initPurgeJob() {
  jobTimers.push(setTimeout(purgeExpiredDeletions, 30_000));
  jobTimers.push(setInterval(purgeExpiredDeletions, 60 * 60 * 1000));
}

// ─── Single entry point ────────────────────────────────────────────────
export function initJobs() {
  initReminders();
  initSubscriptionRenewal();
  initPurgeJob();
}

// Cancel all background timers — called on graceful shutdown BEFORE flushAll()
// so no job fires (and writes) after Mongo has disconnected.
export function stopJobs() {
  for (const t of jobTimers) { clearInterval(t); clearTimeout(t); }
  jobTimers.length = 0;
}

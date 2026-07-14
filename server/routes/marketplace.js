// ⚠️ This file is being migrated to per-feature route files (see docs/ARCHITECTURE.md).
// Today it still owns ~100 route handlers, but the data layer (state/), helpers,
// schemas, and middleware are now properly extracted — see imports below.
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { dispatch as dispatchNotification } from '../utils/notify.js';
import { touch, persistItem } from '../db/store.js';
import { upload, privateUpload, publicUrl, privateFilePath, deletePrivateFile } from '../utils/upload.js';
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';

// State (data layer — TeleOpd-style models)
import {
  providers, services, users, bookings, reports, notifications,
  partnerLeads, corporateRequests, emergencyRequests, promotions,
  invoices, reviews, corporateCompanies, disputes, subscriptions,
  ads, adClicks, healthCamps, kycDocuments, chatThreads, chatMessages,
  dpdpDeletionRequests, b2bPipelines, featureFlags,
  packages, universalPackages, paymentOrders,
  service, slotTemplates, platformConfigs,
} from '../state/index.js';

// Helpers (pure functions — TeleOpd-style controllers' shared logic)
import { id, now, bookingCode, packageBookingCode, otpCode, familyId, sosCase, disputeCase, subscriptionNumber, adNumber, campNumber, pipelineNumber, employeeInviteCode } from '../helpers/ids.js';
import { normalizePhone } from '../helpers/phone.js';
import {
  SUBSCRIPTION_PLANS, AD_PLACEMENTS,
  REQUIRED_KYC, KYC_DOC_TYPES,
  B2B_STATUSES, B2B_SERVICE_TYPES,
  VALID_RELATIONS, BLOOD_GROUPS, SLOT_REGEX,
  PLATFORM_COMMISSION_RATE,
} from '../helpers/constants.js';
import { publicUser, publicDoctor, enrichProvider, enrichBooking, providerServices, sections, dashboardPathFor, withDailySlots } from '../helpers/enrichers.js';
import { recordAudit } from '../helpers/audit.js';
import { flagEnabled } from '../helpers/flags.js';
import { addNotification } from '../helpers/notifications.js';
import { buildInvoice, recomputeProviderRating } from '../helpers/invoice.js';
import { resolveActingProvider } from '../helpers/providerLookup.js';
import { paginate } from '../helpers/paginate.js';
import { generateDoctorSlots, sanitizeWindows, labelToMinutes, masterGridForScope, istNow } from '../helpers/slots.js';
import { haversineKm } from '../helpers/geo.js';

const router = Router();

// Sensible default bookable slots for a freshly-created service (every 1h,
// 09:00–17:00 with a lunch gap). Providers refine these per service from the
// Availability tab. Must match SLOT_REGEX ("HH:MM AM/PM").
const DEFAULT_SERVICE_SLOTS = ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'];
// A slot stays occupied from request through service delivery. In particular,
// checking a patient in must never make the slot appear bookable again.
const ACTIVE_BOOKING_STATUSES = new Set(['pending', 'confirmed', 'checked_in', 'in_progress']);
const PACKAGE_FALLBACK_SLOTS = ['08:00 AM', '10:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM'];
const pendingPrivateUploads = new Map();
const REPORT_FILE_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

function registerPrivateUpload(req, file) {
  pendingPrivateUploads.set(file.filename, req.user.id);
  const expiry = setTimeout(() => {
    if (pendingPrivateUploads.get(file.filename) === req.user.id) {
      pendingPrivateUploads.delete(file.filename);
      deletePrivateFile(file.filename);
    }
  }, 15 * 60 * 1000);
  expiry.unref?.();
}

function claimPrivateUpload(req, storageKey) {
  if (!storageKey) return true;
  if (pendingPrivateUploads.get(storageKey) !== req.user.id) return false;
  pendingPrivateUploads.delete(storageKey);
  return true;
}

function providerPackageSlotUnavailable(provider, date, slot) {
  const blocked = (provider?.blockedSlots || []).some((b) => b.date === date && b.slot === slot && !b.doctorId);
  const clash = bookings.some((b) => b.providerId === provider?.id && b.date === date && b.slot === slot && !b.doctorId && ACTIVE_BOOKING_STATUSES.has(b.status));
  return blocked || clash;
}
const DOCTOR_INTENT_TERMS = new Set(['dr', 'doctor', 'doctors', 'physician', 'consultant', 'specialist']);
const SEARCH_STOP_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'near', 'of', 'the', 'with']);

function normalizeSearch(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function searchTokens(value) {
  return normalizeSearch(value)
    .split(' ')
    .filter((token) => token && !SEARCH_STOP_WORDS.has(token));
}

function stripDoctorTitle(value) {
  return normalizeSearch(value)
    .split(' ')
    .filter((token) => !['dr', 'doctor'].includes(token))
    .join(' ');
}

function includesAllTokens(text, tokens) {
  if (!tokens.length) return true;
  return tokens.every((token) => text.includes(token));
}

function doctorMatchMeta(doctorItem, provider, query, explicitDoctorQuery) {
  const safeDoctor = publicDoctor(doctorItem);
  const q = normalizeSearch(query);
  const doctorQ = normalizeSearch(explicitDoctorQuery);
  const tokens = searchTokens(q);
  const name = normalizeSearch(safeDoctor.name);
  const comparableName = stripDoctorTitle(safeDoctor.name);
  const specialty = normalizeSearch(safeDoctor.specialty);
  const profileText = normalizeSearch([
    safeDoctor.name,
    stripDoctorTitle(safeDoctor.name),
    safeDoctor.specialty,
    safeDoctor.experience,
    safeDoctor.bio,
    safeDoctor.nmcRegistration,
    'doctor physician consultant specialist',
  ].join(' '));
  const contextText = normalizeSearch([profileText, provider.name, provider.location, provider.area].join(' '));

  let nameMatched = false;
  let specialtyMatched = false;
  let profileMatched = false;
  let score = Number(safeDoctor.rating || provider.rating || 0);

  if (doctorQ) {
    const doctorNameQ = stripDoctorTitle(doctorQ);
    nameMatched = name.includes(doctorQ) || comparableName.includes(doctorNameQ);
    if (!nameMatched) return null;
    score += comparableName === doctorNameQ ? 140 : comparableName.startsWith(doctorNameQ) ? 120 : 95;
  }

  if (q) {
    const queryWithoutTitle = stripDoctorTitle(q);
    const specialtyTokens = tokens.filter((token) => !DOCTOR_INTENT_TERMS.has(token));
    const doctorIntentOnly = tokens.length > 0 && tokens.every((token) => DOCTOR_INTENT_TERMS.has(token));
    nameMatched = nameMatched || name.includes(q) || (queryWithoutTitle && comparableName.includes(queryWithoutTitle));
    specialtyMatched = specialtyTokens.length > 0 && (specialty.includes(q) || includesAllTokens(specialty, specialtyTokens));
    profileMatched = contextText.includes(q) || includesAllTokens(profileText, tokens);

    if (!doctorIntentOnly && !nameMatched && !specialtyMatched && !profileMatched) return null;
    if (doctorIntentOnly) score += 25;
    if (name === q || comparableName === queryWithoutTitle) score += 130;
    else if (name.startsWith(q) || (queryWithoutTitle && comparableName.startsWith(queryWithoutTitle))) score += 105;
    else if (nameMatched) score += 85;
    if (specialty === q) score += 55;
    else if (specialtyMatched) score += 35;
    if (profileMatched) score += 12;
  }

  return {
    doctor: safeDoctor,
    score,
    nameMatched,
    specialtyMatched,
    profileMatched,
    reason: nameMatched ? 'Doctor name match' : specialtyMatched ? 'Specialty match' : 'Doctor profile match',
  };
}

function packageBookingRuleViolation(pkg, date, opts = {}) {
  if (!pkg) return { status: 404, message: 'Package not found.' };
  if (pkg.validFrom && date < pkg.validFrom) return { status: 400, message: `This package opens for booking from ${pkg.validFrom}.` };
  if (pkg.validTo && date > pkg.validTo) return { status: 400, message: `This package is only bookable up to ${pkg.validTo}.` };
  if (pkg.advanceDays) {
    const earliest = new Date();
    earliest.setDate(earliest.getDate() + Number(pkg.advanceDays));
    const earliestStr = earliest.toISOString().slice(0, 10);
    if (date < earliestStr) return { status: 400, message: `This package needs ${pkg.advanceDays} day(s) notice — earliest date is ${earliestStr}.` };
  }
  if (pkg.dailyCapacity) {
    const sameDay = bookings.filter((b) =>
      b.id !== opts.excludeBookingId &&
      b.packageId === pkg.id &&
      b.date === date &&
      ACTIVE_BOOKING_STATUSES.has(b.status)).length;
    if (sameDay >= Number(pkg.dailyCapacity)) return { status: 409, message: 'This package is fully booked on that date. Please choose another day.' };
  }
  return null;
}


const PUBLIC_PROVIDER_STATUSES = new Set(['verified']);
const isPublicProvider = (provider) => PUBLIC_PROVIDER_STATUSES.has(provider?.status) || provider?.verified === true;

router.get('/catalog', (req, res) => ok(res, {
  providers: providers.filter(isPublicProvider).map(enrichProvider),
  services,
  sections: sections(),
  filters: {
    locations: [...new Set(providers.map((item) => item.area))],
    specialties: [...new Set(providers.flatMap((item) => item.specialties))],
    serviceTypes: [...new Set(services.map((item) => item.serviceType))],
  },
  stats: { providers: providers.length, activeServices: services.length, bookings: bookings.length, emergencyPartners: providers.filter((item) => item.emergency).length },
}));

router.get('/search', (req, res) => {
  const q = normalizeSearch(req.query.q);
  const location = normalizeSearch(req.query.location);
  const specialty = normalizeSearch(req.query.specialty);
  const serviceType = normalizeSearch(req.query.serviceType);
  const scope = normalizeSearch(req.query.scope);
  // V2-21: targeted "search by doctor name". Doctor hits are returned as
  // first-class profiles, so a doctor-name search does not masquerade as a
  // provider storefront match.
  const doctor = normalizeSearch(req.query.doctor);
  const qTokens = searchTokens(q);
  const explicitDoctorIntent = Boolean(doctor) || scope === 'doctors' || qTokens.some((token) => DOCTOR_INTENT_TERMS.has(token));
  const maxDistance = Number(req.query.distance || 0);
  const maxPrice = Number(req.query.price || 0);
  const minRating = Number(req.query.rating || 0);
  const emergency = String(req.query.emergency || '') === 'true';

  const visibleProviders = providers.filter(isPublicProvider).map(enrichProvider);
  const providerById = new Map(visibleProviders.map((provider) => [provider.id, provider]));

  const providerSearchText = (provider) => [
    provider.name,
    provider.type,
    provider.location,
    provider.area,
    provider.overview,
    (provider.specialties || []).join(' '),
    (provider.services || []).map((item) => `${item.name} ${item.category} ${item.specialty || ''}`).join(' '),
    (provider.packages || []).map((item) => item.name).join(' '),
  ].join(' ').toLowerCase();

  const providerEntityText = (provider) => normalizeSearch([
    provider.name,
    provider.type,
    provider.location,
    provider.area,
    provider.overview,
  ].join(' '));

  const providerMatchesCommonFilters = (provider) =>
    (!location || normalizeSearch(provider.location).includes(location) || normalizeSearch(provider.area).includes(location)) &&
    (!serviceType || (provider.services || []).some((item) => normalizeSearch(item.serviceType) === serviceType)) &&
    (!maxDistance || Number(provider.distanceKm || 0) <= maxDistance) &&
    (!emergency || provider.emergency || provider.ambulance || provider.traumaCenter);

  const providerMatchesScope = (provider) => {
    if (!scope) return true;
    if (scope === 'doctors') return false;
    if (scope === 'hospitals') return ['hospital', 'clinic'].includes(provider.type);
    if (scope === 'labs') return provider.type === 'diagnostic';
    if (scope === 'packages') return (provider.packages || []).length > 0;
    return true;
  };

  const providerCandidates = visibleProviders.filter((provider) => {
    const text = normalizeSearch(providerSearchText(provider));
    const entityText = providerEntityText(provider);
    const providerDirectMatch = !q || entityText.includes(q) || includesAllTokens(entityText, qTokens);
    return (!q || text.includes(q)) &&
      (!doctor || text.includes(doctor)) &&
      providerMatchesScope(provider) &&
      (!specialty || (provider.specialties || []).some((item) => normalizeSearch(item).includes(specialty)) || (provider.services || []).some((item) => normalizeSearch(item.specialty).includes(specialty))) &&
      providerMatchesCommonFilters(provider) &&
      (!maxPrice || (provider.services || []).some((item) => Number(item.price || 0) <= maxPrice) || (provider.packages || []).some((item) => Number(item.price || 0) <= maxPrice)) &&
      (!minRating || Number(provider.rating || 0) >= minRating) &&
      (!explicitDoctorIntent || providerDirectMatch);
  }).sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);

  const shouldSearchDoctors = Boolean(q || doctor || scope === 'doctors' || specialty);

  const foundDoctors = shouldSearchDoctors ? visibleProviders.flatMap((provider) => {
    if (scope && scope !== 'doctors') return [];
    if (provider.type === 'diagnostic') return [];

    return (provider.doctors || []).map((doctorItem) => {
      const meta = doctorMatchMeta(doctorItem, provider, q, doctor);
      if (!meta) return null;
      const safeDoctor = meta.doctor;
      const doctorSpecialty = normalizeSearch(safeDoctor.specialty);
      if (specialty && !doctorSpecialty.includes(specialty) && !(provider.specialties || []).some((item) => normalizeSearch(item).includes(specialty))) return null;
      if (!providerMatchesCommonFilters(provider)) return null;
      const doctorFee = safeDoctor.fee != null ? Number(safeDoctor.fee) : Number(provider.minPrice || 0);
      if (maxPrice && doctorFee && doctorFee > maxPrice) return null;
      if (minRating && Number(safeDoctor.rating || provider.rating || 0) < minRating) return null;

      let matchScore = meta.score;
      if (specialty && doctorSpecialty.includes(specialty)) matchScore += 35;
      if (provider.featured) matchScore += 3;

      return {
        ...safeDoctor,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type,
        location: provider.location,
        area: provider.area,
        distanceKm: provider.distanceKm,
        providerRating: provider.rating,
        providerVerified: provider.verified,
        provider,
        matchScore,
        matchReason: meta.reason,
      };
    }).filter(Boolean);
  }).sort((a, b) => b.matchScore - a.matchScore || Number(b.providerRating || 0) - Number(a.providerRating || 0)) : [];

  const preciseDoctorSearch = foundDoctors.some((item) => item.matchReason === 'Doctor name match') ||
    (explicitDoctorIntent && foundDoctors.length > 0 && !scope);
  const foundProviders = preciseDoctorSearch ? [] : providerCandidates;

  const foundServices = services.filter((item) => {
    const provider = providerById.get(item.providerId);
    if (!provider) return false;
    const text = normalizeSearch([item.name, item.category, item.serviceType, item.specialty, provider?.name, provider?.location].join(' '));
    return (!q || text.includes(q)) &&
      !doctor &&
      !preciseDoctorSearch &&
      (!scope || (scope === 'doctors' ? false : scope === 'hospitals' ? ['hospital', 'clinic'].includes(provider?.type) : scope === 'labs' ? provider?.type === 'diagnostic' || String(item.serviceType || '').toLowerCase() === 'diagnostic' : scope === 'packages' ? false : true)) &&
      providerMatchesCommonFilters(provider) &&
      (!serviceType || normalizeSearch(item.serviceType) === serviceType) &&
      (!specialty || normalizeSearch(item.specialty).includes(specialty)) &&
      (!maxPrice || Number(item.price || 0) <= maxPrice) &&
      (!minRating || Number(provider.rating || 0) >= minRating);
  }).map((item) => ({ ...item, provider: providerById.get(item.providerId) }));

  ok(res, {
    providers: foundProviders,
    doctors: foundDoctors,
    services: foundServices,
    count: foundProviders.length + foundDoctors.length + foundServices.length,
    sections: sections(),
  });
});

router.get('/providers', (req, res) => ok(res, paginate(req, providers.filter(isPublicProvider).map(enrichProvider))));
router.get('/providers/:providerId', (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider || !isPublicProvider(provider)) return res.status(404).json({ success: false, message: 'Provider not found.' });
  ok(res, enrichProvider(provider));
});
router.get('/services', (req, res) => ok(res, paginate(req, services.flatMap((item) => {
  const provider = providers.find((candidate) => candidate.id === item.providerId);
  return isPublicProvider(provider) ? [{ ...item, provider: enrichProvider(provider) }] : [];
}))));

// ── Shared booking-flow rules (POST /bookings + POST /universal-packages/:id/book).
// Patient resolution and coupon rules MUST stay identical across both paths —
// a rule change applied to one route only means different prices/notifications
// for the same input depending on how the user booked.

// Resolve who the booking is for. Client-supplied patient fields go through an
// explicit allowlist (never persist the raw object); a familyMemberId pulls the
// member's own contact info so confirmations reach the actual patient; falls
// back to the account holder.
function resolveBookingPatient(req) {
  const raw = req.body.patient && typeof req.body.patient === 'object' ? req.body.patient : null;
  let patientInfo = raw ? {
    name: raw.name ? String(raw.name).slice(0, 100) : null,
    phone: raw.phone ? String(raw.phone).slice(0, 20) : null,
    email: raw.email ? String(raw.email).slice(0, 200) : null,
    age: raw.age ? String(raw.age).slice(0, 10) : null,
    gender: raw.gender ? String(raw.gender).slice(0, 50) : null,
  } : null;
  let resolvedFamilyId = null;
  if (req.body.familyMemberId) {
    const member = (req.user.family || []).find((m) => m.id === req.body.familyMemberId || m.uniqueId === req.body.familyMemberId);
    if (!member) return { error: 'Family member not found on your account.' };
    patientInfo = {
      name: member.name,
      phone: member.phone || req.user.phone,
      email: req.user.email,
      age: member.age || null,
      bloodGroup: member.bloodGroup,
      allergies: member.allergies,
      conditions: member.conditions,
      relation: member.relation,
    };
    resolvedFamilyId = member.uniqueId || member.id;
  }
  // Self-booking with no explicit patient block → the account holder IS the
  // patient; carry their stored age/gender so providers see them (auto-fetch).
  if (!patientInfo) {
    patientInfo = {
      name: req.user.name,
      phone: req.user.phone,
      email: req.user.email,
      age: req.user.age ? String(req.user.age).slice(0, 10) : null,
      gender: req.user.gender ? String(req.user.gender).slice(0, 50) : null,
    };
  }
  return { patientInfo, resolvedFamilyId };
}

// Coupon → discount. A corporate discount is granted ONLY when the supplied
// coupon (or the user's stored corporateCode) matches a REAL company on file —
// never any string that merely starts with "CORP" (revenue leak F4). Returns
// the matched company too, so booking can notify the corporate HR account.
function resolveCoupon(coupon, user) {
  const code = String(coupon || '').toUpperCase();
  if (code === 'HOSPITRA10') return { percent: 10, company: null };
  const corpCode = code || String(user.corporateCode || '').toUpperCase();
  const company = (corpCode && corporateCompanies.find((c) =>
    (c.code || '').toUpperCase() === corpCode &&
    (c.status || 'active') === 'active' &&
    (!c.agreementEnd || c.agreementEnd >= new Date().toISOString().slice(0, 10)) &&
    (!c.couponValidity || c.couponValidity >= new Date().toISOString().slice(0, 10)) &&
    (!c.usageLimit || bookings.filter((b) => b.couponCompanyId === c.id).length < Number(c.usageLimit))
  )) || null;
  const employeeEligible = company && (
    user?.companyId === company.id ||
    (company.employees || []).some((employee) => employee.email && employee.email.toLowerCase() === String(user?.email || '').toLowerCase())
  );
  return { percent: employeeEligible ? (Number(company.discountPercent) || 30) : 0, company: employeeEligible ? company : null };
}
function couponDiscountPercent(coupon, user) {
  return resolveCoupon(coupon, user).percent;
}

function enrichReport(report) {
  if (!report) return report;
  const { storageKey, ...safe } = report;
  return {
    ...safe,
    fileUrl: storageKey || report.fileUrl ? `/api/marketplace/reports/${report.id}/file` : null,
    hasFile: Boolean(storageKey || report.fileUrl),
  };
}

router.post('/bookings', auth,
  [
    body('providerId').isString().trim().notEmpty().withMessage('providerId required.'),
    body('serviceId').optional().isString().trim(),
    body('packageId').optional().isString().trim(),
    body('date').isString().trim().notEmpty().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
    body('slot').isString().trim().notEmpty().withMessage('slot required.'),
    body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash', 'PayOnline', 'PayAtCentre']),
    body('patient.name').optional().isString().isLength({ max: 100 }),
    body('patient.phone').optional().isString().isLength({ max: 20 }),
    // values:'falsy' — booking forms prefill email from the account and may
    // submit '' for phone/OTP-registered users; default optional() only skips
    // undefined, which would 400 the whole booking.
    body('patient.email').optional({ values: 'falsy' }).isEmail(),
    body('familyMemberId').optional().isString().isLength({ max: 100 }),
    body('coupon').optional().isString().isLength({ max: 32 }),
    body('doctorId').optional().isString().isLength({ max: 100 }),
  ],
  validate,
  (req, res) => {
  const provider = providers.find((item) => item.id === req.body.providerId);
  if (!provider || !isPublicProvider(provider)) return res.status(404).json({ success: false, message: 'Provider not found.' });

  // The date SHAPE is validated above; the VALUE isn't — reject the past.
  // Compared against UTC "today", which for IST is lenient by at most a few
  // hours and never wrongly rejects a same-day/future Indian booking.
  if (req.body.date < new Date().toISOString().slice(0, 10)) {
    return res.status(400).json({ success: false, message: 'Please choose a future date.' });
  }

  // Resolve what's being booked: a single service OR a provider package bundle.
  // Both must belong to THIS provider — a service/package id from another
  // storefront must not be bookable here (price-manipulation / data integrity).
  const pkg = req.body.packageId
    ? packages.find((p) => p.id === req.body.packageId && p.providerId === provider.id && p.active)
    : null;
  const bookedService = req.body.serviceId ? services.find((s) => s.id === req.body.serviceId && s.providerId === provider.id) : null;
  if (req.body.packageId && !pkg) return res.status(404).json({ success: false, message: 'Package not found.' });
  if (req.body.serviceId && !bookedService) return res.status(404).json({ success: false, message: 'Service not found.' });
  if (!pkg && !bookedService) return res.status(400).json({ success: false, message: 'A service or package is required.' });

  // Corporate hard-restriction (Note 3): corporate employees may ONLY book
  // predefined, universal-eligible packages — never individual services.
  if (req.user.companyId) {
    if (!pkg) return res.status(403).json({ success: false, message: 'Corporate accounts can only book predefined health packages.' });
    if (!pkg.universalPackageId) return res.status(403).json({ success: false, message: "This package isn't part of your corporate program." });
  }

  // V2-08 booking spine: optional doctor targeting + slot conflict guard. Doctor
  // targeting applies only to single-service bookings at clinics/hospitals;
  // diagnostic centres + packages are booked as a unit.
  let doctorId = null;
  let bookedDoctor = null;
  if (req.body.doctorId && !pkg) {
    if (provider.type === 'diagnostic') {
      return res.status(400).json({ success: false, message: 'Diagnostic centres are booked as a unit, not by doctor.' });
    }
    const doctor = (provider.doctors || []).find((d) => d.id === req.body.doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found at this provider.' });
    doctorId = doctor.id;
    bookedDoctor = doctor;
  }

  // Package booking rules (availability window + advance notice + daily cap).
  if (pkg) {
    const violation = packageBookingRuleViolation(pkg, req.body.date);
    if (violation) return res.status(violation.status).json({ success: false, message: violation.message });
  }

  // Slot blocking: a provider can manually take a (date, slot) off the market
  // (provider-wide, or scoped to one doctor). Blocked slots can't be booked.
  const blocked = (provider.blockedSlots || []).some((b) =>
    b.date === req.body.date && b.slot === req.body.slot && (!b.doctorId || b.doctorId === doctorId));
  if (blocked) return res.status(409).json({ success: false, message: 'That time slot is unavailable. Please choose another slot.' });

  // Price basis: package price; else the doctor's consult fee when a specific
  // doctor is booked (the fee the provider set + shows on the card); else the
  // plain service price. Keeps the card → modal → charge figure consistent.
  const basePrice = pkg
    ? (Number(pkg.price) || 0)
    : (bookedDoctor && bookedDoctor.fee != null ? Number(bookedDoctor.fee) : bookedService.price);
  // Slot conflict: an active booking already holds this provider + date + slot
  // (per-doctor when a doctor is targeted, provider-wide for unit bookings).
  const clash = bookings.find((b) =>
    b.providerId === provider.id &&
    b.date === req.body.date &&
    b.slot === req.body.slot &&
    (b.doctorId || null) === (doctorId || null) &&
    ACTIVE_BOOKING_STATUSES.has(b.status));
  if (clash) return res.status(409).json({ success: false, message: 'That time slot is no longer available. Please choose another slot.' });

  const resolved = resolveBookingPatient(req);
  if (resolved.error) return res.status(404).json({ success: false, message: resolved.error });
  const { patientInfo, resolvedFamilyId } = resolved;

  // Business rule (QA, 2026-07-09): provider-direct bookings carry NO typed
  // coupon/promo discounts — a retail user typing a company code must pay the
  // provider's list price. The only discount on this path is a corporate
  // employee's own negotiated rate via their verified account link (the
  // corporate-only package guard above already scopes what they can book).
  const discountPercent = req.user.companyId ? couponDiscountPercent('', req.user) : 0;
  const discount = Math.round((basePrice * discountPercent) / 100);
  const amount = Math.max(0, basePrice - discount);
  const item = {
    id: id('booking'),
    bookingId: bookingCode(),
    userId: req.user.id,
    providerId: provider.id,
    serviceId: bookedService ? bookedService.id : null,
    packageId: pkg ? pkg.id : null,
    packageName: pkg ? pkg.name : null,
    doctorId,
    date: req.body.date,
    slot: req.body.slot,
    patient: patientInfo,
    familyMemberId: resolvedFamilyId,  // null if booking is for the user themselves
    amount,
    discount,
    discountPercent,
    paymentMethod: req.body.paymentMethod,
    paymentStatus: paymentStatusFor(amount, req.body.paymentMethod),
    status: (provider.type === 'diagnostic' && !pkg) ? 'confirmed' : 'pending',
    createdAt: now(),
    updatedAt: now(),
  };
  bookings.unshift(item);
  recordAudit({ actorId: req.user.id, action: 'booking.create', entity: 'booking', entityId: item.bookingId });
  if (item.amount) invoices.unshift(buildInvoice(item));
  addNotification(req.user.id, 'Booking request received', `${provider.name} received booking ${item.bookingId}.`, 'WhatsApp');
  addNotification(req.user.id, 'Confirmation sent', `Email + SMS sent for ${item.bookingId}.`, 'Email');
  // When the booking is for a family member with their own phone, dispatch a
  // direct SMS to that phone (not just to the primary account holder).
  if (resolvedFamilyId && patientInfo.phone && patientInfo.phone !== req.user.phone) {
    dispatchNotification({
      user: { name: patientInfo.name, phone: patientInfo.phone, email: patientInfo.email || req.user.email },
      channel: 'SMS',
      title: 'Booking confirmation',
      message: `${item.bookingId} at ${provider.name} on ${item.date} ${item.slot}. Booked by ${req.user.name}.`,
    }).catch((err) => {
      // Don't swallow silently — ops needs to know a confirmation didn't send.
      console.error('[notify] family-member booking SMS failed:', err && err.message);
      recordAudit({ actorId: req.user.id, action: 'notification.failed', entity: 'booking', entityId: item.bookingId, meta: { channel: 'SMS' } });
    });
  }
  if (provider.ownerUserId) addNotification(provider.ownerUserId, 'New booking request', `${item.bookingId} is waiting for review.`);
  ok(res, enrichBooking(item), 'Booking created.', 201);
});

router.patch('/bookings/:bookingId/cancel', auth, async (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.id === req.params.bookingId || bookingItem.bookingId === req.params.bookingId);
  if (!item || (item.userId !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (!['pending', 'confirmed'].includes(item.status)) return res.status(400).json({ success: false, message: 'This booking can no longer be cancelled.' });
  item.status = 'cancelled';
  item.updatedAt = now();
  await persistItem('bookings', item);
  addNotification(item.userId, 'Booking cancelled', `${item.bookingId} has been cancelled.`, 'Email');
  ok(res, enrichBooking(item), 'Booking cancelled.');
});

// Reschedule — move an existing booking to a new date/slot. Owner (or admin)
// only. Honours the same slot-conflict + provider-blocked-slot guards as a new
// booking; status is preserved (a confirmed booking stays confirmed).
router.patch('/bookings/:bookingId/reschedule', auth,
  [
    body('date').isString().trim().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
    body('slot').isString().trim().notEmpty().withMessage('slot required.'),
  ],
  validate,
  async (req, res) => {
    const item = bookings.find((b) => b.id === req.params.bookingId || b.bookingId === req.params.bookingId);
    const actingProvider = req.user.role === 'provider' ? providers.find((p) => p.ownerUserId === req.user.id) : null;
    const isOwner = item?.userId === req.user.id;
    const isAdmin = req.user.role === 'admin';
    const isProviderOfBooking = actingProvider && actingProvider.id === item?.providerId;
    if (!item || (!isOwner && !isAdmin && !isProviderOfBooking)) return res.status(404).json({ success: false, message: 'Booking not found.' });
    if (!['pending', 'confirmed'].includes(item.status)) return res.status(400).json({ success: false, message: 'This booking can no longer be rescheduled.' });
    if (req.body.date < new Date().toISOString().slice(0, 10)) return res.status(400).json({ success: false, message: 'Please choose a future date.' });

    const provider = providers.find((p) => p.id === item.providerId);
    const blocked = (provider?.blockedSlots || []).some((b) => b.date === req.body.date && b.slot === req.body.slot && (!b.doctorId || b.doctorId === item.doctorId));
    if (blocked) return res.status(409).json({ success: false, message: 'That time slot is unavailable. Please choose another slot.' });

    if (item.packageId) {
      const pkg = packages.find((p) => p.id === item.packageId && p.providerId === item.providerId && p.active !== false);
      const violation = packageBookingRuleViolation(pkg, req.body.date, { excludeBookingId: item.id });
      if (violation) return res.status(violation.status).json({ success: false, message: violation.message });
    }

    const clash = bookings.find((b) =>
      b.id !== item.id &&
      b.providerId === item.providerId &&
      b.date === req.body.date &&
      b.slot === req.body.slot &&
      (b.doctorId || null) === (item.doctorId || null) &&
      ACTIVE_BOOKING_STATUSES.has(b.status));
    if (clash) return res.status(409).json({ success: false, message: 'That time slot is no longer available. Please choose another slot.' });

    item.date = req.body.date;
    item.slot = req.body.slot;
    item.updatedAt = now();
    await persistItem('bookings', item);
    addNotification(item.userId, 'Booking rescheduled', `${item.bookingId} moved to ${item.date} at ${item.slot}.`, 'SMS');
    if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'Booking rescheduled', `${item.bookingId} was moved to ${item.date} ${item.slot}.`);
    ok(res, enrichBooking(item), 'Booking rescheduled.');
  }
);

// PRD §5 step 25: "Rebook / Follow up — User can rebook or schedule follow up".
// Creates a new booking referencing the original. Defaults to the same provider
// + service; user can override date / slot. Marks `followUpOf` so the timeline
// view can show the linkage in My Bookings.
router.post('/bookings/:bookingId/follow-up', auth,
  [
    body('date').optional().isString().isLength({ min: 8, max: 12 }),
    body('slot').optional().isString().isLength({ max: 30 }),
    body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash', 'PayOnline', 'PayAtCentre']),
    body('notes').optional().isString().isLength({ max: 500 }),
  ],
  validate,
  (req, res) => {
    const original = bookings.find((b) => b.id === req.params.bookingId || b.bookingId === req.params.bookingId);
    if (!original) return res.status(404).json({ success: false, message: 'Booking not found.' });
    if (original.userId !== req.user.id && req.user.role !== 'admin') {
      // 404 (not 403) — consistent with /cancel; don't leak that the id exists.
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    const provider = providers.find((p) => p.id === original.providerId);
    const bookedService = services.find((s) => s.id === original.serviceId);
    if (!provider || !bookedService) return res.status(404).json({ success: false, message: 'Original provider or service is no longer available.' });
    // Default: 14 days after original visit, same slot.
    const defaultDate = (() => {
      const base = original.date ? new Date(original.date) : new Date();
      base.setDate(base.getDate() + 14);
      return base.toISOString().slice(0, 10);
    })();
    const followUp = {
      id: id('booking'),
      bookingId: bookingCode(),
      userId: req.user.id,
      providerId: provider.id,
      serviceId: bookedService.id,
      date: req.body.date || defaultDate,
      slot: req.body.slot || original.slot,
      patient: original.patient,
      amount: bookedService.price,
      discount: 0,
      discountPercent: 0,
      paymentMethod: req.body.paymentMethod || original.paymentMethod || 'UPI',
      paymentStatus: paymentStatusFor(bookedService.price, req.body.paymentMethod || original.paymentMethod || 'UPI'),
      status: 'pending',
      followUpOf: original.bookingId,
      notes: req.body.notes || null,
      createdAt: now(),
      updatedAt: now(),
    };
    bookings.unshift(followUp);
    if (followUp.amount) invoices.unshift(buildInvoice(followUp));
    addNotification(req.user.id, 'Follow-up scheduled', `Follow-up ${followUp.bookingId} booked for ${followUp.date} at ${provider.name}.`, 'WhatsApp');
    if (provider.ownerUserId) addNotification(provider.ownerUserId, 'New follow-up booking', `${followUp.bookingId} is waiting for review (follow-up of ${original.bookingId}).`);
    ok(res, enrichBooking(followUp), 'Follow-up scheduled.', 201);
  }
);

router.get('/user/dashboard', auth, role('patient', 'admin'), (req, res) => {
  const mine = paginate(req, bookings.filter((item) => item.userId === req.user.id).map(enrichBooking));
  ok(res, { profile: publicUser(req.user), bookings: mine, reports: paginate(req, reports.filter((item) => item.userId === req.user.id).map(enrichReport)), notifications: paginate(req, notifications.filter((item) => item.userId === req.user.id)), payments: mine.map((item) => ({ id: item.id, bookingId: item.bookingId, providerName: item.provider?.name, amount: item.amount, status: item.paymentStatus, method: item.paymentMethod, date: item.createdAt })), family: req.user.family || [] });
});
router.patch('/user/profile', auth, role('patient', 'admin'),
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
    body('phone').optional().isString().trim().isLength({ min: 8, max: 20 }),
    body('email').optional().isEmail(),
    body('gender').optional().isString().trim().isLength({ max: 50 }),
    body('age').optional().isString().trim().isLength({ max: 10 }),
  ],
  validate,
  async (req, res) => {
    Object.assign(req.user, Object.fromEntries(['name', 'phone', 'email', 'gender', 'age'].filter((key) => req.body[key]).map((key) => [key, req.body[key]])));
    await persistItem('users', req.user);
    ok(res, publicUser(req.user), 'Profile updated.');
  }
);

// ═════════════════════════════════════════════════════════════════════════
// FAMILY MEMBERS — add / edit / remove dependents under a patient account
// PRD §7: "Add Family Members (spouse, children, parents)" + "Unique IDs
// generated for everyone". Each dependent gets a stable HSP-prefixed ID so
// bookings, reports and corporate analytics can target the family member,
// not just the primary account holder.
// VALID_RELATIONS + BLOOD_GROUPS live in helpers/constants.js; familyId() in helpers/ids.js.
// ═════════════════════════════════════════════════════════════════════════


router.get('/provider/dashboard', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const providerBookings = bookings.filter((item) => item.providerId === provider.id).map(enrichBooking);
  const billableBookings = providerBookings.filter((item) => ['confirmed', 'completed'].includes(item.status));
  const today = new Date().toISOString().slice(0, 10);
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  const weekStartStr = weekStart.toISOString().slice(0, 10);
  const todayRevenue = billableBookings.filter((item) => (item.date || item.createdAt || '').slice(0, 10) === today).reduce((sum, item) => sum + item.amount, 0);
  const weekRevenue = billableBookings.filter((item) => {
    const day = (item.date || item.createdAt || '').slice(0, 10);
    return day >= weekStartStr && day <= today;
  }).reduce((sum, item) => sum + item.amount, 0);
  const totalRevenue = billableBookings.reduce((sum, item) => sum + item.amount, 0);
  ok(res, { provider: enrichProvider(provider, { includePrivate: true }), bookings: providerBookings, services: providerServices(provider.id, { includeInactive: true }), notifications: notifications.filter((item) => item.userId === req.user.id), reports: reports.filter((report) => providerBookings.some((item) => item.bookingId === report.bookingId)).map(enrichReport), earnings: { today: todayRevenue, thisWeek: weekRevenue, total: totalRevenue, commissionDue: Math.round(totalRevenue * PLATFORM_COMMISSION_RATE) }, analytics: { totalBookings: providerBookings.length, pendingBookings: providerBookings.filter((item) => item.status === 'pending').length, completedBookings: providerBookings.filter((item) => item.status === 'completed').length, conversionRate: providerBookings.length ? 68 : 0 } });
});

router.patch('/provider/profile', auth, role('provider', 'admin'),
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
    body('overview').optional().isString().isLength({ max: 2000 }),
    body('location').optional().isString().isLength({ max: 200 }),
    body('address').optional().isString().isLength({ max: 300 }),
    body('phone').optional().isString().isLength({ max: 20 }),
    body('timings').optional().isString().isLength({ max: 200 }),
  ],
  validate,
  async (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    ['name', 'overview', 'location', 'address', 'phone', 'timings'].forEach((key) => {
      if (req.body[key] !== undefined) provider[key] = req.body[key];
    });
    provider.updatedAt = now();
    await persistItem('providers', provider);
    ok(res, enrichProvider(provider, { includePrivate: true }), 'Storefront profile updated.');
  }
);

// PRD §6.3: Manage Availability — set the storefront-wide time slots that
// new bookings can pick from. Each service can override these via
// PATCH /provider/services/:serviceId. Slots stored as an ordered array of
// labels like "09:00 AM" so the frontend can render without extra parsing.
// SLOT_REGEX lives in helpers/constants.js.
router.patch('/provider/availability', auth, role('provider', 'admin'),
  [
    body('slots').isArray({ min: 1, max: 48 }),
    body('slots.*').isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM" or "Now".'),
    body('blackoutDates').optional().isArray({ max: 60 }),
    body('blackoutDates.*').optional().isString().isLength({ min: 10, max: 10 }),  // YYYY-MM-DD
  ],
  validate,
  async (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    provider.availability = [...req.body.slots];
    if (Array.isArray(req.body.blackoutDates)) provider.blackoutDates = [...req.body.blackoutDates];
    provider.updatedAt = now();
    await persistItem('providers', provider);
    // Cascade to services that haven't overridden their own slots — keeps the
    // booking page consistent with what the provider configured globally.
    for (const svc of services) {
      if (svc.providerId === provider.id && !svc.slotsOverride) {
        svc.availability = [...req.body.slots];
        await persistItem('services', svc);
      }
    }
    ok(res, enrichProvider(provider, { includePrivate: true }), 'Availability updated.');
  }
);

// --- Provider: slot blocking — take a (date, slot) off the market manually.
// Provider-wide by default; pass a doctorId to block only that doctor's slot.
// Stored on provider.blockedSlots and honoured by booking creation + the public
// doctor-slots endpoint.
// Block one slot ({slot}) or many at once ({slots: [...]}) — full-day / after-a-time
// blocking sends the whole batch in a single request and a single persist.
router.patch('/provider/blocked-slots', auth, role('provider', 'admin'),
  [
    body('date').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
    body('slot').optional().isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM".'),
    body('slots').optional().isArray({ min: 1, max: 48 }),
    body('slots.*').optional().isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM".'),
    body('doctorId').optional({ nullable: true }).isString().isLength({ max: 100 }),
  ],
  validate,
  async (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const slots = Array.isArray(req.body.slots) ? req.body.slots : req.body.slot ? [req.body.slot] : [];
    if (!slots.length) return res.status(400).json({ success: false, message: 'Provide a slot or a slots array.' });
    const doctorId = req.body.doctorId || null;
    if (doctorId && !(provider.doctors || []).some((d) => d.id === doctorId)) {
      return res.status(404).json({ success: false, message: 'Doctor not found at this provider.' });
    }
    const list = provider.blockedSlots || [];
    const fresh = slots.filter((slot) => !list.some((b) => b.date === req.body.date && b.slot === slot && (b.doctorId || null) === doctorId));
    provider.blockedSlots = [...list, ...fresh.map((slot) => ({ date: req.body.date, slot, doctorId, blockedAt: now() }))];
    provider.updatedAt = now();
    await persistItem('providers', provider);
    ok(res, enrichProvider(provider, { includePrivate: true }), fresh.length === 1 ? 'Slot blocked.' : `${fresh.length} slots blocked.`);
  }
);
// Unblock one slot ({slot}), a batch ({slots}), or everything on a date
// ({allForDate: true}) — again one request, one persist.
router.delete('/provider/blocked-slots', auth, role('provider', 'admin'),
  [
    body('date').isString().notEmpty(),
    body('slot').optional().isString(),
    body('slots').optional().isArray({ min: 1, max: 48 }),
    body('slots.*').optional().isString(),
    body('allForDate').optional().isBoolean(),
    body('doctorId').optional({ nullable: true }).isString(),
  ],
  validate,
  async (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const doctorId = req.body.doctorId || null;
    const slots = Array.isArray(req.body.slots) ? req.body.slots : req.body.slot ? [req.body.slot] : [];
    if (!slots.length && !req.body.allForDate) return res.status(400).json({ success: false, message: 'Provide a slot, a slots array, or allForDate.' });
    provider.blockedSlots = (provider.blockedSlots || []).filter((b) => {
      if (b.date !== req.body.date) return true;
      if (req.body.allForDate) return false;
      return !(slots.includes(b.slot) && (b.doctorId || null) === doctorId);
    });
    provider.updatedAt = now();
    await persistItem('providers', provider);
    ok(res, enrichProvider(provider, { includePrivate: true }), 'Slot unblocked.');
  }
);

router.patch('/provider/services/:serviceId/availability', auth, role('provider', 'admin'),
  [
    body('slots').isArray({ min: 1, max: 48 }),
    body('slots.*').isString().matches(SLOT_REGEX),
  ],
  validate,
  async (req, res) => {
    const svc = services.find((s) => s.id === req.params.serviceId);
    if (!svc) return res.status(404).json({ success: false, message: 'Service not found.' });
    if (req.user.role !== 'admin' && svc.providerId !== req.user.providerId) {
      return res.status(403).json({ success: false, message: "You can't edit services that don't belong to your storefront." });
    }
    svc.availability = [...req.body.slots];
    svc.slotsOverride = true;
    svc.updatedAt = now();
    await persistItem('services', svc);
    ok(res, svc, 'Service slots updated.');
  }
);
router.post('/provider/services', auth, role('provider', 'admin'),
  [
    body('name').isString().trim().isLength({ min: 2, max: 200 }),
    body('category').isString().trim().isLength({ min: 2, max: 100 }),
    body('serviceType').isString().trim().isLength({ min: 2, max: 100 }),
    body('price').isFloat({ min: 0, max: 1000000 }),
    body('duration').optional().isString().isLength({ max: 50 }),
    body('preparation').optional().isString().isLength({ max: 500 }),
    body('slots').optional().isArray({ min: 1, max: 48 }),
    body('slots.*').optional().isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM" or "Now".'),
  ],
  validate,
  (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  // Each service owns its OWN bookable slots. Prefer slots the provider set on
  // this service; else the storefront-wide availability; else a sensible spread
  // (NOT a lone "09:00 AM" — that was the source of every service looking the
  // same). slotsOverride flags that these slots are service-specific so the
  // storefront-wide cascade in PATCH /provider/availability leaves them alone.
  const slots = Array.isArray(req.body.slots) && req.body.slots.length
    ? [...req.body.slots]
    : (provider.availability && provider.availability.length ? [...provider.availability] : [...DEFAULT_SERVICE_SLOTS]);
  const item = service(id('svc'), provider.id, req.body.name, req.body.category, req.body.serviceType, req.body.specialty || req.body.category, Number(req.body.price || 0), req.body.duration, req.body.preparation || 'No special preparation required.', slots);
  if (Array.isArray(req.body.slots) && req.body.slots.length) item.slotsOverride = true;
  services.unshift(item);
  ok(res, item, 'Service added.', 201);
});
router.patch('/provider/services/:serviceId', auth, role('provider', 'admin'),
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
    body('category').optional().isString().isLength({ max: 100 }),
    body('serviceType').optional().isString().isLength({ max: 100 }),
    body('specialty').optional().isString().isLength({ max: 100 }),
    body('price').optional().isFloat({ min: 0, max: 1000000 }),
    body('duration').optional().isString().isLength({ max: 50 }),
    body('preparation').optional().isString().isLength({ max: 500 }),
    body('active').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    const item = services.find((serviceItem) => serviceItem.id === req.params.serviceId);
    if (!item) return res.status(404).json({ success: false, message: 'Service not found.' });
    // 🔒 Ownership: a provider can only edit services attached to their own
    // storefront. Admins bypass this check. Without it, any authenticated
    // provider could mutate any other provider's service (IDOR).
    if (req.user.role !== 'admin' && item.providerId !== req.user.providerId) {
      return res.status(403).json({ success: false, message: "You can't edit services that don't belong to your storefront." });
    }
    // 🔒 Explicit field allowlist — never spread req.body blindly (mass-assignment).
    const ALLOWED = ['name', 'category', 'serviceType', 'specialty', 'price', 'duration', 'preparation', 'active'];
    for (const key of ALLOWED) {
      if (req.body[key] !== undefined) item[key] = key === 'price' ? Number(req.body[key]) : req.body[key];
    }
    item.updatedAt = now();
    persistItem('services', item);
    ok(res, item, 'Service updated.');
  }
);
router.delete('/provider/services/:serviceId', auth, role('provider', 'admin'), (req, res) => {
  const item = services.find((s) => s.id === req.params.serviceId);
  if (!item) return res.status(404).json({ success: false, message: 'Service not found.' });
  if (req.user.role !== 'admin' && item.providerId !== req.user.providerId) {
    return res.status(403).json({ success: false, message: "You can't delete services that don't belong to your storefront." });
  }
  item.active = false;
  item.deletedAt = now();
  persistItem('services', item);
  ok(res, { id: item.id }, 'Service deleted.');
});

// --- Provider: doctor roster CRUD (doctors live nested in provider.doctors[]) ---
// `revenueSharePercent` is the provider->doctor payout split, set HERE by the
// provider. (The doctor's own profile edit in routes/doctor.js cannot change it.)
// Simple scalar fields the generic update loop assigns directly. consultationMinutes
// is coerced to a Number alongside fee/revenueSharePercent; availabilityWindows is
// handled separately (it needs structural sanitisation, not a plain assignment).
const DOCTOR_FIELDS = ['name', 'specialty', 'experience', 'fee', 'nmcRegistration', 'email', 'revenueSharePercent', 'bio', 'photo', 'consultationMinutes'];
const DOCTOR_NUMERIC = new Set(['fee', 'revenueSharePercent', 'consultationMinutes']);
const doctorBodyRules = [
  body('specialty').optional().isString().isLength({ max: 120 }),
  body('experience').optional().isString().isLength({ max: 60 }),
  body('fee').optional().isFloat({ min: 0, max: 1000000 }),
  body('nmcRegistration').optional().isString().isLength({ max: 60 }),
  body('email').optional().isEmail().toLowerCase(),
  body('revenueSharePercent').optional().isInt({ min: 0, max: 100 }),
  body('bio').optional().isString().isLength({ max: 1000 }),
  body('photo').optional().isString().isLength({ max: 500 }),
  // Consultation slot config (provider-managed; doctor sees it read-only).
  body('consultationMinutes').optional().isInt({ min: 5, max: 240 }),
  body('availabilityWindows').optional().isArray({ max: 12 }),
  body('availabilityWindows.*.start').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Window start must be 24h HH:MM.'),
  body('availabilityWindows.*.end').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Window end must be 24h HH:MM.'),
];
router.post('/provider/doctors', auth, role('provider', 'admin'),
  [ body('name').isString().trim().isLength({ min: 2, max: 120 }), ...doctorBodyRules ],
  validate,
  (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const doctor = {
      id: id('doc'),
      name: req.body.name,
      specialty: req.body.specialty || '',
      experience: req.body.experience || '',
      fee: req.body.fee !== undefined ? Number(req.body.fee) : null,
      rating: 0,
      nmcRegistration: req.body.nmcRegistration || '',
      email: req.body.email || '',
      revenueSharePercent: req.body.revenueSharePercent !== undefined ? Number(req.body.revenueSharePercent) : 0,
      bio: req.body.bio || '',
      photo: req.body.photo || null,
      consultationMinutes: req.body.consultationMinutes !== undefined ? Number(req.body.consultationMinutes) : 0,
      availabilityWindows: sanitizeWindows(req.body.availabilityWindows),
      userId: null,           // linked doctor login account, set when invited (Phase 4)
      createdAt: now(),
    };
    provider.doctors = [doctor, ...(provider.doctors || [])];
    persistItem('providers', provider);
    recordAudit({ actorId: req.user.id, action: 'doctor.create', entity: 'doctor', entityId: doctor.id, meta: { providerId: provider.id } });
    ok(res, doctor, 'Doctor added.', 201);
  }
);
router.patch('/provider/doctors/:doctorId', auth, role('provider', 'admin'),
  [ body('name').optional().isString().trim().isLength({ min: 2, max: 120 }), ...doctorBodyRules ],
  validate,
  (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const doctor = (provider.doctors || []).find((d) => d.id === req.params.doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    for (const key of DOCTOR_FIELDS) {
      if (req.body[key] !== undefined) {
        doctor[key] = DOCTOR_NUMERIC.has(key) ? Number(req.body[key]) : req.body[key];
      }
    }
    if (req.body.availabilityWindows !== undefined) doctor.availabilityWindows = sanitizeWindows(req.body.availabilityWindows);
    persistItem('providers', provider);
    recordAudit({ actorId: req.user.id, action: 'doctor.update', entity: 'doctor', entityId: doctor.id });
    ok(res, doctor, 'Doctor updated.');
  }
);
router.delete('/provider/doctors/:doctorId', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const before = (provider.doctors || []).length;
  provider.doctors = (provider.doctors || []).filter((d) => d.id !== req.params.doctorId);
  if (provider.doctors.length === before) return res.status(404).json({ success: false, message: 'Doctor not found.' });
  persistItem('providers', provider);
  recordAudit({ actorId: req.user.id, action: 'doctor.remove', entity: 'doctor', entityId: req.params.doctorId });
  ok(res, { id: req.params.doctorId }, 'Doctor removed.');
});
router.get('/provider/doctors', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  ok(res, (provider.doctors || []).map(withDailySlots));
});

// --- Public: a doctor's bookable slots for a given date ---
// Generated from the provider-set consultation length + availability windows,
// minus slots already held by an active booking for that doctor on that date.
// Powers the patient booking UI so they only ever see truly-open times.
router.get('/providers/:providerId/doctors/:doctorId/slots', (req, res) => {
  const provider = providers.find((p) => p.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const doctor = (provider.doctors || []).find((d) => d.id === req.params.doctorId);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found at this provider.' });
  const date = String(req.query.date || '');
  const city = String(req.query.city || '').trim().toLowerCase();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ success: false, message: 'A date (YYYY-MM-DD) is required.' });

  const ist = istNow();
  const past = date < ist.date;
  // Doctor slots are ALWAYS generated from the doctor's own consultation
  // length + availability windows — slot templates are provider-level
  // (diagnostics/packages/services) and never apply to doctors (QA process
  // decision, 2026-07-09).
  const all = past ? [] : generateDoctorSlots(doctor);
  const taken = new Set(
    bookings
      .filter((b) => b.providerId === provider.id && b.doctorId === doctor.id && b.date === date && ACTIVE_BOOKING_STATUSES.has(b.status))
      .map((b) => b.slot),
  );
  // Provider-blocked slots (provider-wide or scoped to this doctor) are removed too.
  const blocked = new Set(
    (provider.blockedSlots || [])
      .filter((b) => b.date === date && (!b.doctorId || b.doctorId === doctor.id))
      .map((b) => b.slot),
  );
  // For today (IST — slot labels are IST wall-clock), drop already-elapsed
  // slots (ENH-4: expired slots are hidden).
  const nowMins = date === ist.date ? ist.minutes : -1;
  ok(res, {
    date,
    consultationMinutes: Number(doctor.consultationMinutes) || 0,
    slots: all.filter((s) => {
      if (taken.has(s) || blocked.has(s)) return false;
      const mins = labelToMinutes(s);
      return mins == null || mins > nowMins;
    }),
  });
});

// --- Public: provider-wide unavailable slots for a date (unit bookings) ---
// Mirror of the doctor-slots endpoint for service/package bookings: returns the
// slots that are provider-blocked (provider-wide) or already held by an active
// unit booking, so the booking UI can hide them instead of 409-ing at submit.
router.get('/providers/:providerId/unavailable-slots', (req, res) => {
  const provider = providers.find((p) => p.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ success: false, message: 'A date (YYYY-MM-DD) is required.' });
  const taken = bookings
    .filter((b) => b.providerId === provider.id && !b.doctorId && b.date === date && ACTIVE_BOOKING_STATUSES.has(b.status))
    .map((b) => b.slot);
  const blocked = (provider.blockedSlots || [])
    .filter((b) => b.date === date && !b.doctorId)
    .map((b) => b.slot);
  ok(res, { date, unavailable: [...new Set([...taken, ...blocked])] });
});

// --- Provider: service packages (bundles of the provider's OWN services) ---
function cleanServiceIds(provider, serviceIds) {
  if (!Array.isArray(serviceIds)) return null;
  const owned = new Set(services.filter((s) => s.providerId === provider.id).map((s) => s.id));
  return [...new Set(serviceIds.map(String).filter((sid) => owned.has(sid)))];
}
// Shared validation for package availability + booking-rule fields (used on
// create and update). image: a hosted URL. slots: the package's own bookable
// times. advanceDays: minimum notice before the booking date. dailyCapacity:
// max active bookings of this package per day (0 = unlimited). validFrom/validTo:
// the date window the package can be booked within.
const packageRuleRules = [
  body('image').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('slots').optional().isArray({ max: 48 }),
  body('slots.*').optional().isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM".'),
  body('advanceDays').optional().isInt({ min: 0, max: 365 }),
  body('dailyCapacity').optional().isInt({ min: 0, max: 100000 }),
  body('validFrom').optional({ nullable: true }).isString().isLength({ min: 10, max: 10 }),
  body('validTo').optional({ nullable: true }).isString().isLength({ min: 10, max: 10 }),
];
router.post('/provider/packages', auth, role('provider', 'admin'),
  [
    body('name').isString().trim().isLength({ min: 2, max: 200 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('serviceIds').isArray({ min: 1, max: 50 }),
    body('price').isFloat({ min: 0, max: 1000000 }),
    body('universalPackageId').optional().isString().isLength({ max: 100 }),
    ...packageRuleRules,
  ],
  validate,
  (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const serviceIds = cleanServiceIds(provider, req.body.serviceIds);
    if (!serviceIds || !serviceIds.length) return res.status(400).json({ success: false, message: 'Select at least one of your own services for the package.' });
    let universalPackageId = null;
    if (req.body.universalPackageId) {
      const up = universalPackages.find((u) => u.id === req.body.universalPackageId && u.active);
      if (!up) return res.status(400).json({ success: false, message: 'Unknown universal package.' });
      universalPackageId = up.id;
    }
    const pkg = {
      id: id('pkg'), providerId: provider.id, name: req.body.name, description: req.body.description || '',
      serviceIds, price: Number(req.body.price), universalPackageId, active: true, createdAt: now(),
      image: req.body.image || null,
      slots: Array.isArray(req.body.slots) ? [...req.body.slots] : [],
      advanceDays: req.body.advanceDays !== undefined ? Number(req.body.advanceDays) : 0,
      dailyCapacity: req.body.dailyCapacity !== undefined ? Number(req.body.dailyCapacity) : 0,
      validFrom: req.body.validFrom || null,
      validTo: req.body.validTo || null,
    };
    packages.unshift(pkg);
    recordAudit({ actorId: req.user.id, action: 'package.create', entity: 'package', entityId: pkg.id, meta: { providerId: provider.id } });
    ok(res, pkg, 'Package created.', 201);
  }
);
router.patch('/provider/packages/:packageId', auth, role('provider', 'admin'),
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('serviceIds').optional().isArray({ min: 1, max: 50 }),
    body('price').optional().isFloat({ min: 0, max: 1000000 }),
    body('active').optional().isBoolean(),
    ...packageRuleRules,
  ],
  validate,
  (req, res) => {
    const provider = resolveActingProvider(req, providers);
    if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
    const pkg = packages.find((p) => p.id === req.params.packageId && p.providerId === provider.id);
    if (!pkg) return res.status(404).json({ success: false, message: 'Package not found.' });
    if (req.body.name !== undefined) pkg.name = req.body.name;
    if (req.body.description !== undefined) pkg.description = req.body.description;
    if (req.body.price !== undefined) pkg.price = Number(req.body.price);
    if (req.body.active !== undefined) pkg.active = Boolean(req.body.active);
    if (req.body.image !== undefined) pkg.image = req.body.image || null;
    if (req.body.slots !== undefined) pkg.slots = Array.isArray(req.body.slots) ? [...req.body.slots] : [];
    if (req.body.advanceDays !== undefined) pkg.advanceDays = Number(req.body.advanceDays);
    if (req.body.dailyCapacity !== undefined) pkg.dailyCapacity = Number(req.body.dailyCapacity);
    if (req.body.validFrom !== undefined) pkg.validFrom = req.body.validFrom || null;
    if (req.body.validTo !== undefined) pkg.validTo = req.body.validTo || null;
    if (req.body.serviceIds !== undefined) {
      const clean = cleanServiceIds(provider, req.body.serviceIds);
      if (!clean || !clean.length) return res.status(400).json({ success: false, message: 'Select at least one of your own services.' });
      pkg.serviceIds = clean;
    }
    if (req.body.universalPackageId !== undefined) {
      if (!req.body.universalPackageId) { pkg.universalPackageId = null; }
      else {
        const up = universalPackages.find((u) => u.id === req.body.universalPackageId && u.active);
        if (!up) return res.status(400).json({ success: false, message: 'Unknown universal package.' });
        pkg.universalPackageId = up.id;
      }
    }
    persistItem('packages', pkg);
    recordAudit({ actorId: req.user.id, action: 'package.update', entity: 'package', entityId: pkg.id });
    ok(res, pkg, 'Package updated.');
  }
);
router.delete('/provider/packages/:packageId', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const idx = packages.findIndex((p) => p.id === req.params.packageId && p.providerId === provider.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Package not found.' });
  packages.splice(idx, 1);
  recordAudit({ actorId: req.user.id, action: 'package.remove', entity: 'package', entityId: req.params.packageId });
  ok(res, { id: req.params.packageId }, 'Package removed.');
});
router.get('/provider/packages', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  ok(res, packages.filter((p) => p.providerId === provider.id));
});

// --- Universal package catalog (admin-defined; corporate-eligible mapping) ---
// Public: the Hospitra Universal Package catalogue (active only). No auth — the
// user platform displays these on the discovery page. Only safe display fields
// are stored on a universal package (name, description, components, indicative
// price), so this is safe to expose.
router.get('/universal-packages', (req, res) => {
  // ENH-4: booking slots for universal packages come from Hospitra's
  // 'packages'-scope master templates — the client falls back to its static
  // list only when no template is published.
  const packageGrid = masterGridForScope(slotTemplates, 'packages');
  // ?city= narrows to packages serviceable there; a package with no cities
  // configured is available everywhere (admin hasn't restricted it).
  const city = String(req.query.city || '').trim().toLowerCase();
  const pkgs = universalPackages
    .filter((u) => u.active)
    .filter((u) => !city || !(u.cities || []).length || u.cities.some((c) => String(c).toLowerCase() === city))
    .map((u) => {
      // A historic mapping can outlive a provider storefront. Discovery cards
      // must count only providers a patient can actually select now, including
      // the current city scope when one was supplied.
      const providerCount = (u.mappedProviderIds || []).filter((providerId) => {
        const provider = providers.find((item) => item.id === providerId && isPublicProvider(item));
        if (!provider) return false;
        const providerCity = String(provider.city || provider.location || '').trim().toLowerCase();
        return !city || !providerCity || providerCity.includes(city);
      }).length;
      return { ...u, providerCount, slots: packageGrid };
    });
  ok(res, pkgs);
});
router.get('/admin/universal-packages', auth, role('admin'), (req, res) => ok(res, universalPackages.slice()));
router.post('/admin/universal-packages', auth, role('admin'),
  [
    body('name').isString().trim().isLength({ min: 2, max: 200 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('components').optional().isArray({ max: 50 }),
    body('indicativePrice').optional().isFloat({ min: 0, max: 1000000 }),
    body('cities').optional().isArray({ max: 50 }),
    body('consultationIncluded').optional().isBoolean(),
    body('reportsIncluded').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    const up = {
      id: id('upkg'), name: req.body.name, description: req.body.description || '',
      // `components` = the tests included; consultation/reports are separate
      // flags so the booking page can show them as distinct package contents.
      components: Array.isArray(req.body.components) ? req.body.components.map(String).slice(0, 50) : [],
      consultationIncluded: Boolean(req.body.consultationIncluded),
      reportsIncluded: req.body.reportsIncluded !== undefined ? Boolean(req.body.reportsIncluded) : true,
      indicativePrice: req.body.indicativePrice !== undefined ? Number(req.body.indicativePrice) : null,
      cities: Array.isArray(req.body.cities) ? req.body.cities.map((c) => String(c).trim()).filter(Boolean).slice(0, 50) : [],
      active: true, createdAt: now(),
    };
    universalPackages.unshift(up);
    recordAudit({ actorId: req.user.id, action: 'universal_package.create', entity: 'universalPackage', entityId: up.id });
    ok(res, up, 'Universal package created.', 201);
  }
);
router.patch('/admin/universal-packages/:id', auth, role('admin'),
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('components').optional().isArray({ max: 50 }),
    body('indicativePrice').optional().isFloat({ min: 0, max: 1000000 }),
    body('cities').optional().isArray({ max: 50 }),
    body('consultationIncluded').optional().isBoolean(),
    body('reportsIncluded').optional().isBoolean(),
    body('active').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    const up = universalPackages.find((u) => u.id === req.params.id);
    if (!up) return res.status(404).json({ success: false, message: 'Universal package not found.' });
    if (req.body.name !== undefined) up.name = req.body.name;
    if (req.body.description !== undefined) up.description = req.body.description;
    if (req.body.components !== undefined) up.components = (req.body.components || []).map(String).slice(0, 50);
    if (req.body.indicativePrice !== undefined) up.indicativePrice = Number(req.body.indicativePrice);
    if (req.body.cities !== undefined) up.cities = (req.body.cities || []).map((c) => String(c).trim()).filter(Boolean).slice(0, 50);
    if (req.body.consultationIncluded !== undefined) up.consultationIncluded = Boolean(req.body.consultationIncluded);
    if (req.body.reportsIncluded !== undefined) up.reportsIncluded = Boolean(req.body.reportsIncluded);
    if (req.body.active !== undefined) up.active = Boolean(req.body.active);
    persistItem('universalPackages', up);
    recordAudit({ actorId: req.user.id, action: 'universal_package.update', entity: 'universalPackage', entityId: up.id });
    ok(res, up, 'Universal package updated.');
  }
);
router.delete('/admin/universal-packages/:id', auth, role('admin'), (req, res) => {
  const idx = universalPackages.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Universal package not found.' });
  universalPackages.splice(idx, 1);
  recordAudit({ actorId: req.user.id, action: 'universal_package.remove', entity: 'universalPackage', entityId: req.params.id });
  ok(res, { id: req.params.id }, 'Universal package removed.');
});

// Map/unmap participating providers to a universal package.
// Body: { providerIds: string[] } — replaces the full list.
router.patch('/admin/universal-packages/:id/providers', auth, role('admin'),
  [ body('providerIds').isArray({ max: 200 }) ],
  validate,
  (req, res) => {
    const up = universalPackages.find((u) => u.id === req.params.id);
    if (!up) return res.status(404).json({ success: false, message: 'Universal package not found.' });
    const validIds = (req.body.providerIds || []).map(String).filter((pid) => providers.some((p) => p.id === pid));
    up.mappedProviderIds = validIds;
    persistItem('universalPackages', up);
    recordAudit({ actorId: req.user.id, action: 'universal_package.map_providers', entity: 'universalPackage', entityId: up.id });
    ok(res, up, 'Provider mapping updated.');
  }
);

// Return providers mapped to a given universal package (public — used in booking flow).
// Pass ?lat=&lng= (the patient's location) to get real distanceKm per provider,
// nearest-first — powers the "Show Nearby Providers" step of the package flow.
router.get('/universal-packages/:id/providers', (req, res) => {
  const up = universalPackages.find((u) => u.id === req.params.id && u.active);
  if (!up) return res.status(404).json({ success: false, message: 'Package not found.' });
  const date = String(req.query.date || '');
  const slot = String(req.query.slot || '');
  const city = String(req.query.city || '').trim().toLowerCase();
  const mapped = (up.mappedProviderIds || []).flatMap((pid) => {
    const p = providers.find((pr) => pr.id === pid && isPublicProvider(pr));
    if (!p) return [];
    const providerCity = String(p.city || p.location || '').toLowerCase();
    if (city && providerCity && !providerCity.includes(city)) return [];
    if (date && slot && providerPackageSlotUnavailable(p, date, slot)) return [];
    const enriched = enrichProvider(p);
    const dKm = haversineKm(req.query.lat, req.query.lng, p.lat, p.lng);
    if (dKm !== null) enriched.distanceKm = Math.round(dKm * 10) / 10;
    return [enriched];
  });
  mapped.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  ok(res, mapped);
});

// Package-first flow chooses the slot before the provider. A slot is presented
// only when at least one live mapped provider can currently fulfil it.
router.get('/universal-packages/:id/slots', (req, res) => {
  const up = universalPackages.find((u) => u.id === req.params.id && u.active);
  if (!up) return res.status(404).json({ success: false, message: 'Package not found.' });
  const date = String(req.query.date || '');
  const city = String(req.query.city || '').trim().toLowerCase();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ success: false, message: 'Date must be YYYY-MM-DD.' });
  const liveProviders = (up.mappedProviderIds || [])
    .map((pid) => providers.find((p) => p.id === pid && isPublicProvider(p)))
    .filter(Boolean)
    .filter((provider) => !city || !String(provider.city || provider.location || '').trim() || String(provider.city || provider.location).toLowerCase().includes(city));
  const configured = masterGridForScope(slotTemplates, 'packages');
  const candidates = configured.length ? configured : PACKAGE_FALLBACK_SLOTS;
  ok(res, candidates.filter((slot) => liveProviders.some((provider) => !providerPackageSlotUnavailable(provider, date, slot))));
});

// Validate a coupon against a universal package BEFORE booking (the "Apply
// Corporate Coupon → Validate → Calculate Discount" step). Auth'd so corporate
// codes can't be enumerated anonymously; the discount is still recomputed
// server-side at booking time — this is a preview, not a price lock.
router.post('/universal-packages/:id/validate-coupon', auth,
  [ body('coupon').optional().isString().isLength({ max: 32 }) ],
  validate,
  (req, res) => {
    const up = universalPackages.find((u) => u.id === req.params.id && u.active);
    if (!up) return res.status(404).json({ success: false, message: 'Package not found.' });
    const basePrice = Number(up.indicativePrice) || 0;
    const { percent, company } = resolveCoupon(req.body.coupon, req.user);
    const discount = Math.round((basePrice * percent) / 100);
    ok(res, {
      valid: percent > 0,
      discountPercent: percent,
      basePrice,
      discount,
      finalAmount: Math.max(0, basePrice - discount),
      companyName: company ? company.name : null,
    }, percent > 0 ? 'Coupon applied.' : 'This coupon is not valid.');
  }
);

// Single universal package (public — the package-booking landing/detail).
// `bookable` tells the UI whether a price + ≥1 mapped provider exist; the
// providerCount is the number of mapped providers actually live on the platform.
router.get('/universal-packages/:id', (req, res) => {
  const up = universalPackages.find((u) => u.id === req.params.id && u.active);
  if (!up) return res.status(404).json({ success: false, message: 'Package not found.' });
  const liveProviders = (up.mappedProviderIds || []).filter((pid) => providers.some((p) => p.id === pid && isPublicProvider(p)));
  const price = Number(up.indicativePrice) || 0;
  ok(res, { ...up, providerCount: liveProviders.length, bookable: price > 0 && liveProviders.length > 0 });
});

// Book a Hospitra (universal) package: package-first flow — slot + coupon are
// chosen, THEN a Hospitra-mapped provider fulfils it. Distinct from the generic
// /bookings (provider-storefront) path: the price is the platform-set package
// price (not a provider's), payment is ONLINE-ONLY, and the booking carries an
// HPKG id. It still writes a normal `bookings` record so provider dashboards,
// admin alerts and the reports flow consume it unchanged.
router.post('/universal-packages/:id/book', auth,
  [
    body('providerId').isString().trim().notEmpty().withMessage('Select a provider.'),
    body('date').isString().trim().notEmpty().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
    body('slot').isString().trim().notEmpty().matches(SLOT_REGEX).withMessage('Pick a valid time slot.'),
    body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet', 'PayOnline']).withMessage('Hospitra packages require online payment.'),
    body('coupon').optional().isString().isLength({ max: 32 }),
    body('city').optional().isString().isLength({ max: 100 }),
    body('patient.name').optional().isString().isLength({ max: 100 }),
    body('patient.phone').optional().isString().isLength({ max: 20 }),
    // values:'falsy' — booking forms prefill email from the account and may
    // submit '' for phone/OTP-registered users; default optional() only skips
    // undefined, which would 400 the whole booking.
    body('patient.email').optional({ values: 'falsy' }).isEmail(),
    body('familyMemberId').optional().isString().isLength({ max: 100 }),
  ],
  validate,
  (req, res) => {
    const up = universalPackages.find((u) => u.id === req.params.id && u.active);
    if (!up) return res.status(404).json({ success: false, message: 'Package not found.' });

    // The package's platform-set price is the basis — not a provider's. A package
    // with no price configured isn't bookable yet (admin must set indicativePrice).
    const basePrice = Number(up.indicativePrice) || 0;
    if (basePrice <= 0) return res.status(400).json({ success: false, message: 'This package is not available for booking yet.' });
    const bookingCity = String(req.body.city || '').trim().toLowerCase();
    if ((up.cities || []).length && (!bookingCity || !up.cities.some((city) => String(city).toLowerCase() === bookingCity))) {
      return res.status(400).json({ success: false, message: 'This package is not available in the selected city.' });
    }

    if (req.body.date < new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ success: false, message: 'Please choose a future date.' });
    }

    // Provider must be one Hospitra has mapped to THIS package (price/integrity
    // guard — you can't redirect a package to an arbitrary storefront).
    const provider = providers.find((p) => p.id === req.body.providerId && isPublicProvider(p));
    if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
    if (!(up.mappedProviderIds || []).includes(provider.id)) {
      return res.status(400).json({ success: false, message: 'This provider is not available for the selected package.' });
    }
    const providerCity = String(provider.city || provider.location || '').trim().toLowerCase();
    if (bookingCity && providerCity && !providerCity.includes(bookingCity)) {
      return res.status(400).json({ success: false, message: 'This provider is not available in the selected city.' });
    }

    // Online-only: the validator already rejects Cash/PayAtCentre; default to
    // a generic online intent when the caller omits a specific rail.
    const paymentMethod = req.body.paymentMethod || 'PayOnline';

    const configuredSlots = masterGridForScope(slotTemplates, 'packages');
    const allowedSlots = configuredSlots.length ? configuredSlots : PACKAGE_FALLBACK_SLOTS;
    if (!allowedSlots.includes(req.body.slot)) {
      return res.status(400).json({ success: false, message: 'Select one of the available package slots.' });
    }

    // Package bookings are a unit (no doctor targeting) → provider-wide slot guards.
    if (providerPackageSlotUnavailable(provider, req.body.date, req.body.slot)) {
      return res.status(409).json({ success: false, message: 'That time slot is no longer available. Please choose another slot.' });
    }

    const resolved = resolveBookingPatient(req);
    if (resolved.error) return res.status(404).json({ success: false, message: resolved.error });
    const { patientInfo, resolvedFamilyId } = resolved;

    const { percent: discountPercent, company: couponCompany } = resolveCoupon(req.body.coupon, req.user);
    const discount = Math.round((basePrice * discountPercent) / 100);
    const amount = Math.max(0, basePrice - discount);

    const item = {
      id: id('booking'),
      bookingId: packageBookingCode(),
      userId: req.user.id,
      providerId: provider.id,
      serviceId: null,
      packageId: null,
      universalPackageId: up.id,
      packageName: up.name,
      doctorId: null,
      date: req.body.date,
      slot: req.body.slot,
      patient: patientInfo,
      familyMemberId: resolvedFamilyId,
      basePrice,
      amount,
      discount,
      discountPercent,
      coupon: req.body.coupon ? String(req.body.coupon).toUpperCase() : null,
      couponCompanyId: couponCompany?.id || null,
      // Snapshot the fulfilment obligation at booking time. Admins may later
      // edit or remove the package, but that must not silently change what the
      // provider owes for an existing booking.
      reportsRequired: up.reportsIncluded !== false,
      paymentMethod,
      paymentStatus: paymentStatusFor(amount, paymentMethod),
      status: 'pending',
      source: 'universal_package',
      createdAt: now(),
      updatedAt: now(),
    };
    bookings.unshift(item);
    recordAudit({ actorId: req.user.id, action: 'booking.create', entity: 'booking', entityId: item.bookingId, meta: { universalPackageId: up.id } });
    if (item.amount) invoices.unshift(buildInvoice(item));
    addNotification(req.user.id, 'Package booking received', `${up.name} booked at ${provider.name} — ${item.bookingId}.`, 'WhatsApp');
    addNotification(req.user.id, 'Confirmation sent', `Email + SMS sent for ${item.bookingId}.`, 'Email');
    if (resolvedFamilyId && patientInfo.phone && patientInfo.phone !== req.user.phone) {
      dispatchNotification({
        user: { name: patientInfo.name, phone: patientInfo.phone, email: patientInfo.email || req.user.email },
        channel: 'SMS',
        title: 'Booking confirmation',
        message: `${item.bookingId} (${up.name}) at ${provider.name} on ${item.date} ${item.slot}. Booked by ${req.user.name}.`,
      }).catch((err) => {
        console.error('[notify] family-member package booking SMS failed:', err && err.message);
        recordAudit({ actorId: req.user.id, action: 'notification.failed', entity: 'booking', entityId: item.bookingId, meta: { channel: 'SMS' } });
      });
    }
    if (provider.ownerUserId) addNotification(provider.ownerUserId, 'New booking request', `${item.bookingId} (${up.name}) is waiting for review.`);
    // Package-flow fan-out: super admin always; corporate HR when the booking
    // used their company's coupon (in-app only — no external send to HR/admin).
    users.filter((u) => u.role === 'admin').forEach((admin) =>
      addNotification(admin.id, 'New package booking', `${item.bookingId} — ${up.name} at ${provider.name} on ${item.date} ${item.slot}.`));
    if (couponCompany && discountPercent > 0) {
      const hr = users.find((u) => u.role === 'corporate' && u.companyId === couponCompany.id);
      if (hr) addNotification(hr.id, 'Employee package booking', `${up.name} booked with the ${couponCompany.code} corporate benefit (${discountPercent}% off) — ${item.bookingId}.`);
    }
    ok(res, enrichBooking(item), 'Package booking created.', 201);
  }
);

router.patch('/provider/bookings/:bookingId/status', auth, role('provider', 'admin'),
  [
    body('status').isIn(['pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'rejected']),
    body('rejectionReason').optional().isString().isLength({ max: 500 }),
    body('deliveryNotes').optional().isString().isLength({ max: 1000 }),
    body('proof').optional().isString().isLength({ max: 1000 }),
  ],
  validate,
  async (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.id === req.params.bookingId || bookingItem.bookingId === req.params.bookingId);
  if (!item) return res.status(404).json({ success: false, message: 'Booking not found.' });
  // 🔒 Ownership — providers may only update their own bookings.
  if (req.user.role !== 'admin' && item.providerId !== req.user.providerId) {
    return res.status(403).json({ success: false, message: "You can't update bookings that don't belong to your storefront." });
  }
  const allowedTransitions = {
    pending: new Set(['confirmed', 'rejected', 'cancelled']),
    confirmed: new Set(['checked_in', 'cancelled']),
    checked_in: new Set(['in_progress']),
    in_progress: new Set(['completed']),
  };
  if (req.user.role !== 'admin' && req.body.status !== item.status && !allowedTransitions[item.status]?.has(req.body.status)) {
    return res.status(409).json({ success: false, message: `Booking cannot move from ${item.status} to ${req.body.status}.` });
  }
  if (req.body.status === 'completed') {
    // The universal-package flow promises report delivery before completion.
    // Only a provider-issued report satisfies that promise; a document the
    // patient uploaded for reference must not unlock completion. Older package
    // bookings predate the reportsRequired snapshot, so fall back to the
    // package configuration (universal packages default to reports included).
    const universalPackage = item.universalPackageId
      ? universalPackages.find((pkg) => pkg.id === item.universalPackageId)
      : null;
    const reportsRequired = item.reportsRequired !== undefined
      ? Boolean(item.reportsRequired)
      : Boolean(item.universalPackageId && universalPackage?.reportsIncluded !== false);
    const providerReportUploaded = reports.some((report) =>
      (report.bookingId === item.bookingId || report.bookingId === item.id) &&
      report.uploadedBy === 'provider');
    if (reportsRequired && !providerReportUploaded) {
      return res.status(409).json({
        success: false,
        message: 'Upload at least one patient report before completing this package booking.',
      });
    }
  }
  const wasRejected = item.status !== 'rejected' && req.body.status === 'rejected';
  item.status = req.body.status;
  item.updatedAt = now();
  if (req.body.deliveryNotes) item.deliveryNotes = req.body.deliveryNotes;
  if (req.body.proof) item.proof = req.body.proof;
  if (req.body.rejectionReason) item.rejectionReason = String(req.body.rejectionReason).slice(0, 500);
  if (item.status === 'completed') item.completedAt = now();
  await persistItem('bookings', item);

  // PRD §6: "If rejected by provider — System notifies user & suggests alternate providers."
  // Find up to 3 nearby providers that offer a matching service (same serviceType or
  // specialty) and attach them to the notification + the booking record so the
  // frontend can render a single-tap "rebook here" CTA.
  if (wasRejected) {
    const originalService = services.find((s) => s.id === item.serviceId);
    const sameType = originalService?.serviceType;
    const alternates = providers
      .filter((p) => p.id !== item.providerId && p.status === 'verified')
      .filter((p) => {
        const owned = services.filter((s) => s.providerId === p.id && s.active !== false);
        return owned.some((s) => s.serviceType === sameType || s.specialty === originalService?.specialty);
      })
      .sort((a, b) => (a.distanceKm || 99) - (b.distanceKm || 99))
      .slice(0, 3)
      .map((p) => ({
        id: p.id,
        name: p.name,
        location: p.location,
        rating: p.rating,
        distanceKm: p.distanceKm,
        matchedService: services.find((s) => s.providerId === p.id && (s.serviceType === sameType || s.specialty === originalService?.specialty))?.id,
      }));
    item.alternates = alternates;
    await persistItem('bookings', item);
    const provider = providers.find((p) => p.id === item.providerId);
    addNotification(
      item.userId,
      'Booking declined — alternate providers ready',
      alternates.length
        ? `${provider?.name || 'The provider'} could not confirm your ${originalService?.name || 'appointment'}. We've lined up ${alternates.length} nearby ${alternates.length === 1 ? 'option' : 'options'}: ${alternates.map((a) => a.name).join(', ')}. Open My Bookings to rebook with one tap.`
        : `${provider?.name || 'The provider'} could not confirm your appointment. Please search again to find an alternative.`,
      'WhatsApp',
      { alternates },
    );
  } else {
    addNotification(item.userId, 'Booking status updated', `${item.bookingId} is now ${item.status}.`, 'SMS');
  }
  ok(res, enrichBooking(item), 'Booking updated.');
});
router.post('/provider/reports', auth, role('provider', 'admin'),
  [
    body('bookingId').isString().trim().notEmpty(),
    body('title').isString().trim().isLength({ min: 2, max: 200 }),
    body('summary').optional().isString().isLength({ max: 1000 }),
    body('storageKey').isString().matches(/^[A-Za-z0-9._-]+$/).isLength({ max: 200 }),
    body('reportType').optional().isString().isLength({ max: 100 }),
  ],
  validate,
  (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.bookingId === req.body.bookingId || bookingItem.id === req.body.bookingId);
  if (!item) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (req.user.role !== 'admin' && item.providerId !== req.user.providerId) {
    return res.status(403).json({ success: false, message: "You can't upload reports for another provider's booking." });
  }
  if (!claimPrivateUpload(req, req.body.storageKey)) return res.status(400).json({ success: false, message: 'Upload token is invalid or expired.' });
  const provider = providers.find((providerItem) => providerItem.id === item.providerId);
  const bookedService = services.find((s) => s.id === item.serviceId);
  const report = {
    id: id('report'),
    userId: item.userId,
    bookingId: item.bookingId,
    title: req.body.title,
    providerName: provider?.name,
    reportType: req.body.reportType || 'Consultation',
    uploadedBy: 'provider',
    status: 'Available',
    uploadedAt: now(),
    summary: req.body.summary || '',
    // New reports are private-only. fileUrl remains on the model solely so
    // historic records can still be read through the authenticated route.
    fileUrl: null,
    storageKey: req.body.storageKey || null,
    patientName: item.patient?.name || null,
    serviceName: bookedService?.name || item.packageName || null,
  };
  reports.unshift(report);
  addNotification(item.userId, 'Report available', `${report.title} from ${provider?.name} is ready.`, 'Email');
  ok(res, enrichReport(report), 'Report uploaded.', 201);
});

router.post('/provider/report-upload', auth, role('provider', 'admin'), privateUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'File required.' });
  if (req.file.size > 10 * 1024 * 1024) { deletePrivateFile(req.file.filename); return res.status(413).json({ success: false, message: 'Report files must be 10 MB or smaller.' }); }
  if (!REPORT_FILE_MIMES.has(req.file.mimetype)) { deletePrivateFile(req.file.filename); return res.status(415).json({ success: false, message: 'Reports must be PDF, JPEG, PNG, or WebP files.' }); }
  const provider = resolveActingProvider(req, providers);
  if (!provider) { deletePrivateFile(req.file.filename); return res.status(400).json({ success: false, message: 'Provider not linked to your account.' }); }
  registerPrivateUpload(req, req.file);
  ok(res, { storageKey: req.file.filename, originalName: req.file.originalname, mime: req.file.mimetype, size: req.file.size }, 'Report file stored securely.', 201);
});

router.get('/reports/:reportId/file', auth, (req, res) => {
  const report = reports.find((r) => r.id === req.params.reportId);
  if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });
  const booking = bookings.find((b) => b.bookingId === report.bookingId || b.id === report.bookingId);
  const allowed = req.user.role === 'admin' || report.userId === req.user.id ||
    (req.user.role === 'provider' && booking?.providerId === req.user.providerId);
  if (!allowed) return res.status(404).json({ success: false, message: 'Report not found.' });
  if (report.storageKey) {
    const filePath = privateFilePath(report.storageKey);
    if (!filePath) return res.status(404).json({ success: false, message: 'Report file not found.' });
    res.set('Cache-Control', 'private, no-store');
    return res.sendFile(filePath);
  }
  if (report.fileUrl) return res.redirect(report.fileUrl);
  return res.status(404).json({ success: false, message: 'Report file not found.' });
});
// Resolve a report the acting provider may mutate. Returns null when the
// report doesn't exist, was uploaded by the patient (never provider-mutable),
// or belongs to another provider — callers answer 404 in every case so report
// IDs can't be enumerated.
function findMutableProviderReport(req) {
  const idx = reports.findIndex((r) => r.id === req.params.reportId);
  if (idx === -1) return null;
  const report = reports[idx];
  if (report.uploadedBy === 'patient') return null;
  if (req.user.role !== 'admin') {
    const booking = bookings.find((b) => b.bookingId === report.bookingId || b.id === report.bookingId);
    if (!booking || booking.providerId !== req.user.providerId) return null;
  }
  return { report, idx };
}

router.delete('/provider/reports/:reportId', auth, role('provider', 'admin'), (req, res) => {
  const found = findMutableProviderReport(req);
  if (!found) return res.status(404).json({ success: false, message: 'Report not found.' });
  deletePrivateFile(found.report.storageKey);
  reports.splice(found.idx, 1);
  ok(res, {}, 'Report deleted.');
});
router.patch('/provider/reports/:reportId/file', auth, role('provider', 'admin'),
  [body('storageKey').isString().matches(/^[A-Za-z0-9._-]+$/).isLength({ max: 200 })],
  validate,
  (req, res) => {
    const found = findMutableProviderReport(req);
    if (!found) return res.status(404).json({ success: false, message: 'Report not found.' });
    if (!claimPrivateUpload(req, req.body.storageKey)) return res.status(400).json({ success: false, message: 'Upload token is invalid or expired.' });
    deletePrivateFile(found.report.storageKey);
    found.report.storageKey = req.body.storageKey;
    found.report.fileUrl = null;
    found.report.uploadedAt = now();
    persistItem('reports', found.report);
    ok(res, enrichReport(found.report), 'Report file updated.');
  });
// Explicit "Send to user" (ENH-5). Upload already notifies once; this lets the
// provider (re)send after a re-upload or if the patient missed it.
router.post('/provider/reports/:reportId/send', auth, role('provider', 'admin'), (req, res) => {
  const found = findMutableProviderReport(req);
  if (!found) return res.status(404).json({ success: false, message: 'Report not found.' });
  addNotification(found.report.userId, 'Report available', `${found.report.title} from ${found.report.providerName || 'your provider'} is ready.`, 'Email');
  found.report.sentAt = now();
  persistItem('reports', found.report);
  ok(res, enrichReport(found.report), 'Report sent to the patient.');
});

// --- Patient-uploaded documents (MVP #5: users manage files on their own bookings) ---
// A user may upload / delete / replace ONLY documents they uploaded themselves
// (uploadedBy: 'patient'). Provider-issued medical reports are never mutable here.
router.post('/user/upload', auth, privateUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'File required.' });
  if (req.file.size > 10 * 1024 * 1024) { deletePrivateFile(req.file.filename); return res.status(413).json({ success: false, message: 'Documents must be 10 MB or smaller.' }); }
  if (!REPORT_FILE_MIMES.has(req.file.mimetype)) { deletePrivateFile(req.file.filename); return res.status(415).json({ success: false, message: 'Documents must be PDF, JPEG, PNG, or WebP files.' }); }
  registerPrivateUpload(req, req.file);
  ok(res, { storageKey: req.file.filename, originalName: req.file.originalname, mime: req.file.mimetype, size: req.file.size }, 'File stored securely.', 201);
});

router.post('/user/reports', auth,
  [
    body('bookingId').isString().trim().notEmpty(),
    body('title').isString().trim().isLength({ min: 2, max: 200 }),
    body('storageKey').isString().matches(/^[A-Za-z0-9._-]+$/).isLength({ max: 200 }),
    body('reportType').optional().isString().isLength({ max: 100 }),
  ],
  validate,
  (req, res) => {
    const item = bookings.find((b) => b.bookingId === req.body.bookingId || b.id === req.body.bookingId);
    // 404 (not 403) when the booking isn't the caller's — don't leak existence.
    if (!item || item.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });
    if (!claimPrivateUpload(req, req.body.storageKey)) return res.status(400).json({ success: false, message: 'Upload token is invalid or expired.' });
    const provider = providers.find((p) => p.id === item.providerId);
    const bookedService = services.find((s) => s.id === item.serviceId);
    const report = {
      id: id('report'),
      userId: req.user.id,
      bookingId: item.bookingId,
      title: req.body.title,
      providerName: provider?.name,
      reportType: req.body.reportType || 'Others',
      uploadedBy: 'patient',
      status: 'Available',
      uploadedAt: now(),
      summary: '',
      fileUrl: null,
      storageKey: req.body.storageKey,
      patientName: item.patient?.name || null,
      serviceName: bookedService?.name || item.packageName || null,
    };
    reports.unshift(report);
    ok(res, enrichReport(report), 'Document uploaded.', 201);
  });

router.delete('/user/reports/:reportId', auth, (req, res) => {
  const idx = reports.findIndex((r) => r.id === req.params.reportId);
  if (idx === -1 || reports[idx].userId !== req.user.id || reports[idx].uploadedBy !== 'patient') {
    return res.status(404).json({ success: false, message: 'Document not found.' });
  }
  deletePrivateFile(reports[idx].storageKey);
  reports.splice(idx, 1);
  ok(res, {}, 'Document deleted.');
});

router.patch('/user/reports/:reportId/file', auth,
  [body('storageKey').isString().matches(/^[A-Za-z0-9._-]+$/).isLength({ max: 200 })],
  validate,
  (req, res) => {
    const report = reports.find((r) => r.id === req.params.reportId);
    if (!report || report.userId !== req.user.id || report.uploadedBy !== 'patient') {
      return res.status(404).json({ success: false, message: 'Document not found.' });
    }
    if (!claimPrivateUpload(req, req.body.storageKey)) return res.status(400).json({ success: false, message: 'Upload token is invalid or expired.' });
    deletePrivateFile(report.storageKey);
    report.storageKey = req.body.storageKey;
    report.fileUrl = null;
    report.uploadedAt = now();
    persistItem('reports', report);
    ok(res, enrichReport(report), 'Document replaced.');
  });

router.post('/provider/promotions', auth, role('provider', 'admin'), async (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const promotion = { id: id('promo'), providerId: provider.id, plan: req.body.plan || 'Featured listing', status: 'active', createdAt: now() };
  promotions.unshift(promotion);
  provider.featured = true;
  provider.promotion = { active: true, plan: promotion.plan, expiresAt: '2026-06-30' };
  await persistItem('providers', provider);
  ok(res, promotion, 'Promotion activated.', 201);
});

// 🔒 Pick a fixed allowlist of fields from `req.body` so attackers can't
// inject arbitrary fields (e.g. `status: 'resolved'`, `_id: 'foo'`, etc).
function pick(source, keys) {
  const out = {};
  for (const key of keys) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

function safeRelativePath(value, fallback = '/') {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 300) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  try {
    const decoded = decodeURIComponent(raw).toLowerCase();
    if (decoded.startsWith('//') || decoded.includes('\\') || decoded.startsWith('/javascript:')) return fallback;
  } catch {
    return fallback;
  }
  return raw;
}

function paymentStatusFor(amount, method) {
  if (!amount) return 'not_required';
  if (method === 'Cash' || method === 'PayAtCentre') return 'pay_at_center';
  // Gate on the live gateway, NOT NODE_ENV: when PAYMENT_ENABLED is off (dark)
  // there is no gateway, so an online-method booking is 'pending' (collected at
  // the provider) — never 'pending_gateway' (which would wait forever for a
  // webhook that can't arrive) and never auto-'paid' in dev. When live, it's
  // 'pending_gateway' until the webhook confirms capture.
  return flagEnabled('PAYMENT_ENABLED', featureFlags) ? 'pending_gateway' : 'pending';
}

router.post('/partner-leads',
  [
    body('name').isString().trim().isLength({ min: 2, max: 200 }),
    body('email').isEmail().toLowerCase(),
    body('phone').isString().trim().isLength({ min: 8, max: 20 }),
    body('providerType').optional().isString().isLength({ max: 50 }),
    body('city').optional().isString().isLength({ max: 100 }),
    body('message').optional().isString().isLength({ max: 2000 }),
  ],
  validate,
  (req, res) => {
    const lead = {
      id: id('partner'),
      ...pick(req.body, ['name', 'email', 'phone', 'providerType', 'city', 'message']),
      status: 'new',
      createdAt: now(),
    };
    partnerLeads.unshift(lead);
    ok(res, lead, 'Partner request received.', 201);
  }
);

router.post('/corporate/requests',
  [
    body('companyName').optional().isString().isLength({ max: 200 }),
    body('contactName').optional().isString().isLength({ max: 200 }),
    body('email').optional().isEmail().toLowerCase(),
    body('phone').optional().isString().isLength({ max: 20 }),
    body('employees').optional().isInt({ min: 1, max: 1000000 }),
    body('message').optional().isString().isLength({ max: 2000 }),
  ],
  validate,
  (req, res) => {
    const lead = {
      id: id('corp-request'),
      ...pick(req.body, ['companyName', 'contactName', 'email', 'phone', 'employees', 'message']),
      status: 'new',
      createdAt: now(),
    };
    corporateRequests.unshift(lead);
    ok(res, lead, 'Corporate request received.', 201);
  }
);
// Resolve the company for the current corporate user. Admin can pass
// `companyId` query / body to target any company. Patient/provider users
// shouldn't reach these routes (role middleware blocks them).
function resolveCompany(req) {
  const targetId = req.user.role === 'admin'
    ? (req.query.companyId || req.body?.companyId || req.user.companyId)
    : req.user.companyId;
  if (!targetId) return null;
  return corporateCompanies.find((item) => item.id === targetId) || null;
}

router.get('/corporate/dashboard', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const emails = new Set((company.employees || []).map((item) => item.email?.toLowerCase()).filter(Boolean));
  const companyUsers = users.filter((item) => emails.has(item.email?.toLowerCase()));
  const companyBookingRecords = bookings.filter((item) => companyUsers.some((companyUser) => companyUser.id === item.userId));
  // Corporate users need operational totals and booking progress, not patient
  // identity or clinical details. Build an explicit projection instead of
  // reusing enrichBooking(), which intentionally contains patient data for the
  // patient/provider dashboards.
  const companyBookings = companyBookingRecords.map((item) => {
    const provider = providers.find((candidate) => candidate.id === item.providerId);
    return {
      id: item.id,
      bookingId: item.bookingId,
      provider: provider ? { id: provider.id, name: provider.name } : null,
      date: item.date,
      amount: item.amount,
      discount: item.discount || 0,
      status: item.status,
      source: item.source || null,
    };
  });
  const companyReports = reports.filter((report) => companyBookings.some((item) => item.bookingId === report.bookingId));
  const reportTypes = companyReports.reduce((counts, report) => {
    const type = report.reportType || 'Others';
    counts[type] = (counts[type] || 0) + 1;
    return counts;
  }, {});
  // Corporate receives aggregate analytics only - never employee report titles,
  // summaries, file URLs, patient names, or report identifiers.
  ok(res, { company, bookings: companyBookings, analytics: { employees: (company.employees || []).length, familyMembers: (company.employees || []).reduce((sum, item) => sum + Number(item.members || 0), 0), bookings: companyBookings.length, discountPercent: company.discountPercent, reportsGenerated: companyReports.length, reportTypes } });
});
router.post('/corporate/employees', auth, role('corporate', 'admin'),
  [
    body('name').isString().trim().isLength({ min: 2, max: 200 }),
    body('email').isEmail().toLowerCase(),
    body('phone').optional().isString().isLength({ max: 20 }),
    body('members').optional().isInt({ min: 0, max: 20 }),
  ],
  validate,
  (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const employee = {
    id: id('emp'),
    ...pick(req.body, ['name', 'email', 'phone', 'members']),
    status: 'invited',
  };
  company.employees = [employee, ...(company.employees || [])];
  persistItem('corporateCompanies', company);
  ok(res, employee, 'Employee invite generated.', 201);
});


router.get('/admin/dashboard', auth, role('admin'), (req, res) => {
  // Deleted providers remain in storage for audit/history and old booking
  // references, but they are not an actionable storefront and must disappear
  // from all admin provider collections (providers, verification and mapping).
  const visibleProviders = providers.filter((item) => item.status !== 'deleted');
  ok(res, {
    providers: paginate(req, visibleProviders.map((p) => enrichProvider(p, { includePrivate: true }))),
    bookings: paginate(req, bookings.map(enrichBooking)),
    users: paginate(req, users.map(publicUser)),
    partnerLeads: paginate(req, partnerLeads),
    corporateRequests: paginate(req, corporateRequests),
    emergencyRequests: paginate(req, emergencyRequests),
    promotions: paginate(req, promotions),
    analytics: {
      providers: visibleProviders.length,
      verifiedProviders: visibleProviders.filter((item) => item.status === 'verified').length,
      bookings: bookings.length,
      revenue: bookings.reduce((sum, item) => sum + item.amount, 0),
      leads: partnerLeads.length + corporateRequests.length,
      emergencyRequests: emergencyRequests.length,
    },
  });
});

// Admin: full detail for a single booking (patient + provider + payment + reports).
// Admin report tracking (PDF "Track Reports"): every uploaded report across the
// platform, newest first, with the parent booking's status/date attached.
router.get('/admin/reports', auth, role('admin'), (req, res) => {
  const enriched = reports.map((r) => {
    const booking = bookings.find((b) => b.bookingId === r.bookingId || b.id === r.bookingId);
    return {
      ...r,
      bookingStatus: booking?.status || null,
      bookingDate: booking?.date || null,
      packageName: booking?.packageName || null,
    };
  });
  ok(res, paginate(req, enriched.map(enrichReport)));
});

router.get('/admin/bookings/:bookingId', auth, role('admin'), (req, res) => {
  const booking = bookings.find((b) => b.id === req.params.bookingId || b.bookingId === req.params.bookingId);
  if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
  const provider = providers.find((p) => p.id === booking.providerId);
  const user = users.find((u) => u.id === booking.userId);
  const service = services.find((s) => s.id === booking.serviceId);
  const pkg = packages.find((p) => p.id === booking.packageId);
  const upkg = booking.universalPackageId ? universalPackages.find((u) => u.id === booking.universalPackageId) : null;
  const bookingReports = reports.filter((r) => r.bookingId === booking.bookingId);
  const paymentOrder = paymentOrders ? paymentOrders.find((po) => po.bookingId === booking.bookingId) : null;
  ok(res, {
    booking: { ...enrichBooking(booking), serviceDelivered: booking.status === 'completed', reportUploaded: bookingReports.length > 0, completionDate: booking.completedAt || null },
    patient: user ? { id: user.id, name: user.name, email: user.email, phone: user.phone, age: user.age, gender: user.gender } : (booking.patient || null),
    provider: provider ? enrichProvider(provider, { includePrivate: true }) : null,
    service: service ? { id: service.id, name: service.name, category: service.serviceType, price: service.price } : null,
    package: pkg ? { id: pkg.id, name: pkg.name, price: pkg.price } : null,
    universalPackage: upkg ? { id: upkg.id, name: upkg.name } : null,
    payment: { method: booking.paymentMethod, status: booking.paymentStatus, amount: booking.amount, discount: booking.discount || 0, finalAmount: booking.amount - (booking.discount || 0), coupon: booking.coupon || null, transactionId: paymentOrder?.razorpayOrderId || null },
    reports: bookingReports.map((r) => enrichReport(r)),
  });
});
router.patch('/admin/providers/:providerId/status', auth, role('admin'),
  [ body('status').isIn(['verified', 'pending', 'rejected', 'suspended', 'hidden', 'deleted']) ],
  validate,
  (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  provider.status = req.body.status;
  provider.verified = req.body.status === 'verified';
  persistItem('providers', provider);
  recordAudit({ actorId: req.user.id, action: `provider.status.${req.body.status}`, entity: 'provider', entityId: provider.id });
  ok(res, enrichProvider(provider, { includePrivate: true }), 'Provider status updated.');
});

router.delete('/admin/providers/:providerId', auth, role('admin'), (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  provider.status = 'deleted';
  provider.verified = false;
  persistItem('providers', provider);
  recordAudit({ actorId: req.user.id, action: 'provider.delete', entity: 'provider', entityId: provider.id });
  ok(res, { id: provider.id }, 'Provider deleted.');
});

// Admin edits a provider's classification (type) + specialties. Strict allowlist
// — never spread req.body. `type` is otherwise locked at creation.
router.patch('/admin/providers/:providerId', auth, role('admin'),
  [
    body('type').optional().isIn(['clinic', 'hospital', 'diagnostic']),
    body('specialties').optional().isArray({ max: 30 }),
  ],
  validate,
  (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const changed = [];
  if (req.body.type !== undefined) { provider.type = req.body.type; changed.push('type'); }
  if (Array.isArray(req.body.specialties)) {
    provider.specialties = req.body.specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 30);
    changed.push('specialties');
  }
  if (!changed.length) return ok(res, enrichProvider(provider, { includePrivate: true }), 'No changes.');
  persistItem('providers', provider);
  recordAudit({ actorId: req.user.id, action: 'provider.update', entity: 'provider', entityId: provider.id, meta: { fields: changed } });
  ok(res, enrichProvider(provider, { includePrivate: true }), 'Provider updated.');
});

// --- Ratings & feedback (Step 24) ---
router.post('/bookings/:bookingId/rate', auth,
  [
    body('rating').isFloat({ min: 1, max: 5 }),
    body('comment').optional().isString().isLength({ max: 600 }),
  ],
  validate,
  (req, res) => {
  const item = bookings.find((b) => b.id === req.params.bookingId || b.bookingId === req.params.bookingId);
  if (!item || item.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (item.status !== 'completed') return res.status(400).json({ success: false, message: 'You can rate only after the appointment.' });
  const rating = Math.max(1, Math.min(5, Number(req.body.rating) || 0));
  if (!rating) return res.status(400).json({ success: false, message: 'Rating 1–5 required.' });
  const review = { id: id('review'), bookingId: item.bookingId, providerId: item.providerId, userId: req.user.id, userName: req.user.name, rating, comment: String(req.body.comment || '').slice(0, 600), createdAt: now() };
  reviews.unshift(review);
  item.rated = true;
  item.userRating = rating;
  persistItem('bookings', item);
  recomputeProviderRating(item.providerId);
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider) persistItem('providers', provider);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'New rating received', `${rating}★ from ${req.user.name} for ${item.bookingId}.`, 'Dashboard');
  ok(res, review, 'Thanks for the feedback!', 201);
});

router.get('/providers/:providerId/reviews', (req, res) => {
  ok(res, reviews.filter((item) => item.providerId === req.params.providerId && !item.hidden));
});

// --- Reminders (Step 19/20) ---
router.get('/user/reminders', auth, (req, res) => {
  const upcoming = bookings.filter((item) => item.userId === req.user.id && ['pending', 'confirmed', 'checked_in', 'in_progress'].includes(item.status))
    .map(enrichBooking)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  ok(res, upcoming);
});

// --- Health Records timeline (Step under Health Records) ---
router.get('/user/health-records', auth, (req, res) => {
  const mine = bookings.filter((item) => item.userId === req.user.id).map(enrichBooking);
  const myReports = reports.filter((item) => item.userId === req.user.id);
  const myReviews = reviews.filter((item) => item.userId === req.user.id);
  const timeline = [
    ...mine.map((item) => ({ kind: 'visit', at: item.createdAt, title: item.service?.name || 'Visit', subtitle: item.provider?.name, status: item.status, ref: item.bookingId })),
    ...myReports.map((item) => ({ kind: 'report', at: item.uploadedAt, title: item.title, subtitle: item.providerName, status: item.status, ref: item.bookingId, summary: item.summary })),
    ...myReviews.map((item) => ({ kind: 'rating', at: item.createdAt, title: `Rated ${item.rating}★`, subtitle: item.comment, ref: item.bookingId })),
  ].sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  ok(res, { timeline, family: req.user.family || [] });
});

// --- Invoices / Tax (Tax & Compliance) ---
router.get('/user/invoices', auth, (req, res) => {
  const mine = invoices.filter((item) => item.userId === req.user.id).map((item) => {
    const booking = bookings.find((b) => b.bookingId === item.bookingId);
    return { ...item, booking: booking ? enrichBooking(booking) : null };
  });
  ok(res, paginate(req, mine));
});

router.get('/user/invoices/:bookingId', auth, (req, res) => {
  const invoice = invoices.find((item) => item.bookingId === req.params.bookingId && item.userId === req.user.id);
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
  const booking = bookings.find((b) => b.bookingId === invoice.bookingId);
  ok(res, { ...invoice, booking: booking ? enrichBooking(booking) : null });
});

// --- Provider settlements (Payments/Settlements) ---
router.get('/provider/settlements', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  // PAY-0: only money actually collected is settleable. Online ('paid') and
  // cash-at-center ('pay_at_center') are collected; 'pending_gateway' (no
  // gateway integrated) and 'not_required' (free) are NOT — never pay out on
  // money we never took. `pendingCollection` surfaces the uncollected amount.
  const COLLECTED = new Set(['paid', 'pay_at_center']);
  const eligible = bookings.filter((item) => item.providerId === provider.id && ['confirmed', 'completed'].includes(item.status));
  const settleable = eligible.filter((item) => COLLECTED.has(item.paymentStatus));
  const gross = settleable.reduce((sum, item) => sum + item.amount, 0);
  const pendingCollection = eligible
    .filter((item) => !COLLECTED.has(item.paymentStatus))
    .reduce((sum, item) => sum + item.amount, 0);
  const commission = Math.round(gross * PLATFORM_COMMISSION_RATE);
  const payout = gross - commission;
  ok(res, {
    summary: { gross, commission, payout, pendingCollection, currency: 'INR', settlementCycle: 'T+3 business days' },
    transactions: settleable.map((item) => ({ bookingId: item.bookingId, date: item.date, amount: item.amount, method: item.paymentMethod, status: item.paymentStatus, settledOn: null })),
  });
});

// --- Compare providers ---
router.get('/compare', (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter(Boolean);
  // Only expose public (verified) providers — mirror the other public read
  // routes so this can't be used to enumerate pending/suspended/deleted records.
  ok(res, providers.filter((item) => ids.includes(item.id) && isPublicProvider(item)).map(enrichProvider));
});

// --- Notifications log (Notifications Engine) ---
router.get('/notifications', auth, (req, res) => ok(res, paginate(req, notifications.filter((item) => item.userId === req.user.id))));
router.patch('/notifications/:id/read', auth, (req, res) => {
  const item = notifications.find((notification) => notification.id === req.params.id && notification.userId === req.user.id);
  if (!item) return res.status(404).json({ success: false, message: 'Not found.' });
  item.read = true;
  persistItem('notifications', item);
  ok(res, item);
});

// --- Corporate: bulk employees (CSV/paste) + share invites ---
router.post('/corporate/employees/bulk', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const rows = String(req.body.csv || '').split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  const added = [];
  const employeeList = company.employees || [];
  rows.forEach((row, index) => {
    if (index === 0 && /name/i.test(row) && /email/i.test(row)) return;
    const [name, email, phone, members] = row.split(/[,\t]/).map((cell) => (cell || '').trim());
    if (!name || !email) return;
    const employee = { id: id('emp'), name, email, phone: phone || '', members: Number(members) || 0, status: 'invited', inviteCode: employeeInviteCode(), inviteUrl: `${req.protocol}://${req.get('host')}/login?invite=${company.code}` };
    employeeList.unshift(employee);
    added.push(employee);
  });
  company.employees = employeeList;
  persistItem('corporateCompanies', company);
  ok(res, { added, total: company.employees.length }, `${added.length} employees added.`, 201);
});

router.post('/corporate/employees/share', auth, role('corporate', 'admin'), async (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const employeeList = company.employees || [];
  const targets = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : employeeList.map((employee) => employee.id);
  const channels = Array.isArray(req.body.channels) && req.body.channels.length ? req.body.channels : ['Email', 'WhatsApp'];
  const sent = [];
  const deliveries = [];
  employeeList.forEach((employee) => {
    if (!targets.includes(employee.id)) return;
    employee.status = 'invite_sent';
    if (!employee.inviteCode) employee.inviteCode = employeeInviteCode();
    if (!employee.inviteUrl) employee.inviteUrl = `${req.protocol}://${req.get('host')}/login?invite=${company.code}`;
    channels.forEach((channel) => {
      const target = channel === 'Email' ? employee.email : employee.phone;
      if (!target) return;
      sent.push({ channel, to: target, corporateCode: company.code, url: employee.inviteUrl });
      deliveries.push(dispatchNotification({
        user: { name: employee.name, email: employee.email, phone: employee.phone },
        channel,
        title: `${company.name} Hospitra wellness benefit`,
        message: `Use corporate code ${company.code} to access your Hospitra wellness discount. Join or sign in here: ${employee.inviteUrl}`,
      }));
    });
  });
  persistItem('corporateCompanies', company);
  const outcomes = await Promise.allSettled(deliveries);
  const delivered = outcomes.filter((result) => result.status === 'fulfilled' && result.value?.ok).length;
  ok(res, { sent, channels, delivered }, `Corporate code shared via ${channels.join(', ')}.`);
});

// ─────────────────────────────────────────────────────────────────────────
// MEDIA UPLOADS — provider photos / videos / banners
// ─────────────────────────────────────────────────────────────────────────
router.post('/provider/upload', auth, role('provider', 'admin'), upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'File required.' });
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const url = publicUrl(req.file.filename, req);
  const kind = ['photo', 'video', 'banner', 'logo', 'doctor', 'package'].includes(req.body.kind) ? req.body.kind : 'photo';
  const asset = { id: id('media'), kind, url, originalName: req.file.originalname, mime: req.file.mimetype, size: req.file.size, uploadedAt: now() };

  // 'doctor'/'package' = an entity image. We persist the file and return its URL,
  // but DON'T attach it to the storefront photo gallery — the caller stores the
  // URL on the doctor/package record via its own PATCH route.
  if (kind === 'doctor' || kind === 'package') {
    return ok(res, { asset }, 'Asset uploaded.', 201);
  }
  if (kind === 'banner') provider.banner = asset;
  else if (kind === 'video') {
    provider.videos = [...(provider.videos || []), asset];
  } else if (kind === 'logo') provider.logo = asset;
  else {
    provider.photos = [...(provider.photos || []).filter((p) => typeof p === 'object'), asset];
  }
  provider.updatedAt = now();
  persistItem('providers', provider);
  ok(res, { provider: enrichProvider(provider, { includePrivate: true }), asset }, 'Asset uploaded.', 201);
});

router.delete('/provider/upload/:assetId', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const target = req.params.assetId;
  if (provider.banner?.id === target) provider.banner = null;
  if (provider.logo?.id === target) provider.logo = null;
  provider.videos = (provider.videos || []).filter((v) => v.id !== target);
  provider.photos = (provider.photos || []).filter((p) => typeof p !== 'object' || p.id !== target);
  persistItem('providers', provider);
  ok(res, enrichProvider(provider, { includePrivate: true }), 'Asset removed.');
});

// ─────────────────────────────────────────────────────────────────────────
// DISPUTES (PRD §8) — patient files dispute, admin resolves
// ─────────────────────────────────────────────────────────────────────────
router.post('/disputes', auth,
  [
    body('bookingId').isString().trim().notEmpty(),
    body('category').optional().isIn(['service_quality', 'billing', 'no_show', 'unprofessional', 'other']),
    body('severity').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('summary').isString().trim().isLength({ min: 5, max: 1000 }),
    body('evidence').optional().isArray({ max: 10 }),
  ],
  validate,
  (req, res) => {
  const item = bookings.find((b) => b.id === req.body.bookingId || b.bookingId === req.body.bookingId);
  if (!item || item.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });
  const dispute = {
    id: id('dispute'),
    caseNumber: disputeCase(),
    bookingId: item.bookingId,
    userId: req.user.id,
    providerId: item.providerId,
    category: req.body.category || 'service_quality', // service_quality | billing | no_show | unprofessional | other
    severity: req.body.severity || 'normal',         // low | normal | high | urgent
    summary: String(req.body.summary || '').slice(0, 1000),
    evidence: Array.isArray(req.body.evidence) ? req.body.evidence : [],
    status: 'open',                                   // open | in_review | resolved | rejected
    timeline: [{ at: now(), actor: req.user.name, label: 'Dispute filed', note: req.body.summary }],
    createdAt: now(),
    updatedAt: now(),
  };
  disputes.unshift(dispute);
  // Notify provider + admin
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'New dispute filed', `Case ${dispute.caseNumber} on booking ${item.bookingId}.`, 'Email');
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'Dispute requires review', `Case ${dispute.caseNumber} (${dispute.severity}).`, 'Dashboard');
  addNotification(req.user.id, 'Dispute received', `${dispute.caseNumber} is in our queue. Average resolution time: 48 hours.`, 'WhatsApp');
  ok(res, dispute, 'Dispute filed.', 201);
});

router.get('/user/disputes', auth, (req, res) => ok(res, paginate(req, disputes.filter((d) => d.userId === req.user.id))));

router.get('/admin/disputes', auth, role('admin'), (req, res) => {
  ok(res, paginate(req, disputes).map((d) => ({
    ...d,
    user: users.find((u) => u.id === d.userId)?.name,
    provider: providers.find((p) => p.id === d.providerId)?.name,
    booking: bookings.find((b) => b.bookingId === d.bookingId),
  })));
});

router.patch('/admin/disputes/:id', auth, role('admin'), (req, res) => {
  const item = disputes.find((d) => d.id === req.params.id || d.caseNumber === req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Dispute not found.' });
  if (req.body.status) item.status = req.body.status;
  if (req.body.resolution) item.resolution = req.body.resolution;
  if (req.body.refundAmount !== undefined) item.refundAmount = Number(req.body.refundAmount) || 0;
  item.timeline = [...(item.timeline || []), { at: now(), actor: req.user.name, label: `Status → ${item.status}`, note: req.body.note || req.body.resolution || '' }];
  item.updatedAt = now();
  persistItem('disputes', item);
  addNotification(item.userId, 'Dispute updated', `${item.caseNumber} is now ${item.status}.`, 'Email');
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'Dispute updated', `${item.caseNumber} is now ${item.status}.`, 'Email');
  ok(res, item, 'Dispute updated.');
});

// ─────────────────────────────────────────────────────────────────────────
// SUBSCRIPTIONS (PRD §9) — recurring billing for providers/corporates
// ─────────────────────────────────────────────────────────────────────────
// Admin-editable platform config (single doc, seeded from constants). Plans
// and placements are read from here everywhere so an admin edit takes effect
// immediately — SUBSCRIPTION_PLANS/AD_PLACEMENTS are only the boot seed.
function platformConfig() {
  return platformConfigs[0] || { id: 'platform', subscriptionPlans: SUBSCRIPTION_PLANS, adPlacements: AD_PLACEMENTS };
}

router.get('/subscriptions/plans', (req, res) => {
  const plans = platformConfig().subscriptionPlans || [];
  ok(res, req.query.role ? plans.filter((p) => p.role === req.query.role) : plans);
});

// Admin edits the plan/placement catalog. Field-allowlisted per entry (never a
// blind spread) and full-array replace, so removing an entry is explicit.
router.get('/admin/configs', auth, role('admin'), (req, res) => ok(res, platformConfig()));
router.patch('/admin/configs', auth, role('admin'),
  [
    body('subscriptionPlans').optional().isArray({ max: 50 }),
    body('subscriptionPlans.*.id').optional().isString().isLength({ min: 1, max: 100 }),
    body('subscriptionPlans.*.name').optional().isString().isLength({ min: 2, max: 120 }),
    body('subscriptionPlans.*.role').optional().isIn(['provider', 'corporate']),
    body('subscriptionPlans.*.priceMonthly').optional().isFloat({ min: 0, max: 10000000 }),
    body('subscriptionPlans.*.commissionPercent').optional().isFloat({ min: 0, max: 100 }),
    body('adPlacements').optional().isArray({ max: 50 }),
    body('adPlacements.*.id').optional().isString().isLength({ min: 1, max: 100 }),
    body('adPlacements.*.name').optional().isString().isLength({ min: 2, max: 120 }),
    body('adPlacements.*.pricePerDay').optional().isFloat({ min: 0, max: 10000000 }),
  ],
  validate,
  (req, res) => {
    const cfg = platformConfig();
    if (!platformConfigs.length) platformConfigs.push(cfg);
    if (req.body.subscriptionPlans !== undefined) {
      cfg.subscriptionPlans = (req.body.subscriptionPlans || []).map((p) => ({
        id: String(p.id || '').trim(),
        role: p.role === 'corporate' ? 'corporate' : 'provider',
        name: String(p.name || '').trim(),
        priceMonthly: Math.max(0, Number(p.priceMonthly) || 0),
        features: Array.isArray(p.features) ? p.features.map(String).slice(0, 20) : [],
        commissionPercent: Math.max(0, Math.min(100, Number(p.commissionPercent) || 0)),
      })).filter((p) => p.id && p.name);
    }
    if (req.body.adPlacements !== undefined) {
      cfg.adPlacements = (req.body.adPlacements || []).map((p) => ({
        id: String(p.id || '').trim(),
        name: String(p.name || '').trim(),
        description: String(p.description || '').slice(0, 300),
        pricePerDay: Math.max(0, Number(p.pricePerDay) || 0),
        dimensions: String(p.dimensions || '').slice(0, 60),
        surface: ['banner', 'tile', 'video'].includes(p.surface) ? p.surface : 'banner',
      })).filter((p) => p.id && p.name);
    }
    persistItem('platformConfigs', cfg);
    recordAudit({ actorId: req.user.id, action: 'platform_config.update', entity: 'platformConfig', entityId: cfg.id });
    ok(res, cfg, 'Configuration saved.');
  }
);

router.post('/subscriptions/subscribe', auth, role('provider', 'corporate', 'admin'),
  [
    body('planId').isString().trim().notEmpty(),
    body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet']),
  ],
  validate,
  async (req, res) => {
  const plan = (platformConfig().subscriptionPlans || []).find((p) => p.id === req.body.planId);
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
  if (plan.role !== req.user.role && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Plan not available for this role.' });

  // Cancel any existing active subscription for this user
  for (const s of subscriptions) {
    if (s.userId === req.user.id && s.status === 'active') {
      s.status = 'cancelled';
      await persistItem('subscriptions', s);
    }
  }

  const startsAt = new Date();
  const renewsAt = new Date(startsAt); renewsAt.setMonth(renewsAt.getMonth() + 1);
  const paymentMethod = req.body.paymentMethod || 'UPI';
  const subPaymentStatus = paymentStatusFor(plan.priceMonthly, paymentMethod);
  const subActive = subPaymentStatus === 'paid' || subPaymentStatus === 'pending' || subPaymentStatus === 'pay_at_center' || subPaymentStatus === 'not_required';
  const sub = {
    id: id('sub'),
    subscriptionNumber: subscriptionNumber(),
    userId: req.user.id,
    planId: plan.id,
    planName: plan.name,
    role: plan.role,
    priceMonthly: plan.priceMonthly,
    paymentMethod,
    status: subActive ? 'active' : 'pending_payment',
    startsAt: startsAt.toISOString(),
    renewsAt: renewsAt.toISOString(),
    cancelAtPeriodEnd: false,
    invoices: [{ id: id('subinv'), invoiceNumber: `INVSUB-${Date.now().toString(36)}`, amount: plan.priceMonthly, paidAt: subActive ? now() : null, method: paymentMethod, status: subPaymentStatus }],
  };
  subscriptions.unshift(sub);

  // Apply plan benefits
  if (sub.status === 'active' && plan.role === 'provider' && req.user.providerId) {
    const provider = providers.find((p) => p.id === req.user.providerId);
    if (provider) {
      provider.commissionPercent = plan.commissionPercent;
      provider.subscriptionTier = plan.id;
      if (plan.id !== 'plan-provider-basic') provider.featured = true;
      await persistItem('providers', provider);
    }
  }
  if (sub.status === 'active' && plan.role === 'corporate' && req.user.companyId) {
    const company = corporateCompanies.find((c) => c.id === req.user.companyId);
    if (company) {
      company.plan = plan.name;
      company.subscriptionTier = plan.id;
      await persistItem('corporateCompanies', company);
    }
  }

  addNotification(
    req.user.id,
    sub.status === 'active' ? 'Subscription activated' : 'Subscription pending payment',
    sub.status === 'active' ? `Welcome to ${plan.name}. Renews on ${renewsAt.toDateString()}.` : `${plan.name} will activate after payment verification.`,
    'Email',
  );
  ok(res, sub, sub.status === 'active' ? 'Subscription activated.' : 'Subscription created; payment pending.', 201);
});

router.get('/subscriptions/me', auth, (req, res) => {
  const mine = subscriptions.filter((s) => s.userId === req.user.id).sort((a, b) => (b.startsAt || '').localeCompare(a.startsAt || ''));
  ok(res, mine);
});

router.patch('/subscriptions/:id/cancel', auth, async (req, res) => {
  const sub = subscriptions.find((s) => s.id === req.params.id || s.subscriptionNumber === req.params.id);
  if (!sub || (sub.userId !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ success: false, message: 'Subscription not found.' });
  if (req.body.immediate) {
    sub.status = 'cancelled';
    sub.cancelledAt = now();
  } else {
    sub.cancelAtPeriodEnd = true;
  }
  await persistItem('subscriptions', sub);
  addNotification(sub.userId, 'Subscription cancellation', sub.cancelAtPeriodEnd ? `${sub.planName} will end on ${sub.renewsAt.slice(0, 10)}.` : `${sub.planName} cancelled immediately.`, 'Email');
  ok(res, sub, 'Subscription updated.');
});


// ─────────────────────────────────────────────────────────────────────────
// AD PLACEMENTS — banner ads + video tour purchases (PRD §6.5)
// ─────────────────────────────────────────────────────────────────────────
router.get('/ads/placements', (req, res) => ok(res, platformConfig().adPlacements || []));

router.post('/provider/ads', auth, role('provider', 'admin'), upload.single('creative'), (req, res) => {
  const placement = (platformConfig().adPlacements || []).find((p) => p.id === req.body.placementId);
  if (!placement) return res.status(404).json({ success: false, message: 'Placement not found.' });
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const days = Math.max(1, Number(req.body.days) || 7);
  const startsAt = new Date(req.body.startsAt || Date.now());
  const endsAt = new Date(startsAt); endsAt.setDate(endsAt.getDate() + days);
  const total = placement.pricePerDay * days;
  const paymentMethod = req.body.paymentMethod || 'UPI';
  const adPaymentStatus = paymentStatusFor(total, paymentMethod);
  const ad = {
    id: id('ad'),
    adNumber: adNumber(),
    providerId: provider.id,
    placementId: placement.id,
    placementName: placement.name,
    surface: placement.surface,
    headline: req.body.headline || provider.name,
    body: req.body.body || provider.overview || '',
    ctaText: req.body.ctaText || 'Book now',
    ctaUrl: safeRelativePath(req.body.ctaUrl, `/providers/${provider.id}`),
    creativeUrl: req.file ? publicUrl(req.file.filename, req) : (req.body.creativeUrl || provider.banner?.url || null),
    days,
    pricePerDay: placement.pricePerDay,
    total,
    paymentMethod,
    paymentStatus: adPaymentStatus,
    status: adPaymentStatus === 'paid' ? 'active' : 'pending_payment',
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    impressions: 0,
    clicks: 0,
    createdAt: now(),
  };
  ads.unshift(ad);
  addNotification(
    req.user.id,
    ad.status === 'active' ? 'Ad campaign live' : 'Ad campaign pending payment',
    ad.status === 'active' ? `${ad.adNumber} (${placement.name}) running until ${endsAt.toDateString()}.` : `${ad.adNumber} will go live after payment verification.`,
    'Email',
  );
  ok(res, ad, ad.status === 'active' ? 'Ad activated.' : 'Ad created; payment pending.', 201);
});

router.get('/provider/ads', auth, role('provider', 'admin'), (req, res) => {
  const providerId = req.user.providerId || (req.user.role === 'admin' ? null : null);
  const list = providerId ? ads.filter((a) => a.providerId === providerId) : ads;
  ok(res, list);
});

router.patch('/provider/ads/:id/cancel', auth, role('provider', 'admin'), (req, res) => {
  const ad = ads.find((a) => a.id === req.params.id || a.adNumber === req.params.id);
  if (!ad) return res.status(404).json({ success: false, message: 'Ad not found.' });
  if (req.user.role !== 'admin' && ad.providerId !== req.user.providerId) {
    return res.status(403).json({ success: false, message: "You can't cancel another provider's ad." });
  }
  ad.status = 'cancelled';
  persistItem('ads', ad);
  ok(res, ad, 'Ad cancelled.');
});

// Public: list active ads to render on storefront/home/search/category pages.
// Bumps `impressions` on each live ad; debounced flush picks up the change.
router.get('/ads/active', (req, res) => {
  const surface = String(req.query.surface || '').toLowerCase();
  const placement = String(req.query.placement || '').toLowerCase();
  const today = Date.now();
  const live = ads
    .filter((a) => a.status === 'active' && Date.parse(a.startsAt) <= today && Date.parse(a.endsAt) >= today)
    .filter((a) => !surface || a.surface === surface)
    .filter((a) => !placement || a.placementId === placement);
  // Increment impressions and persist via touch (debounced — every 150ms one flush)
  live.forEach((ad) => { ad.impressions = (ad.impressions || 0) + 1; });
  if (live.length) touch('ads');
  const enriched = live.map((ad) => {
    const provider = providers.find((p) => p.id === ad.providerId);
    return { ...ad, ctaUrl: safeRelativePath(ad.ctaUrl, `/providers/${ad.providerId}`), providerName: provider?.name, providerLocation: provider?.location, providerRating: provider?.rating };
  });
  ok(res, enriched);
});

router.post('/ads/:id/click', (req, res) => {
  const ad = ads.find((a) => a.id === req.params.id || a.adNumber === req.params.id);
  if (!ad) return res.status(404).json({ success: false, message: 'Ad not found.' });
  ad.clicks = (ad.clicks || 0) + 1;
  persistItem('ads', ad);
  adClicks.unshift({ id: id('click'), adId: ad.id, at: now(), userAgent: req.headers['user-agent'] || '' });
  ok(res, { ok: true, ctaUrl: safeRelativePath(ad.ctaUrl, `/providers/${ad.providerId}`) });
});

router.get('/admin/ads', auth, role('admin'), (req, res) => {
  ok(res, paginate(req, ads).map((a) => ({ ...a, provider: providers.find((p) => p.id === a.providerId)?.name })));
});

// ─────────────────────────────────────────────────────────────────────────
// HEALTH CAMPS — corporates request on-site camps; admin approves & schedules
// ─────────────────────────────────────────────────────────────────────────
router.post('/corporate/camps', auth, role('corporate', 'admin'),
  [
    body('type').optional().isIn(['health_check', 'vaccination', 'wellness_screening', 'mental_health']),
    body('location').isString().trim().isLength({ min: 2, max: 200 }),
    body('expectedAttendees').isInt({ min: 1, max: 100000 }),
    body('preferredDates').optional().isArray({ max: 10 }),
    body('services').optional().isArray({ max: 30 }),
    body('notes').optional().isString().isLength({ max: 2000 }),
  ],
  validate,
  (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const camp = {
    id: id('camp'),
    campNumber: campNumber(),
    companyId: company.id,
    companyName: company.name,
    requestedBy: req.user.name,
    type: req.body.type || 'health_check',  // health_check | vaccination | wellness_screening | mental_health
    location: req.body.location || '',
    expectedAttendees: Number(req.body.expectedAttendees) || 0,
    preferredDates: Array.isArray(req.body.preferredDates) ? req.body.preferredDates : [req.body.preferredDate].filter(Boolean),
    services: Array.isArray(req.body.services) ? req.body.services : [],
    notes: String(req.body.notes || '').slice(0, 1000),
    status: 'requested',                    // requested | scheduled | completed | cancelled
    scheduledAt: null,
    providerId: null,
    timeline: [{ at: now(), actor: req.user.name, label: 'Camp requested', note: req.body.notes || '' }],
    createdAt: now(),
  };
  healthCamps.unshift(camp);
  addNotification(req.user.id, 'Camp request received', `${camp.campNumber} is in our queue. We will revert with a quote in 24h.`, 'Email');
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'New camp request', `${camp.campNumber} from ${company.name} (${camp.expectedAttendees} attendees).`, 'Dashboard');
  ok(res, camp, 'Camp request submitted.', 201);
});

router.get('/corporate/camps', auth, role('corporate', 'admin'), (req, res) => {
  if (req.user.role === 'admin') return ok(res, [...healthCamps]);
  const company = resolveCompany(req);
  if (!company) return ok(res, []);
  ok(res, healthCamps.filter((c) => c.companyId === company.id));
});

router.patch('/admin/camps/:id', auth, role('admin'), (req, res) => {
  const camp = healthCamps.find((c) => c.id === req.params.id || c.campNumber === req.params.id);
  if (!camp) return res.status(404).json({ success: false, message: 'Camp not found.' });
  if (req.body.status) camp.status = req.body.status;
  if (req.body.scheduledAt) camp.scheduledAt = req.body.scheduledAt;
  if (req.body.providerId) camp.providerId = req.body.providerId;
  camp.timeline = [...(camp.timeline || []), { at: now(), actor: req.user.name, label: `Status → ${camp.status}`, note: req.body.note || '' }];
  persistItem('healthCamps', camp);
  // notify the corporate user
  const corpUser = users.find((u) => u.companyId === camp.companyId);
  if (corpUser) addNotification(corpUser.id, 'Camp update', `${camp.campNumber} is now ${camp.status}${camp.scheduledAt ? ` for ${camp.scheduledAt}` : ''}.`, 'Email');
  ok(res, camp, 'Camp updated.');
});

// ─────────────────────────────────────────────────────────────────────────
// REVIEWS MODERATION (admin) — hide / restore reviews (PRD §8 content moderation)
// ─────────────────────────────────────────────────────────────────────────
router.get('/admin/reviews', auth, role('admin'), (req, res) => {
  ok(res, paginate(req, reviews).map((r) => ({
    ...r,
    provider: providers.find((p) => p.id === r.providerId)?.name,
  })));
});

router.patch('/admin/reviews/:id/hide', auth, role('admin'), (req, res) => {
  const r = reviews.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ success: false, message: 'Review not found.' });
  r.hidden = true;
  r.hiddenAt = now();
  r.hiddenReason = String(req.body.reason || '').slice(0, 500);
  persistItem('reviews', r);
  recomputeProviderRating(r.providerId);
  const provider = providers.find((p) => p.id === r.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, r, 'Review hidden.');
});

router.patch('/admin/reviews/:id/restore', auth, role('admin'), (req, res) => {
  const r = reviews.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ success: false, message: 'Review not found.' });
  r.hidden = false;
  delete r.hiddenAt;
  delete r.hiddenReason;
  persistItem('reviews', r);
  recomputeProviderRating(r.providerId);
  const provider = providers.find((p) => p.id === r.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, r, 'Review restored.');
});

router.delete('/admin/reviews/:id', auth, role('admin'), (req, res) => {
  const idx = reviews.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Review not found.' });
  const removed = reviews.splice(idx, 1)[0]; // proxy splice triggers deleteOne
  recomputeProviderRating(removed.providerId);
  const provider = providers.find((p) => p.id === removed.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, removed, 'Review deleted.');
});


export default router;

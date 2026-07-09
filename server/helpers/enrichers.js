// Pure data-shape helpers — given the stores, return enriched views.
// No side effects. Safe to import from any layer.
import { providers, services, packages } from '../state/index.js';
import { generateDoctorSlots } from './slots.js';

export function publicUser(item) {
  if (!item) return null;
  const { password, ...safe } = item;
  return safe;
}

export function providerServices(providerId, opts = {}) {
  const includeInactive = Boolean(opts && opts.includeInactive);
  return services.filter((item) => item.providerId === providerId && (includeInactive || item.active !== false));
}

// Public projection of a doctor: drop provider-internal fields (email, the
// provider→doctor payout split, the linked login id). Patient-facing fields —
// name, specialty, experience, fee, credentials, bio, photo, rating, and the
// consultation length + availability windows — are kept.
export function publicDoctor(doctor) {
  const { email, revenueSharePercent, userId, ...safe } = doctor || {};
  return safe;
}

// The slot list a doctor actually offers per day — the same generator the
// booking endpoint uses (consultation length stepped over availability
// windows; slot templates never apply to doctors — QA process decision,
// 2026-07-09). Attached as `dailySlots` so every "N slots/day" preview
// matches what the booking flow will offer.
export function withDailySlots(doctor) {
  return { ...doctor, dailySlots: generateDoctorSlots(doctor) };
}

// CRITICAL RULE (V2-11): a provider's phone is NEVER exposed on public /
// consumer surfaces — all contact routes through Hospitra. Only the provider's
// own dashboard and admin see it, via { includePrivate: true }. Note `.map`
// passes (element, index) so a bare `providers.map(enrichProvider)` resolves
// opts to a number → includePrivate falsy → phone stripped (the safe default).
export function enrichProvider(provider, opts = {}) {
  const includePrivate = Boolean(opts && opts.includePrivate);
  const ownedServices = providerServices(provider.id);
  const paid = ownedServices.filter((item) => item.price > 0).map((item) => item.price);
  // Bookable bundles for this storefront — exposed publicly so the patient
  // profile page can list & sell them. Each carries its resolved member
  // services so the UI can show "what's included" without a second round-trip.
  const ownedPackages = packages
    .filter((p) => p.providerId === provider.id && p.active !== false)
    .map((p) => ({
      ...p,
      services: (p.serviceIds || [])
        .map((sid) => ownedServices.find((s) => s.id === sid))
        .filter(Boolean)
        .map((s) => ({ id: s.id, name: s.name, price: s.price, category: s.category })),
    }));
  const enriched = {
    ...provider,
    services: ownedServices,
    packages: ownedPackages,
    minPrice: paid.length ? Math.min(...paid) : 0,
    serviceCount: ownedServices.length,
  };
  if (!includePrivate) {
    delete enriched.phone;
    enriched.doctors = (provider.doctors || []).map(publicDoctor).map(withDailySlots);
  } else {
    enriched.doctors = (provider.doctors || []).map(withDailySlots);
  }
  return enriched;
}

export function enrichBooking(item) {
  const provider = providers.find((p) => p.id === item.providerId);
  // Strip the provider's phone from the embedded copy — a patient's booking
  // must not become a back-channel to the provider's direct line (V2-11).
  let safeProvider = null;
  if (provider) {
    const { phone, ...rest } = provider;
    safeProvider = { ...rest, doctors: (rest.doctors || []).map(publicDoctor) };
  }
  // Embed only a safe subset of the targeted doctor — never their email or
  // revenue-share (provider-internal). Lets dashboards label "with Dr. X".
  let doctor = null;
  if (item.doctorId && provider) {
    const d = (provider.doctors || []).find((entry) => entry.id === item.doctorId);
    if (d) doctor = { id: d.id, name: d.name, specialty: d.specialty || null };
  }
  const service = services.find((s) => s.id === item.serviceId);
  // Canonical booking-summary label (BUG-6). A doctor booking is a
  // *consultation* regardless of which service row backed it — showing the
  // doctor's underlying service (e.g. "Blood Pressure Check") misrepresents the
  // booking. Packages show their name; plain service bookings show the service.
  const serviceLabel = item.doctorId
    ? 'Consultation'
    : (item.packageName || service?.name || 'Service');
  return {
    ...item,
    provider: safeProvider,
    service,
    doctor,
    serviceLabel,
  };
}

// PRD §5.1 named rails — Nearby Hospitals, Top Diagnostics, etc.
export function sections() {
  const all = providers.filter((p) => p.status === 'verified' || p.verified === true).map(enrichProvider);
  return {
    nearbyHospitals: all.filter((item) => item.type === 'hospital').sort((a, b) => a.distanceKm - b.distanceKm),
    topDiagnostics: all.filter((item) => item.type === 'diagnostic'),
    popularDoctors: all.flatMap((item) => item.doctors.map((doctor) => ({ ...doctor, providerId: item.id, providerName: item.name, location: item.location }))),
    healthPackages: services.filter((item) => item.category === 'Health packages'),
    emergencyServices: all.filter((item) => item.emergency || item.ambulance || item.traumaCenter),
    featuredProviders: all.filter((item) => item.featured),
  };
}

export function dashboardPathFor(item) {
  if (!item) return '/login';
  if (item.role === 'provider') return '/provider-dashboard';
  if (item.role === 'corporate') return '/corporate-dashboard';
  if (item.role === 'admin') return '/admin-dashboard';
  if (item.role === 'doctor') return '/doctor-dashboard';
  return '/user-dashboard';
}

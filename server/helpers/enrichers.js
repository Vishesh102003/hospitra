// Pure data-shape helpers — given the stores, return enriched views.
// No side effects. Safe to import from any layer.
import { providers, services } from '../state/index.js';

export function publicUser(item) {
  if (!item) return null;
  const { password, ...safe } = item;
  return safe;
}

export function providerServices(providerId) {
  return services.filter((item) => item.providerId === providerId && item.active !== false);
}

export function enrichProvider(provider) {
  const ownedServices = providerServices(provider.id);
  const paid = ownedServices.filter((item) => item.price > 0).map((item) => item.price);
  return {
    ...provider,
    services: ownedServices,
    minPrice: paid.length ? Math.min(...paid) : 0,
    serviceCount: ownedServices.length,
  };
}

export function enrichBooking(item) {
  return {
    ...item,
    provider: providers.find((provider) => provider.id === item.providerId),
    service: services.find((s) => s.id === item.serviceId),
  };
}

// PRD §5.1 named rails — Nearby Hospitals, Top Diagnostics, etc.
export function sections() {
  const all = providers.map(enrichProvider);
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
  return '/user-dashboard';
}

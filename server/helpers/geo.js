// IP → city resolution via MaxMind GeoLite2 (self-hosted .mmdb).
//
// DPDP-clean by design: the client IP is resolved on Hospitra infrastructure
// and never sent to a third party. Nothing is persisted — the IP is read off
// the request, used for one lookup, and discarded.
//
// Degrades gracefully to null whenever IP-geo can't run: MAXMIND_DB_PATH unset,
// the `maxmind` reader not installed, the db file missing, a private/loopback
// IP, or any lookup error. Callers fall back to DEFAULT_CITY.
//
// Activation (see docs/HOSPITRA_V2_BUILD_TRACKER.md): `npm i maxmind`, download
// GeoLite2-City.mmdb, set MAXMIND_DB_PATH=/abs/path/GeoLite2-City.mmdb. No code
// change needed — this surface is built dark and lights up when the db appears.

export const DEFAULT_CITY = 'Bengaluru';

// Great-circle distance in km (haversine). Returns null when any coordinate
// is missing/invalid so callers can distinguish "unknown" from "0 km".
export function haversineKm(lat1, lng1, lat2, lng2) {
  const nums = [lat1, lng1, lat2, lng2].map(Number);
  if (nums.some((v) => !Number.isFinite(v))) return null;
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(nums[2] - nums[0]);
  const dLng = toRad(nums[3] - nums[1]);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(nums[0])) * Math.cos(toRad(nums[2])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

let readerPromise; // memoised across requests; resolves to a reader or null

async function getReader() {
  if (readerPromise !== undefined) return readerPromise;
  readerPromise = (async () => {
    const dbPath = process.env.MAXMIND_DB_PATH;
    if (!dbPath) return null;
    try {
      const maxmind = await import('maxmind');
      const open = maxmind.open || (maxmind.default && maxmind.default.open);
      if (typeof open !== 'function') return null;
      return await open(dbPath);
    } catch (err) {
      console.warn(`[geo] IP-geo disabled — ${err.message}. Falling back to ${DEFAULT_CITY}.`);
      return null;
    }
  })();
  return readerPromise;
}

// Private / loopback / link-local ranges (v4 + v6 ULA) that can't be geolocated.
const PRIVATE_IP = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|::$|fc|fd|fe80:)/i;

// Best client IP honouring a single proxy hop (nginx sets X-Forwarded-For).
export function clientIp(req) {
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  return xff || req.ip || (req.socket && req.socket.remoteAddress) || '';
}

export function isPublicIp(ip) {
  return Boolean(ip) && !PRIVATE_IP.test(ip);
}

export async function resolveCity(ip) {
  if (!isPublicIp(ip)) return null;
  const reader = await getReader();
  if (!reader) return null;
  try {
    const rec = reader.get(ip);
    if (!rec) return null;
    return {
      city: (rec.city && rec.city.names && rec.city.names.en) || null,
      region: (rec.subdivisions && rec.subdivisions[0] && rec.subdivisions[0].names && rec.subdivisions[0].names.en) || null,
      country: (rec.country && rec.country.iso_code) || null,
      lat: (rec.location && rec.location.latitude != null) ? rec.location.latitude : null,
      lng: (rec.location && rec.location.longitude != null) ? rec.location.longitude : null,
    };
  } catch {
    return null;
  }
}

// ID generators.
// Format: `<prefix>-<base36-timestamp>-<random>` for internal IDs;
// `HSP123456` / `B2B123456` etc. for user-facing identifiers.
import { randomBytes } from 'crypto';

// Node 14.5.0 (the pinned backend runtime) has neither crypto.randomInt
// (added v14.10) nor crypto.randomUUID (added v14.17). Reimplement both on
// randomBytes — a CSPRNG available since early Node — with identical
// semantics: randomInt → uniform integer in [min, max); uuid → RFC 4122 v4.
// Rejection sampling drops the biased tail so values stay uniformly
// distributed (OTP codes depend on this).
export function randomInt(min, max) {
  const range = max - min;
  if (!Number.isInteger(range) || range <= 0) {
    throw new RangeError('randomInt: max must be an integer greater than min');
  }
  const bytes = Math.ceil(Math.log2(range) / 8) || 1;
  const ceiling = 256 ** bytes;
  const limit = ceiling - (ceiling % range); // largest unbiased multiple of range
  let value;
  do {
    value = 0;
    const buf = randomBytes(bytes);
    for (let i = 0; i < bytes; i += 1) value = value * 256 + buf[i];
  } while (value >= limit);
  return min + (value % range);
}

export function uuid() {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const now = () => new Date().toISOString();

const digits = (prefix) => `${prefix}${randomInt(100000, 1000000)}`;

export const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;

export const bookingCode  = () => digits('HSP');
// Hospitra-package bookings carry their own user-facing prefix so the platform
// product is distinguishable from a provider-storefront booking at a glance.
export const packageBookingCode = () => digits('HPKG');
export const otpCode      = () => String(randomInt(100000, 1000000));
export const familyId     = () => `HSP-FAM-${randomInt(100000, 1000000)}`;
export const sosCase      = () => digits('SOS');
export const disputeCase  = () => digits('DSP');
export const subscriptionNumber = () => digits('SUB');
export const adNumber     = () => digits('AD');
export const campNumber   = () => digits('CMP');
export const pipelineNumber = () => digits('B2B');
export const employeeInviteCode = () => `EMP${randomInt(1000, 10000)}`;

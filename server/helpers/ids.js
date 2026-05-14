// ID generators.
// Format: `<prefix>-<base36-timestamp>-<random>` for internal IDs;
// `HSP123456` / `B2B123456` etc. for user-facing identifiers.
import { randomBytes, randomInt } from 'crypto';

export const now = () => new Date().toISOString();

const digits = (prefix) => `${prefix}${randomInt(100000, 1000000)}`;

export const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;

export const bookingCode  = () => digits('HSP');
export const otpCode      = () => String(randomInt(100000, 1000000));
export const familyId     = () => `HSP-FAM-${randomInt(100000, 1000000)}`;
export const sosCase      = () => digits('SOS');
export const disputeCase  = () => digits('DSP');
export const subscriptionNumber = () => digits('SUB');
export const adNumber     = () => digits('AD');
export const campNumber   = () => digits('CMP');
export const pipelineNumber = () => digits('B2B');
export const employeeInviteCode = () => `EMP${randomInt(1000, 10000)}`;

// mongodb is CommonJS; Node 14.5.0's ESM loader can't detect its named
// exports, so import the default and destructure.
import mongodb from 'mongodb';
import dns from 'dns';

const { MongoClient } = mongodb;

let client = null;
let db = null;
let connectError = null;

export async function connectMongo() {
  if (db) return db;
  if (connectError) return null;
  const uri = process.env.MONGODB_URI || process.env.DB_CONNECTION;
  if (!uri) {
    connectError = new Error('No MONGODB_URI / DB_CONNECTION configured');
    console.warn('⚠️  MONGODB_URI / DB_CONNECTION not set. Running in-memory only — data will not persist.');
    return null;
  }
  const dbName = process.env.MONGODB_DB || 'hospitra';
  // Some local networks (router/ISP resolvers) don't answer DNS SRV queries,
  // which breaks `mongodb+srv://` URIs with `querySrv ETIMEOUT`. Setting
  // MONGODB_DNS_SERVERS (e.g. "8.8.8.8,1.1.1.1") points Node's SRV/TXT
  // resolution at a reliable public resolver. Opt-in: unset = no change, so
  // production (where SRV resolves fine) is unaffected.
  const dnsServers = (process.env.MONGODB_DNS_SERVERS || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (dnsServers.length) {
    try {
      dns.setServers(dnsServers);
      console.log(`🔧 Mongo SRV resolution via custom DNS: ${dnsServers.join(', ')}`);
    } catch (e) {
      console.warn(`⚠️  Ignoring invalid MONGODB_DNS_SERVERS (${e.message}).`);
    }
  }
  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS || 6000),
      maxPoolSize: Number(process.env.MONGODB_POOL_SIZE || 20),
    });
    await client.connect();
    db = client.db(dbName);
    console.log(`✅ MongoDB connected — database: ${dbName}`);
    return db;
  } catch (err) {
    connectError = err;
    console.warn(`⚠️  MongoDB unavailable (${err.message}). Falling back to in-memory only.`);
    return null;
  }
}

export function getDb() {
  return db;
}

// Idempotent index creation for the high-cardinality lookups used by the API.
// Safe to call on every boot — Mongo skips existing indexes.
export async function ensureIndexes() {
  if (!db) return;
  const idx = (name, spec, options = {}) => db.collection(`hospitra.${name}`).createIndex(spec, options).catch((err) => console.warn(`[idx ${name}] ${err.message}`));
  await Promise.all([
    idx('users', { email: 1 }),
    idx('users', { phone: 1 }),
    idx('users', { role: 1 }),
    idx('bookings', { userId: 1, createdAt: -1 }),
    idx('bookings', { providerId: 1, createdAt: -1 }),
    idx('bookings', { bookingId: 1 }, { unique: true, sparse: true }),
    idx('bookings', { status: 1 }),
    idx('providers', { type: 1 }),
    idx('providers', { area: 1 }),
    idx('providers', { status: 1 }),
    idx('services', { providerId: 1 }),
    idx('services', { serviceType: 1 }),
    idx('reviews', { providerId: 1, createdAt: -1 }),
    idx('reviews', { userId: 1 }),
    idx('notifications', { userId: 1, createdAt: -1 }),
    idx('invoices', { userId: 1, createdAt: -1 }),
    idx('invoices', { bookingId: 1 }),
    idx('disputes', { userId: 1 }),
    idx('disputes', { providerId: 1 }),
    idx('disputes', { status: 1 }),
    idx('subscriptions', { userId: 1, status: 1 }),
    idx('ads', { providerId: 1, status: 1 }),
    idx('ads', { startsAt: 1, endsAt: 1 }),
    idx('emergencyRequests', { caseNumber: 1 }, { unique: true, sparse: true }),
    idx('emergencyRequests', { createdAt: -1 }),
    idx('healthCamps', { companyId: 1 }),
    idx('corporateCompanies', { code: 1 }, { unique: true, sparse: true }),
  ]);
}

export async function disconnectMongo() {
  if (client) await client.close();
  client = null;
  db = null;
}

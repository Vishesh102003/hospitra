// Per-document write-through store. Each call site keeps working with array
// semantics (`bookings.unshift(x)`, `users.find(...)`, `provider.status = 'X'`)
// while we transparently mirror every change into MongoDB Atlas.
//
// Why this exists:
// • Earlier design wiped collections every 2s with deleteMany + insertMany.
//   That was non-atomic — a crash mid-snapshot blanked the collection.
// • Nested mutations (`item.status = 'X'`) bypassed the array proxy, so changes
//   only landed in Mongo after the next snapshot — racy and lossy.
// • New design: every array mutation does a per-document upsert/delete on
//   Mongo immediately. Nested mutations also trigger upsert via a tiny
//   debounce window. We never bulk-delete the whole collection.

import { randomBytes } from 'crypto';
import { captureException } from '../observability.js';

const stores = new Map();
const generatedIds = new WeakMap();

const MUTATING_METHODS = new Set(['push', 'unshift', 'pop', 'shift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin']);

function genId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
}

// Stable Mongo `_id` derived from the item's natural id. Never regenerate.
function ensureId(item, prefix) {
  if (item._id) return item._id;
  const stable = item.id || item.key || item.bookingId || item.subscriptionNumber || item.adNumber || item.caseNumber || item.invoiceNumber || item.campNumber || item.email;
  if (stable) return stable;
  if (item && typeof item === 'object') {
    const cached = generatedIds.get(item);
    if (cached) return cached;
    const next = genId(prefix);
    generatedIds.set(item, next);
    return next;
  }
  return genId(prefix);
}

function stripMongoFields(doc) {
  // Mongo adds _id when reading. Rename it to `id` for in-memory use,
  // preserving any existing `id` field.
  if (!doc) return null;
  const { _id, ...rest } = doc;
  if (!rest.id) rest.id = _id;
  return rest;
}

export async function makeStore({ db, name, seed = [] }) {
  const collectionName = `hospitra.${name}`;
  let items = [];
  let col = null;

  if (db) {
    col = db.collection(collectionName);
    try {
      const existing = await col.find().toArray();
      if (existing.length) {
        items = existing.map(stripMongoFields);
      } else if (seed.length) {
        items = [...seed];
        // Seed: bulk upsert by stable id so re-seeding is idempotent.
        const ops = seed.map((item) => {
          const _id = ensureId(item, name);
          return {
            replaceOne: {
              filter: { _id },
              replacement: { ...item, _id },
              upsert: true,
            },
          };
        });
        if (ops.length) {
          // Bound seed writes so a slow/hanging Mongo can't stall boot (the 27
          // sequential makeStore calls block listen()). On timeout we fall
          // through to the catch and boot on the in-memory seed.
          const seedTimeoutMs = Number(process.env.STORE_SEED_TIMEOUT_MS) || 5000;
          let timer;
          const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`seed bulkWrite timed out after ${seedTimeoutMs}ms`)), seedTimeoutMs);
          });
          try {
            await Promise.race([col.bulkWrite(ops, { ordered: false }), timeout]);
          } finally {
            clearTimeout(timer);
          }
        }
      }
    } catch (err) {
      console.warn(`store(${name}) load failed: ${err.message}; using seed`);
      items = [...seed];
    }
  } else {
    items = [...seed];
  }

  // ─────────────────────────────────────────────────────────────────────
  // Write-through helpers — these are the only paths to Mongo.
  // ─────────────────────────────────────────────────────────────────────

  // Upsert one item. Safe to call repeatedly with the same item.
  async function persistOne(item) {
    if (!col || !item) return;
    try {
      const _id = ensureId(item, name);
      await col.replaceOne({ _id }, { ...item, _id }, { upsert: true });
    } catch (err) {
      // Surface to Sentry: persistOne is often called fire-and-forget, so a
      // swallowed Mongo write failure would otherwise be invisible (the global
      // unhandledRejection handler can't see it — this catch absorbs it).
      console.warn(`store(${name}).persistOne failed: ${err.message}`);
      try { captureException(err, { store: name, op: 'persistOne' }); } catch { /* ignore */ }
    }
  }

  // Delete one item by id/_id.
  async function deleteOne(item) {
    if (!col || !item) return;
    try {
      const _id = ensureId(item, name);
      await col.deleteOne({ _id });
    } catch (err) {
      console.warn(`store(${name}).deleteOne failed: ${err.message}`);
      try { captureException(err, { store: name, op: 'deleteOne' }); } catch { /* ignore */ }
    }
  }

  // Persist EVERY item currently in the array (idempotent). Used after batch
  // operations or by `touch(name)` for nested-property mutations. We compute
  // the diff against Mongo so removed items are deleted, not orphaned.
  async function persistAll() {
    if (!col) return;
    try {
      const keyedItems = items.map((item) => ({ item, _id: ensureId(item, name) }));
      const wantIds = new Set(keyedItems.map(({ _id }) => _id));
      const ops = keyedItems.map(({ item, _id }) => ({
        replaceOne: {
          filter: { _id },
          replacement: { ...item, _id },
          upsert: true,
        },
      }));
      if (ops.length) await col.bulkWrite(ops, { ordered: false });
      // Drop any documents that are no longer in the in-memory array.
      const existing = await col.find({}, { projection: { _id: 1 } }).toArray();
      const staleIds = existing.map((doc) => doc._id).filter((id) => !wantIds.has(id));
      if (staleIds.length) await col.deleteMany({ _id: { $in: staleIds } });
    } catch (err) {
      console.warn(`store(${name}).persistAll failed: ${err.message}`);
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Debounced flush — captures nested-object mutations that bypass the
  // proxy (e.g. `booking.status = 'cancelled'`). Routes call touch(name).
  // ─────────────────────────────────────────────────────────────────────
  let flushTimer = null;
  function scheduleFlush() {
    if (!col) return;
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      persistAll();
    }, 150);
  }

  // ─────────────────────────────────────────────────────────────────────
  // Proxy that intercepts array mutations and forwards them to Mongo.
  // ─────────────────────────────────────────────────────────────────────
  const proxy = new Proxy(items, {
    get(target, prop) {
      // Expose internal helpers via reserved property names.
      if (prop === '__touch') return scheduleFlush;
      if (prop === '__persistAll') return persistAll;
      if (prop === '__persistOne') return persistOne;
      if (prop === '__deleteOne') return deleteOne;

      const value = Reflect.get(target, prop);

      if (typeof value === 'function' && MUTATING_METHODS.has(prop)) {
        return function (...args) {
          // Capture items being removed (for splice/pop/shift) so we can
          // delete them from Mongo.
          const removed = [];
          if (prop === 'splice') {
            const [start, deleteCount] = args;
            const from = start < 0 ? target.length + start : start;
            const to = Math.min(target.length, from + (deleteCount ?? target.length - from));
            for (let i = from; i < to; i++) removed.push(target[i]);
          } else if (prop === 'pop' && target.length) {
            removed.push(target[target.length - 1]);
          } else if (prop === 'shift' && target.length) {
            removed.push(target[0]);
          }

          const result = value.apply(target, args);

          // Persist newly added / shifted-in items.
          if (prop === 'push' || prop === 'unshift') {
            args.forEach((item) => { persistOne(item); });
          } else if (prop === 'splice') {
            args.slice(2).forEach((item) => { persistOne(item); });
          }
          // Delete removed items from Mongo.
          removed.forEach((item) => { deleteOne(item); });

          // Always schedule a debounced persistAll() of THIS store so any
          // sibling nested mutations (e.g. `booking.status = 'X'` happening
          // in the same handler) also hit Mongo within ~150ms.
          scheduleFlush();
          return result;
        };
      }
      return value;
    },
    set(target, prop, value) {
      const ok = Reflect.set(target, prop, value);
      // Index assignment like items[0] = newObj — upsert the new value.
      if (/^\d+$/.test(String(prop))) persistOne(value);
      // Length change (truncation): defer to flush to drop stale ids.
      if (prop === 'length') scheduleFlush();
      return ok;
    },
  });

  stores.set(name, {
    proxy,
    items: () => items,
    touch: scheduleFlush,
    persistAll,
    persistOne,
    deleteOne,
  });
  return proxy;
}

// Public helper: call after a nested mutation to ensure the change reaches
// Mongo. Accepts either the store proxy or the store name.
export function touch(storeOrName) {
  if (typeof storeOrName === 'string') {
    const entry = stores.get(storeOrName);
    if (entry) entry.touch();
    return;
  }
  if (storeOrName && typeof storeOrName.__touch === 'function') {
    storeOrName.__touch();
  }
}

// Persist a single item explicitly — useful when you've directly mutated
// nested fields (`booking.status = 'cancelled'`) and want it in Mongo NOW.
// Returns the persist promise so callers CAN `await persistItem(...)` before
// responding (durability for nested-property flips on existing records, which
// the array-mutation debounce does NOT cover). Non-awaiting callers are
// unchanged — fire-and-forget still works.
export function persistItem(storeOrName, item) {
  if (typeof storeOrName === 'string') {
    const entry = stores.get(storeOrName);
    return entry ? entry.persistOne(item) : undefined;
  }
  if (storeOrName && typeof storeOrName.__persistOne === 'function') {
    return storeOrName.__persistOne(item);
  }
  return undefined;
}

// Flush every store synchronously — call on graceful shutdown.
export async function flushAll() {
  const ops = [];
  for (const [name, entry] of stores.entries()) {
    ops.push(entry.persistAll().catch((err) => console.warn(`flushAll(${name}): ${err.message}`)));
  }
  await Promise.all(ops);
}

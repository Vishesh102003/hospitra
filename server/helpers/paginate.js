// Bounded slice for list endpoints (F7). Returns an ARRAY — no response-shape
// change, so existing callers keep working — but it guarantees a list endpoint
// can never serialise an unbounded payload (the /admin/dashboard OOM/scale
// risk). Pagination is opt-in via ?limit / ?offset; a hard MAX caps even an
// explicit over-large request. The Mongo indexes for these lookups already
// exist, so a future cursor implementation can build on this.

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 500;

export function paginate(req, list, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) {
  if (!Array.isArray(list)) return list;
  const rawLimit = Number(req?.query?.limit);
  const rawOffset = Number(req?.query?.offset);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(Math.floor(rawLimit), maxLimit)
    : defaultLimit;
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;
  return list.slice(offset, offset + limit);
}

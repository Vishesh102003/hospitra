// Doctor consultation slots — pure functions, no side effects.
//
// A provider configures, per doctor, a CONSULTATION LENGTH (minutes) and one or
// more daily AVAILABILITY WINDOWS ({ start, end } in 24h "HH:MM"). The bookable
// slots are *generated* from those windows, stepping by the consultation length
// — so a 09:00–12:00 window at 30 min yields 09:00, 09:30, …, 11:30. The doctor
// only views this; they cannot edit it (see routes/doctor.js).

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function hmToMinutes(hm) {
  const [h, m] = String(hm).split(':').map(Number);
  return h * 60 + m;
}

// Inverse of minutesToLabel: "09:00 AM" → 540. Returns null for non-time labels
// so callers can leave legacy free-form slots untouched.
export function labelToMinutes(label) {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(String(label).trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3] === 'PM') h += 12;
  return h * 60 + Number(m[2]);
}

// minutes-since-midnight → a 12h label that matches SLOT_REGEX, e.g. 540 → "09:00 AM".
export function minutesToLabel(mins) {
  const h24 = Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, '0');
  const ampm = h24 < 12 ? 'AM' : 'PM';
  const h12 = ((h24 + 11) % 12) + 1;
  return `${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

// Keep only well-formed windows (valid HH:MM, end strictly after start), capped.
export function sanitizeWindows(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((w) => w && HHMM.test(w.start) && HHMM.test(w.end) && hmToMinutes(w.end) > hmToMinutes(w.start))
    .map((w) => ({ start: w.start, end: w.end }))
    .sort((a, b) => hmToMinutes(a.start) - hmToMinutes(b.start))
    .slice(0, 12);
}

// Generate slot labels for a single window (start/end "HH:MM") stepping by a
// duration in minutes — the engine behind Super Admin slot templates
// (ENH-4). A 08:00→12:00 window at 30 min yields 08:00, 08:30, …, 11:30.
// Returns [] for malformed input so a bad template can't crash the caller.
export function generateSlots(startHM, endHM, durationMinutes) {
  const dur = Number(durationMinutes) || 0;
  if (dur < 5 || !HHMM.test(startHM) || !HHMM.test(endHM)) return [];
  const start = hmToMinutes(startHM);
  const end = hmToMinutes(endHM);
  if (end <= start) return [];
  const out = [];
  for (let t = start; t + dur <= end; t += dur) out.push(minutesToLabel(t));
  // Same defensive cap as generateDoctorSlots — no real template needs >200/day.
  return [...new Set(out)].slice(0, 200);
}

// Hospitra operates in a single market timezone (IST, UTC+5:30) — slot labels
// are IST wall-clock times. Shifting the epoch by the offset and reading UTC
// accessors yields IST wall time regardless of the server's local timezone.
const IST_OFFSET_MINUTES = 330;
export function istNow() {
  const shifted = new Date(Date.now() + IST_OFFSET_MINUTES * 60000);
  return {
    date: shifted.toISOString().slice(0, 10),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

// ENH-4: the master slot grid for a scope, from active Super Admin templates.
// Mirrors the client's gridForScope; a template without appliesTo counts for
// every scope (matches the create route's default). Empty ⇒ no templates
// published for this scope and callers use their own fallback.
export function masterGridForScope(templates, scope) {
  const slots = (templates || [])
    .filter((t) => t.active !== false && (!Array.isArray(t.appliesTo) || t.appliesTo.includes(scope)))
    .flatMap((t) => generateSlots(t.startTime, t.endTime, t.durationMinutes));
  return [...new Set(slots)].sort((a, b) => labelToMinutes(a) - labelToMinutes(b));
}

// All slot labels a doctor offers on any given day (date-independent set).
// Returns [] when length or windows aren't configured → doctor isn't bookable
// by slot until the provider publishes availability.
export function generateDoctorSlots(doctor) {
  const dur = Number(doctor?.consultationMinutes) || 0;
  const windows = sanitizeWindows(doctor?.availabilityWindows);
  if (dur < 5 || !windows.length) return [];
  const out = [];
  for (const w of windows) {
    const start = hmToMinutes(w.start);
    const end = hmToMinutes(w.end);
    for (let t = start; t + dur <= end; t += dur) out.push(minutesToLabel(t));
  }
  // Defensive bound: no real clinic publishes >200 consult slots/day, and the API
  // accepts lengths down to 5 min — cap the response so a misconfig can't balloon it.
  return [...new Set(out)].slice(0, 200);
}

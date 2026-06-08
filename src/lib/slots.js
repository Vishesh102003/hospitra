// Client mirror of server/helpers/slots.js — used for the provider's live slot
// preview and the doctor's read-only availability view. The patient booking UI
// does NOT use this; it fetches authoritative (minus-already-booked) slots from
// GET /providers/:id/doctors/:id/slots.

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const hmToMinutes = (hm) => {
  const [h, m] = String(hm).split(':').map(Number);
  return h * 60 + m;
};

export function minutesToLabel(mins) {
  const h24 = Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, '0');
  const ampm = h24 < 12 ? 'AM' : 'PM';
  const h12 = ((h24 + 11) % 12) + 1;
  return `${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

export function generateDoctorSlots(doctor) {
  const dur = Number(doctor?.consultationMinutes) || 0;
  const windows = Array.isArray(doctor?.availabilityWindows) ? doctor.availabilityWindows : [];
  if (dur < 5) return [];
  const out = [];
  for (const w of windows) {
    if (!w || !HHMM.test(w.start) || !HHMM.test(w.end)) continue;
    const start = hmToMinutes(w.start);
    const end = hmToMinutes(w.end);
    for (let t = start; t + dur <= end; t += dur) out.push(minutesToLabel(t));
  }
  return [...new Set(out)].slice(0, 200); // mirror the server's defensive cap
}

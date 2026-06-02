// Central icon vocabulary (V2-16). Single source of truth for the icon name
// used at every call site, so service categories / actions / channels look
// identical wherever they appear.
//
// Values are FilledIcon names — see src/components/ui/FilledIcon.jsx for the
// available glyphs. We deliberately stay on FilledIcon (the existing solid
// set used by the rest of the codebase) rather than introducing a parallel
// @heroicons system; consistency over novelty.
//
// Usage:
//   import { SERVICE_ICON, ACTION_ICON, iconFor } from '../data/icons';
//   <FilledIcon name={SERVICE_ICON['Diagnostics']} className="h-6 w-6" />
//   <FilledIcon name={iconFor(ACTION_ICON, 'whatsapp')} className="h-4 w-4" />

// ─── Service categories ─────────────────────────────────────────────────
// Used by the Services page, provider storefronts, search results, footer
// service links. Keep these strings in sync with `state/index.js` SEED_SERVICES
// `category` / `serviceType` values.
export const SERVICE_ICON = {
  'Doctor Appointments':  'stethoscope',
  'Doctor consultation':  'stethoscope',
  'Diagnostics':          'beaker',
  'Diagnostic test':      'beaker',
  'Hospital Services':    'hospital',
  'Ambulance':            'ambulance',
  'Emergency':            'emergency',
  'Emergency services':   'emergency',
  'Health Packages':      'box',
  'Health packages':      'box', // legacy seed casing
  'Trauma':               'emergency',
};

// ─── Platform actions (V2-11 CRITICAL RULE — provider/doctor cards) ─────
// The six-action set: Book, WhatsApp, Request Callback, Share, Save, SOS.
// All contact actions are routed through Hospitra; never direct.
export const ACTION_ICON = {
  book:     'calendar',
  whatsapp: 'phone',       // FilledIcon has no WA glyph; phone is the nearest analog
  callback: 'phone',
  share:    'arrow-right',
  save:     'heart',
  sos:      'emergency',
};

// ─── Notification channels (V2-22 WhatsApp opt-in + in-app list) ────────
export const CHANNEL_ICON = {
  WhatsApp:  'phone',
  SMS:       'phone',
  Email:     'envelope',
  Dashboard: 'document',
};

// ─── Nav / discovery hints ──────────────────────────────────────────────
export const NAV_ICON = {
  home:     'arrow-right',
  services: 'briefcase',
  book:     'calendar',
  contact:  'envelope',
  about:    'document',
  hospital: 'hospital',
  corporate:'corporate',
};

// Generic resolver — pass any of the maps + a key, get the FilledIcon name.
// Falls back to 'check' (the FilledIcon default) when unknown.
export function iconFor(map, key, fallback = 'check') {
  if (!map || !key) return fallback;
  return map[key] || fallback;
}

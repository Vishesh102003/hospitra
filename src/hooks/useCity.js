import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const KEY = 'hospitra_city';
const CITY_EVENT = 'hospitra:city-change';

// The WHERE pill always shows a CITY, never a street address. Indian address
// strings read "…, <Locality>, <City>, <State> <PIN>", so after stripping
// digits the city is the second-to-last comma segment; a single segment is
// already a city name. "CRE, Craig Park Rd, Ashok Nagar, Bengaluru, Karnataka
// 560025" → "Bengaluru"; "Bengaluru" → "Bengaluru".
export function cityOnly(value) {
  const segments = String(value || '')
    .replace(/[0-9]/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return '';
  if (segments.length === 1) return segments[0];
  return segments[segments.length - 2];
}

// Auto-detects the user's city once via the server IP-geo endpoint (which
// degrades to a default when MaxMind isn't configured), and persists any manual
// override to localStorage. A stored choice always wins over auto-detection.
//
// Returns { city, setCity, source }:
//   source: 'manual' (user picked) | 'ip' (geo-detected) | 'default' | 'pending'
export function useCity() {
  const [city, setCityState] = useState(() => {
    try { return cityOnly(window.localStorage.getItem(KEY)) || ''; } catch { return ''; }
  });
  const [source, setSource] = useState(city ? 'manual' : 'pending');

  useEffect(() => {
    if (city) return; // already chosen / stored — never override a manual pick
    let cancelled = false;
    api.geo()
      .then((data) => {
        if (cancelled || !data?.city) return;
        setCityState(cityOnly(data.city));
        setSource(data.source === 'ip' ? 'ip' : 'default');
      })
      .catch(() => { /* leave empty; the UI shows its own fallback label */ });
    return () => { cancelled = true; };
  }, [city]);

  // useCity is intentionally lightweight rather than a provider, so keep all
  // mounted consumers (navbar, home, services and booking) synchronized in the
  // same tab, and honor changes made in another tab too.
  useEffect(() => {
    const sync = (event) => {
      if (event?.type === 'storage' && event.key !== KEY) return;
      const next = cityOnly(event?.detail?.city ?? event?.newValue);
      if (!next) return;
      setCityState(next);
      setSource('manual');
    };
    window.addEventListener(CITY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CITY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setCity = (next) => {
    const v = cityOnly(next);
    if (!v) return;
    try { window.localStorage.setItem(KEY, v); } catch { /* ignore quota/availability */ }
    setCityState(v);
    setSource('manual');
    window.dispatchEvent(new CustomEvent(CITY_EVENT, { detail: { city: v } }));
  };

  return { city, setCity, source };
}

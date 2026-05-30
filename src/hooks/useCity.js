import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const KEY = 'hospitra_city';

// Auto-detects the user's city once via the server IP-geo endpoint (which
// degrades to a default when MaxMind isn't configured), and persists any manual
// override to localStorage. A stored choice always wins over auto-detection.
//
// Returns { city, setCity, source }:
//   source: 'manual' (user picked) | 'ip' (geo-detected) | 'default' | 'pending'
export function useCity() {
  const [city, setCityState] = useState(() => {
    try { return window.localStorage.getItem(KEY) || ''; } catch { return ''; }
  });
  const [source, setSource] = useState(city ? 'manual' : 'pending');

  useEffect(() => {
    if (city) return; // already chosen / stored — never override a manual pick
    let cancelled = false;
    api.geo()
      .then((data) => {
        if (cancelled || !data?.city) return;
        setCityState(data.city);
        setSource(data.source === 'ip' ? 'ip' : 'default');
      })
      .catch(() => { /* leave empty; the UI shows its own fallback label */ });
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setCity = (next) => {
    const v = String(next || '').trim();
    if (!v) return;
    try { window.localStorage.setItem(KEY, v); } catch { /* ignore quota/availability */ }
    setCityState(v);
    setSource('manual');
  };

  return { city, setCity, source };
}

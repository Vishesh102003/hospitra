import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { safeRelativeHref } from '../../lib/safeLinks';

// Renders any active ads matching the given placement / surface.
// Calls /ads/:id/click on click for tracking, then navigates to the ad's
// ctaUrl (or storefront fallback).
export function AdSlot({ placement, surface, max = 1, className = '' }) {
  const [ads, setAds] = useState([]);
  useEffect(() => {
    const params = {};
    if (placement) params.placement = placement;
    if (surface) params.surface = surface;
    api.getActiveAds(params).then((list) => setAds(list || [])).catch(() => setAds([]));
  }, [placement, surface]);

  if (!ads.length) return null;
  const visible = ads.slice(0, max);

  return (
    <div className={`grid gap-3 ${visible.length > 1 ? 'md:grid-cols-2' : ''} ${className}`}>
      {visible.map((ad) => (
        <a
          key={ad.id}
          href={safeRelativeHref(ad.ctaUrl, `/providers/${ad.providerId}`)}
          onClick={() => api.trackAdClick(ad.id).catch(() => {})}
          className="group block rounded-3xl overflow-hidden bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white relative shadow-lg shadow-primary-200/40 hover:shadow-xl hover:shadow-primary-200/60 transition-shadow"
        >
          {ad.creativeUrl && <img src={ad.creativeUrl} alt={ad.headline} className="absolute inset-0 w-full h-full object-cover opacity-25 group-hover:opacity-40 transition-opacity" />}
          <div className="relative z-10 p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-widest text-amber-300 uppercase">Sponsored · {ad.providerName}</div>
              <h3 className="mt-1 font-serif text-lg md:text-xl font-bold">{ad.headline}</h3>
              {ad.body && <p className="mt-1 text-sm text-primary-100/90 line-clamp-1">{ad.body}</p>}
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-primary-900 px-4 py-2 text-xs font-bold">
              {ad.ctaText || 'Learn more'} →
            </span>
          </div>
        </a>
      ))}
    </div>
  );
}

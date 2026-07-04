import { Link } from 'react-router-dom';
import { FilledIcon } from './FilledIcon';
import { ratingInfo, NO_RATING_LABEL } from '../../lib/ratings';

// Premium provider card for the Home "Featured Providers" row — shine + glow
// hover treatment (Uiverse-inspired) re-themed to the Hospitra primary palette.
export default function ProviderCard({ provider }) {
  const photo = provider.logo?.url || (provider.photos || []).find((x) => x?.url)?.url;
  const typeLabel = provider.type === 'diagnostic' ? 'Diagnostic Centre' : provider.type === 'clinic' ? 'Clinic' : 'Hospital';
  const { hasRating, rating, reviewsLabel } = ratingInfo(provider);

  return (
    <Link to={`/providers/${provider.id}`} className="hp-pv-card block">
      <div className="hp-pv-shine" />
      <div className="hp-pv-glow" />
      <div className="hp-pv-content">
        <span className="hp-pv-badge">Verified</span>
        <div className="hp-pv-image">
          {photo
            ? <img src={photo} alt={provider.name} loading="lazy" />
            : <FilledIcon name={provider.type === 'diagnostic' ? 'beaker' : 'hospital'} className="hp-pv-fallback-icon" />}
        </div>
        <div className="hp-pv-text">
          <span className="hp-pv-eyebrow">{typeLabel}</span>
          <h3 className="hp-pv-title">{provider.name}</h3>
          {(provider.overview || provider.location) && (
            <p className="hp-pv-desc">{provider.overview || provider.location}</p>
          )}
        </div>
        <div className="hp-pv-footer">
          <span className="hp-pv-price">
            {hasRating ? (
              <>
                ★ {rating}
                <small>{reviewsLabel}</small>
              </>
            ) : (
              <small>{NO_RATING_LABEL}</small>
            )}
          </span>
          <span className="hp-pv-button" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
          </span>
        </div>
      </div>
    </Link>
  );
}

import { Link } from 'react-router-dom';
import CardBadge from './CardBadge';

const Arrow = () => (
  <svg viewBox="0 0 24 24"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
);

// Unified premium package card (Hospitra universal packages).
// Used on Home ("Curated health checkups") and the Packages screen so both
// surfaces render the exact same card. Links into the /packages/:id/book flow.
export default function PackageCard({ pkg }) {
  const price = pkg.indicativePrice ? `From ₹${pkg.indicativePrice.toLocaleString('en-IN')}` : 'Price varies';
  const partners = pkg.providerCount || (pkg.mappedProviderIds || []).length || 0;

  return (
    <Link to={`/packages/${pkg.id}/book`} className="hp-pk-parent block">
      <div className="hp-pk-card">
        <CardBadge icon="box" />
        <div className="hp-pk-content">
          <span className="hp-pk-title">{pkg.name}</span>
          {pkg.description && <span className="hp-pk-text">{pkg.description}</span>}
        </div>
        <div className="hp-pk-bottom">
          <span className="hp-pk-price">
            {price}
            {partners > 0 && <small>{partners} partner provider{partners > 1 ? 's' : ''}</small>}
          </span>
          <span className="hp-pk-book">Find Providers <Arrow /></span>
        </div>
      </div>
    </Link>
  );
}

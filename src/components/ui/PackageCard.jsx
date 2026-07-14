import { Link } from 'react-router-dom';
import CardBadge from './CardBadge';

const Arrow = () => (
  <svg viewBox="0 0 24 24"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
);

// Unified premium package card (Hospitra universal packages).
// Used on Home ("Curated health checkups") and the Packages screen so both
// surfaces render the exact same card. Links into the /packages/:id/book flow.
// Pull a short, human-readable list of included tests from whatever shape the
// package carries: universal packages expose `components` (test names), provider
// bundles expose resolved `services` ({name}), and some carry a plain `tests`.
function includedTests(pkg) {
  const raw = pkg.components?.length
    ? pkg.components
    : pkg.services?.length
      ? pkg.services.map((s) => s?.name).filter(Boolean)
      : pkg.tests || [];
  return raw.map((t) => String(t).trim()).filter(Boolean);
}

export default function PackageCard({ pkg }) {
  const price = pkg.indicativePrice ? `From ₹${pkg.indicativePrice.toLocaleString('en-IN')}` : 'Price varies';
  // Zero is meaningful: it means all historic mappings are currently
  // unavailable. Nullish fallback preserves that instead of reviving the raw
  // (possibly deleted) mapping count.
  const partners = pkg.providerCount ?? (pkg.mappedProviderIds || []).length;
  // Test preview (ENH-3): show up to 4 included tests so users grasp what's
  // inside without opening details.
  const tests = includedTests(pkg);
  const previewTests = tests.slice(0, 4);
  const extraTests = tests.length - previewTests.length;

  return (
    <Link to={`/packages/${pkg.id}/book`} className="hp-pk-parent block">
      <div className="hp-pk-card">
        <CardBadge icon="box" />
        <div className="hp-pk-content">
          <span className="hp-pk-title">{pkg.name}</span>
          {pkg.description && <span className="hp-pk-text">{pkg.description}</span>}
          {previewTests.length > 0 && (
            <span className="hp-pk-tests">
              <span className="hp-pk-tests-label">Includes:</span>{' '}
              {previewTests.join(', ')}{extraTests > 0 ? ` + ${extraTests} more` : ''}
            </span>
          )}
        </div>
        <div className="hp-pk-bottom">
          <span className="hp-pk-price">
            {price}
            {partners > 0 && <small>{partners} partner provider{partners > 1 ? 's' : ''}</small>}
          </span>
          <span className="hp-pk-book">Book Now <Arrow /></span>
        </div>
      </div>
    </Link>
  );
}

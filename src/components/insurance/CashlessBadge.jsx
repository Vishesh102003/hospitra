import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { FilledIcon } from '../ui/FilledIcon';

// Cashless in-network badge — DARK until INSURANCE_DISPLAY_ENABLED. The network
// endpoint 503s while the flag is off, so this stays hidden by default. Display
// only; no transaction. Uses provider.cashlessInsurers when present, else the
// curated network. Diagnostics excluded (booked as a unit).
export default function CashlessBadge({ provider, className = '' }) {
  const [insurers, setInsurers] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.getInsuranceNetwork()
      .then((d) => {
        if (cancelled) return;
        setInsurers(provider?.cashlessInsurers?.length ? provider.cashlessInsurers : (d?.insurers || []));
      })
      .catch(() => { if (!cancelled) setInsurers(null); }); // 503 when off → hidden
    return () => { cancelled = true; };
  }, [provider]);

  const eligible = provider && provider.type !== 'diagnostic';
  if (!eligible || !insurers || insurers.length === 0) return null;

  const shown = insurers.slice(0, 3);
  const extra = insurers.length - shown.length;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-semibold text-sky-800 ${className}`}>
      <FilledIcon name="shield-check" className="h-3.5 w-3.5" />
      Cashless: {shown.join(', ')}{extra > 0 ? ` +${extra} more` : ''}
    </span>
  );
}

import { FilledIcon } from './FilledIcon';

// Hospitra Verified trust badge (V2-18). Shown wherever a provider whose KYC
// has been approved (verified === true) appears. Renders nothing otherwise.
export default function VerifiedBadge({ verified = true, className = '', label = 'Hospitra Verified' }) {
  if (!verified) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-mint-50/90 border border-mint-100 px-2 py-0.5 text-[11px] font-bold text-mint-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] ${className}`}>
      <FilledIcon name="shield-check" className="h-3 w-3" />
      {label}
    </span>
  );
}

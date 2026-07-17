import React from 'react';

// Signature motif: the smile-arrow from the Hospitra logo, as a decorative
// underline/divider. Inherits color via currentColor; purely presentational.
export default function SmileArc({ className = 'w-14 text-primary-400' }) {
  return (
    <svg viewBox="0 0 56 14" fill="none" className={className} aria-hidden="true">
      <path d="M2 3 Q28 17 50 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M46 1 L51 4 L47 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const stagger = { show: { transition: { staggerChildren: 0.07 } } };

function Chevron({ dir }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === 'left' ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
    </svg>
  );
}

// Horizontal, snap-scrolling row with header arrows + a "View all" link.
// Children should be `shrink-0 snap-start` items (they keep their own width).
export default function ScrollRow({ eyebrow, eyebrowClass = 'text-primary-600', title, subtitle, viewAllHref, viewAllLabel = 'View all', children }) {
  const ref = useRef(null);
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.85, 640), behavior: 'smooth' });
  };

  return (
    <div>
      <div className="flex items-end justify-between border-b border-slate-100 pb-6">
        <div>
          {eyebrow && <div className={`text-xs font-bold uppercase tracking-widest ${eyebrowClass}`}>{eyebrow}</div>}
          <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" aria-label="Scroll left" onClick={() => scroll(-1)} className="hidden h-9 w-9 place-content-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-primary-300 hover:text-primary-700 sm:grid">
            <Chevron dir="left" />
          </button>
          <button type="button" aria-label="Scroll right" onClick={() => scroll(1)} className="hidden h-9 w-9 place-content-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-primary-300 hover:text-primary-700 sm:grid">
            <Chevron dir="right" />
          </button>
          {viewAllHref && (
            <Link to={viewAllHref} className="group ml-1 shrink-0 text-sm font-bold text-primary-700 hover:text-primary-800">
              {viewAllLabel} <span className="nudge-x inline-block">→</span>
            </Link>
          )}
        </div>
      </div>
      <motion.div
        ref={ref}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        variants={stagger}
        className="mt-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </motion.div>
    </div>
  );
}

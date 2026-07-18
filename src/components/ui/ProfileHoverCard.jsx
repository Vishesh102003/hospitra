import { useEffect, useRef, useState } from 'react';

// Hover card for the dashboard sidebar avatar: identity + role + logout.
// Uiverse-inspired rounded flyout, themed to Hospitra primary colors. Rendered
// with fixed positioning (bottom-left, where every dashboard keeps its avatar)
// so the sidebars' overflow-hidden containers can't clip it.
//
// Open state is JS-driven (not pure CSS :hover): a short close delay bridges
// the pointer's travel gap between the avatar and the card so the logout
// button is reliably clickable in one go; click/tap toggles for touch and
// keyboard users.
export default function ProfileHoverCard({ name, subtitle, roleLabel, onLogout, children }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef(null);

  const show = () => { clearTimeout(closeTimer.current); setOpen(true); };
  const hide = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={() => setOpen((v) => !v)}
    >
      {children}
      <div
        onMouseEnter={show}
        onMouseLeave={hide}
        onClick={(e) => e.stopPropagation()}
        className={`fixed bottom-24 left-5 z-[60] w-60 transition-all duration-200 ease-out ${open ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'}`}
      >
        <div className="overflow-hidden rounded-3xl border border-white/60 ring-1 ring-slate-200/50 bg-white/85 backdrop-blur-xl shadow-glass-lg">
          <div className="h-1.5 w-full bg-gradient-to-r from-primary-600 via-primary-400 to-mint-400" />
          <div className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-base font-bold text-white shadow-sm">
                {name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">{name || 'User'}</div>
                {subtitle && <div className="truncate text-[11px] text-slate-500">{subtitle}</div>}
              </div>
            </div>
            {roleLabel && (
              <span className="mt-3 inline-flex rounded-full border border-primary-200 bg-primary-50/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary-700">
                {roleLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-rose-100 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
              Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

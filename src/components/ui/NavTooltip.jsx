// Floating label for collapsed sidebar rails (dock pattern). The rail's nav is
// a scroll container (overflow-y-auto), which clips absolutely-positioned
// children — so the tooltip renders through a portal at a fixed viewport
// position beside the hovered item instead.
import { useState } from 'react';
import { createPortal } from 'react-dom';

export default function NavTooltip({ label, disabled = false, as: Tag = 'div', className = 'relative group/dock', children }) {
  const [pos, setPos] = useState(null); // { top, left } | null

  const show = (e) => {
    if (disabled) return;
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ top: r.top + r.height / 2, left: r.right + 12 });
  };
  const hide = () => setPos(null);

  return (
    // onWheel: the rail is a scroll container — scrolling moves the item away
    // from the captured fixed position, so drop the tooltip rather than let it
    // float next to the wrong item.
    <Tag className={className} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onWheel={hide}>
      {children}
      {!disabled && pos && createPortal(
        <div
          className="pointer-events-none fixed z-[300] -translate-y-1/2 rounded-lg bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 whitespace-nowrap shadow-2xl border border-slate-700"
          style={{ top: pos.top, left: pos.left }}
        >
          {label}
          <span className="absolute right-full top-1/2 -translate-y-1/2 border-[5px] border-transparent border-r-slate-900" />
        </div>,
        document.body,
      )}
    </Tag>
  );
}

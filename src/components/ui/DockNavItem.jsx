// Dock-style nav item: icon magnifies toward cursor when sidebar is collapsed
// (macOS dock magnification effect). Label shows as floating tooltip.
import { useRef } from 'react';
import { motion, useTransform, useSpring } from 'framer-motion';

export default function DockNavItem({
  mouseY,         // MotionValue<number> from parent nav
  icon,           // FilledIcon element (or any child)
  label,
  isActive,
  onClick,
  badge,          // number — notification dot
  collapsed,      // bool — sidebar is in icon-only mode
  activeBg = 'bg-white/10',
  inactiveCls = 'text-slate-400 hover:text-white hover:bg-white/5',
  activeCls = 'text-white',
}) {
  const ref = useRef(null);

  // Distance from cursor to this item's center
  const distance = useTransform(mouseY, (val) => {
    if (!ref.current || val === Infinity) return 999;
    const { top, height } = ref.current.getBoundingClientRect();
    return Math.abs(val - (top + height / 2));
  });

  // Map distance → icon scale (nearest = 2.2×, anything >100px = 1×)
  const scaleSync = useTransform(distance, [0, 50, 100], [2.2, 1.5, 1.0]);
  const scale = useSpring(scaleSync, { mass: 0.12, stiffness: 220, damping: 18 });

  return (
    <div ref={ref} className="relative group/dock">
      <button
        onClick={onClick}
        className={`relative w-full flex items-center rounded-xl py-2.5 text-sm font-semibold transition-colors ${
          collapsed ? 'justify-center px-2' : 'gap-3 px-4'
        } ${isActive ? activeCls : inactiveCls}`}
      >
        {/* Active pill background */}
        {isActive && (
          <span className={`absolute inset-0 ${activeBg} rounded-xl pointer-events-none`} />
        )}

        {/* Icon — magnified only when collapsed */}
        <motion.span
          className="relative inline-flex shrink-0 items-center justify-center"
          style={collapsed ? { scale } : {}}
        >
          {icon}
        </motion.span>

        {/* Label — hidden when collapsed */}
        {!collapsed && <span className="relative truncate">{label}</span>}

        {/* Badge — full when expanded, dot when collapsed */}
        {!!badge && !collapsed && (
          <span className="ml-auto relative bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            {badge}
          </span>
        )}
        {!!badge && collapsed && (
          <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white leading-none">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>

      {/* Floating label tooltip — only when collapsed */}
      {collapsed && (
        <div className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 z-[300] rounded-lg bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 whitespace-nowrap opacity-0 group-hover/dock:opacity-100 transition-opacity shadow-2xl border border-slate-700">
          {label}{badge ? ` · ${badge}` : ''}
          <span className="absolute right-full top-1/2 -translate-y-1/2 border-[5px] border-transparent border-r-slate-900" />
        </div>
      )}
    </div>
  );
}

import { motion } from 'framer-motion';
import { spring } from '../../utils/motionTokens';

// Modern animated toggle. Spring-slides the knob and cross-fades the track
// colour. Uses the existing primary brand colour — no new palette. Accessible:
// real <button role="switch"> with aria-checked + keyboard focus ring.
const SIZES = {
  sm: { w: 36, h: 20, knob: 14 },
  md: { w: 44, h: 24, knob: 18 },
};

export function Switch({ checked = false, onChange, disabled = false, size = 'md', label, className = '' }) {
  const d = SIZES[size] || SIZES.md;
  const travel = d.w - d.knob - 6; // 3px inset each side

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-1 ${checked ? 'bg-primary-600' : 'bg-slate-300'} ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}
      style={{ width: d.w, height: d.h, padding: 3 }}
    >
      <motion.span
        className="block rounded-full bg-white shadow-sm"
        style={{ width: d.knob, height: d.knob }}
        animate={{ x: checked ? travel : 0 }}
        transition={spring.stiff}
      />
    </button>
  );
}

export default Switch;

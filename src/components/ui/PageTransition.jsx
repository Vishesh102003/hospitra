import { motion } from 'framer-motion';
import { curtain, pageContent, ease, duration } from '../../utils/motionTokens';

const CURTAIN_COLOR = 'linear-gradient(180deg, #eef1f8 0%, #f5f7fb 55%, #ffffff 100%)';

// NOTE: no AnimatePresence anywhere in route transitions — neither here nor in
// AnimatedRoutes (App.jsx). Exit-blocking presences (mode="wait") repeatedly
// froze navigation: exit animations inside the frozen old page could fail to
// signal completion, so the new route never mounted (stale page, navbar
// already updated). Routes are keyed by pathname instead, which remounts this
// component per navigation and replays the curtain ENTRANCE — the visible part
// of the polish. Route swaps themselves are instant and cannot wedge.
export function PageTransition({ children }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      <motion.div
        variants={{
          initial: { ...curtain.initial, transformOrigin: 'top', borderBottomLeftRadius: '2rem', borderBottomRightRadius: '2rem' },
          animate: { ...curtain.animate, transformOrigin: 'top' },
        }}
        initial="initial"
        animate="animate"
        style={{
          position: 'fixed',
          inset: 0,
          background: CURTAIN_COLOR,
          zIndex: 9990,
          transformOrigin: 'top',
          pointerEvents: 'none',
        }}
        aria-hidden
      />
      <motion.div
        initial={{ opacity: 0.5, scale: 1.05 }}
        animate={{ opacity: 0, scale: 1, transition: { duration: duration.base + 0.15, ease: ease.smooth } }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9989,
          pointerEvents: 'none',
          background:
            'radial-gradient(circle at top, rgba(34,211,238,0.18), transparent 28%), radial-gradient(circle at 80% 20%, rgba(81,103,191,0.16), transparent 24%)',
        }}
        aria-hidden
      />
      <motion.div
        variants={pageContent}
        initial="initial"
        animate="animate"
        className="page-motion-shell"
        style={{ willChange: 'opacity, transform' }}
      >
        {children}
      </motion.div>
    </div>
  );
}

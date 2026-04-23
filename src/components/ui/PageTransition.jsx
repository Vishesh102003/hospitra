import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { curtain, pageContent, ease, duration } from '../../utils/motionTokens';

const CURTAIN_COLOR = 'linear-gradient(180deg, #eef9f7 0%, #f8fcfc 55%, #ffffff 100%)';

export function PageTransition({ children }) {
  const { pathname } = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={pathname} style={{ position: 'relative', overflow: 'hidden' }}>
        <motion.div
          key={`curtain-${pathname}`}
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
              'radial-gradient(circle at top, rgba(45,212,191,0.14), transparent 28%), radial-gradient(circle at 80% 20%, rgba(96,165,250,0.14), transparent 24%)',
          }}
          aria-hidden
        />
        <motion.div
          variants={pageContent}
          initial="initial"
          animate="animate"
          exit="exit"
          className="page-motion-shell"
          style={{ willChange: 'opacity, transform' }}
        >
          {children}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

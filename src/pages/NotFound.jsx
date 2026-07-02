import { motion } from 'framer-motion';
import RetroErrorScreen from '../components/ui/RetroErrorScreen';
import { spring } from '../utils/motionTokens';

export default function NotFound() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ ...spring.bouncy, delay: 0.05 }}
    >
      <RetroErrorScreen
        code="404"
        title="Page Not Found"
        message="The page you are looking for might have been removed, renamed, or is temporarily unavailable."
        actionLabel="Return to Home"
      />
    </motion.div>
  );
}

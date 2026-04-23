import { motion } from 'framer-motion';

export default function AmbientBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="ambient-grid absolute inset-0 opacity-70" />
      <motion.div
        animate={{ x: ['0%', '6%', '0%'], y: ['0%', '-4%', '0%'] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="ambient-orb ambient-orb-teal w-[520px] h-[520px] top-[-160px] left-[-120px]"
      />
      <motion.div
        animate={{ x: ['0%', '-5%', '0%'], y: ['0%', '6%', '0%'] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        className="ambient-orb ambient-orb-blue w-[560px] h-[560px] top-[120px] right-[-180px]"
      />
      <motion.div
        animate={{ x: ['0%', '4%', '0%'], y: ['0%', '-5%', '0%'] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
        className="ambient-orb ambient-orb-gold w-[420px] h-[420px] bottom-[-120px] left-[35%]"
      />
    </div>
  );
}

import { motion } from 'framer-motion';
import { fadeUp } from '../../utils/motionTokens';
import SmileArc from './SmileArc';

export default function SectionHeading({ eyebrow, title, subtitle, align = 'left' }) {
  const alignClass = align === 'center' ? 'text-center items-center mx-auto' : '';
  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      className={`flex flex-col gap-4 max-w-3xl ${alignClass}`}
    >
      {eyebrow && <p className="section-eyebrow">{eyebrow}</p>}
      <h2 className="section-title text-balance">{title}</h2>
      <SmileArc className="w-12 -mt-1 text-primary-400" />
      {subtitle && <p className="section-subtitle text-balance">{subtitle}</p>}
    </motion.div>
  );
}

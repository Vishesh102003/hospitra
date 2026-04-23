import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QuestionMarkCircleIcon, ChevronDownIcon } from '@heroicons/react/24/solid';
import { useInView } from 'react-intersection-observer';
import { fadeUp, ease } from '../../utils/motionTokens';

function FaqItem({ q, a, open, onToggle }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 backdrop-blur-sm transition-colors hover:border-primary-300">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <span className="flex items-center gap-3 text-[15px] font-semibold text-slate-900">
          <QuestionMarkCircleIcon className="h-5 w-5 text-primary-600 shrink-0" />
          {q}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }}>
          <ChevronDownIcon className={`h-5 w-5 transition-colors ${open ? 'text-primary-600' : 'text-slate-400'}`} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: ease.smooth }}
          >
            <p className="px-5 pb-5 pt-0 text-sm leading-7 text-slate-600">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FaqSection({
  eyebrow = 'Common questions',
  title = 'Frequently asked',
  description,
  faqs = [],
  initialOpen = 0,
  className = '',
}) {
  const [openIdx, setOpenIdx] = useState(initialOpen);
  const [ref, inView] = useInView({ triggerOnce: true, threshold: 0.08 });

  if (!faqs.length) return null;

  return (
    <section className={`relative py-20 ${className}`}>
      <div className="mx-auto max-w-5xl px-6 lg:px-8">
        <motion.div
          ref={ref}
          variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
        >
          <motion.div variants={fadeUp} className="text-center">
            <p className="section-eyebrow justify-center">{eyebrow}</p>
            <h2 className="mt-4 section-title text-balance">{title}</h2>
            {description && (
              <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-500">
                {description}
              </p>
            )}
          </motion.div>

          <motion.div variants={fadeUp} className="mt-10 grid gap-3">
            {faqs.map((f, i) => (
              <FaqItem
                key={f.q}
                q={f.q}
                a={f.a}
                open={openIdx === i}
                onToggle={() => setOpenIdx(openIdx === i ? -1 : i)}
              />
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

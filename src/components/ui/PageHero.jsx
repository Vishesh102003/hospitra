import { motion } from 'framer-motion';

export function PageHero({ eyebrow, title, subtitle, children, align = 'left', size = 'md' }) {
  const sizes = {
    sm: 'pt-24 pb-10 md:pt-28 md:pb-12',
    md: 'pt-28 pb-16 md:pt-32 md:pb-20',
    lg: 'pt-32 pb-20 md:pt-40 md:pb-28',
  };
  const titleSize = {
    sm: 'text-3xl md:text-4xl',
    md: 'text-4xl md:text-5xl',
    lg: 'text-5xl md:text-6xl',
  }[size];

  return (
    <section className={`relative overflow-hidden bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white ${sizes[size]}`}>
      <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
      <motion.div
        aria-hidden
        className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-amber-400/15 blur-3xl"
        animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden
        className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-primary-400/20 blur-3xl"
        animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.55, 0.3] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
      />

      <div className={`relative z-10 mx-auto max-w-6xl px-6 ${align === 'center' ? 'text-center' : ''}`}>
        {eyebrow && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-amber-300 uppercase"
          >
            <span className="h-px w-8 bg-gradient-to-r from-amber-300 to-transparent" />
            {eyebrow}
          </motion.div>
        )}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.05 }}
          className={`font-serif font-bold mt-3 ${titleSize}`}
        >
          {title}
        </motion.h1>
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className={`mt-4 text-lg md:text-xl text-primary-100/90 leading-relaxed ${align === 'center' ? 'mx-auto max-w-3xl' : 'max-w-3xl'}`}
          >
            {subtitle}
          </motion.p>
        )}
        {children && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="mt-6"
          >
            {children}
          </motion.div>
        )}
      </div>
    </section>
  );
}

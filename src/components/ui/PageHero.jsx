import { motion } from 'framer-motion';

export function PageHero({ eyebrow, title, subtitle, children, align = 'left', size = 'md' }) {
  // -mt-[5.5rem] cancels the h-page padding-top so the hero flush-starts
  // from behind the floating navbar (no white gap). The extra pt-* provides
  // clearance so text sits below the navbar bottom (~72 px).
  const sizes = {
    sm: '-mt-[5.5rem] pt-24 pb-6 md:pt-28 md:pb-8',
    md: '-mt-[5.5rem] pt-24 pb-8 md:pt-28 md:pb-10',
    lg: '-mt-[5.5rem] pt-28 pb-10 md:pt-32 md:pb-14',
  };
  const titleSize = {
    sm: 'text-2xl md:text-3xl',
    md: 'text-3xl md:text-4xl',
    lg: 'text-4xl md:text-5xl',
  }[size];

  return (
    <section className={`relative overflow-hidden bg-gradient-to-br from-[#131945] via-[#232c63] to-[#2d3876] text-white ${sizes[size]}`}>
      <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
      <motion.div
        aria-hidden
        className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-primary-400/20 blur-3xl"
        animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden
        className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-primary-400/20 blur-3xl"
        animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.55, 0.3] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
      />
      <motion.div
        aria-hidden
        className="absolute top-1/3 left-1/2 h-72 w-72 rounded-full bg-mint-500/10 blur-3xl"
        animate={{ scale: [1, 1.12, 1], opacity: [0.25, 0.45, 0.25] }}
        transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
      />
      {/* Frosted top-edge highlight — sells the glass depth under the navbar */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

      <div className={`relative z-10 mx-auto max-w-6xl px-6 ${align === 'center' ? 'text-center' : ''}`}>
        {eyebrow && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1.5 text-xs font-bold tracking-[0.22em] text-primary-200 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
          >
            <span className="h-px w-8 bg-gradient-to-r from-primary-300 to-transparent" />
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
            className={`mt-3 text-sm md:text-base text-primary-100/90 leading-relaxed ${align === 'center' ? 'mx-auto max-w-3xl' : 'max-w-3xl'}`}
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

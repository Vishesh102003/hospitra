import { motion } from 'framer-motion';

// Shared left-hand brand panel for all sign-in pages (consumer Login,
// AdminLogin, ProviderLogin) so every portal presents the same identity.
export default function AuthBrandPanel() {
  return (
    <aside className="hidden lg:flex w-1/2 min-h-screen bg-gradient-to-br from-[#131945] via-[#232c63] to-[#2d3876] flex-col justify-between p-12 text-white relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
      <motion.div
        aria-hidden
        className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary-400/20 blur-3xl"
        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div aria-hidden className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-primary-400/15 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center text-center pt-12">
        <motion.img
          src="/logo.jpeg"
          alt="Hospitra"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="h-44 w-44 rounded-3xl object-cover shadow-2xl ring-4 ring-white/20"
        />
        <motion.h1
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="mt-10 font-serif text-5xl xl:text-6xl font-bold leading-tight tracking-tight"
        >
          Healthcare<br />
          that <span className="text-primary-300">moves</span><br />
          at your speed.
        </motion.h1>
        <motion.p
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-6 text-slate-200 text-lg max-w-md leading-relaxed"
        >
          Discover, compare and book verified hospitals, doctors, diagnostics and emergency care — all in one trusted marketplace.
        </motion.p>
      </div>

      <div className="relative z-10 flex justify-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm px-4 py-2 text-xs font-bold tracking-widest text-primary-100 uppercase">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
          DPDP Act 2023 compliant
        </span>
      </div>
    </aside>
  );
}

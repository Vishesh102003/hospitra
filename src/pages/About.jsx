import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EyeIcon, FlagIcon, ArrowRightIcon } from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import SectionHeading from '../components/ui/SectionHeading';
import { aboutContent } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

export default function About() {
  return (
    <>
      <Seo title="About" description="About Hospitra — a healthcare marketplace simplifying access for patients and providers." path="/about" />

      <section className="page-hero pt-32 pb-16 sm:pt-40 sm:pb-20">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div
            variants={stagger(0.1)}
            initial="hidden"
            animate="visible"
            className="max-w-3xl"
          >
            <motion.p variants={fadeUp} className="section-eyebrow">About Hospitra</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-slate-900 leading-tight text-balance">
              Healthcare access, <span className="gradient-text">simplified.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 text-lg text-slate-600 leading-relaxed">
              {aboutContent.intro}
            </motion.p>
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid md:grid-cols-2 gap-6">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="card-clean p-10"
          >
            <div className="icon-shell icon-shell-teal w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
              <EyeIcon className="w-7 h-7 text-primary-700" />
            </div>
            <p className="section-eyebrow">Vision</p>
            <h2 className="mt-3 text-2xl font-display font-bold text-slate-900">
              {aboutContent.vision}
            </h2>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="card-clean p-10"
          >
            <div className="icon-shell icon-shell-blue w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
              <FlagIcon className="w-7 h-7 text-primary-700" />
            </div>
            <p className="section-eyebrow">Mission</p>
            <h2 className="mt-3 text-2xl font-display font-bold text-slate-900">
              {aboutContent.mission}
            </h2>
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24 bg-grad-section">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="What we connect"
            title="A single ecosystem for patients and providers"
            subtitle="Hospitra brings together doctors, diagnostic centers, hospitals, ambulance services, and corporate health teams on one marketplace."
            align="center"
          />
          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5"
          >
            {[
              { t: 'For Patients', d: 'Search, book, and manage care from any device. Reports, receipts, and history in one place.' },
              { t: 'For Providers', d: 'A dashboard to run appointments, bed availability, diagnostics orders, and revenue.' },
              { t: 'For Enterprises', d: 'Wellness programs, annual checkups, and health tracking for your entire workforce.' },
            ].map((item) => (
              <motion.div key={item.t} variants={fadeUp} className="feature-card">
                <h3 className="text-lg font-semibold text-slate-900">{item.t}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.d}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="page-cta p-10 sm:p-14 text-white">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-balance">
                Ready to experience Hospitra?
              </h2>
              <div className="flex gap-3 flex-wrap">
                <Link to="/services" className="btn-white">
                  Explore Services <ArrowRightIcon className="w-4 h-4 icon-arrow" />
                </Link>
                <Link to="/contact" className="btn-outline !border-white/30 !text-white hover:!bg-white/10">
                  Talk to us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

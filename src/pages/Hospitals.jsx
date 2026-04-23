import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ChartBarIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  MegaphoneIcon,
  ArrowRightIcon,
  CheckIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import SectionHeading from '../components/ui/SectionHeading';
import { providerContent, providerDashboard } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

const featureIcons = [ChartBarIcon, CalendarDaysIcon, BanknotesIcon, MegaphoneIcon];

export default function Hospitals() {
  return (
    <>
      <Seo title="For Hospitals & Diagnostics" description="Grow your healthcare business with Hospitra — patient reach, digital booking, and revenue tools." path="/hospitals" />

      <section className="page-hero pt-32 pb-16 sm:pt-40">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="max-w-3xl">
            <motion.p variants={fadeUp} className="section-eyebrow">For Hospitals &amp; Diagnostics</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-slate-900 leading-tight text-balance">
              {providerContent.heading.replace('with Hospitra', '')}
              <span className="gradient-text">with Hospitra.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl">
              {providerContent.body}
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex gap-3 flex-wrap">
              <Link to={providerContent.cta.href} className="btn-primary">
                {providerContent.cta.label}
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
              <Link to="/services" className="btn-outline">See Services</Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="Partner Features"
            title="Tools that run your practice"
            align="center"
          />
          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {providerContent.features.map((f, i) => {
              const Icon = featureIcons[i];
              return (
                <motion.div key={f.title} variants={fadeUp} className="feature-card">
                  <div className="icon-shell icon-shell-teal w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-primary-700" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24 bg-grad-section">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid lg:grid-cols-2 gap-10 items-center">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <p className="section-eyebrow">Provider Dashboard</p>
            <h2 className="mt-4 section-title text-balance">
              Everything you need to run digitally
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              A single dashboard to manage appointments, track bed availability, upload reports, and see earnings in real time.
            </p>
            <ul className="mt-6 space-y-3">
              {providerDashboard.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="flex-none mt-0.5 w-5 h-5 rounded-full bg-primary-100 flex items-center justify-center">
                    <CheckIcon className="w-3 h-3 text-primary-700" />
                  </span>
                  <span className="text-sm text-slate-700">{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="card-clean p-8"
          >
            <div className="space-y-4">
              {providerDashboard.map((item, i) => (
                <div key={item} className="flex items-center justify-between p-4 rounded-xl bg-white/60 border border-slate-100">
                  <span className="text-sm font-medium text-slate-700">{item}</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${i % 2 === 0 ? 'bg-primary-100 text-primary-700' : 'bg-accent-100 text-accent-600'}`}>
                    Active
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="page-cta p-10 sm:p-14 text-white">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-balance">
                  Ready to list your practice?
                </h2>
                <p className="mt-3 text-primary-50/90 max-w-xl">
                  We'll onboard your hospital or diagnostic center in under a week.
                </p>
              </div>
              <Link to="/contact" className="btn-white flex-none">
                Become a Partner
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MagnifyingGlassIcon,
  MapPinIcon,
  UserIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  TruckIcon,
  BriefcaseIcon,
  CheckBadgeIcon,
  BanknotesIcon,
  BoltIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import SectionHeading from '../components/ui/SectionHeading';
import { hero, services, howItWorks, whyChoose } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

const serviceIcons = {
  doctors: UserIcon,
  diagnostics: BeakerIcon,
  hospital: BuildingOffice2Icon,
  ambulance: TruckIcon,
  corporate: BriefcaseIcon,
};

const whyIcons = [CheckBadgeIcon, BanknotesIcon, BoltIcon, ShieldCheckIcon];

export default function Home() {
  return (
    <>
      <Seo path="/" />

      {/* HERO */}
      <section className="page-hero relative pt-32 pb-20 sm:pt-40 sm:pb-28">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div
            variants={stagger(0.1)}
            initial="hidden"
            animate="visible"
            className="max-w-3xl"
          >
            <motion.div variants={fadeUp} className="hero-badge mb-6">
              <span className="signal-dot" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
                Hospitra — Find The Right Care
              </span>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold leading-[1.05] text-slate-900 text-balance"
            >
              One Platform for All Your{' '}
              <span className="gradient-text">Healthcare Needs</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl"
            >
              {hero.subheading}
            </motion.p>

            <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
              <Link to={hero.primaryCta.href} className="btn-primary">
                {hero.primaryCta.label}
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
              <Link to={hero.secondaryCta.href} className="btn-outline">
                {hero.secondaryCta.label}
              </Link>
            </motion.div>
          </motion.div>

          {/* Search bar */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.4 }}
            className="mt-12 premium-panel rounded-[1.75rem] p-5 max-w-4xl"
          >
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 flex items-center gap-3 bg-white rounded-2xl px-4 py-3 border border-slate-200">
                <MagnifyingGlassIcon className="w-5 h-5 text-slate-400 flex-none" />
                <input
                  type="text"
                  placeholder={hero.searchPlaceholder}
                  className="flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-3 bg-white rounded-2xl px-4 py-3 border border-slate-200 md:w-48">
                <MapPinIcon className="w-5 h-5 text-slate-400 flex-none" />
                <input
                  type="text"
                  placeholder="Location"
                  className="flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button className="btn-primary md:w-auto">
                Search
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold uppercase tracking-[0.18em]">Filters:</span>
              {hero.filters.map((f) => (
                <span key={f} className="px-3 py-1 rounded-full bg-primary-50 text-primary-700 font-medium">
                  {f}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="py-20 sm:py-28 relative">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="What we offer"
            title="Everything you need, in one app"
            subtitle="From a routine consultation to emergency transport, Hospitra connects you to verified providers in minutes."
            align="center"
          />

          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-80px' }}
            className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {services.map((svc) => {
              const Icon = serviceIcons[svc.id];
              return (
                <motion.div key={svc.id} variants={fadeUp}>
                  <Link to={`/services#${svc.id}`} className="feature-card block h-full group">
                    <div className={`icon-shell icon-shell-${svc.accent} w-14 h-14 rounded-2xl flex items-center justify-center mb-5`}>
                      <Icon className="w-7 h-7 text-primary-700" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-900 mb-2 group-hover:text-primary-700 transition-colors">
                      {svc.name}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{svc.short}</p>
                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700">
                      Learn more
                      <ArrowRightIcon className="w-3.5 h-3.5 icon-arrow" />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-20 sm:py-28 relative bg-grad-section">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="How it works"
            title="Four steps to the right care"
            align="center"
          />

          <motion.div
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-80px' }}
            className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {howItWorks.map((step) => (
              <motion.div key={step.step} variants={fadeUp} className="card-clean p-6 relative">
                <div className="absolute -top-4 -left-4 w-12 h-12 rounded-full bg-gradient-to-br from-primary-600 to-primary-500 text-white font-bold text-lg flex items-center justify-center shadow-teal">
                  {step.step}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* WHY CHOOSE */}
      <section className="py-20 sm:py-28 relative">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="Why Hospitra"
            title="Built for trust, speed, and transparency"
            align="center"
          />

          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-80px' }}
            className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {whyChoose.map((item, i) => {
              const Icon = whyIcons[i];
              return (
                <motion.div key={item.title} variants={fadeUp} className="feature-card">
                  <div className="icon-shell icon-shell-teal w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-primary-700" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="pb-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="page-cta p-10 sm:p-14 text-white relative">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-balance">
                  Start Your Healthcare Journey Today
                </h2>
                <p className="mt-3 text-primary-50/90 max-w-xl">
                  Book your first appointment in under a minute — no queues, no paperwork.
                </p>
              </div>
              <Link to="/services" className="btn-white flex-none">
                Book Appointment
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

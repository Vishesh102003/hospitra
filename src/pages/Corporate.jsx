import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  RocketLaunchIcon,
  ShieldCheckIcon,
  ChartBarIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import SectionHeading from '../components/ui/SectionHeading';
import { corporateContent } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

const benefitIcons = [RocketLaunchIcon, ShieldCheckIcon, ChartBarIcon];

export default function Corporate() {
  return (
    <>
      <Seo title="Corporate Health" description="End-to-end corporate healthcare — checkups, wellness, and employee health tracking." path="/corporate" />

      <section className="page-hero pt-32 pb-16 sm:pt-40">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="max-w-3xl">
            <motion.p variants={fadeUp} className="section-eyebrow">Corporate Health</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-slate-900 leading-tight text-balance">
              Healthcare Solutions for Your <span className="gradient-text">Workforce.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl">
              {corporateContent.body}
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex gap-3 flex-wrap">
              <Link to={corporateContent.cta.href} className="btn-primary">
                {corporateContent.cta.label}
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
              <Link to="/services" className="btn-outline">See All Services</Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="Why choose us"
            title="Outcomes HR actually cares about"
            align="center"
          />
          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5"
          >
            {corporateContent.benefits.map((b, i) => {
              const Icon = benefitIcons[i];
              return (
                <motion.div key={b.title} variants={fadeUp} className="feature-card">
                  <div className="icon-shell icon-shell-teal w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
                    <Icon className="w-7 h-7 text-primary-700" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{b.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{b.desc}</p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      <section className="py-20 sm:py-24 bg-grad-section">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="What's included"
            title="Built for teams of 50 to 50,000"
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
              { t: 'Annual health checkups', d: 'Comprehensive preventive screenings at partner diagnostic centers — or on-site at your campus.' },
              { t: 'Health camps', d: 'Vaccination drives, eye camps, dental camps, and awareness sessions tailored to your workforce.' },
              { t: 'Employee wellness tracking', d: 'Aggregate health trends, risk indicators, and engagement metrics — privacy-preserving by design.' },
            ].map((item) => (
              <motion.div key={item.t} variants={fadeUp} className="card-clean p-8">
                <h3 className="text-lg font-semibold text-slate-900">{item.t}</h3>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.d}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="page-cta p-10 sm:p-14 text-white">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-balance">
                Build a healthier workforce with Hospitra
              </h2>
              <Link to="/contact" className="btn-white flex-none">
                Request Corporate Plan
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

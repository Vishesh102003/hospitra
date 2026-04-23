import { useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UserIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  TruckIcon,
  BriefcaseIcon,
  CheckIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import SectionHeading from '../components/ui/SectionHeading';
import { services } from '../data/content';
import { fadeUp, stagger } from '../utils/motionTokens';

const serviceIcons = {
  doctors: UserIcon,
  diagnostics: BeakerIcon,
  hospital: BuildingOffice2Icon,
  ambulance: TruckIcon,
  corporate: BriefcaseIcon,
};

export default function Services() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [hash]);

  return (
    <>
      <Seo title="Services" description="Explore Hospitra's healthcare services — doctors, diagnostics, hospital bookings, ambulance, and corporate programs." path="/services" />

      <section className="page-hero pt-32 pb-16 sm:pt-40">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 relative z-10">
          <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="max-w-3xl">
            <motion.p variants={fadeUp} className="section-eyebrow">Our Services</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-slate-900 leading-tight text-balance">
              Every service, <span className="gradient-text">one tap away.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 text-lg text-slate-600 max-w-2xl leading-relaxed">
              From routine consultations to life-saving ambulance dispatch — Hospitra's provider network has you covered.
            </motion.p>
          </motion.div>
        </div>
      </section>

      <section className="py-16 sm:py-20 space-y-8">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 space-y-8">
          {services.map((svc, i) => {
            const Icon = serviceIcons[svc.id];
            const reverse = i % 2 === 1;
            return (
              <motion.div
                key={svc.id}
                id={svc.id}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: '-100px' }}
                className="scroll-mt-32"
              >
                <div className={`card-clean p-8 lg:p-12 grid lg:grid-cols-[minmax(0,1fr)_1.25fr] gap-8 lg:gap-14 items-center ${reverse ? 'lg:[&>*:first-child]:order-last' : ''}`}>
                  <div className="flex justify-center">
                    <div className={`icon-shell icon-shell-${svc.accent} w-36 h-36 rounded-3xl flex items-center justify-center`}>
                      <Icon className="w-16 h-16 text-primary-700" />
                    </div>
                  </div>
                  <div>
                    <p className="section-eyebrow">Service {String(i + 1).padStart(2, '0')}</p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-display font-bold text-slate-900">{svc.name}</h2>
                    <p className="mt-4 text-base text-slate-600 leading-relaxed">{svc.short}</p>
                    <ul className="mt-6 space-y-3">
                      {svc.features.map((f) => (
                        <li key={f} className="flex items-start gap-3">
                          <span className="flex-none mt-0.5 w-5 h-5 rounded-full bg-primary-100 flex items-center justify-center">
                            <CheckIcon className="w-3 h-3 text-primary-700" />
                          </span>
                          <span className="text-sm text-slate-700">{f}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-8 flex gap-3 flex-wrap">
                      <Link to="/contact" className="btn-primary">
                        Book {svc.name}
                        <ArrowRightIcon className="w-4 h-4 icon-arrow" />
                      </Link>
                      <Link to="/hospitals" className="btn-outline">For Providers</Link>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <SectionHeading
            eyebrow="Still deciding?"
            title="Talk to our team"
            subtitle="Not sure which service fits your need? We'll help you find the right provider in minutes."
            align="center"
          />
          <div className="mt-10 flex justify-center">
            <Link to="/contact" className="btn-primary">
              Contact Us
              <ArrowRightIcon className="w-4 h-4 icon-arrow" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

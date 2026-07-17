import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FilledIcon } from '../components/ui/FilledIcon';
import { PageHero } from '../components/ui/PageHero';
import { aboutContent, howItWorks, whyChoose, brand } from '../data/content';
import { fadeUp, scaleIn, staggerUp } from '../utils/motionTokens';

// Aurora Glass palette — accents alternate indigo (brand) / aqua / mint tokens.
// Accents double as the white-text flip background, so all stay AA-dark.
const VM = [
  { title: 'Vision',  desc: aboutContent.vision,  icon: 'star',  accent: 'var(--brand-600)', bg: '#edeff8' },  // primary-50
  { title: 'Mission', desc: aboutContent.mission, icon: 'heart', accent: 'var(--primary-500)',  bg: '#edeff8' },  // primary-50
];

const STEP_PALETTE = [
  { accent: 'var(--brand-600)', bg: '#edeff8' },  // primary-50
  { accent: 'var(--primary-500)',  bg: '#edeff8' },  // primary-50
  { accent: '#047857',          bg: '#ecfdf5' },  // mint-700 / mint-50
  { accent: 'var(--brand-700)', bg: '#edeff8' },  // primary-50
];

const WHY_PALETTE = [
  { ico: 'shield-check', accent: 'var(--primary-500)',  bg: '#edeff8' },  // primary-50
  { ico: 'document',     accent: 'var(--brand-600)', bg: '#edeff8' },  // primary-50
  { ico: 'clock',        accent: '#047857',          bg: '#ecfdf5' },  // mint-700 / mint-50
  { ico: 'secure',       accent: 'var(--brand-700)', bg: '#edeff8' },  // primary-50
];

export default function About() {
  return (
    <main className="h-page bg-white">
      <PageHero
        eyebrow="About Hospitra"
        title={`${brand.name} – ${brand.tagline}`}
        subtitle={aboutContent.intro}
        size="lg"
      />
      <section className="h-wrap py-16">
        <motion.div
          className="grid gap-6 md:grid-cols-2"
          variants={staggerUp(0.12)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
        >
          {VM.map(item => (
            <motion.div variants={scaleIn} key={item.title} className="flip-card lift" style={{ '--fc-accent': item.accent, '--fc-bg': item.bg }}>
              <div className="flip-front">
                <FilledIcon name={item.icon} className="flip-icon" />
                <h2 className="flip-front-title">{item.title}</h2>
                <p className="flip-front-desc">{item.desc}</p>
              </div>
              <div className="flip-content">
                <h2 className="flip-title">{item.title}</h2>
                <p className="flip-desc">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="bg-slate-50 border-y border-slate-100 py-20">
        <div className="h-wrap">
          <motion.div
            className="max-w-2xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.6 }}
          >
            <div className="h-eyebrow">How it works</div>
            <h2 className="h-title mt-4 text-4xl">From search to care in four steps.</h2>
          </motion.div>
          <motion.div
            className="mt-10 grid gap-6 md:grid-cols-4"
            variants={staggerUp(0.1)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            {howItWorks.map((step, i) => {
              const p = STEP_PALETTE[i];
              return (
                <motion.div variants={fadeUp} key={step.step} className="flip-card lift" style={{ '--fc-accent': p.accent, '--fc-bg': p.bg }}>
                  <div className="flip-front">
                    <FilledIcon name="check" className="flip-icon" />
                    <span className="mt-3 text-[10px] font-extrabold tracking-widest uppercase" style={{ color: p.accent }}>Step {step.step}</span>
                    <h3 className="flip-front-title">{step.title}</h3>
                    <p className="flip-front-desc">{step.desc}</p>
                  </div>
                  <div className="flip-content">
                    <span className="flip-tag">Step {step.step}</span>
                    <h3 className="flip-title mt-2">{step.title}</h3>
                    <p className="flip-desc">{step.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      <section className="h-wrap py-20">
        <motion.div
          className="max-w-2xl"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.6 }}
        >
          <div className="h-eyebrow">Why choose Hospitra</div>
          <h2 className="h-title mt-4 text-4xl">Built for trust, speed, and transparency.</h2>
        </motion.div>
        <motion.div
          className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4"
          variants={staggerUp(0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          {whyChoose.map((item, i) => {
            const p = WHY_PALETTE[i];
            return (
              <motion.div variants={fadeUp} key={item.title} className="flip-card lift" style={{ '--fc-accent': p.accent, '--fc-bg': p.bg }}>
                <div className="flip-front">
                  <FilledIcon name={p.ico} className="flip-icon" />
                  <h3 className="flip-front-title">{item.title}</h3>
                  <p className="flip-front-desc">{item.desc}</p>
                </div>
                <div className="flip-content">
                  <h3 className="flip-title">{item.title}</h3>
                  <p className="flip-desc">{item.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      <section className="h-wrap pb-20">
        <motion.div
          className="rounded-[28px] bg-gradient-to-br from-primary-800 via-primary-700 to-primary-500 p-12 text-center text-white shadow-glass-lg"
          variants={scaleIn}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
        >
          <h2 className="font-serif text-3xl md:text-4xl font-bold">Start Your Healthcare Journey Today</h2>
          <p className="mt-3 text-primary-50/90">Hospitra – Find The Right Care</p>
          <Link to="/services" className="press mt-6 inline-flex rounded-full bg-white px-8 py-3 text-sm font-bold text-primary-800 hover:bg-primary-50">
            Book Appointment
          </Link>
        </motion.div>
      </section>
    </main>
  );
}

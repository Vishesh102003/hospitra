import { Link } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import { PageHero } from '../components/ui/PageHero';
import { aboutContent, howItWorks, whyChoose, brand } from '../data/content';

const VM = [
  { title: 'Vision',  desc: aboutContent.vision,  icon: 'star',  accent: '#ec4899', bg: '#fdf2f8' },  // pink
  { title: 'Mission', desc: aboutContent.mission, icon: 'heart', accent: '#06b6d4', bg: '#ecfeff' },  // cyan
];

const STEP_PALETTE = [
  { accent: '#f43f5e', bg: '#fff1f2' },  // rose
  { accent: '#8b5cf6', bg: '#f5f3ff' },  // violet
  { accent: '#eab308', bg: '#fefce8' },  // yellow
  { accent: '#22c55e', bg: '#f0fdf4' },  // green
];

const WHY_PALETTE = [
  { ico: 'shield-check', accent: '#0ea5e9', bg: '#f0f9ff' },  // sky
  { ico: 'document',     accent: '#f97316', bg: '#fff7ed' },  // orange
  { ico: 'clock',        accent: '#84cc16', bg: '#f7fee7' },  // lime
  { ico: 'secure',       accent: '#d946ef', bg: '#fdf4ff' },  // fuchsia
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
        <div className="grid gap-6 md:grid-cols-2">
          {VM.map(item => (
            <div key={item.title} className="flip-card" style={{ '--fc-accent': item.accent, '--fc-bg': item.bg }}>
              <div className="flip-front">
                <FilledIcon name={item.icon} className="flip-icon" />
                <h2 className="flip-front-title">{item.title}</h2>
                <p className="flip-front-desc">{item.desc}</p>
              </div>
              <div className="flip-content">
                <h2 className="flip-title">{item.title}</h2>
                <p className="flip-desc">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 border-y border-slate-100 py-20">
        <div className="h-wrap">
          <div className="max-w-2xl">
            <div className="h-eyebrow">How it works</div>
            <h2 className="h-title mt-4 text-4xl">From search to care in four steps.</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {howItWorks.map((step, i) => {
              const p = STEP_PALETTE[i];
              return (
                <div key={step.step} className="flip-card" style={{ '--fc-accent': p.accent, '--fc-bg': p.bg }}>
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
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="h-wrap py-20">
        <div className="max-w-2xl">
          <div className="h-eyebrow">Why choose Hospitra</div>
          <h2 className="h-title mt-4 text-4xl">Built for trust, speed, and transparency.</h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {whyChoose.map((item, i) => {
            const p = WHY_PALETTE[i];
            return (
              <div key={item.title} className="flip-card" style={{ '--fc-accent': p.accent, '--fc-bg': p.bg }}>
                <div className="flip-front">
                  <FilledIcon name={p.ico} className="flip-icon" />
                  <h3 className="flip-front-title">{item.title}</h3>
                  <p className="flip-front-desc">{item.desc}</p>
                </div>
                <div className="flip-content">
                  <h3 className="flip-title">{item.title}</h3>
                  <p className="flip-desc">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="h-wrap pb-20">
        <div className="rounded-[28px] bg-gradient-to-br from-primary-700 to-primary-900 p-12 text-center text-white shadow-xl shadow-primary-200/40">
          <h2 className="font-serif text-3xl md:text-4xl font-bold">Start Your Healthcare Journey Today</h2>
          <p className="mt-3 text-primary-50/90">Hospitra – Find The Right Care</p>
          <Link to="/services" className="mt-6 inline-flex rounded-full bg-white px-8 py-3 text-sm font-bold text-primary-800 hover:bg-primary-50">
            Book Appointment
          </Link>
        </div>
      </section>
    </main>
  );
}

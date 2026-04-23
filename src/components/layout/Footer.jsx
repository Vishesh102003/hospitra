import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EnvelopeIcon, PhoneIcon, MapPinIcon } from '@heroicons/react/24/solid';
import { contact, legal } from '../../data/content';

const footerLinks = {
  Company: [
    { label: 'About Us', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'Login / Signup', href: '/login' },
  ],
  Services: [
    { label: 'Doctor Appointments', href: '/services#doctors' },
    { label: 'Diagnostics', href: '/services#diagnostics' },
    { label: 'Hospital Services', href: '/services#hospital' },
    { label: 'Ambulance', href: '/services#ambulance' },
    { label: 'Corporate Health', href: '/services#corporate' },
  ],
  Partners: [
    { label: 'For Hospitals', href: '/hospitals' },
    { label: 'For Diagnostics', href: '/hospitals' },
    { label: 'Corporate Plans', href: '/corporate' },
  ],
};

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-white relative overflow-hidden">
      <div className="absolute inset-0 opacity-70 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(45,212,191,0.18),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(96,165,250,0.16),transparent_24%),linear-gradient(180deg,rgba(15,23,42,0.12),transparent)]" />
        <div className="mesh-overlay absolute inset-0 opacity-20" />
        <motion.div
          animate={{ x: ['0%', '12%', '0%'], y: ['0%', '-8%', '0%'] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -right-24 top-12 h-72 w-72 rounded-full bg-primary-400/10 blur-3xl"
        />
      </div>

      <div className="relative z-10 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs uppercase tracking-[0.18em] text-slate-300">
          <span className="inline-flex items-center gap-2">
            <span className="signal-dot" />
            24/7 healthcare booking
          </span>
          <span>Doctors</span>
          <span>Diagnostics</span>
          <span>Hospitals</span>
          <span>Ambulance</span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 lg:px-8 pt-16 pb-8 relative z-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2 space-y-6">
            <Link to="/" className="inline-flex items-center gap-3 group/logo">
              <div className="rounded-full border border-primary-400/20 bg-gradient-to-br from-white/10 to-primary-500/10 p-2.5 backdrop-blur-sm">
                <img src="/logo.svg" alt="Hospitra" className="h-9 w-auto" />
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary-200">Hospitra</p>
                <p className="text-xs text-slate-400">Find The Right Care</p>
              </div>
            </Link>

            <p className="text-slate-400 text-sm leading-relaxed max-w-xs">
              A healthcare marketplace connecting patients with hospitals, diagnostic centers, ambulance services, and corporate health programs.
            </p>

            <div className="space-y-3 text-sm text-slate-400">
              <a href={`tel:${contact.phoneHref}`} className="flex items-center gap-2.5 hover:text-white transition-colors">
                <span className="icon-shell icon-shell-teal inline-flex h-8 w-8 items-center justify-center rounded-xl">
                  <PhoneIcon className="h-4 w-4 text-primary-700" />
                </span>
                <span className="font-semibold text-white">{contact.phone}</span>
              </a>
              <a href={`mailto:${contact.email}`} className="flex items-center gap-2.5 hover:text-white transition-colors">
                <span className="icon-shell icon-shell-blue inline-flex h-8 w-8 items-center justify-center rounded-xl">
                  <EnvelopeIcon className="h-4 w-4 text-sky-700" />
                </span>
                {contact.email}
              </a>
              <div className="flex items-center gap-2.5">
                <span className="icon-shell icon-shell-rose inline-flex h-8 w-8 items-center justify-center rounded-xl">
                  <MapPinIcon className="h-4 w-4 text-rose-700" />
                </span>
                {contact.location}
              </div>
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">{category}</h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.href} className="text-sm text-slate-400 hover:text-primary-300 transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">Mobile App</h3>
            <p className="text-sm text-slate-400 mb-3">Download Hospitra App</p>
            <p className="text-xs text-slate-500">Available on Android &amp; iOS</p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800 space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
            <span className="font-semibold text-slate-300">Privacy:</span> {legal.privacy}
          </p>
          <p className="text-xs text-slate-500 leading-relaxed max-w-4xl">
            <span className="font-semibold text-slate-400">Disclaimer:</span> {legal.disclaimer}
          </p>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">&copy; {year} Hospitra. All rights reserved.</p>
          <p className="text-xs text-slate-500 italic">Hospitra — Find The Right Care</p>
        </div>
      </div>
    </footer>
  );
}

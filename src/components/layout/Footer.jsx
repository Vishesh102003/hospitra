import React from 'react';
import { Link } from 'react-router-dom';
import { brand, contact, legal } from '../../data/content';
import LanguageSwitcher from '../ui/LanguageSwitcher';
import { FilledIcon } from '../ui/FilledIcon';
import { useTranslation } from '../../context/LocaleContext';

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#2d3876] via-[#232c63] to-[#131945] text-white py-16 px-6 border-t border-white/10">
      {/* Aurora glow layer — decorative only */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-primary-400/10 blur-3xl" />
        <div className="absolute top-1/3 right-[-8rem] h-[28rem] w-[28rem] rounded-full bg-primary-400/10 blur-3xl" />
        <div className="absolute bottom-[-6rem] left-1/3 h-80 w-80 rounded-full bg-mint-500/[0.07] blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-400/40 to-transparent" />
      </div>
      <div className="relative max-w-[1600px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-1">
          <Link to="/" className="flex items-center gap-2 mb-6">
            <img src="/logo.jpeg" alt="Hospitra" className="w-8 h-8 rounded-lg object-cover" />
            <span className="font-bold text-xl tracking-tight text-white">
              {brand.name}
            </span>
          </Link>
          <p className="text-sm text-primary-100 mb-6 leading-relaxed">Hospitra – Find The Right Care</p>
          <div className="text-sm text-primary-100">
            <p className="mb-2"><strong>Email:</strong> {contact.email}</p>
            <p className="mb-2"><strong>Phone:</strong> {contact.phone}</p>
            <p><strong>Location:</strong> {contact.location}</p>
          </div>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">Services</h4>
          <ul className="space-y-4 text-sm text-primary-100">
            <li><Link to="/book" className="text-primary-100 hover:text-white transition-colors">Doctor Appointments</Link></li>
            <li><Link to="/book" className="text-primary-100 hover:text-white transition-colors">Diagnostics</Link></li>
            <li><Link to="/hospitals" className="text-primary-100 hover:text-white transition-colors">Hospital Services</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">{t('footer.company', 'Company')}</h4>
          <ul className="space-y-4 text-sm text-primary-100">
            <li><Link to="/about" className="text-primary-100 hover:text-white transition-colors">About Us</Link></li>
            <li><Link to="/hospitals" className="text-primary-100 hover:text-white transition-colors">For Providers</Link></li>
            <li><Link to="/corporate" className="text-primary-100 hover:text-white transition-colors">Corporate Health</Link></li>
            <li><Link to="/telemedicine" className="text-primary-100 hover:text-white transition-colors">Teleconsult</Link></li>
            <li><Link to="/login" className="text-primary-100 hover:text-white transition-colors">Login / Signup</Link></li>
            <li><Link to="/contact" className="text-primary-100 hover:text-white transition-colors">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">{t('footer.legal', 'Legal')}</h4>
          <p className="text-xs text-primary-200/90 mb-4">
            {legal.privacy}
          </p>
          <p className="text-xs text-primary-200/90 mb-4">
            {legal.disclaimer}
          </p>
          <ul className="space-y-2 text-xs mb-4">
            <li><Link to="/privacy" className="text-primary-100 hover:text-white transition-colors">Privacy Policy</Link></li>
            <li><Link to="/terms" className="text-primary-100 hover:text-white transition-colors">Terms of Service</Link></li>
          </ul>
          {/* Language switcher — appears only when a LOCALE_*_BETA flag is on */}
          <LanguageSwitcher className="mb-6" />

          <h4 className="text-white font-semibold mb-4 uppercase text-sm tracking-wider mt-8 border-t border-white/20 pt-8">Get the App</h4>
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] flex items-center gap-3 hover:bg-white/15 transition-colors cursor-pointer group">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-600 to-primary-500 rounded-lg flex items-center justify-center text-white">
              <FilledIcon name="phone" className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white group-hover:text-primary-100 transition-colors">Download Hospitra</div>
              <div className="text-xs text-white">Available on Android & iOS</div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative max-w-[1600px] mx-auto mt-16 pt-8 border-t border-white/20 text-center text-sm text-primary-100 flex flex-col md:flex-row justify-between items-center gap-4">
        <p>&copy; {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
        <p className="text-xs text-primary-200/90">Hospitra is a technology platform for healthcare discovery and booking.</p>
      </div>
    </footer>
  );
}

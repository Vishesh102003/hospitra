import React from 'react';
import { Link } from 'react-router-dom';
import { brand, contact, legal } from '../../data/content';
import LanguageSwitcher from '../ui/LanguageSwitcher';
import { FilledIcon } from '../ui/FilledIcon';
import { useTranslation } from '../../context/LocaleContext';

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="bg-primary-900 text-white py-16 px-6 border-t border-primary-800">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-1">
          <Link to="/" className="flex items-center gap-2 mb-6">
            <img src="/logo.jpeg" alt="Hospitra" className="w-8 h-8 rounded-lg object-cover" />
            <span className="font-bold text-xl tracking-tight text-white">
              {brand.name}
            </span>
          </Link>
          <p className="text-sm text-white mb-6 leading-relaxed">Hospitra – Find The Right Care</p>
          <div className="text-sm text-white">
            <p className="mb-2"><strong>Email:</strong> {contact.email}</p>
            <p className="mb-2"><strong>Phone:</strong> {contact.phone}</p>
            <p><strong>Location:</strong> {contact.location}</p>
          </div>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">Services</h4>
          <ul className="space-y-4 text-sm text-white">
            <li><Link to="/services" className="text-white hover:text-amber-300 transition-colors">Doctor Appointments</Link></li>
            <li><Link to="/services" className="text-white hover:text-amber-300 transition-colors">Diagnostics</Link></li>
            <li><Link to="/services" className="text-white hover:text-amber-300 transition-colors">Hospital Services</Link></li>
            <li><Link to="/services" className="text-white hover:text-amber-300 transition-colors">Ambulance</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">{t('footer.company', 'Company')}</h4>
          <ul className="space-y-4 text-sm text-white">
            <li><Link to="/about" className="text-white hover:text-amber-300 transition-colors">About Us</Link></li>
            <li><Link to="/hospitals" className="text-white hover:text-amber-300 transition-colors">For Providers</Link></li>
            <li><Link to="/corporate" className="text-white hover:text-amber-300 transition-colors">Corporate Health</Link></li>
            <li><Link to="/telemedicine" className="text-white hover:text-amber-300 transition-colors">Teleconsult</Link></li>
            <li><Link to="/ambulance" className="text-white hover:text-amber-300 transition-colors">Book an Ambulance</Link></li>
            <li><Link to="/login" className="text-white hover:text-amber-300 transition-colors">Login / Signup</Link></li>
            <li><Link to="/contact" className="text-white hover:text-amber-300 transition-colors">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">{t('footer.legal', 'Legal')}</h4>
          <p className="text-xs text-white mb-4">
            {legal.privacy}
          </p>
          <p className="text-xs text-white mb-4">
            {legal.disclaimer}
          </p>
          <ul className="space-y-2 text-xs mb-4">
            <li><Link to="/privacy" className="text-white hover:text-amber-300 transition-colors">Privacy Policy</Link></li>
            <li><Link to="/terms" className="text-white hover:text-amber-300 transition-colors">Terms of Service</Link></li>
          </ul>
          {/* Language switcher — appears only when a LOCALE_*_BETA flag is on */}
          <LanguageSwitcher className="mb-6" />

          <h4 className="text-white font-semibold mb-4 uppercase text-sm tracking-wider mt-8 border-t border-white/20 pt-8">Get the App</h4>
          <div className="bg-white/10 p-4 rounded-xl border border-white/20 flex items-center gap-3 hover:bg-white/15 transition-colors cursor-pointer group">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center text-white">
              <FilledIcon name="phone" className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors">Download Hospitra</div>
              <div className="text-xs text-white">Available on Android & iOS</div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-16 pt-8 border-t border-white/20 text-center text-sm text-white flex flex-col md:flex-row justify-between items-center gap-4">
        <p>&copy; {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
        <p className="text-xs text-white">Hospitra is a technology platform for healthcare discovery and booking.</p>
      </div>
    </footer>
  );
}

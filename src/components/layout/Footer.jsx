import React from 'react';
import { Link } from 'react-router-dom';
import { brand, contact, legal } from '../../data/content';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 py-16 px-6 border-t border-slate-800">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-1">
          <Link to="/" className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-lg bg-primary-500 text-white flex items-center justify-center font-bold text-lg">
              H
            </div>
            <span className="font-bold text-xl tracking-tight text-white">
              {brand.name}
            </span>
          </Link>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            {brand.tagline}
          </p>
          <div className="text-sm text-slate-400">
            <p className="mb-2"><strong>Email:</strong> {contact.email}</p>
            <p className="mb-2"><strong>Phone:</strong> {contact.phone}</p>
            <p><strong>Location:</strong> {contact.location}</p>
          </div>
        </div>
        
        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">Services</h4>
          <ul className="space-y-4 text-sm">
            <li><Link to="/services" className="hover:text-primary-400 transition-colors">Doctor Appointments</Link></li>
            <li><Link to="/services" className="hover:text-primary-400 transition-colors">Diagnostics</Link></li>
            <li><Link to="/services" className="hover:text-primary-400 transition-colors">Hospital Services</Link></li>
            <li><Link to="/services" className="hover:text-primary-400 transition-colors">Ambulance</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">Company</h4>
          <ul className="space-y-4 text-sm">
            <li><Link to="/about" className="hover:text-primary-400 transition-colors">About Us</Link></li>
            <li><Link to="/hospitals" className="hover:text-primary-400 transition-colors">For Providers</Link></li>
            <li><Link to="/corporate" className="hover:text-primary-400 transition-colors">Corporate Health</Link></li>
            <li><Link to="/contact" className="hover:text-primary-400 transition-colors">Contact</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="text-white font-semibold mb-6 uppercase text-sm tracking-wider">Legal</h4>
          <p className="text-xs text-slate-500 mb-4">
            {legal.privacy}
          </p>
          <p className="text-xs text-slate-500 mb-6">
            {legal.disclaimer}
          </p>
          
          <h4 className="text-white font-semibold mb-4 uppercase text-sm tracking-wider mt-8 border-t border-slate-800 pt-8">Get the App</h4>
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-800 flex items-center gap-3 hover:bg-slate-800 transition-colors cursor-pointer group">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center text-white">📱</div>
            <div>
              <div className="text-sm font-bold text-white group-hover:text-primary-400 transition-colors">Download Hospitra</div>
              <div className="text-xs text-slate-400">Available on Android & iOS</div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto mt-16 pt-8 border-t border-slate-800 text-center text-sm text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4">
        <p>&copy; {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
        <p className="text-xs">Based on M16LABSWEB design principles.</p>
      </div>
    </footer>
  );
}

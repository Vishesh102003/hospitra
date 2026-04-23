import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { hero, services, howItWorks, whyChoose } from '../data/content';
import { BlobTeal, BlobBlue } from '../components/ui/DecorativeBlobs';

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState(hero.filters[0]);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.append('q', searchQuery);
    if (searchFilter) params.append('filter', searchFilter);
    navigate(`/services?${params.toString()}`);
  };
  return (
    <div className="flex flex-col w-full overflow-x-hidden">
      {/* HERO SECTION */}
      <section className="relative flex flex-col items-center justify-center text-center py-24 px-6 min-h-[90vh] overflow-hidden">
        {/* Background Video */}
        <div className="absolute inset-0 z-0">
          <video 
            src="/metahos.mp4" 
            autoPlay 
            loop 
            muted 
            playsInline
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]"></div>
        </div>

        {/* <BlobTeal className="top-10 left-10 opacity-30 z-0" size={300} /> */}
        {/* <BlobBlue className="bottom-10 right-10 opacity-30 z-0" size={250} /> */}

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-full px-5 py-2 text-sm font-semibold text-primary-600 uppercase tracking-widest mb-10 mt-12 shadow-sm z-10"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-primary-500 animate-pulse"></span> Your Health, One Platform
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl sm:text-5xl md:text-6xl font-black leading-tight tracking-tight mb-8 max-w-4xl z-10 text-gray-900"
        >
          One Platform for All Your <span className="text-primary-600">Healthcare Needs</span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-lg md:text-xl text-gray-600 max-w-2xl mb-12 z-10 leading-relaxed"
        >
          {hero.subheading}
        </motion.p>

        {/* Search UI Component */}
        <motion.form 
          onSubmit={handleSearch}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="w-full max-w-3xl bg-white p-3 rounded-2xl md:rounded-full shadow-lg border border-gray-100 flex flex-col md:flex-row gap-3 z-10"
        >
          <div className="flex-1 flex items-center px-4 bg-gray-50 rounded-full">
            <svg className="w-5 h-5 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={hero.searchPlaceholder} 
              className="w-full bg-transparent border-none focus:outline-none py-3 text-gray-700" 
            />
          </div>
          <select 
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="px-4 py-3 bg-gray-50 rounded-full border-none focus:outline-none text-gray-600"
          >
            {hero.filters.map(filter => (
              <option key={filter} value={filter}>{filter}</option>
            ))}
          </select>
          <button type="submit" className="bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 px-8 rounded-full transition-all">
            Search
          </button>
        </motion.form>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-4 justify-center z-10 w-full sm:w-auto mt-12"
        >
          <Link to={hero.primaryCta.href} className="btn-primary py-4 px-10 text-lg shadow-lg hover:shadow-primary-500/30 group flex items-center justify-center gap-2">
            {hero.primaryCta.label}
            <svg className="w-5 h-5 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
          </Link>
          <Link to={hero.secondaryCta.href} className="btn-outline py-4 px-10 text-lg">
            {hero.secondaryCta.label}
          </Link>
        </motion.div>

      </section>

      {/* SERVICES */}
      <section className="py-24 px-6 bg-white text-center border-t border-gray-100">
        <div className="text-sm font-bold tracking-widest text-primary-600 uppercase mb-4">Our Services</div>
        <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight mb-6 max-w-3xl mx-auto text-gray-900">
          Everything You Need, In One Place
        </h2>
        
        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.1 } }
          }}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-50px" }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-16 max-w-7xl mx-auto text-left"
        >
          {services.map((service, idx) => (
            <motion.div 
              key={service.id}
              variants={{
                hidden: { opacity: 0, y: 40 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 20 } }
              }}
              className="bg-white border border-gray-100 rounded-[2rem] p-8 hover:-translate-y-2 hover:shadow-[0_20px_60px_rgba(13,148,136,0.12)] hover:border-primary-200 transition-all duration-500 group flex flex-col h-full relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>

              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-50 to-primary-100 flex items-center justify-center text-3xl mb-8 shadow-sm group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 relative z-10">
                {service.icon === 'stethoscope' && '🩺'}
                {service.icon === 'beaker' && '🧪'}
                {service.icon === 'building' && '🏥'}
                {service.icon === 'ambulance' && '🚑'}
                {service.icon === 'briefcase' && '💼'}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4 relative z-10">{service.name}</h3>
              <p className="text-gray-600 mb-8 leading-relaxed relative z-10">{service.short}</p>
              <div className="flex flex-wrap gap-2 relative z-10">
                {service.features.map(feature => (
                  <span key={feature} className="bg-primary-50 border border-primary-100 text-primary-700 text-xs font-bold px-3 py-1.5 rounded-full">
                    {feature}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-24 px-6 bg-gray-50 border-t border-gray-100">
        <div className="text-center mb-16">
          <div className="text-sm font-bold tracking-widest text-primary-600 uppercase mb-4">How It Works</div>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight mb-6 max-w-3xl mx-auto text-gray-900">
            Your Care Journey in 4 Steps
          </h2>
        </div>

        <div className="flex flex-col max-w-4xl mx-auto">
          {howItWorks.map((item, idx) => (
            <motion.div 
              key={item.step}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className={`flex gap-8 py-10 relative items-start ${idx !== howItWorks.length - 1 ? 'border-b border-gray-100' : ''}`}
            >
              <div className="shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-primary-50 to-primary-100 border border-primary-200 flex items-center justify-center text-xl font-bold text-primary-700 shadow-sm">
                {item.step}
              </div>
              <div>
                <h4 className="text-xl md:text-2xl font-bold text-gray-900 mb-3">{item.title}</h4>
                <p className="text-gray-600 text-lg leading-relaxed">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section className="py-24 px-6 bg-white border-t border-gray-100 text-center">
        <div className="text-sm font-bold tracking-widest text-primary-600 uppercase mb-4">Why Hospitra</div>
        <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight mb-16 max-w-3xl mx-auto text-gray-900">
          Built for Trust & Efficiency
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left max-w-7xl mx-auto">
          {whyChoose.map((item, idx) => (
            <motion.div 
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="bg-white border border-gray-200 rounded-2xl p-8 hover:shadow-lg hover:border-primary-300 transition-all"
            >
              <div className="w-12 h-12 bg-primary-50 text-primary-600 rounded-xl flex items-center justify-center mb-6">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h4 className="text-lg font-bold text-gray-900 mb-3">{item.title}</h4>
              <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="py-24 px-6 bg-white border-t border-gray-100">
        <div className="bg-gradient-to-br from-primary-600 to-primary-800 rounded-[2rem] p-12 md:p-20 max-w-5xl mx-auto text-center shadow-xl shadow-primary-900/20 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-20 pointer-events-none">
             <div className="absolute -top-24 -left-24 w-96 h-96 bg-white rounded-full blur-3xl"></div>
             <div className="absolute bottom-0 right-0 w-96 h-96 bg-white rounded-full blur-3xl"></div>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-8 relative z-10">Start Your Healthcare Journey Today</h2>
          <Link to="/services" className="inline-block bg-white text-primary-700 font-bold text-lg py-4 px-10 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all relative z-10">
            Book Appointment
          </Link>
        </div>
      </section>
    </div>
  );
}

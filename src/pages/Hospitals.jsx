import React from 'react';
import { motion } from 'framer-motion';
import { providerContent } from '../data/content';
import { Link } from 'react-router-dom';

export default function Hospitals() {
  return (
    <div className="pt-24 pb-24 min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center gap-12 lg:gap-24 mb-20">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex-1"
          >
            <div className="inline-flex items-center gap-2 bg-primary-100 rounded-full px-5 py-2 text-sm font-bold text-primary-700 uppercase tracking-widest mb-6">
              For Providers
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-gray-900 mb-6 leading-tight">
              {providerContent.heading}
            </h1>
            <p className="text-xl text-gray-600 leading-relaxed mb-10">
              {providerContent.body}
            </p>
            <Link to={providerContent.cta.href} className="btn-primary py-4 px-10 text-lg shadow-xl shadow-primary-600/20">
              {providerContent.cta.label}
            </Link>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 relative"
          >
            <div className="absolute inset-0 bg-primary-200 blur-3xl opacity-30 rounded-full"></div>
            <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-2xl relative z-10">
              <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4">
                <h3 className="font-bold text-lg">Provider Dashboard</h3>
                <span className="bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded">Live</span>
              </div>
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-3 hover:bg-gray-50 rounded-xl transition-colors cursor-pointer">
                    <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600">👤</div>
                    <div>
                      <div className="text-sm font-bold">New Booking Confirmed</div>
                      <div className="text-xs text-gray-500">Today, 10:30 AM</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        <div className="text-center mb-16 mt-32">
          <h2 className="text-3xl font-bold text-gray-900">Platform Features</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {providerContent.features.map((feature, idx) => (
            <motion.div 
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex items-start gap-6"
            >
              <div className="w-12 h-12 shrink-0 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center border border-primary-100">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

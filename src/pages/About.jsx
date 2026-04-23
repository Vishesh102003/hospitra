import React from 'react';
import { motion } from 'framer-motion';
import { aboutContent } from '../data/content';

export default function About() {
  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-full px-5 py-2 text-sm font-semibold text-primary-600 uppercase tracking-widest mb-8 mt-12"
        >
          About Us
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl md:text-6xl font-black text-gray-900 mb-8"
        >
          Simplifying Access to <span className="text-primary-600">Healthcare</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-xl text-gray-600 leading-relaxed mb-16"
        >
          {aboutContent.intro}
        </motion.p>
      </div>

      <div className="max-w-5xl mx-auto px-6 grid md:grid-cols-2 gap-8 mt-8">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="bg-gray-50 border border-gray-100 rounded-3xl p-10 hover:shadow-lg transition-shadow"
        >
          <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-3xl mb-6">👁️</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Our Vision</h2>
          <p className="text-lg text-gray-600 leading-relaxed">{aboutContent.vision}</p>
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="bg-primary-50 border border-primary-100 rounded-3xl p-10 hover:shadow-lg transition-shadow"
        >
          <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-3xl mb-6">🎯</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Our Mission</h2>
          <p className="text-lg text-gray-600 leading-relaxed">{aboutContent.mission}</p>
        </motion.div>
      </div>
    </div>
  );
}

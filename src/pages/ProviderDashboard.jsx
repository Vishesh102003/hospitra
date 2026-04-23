import React from 'react';
import { motion } from 'framer-motion';
import { providerDashboard } from '../data/content';

export default function ProviderDashboard() {
  return (
    <div className="pt-24 pb-24 min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full md:w-64 bg-slate-900 text-white rounded-3xl shadow-lg p-6 h-max"
          >
            <div className="flex items-center gap-4 mb-8 pb-6 border-b border-slate-700">
              <div className="w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center font-bold text-xl">
                H
              </div>
              <div>
                <h3 className="font-bold">City Hospital</h3>
                <p className="text-xs text-slate-400">Provider Account</p>
              </div>
            </div>
            
            <nav className="space-y-2">
              {providerDashboard.map((item, idx) => (
                <button 
                  key={item} 
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${idx === 0 ? 'bg-primary-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                >
                  {item}
                </button>
              ))}
            </nav>
          </motion.div>

          {/* Main Content Area */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex-1 space-y-6"
          >
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Overview Dashboard</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 text-center">
                  <div className="text-3xl font-black text-primary-600 mb-1">142</div>
                  <div className="text-xs font-bold text-gray-500 uppercase">Today's Appointments</div>
                </div>
                <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 text-center">
                  <div className="text-3xl font-black text-secondary-600 mb-1">89%</div>
                  <div className="text-xs font-bold text-gray-500 uppercase">Bed Occupancy</div>
                </div>
                <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 text-center">
                  <div className="text-3xl font-black text-emerald-600 mb-1">₹45k</div>
                  <div className="text-xs font-bold text-gray-500 uppercase">Today's Earnings</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Upcoming Appointments</h3>
              <div className="space-y-4">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="flex items-center justify-between p-4 hover:bg-gray-50 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-gray-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-primary-50 rounded-full flex items-center justify-center text-primary-600 font-bold text-sm">
                        JD
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm">Jane Doe</h4>
                        <p className="text-xs text-gray-500">Cardiology • Dr. Smith</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-gray-900">10:{item}0 AM</div>
                      <span className="text-[10px] font-bold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full uppercase">Confirmed</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}

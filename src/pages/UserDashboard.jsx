import React from 'react';
import { motion } from 'framer-motion';
import { userDashboard } from '../data/content';

export default function UserDashboard() {
  return (
    <div className="pt-24 pb-24 min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full md:w-64 bg-white rounded-3xl border border-gray-100 shadow-sm p-6 h-max"
          >
            <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-100">
              <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-bold text-xl">
                U
              </div>
              <div>
                <h3 className="font-bold text-gray-900">John Doe</h3>
                <p className="text-xs text-gray-500">Patient</p>
              </div>
            </div>
            
            <nav className="space-y-2">
              {userDashboard.map((item, idx) => (
                <button 
                  key={item} 
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${idx === 0 ? 'bg-primary-50 text-primary-700' : 'text-gray-600 hover:bg-gray-50'}`}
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
            className="flex-1 bg-white rounded-3xl border border-gray-100 shadow-sm p-8"
          >
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Welcome back, John!</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-primary-50 rounded-2xl p-6 border border-primary-100">
                <div className="text-primary-600 text-sm font-bold uppercase tracking-wider mb-2">Upcoming Appointment</div>
                <h3 className="text-lg font-bold text-gray-900">Dr. Sarah Jenkins</h3>
                <p className="text-gray-600 text-sm mt-1">Cardiology • Tomorrow, 10:00 AM</p>
              </div>
              <div className="bg-secondary-50 rounded-2xl p-6 border border-secondary-100">
                <div className="text-secondary-600 text-sm font-bold uppercase tracking-wider mb-2">Recent Report</div>
                <h3 className="text-lg font-bold text-gray-900">Complete Blood Count</h3>
                <p className="text-gray-600 text-sm mt-1">Available to view & download</p>
              </div>
            </div>

            <h3 className="text-xl font-bold text-gray-900 mb-4">My Bookings Overview</h3>
            <div className="space-y-4">
              {[1, 2, 3].map((item) => (
                <div key={item} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-primary-500 shadow-sm">📅</div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-sm">General Consultation</h4>
                      <p className="text-xs text-gray-500">Oct 12, 2023</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full">Completed</span>
                </div>
              ))}
            </div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}

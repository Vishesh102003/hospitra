import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { services } from '../data/content';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Services() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q')?.toLowerCase() || '';
  const filter = searchParams.get('filter') || '';
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleBook = (e) => {
    e.preventDefault();
    if (user) {
      // Simulate booking success
      alert('Booking successful! Redirecting to Dashboard...');
      navigate('/user-dashboard');
    } else {
      navigate('/login');
    }
  };

  const filteredServices = useMemo(() => {
    return services.filter(service => {
      const matchesQuery = query === '' || 
        service.name.toLowerCase().includes(query) || 
        service.short.toLowerCase().includes(query) ||
        service.features.some(f => f.toLowerCase().includes(query));
      
      const matchesFilter = filter === '' || filter === 'Location' || filter === 'Specialty' || filter === 'Service Type' || true; 
      // Simplified: Since we don't have distinct tags for filter type, we just rely on query text search.
      
      return matchesQuery && matchesFilter;
    });
  }, [query, filter]);
  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-full px-5 py-2 text-sm font-semibold text-primary-600 uppercase tracking-widest mb-6 mt-12"
          >
            All Services
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-5xl font-extrabold text-gray-900"
          >
            Comprehensive Healthcare Solutions
          </motion.h1>
        </div>

        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: { staggerChildren: 0.1 }
            }
          }}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-50px" }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {filteredServices.length === 0 && (
            <div className="col-span-full text-center py-12">
              <h3 className="text-xl text-gray-500 font-medium">No services found matching your search.</h3>
              <Link to="/services" className="text-primary-600 font-bold hover:underline mt-4 inline-block">Clear Search</Link>
            </div>
          )}
          {filteredServices.map((service, idx) => (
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
              <h2 className="text-2xl font-bold text-gray-900 mb-4 relative z-10">{service.name}</h2>
              <p className="text-gray-600 mb-6 flex-1 relative z-10">{service.short}</p>
              
              <div className="mb-8 relative z-10">
                <h4 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wider">Includes:</h4>
                <ul className="space-y-2">
                  {service.features.map(feature => (
                    <li key={feature} className="flex items-center text-sm text-gray-600">
                      <svg className="w-4 h-4 text-primary-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              
              <button onClick={handleBook} className="mt-auto bg-gray-50 text-primary-700 font-semibold py-3 px-6 rounded-xl text-center group-hover:bg-primary-600 group-hover:text-white transition-colors relative z-10 flex items-center justify-center gap-2 w-full">
                Book Service
                <svg className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
              </button>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

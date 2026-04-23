import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  LockClosedIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';
import { fadeUp, stagger } from '../utils/motionTokens';

export default function Login() {
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });

  const handleChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    alert('Authentication backend not yet connected. Form captured: ' + JSON.stringify(form, null, 2));
  };

  return (
    <>
      <Seo title={mode === 'signup' ? 'Sign Up' : 'Login'} description="Login or create your Hospitra account to book healthcare services." path="/login" />

      <section className="page-hero pt-32 pb-20 sm:pt-40 sm:pb-24 min-h-[85vh] flex items-center">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 w-full grid lg:grid-cols-2 gap-10 items-center">
          <motion.div variants={stagger(0.1)} initial="hidden" animate="visible" className="space-y-5">
            <motion.p variants={fadeUp} className="section-eyebrow">
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </motion.p>
            <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl font-display font-bold text-slate-900 leading-tight text-balance">
              {mode === 'signup' ? 'Start your healthcare journey today.' : 'Sign in to continue.'}
            </motion.h1>
            <motion.p variants={fadeUp} className="text-slate-600 leading-relaxed max-w-md">
              Join thousands of patients and providers already using Hospitra to book, manage, and track care — all in one place.
            </motion.p>
            <motion.ul variants={fadeUp} className="space-y-2 text-sm text-slate-600 pt-4">
              <li>• My Bookings, Reports, and Payment History in one dashboard</li>
              <li>• Digital lab reports delivered instantly</li>
              <li>• Secure, DPDP Act 2023 compliant</li>
            </motion.ul>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className="premium-panel rounded-[1.75rem] p-8 lg:p-10 max-w-md w-full lg:ml-auto"
          >
            <div className="flex bg-slate-100 rounded-full p-1 mb-6">
              <button
                onClick={() => setMode('signup')}
                className={`flex-1 py-2 text-sm font-semibold rounded-full transition-all ${mode === 'signup' ? 'bg-white text-primary-700 shadow-soft' : 'text-slate-500'}`}
              >
                Sign Up
              </button>
              <button
                onClick={() => setMode('login')}
                className={`flex-1 py-2 text-sm font-semibold rounded-full transition-all ${mode === 'login' ? 'bg-white text-primary-700 shadow-soft' : 'text-slate-500'}`}
              >
                Login
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <Field icon={UserIcon} name="name" type="text" placeholder="Full Name" value={form.name} onChange={handleChange} />
              )}
              {mode === 'signup' && (
                <Field icon={PhoneIcon} name="phone" type="tel" placeholder="Phone Number" value={form.phone} onChange={handleChange} />
              )}
              <Field icon={EnvelopeIcon} name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} />
              <Field icon={LockClosedIcon} name="password" type="password" placeholder="Password" value={form.password} onChange={handleChange} />

              <button type="submit" className="btn-primary w-full">
                {mode === 'signup' ? 'Create Account' : 'Sign In'}
                <ArrowRightIcon className="w-4 h-4 icon-arrow" />
              </button>

              <p className="text-xs text-slate-500 text-center">
                By continuing, you agree to Hospitra's terms and the Digital Personal Data Protection Act, 2023.
              </p>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100 text-center text-sm text-slate-600">
              Need help?{' '}
              <Link to="/contact" className="font-semibold text-primary-700 hover:underline">
                Contact support
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
}

function Field({ icon: Icon, ...props }) {
  return (
    <div className="flex items-center gap-3 bg-white rounded-xl px-4 py-3 border border-slate-200 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 transition">
      <Icon className="w-5 h-5 text-slate-400 flex-none" />
      <input
        {...props}
        className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
      />
    </div>
  );
}

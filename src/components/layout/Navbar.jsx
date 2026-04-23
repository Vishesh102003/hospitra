import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bars3Icon,
  XMarkIcon,
  ChevronDownIcon,
  ArrowRightIcon,
  UserIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  TruckIcon,
  BriefcaseIcon,
} from '@heroicons/react/24/solid';

const serviceLinks = [
  { label: 'Doctor Appointments', href: '/services#doctors', icon: UserIcon, desc: 'Book by specialty and availability' },
  { label: 'Diagnostics', href: '/services#diagnostics', icon: BeakerIcon, desc: 'Lab tests with digital reports' },
  { label: 'Hospital Services', href: '/services#hospital', icon: BuildingOffice2Icon, desc: 'Bed booking & treatment' },
  { label: 'Ambulance', href: '/services#ambulance', icon: TruckIcon, desc: 'Instant emergency dispatch' },
  { label: 'Corporate Health', href: '/services#corporate', icon: BriefcaseIcon, desc: 'Employee wellness programs' },
];

const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Services', href: '/services', dropdown: serviceLinks },
  { label: 'For Hospitals', href: '/hospitals' },
  { label: 'Corporate', href: '/corporate' },
  { label: 'Contact', href: '/contact' },
];

const megaMenuVariants = {
  hidden: { opacity: 0, y: 8, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: 6, scale: 0.97, transition: { duration: 0.15, ease: [0.4, 0, 0.2, 1] } },
};

const drawerVariants = {
  hidden: { opacity: 0, height: 0 },
  visible: { opacity: 1, height: 'auto', transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, height: 0, transition: { duration: 0.20, ease: [0.4, 0, 0.2, 1] } },
};

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(null);
  const { pathname } = useLocation();
  const closeTimer = useRef(null);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setDropOpen(null);
  }, [pathname]);

  const openDrop = (label) => { clearTimeout(closeTimer.current); setDropOpen(label); };
  const closeDrop = () => { closeTimer.current = setTimeout(() => setDropOpen(null), 80); };

  return (
    <>
      <header
        className={`fixed z-50 inset-x-0 flex justify-center transition-all duration-500 ${scrolled ? 'top-3' : 'top-4'}`}
      >
        <nav
          className={`w-full max-w-6xl mx-4 lg:mx-8 flex items-center justify-between px-5 lg:px-7 h-16 transition-all duration-500 nav-pill ${scrolled ? 'shadow-soft-xl' : ''}`}
        >
          <Link to="/" className="flex items-center gap-2.5 flex-shrink-0 group/logo">
            <div className="relative flex items-center">
              <span className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-primary-400/25 to-accent-400/15 blur-lg opacity-60 group-hover/logo:opacity-100 transition-opacity duration-500" />
              <img
                src="/logo.svg"
                alt="Hospitra"
                className="relative h-9 lg:h-10 w-auto drop-shadow-sm transition-transform duration-300 group-hover/logo:scale-[1.04]"
              />
            </div>
          </Link>

          <ul className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <li
                key={link.href + link.label}
                className="relative"
                onMouseEnter={() => link.dropdown && openDrop(link.label)}
                onMouseLeave={() => link.dropdown && closeDrop()}
              >
                {link.dropdown ? (
                  <>
                    <button
                      className={`flex items-center gap-1 px-4 py-2 text-sm font-medium rounded-full transition-colors duration-200 ${
                        pathname.startsWith('/services')
                          ? 'text-primary-700 bg-white shadow-soft'
                          : 'text-slate-600 hover:text-primary-700 hover:bg-white/80'
                      }`}
                    >
                      {link.label}
                      <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform duration-200 ${dropOpen === link.label ? 'rotate-180' : ''}`} />
                    </button>
                    <AnimatePresence>
                      {dropOpen === link.label && (
                        <div
                          className="absolute top-full left-0 pt-4 cursor-default"
                          onMouseEnter={() => openDrop(link.label)}
                          onMouseLeave={closeDrop}
                        >
                          <motion.div
                            variants={megaMenuVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            className="w-80 rounded-[1.6rem] overflow-hidden p-2 premium-panel"
                          >
                            {link.dropdown.map((item) => (
                              <NavLink
                                key={item.href + item.label}
                                to={item.href}
                                className="flex items-start gap-3 px-4 py-3 rounded-2xl text-sm text-slate-600 hover:text-primary-700 hover:bg-white/80 transition-colors group"
                              >
                                <div className="icon-shell icon-shell-teal flex w-11 h-11 flex-none items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5">
                                  <item.icon className="h-5 w-5 text-primary-600" aria-hidden="true" />
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-800 group-hover:text-primary-700">{item.label}</p>
                                  <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                                </div>
                              </NavLink>
                            ))}
                            <div className="border-t border-slate-100 mt-1 pt-1">
                              <NavLink
                                to={link.href}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-primary-700 hover:bg-white/80 rounded-xl transition-colors"
                              >
                                View All Services
                                <ArrowRightIcon className="w-3 h-3 icon-arrow" />
                              </NavLink>
                            </div>
                          </motion.div>
                        </div>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <NavLink
                    to={link.href}
                    end={link.href === '/'}
                    className={({ isActive }) =>
                      `relative px-4 py-2 text-sm font-medium rounded-full transition-colors duration-200 ${
                        isActive
                          ? 'text-primary-700 bg-white shadow-soft after:absolute after:left-1/2 after:-bottom-1 after:h-[3px] after:w-6 after:-translate-x-1/2 after:rounded-full after:bg-primary-400'
                          : 'text-slate-600 hover:text-primary-700 hover:bg-white/80'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3">
            <Link to="/login" className="hidden lg:inline-flex text-sm font-medium text-slate-600 hover:text-primary-700 px-3 py-2 rounded-full transition-colors">
              Sign In
            </Link>
            <Link to="/services" className="hidden lg:inline-flex btn-primary text-xs py-2.5 px-5">
              Book Now
              <ArrowRightIcon className="w-3.5 h-3.5 icon-arrow" />
            </Link>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-primary-700 hover:bg-white/80 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            variants={drawerVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed top-[84px] inset-x-4 z-40 premium-panel rounded-[1.75rem] overflow-hidden lg:hidden shadow-soft-xl"
          >
            <div className="px-4 py-5 space-y-1 max-h-[calc(100vh-120px)] overflow-y-auto">
              {navLinks.map((link) => (
                <div key={link.href + link.label}>
                  <NavLink
                    to={link.href}
                    end={link.href === '/'}
                    className={({ isActive }) =>
                      `block px-4 py-3 text-base font-medium rounded-xl transition-colors ${
                        isActive ? 'text-primary-700 bg-white shadow-soft' : 'text-slate-600 hover:text-primary-700 hover:bg-white/80'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                  {link.dropdown && (
                    <div className="ml-4 mt-1 space-y-0.5">
                      {link.dropdown.map((item) => (
                        <NavLink
                          key={item.href + item.label}
                          to={item.href}
                          className="flex items-center gap-3 px-4 py-3 text-sm text-slate-600 hover:text-primary-700 hover:bg-white/80 rounded-xl transition-colors group"
                        >
                          <div className="icon-shell icon-shell-blue w-8 h-8 rounded-lg flex items-center justify-center">
                            <item.icon className="h-4 w-4 text-primary-600" />
                          </div>
                          <span className="font-medium">{item.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <Link to="/login" className="btn-outline block w-full text-center py-3">Sign In</Link>
                <Link to="/services" className="btn-primary block w-full text-center py-3">Book Now</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

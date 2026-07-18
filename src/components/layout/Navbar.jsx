import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { brand } from "../../data/content";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../context/LocaleContext";
import { FilledIcon } from "../ui/FilledIcon";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user, logout, dashboardPath } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // V2-04: top nav simplified per Chandan §4 — exactly 4 primary items.
  // About / Hospitals / Corporate move to the mobile drawer + footer; they
  // remain reachable, just no longer competing for attention in the top bar.
  // WEB-012: "Services" and "Book Appointment" were redundant (both led to the
  // same catalogue). We keep a single "Book Appointment" entry point.
  const links = [
    { name: "Home", path: "/", key: "nav.home" },
    { name: "Appointments", path: "/book", key: "nav.book" },
    { name: "Packages", path: "/services?scope=packages", key: "nav.packages" },
    { name: "Contact", path: "/contact", key: "nav.contact" },
  ];
  const secondaryLinks = [
    { name: "About", path: "/about", key: "nav.about" },
    { name: "Hospitals", path: "/hospitals", key: "nav.hospitals" },
    { name: "Doctors", path: "/doctors", key: "nav.doctors" },
    { name: "Corporate", path: "/corporate", key: "nav.corporate" },
  ];

  const isActive = (path) => {
    if (path.includes('?')) {
      const [p, q] = path.split('?');
      return location.pathname === p && location.search.includes(q);
    }
    if (path === "/" && location.pathname !== "/") return false;
    return location.pathname.startsWith(path);
  };

  return (
    <header
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-40 w-[min(96%,1500px)] transition-all duration-300 rounded-full ring-1 ring-slate-200/50 ${scrolled ? "bg-white/85 shadow-glass-lg" : "bg-white/60 shadow-glass"} backdrop-blur-2xl backdrop-saturate-[1.8] border ${scrolled ? "border-white/80" : "border-white/60"}`}
    >
      <div className="px-5 h-14 flex items-center justify-between gap-3">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <motion.img
            src="/logo.jpeg"
            alt="Hospitra"
            whileHover={{ rotate: -8, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 320, damping: 18 }}
            className="w-9 h-9 rounded-xl object-cover shadow-md shadow-primary-600/40"
          />
          <span className="font-bold text-base tracking-tight text-slate-900 group-hover:text-primary-700 transition-colors">
            {brand.name}
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {links.map((link) => {
            const active = isActive(link.path);
            return (
              <Link
                key={link.name}
                to={link.path}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-semibold transition-all ${
                  active
                    ? "text-primary-800"
                    : "text-slate-600 hover:text-primary-800"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-full bg-primary-50/80 ring-1 ring-primary-200 -z-10"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                {t(link.key, link.name)}
              </Link>
            );
          })}
        </nav>

        {/* CTAs */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-primary-700 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-700 flex items-center justify-center text-white font-bold shadow-md">
                  {user.name.charAt(0)}
                </div>
                <span>{user.role === "admin" ? "Admin" : "Dashboard"}</span>
              </Link>
              <button
                onClick={logout}
                className="text-sm font-medium text-slate-500 hover:text-rose-600 transition-colors"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors"
              >
                Log in
              </Link>
              <motion.div
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
              >
                <Link
                  to="/book"
                  className="group inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-primary-700 via-primary-600 to-primary-500 px-4 py-2 text-[13px] font-bold text-white shadow-glow-aqua hover:from-primary-800 hover:via-primary-700 hover:to-primary-500"
                >
                  <FilledIcon name="calendar" className="h-3.5 w-3.5" />
                  Book Now
                  <FilledIcon
                    name="arrow-right"
                    className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </motion.div>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="md:hidden p-2 text-slate-600 hover:text-slate-900"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          aria-controls="mobile-nav"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            {isOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden absolute top-16 left-0 right-0 bg-white/85 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg p-4 flex flex-col gap-2 rounded-3xl mt-2"
          >
            {links.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={`p-4 rounded-xl text-base font-semibold ${
                  isActive(link.path)
                    ? "bg-primary-50 text-primary-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t(link.key, link.name)}
              </Link>
            ))}
            {/* V2-04: secondary nav items still discoverable on mobile, just visually demoted. */}
            <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-4">
              {t("nav.more", "More")}
            </div>
            {secondaryLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={`p-4 rounded-xl text-base font-medium ${
                  isActive(link.path)
                    ? "bg-primary-50 text-primary-800"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t(link.key, link.name)}
              </Link>
            ))}
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-3">
              {user ? (
                <>
                  <Link
                    to={dashboardPath}
                    onClick={() => setIsOpen(false)}
                    className="btn-outline w-full justify-center"
                  >
                    Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setIsOpen(false);
                    }}
                    className="btn-outline w-full justify-center text-rose-700"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setIsOpen(false)}
                    className="btn-outline w-full justify-center"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/book"
                    onClick={() => setIsOpen(false)}
                    className="btn-primary w-full justify-center"
                  >
                    Book Now
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

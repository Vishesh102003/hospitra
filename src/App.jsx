import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import AmbientBackground from './components/ui/AmbientBackground';
import { ScrollProgress } from './components/ui/ScrollProgress';
import { PageTransition } from './components/ui/PageTransition';
import { AuthProvider } from './context/AuthContext';

import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import Hospitals from './pages/Hospitals';
import Corporate from './pages/Corporate';
import Contact from './pages/Contact';
import Login from './pages/Login';
import UserDashboard from './pages/UserDashboard';
import ProviderDashboard from './pages/ProviderDashboard';
import NotFound from './pages/NotFound';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/"            element={<PageTransition><Home /></PageTransition>} />
        <Route path="/about"       element={<PageTransition><About /></PageTransition>} />
        <Route path="/services"    element={<PageTransition><Services /></PageTransition>} />
        <Route path="/hospitals"   element={<PageTransition><Hospitals /></PageTransition>} />
        <Route path="/corporate"   element={<PageTransition><Corporate /></PageTransition>} />
        <Route path="/contact"     element={<PageTransition><Contact /></PageTransition>} />
        <Route path="/login"       element={<PageTransition><Login /></PageTransition>} />
        <Route path="/user-dashboard" element={<PageTransition><UserDashboard /></PageTransition>} />
        <Route path="/provider-dashboard" element={<PageTransition><ProviderDashboard /></PageTransition>} />
        <Route path="*"            element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 relative isolate">
      {/* Noise Overlay */}
      <div className="fixed inset-0 z-[9999] pointer-events-none opacity-[0.025] mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.85%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}></div>
      <AmbientBackground />
      <Navbar />
      <main className="flex-1 relative z-10">
        <AnimatedRoutes />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollProgress />
        <ScrollToTop />
        <Layout />
      </BrowserRouter>
    </AuthProvider>
  );
}

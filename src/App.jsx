import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import AmbientBackground from './components/ui/AmbientBackground';
import { ScrollProgress } from './components/ui/ScrollProgress';
import { PageTransition } from './components/ui/PageTransition';

import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import Hospitals from './pages/Hospitals';
import Corporate from './pages/Corporate';
import Contact from './pages/Contact';
import Login from './pages/Login';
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
        <Route path="*"            element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 relative isolate">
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
    <BrowserRouter>
      <ScrollProgress />
      <ScrollToTop />
      <Layout />
    </BrowserRouter>
  );
}

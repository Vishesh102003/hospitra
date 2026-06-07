import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import { ScrollProgress } from "./components/ui/ScrollProgress";
import { PageTransition } from "./components/ui/PageTransition";
import SupportWidget from "./components/ui/SupportWidget";
import ConsentBanner from "./components/ui/ConsentBanner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LocaleProvider } from "./context/LocaleContext";
import { ConfirmProvider } from "./components/ui/ConfirmDialog";

import Home from "./pages/Home";
import About from "./pages/About";
import Services from "./pages/Services";
import Hospitals from "./pages/Hospitals";
import Corporate from "./pages/Corporate";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import AdminLogin from "./pages/AdminLogin";
import UserDashboard from "./pages/UserDashboard";
import ProviderDashboard from "./pages/ProviderDashboard";
import DoctorDashboard from "./pages/DoctorDashboard";
import ProviderStorefront from "./pages/ProviderStorefront";
import CorporateDashboard from "./pages/CorporateDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import Search from "./pages/Search";
import Emergency from "./pages/Emergency";
import NotFound from "./pages/NotFound";
import BookingConfirmation from "./pages/BookingConfirmation";
import HealthRecords from "./pages/HealthRecords";
import Compare from "./pages/Compare";
import Subscriptions from "./pages/Subscriptions";
import AdsManager from "./pages/AdsManager";
import Disputes from "./pages/Disputes";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Doctors from "./pages/Doctors";
import Ambulance from "./pages/Ambulance";
import Telemedicine from "./pages/Telemedicine";
import ChangePassword from "./pages/ChangePassword";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

// Force a provisioned user (mustChangePassword) onto the change-password screen
// until they set their own password (P3.18 / V2-NEW-AZ).
function ForcePasswordReset() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (user?.mustChangePassword && pathname !== "/change-password") {
      navigate("/change-password", { replace: true });
    }
  }, [user, pathname, navigate]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageTransition>
              <Home />
            </PageTransition>
          }
        />
        <Route
          path="/about"
          element={
            <PageTransition>
              <About />
            </PageTransition>
          }
        />
        <Route
          path="/services"
          element={
            <PageTransition>
              <Services />
            </PageTransition>
          }
        />
        <Route
          path="/hospitals"
          element={
            <PageTransition>
              <Hospitals />
            </PageTransition>
          }
        />
        <Route
          path="/doctors"
          element={
            <PageTransition>
              <Doctors />
            </PageTransition>
          }
        />
        <Route
          path="/corporate"
          element={
            <PageTransition>
              <Corporate />
            </PageTransition>
          }
        />
        <Route
          path="/contact"
          element={
            <PageTransition>
              <Contact />
            </PageTransition>
          }
        />
        <Route
          path="/search"
          element={
            <PageTransition>
              <Search />
            </PageTransition>
          }
        />
        <Route
          path="/book/:id"
          element={
            <PageTransition>
              <BookingConfirmation />
            </PageTransition>
          }
        />
        {/* V2-04: `/book` is the new top-nav landing. Until V2-08's 15-min slot
            flow ships, it shows the live discovery page (Services). We render
            Services directly rather than <Navigate to="/services">: a bare
            <Navigate> as a route element inside <AnimatePresence mode="wait">
            can leave a blank frame, which read as "Book Appointment not working". */}
        <Route
          path="/book"
          element={
            <PageTransition>
              <Services />
            </PageTransition>
          }
        />
        <Route
          path="/login"
          element={
            <PageTransition>
              <Login />
            </PageTransition>
          }
        />
        <Route
          path="/change-password"
          element={
            <PageTransition>
              <ChangePassword />
            </PageTransition>
          }
        />
        {/* V2-15: dedicated, UNLINKED portal sign-in routes (1mg pattern). Reached
            by direct URL shared during onboarding — never linked from patient nav. */}
        <Route
          path="/provider-login"
          element={
            <PageTransition>
              <Login portal="provider" />
            </PageTransition>
          }
        />
        <Route
          path="/corporate-login"
          element={
            <PageTransition>
              <Login portal="corporate" />
            </PageTransition>
          }
        />
        <Route
          path="/admin/login"
          element={
            <PageTransition>
              <AdminLogin />
            </PageTransition>
          }
        />
        <Route
          path="/providers/:id"
          element={
            <PageTransition>
              <ProviderStorefront />
            </PageTransition>
          }
        />
        <Route
          path="/user-dashboard"
          element={
            <PageTransition>
              <UserDashboard />
            </PageTransition>
          }
        />
        <Route
          path="/me"
          element={
            <PageTransition>
              <UserDashboard />
            </PageTransition>
          }
        />
        <Route
          path="/provider-dashboard"
          element={
            <PageTransition>
              <ProviderDashboard />
            </PageTransition>
          }
        />
        <Route
          path="/doctor-dashboard"
          element={
            <PageTransition>
              <DoctorDashboard />
            </PageTransition>
          }
        />
        {/* Full-screen console shells use `position: fixed inset-0` to cover the
            marketing chrome. They must NOT be wrapped in <PageTransition>: its
            motion shell animates `transform` + sets `will-change: transform`,
            which establishes a containing block for fixed descendants — that
            collapses the dashboard to a 0-height box and renders blank. Rendered
            bare, their `fixed inset-0` resolves against the viewport. */}
        <Route path="/corporate-dashboard" element={<CorporateDashboard />} />
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
        <Route
          path="/health-records"
          element={
            <PageTransition>
              <HealthRecords />
            </PageTransition>
          }
        />
        <Route
          path="/compare"
          element={
            <PageTransition>
              <Compare />
            </PageTransition>
          }
        />
        <Route
          path="/subscriptions"
          element={
            <PageTransition>
              <Subscriptions />
            </PageTransition>
          }
        />
        <Route
          path="/ads-manager"
          element={
            <PageTransition>
              <AdsManager />
            </PageTransition>
          }
        />
        <Route
          path="/disputes"
          element={
            <PageTransition>
              <Disputes />
            </PageTransition>
          }
        />
        <Route
          path="/sos"
          element={
            <PageTransition>
              <Emergency />
            </PageTransition>
          }
        />
        <Route
          path="/emergency"
          element={
            <PageTransition>
              <Emergency />
            </PageTransition>
          }
        />
        <Route
          path="/ambulance"
          element={
            <PageTransition>
              <Ambulance />
            </PageTransition>
          }
        />
        <Route
          path="/telemedicine"
          element={
            <PageTransition>
              <Telemedicine />
            </PageTransition>
          }
        />
        <Route
          path="/privacy"
          element={
            <PageTransition>
              <Privacy />
            </PageTransition>
          }
        />
        <Route
          path="/terms"
          element={
            <PageTransition>
              <Terms />
            </PageTransition>
          }
        />
        <Route
          path="*"
          element={
            <PageTransition>
              <NotFound />
            </PageTransition>
          }
        />
      </Routes>
    </AnimatePresence>
  );
}

// Operator dashboards render their OWN chrome (sidebar / header with logout), so
// the consumer marketing navbar/footer must NOT show there. Patients
// (/user-dashboard) are the only authenticated consumers that keep the navbar.
// Admin/corporate consoles are full-screen (z-50) — the navbar would float over
// them; provider/doctor surface their logout in-console instead of the navbar.
const CONSOLE_ROUTES = [
  "/admin-dashboard",
  "/corporate-dashboard",
  "/provider-dashboard",
  "/doctor-dashboard",
];

function Layout() {
  const { pathname } = useLocation();
  const isConsole = CONSOLE_ROUTES.includes(pathname);
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 relative isolate">
      {/* Noise Overlay */}
      <div
        className="fixed inset-0 z-[9999] pointer-events-none opacity-[0.025] mix-blend-overlay"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.85%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")',
        }}
      ></div>
      {!isConsole && <Navbar />}
      <main className="flex-1 relative z-10">
        <AnimatedRoutes />
      </main>
      {!isConsole && <Footer />}
      <SupportWidget />
      <ConsentBanner />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LocaleProvider>
        <BrowserRouter>
          <ConfirmProvider>
            <ScrollProgress />
            <ScrollToTop />
            <ForcePasswordReset />
            <Layout />
          </ConfirmProvider>
        </BrowserRouter>
      </LocaleProvider>
    </AuthProvider>
  );
}

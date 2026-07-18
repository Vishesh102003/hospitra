import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Component, Suspense, lazy, useEffect } from "react";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import { ScrollProgress } from "./components/ui/ScrollProgress";
import { PageTransition } from "./components/ui/PageTransition";
import SupportWidget from "./components/ui/SupportWidget";
import ConsentBanner from "./components/ui/ConsentBanner";
import RetroErrorScreen from "./components/ui/RetroErrorScreen";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LocaleProvider } from "./context/LocaleContext";
import { ConfirmProvider } from "./components/ui/ConfirmDialog";

// Home stays eager (it is the landing route — no loading flash). Everything
// else is route-split so the initial bundle stays lean; each page loads its
// own chunk on first navigation (UI_UX_REVAMP_PLAN_V2 §4.4).
import Home from "./pages/Home";
const About = lazy(() => import("./pages/About"));
const Services = lazy(() => import("./pages/Services"));
const Hospitals = lazy(() => import("./pages/Hospitals"));
const Corporate = lazy(() => import("./pages/Corporate"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const ProviderLogin = lazy(() => import("./pages/ProviderLogin"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const ProviderDashboard = lazy(() => import("./pages/ProviderDashboard"));
const DoctorDashboard = lazy(() => import("./pages/DoctorDashboard"));
const ProviderStorefront = lazy(() => import("./pages/ProviderStorefront"));
const CorporateDashboard = lazy(() => import("./pages/CorporateDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const Search = lazy(() => import("./pages/Search"));
const Emergency = lazy(() => import("./pages/Emergency"));
const NotFound = lazy(() => import("./pages/NotFound"));
const BookingConfirmation = lazy(() => import("./pages/BookingConfirmation"));
const PackageBooking = lazy(() => import("./pages/PackageBooking"));
const HealthRecords = lazy(() => import("./pages/HealthRecords"));
const Compare = lazy(() => import("./pages/Compare"));
const Subscriptions = lazy(() => import("./pages/Subscriptions"));
const AdsManager = lazy(() => import("./pages/AdsManager"));
const Disputes = lazy(() => import("./pages/Disputes"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Doctors = lazy(() => import("./pages/Doctors"));
const Ambulance = lazy(() => import("./pages/Ambulance"));
const Telemedicine = lazy(() => import("./pages/Telemedicine"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));

// Quiet route fallback: reserves the viewport (no CLS) with a soft pulse
// instead of a spinner flash while a page chunk loads.
function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center" aria-hidden="true">
      <div className="h-10 w-10 rounded-2xl bg-primary-100 animate-pulse" />
    </div>
  );
}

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

// NOTE: no AnimatePresence around the routes. Exit-blocking transitions
// (mode="wait") repeatedly froze navigation for QA: pages like the dashboards
// contain their own nested AnimatePresence trees, and when an exit animation
// inside the frozen old page never signalled completion the new route never
// mounted — URL and navbar updated, content stayed stale. Route swaps are now
// instant; the keyed remount below still replays PageTransition's curtain
// ENTRANCE on every navigation, which is the visible part of the polish.
function AnimatedRoutes() {
  const location = useLocation();
  return (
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
          path="/providerlogin"
          element={
            <PageTransition>
              <ProviderLogin />
            </PageTransition>
          }
        />
        <Route path="/providers/:id" element={<PageTransition><ProviderStorefront /></PageTransition>} />
        <Route path="/packages/:id/book" element={<PageTransition><PackageBooking /></PageTransition>} />
        {/* Full-screen console shells use `position: fixed inset-0` to cover the
            marketing chrome. They must NOT be wrapped in <PageTransition>: its
            motion shell animates `transform` + sets `will-change: transform`,
            which establishes a containing block for fixed descendants — that
            collapses the dashboard to a 0-height box and renders blank. Rendered
            bare, their `fixed inset-0` resolves against the viewport. */}
        <Route path="/user-dashboard" element={<UserDashboard />} />
        <Route path="/me" element={<UserDashboard />} />
        <Route path="/provider-dashboard" element={<ProviderDashboard />} />
        <Route path="/doctor-dashboard" element={<DoctorDashboard />} />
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
  );
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("App render error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <RetroErrorScreen
          code="500"
          title="Something went wrong"
          message="The page hit an unexpected error. Try reloading the experience from the start."
          actionLabel="Reload app"
          onReset={() => {
            this.setState({ hasError: false });
            window.location.assign("/");
          }}
        />
      );
    }

    return this.props.children;
  }
}

// Operator and User dashboards render their OWN chrome (sidebar / header with logout), so
// the consumer marketing navbar/footer must NOT show there. 
// Dashboards are full-screen (z-50) — the navbar would float over them.
const CONSOLE_ROUTES = [
  "/admin-dashboard",
  "/corporate-dashboard",
  "/provider-dashboard",
  "/doctor-dashboard",
  "/user-dashboard",
  "/admin/login",
  "/providerlogin",
  "/me",
];

// Sign-in pages keep the navbar but drop the footer — a footer under an auth
// form reads as clutter and pushes the card off-center.
const AUTH_ROUTES = ["/login", "/provider-login", "/corporate-login", "/change-password"];

function Layout() {
  const { pathname } = useLocation();
  const isConsole = CONSOLE_ROUTES.includes(pathname);
  const hideFooter = isConsole || AUTH_ROUTES.includes(pathname);
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 relative isolate">
      {/* Noise Overlay */}
      <div
        className="fixed inset-0 z-[90] pointer-events-none opacity-[0.025] mix-blend-overlay"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.85%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")',
        }}
      ></div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-full focus:bg-primary-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {!isConsole && <Navbar />}
      <main id="main-content" tabIndex={-1} className="flex-1 relative z-10 outline-none">
        <Suspense fallback={<RouteFallback />}>
          <AnimatedRoutes />
        </Suspense>
      </main>
      {!hideFooter && <Footer />}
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
            <AppErrorBoundary>
              <ScrollProgress />
              <ScrollToTop />
              <ForcePasswordReset />
              <Layout />
            </AppErrorBoundary>
          </ConfirmProvider>
        </BrowserRouter>
      </LocaleProvider>
    </AuthProvider>
  );
}

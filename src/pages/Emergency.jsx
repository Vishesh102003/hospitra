import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { loadGoogleMaps, getCurrentPosition } from '../lib/googleMaps';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Toast from '../components/ui/Toast';
import { FilledIcon } from '../components/ui/FilledIcon';
import { spring, ease, duration } from '../utils/motionTokens';

const INITIAL_TASKS = [
  { id: 't1', text: 'Stay seated, loosen any tight clothing', done: true },
  { id: 't2', text: 'Chew an aspirin if available (no allergy)', done: true },
  { id: 't3', text: 'Unlock entry — note your floor / gate', done: false },
  { id: 't4', text: 'Keep the line free for the paramedic', done: false },
];

// Aurora Glass palette for the Google Map (JS config can't consume Tailwind
// classes/CSS vars, so these mirror the --brand-* tokens in src/index.css and
// the Tailwind primary/rose scales exactly).
const T = {
  brand100: '#d9def0', // primary-100
  brand200: '#b3bde1', // primary-200
  brand300: '#8b99cf', // primary-300
  brand400: '#6375b8', // primary-400 / --brand-400
  brand500: '#47589f', // primary-500
  brand600: '#2d3876', // primary-600 / --brand-600
  brand700: '#232c63', // primary-700 / --brand-700
  brand800: '#1a235a', // primary-800 / --brand-800
  brand900: '#131945', // primary-900 / --brand-900
  rose500: '#f43f5e',  // rose-500 — ambulance/route stays rose family
  mintDeep: '#1d4d3a', // park green on the night map
  waterDeep: '#0c1340',
  white: '#ffffff',
};

// Defaults if geolocation denied — Bangalore (Indiranagar)
const DEFAULT_USER = { lat: 12.9784, lng: 77.6408 };
// Fallback triage destination if the server hasn't returned one yet.
const FALLBACK_HOSPITAL = { lat: 12.9889, lng: 77.5719, name: 'Apollo Speciality · ER 2' };

export default function Emergency() {
  const { user } = useAuth();
  const [eta, setEta] = useState(240); // seconds
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [toast, setToast] = useState(null);
  const [sosCase, setSosCase] = useState(null); // server response — caseNumber, matched provider, ETA
  const [hospital, setHospital] = useState(FALLBACK_HOSPITAL);

  const [userPos, setUserPos] = useState(DEFAULT_USER);
  const [ambulancePos, setAmbulancePos] = useState({ lat: DEFAULT_USER.lat + 0.02, lng: DEFAULT_USER.lng + 0.025 });
  const [mapErr, setMapErr] = useState(null);
  const sosRequested = useRef(false);

  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const userMarker = useRef(null);
  const ambulanceMarker = useRef(null);
  const hospitalMarker = useRef(null);
  const routeLine = useRef(null);
  const directionsService = useRef(null);
  const directionsRenderer = useRef(null);

  // ETA countdown
  useEffect(() => {
    if (eta <= 0) return;
    const t = setTimeout(() => setEta(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [eta]);

  // Try to grab the user's actual position once
  useEffect(() => {
    getCurrentPosition()
      .then(p => {
        setUserPos({ lat: p.lat, lng: p.lng });
        setAmbulancePos({ lat: p.lat + 0.018, lng: p.lng + 0.022 });
      })
      .catch(() => { /* keep defaults */ });
  }, []);

  // Fire the SOS request as soon as we have coordinates. Server alerts the
  // nearest provider + dispatches a WhatsApp confirmation to the caller.
  useEffect(() => {
    if (sosRequested.current) return;
    if (userPos.lat === DEFAULT_USER.lat && userPos.lng === DEFAULT_USER.lng) {
      // Still on default coords — wait briefly for geolocation. If it never arrives, we still send so help is dispatched.
    }
    sosRequested.current = true;
    api.createEmergencyRequest({
      lat: userPos.lat,
      lng: userPos.lng,
      patient: user ? { name: user.name, phone: user.phone, email: user.email } : null,
      contactPhone: user?.phone,
      symptoms: 'Severe chest pain (auto-dispatched from SOS page)',
      location: 'Live GPS',
    })
      .then((data) => {
        setSosCase(data);
        if (data?.etaMinutes) setEta(Math.max(60, data.etaMinutes * 60));
        if (data?.nearest) {
          const lat = data.nearest.lat || FALLBACK_HOSPITAL.lat;
          const lng = data.nearest.lng || FALLBACK_HOSPITAL.lng;
          setHospital({ lat, lng, name: data.nearest.name || FALLBACK_HOSPITAL.name, phone: data.nearest.phone });
          // Ambulance leaves from the hospital — initialise its position there.
          setAmbulancePos({ lat, lng });
        }
        setToast({ msg: `SOS dispatched · ${data?.request?.caseNumber || 'in progress'}`, kind: 'success' });
        setTimeout(() => setToast(null), 3000);
      })
      .catch((err) => {
        // SOS UI keeps working with last-known data; we surface the failure but don't block the user.
        // The most-important thing is the user reaches help — push them to call 1066 directly.
        const msg = err?.status === 0
          ? 'Dispatch service is briefly unreachable. Please call 1066 right now — line at the top of this page.'
          : (err?.message || 'Dispatch is briefly delayed — call 1066 now.');
        setToast({ msg, kind: 'error' });
        setTimeout(() => setToast(null), 6000);
      });
  }, [userPos.lat, userPos.lng, user]);

  // Initialize Google Map once
  // Google fires `gm_authFailure` on the global window when the API key is
  // unauthorized for this origin / has billing disabled. Surface it as our
  // own error so we can show a clean fallback instead of Google's modal.
  useEffect(() => {
    const original = window.gm_authFailure;
    window.gm_authFailure = () => {
      setMapErr('Live map is unavailable. Help has still been dispatched — track using the case number below or call 1066.');
    };
    return () => { window.gm_authFailure = original; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((google) => {
        if (cancelled || !mapEl.current || mapRef.current) return;
        const map = new google.maps.Map(mapEl.current, {
          center: userPos,
          zoom: 13,
          disableDefaultUI: true,
          zoomControl: true,
          fullscreenControl: true,
          gestureHandling: 'greedy',
          styles: NIGHT_STYLE,
          backgroundColor: T.brand900,
        });
        mapRef.current = map;

        userMarker.current = new google.maps.Marker({
          position: userPos, map, title: 'You',
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: T.brand400, fillOpacity: 1, strokeColor: T.white, strokeWeight: 4 },
          zIndex: 3,
        });
        hospitalMarker.current = new google.maps.Marker({
          position: hospital, map, title: hospital.name,
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: T.brand600, fillOpacity: 1, strokeColor: T.white, strokeWeight: 3 },
          zIndex: 2,
        });
        ambulanceMarker.current = new google.maps.Marker({
          position: ambulancePos, map, title: 'KA-05-AM-2284',
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: T.rose500, fillOpacity: 1, strokeColor: T.white, strokeWeight: 3 },
          zIndex: 4,
          animation: google.maps.Animation.BOUNCE,
        });

        // Try real road route via DirectionsService — falls back to straight polyline
        directionsService.current = new google.maps.DirectionsService();
        directionsRenderer.current = new google.maps.DirectionsRenderer({
          map,
          suppressMarkers: true,
          polylineOptions: { strokeColor: T.rose500, strokeOpacity: 0.85, strokeWeight: 5 },
        });

        routeLine.current = new google.maps.Polyline({
          path: [ambulancePos, userPos], map,
          geodesic: true, strokeColor: T.rose500, strokeOpacity: 0.5, strokeWeight: 3,
          icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 }, offset: '0', repeat: '14px' }],
          zIndex: 1,
        });

        // Fit all 3 markers within bounds initially
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(userPos);
        bounds.extend(ambulancePos);
        bounds.extend(hospital);
        map.fitBounds(bounds, 80);

        // Request real driving route from ambulance → user → hospital. We use
        // the leg duration as the actual ETA so the countdown reflects real
        // traffic-aware driving time rather than a fixed timer.
        directionsService.current.route(
          {
            origin: ambulancePos,
            destination: userPos,
            travelMode: google.maps.TravelMode.DRIVING,
            drivingOptions: { departureTime: new Date(), trafficModel: 'bestguess' },
          },
          (result, status) => {
            if (status === 'OK' && directionsRenderer.current) {
              directionsRenderer.current.setDirections(result);
              if (routeLine.current) routeLine.current.setMap(null); // hide fallback
              const legSeconds = result.routes?.[0]?.legs?.[0]?.duration_in_traffic?.value || result.routes?.[0]?.legs?.[0]?.duration?.value;
              if (legSeconds) setEta(Math.max(30, Math.round(legSeconds)));
            }
          },
        );
      })
      .catch(err => setMapErr(err.message || 'Map load failed'));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter user marker when geolocation completes
  useEffect(() => {
    if (userMarker.current) userMarker.current.setPosition(userPos);
    if (mapRef.current) mapRef.current.setCenter(userPos);
  }, [userPos]);

  // Move the hospital pin when the server returns a matched provider.
  useEffect(() => {
    if (hospitalMarker.current && hospital?.lat && hospital?.lng) {
      hospitalMarker.current.setPosition({ lat: hospital.lat, lng: hospital.lng });
      hospitalMarker.current.setTitle(hospital.name || 'Triage hospital');
    }
  }, [hospital]);

  // Animate ambulance pin toward user every second
  useEffect(() => {
    const t = setInterval(() => {
      setAmbulancePos(p => {
        const dLat = userPos.lat - p.lat;
        const dLng = userPos.lng - p.lng;
        return { lat: p.lat + dLat * 0.04, lng: p.lng + dLng * 0.04 };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [userPos]);

  useEffect(() => {
    if (ambulanceMarker.current) ambulanceMarker.current.setPosition(ambulancePos);
    if (routeLine.current) routeLine.current.setPath([ambulancePos, userPos]);
    // Re-request driving directions every ~6s as the ambulance moves so the
    // route stays accurate. The DirectionsService is rate-limited so we don't
    // hammer it on every tick.
    if (directionsService.current && directionsRenderer.current) {
      const now = Date.now();
      if (!directionsService.current._lastReq || now - directionsService.current._lastReq > 6000) {
        directionsService.current._lastReq = now;
        directionsService.current.route(
          { origin: ambulancePos, destination: userPos, travelMode: 'DRIVING', drivingOptions: { departureTime: new Date(), trafficModel: 'bestguess' } },
          (result, status) => {
            if (status === 'OK') {
              directionsRenderer.current.setDirections(result);
              const legSeconds = result.routes?.[0]?.legs?.[0]?.duration_in_traffic?.value || result.routes?.[0]?.legs?.[0]?.duration?.value;
              if (legSeconds) setEta(Math.max(30, Math.round(legSeconds)));
            }
          },
        );
      }
    }
  }, [ambulancePos, userPos]);

  const showToast = (msg, kind = 'info') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2400);
  };

  const toggleTask = (id) => {
    setTasks(t => t.map(x => x.id === id ? { ...x, done: !x.done } : x));
  };

  const minutes = Math.floor(eta / 60);
  const secs = eta % 60;
  const completed = tasks.filter(t => t.done).length;
  const progress = (completed / tasks.length) * 100;

  const shareTrip = async () => {
    const url = `${window.location.origin}/sos/track/KA-05-AM-2284`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Hospitra Live SOS', text: 'Track my ambulance live', url });
        showToast('Trip shared', 'success');
      } else {
        await navigator.clipboard.writeText(url);
        showToast('Trip link copied to clipboard', 'success');
      }
    } catch {
      showToast('Could not share — try again', 'error');
    }
  };

  return (
    <div className="min-h-screen font-sans text-slate-700 pt-28">
      <Toast toast={toast} />

      <div className="max-w-[1500px] mx-auto p-6 md:p-8">

        {/* Top Banner */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duration.base, ease: ease.out }}
          className="flex flex-col md:flex-row md:items-center justify-between bg-white/90 backdrop-blur-md border border-rose-200 ring-1 ring-rose-100/60 shadow-glass rounded-2xl p-4 mb-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full border-2 border-rose-400/60 flex items-center justify-center relative">
              <motion.div
                animate={{ scale: [1, 1.4, 1], opacity: [1, 0.4, 1] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className="w-4 h-4 rounded-full bg-rose-500"
              />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 tracking-widest uppercase">Emergency Dispatch · Live</h1>
              <p className="text-sm text-slate-600 mt-1">Stay on this page. Help is on the way.</p>
            </div>
          </div>
          <motion.a
            href="tel:1066"
            onClick={() => showToast('Calling 1066…', 'info')}
            whileTap={{ scale: 0.96 }}
            transition={spring.stiff}
            className="press mt-4 md:mt-0 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-6 rounded-full flex items-center justify-center gap-2 transition-colors shadow-[0_8px_32px_rgba(225,29,72,0.35)]"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M2 4a2 2 0 0 1 2-2h2.5a1 1 0 0 1 .97.757L8.41 6.49a1 1 0 0 1-.5 1.146l-1.78.89a13 13 0 0 0 6.34 6.34l.89-1.78a1 1 0 0 1 1.146-.5l3.733.94A1 1 0 0 1 19 14.5V17a3 3 0 0 1-3 3h-1A13 13 0 0 1 2 7V4Z"/></svg>
            Call ambulance · 1066
          </motion.a>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6">

          {/* Left: Map & ETA Panel */}
          <div className="bg-white/90 backdrop-blur-md border border-white/60 ring-1 ring-slate-200/50 shadow-glass-lg rounded-3xl p-8 relative overflow-hidden flex flex-col">
            <div className="relative z-10">
              <div className="text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-2">Ambulance KA-05-AM-2284 · ALS</div>
              <h2 className="font-serif text-6xl font-bold text-slate-900 mb-2">
                ETA <motion.span key={eta} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="text-rose-600">
                  {minutes}:{String(secs).padStart(2, '0')}
                </motion.span>
              </h2>
              <div className="text-sm text-slate-600 mb-8">{(eta / 60 * 0.45).toFixed(1)} km from your location · Cardiac-equipped</div>

              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute top-0 right-0 w-16 h-16 bg-rose-600 rounded-full flex items-center justify-center shadow-[0_8px_32px_rgba(225,29,72,0.45)]"
              >
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M2 9a2 2 0 0 1 2-2h2.382L8.276 3.83A1 1 0 0 1 9.17 3.27h6.66a1 1 0 0 1 .894.553L18.618 7H20a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1a3 3 0 1 1-6 0H10a3 3 0 1 1-6 0H4a2 2 0 0 1-2-2V9Z"/></svg>
              </motion.div>
            </div>

            {/* Real Google Map */}
            <div className="relative flex-1 min-h-[340px] rounded-2xl border border-slate-200/70 overflow-hidden my-6 bg-primary-900">
              <div ref={mapEl} className="absolute inset-0" />
              {mapErr && (
                <div className="absolute inset-0 z-20 bg-white/95 backdrop-blur-md flex flex-col items-center justify-center text-center p-6">
                  <div className="w-16 h-16 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center mb-3"><FilledIcon name="location" className="w-7 h-7 text-rose-600" /></div>
                  <p className="text-sm font-bold text-slate-900">Live map unavailable</p>
                  <p className="text-xs text-slate-700 mt-1 max-w-xs">{mapErr}</p>
                  <a href="tel:1066" className="press mt-4 inline-flex items-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold px-5 py-2.5 shadow-[0_8px_32px_rgba(225,29,72,0.35)]">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M2 4a2 2 0 0 1 2-2h2.5a1 1 0 0 1 .97.757L8.41 6.49a1 1 0 0 1-.5 1.146l-1.78.89a13 13 0 0 0 6.34 6.34l.89-1.78a1 1 0 0 1 1.146-.5l3.733.94A1 1 0 0 1 19 14.5V17a3 3 0 0 1-3 3h-1A13 13 0 0 1 2 7V4Z"/></svg>
                    Call 1066 now
                  </a>
                  {sosCase?.request?.caseNumber && (
                    <p className="mt-4 text-[10px] uppercase tracking-widest text-slate-900 font-bold">Case · {sosCase.request.caseNumber}</p>
                  )}
                </div>
              )}
              <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-primary-900/75 backdrop-blur px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white pointer-events-none">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live tracking
              </div>
              <div className="absolute top-3 right-3 z-10 flex flex-col gap-1 pointer-events-none">
                <div className="inline-flex items-center gap-2 rounded-full bg-primary-900/75 backdrop-blur px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  <span className="h-2 w-2 rounded-full bg-rose-500" /> Ambulance
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-primary-900/75 backdrop-blur px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  <span className="h-2 w-2 rounded-full bg-primary-400" /> You
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-primary-900/75 backdrop-blur px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  <span className="h-2 w-2 rounded-full bg-primary-700" /> Hospital
                </div>
              </div>
              <div className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white pointer-events-none">
                KA-05-AM-2284 · ALS
              </div>
            </div>

            <div className="flex flex-wrap gap-3 mt-auto relative z-10">
              <motion.a
                href="tel:+919876543210"
                onClick={() => showToast('Calling Suresh…', 'info')}
                whileTap={{ scale: 0.97 }}
                transition={spring.stiff}
                className="press flex-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold py-3 px-6 rounded-full transition-colors text-sm text-center shadow-[0_8px_32px_rgba(225,29,72,0.25)]"
              >
                Call paramedic — Suresh
              </motion.a>
              <motion.button
                onClick={shareTrip}
                whileTap={{ scale: 0.97 }}
                transition={spring.stiff}
                className="press bg-white/90 hover:bg-white border border-slate-200 ring-1 ring-slate-200/50 text-slate-900 font-semibold py-3 px-6 rounded-full transition-colors text-sm shadow-glass"
              >
                Share live trip
              </motion.button>
            </div>
          </div>

          {/* Right: Info Panels */}
          <div className="space-y-6">

            {/* Patient Info */}
            <div className="bg-white/90 backdrop-blur-md border border-white/60 ring-1 ring-slate-200/50 shadow-glass rounded-3xl p-6">
              <div className="text-[10px] font-bold text-amber-700 tracking-widest uppercase mb-5">Patient · Auto-relayed to paramedic</div>
              <div className="flex gap-4 items-start mb-6 border-b border-slate-200/70 pb-6">
                <div className="w-12 h-12 rounded-full bg-primary-700 text-white flex items-center justify-center font-bold text-lg border border-primary-600">RA</div>
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Rohan Acharya · 34 · M</h3>
                  <div className="text-xs text-slate-600 mt-1 flex items-center gap-2">
                    <span className="text-rose-600 font-bold">O+</span> · Allergies: Penicillin · Hypertension
                  </div>
                </div>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex gap-3 text-slate-700">
                  <FilledIcon name="exclamation-circle" className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
                  <div><span className="text-slate-500">Reported:</span> <span className="font-semibold text-slate-900">Severe chest pain</span> — 3 min ago</div>
                </div>
                <div className="flex gap-3 text-slate-700">
                  <FilledIcon name="location" className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                  <div><span className="text-slate-500">Location:</span> <span className="font-semibold text-slate-900">Indiranagar 100ft Rd, near Sony Centre</span></div>
                </div>
                <div className="flex gap-3 text-slate-700">
                  <FilledIcon name="users" className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                  <div><span className="text-slate-500">Emergency contact:</span> <span className="font-semibold text-slate-900">Anjali (spouse)</span> — alerted</div>
                </div>
              </div>
            </div>

            {/* Checklist */}
            <div className="bg-white/90 backdrop-blur-md border border-white/60 ring-1 ring-slate-200/50 shadow-glass rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">While you wait</div>
                <span className="text-[10px] font-bold text-emerald-600">{completed}/{tasks.length} done</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden mb-5">
                <motion.div
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                  className="h-full bg-emerald-500"
                />
              </div>
              <div className="space-y-3">
                {tasks.map(task => (
                  <button
                    key={task.id}
                    onClick={() => toggleTask(task.id)}
                    className="flex w-full items-start gap-3 group text-left"
                  >
                    <motion.div
                      whileTap={{ scale: 0.85 }}
                      className={`w-5 h-5 rounded flex items-center justify-center mt-0.5 flex-shrink-0 transition-colors ${
                        task.done
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : 'border border-slate-300 bg-white group-hover:border-slate-500'
                      }`}
                    >
                      {task.done && <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>}
                    </motion.div>
                    <span className={`text-sm transition-colors ${task.done ? 'text-slate-500 line-through opacity-80' : 'text-slate-900 font-medium'}`}>
                      {task.text}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Triaged to */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-rose-600 rounded-3xl p-6 text-white shadow-[0_8px_32px_rgba(225,29,72,0.35)]"
            >
              <div className="text-[10px] font-bold text-rose-200 tracking-widest uppercase mb-2">
                Triaged to {sosCase?.request?.caseNumber ? `· ${sosCase.request.caseNumber}` : ''}
              </div>
              <h3 className="font-serif text-2xl font-bold mb-1">{hospital?.name || 'Nearest emergency provider'}</h3>
              <p className="text-sm text-rose-100 font-medium">
                {sosCase?.nearest?.specialties?.includes('Cardiology') ? 'Cardiology team standing by' : 'Emergency team standing by'} · Bed reserved
              </p>
            </motion.div>

          </div>
        </div>
      </div>
    </div>
  );
}

const NIGHT_STYLE = [
  { elementType: 'geometry', stylers: [{ color: T.brand800 }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: T.brand900 }] },
  { elementType: 'labels.text.fill', stylers: [{ color: T.brand200 }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: T.brand100 }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: T.brand300 }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: T.mintDeep }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: T.brand700 }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: T.brand200 }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: T.brand500 }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: T.brand700 }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: T.waterDeep }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: T.brand400 }] },
];

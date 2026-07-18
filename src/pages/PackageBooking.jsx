import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { FilledIcon } from '../components/ui/FilledIcon';
import PaymentSuccess from '../components/ui/PaymentSuccess';
import { withoutExpiredSlots, localDateStr } from '../lib/slots';
import { useCity } from '../hooks/useCity';
import { EmptyState, LoadingState } from '../components/ui/WorkspaceUI';

// Package-first booking journey (mirrors the product flow diagram):
// Select Package → Slot → Corporate Coupon → Provider (Hospitra-mapped) →
// Payment (online only) → Confirmation. The package price is platform-set;
// the provider is a fulfilment choice made AFTER the slot. Bookings created
// here carry an HPKG id and flow into provider/admin dashboards unchanged.

const STEPS = [
  { key: 'package', label: 'Package' },
  { key: 'slot', label: 'Slot' },
  { key: 'coupon', label: 'Coupon' },
  { key: 'provider', label: 'Provider' },
  { key: 'payment', label: 'Payment' },
];

// Fallback package slots, used ONLY when Hospitra hasn't published any
// 'packages'-scope slot templates yet — the server attaches the template-driven
// grid as `pkg.slots` (ENH-4). The package isn't tied to one provider's
// calendar until the provider is chosen; the server re-checks at booking.
const PACKAGE_SLOTS = ['08:00 AM', '10:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM'];

const PAYMENT_METHODS = [
  { value: 'UPI', label: 'UPI', icon: 'phone' },
  { value: 'Card', label: 'Credit / Debit Card', icon: 'credit-card' },
  { value: 'NetBanking', label: 'Net Banking', icon: 'building' },
  { value: 'Wallet', label: 'Wallets', icon: 'box' },
];

const rupee = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  // User-local, not toISOString (UTC) — for IST users between midnight and
  // 05:30 the UTC string is a day behind and "tomorrow" would become today.
  return localDateStr(d);
}

const draftKey = (id) => `hospitra_package_booking_${id}`;
function readDraft(id) {
  try { return JSON.parse(window.sessionStorage.getItem(draftKey(id)) || 'null') || {}; }
  catch { return {}; }
}

export default function PackageBooking() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { city } = useCity();
  const [initialDraft] = useState(() => readDraft(id));

  const [pkg, setPkg] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [providers, setProviders] = useState(null); // null = not loaded yet
  const [providersLoading, setProvidersLoading] = useState(false);
  const [providersFor, setProvidersFor] = useState('');
  const [providersError, setProvidersError] = useState('');
  const [providerRetry, setProviderRetry] = useState(0);

  const [stepIdx, setStepIdx] = useState(() => Math.max(0, Math.min(STEPS.length - 1, Number(initialDraft.stepIdx) || 0)));
  const [date, setDate] = useState(initialDraft.date || tomorrow());
  const [slot, setSlot] = useState(initialDraft.slot || '');
  const [coupon, setCoupon] = useState(initialDraft.coupon || '');
  const [appliedCoupon, setAppliedCoupon] = useState(initialDraft.appliedCoupon || '');
  const [couponInfo, setCouponInfo] = useState(initialDraft.couponInfo || null); // server-validated preview
  const [couponError, setCouponError] = useState('');
  const [couponChecking, setCouponChecking] = useState(false);
  const [providerId, setProviderId] = useState(initialDraft.providerId || '');
  const [paymentMethod, setPaymentMethod] = useState(initialDraft.paymentMethod || 'UPI');
  const [patient, setPatient] = useState(initialDraft.patient || { name: '', phone: '', email: '', age: '', gender: '' });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);
  const [showPaid, setShowPaid] = useState(false);

  // Load the package.
  useEffect(() => {
    let cancelled = false;
    api.getUniversalPackage(id)
      .then((data) => { if (!cancelled) setPkg(data); })
      .catch((e) => { if (!cancelled) setLoadError(e.message || 'Package not found.'); });
    return () => { cancelled = true; };
  }, [id]);

  // Prefill patient from the logged-in user.
  useEffect(() => {
    if (user) setPatient((cur) => ({ name: cur.name || user.name || '', phone: cur.phone || user.phone || '', email: cur.email || user.email || '', age: cur.age || user.age || '', gender: cur.gender || user.gender || '' }));
  }, [user]);

  // Keep the in-progress journey across the login redirect in this browser tab.
  // Session storage is cleared after a successful booking and does not outlive
  // the tab, avoiding persistent storage of patient form data.
  useEffect(() => {
    if (booking) return;
    try {
      window.sessionStorage.setItem(draftKey(id), JSON.stringify({ stepIdx, date, slot, coupon, appliedCoupon, couponInfo, providerId, paymentMethod, patient }));
    } catch { /* private browsing/quota: booking still works, just without resume */ }
  }, [id, stepIdx, date, slot, coupon, appliedCoupon, couponInfo, providerId, paymentMethod, patient, booking]);

  // Lazy-load mapped providers the first time the provider step is reached.
  // With location permission the server returns real distanceKm nearest-first;
  // declining (or a slow fix) just loads the unsorted list — never blocks.
  useEffect(() => {
    const queryKey = `${date}|${slot}|${city}`;
    if (stepIdx < STEPS.findIndex((s) => s.key === 'provider') || providersFor === queryKey) return;
    setProvidersLoading(true);
    setProvidersError('');
    const load = (coords) => api.getUniversalPackageProviders(id, { ...(coords || {}), date, slot, city })
      .then((list) => {
        const next = Array.isArray(list) ? list : [];
        setProviders(next);
        setProvidersFor(queryKey);
        if (providerId && !next.some((provider) => provider.id === providerId)) setProviderId('');
      })
      .catch(() => {
        setProviders([]);
        setProvidersError('We could not refresh providers for this date and city. Check your connection and try again.');
      })
      .finally(() => setProvidersLoading(false));
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => load({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => load(null),
        { timeout: 5000, maximumAge: 300000 },
      );
    } else {
      load(null);
    }
  }, [stepIdx, id, providersFor, date, slot, providerId, city, providerRetry]);

  const basePrice = Number(pkg?.indicativePrice) || 0;
  // Preview discount. Only HOSPITRA10 is knowable client-side; corporate codes
  // are validated against real companies on the server, so we never promise a
  // percentage we can't guarantee — the Pay button must not show a lower price
  // than the booking will actually be created with.
  const previewPercent = useMemo(() => {
    const c = appliedCoupon.toUpperCase();
    if (!c) return 0;
    if (couponInfo) return couponInfo.discountPercent; // server-validated
    if (c === 'HOSPITRA10') return 10;
    return null; // corporate/unknown code → discount confirmed at payment
  }, [appliedCoupon, couponInfo]);
  const previewDiscount = previewPercent ? Math.round((basePrice * previewPercent) / 100) : 0;
  const previewTotal = Math.max(0, basePrice - previewDiscount);

  const selectedProvider = useMemo(() => (providers || []).find((p) => p.id === providerId) || null, [providers, providerId]);
  const currentStep = STEPS[stepIdx].key;

  const stepValid = (() => {
    if (currentStep === 'package') return basePrice > 0;
    if (currentStep === 'slot') return Boolean(date) && Boolean(slot);
    if (currentStep === 'coupon') return true; // optional
    if (currentStep === 'provider') return Boolean(providerId);
    if (currentStep === 'payment') return Boolean(paymentMethod) && Boolean(patient.name.trim());
    return false;
  })();

  const goNext = () => setStepIdx((i) => Math.min(i + 1, STEPS.length - 1));
  const goBack = () => setStepIdx((i) => Math.max(i - 1, 0));

  // Validate against the server when logged in (real corporate-code preview);
  // logged-out users still apply locally and get "Confirmed at payment".
  const applyCoupon = async () => {
    const code = coupon.trim();
    if (!code) return;
    setCouponError('');
    if (!user) {
      setAppliedCoupon(code);
      setCouponInfo(null);
      return;
    }
    setCouponChecking(true);
    try {
      const info = await api.validateUniversalPackageCoupon(id, code);
      if (info?.valid) {
        setAppliedCoupon(code);
        setCouponInfo(info);
      } else {
        setAppliedCoupon('');
        setCouponInfo(null);
        setCouponError('This coupon is not valid.');
      }
    } catch {
      // Validation is a preview, not a gate — apply anyway; the server settles
      // the real discount at booking time.
      setAppliedCoupon(code);
      setCouponInfo(null);
    } finally {
      setCouponChecking(false);
    }
  };
  const clearCoupon = () => { setCoupon(''); setAppliedCoupon(''); setCouponInfo(null); setCouponError(''); };

  const submit = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      // Drop empty patient fields — the server treats present-but-blank values
      // (e.g. email for a phone/OTP account) differently from absent ones.
      const patientPayload = Object.fromEntries(
        Object.entries(patient).map(([k, v]) => [k, String(v ?? '').trim()]).filter(([, v]) => v)
      );
      const result = await api.bookUniversalPackage(id, {
        providerId,
        date,
        slot,
        paymentMethod,
        city,
        patient: patientPayload,
        ...(appliedCoupon ? { coupon: appliedCoupon } : {}),
      });
      setBooking(result);
      try { window.sessionStorage.removeItem(draftKey(id)); } catch { /* ignore */ }
      if (result.amount > 0) setShowPaid(true); // celebrate the completed online payment
    } catch (e) {
      setError(e.message || 'Could not complete the booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="h-wrap pt-28 pb-24 text-center">
        <FilledIcon name="shield-check" className="mx-auto h-10 w-10 text-slate-300" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Package unavailable</h1>
        <p className="mt-2 text-slate-500">{loadError}</p>
        <Link to="/services?scope=packages" className="mt-6 inline-block rounded-full bg-primary-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-700">Browse packages</Link>
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="h-wrap pb-24 pt-28">
        <div className="mx-auto max-w-4xl">
          <LoadingState label="Loading package details" rows={4} />
        </div>
      </div>
    );
  }

  if (booking) {
    return (
      <>
        {showPaid && (
          <PaymentSuccess
            amountLabel={rupee(booking.amount)}
            reference={booking.bookingId}
            onClose={() => setShowPaid(false)}
          />
        )}
        <PackageConfirmation booking={booking} pkg={pkg} provider={selectedProvider} />
      </>
    );
  }

  return (
    <div className="bg-gradient-to-b from-primary-50/50 via-slate-50/60 to-white min-h-screen">
      <div className="h-wrap pt-28 pb-16">
        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <FilledIcon name="shield-check" className="h-4 w-4 text-primary-500" />
          <span className="text-xs font-bold uppercase tracking-widest text-primary-600">Hospitra Package Booking</span>
        </div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">{pkg.name}</h1>

        {/* Step rail */}
        <div className="hide-scrollbar mt-6 flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Booking progress">
          {STEPS.map((s, i) => (
            <React.Fragment key={s.key}>
              <button
                type="button"
                onClick={() => i < stepIdx && setStepIdx(i)}
                disabled={i > stepIdx}
                aria-current={i === stepIdx ? 'step' : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${i === stepIdx ? 'bg-gradient-to-br from-primary-600 to-primary-500 text-white shadow-glow-aqua' : i < stepIdx ? 'bg-primary-50/80 border border-primary-200/70 backdrop-blur-sm text-primary-700 hover:bg-primary-100' : 'bg-white/60 border border-white/60 backdrop-blur-sm text-slate-500'}`}
              >
                <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${i < stepIdx ? 'bg-primary-500 text-white' : i === stepIdx ? 'bg-white/25' : 'bg-slate-200'}`}>{i < stepIdx ? <FilledIcon name="check" className="h-2.5 w-2.5" /> : i + 1}</span>
                {s.label}
              </button>
              {i < STEPS.length - 1 && <div className={`h-px w-4 ${i < stepIdx ? 'bg-primary-300' : 'bg-slate-200'}`} />}
            </React.Fragment>
          ))}
        </div>
        <div className="sr-only" role="status" aria-live="polite">Step {stepIdx + 1} of {STEPS.length}: {STEPS[stepIdx].label}</div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Step body */}
          <div className="min-h-[360px] rounded-2xl border border-white/60 bg-white/75 backdrop-blur-2xl shadow-glass p-6">
            <AnimatePresence mode="wait">
              <motion.div key={currentStep} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                {currentStep === 'package' && <PackageStep pkg={pkg} basePrice={basePrice} />}
                {currentStep === 'slot' && <SlotStep packageId={id} city={city} date={date} setDate={setDate} slot={slot} setSlot={setSlot} pkg={pkg} />}
                {currentStep === 'coupon' && <CouponStep coupon={coupon} setCoupon={setCoupon} appliedCoupon={appliedCoupon} previewPercent={previewPercent} previewDiscount={previewDiscount} companyName={couponInfo?.companyName} checking={couponChecking} couponError={couponError} onApply={applyCoupon} onClear={clearCoupon} />}
                {currentStep === 'provider' && <ProviderStep providers={providers} loading={providersLoading} error={providersError} onRetry={() => setProviderRetry((value) => value + 1)} providerId={providerId} setProviderId={setProviderId} />}
                {currentStep === 'payment' && <PaymentStep paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod} patient={patient} setPatient={setPatient} />}
              </motion.div>
            </AnimatePresence>

            {error && <div role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

            {/* Footer nav */}
            <div className="sticky bottom-0 z-20 -mx-6 -mb-6 mt-6 flex items-center justify-between gap-3 border-t border-slate-200/70 bg-white/85 px-4 py-3 shadow-[0_-12px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:px-6 lg:static lg:mx-0 lg:mb-0 lg:bg-transparent lg:px-0 lg:pt-5 lg:shadow-none">
              <button type="button" onClick={stepIdx === 0 ? () => navigate(-1) : goBack} className="min-h-11 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
                {stepIdx === 0 ? 'Cancel' : 'Back'}
              </button>
              <div className="ml-auto text-right lg:hidden">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</div>
                <div className="text-base font-black text-slate-950">{rupee(previewTotal)}</div>
              </div>
              {currentStep === 'payment' ? (
                <button type="button" onClick={submit} disabled={!stepValid || submitting} className="min-h-11 rounded-full bg-gradient-to-br from-primary-600 to-primary-500 px-5 py-2.5 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua disabled:cursor-not-allowed disabled:opacity-60 sm:px-6">
                  {submitting ? 'Processing…' : user ? `Pay ${rupee(previewTotal)}` : 'Login to pay'}
                </button>
              ) : (
                <button type="button" onClick={goNext} disabled={!stepValid} className="min-h-11 rounded-full bg-gradient-to-br from-primary-600 to-primary-500 px-5 py-2.5 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua disabled:cursor-not-allowed disabled:opacity-60 sm:px-6">
                  Continue
                </button>
              )}
            </div>
          </div>

          {/* Summary sidebar */}
          <aside className="h-max space-y-4 rounded-2xl border border-white/60 bg-white/75 backdrop-blur-2xl shadow-glass p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-primary-500">Booking summary</div>
            <Summary label="Package" value={pkg.name} />
            <Summary label="Package amount" value={basePrice > 0 ? rupee(basePrice) : 'Not priced'} />
            {slot && <Summary label="Slot" value={`${date} · ${slot}`} />}
            {selectedProvider && <Summary label="Provider" value={selectedProvider.name} />}
            {appliedCoupon && (
              <Summary
                label={`Coupon (${appliedCoupon.toUpperCase()})`}
                value={previewPercent ? `− ${rupee(previewDiscount)}` : 'At payment'}
                tone="discount"
              />
            )}
            <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">Total</span>
              <span className="text-xl font-black text-slate-950">{rupee(previewTotal)}</span>
            </div>
            <p className="flex items-start gap-1.5 text-[11px] text-slate-400">
              <FilledIcon name="shield-check" className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
              Hospitra packages are paid online only. Final amount is confirmed at payment.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Summary({ label, value, tone }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={`text-right font-semibold ${tone === 'discount' ? 'text-mint-700' : 'text-slate-900'}`}>{value}</span>
    </div>
  );
}

function PackageStep({ pkg, basePrice }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Package details</h2>
      <p className="mt-0.5 text-sm text-slate-500">A Hospitra-curated health package, fulfilled by a mapped partner you’ll choose next.</p>

      {pkg.description && <p className="mt-4 text-sm text-slate-600">{pkg.description}</p>}

      {pkg.components?.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Tests included</div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {pkg.components.map((c, i) => (
              <li key={i} className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <FilledIcon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Consultation / reports called out separately (distinct package contents). */}
      <div className="mt-3 flex flex-wrap gap-2">
        {pkg.consultationIncluded && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 border border-primary-100 px-3 py-1.5 text-xs font-bold text-primary-700">
            <FilledIcon name="stethoscope" className="h-3.5 w-3.5" /> Consultation included
          </span>
        )}
        {pkg.reportsIncluded !== false && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 border border-primary-100 px-3 py-1.5 text-xs font-bold text-primary-700">
            <FilledIcon name="document-text" className="h-3.5 w-3.5" /> Reports included
          </span>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between rounded-2xl border border-primary-100 bg-primary-50/60 px-5 py-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-primary-500">Package price</div>
          <div className="text-2xl font-black text-primary-700">{basePrice > 0 ? rupee(basePrice) : 'Not available'}</div>
        </div>
        {pkg.providerCount > 0 && (
          <div className="text-right text-xs text-slate-500">
            <span className="font-bold text-slate-700">{pkg.providerCount}</span> partner{pkg.providerCount === 1 ? '' : 's'} available
          </div>
        )}
      </div>

      {basePrice <= 0 && (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">This package isn’t available for booking yet.</p>
      )}
    </div>
  );
}

function SlotStep({ packageId, city, date, setDate, slot, setSlot, pkg }) {
  const min = localDateStr();
  const [serverSlots, setServerSlots] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  // Template-driven grid from Hospitra (ENH-4), minus already-elapsed times
  // when the chosen date is today.
  const fallbackSlots = pkg?.slots?.length ? pkg.slots : PACKAGE_SLOTS;
  const slotOptions = withoutExpiredSlots(serverSlots || [], date);
  useEffect(() => {
    let cancelled = false;
    setServerSlots(null);
    setLoading(true);
    setNotice('');
    api.getUniversalPackageSlots(packageId, date, city)
      .then((slots) => {
        if (cancelled) return;
        setServerSlots(Array.isArray(slots) ? slots : []);
      })
      .catch(() => {
        if (cancelled) return;
        setServerSlots(fallbackSlots);
        setNotice('Live availability could not be refreshed. Showing Hospitra’s standard package slots; availability will be checked again before booking.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [packageId, date, city, fallbackSlots.join('|')]);
  useEffect(() => {
    if (loading) return;
    setSlot((prev) => {
      if (!prev || slotOptions.includes(prev)) return prev;
      setNotice(`The previously selected ${prev} slot is not available for this date or city. Please choose another time.`);
      return '';
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, loading, slotOptions.join('|')]);
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Select a slot</h2>
      <p className="mt-0.5 text-sm text-slate-500">Choose your preferred date and time. We’ll confirm availability with your chosen provider.</p>

      <label className="mt-5 block">
        <span className="mb-2 block text-sm font-semibold text-slate-700">Date</span>
        <input type="date" value={date} min={min} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
      </label>

      <div className="mt-5">
        <span className="mb-2 block text-sm font-semibold text-slate-700">Available slots</span>
        <div aria-live="polite">
          {notice && <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-800">{notice}</p>}
        </div>
        {loading ? (
          <LoadingState label="Refreshing available slots" rows={2} className="border-0 p-0" />
        ) : slotOptions.length === 0 ? (
          <EmptyState icon="calendar" title="No slots on this date" description="Choose another day to see the next available times." className="p-6 sm:p-8" />
        ) : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {slotOptions.map((s) => {
            const active = slot === s;
            return (
              <button key={s} type="button" onClick={() => setSlot(s)} aria-pressed={active} className={`min-h-11 rounded-xl py-3 text-sm font-bold transition-colors ${active ? 'bg-gradient-to-br from-primary-600 to-primary-500 text-white shadow-glow-aqua' : 'border border-white/60 bg-white/70 backdrop-blur-sm text-slate-700 hover:border-primary-400 hover:text-primary-500'}`}>
                {s}
              </button>
            );
          })}
        </div>}
      </div>
    </div>
  );
}

function CouponStep({ coupon, setCoupon, appliedCoupon, previewPercent, previewDiscount, companyName, checking, couponError, onApply, onClear }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Corporate coupon <span className="text-sm font-medium text-slate-400">(optional)</span></h2>
      <p className="mt-0.5 text-sm text-slate-500">Have a corporate wellness or Hospitra code? Apply it for a discount.</p>

      <div className="mt-5 flex gap-2">
        <input
          value={coupon}
          onChange={(e) => setCoupon(e.target.value)}
          placeholder="Enter coupon code"
          className="flex-1 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 text-sm uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
        />
        <button type="button" onClick={onApply} disabled={!coupon.trim() || checking} className="rounded-xl bg-gradient-to-br from-primary-600 to-primary-500 px-5 py-3 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua disabled:opacity-50">
          {checking ? 'Checking…' : 'Apply'}
        </button>
      </div>

      {couponError && <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{couponError}</p>}

      {appliedCoupon && (
        <div className="mt-4 rounded-2xl border border-mint-100 bg-mint-50/80 backdrop-blur-sm p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-mint-700">
            <FilledIcon name="check" className="h-4 w-4" /> Coupon applied — {appliedCoupon.toUpperCase()}
          </div>
          {companyName && <div className="mt-1 text-xs text-mint-700">Corporate benefit via {companyName}</div>}
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-mint-700">Discount</span>
            <span className="font-bold text-mint-700">{previewPercent ? `${previewPercent}% · − ₹${previewDiscount.toLocaleString('en-IN')}` : 'Confirmed at payment'}</span>
          </div>
          <button type="button" onClick={onClear} className="mt-3 text-xs font-bold text-slate-400 hover:text-slate-600">Remove coupon</button>
        </div>
      )}

      {!appliedCoupon && (
        <p className="mt-4 text-xs text-slate-400">No coupon? Just continue — you can still book at the standard package price.</p>
      )}
    </div>
  );
}

function ProviderStep({ providers, loading, error, onRetry, providerId, setProviderId }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Select a provider</h2>
      <p className="mt-0.5 text-sm text-slate-500">These partners are mapped by Hospitra to deliver this package.</p>

      {loading || providers === null ? (
        <LoadingState label="Finding package providers" rows={3} className="mt-5" />
      ) : error ? (
        <EmptyState
          icon="exclamation-circle"
          title="Providers could not be refreshed"
          description={error}
          className="mt-5"
          action={<button type="button" onClick={onRetry} className="min-h-11 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-800">Try again</button>}
        />
      ) : providers.length === 0 ? (
        <EmptyState icon="building" title="No mapped providers yet" description="No active provider can fulfil this package for the selected date, slot and city. Go back and try another time." className="mt-5" />
      ) : (
        <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Package providers">
          {providers.map((p) => {
            const active = providerId === p.id;
            return (
              <div key={p.id} role="radio" aria-checked={active} tabIndex={0} onClick={() => setProviderId(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setProviderId(p.id); } }} className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-all ${active ? 'border-primary-400 ring-2 ring-primary-500/20 bg-primary-50/40' : 'border-white/60 bg-white/60 hover:border-primary-300'}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${active ? 'border-primary-500 bg-primary-500' : 'border-slate-300'}`}>
                  {active && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
                {p.logo?.url ? (
                  <img src={p.logo.url} alt={p.name} className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600"><FilledIcon name="building" className="h-5 w-5" /></span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-900">{p.name}</span>
                  <span className="block text-xs text-slate-500">{[p.location, p.type].filter(Boolean).join(' · ')}</span>
                  {p.address && <span className="block truncate text-xs text-slate-400">{p.address}</span>}
                  <Link to={`/providers/${p.id}`} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700">
                    View profile <FilledIcon name="arrow-right" className="h-3 w-3" />
                  </Link>
                </span>
                <span className="shrink-0 text-right text-xs">
                  {p.rating > 0 && <span className="block font-bold text-amber-500">★ {p.rating}</span>}
                  {p.distanceKm != null && <span className="block text-slate-400">{p.distanceKm} km away</span>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PaymentStep({ paymentMethod, setPaymentMethod, patient, setPatient }) {
  const set = (k, v) => setPatient({ ...patient, [k]: v });
  const inputCls = 'w-full rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15';
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Payment</h2>
      <p className="mt-0.5 text-sm text-slate-500">Hospitra packages are paid online. Choose a payment method to confirm.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-semibold text-slate-700">Patient name</span><input value={patient.name} onChange={(e) => set('name', e.target.value)} className={inputCls} required /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Phone</span><input value={patient.phone} onChange={(e) => set('phone', e.target.value)} className={inputCls} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Email</span><input type="email" value={patient.email} onChange={(e) => set('email', e.target.value)} className={inputCls} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Age</span><input type="number" min="0" max="130" value={patient.age} onChange={(e) => set('age', e.target.value)} className={inputCls} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Gender</span>
          <select value={patient.gender} onChange={(e) => set('gender', e.target.value)} className={inputCls}>
            <option value="">Select…</option>
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
          </select>
        </label>
      </div>

      <div className="mt-6">
        <span className="mb-2 block text-sm font-semibold text-slate-700">Payment method</span>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PAYMENT_METHODS.map((m) => {
            const active = paymentMethod === m.value;
            return (
              <button key={m.value} type="button" onClick={() => setPaymentMethod(m.value)} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all ${active ? 'border-primary-400 ring-2 ring-primary-500/20 bg-primary-50/40' : 'border-white/60 bg-white/60 hover:border-primary-300'}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-gradient-to-br from-primary-600 to-primary-500 text-white' : 'bg-slate-100 text-slate-500'}`}><FilledIcon name={m.icon} className="h-4 w-4" /></span>
                <span className="font-bold text-slate-900">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PackageConfirmation({ booking, pkg, provider }) {
  const bookedProvider = booking.provider || provider || null;
  const providerName = bookedProvider?.name || '—';
  const providerPlace = bookedProvider?.address || bookedProvider?.location || null;
  return (
    <div className="bg-gradient-to-b from-mint-50/60 via-primary-50/30 to-white min-h-screen">
      <div className="h-wrap pt-28 pb-16">
        <div className="mx-auto max-w-lg rounded-3xl border border-white/60 ring-1 ring-slate-200/50 bg-white/75 backdrop-blur-2xl p-8 text-center shadow-glass-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 text-mint-600">
            <FilledIcon name="check" className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Booking Confirmed!</h1>
          <p className="mt-1 text-sm text-slate-500">Your Hospitra package booking is confirmed.</p>

          <div className="mt-6 rounded-2xl border border-mint-100 bg-mint-50/70 px-5 py-3">
            <div className="text-xs font-bold uppercase tracking-wider text-mint-700">Booking ID</div>
            <div className="text-xl font-black tracking-wide text-mint-700">{booking.bookingId}</div>
          </div>

          <div className="mt-5 space-y-2 rounded-2xl border border-white/60 bg-white/60 backdrop-blur-sm p-5 text-left text-sm">
            <Summary label="Package" value={booking.packageName || pkg?.name} />
            <Summary label="Provider" value={providerName} />
            {providerPlace && <Summary label="Address" value={providerPlace} />}
            <Summary label="Date & slot" value={`${booking.date} · ${booking.slot}`} />
            {booking.paymentStatus && <Summary label="Payment status" value={`${booking.paymentStatus}${booking.paymentMethod ? ` · ${booking.paymentMethod}` : ''}`} />}
            {booking.discount > 0 && <Summary label="Discount" value={`− ₹${Number(booking.discount).toLocaleString('en-IN')}${booking.discountPercent ? ` (${booking.discountPercent}%)` : ''}`} tone="discount" />}
            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-semibold text-slate-500">Amount paid</span>
              <span className="text-lg font-black text-slate-950">₹{Number(booking.amount).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/user-dashboard" className="rounded-full bg-gradient-to-br from-primary-600 to-primary-500 px-6 py-2.5 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua">View Booking</Link>
            <Link to="/services?scope=packages" className="rounded-full border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Book another</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

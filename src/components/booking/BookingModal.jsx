import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { FilledIcon } from '../ui/FilledIcon';
import PaymentSuccess from '../ui/PaymentSuccess';
import { generateDoctorSlots, withoutExpiredSlots, localDateStr } from '../../lib/slots';

const paymentMethods = [
  { value: 'PayOnline', label: 'Pay Online' },
  { value: 'PayAtCentre', label: 'Pay at Centre' },
];

function nextDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  // User-local, not toISOString (UTC) — for IST users between midnight and
  // 05:30 the UTC string is a day behind and "tomorrow" would become today.
  return localDateStr(date);
}

// Guided booking wizard (WEB-008): Hospital (already chosen) → Doctor → Service
// → Slot → Confirm. Reads doctors/services/packages off the enriched `provider`,
// so every existing caller keeps working without new props. A preselected
// `doctor` or `service` simply starts the flow further along.
export default function BookingModal({ isOpen, provider, service, services = [], doctor = null, pkg = null, onClose, onBooked }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const allServices = useMemo(
    () => (services.length ? services : provider?.services || (service ? [service] : [])),
    [services, provider, service],
  );
  const allDoctors = useMemo(() => provider?.doctors || [], [provider]);
  const allPackages = useMemo(() => provider?.packages || [], [provider]);
  // Doctors only make sense at clinics/hospitals; diagnostics are booked as a unit.
  const doctorStepEnabled = provider?.type !== 'diagnostic' && allDoctors.length > 0;

  const steps = doctorStepEnabled ? ['doctor', 'choose', 'slot', 'details'] : ['choose', 'slot', 'details'];
  const STEP_LABEL = { doctor: 'Doctor', choose: 'Service', slot: 'Slot', details: 'Confirm' };

  const [stepIdx, setStepIdx] = useState(0);
  const [doctorId, setDoctorId] = useState(doctor?.id || '');
  const [bookingType, setBookingType] = useState('service'); // 'service' | 'package'
  const [serviceId, setServiceId] = useState(service?.id || '');
  const [packageId, setPackageId] = useState('');
  const [date, setDate] = useState(nextDate());
  const [slot, setSlot] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PayOnline');
  const [patient, setPatient] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', age: user?.age || '', gender: user?.gender || '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [createdBooking, setCreatedBooking] = useState(null);
  const [showPaid, setShowPaid] = useState(false); // payment animation → dismiss → confirmation
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [doctorSlots, setDoctorSlots] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [unitUnavailable, setUnitUnavailable] = useState([]); // blocked/booked slots for unit (service/package) bookings

  const selectedDoctor = useMemo(() => allDoctors.find((d) => d.id === doctorId) || null, [allDoctors, doctorId]);
  const selectedService = useMemo(() => allServices.find((s) => s.id === serviceId) || null, [allServices, serviceId]);
  const selectedPackage = useMemo(() => allPackages.find((p) => p.id === packageId) || null, [allPackages, packageId]);

  // (Re)initialise whenever the modal opens or its entry point changes.
  useEffect(() => {
    if (!isOpen) return;
    const presetDoctor = doctor?.id || '';
    setDoctorId(presetDoctor);
    setCreatedBooking(null);
    setStatus({ type: '', message: '' });
    setDate(nextDate());
    setSlot('');
    // Auto-fill from the signed-in profile — age/gender only when not already
    // typed, so booking for someone else isn't overwritten on reopen.
    setPatient((cur) => ({ ...cur, name: user?.name || cur.name, phone: user?.phone || cur.phone, email: user?.email || cur.email, age: cur.age || user?.age || '', gender: cur.gender || user?.gender || '' }));

    if (pkg?.id) {
      // Came from a package card → book that bundle; jump to the slot step.
      setBookingType('package');
      setPackageId(pkg.id);
      setServiceId('');
      setStepIdx(steps.indexOf('slot'));
    } else if (service?.id) {
      // Came from a service card → book that service; jump to the slot step.
      setBookingType('service');
      setServiceId(service.id);
      setPackageId('');
      setStepIdx(steps.indexOf('slot'));
    } else if (presetDoctor) {
      // Doctor already chosen → auto-select consultation service and skip to slot.
      setBookingType('service');
      const match = allServices.find((s) => (s.specialty || '').toLowerCase() === (doctor.specialty || '').toLowerCase());
      setServiceId(match?.id || allServices[0]?.id || '');
      setPackageId('');
      setStepIdx(steps.indexOf('slot'));
    } else {
      setBookingType('service');
      setServiceId(allServices[0]?.id || '');
      setPackageId('');
      setStepIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, service?.id, doctor?.id, pkg?.id, provider?.id]);

  // Slot source. Doctor → authoritative generated-minus-booked slots for the
  // date. Service → the service's own slots. Package → provider-wide slots
  // (fallback to the first member service's slots), since a bundle isn't tied
  // to one service's calendar.
  useEffect(() => {
    if (!isOpen) return;
    if (bookingType === 'service' && doctorStepEnabled && doctorId && provider?.id && date) {
      let cancelled = false;
      setSlotsLoading(true);
      api.getDoctorSlots(provider.id, doctorId, date)
        .then((res) => { if (!cancelled) { const s = withoutExpiredSlots(res?.slots || [], date); setDoctorSlots(s); setSlot((prev) => (s.includes(prev) ? prev : s[0] || '')); } })
        .catch(() => { if (!cancelled) { setDoctorSlots([]); setSlot(''); } })
        .finally(() => { if (!cancelled) setSlotsLoading(false); });
      return () => { cancelled = true; };
    }
    setDoctorSlots(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, bookingType, doctorId, provider?.id, date, doctorStepEnabled]);

  // Unit (service/package) bookings: fetch the provider's blocked/already-booked
  // slots for the chosen date so they're hidden, not 409'd at submit (ENH-4).
  // Skipped while the doctor step is showing — if a doctor gets picked, the
  // doctor path ignores this set entirely and the fetch would be wasted.
  useEffect(() => {
    const unitPath = isOpen && provider?.id && date
      && !(bookingType === 'service' && doctorStepEnabled && doctorId)
      && steps[stepIdx] !== 'doctor';
    if (!unitPath) { setUnitUnavailable([]); return; }
    let cancelled = false;
    api.getProviderUnavailableSlots(provider.id, date)
      .then((res) => { if (!cancelled) setUnitUnavailable(res?.unavailable || []); })
      .catch(() => { if (!cancelled) setUnitUnavailable([]); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, bookingType, doctorId, doctorStepEnabled, provider?.id, date, stepIdx]);

  const slotOptions = useMemo(() => {
    // Doctor path is already server-filtered (booked/blocked/expired).
    if (bookingType === 'service' && doctorStepEnabled && doctorId) return doctorSlots || [];
    let base;
    if (bookingType === 'package') {
      if (selectedPackage?.slots?.length) base = selectedPackage.slots;
      else {
        const firstMemberId = selectedPackage?.serviceIds?.[0];
        const firstMember = allServices.find((s) => s.id === firstMemberId);
        base = (provider?.availability?.length ? provider.availability : firstMember?.availability) || [];
      }
    } else {
      base = (selectedService?.availability?.length ? selectedService.availability : provider?.availability) || [];
    }
    // Hide blocked/already-booked and (for today) elapsed slots (ENH-4).
    const unavailable = new Set(unitUnavailable);
    return withoutExpiredSlots(base.filter((s) => !unavailable.has(s)), date);
  }, [bookingType, doctorStepEnabled, doctorId, doctorSlots, selectedPackage, selectedService, provider, allServices, unitUnavailable, date]);

  // Default the slot to the first option whenever the option set changes (except
  // the doctor path, which sets its own slot when the fetch resolves).
  useEffect(() => {
    if (bookingType === 'service' && doctorStepEnabled && doctorId) return;
    setSlot((prev) => (slotOptions.includes(prev) ? prev : slotOptions[0] || ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotOptions]);

  // Earliest/latest bookable date for a package (advance notice + valid window).
  const todayStr = new Date().toISOString().slice(0, 10);
  const pkgMinDate = (() => {
    if (bookingType !== 'package' || !selectedPackage) return todayStr;
    let min = todayStr;
    if (selectedPackage.advanceDays) {
      const d = new Date(); d.setDate(d.getDate() + Number(selectedPackage.advanceDays));
      min = d.toISOString().slice(0, 10);
    }
    if (selectedPackage.validFrom && selectedPackage.validFrom > min) min = selectedPackage.validFrom;
    return min;
  })();
  const pkgMaxDate = bookingType === 'package' ? (selectedPackage?.validTo || '') : '';

  // Keep the chosen date within a package's bookable window.
  useEffect(() => {
    if (bookingType !== 'package') return;
    if (date < pkgMinDate) setDate(pkgMinDate);
    else if (pkgMaxDate && date > pkgMaxDate) setDate(pkgMaxDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingType, packageId, pkgMinDate, pkgMaxDate]);

  if (!isOpen || !provider) return null;

  const currentStep = steps[stepIdx];
  const unitPrice = bookingType === 'package'
    ? (selectedPackage?.price || 0)
    : (selectedDoctor && selectedDoctor.fee != null ? Number(selectedDoctor.fee) : (selectedService?.price || 0));
  // Business rule (QA, 2026-07-09): provider-direct bookings carry NO
  // coupon/promo discounts — patients pay the provider's list price. Corporate
  // employees' negotiated rates are applied server-side from their account
  // link; the confirmation shows the final charged amount.
  const total = unitPrice;

  const canBook = bookingType === 'package' ? Boolean(selectedPackage) : Boolean(selectedService);

  // Per-step gate for the Next button.
  const stepValid = (() => {
    if (currentStep === 'doctor') return true; // doctor is optional
    if (currentStep === 'choose') return canBook;
    if (currentStep === 'slot') return Boolean(slot);
    return true;
  })();

  const goNext = () => {
    // Skip service selection when a doctor is already chosen — consultation is the service.
    if (currentStep === 'doctor' && doctorId) {
      setStepIdx(steps.indexOf('slot'));
    } else {
      setStepIdx((i) => Math.min(i + 1, steps.length - 1));
    }
  };
  // Mirror the forward jump: if user picked a doctor and is on slot step,
  // Back should return to the doctor step — not the skipped 'choose' step.
  const goBack = () => {
    if (currentStep === 'slot' && doctorId && doctorStepEnabled) {
      setStepIdx(steps.indexOf('doctor'));
    } else {
      setStepIdx((i) => Math.max(i - 1, 0));
    }
  };

  const pickService = (s) => { setBookingType('service'); setServiceId(s.id); setPackageId(''); };
  const pickPackage = (p) => { setBookingType('package'); setPackageId(p.id); setServiceId(''); };
  // Auto-select the matching consultation service so the booking API has a serviceId
  // even when the user skips the choose step via doctor selection.
  const pickDoctor = (id) => {
    setDoctorId(id);
    if (id) {
      const doc = allDoctors.find((d) => d.id === id);
      const match = allServices.find((s) => (s.specialty || '').toLowerCase() === (doc?.specialty || '').toLowerCase());
      setServiceId(match?.id || allServices[0]?.id || '');
      setBookingType('service');
      setPackageId('');
    } else {
      // Doctor deselected — reset to first available service so canBook stays valid
      setServiceId(allServices[0]?.id || '');
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    if (!canBook) {
      setStatus({ type: 'error', message: 'Pick a service or package to continue.' });
      return;
    }
    setIsSubmitting(true);
    setStatus({ type: '', message: '' });
    try {
      const booking = await api.createBooking({
        providerId: provider.id,
        date,
        slot,
        paymentMethod,
        patient,
        ...(bookingType === 'package'
          ? { packageId: selectedPackage.id }
          : { serviceId: selectedService.id, ...(doctorStepEnabled && doctorId ? { doctorId } : {}) }),
      });
      setCreatedBooking(booking);
      if (booking.amount > 0) setShowPaid(true);
      setStatus({ type: 'success', message: `Booking ${booking.bookingId} created. You'll see confirmation + alerts in your dashboard.` });
      onBooked?.(booking);
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(11,18,38,0.55)] px-4 py-6 backdrop-blur-sm">
      {showPaid && createdBooking && (
        <PaymentSuccess
          message={createdBooking.paymentMethod === 'PayAtCentre' ? 'Booking confirmed' : 'Payment successful'}
          amountLabel={`₹${Number(createdBooking.amount || 0).toLocaleString('en-IN')}`}
          reference={createdBooking.bookingId}
          onClose={() => setShowPaid(false)}
        />
      )}
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white/90 backdrop-blur-2xl shadow-glass-lg border border-white/60">
        {/* Header + step rail */}
        <div className="sticky top-0 z-10 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-500">Book an appointment</p>
              <h2 className="text-xl font-bold text-slate-950">{provider.name}</h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close booking">
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
          {!createdBooking && (
            <div className="mt-3 flex items-center gap-1.5">
              {steps.map((s, i) => (
                <React.Fragment key={s}>
                  <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${i === stepIdx ? 'bg-gradient-to-br from-primary-600 to-primary-500 text-white shadow-glow-aqua' : i < stepIdx ? 'bg-primary-50/80 border border-primary-200/70 text-primary-700' : 'bg-white/60 border border-white/60 text-slate-500'}`}>
                    <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${i < stepIdx ? 'bg-primary-500 text-white' : i === stepIdx ? 'bg-white/25' : 'bg-slate-200'}`}>{i < stepIdx ? '✓' : i + 1}</span>
                    {STEP_LABEL[s]}
                  </div>
                  {i < steps.length - 1 && <div className={`h-px flex-1 ${i < stepIdx ? 'bg-primary-300' : 'bg-slate-200'}`} />}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        <div className="p-6">
          {createdBooking ? (
            <Confirmation booking={createdBooking} onClose={onClose} />
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
              <div className="min-h-[320px]">
                <AnimatePresence mode="wait">
                  <motion.div key={currentStep} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                    {currentStep === 'doctor' && (
                      <DoctorStep doctors={allDoctors} doctorId={doctorId} onPick={pickDoctor} />
                    )}
                    {currentStep === 'choose' && (
                      <ChooseStep
                        services={allServices}
                        packages={allPackages}
                        showPackages={!doctorId}
                        bookingType={bookingType}
                        serviceId={serviceId}
                        packageId={packageId}
                        onPickService={pickService}
                        onPickPackage={pickPackage}
                        doctor={selectedDoctor}
                      />
                    )}
                    {currentStep === 'slot' && !canBook && (
                      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                        No bookable service is available for this doctor. Please contact the provider or go back and choose a different doctor.
                      </div>
                    )}
                    {currentStep === 'slot' && (
                      <SlotStep
                        date={date}
                        setDate={setDate}
                        slot={slot}
                        setSlot={setSlot}
                        slotOptions={slotOptions}
                        slotsLoading={slotsLoading}
                        isDoctor={Boolean(doctorStepEnabled && doctorId && bookingType === 'service')}
                        minDate={bookingType === 'package' ? pkgMinDate : todayStr}
                        maxDate={pkgMaxDate}
                        pkgRules={bookingType === 'package' ? selectedPackage : null}
                      />
                    )}
                    {currentStep === 'details' && (
                      <DetailsStep patient={patient} setPatient={setPatient} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Summary sidebar */}
              <aside className="space-y-4 rounded-2xl border border-white/60 bg-white/60 backdrop-blur-xl shadow-glass p-5 h-max">
                <div>
                  <p className="text-sm text-slate-500">Provider</p>
                  <p className="font-bold text-slate-950">{provider.name}</p>
                  <p className="text-sm text-slate-600">{provider.location}</p>
                </div>
                <div className="rounded-xl bg-white/80 border border-white/60 p-4 space-y-1.5 text-sm">
                  {selectedDoctor && bookingType === 'service' && <Row label="Doctor" value={selectedDoctor.name} />}
                  {/* BUG-6: a doctor booking is a consultation — never surface the
                      underlying service name (e.g. "Blood Pressure Check"). */}
                  <Row
                    label={bookingType === 'package' ? 'Package' : 'Service'}
                    value={
                      bookingType === 'package'
                        ? (selectedPackage?.name || '—')
                        : (selectedDoctor ? 'Consultation' : (selectedService?.name || '—'))
                    }
                  />
                  <Row label="Date" value={date || '—'} />
                  <Row label="Slot" value={slot || '—'} />
                  <div className="flex justify-between pt-1.5">
                    <span className="text-slate-500">{bookingType === 'package' ? 'Bundle price' : (selectedDoctor ? 'Consultation fee' : 'Price')}</span>
                    <span className="font-semibold text-slate-900">{unitPrice === 0 ? 'Free' : `Rs ${unitPrice}`}</span>
                  </div>

                  <div className="mt-2 border-t border-slate-200 pt-2 flex justify-between text-lg font-black text-slate-950">
                    <span>Total</span>
                    <span>{total === 0 ? 'Free' : `Rs ${total}`}</span>
                  </div>
                </div>

                {currentStep === 'details' && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">Payment method</span>
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15">
                      {paymentMethods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </label>
                )}

                {status.message && (
                  <div className={`rounded-xl px-4 py-3 text-sm ${status.type === 'success' ? 'bg-mint-50 text-mint-700' : 'bg-rose-50 text-rose-800'}`}>{status.message}</div>
                )}
              </aside>
            </div>
          )}
        </div>

        {/* Footer nav */}
        {!createdBooking && (
          <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-slate-200/70 bg-white/90 backdrop-blur-xl px-6 py-4">
            <button type="button" onClick={stepIdx === 0 ? onClose : goBack} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              {stepIdx === 0 ? 'Cancel' : 'Back'}
            </button>
            {currentStep === 'details' ? (
              <button type="button" onClick={handleSubmit} disabled={isSubmitting || !slot || !canBook} className="rounded-full bg-gradient-to-br from-primary-600 to-primary-500 px-6 py-2.5 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? 'Confirming…' : user ? 'Confirm booking' : 'Login to book'}
              </button>
            ) : (
              <button type="button" onClick={goNext} disabled={!stepValid} className="rounded-full bg-gradient-to-br from-primary-600 to-primary-500 px-6 py-2.5 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-700 shadow-glow-aqua disabled:cursor-not-allowed disabled:opacity-60">
                {currentStep === 'doctor' && !doctorId ? 'Skip — book directly' : 'Continue'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function Row({ label, value }) {
  return <div className="flex justify-between gap-3"><span className="text-slate-500">{label}</span><span className="font-semibold text-slate-900 text-right truncate">{value}</span></div>;
}

function DoctorStep({ doctors, doctorId, onPick }) {
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-900">Choose a doctor</h3>
      <p className="text-sm text-slate-500 mt-0.5">Pick a doctor for a consultation, or skip to book a service or test directly.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {doctors.map((d) => {
          const active = doctorId === d.id;
          const n = (d.dailySlots || generateDoctorSlots(d)).length;
          return (
            <button key={d.id} type="button" onClick={() => onPick(active ? '' : d.id)} className={`flex gap-3 rounded-2xl border p-4 text-left transition-all ${active ? 'border-primary-400 ring-2 ring-primary-500/20 bg-primary-50/40' : 'border-white/60 bg-white/60 hover:border-primary-300'}`}>
              {d.photo ? (
                <img src={d.photo} alt={d.name} className="h-12 w-12 shrink-0 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700"><FilledIcon name="user" className="h-6 w-6" /></div>
              )}
              <div className="min-w-0">
                <div className="font-bold text-slate-900">{d.name}</div>
                <div className="text-xs text-slate-500">{[d.specialty, d.experience].filter(Boolean).join(' · ')}</div>
                <div className="mt-1 text-xs font-semibold text-emerald-600">{n > 0 ? `${d.consultationMinutes}-min · ${n} slots/day` : 'No slots published'}</div>
                {d.fee != null && <div className="text-xs font-bold text-primary-700 mt-0.5">₹{d.fee}</div>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ChooseStep({ services, packages, showPackages, bookingType, serviceId, packageId, onPickService, onPickPackage, doctor }) {
  // Group services by category for a tidy, scannable list (General/Lab/etc).
  const visible = doctor
    ? services // doctor flow: any service can be the consult
    : services;
  const categories = [...new Set(visible.map((s) => s.category || 'Other'))];
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-900">{doctor ? `Service with ${doctor.name}` : 'What would you like to book?'}</h3>
      <p className="text-sm text-slate-500 mt-0.5">{doctor ? 'Pick the consultation or service for this doctor.' : 'Choose a service, test, or a health package.'}</p>

      {showPackages && packages.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">Health packages</div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {packages.map((p) => {
              const active = bookingType === 'package' && packageId === p.id;
              return (
                <button key={p.id} type="button" onClick={() => onPickPackage(p)} className={`rounded-2xl border p-4 text-left transition-all ${active ? 'border-indigo-500 ring-2 ring-indigo-200 bg-indigo-50/40' : 'border-slate-200 hover:border-indigo-300'}`}>
                  <div className="flex gap-3">
                    {p.image && <img src={p.image} alt={p.name} className="h-12 w-12 shrink-0 rounded-xl object-cover border border-slate-200" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900">{p.name}</span>
                        <span className="font-bold text-indigo-700">₹{(p.price || 0).toLocaleString('en-IN')}</span>
                      </div>
                      {p.services?.length > 0 && <p className="mt-1 text-xs text-slate-500 line-clamp-2">{p.services.map((s) => s.name).join(' · ')}</p>}
                      {p.universalPackageId && <span className="mt-2 inline-block rounded-full bg-indigo-100 text-indigo-700 px-2 py-0.5 text-[10px] font-bold uppercase">Corporate-eligible</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {categories.map((cat) => (
          <div key={cat}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{cat}</div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {visible.filter((s) => (s.category || 'Other') === cat).map((s) => {
                const active = bookingType === 'service' && serviceId === s.id;
                return (
                  <button key={s.id} type="button" onClick={() => onPickService(s)} className={`rounded-2xl border p-4 text-left transition-all ${active ? 'border-primary-400 ring-2 ring-primary-500/20 bg-primary-50/40' : 'border-white/60 bg-white/60 hover:border-primary-300'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{s.name}</span>
                      <span className="font-bold text-primary-700">{s.price ? `₹${s.price}` : 'Free'}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{[s.serviceType, s.duration].filter(Boolean).join(' · ')}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {visible.length === 0 && !packages.length && <p className="text-sm text-slate-500">This provider has no bookable services yet.</p>}
      </div>
    </div>
  );
}

function SlotStep({ date, setDate, slot, setSlot, slotOptions, slotsLoading, isDoctor, minDate, maxDate, pkgRules }) {
  const ruleBits = [];
  if (pkgRules?.advanceDays) ruleBits.push(`${pkgRules.advanceDays} day(s) advance notice`);
  if (pkgRules?.dailyCapacity) ruleBits.push(`limited to ${pkgRules.dailyCapacity}/day`);
  if (pkgRules?.validFrom || pkgRules?.validTo) ruleBits.push(`bookable ${pkgRules.validFrom || '…'} → ${pkgRules.validTo || '…'}`);
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-900">Pick a date & time</h3>
      <p className="text-sm text-slate-500 mt-0.5">{isDoctor ? 'These are the doctor’s open slots for the selected day.' : 'Available slots for this booking.'}</p>

      {ruleBits.length > 0 && (
        <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-xs font-semibold text-indigo-700">
          Booking rules: {ruleBits.join(' · ')}
        </div>
      )}

      <label className="mt-4 block">
        <span className="mb-2 block text-sm font-semibold text-slate-700">Date</span>
        <input type="date" value={date} min={minDate || new Date().toISOString().slice(0, 10)} max={maxDate || undefined} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
      </label>

      <div className="mt-4">
        <span className="mb-2 block text-sm font-semibold text-slate-700">Time slot</span>
        {slotsLoading ? (
          <p className="text-sm text-slate-500">Loading slots…</p>
        ) : slotOptions.length === 0 ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">No open slots on this date — try another day.</p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {slotOptions.map((s) => {
              const active = slot === s;
              return (
                <button key={s} type="button" onClick={() => setSlot(s)} className={`rounded-xl py-2.5 text-xs font-bold transition-colors ${active ? 'bg-gradient-to-br from-primary-600 to-primary-500 text-white shadow-glow-aqua' : 'border border-white/60 bg-white/70 text-slate-700 hover:border-primary-400 hover:text-primary-500'}`}>
                  {s}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function DetailsStep({ patient, setPatient }) {
  const set = (k, v) => setPatient({ ...patient, [k]: v });
  const inputCls = 'w-full rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15';
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-900">Patient details</h3>
      <p className="text-sm text-slate-500 mt-0.5">Who is this appointment for?</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-semibold text-slate-700">Patient name</span><input value={patient.name} onChange={(e) => set('name', e.target.value)} className={inputCls} required /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Phone number</span><input value={patient.phone} onChange={(e) => set('phone', e.target.value)} className={inputCls} required /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Email</span><input type="email" value={patient.email} onChange={(e) => set('email', e.target.value)} className={inputCls} required /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Age</span><input value={patient.age} onChange={(e) => set('age', e.target.value)} className={inputCls} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Gender</span><input value={patient.gender} onChange={(e) => set('gender', e.target.value)} className={inputCls} /></label>
      </div>
    </div>
  );
}

function Confirmation({ booking, onClose }) {
  const provider = booking.provider;
  const pt = booking.patient || {};
  const mapsUrl = provider?.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(provider.location)}` : null;
  const payLabel = booking.paymentMethod === 'PayAtCentre' ? 'Pay at Centre' : 'Pay Online';
  const payStatusLabel = booking.paymentStatus === 'pay_at_center' ? 'Pending (pay at centre)' : booking.paymentStatus === 'paid' ? 'Paid' : booking.paymentStatus || '—';
  return (
    <div className="py-6">
      <div className="text-center mb-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 text-mint-600">
          <FilledIcon name="check" className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-2xl font-bold text-slate-900">Booking Confirmed</h3>
        <p className="mt-1 text-slate-500">Your appointment has been booked successfully.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Patient Details */}
        <div className="rounded-2xl border border-white/60 bg-white/60 shadow-glass p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-primary-700 mb-3">Patient Details</div>
          <div className="space-y-1.5 text-sm">
            <ConfRow label="Name" value={pt.name || '—'} />
            {pt.age && <ConfRow label="Age" value={`${pt.age}Y`} />}
            {pt.gender && <ConfRow label="Gender" value={pt.gender} />}
            {pt.phone && <ConfRow label="Mobile" value={pt.phone} />}
          </div>
        </div>

        {/* Appointment Details */}
        <div className="rounded-2xl border border-white/60 bg-white/60 shadow-glass p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-primary-700 mb-3">Appointment Details</div>
          <div className="space-y-1.5 text-sm">
            <ConfRow label="Booking ID" value={booking.bookingId} />
            <ConfRow label="Service" value={booking.serviceLabel || (booking.doctor ? 'Consultation' : (booking.service?.name || booking.packageName || '—'))} />
            {booking.doctor && <ConfRow label="Doctor" value={booking.doctor.name} />}
            <ConfRow label="Date" value={booking.date} />
            <ConfRow label="Time" value={booking.slot} />
            <ConfRow label="Payment" value={payLabel} />
            <ConfRow label="Status" value={payStatusLabel} />
          </div>
        </div>

        {/* Hospital / Provider Details */}
        {provider && (
          <div className="rounded-2xl border border-white/60 bg-white/60 shadow-glass p-4 md:col-span-2">
            <div className="text-xs font-bold uppercase tracking-wider text-primary-700 mb-3">Provider Details</div>
            <div className="grid sm:grid-cols-2 gap-1.5 text-sm">
              <ConfRow label="Name" value={provider.name} />
              {provider.location && <ConfRow label="Address" value={provider.location} />}
              {provider.email && <ConfRow label="Email" value={provider.email} />}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-3 justify-center">
        {mapsUrl && (
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
            <FilledIcon name="location" className="h-4 w-4 text-rose-500" /> View on Maps
          </a>
        )}
        <a href="/user-dashboard" className="inline-flex items-center gap-2 rounded-full border border-primary-200 px-5 py-2.5 text-sm font-bold text-primary-500 hover:bg-primary-50">
          View Booking
        </a>
        <button type="button" onClick={onClose} className="rounded-full bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
          Done
        </button>
      </div>
    </div>
  );
}

function ConfRow({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 shrink-0 w-24">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </div>
  );
}

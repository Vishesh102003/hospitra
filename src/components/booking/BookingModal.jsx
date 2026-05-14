import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const paymentMethods = [
  { value: 'UPI', label: 'UPI' },
  { value: 'Card', label: 'Card' },
  { value: 'NetBanking', label: 'Net Banking' },
  { value: 'Wallet', label: 'Wallet' },
  { value: 'Cash', label: 'Pay at center' },
];

function nextDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

export default function BookingModal({ isOpen, provider, service, services = [], onClose, onBooked }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedServiceId, setSelectedServiceId] = useState(service?.id || services[0]?.id || '');
  const [date, setDate] = useState(nextDate());
  const [slot, setSlot] = useState('');
  const [coupon, setCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [patient, setPatient] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    age: '',
    gender: '',
  });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [createdBooking, setCreatedBooking] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableServices = services.length ? services : service ? [service] : [];
  const selectedService = useMemo(
    () => availableServices.find((item) => item.id === selectedServiceId) || availableServices[0],
    [availableServices, selectedServiceId],
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedServiceId(service?.id || services[0]?.id || '');
    setPatient((current) => ({
      ...current,
      name: user?.name || current.name,
      phone: user?.phone || current.phone,
      email: user?.email || current.email,
    }));
    setCreatedBooking(null);
    setStatus({ type: '', message: '' });
  }, [isOpen, service?.id, services, user]);

  useEffect(() => {
    if (selectedService?.availability?.length) {
      setSlot(selectedService.availability[0]);
    } else if (provider?.availability?.length) {
      setSlot(provider.availability[0]);
    }
  }, [selectedService, provider]);

  if (!isOpen || !provider) return null;

  const discountPercent = coupon.toUpperCase() === 'HOSPITRA10' ? 10 : coupon.toUpperCase().startsWith('CORP') ? 30 : 0;
  const discount = Math.round(((selectedService?.price || 0) * discountPercent) / 100);
  const total = Math.max(0, (selectedService?.price || 0) - discount);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: '', message: '' });
    try {
      const booking = await api.createBooking({
        providerId: provider.id,
        serviceId: selectedService.id,
        date,
        slot,
        coupon,
        paymentMethod,
        patient,
      });
      setCreatedBooking(booking);
      setStatus({ type: 'success', message: `Booking ${booking.bookingId} created. Provider confirmation and alerts are now visible in dashboards.` });
      onBooked?.(booking);
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Appointment Booking</p>
            <h2 className="text-xl font-bold text-slate-950">{provider.name}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close booking">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 p-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            {!user && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Login or create an account to confirm the booking.
              </div>
            )}

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Select service</span>
              <select value={selectedServiceId} onChange={(event) => setSelectedServiceId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 focus:border-primary-500 focus:ring-2 focus:ring-primary-200">
                {availableServices.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} - {item.price === 0 ? 'Free discovery' : `Rs ${item.price}`}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Choose date</span>
                <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setDate(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Choose slot</span>
                <select value={slot} onChange={(event) => setSlot(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" required>
                  {(selectedService?.availability?.length ? selectedService.availability : provider.availability || []).map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Patient name</span>
                <input value={patient.name} onChange={(event) => setPatient({ ...patient, name: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Phone number</span>
                <input value={patient.phone} onChange={(event) => setPatient({ ...patient, phone: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
                <input type="email" value={patient.email} onChange={(event) => setPatient({ ...patient, email: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" required />
              </label>
              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Age</span>
                  <input value={patient.age} onChange={(event) => setPatient({ ...patient, age: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Gender</span>
                  <input value={patient.gender} onChange={(event) => setPatient({ ...patient, gender: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-200" />
                </label>
              </div>
            </div>
          </div>

          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div>
              <p className="text-sm text-slate-500">Provider</p>
              <p className="font-bold text-slate-950">{provider.name}</p>
              <p className="text-sm text-slate-600">{provider.location}</p>
            </div>

            <div className="rounded-xl bg-white p-4">
              <div className="flex justify-between text-sm">
                <span>Service price</span>
                <span>{selectedService?.price === 0 ? 'Free discovery' : `Rs ${selectedService?.price || 0}`}</span>
              </div>
              <label className="mt-4 block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Discount code</span>
                <input value={coupon} onChange={(event) => setCoupon(event.target.value)} placeholder="HOSPITRA10 or CORP30" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="mt-3 flex justify-between text-sm text-emerald-700">
                <span>Discount</span>
                <span>{discount ? `- Rs ${discount}` : 'No discount'}</span>
              </div>
              <div className="mt-3 border-t border-slate-200 pt-3">
                <div className="flex justify-between text-lg font-black text-slate-950">
                  <span>Total</span>
                  <span>{total === 0 ? 'Free' : `Rs ${total}`}</span>
                </div>
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Payment method</span>
              <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
                {paymentMethods.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>

            {status.message && (
              <div className={`rounded-xl px-4 py-3 text-sm ${status.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                {status.message}
              </div>
            )}

            {createdBooking ? (
              <button type="button" onClick={onClose} className="w-full rounded-full bg-slate-900 px-5 py-3 font-bold text-white hover:bg-slate-800">
                Close
              </button>
            ) : (
              <button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-primary-600 px-5 py-3 font-bold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? 'Confirming...' : user ? 'Confirm Booking' : 'Login to Book'}
              </button>
            )}
          </aside>
        </form>
      </div>
    </div>
  );
}

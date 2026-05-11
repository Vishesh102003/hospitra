import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { userDashboard } from '../data/content';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { SkeletonCard, EmptyState } from '../components/ui/Skeleton';

export default function UserDashboard() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [active, setActive] = useState('My Bookings');
  const [message, setMessage] = useState('');

  const load = () => {
    api.getUserDashboard().then(setData).catch((error) => setMessage(error.message));
    api.getReminders().then(setReminders).catch(() => {});
    api.getInvoices().then(setInvoices).catch(() => {});
  };

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login?redirect=/user-dashboard');
    else load();
  }, [isLoading, user, navigate]);

  const cancel = async (id) => {
    await api.cancelBooking(id);
    setMessage('Booking cancelled.');
    load();
  };

  return (
    <main className="h-page bg-white">
      <section className="bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white pt-28 pb-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="h-wrap relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="text-xs font-bold tracking-[0.22em] text-amber-300 uppercase">User Dashboard</div>
            <h1 className="font-serif font-bold mt-3 text-4xl md:text-5xl">My Hospitra</h1>
            <p className="mt-3 text-lg text-primary-100/90">{data?.profile?.name ? `Signed in as ${data.profile.name}` : 'Loading account activity…'}</p>
          </div>
          <Link to="/services" className="inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-primary-900 px-6 py-3 text-sm font-bold shadow-lg shadow-amber-400/30 transition-colors">Book New Service →</Link>
        </div>
      </section>
      <section className="h-wrap py-12">
        {message && <div className="mb-6 rounded-2xl bg-primary-50 p-4 text-primary-700 border border-primary-100">{message}</div>}

        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="h-card p-4">
            {userDashboard.map((item) => (
              <button key={item} onClick={() => setActive(item)} className={`block w-full rounded-2xl px-4 py-3 text-left font-semibold transition-colors ${active === item ? 'bg-primary-700 text-white shadow-md shadow-primary-200' : 'text-slate-600 hover:bg-primary-50 hover:text-primary-800'}`}>
                {item}
              </button>
            ))}
          </aside>

          <section className="h-card p-6">
            {active === 'My Bookings' && (
              <Panel title="My Bookings">
                {!data && (<><SkeletonCard /><SkeletonCard /></>)}
                {data && (data.bookings || []).length === 0 && (
                  <EmptyState icon="📅" title="No bookings yet" hint="Book your first consultation, diagnostic, or wellness package." action={<Link to="/services" className="h-primary-btn px-5 py-2.5 text-sm">Browse services</Link>} />
                )}
                {(data?.bookings || []).map((booking) => (
                  <div key={booking.id} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex flex-col justify-between gap-3 md:flex-row">
                      <div>
                        <h3 className="font-semibold text-slate-950">{booking.service?.name}</h3>
                        <p className="mt-1 text-slate-600">{booking.provider?.name} - {booking.date} at {booking.slot}</p>
                        <p className="mt-1 text-sm text-slate-500">Booking ID {booking.bookingId} - {booking.status}</p>
                      </div>
                      <div className="md:text-right">
                        <p className="font-semibold text-primary-700">{booking.amount ? `Rs ${booking.amount}` : 'Free'}</p>
                        {!['cancelled', 'completed', 'rejected'].includes(booking.status) && <button onClick={() => cancel(booking.id)} className="mt-2 rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700">Cancel</button>}
                        {['completed', 'confirmed'].includes(booking.status) && !booking.rated && (
                          <RateBooking booking={booking} onRated={(msg) => { setMessage(msg); load(); }} />
                        )}
                        {booking.rated && <p className="mt-2 text-xs text-amber-700">★ Rated {booking.userRating}/5</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </Panel>
            )}
            {active === 'Reminders' && (
              <Panel title="Upcoming reminders">
                {reminders.length === 0 && <p className="text-sm text-slate-500">No upcoming appointments. Reminders go out 24 hours before via SMS, Email, and WhatsApp.</p>}
                {reminders.map((booking) => (
                  <div key={booking.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <h3 className="font-semibold text-slate-950">{booking.service?.name}</h3>
                    <p className="mt-1 text-slate-700">{booking.provider?.name} — {booking.date} at {booking.slot}</p>
                    <p className="mt-1 text-xs text-amber-800">Reminder will be sent 24h before. Booking ID {booking.bookingId}</p>
                  </div>
                ))}
              </Panel>
            )}
            {active === 'Disputes' && (
              <Panel title="Disputes & refunds">
                <p className="text-sm text-slate-600 mb-4">Have an issue with a booking? File a dispute — our admin team responds within 48 hours.</p>
                <Link to="/disputes" className="h-primary-btn px-6 py-3 text-sm">Open Resolution Centre →</Link>
              </Panel>
            )}
            {active === 'Invoices' && (
              <Panel title="Invoices & GST">
                {invoices.length === 0 && <p className="text-sm text-slate-500">Paid bookings generate a GST invoice automatically.</p>}
                {invoices.map((invoice) => (
                  <div key={invoice.id} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold text-slate-950">{invoice.invoiceNumber}</h3>
                        <p className="text-xs text-slate-500">{invoice.booking?.provider?.name} · {invoice.issuedAt?.slice(0, 10)}</p>
                      </div>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">{invoice.paymentStatus}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <Info label="Taxable" value={`₹${invoice.taxableValue}`} />
                      <Info label="CGST 9%" value={`₹${invoice.cgst}`} />
                      <Info label="SGST 9%" value={`₹${invoice.sgst}`} />
                      <Info label="Total" value={`₹${invoice.total}`} />
                    </div>
                  </div>
                ))}
              </Panel>
            )}
            {active === 'My Reports' && (
              <Panel title="My Reports">
                {(data?.reports || []).map((report) => (
                  <div key={report.id} className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="font-semibold text-slate-950">{report.title}</h3>
                    <p className="mt-1 text-slate-600">{report.providerName}</p>
                    <p className="mt-2 text-sm text-slate-500">{report.summary}</p>
                  </div>
                ))}
              </Panel>
            )}
            {active === 'My Profile' && (
              <Panel title="My Profile">
                <ProfileEditor profile={data?.profile} onSaved={(msg) => { setMessage(msg); load(); }} />
              </Panel>
            )}
            {active === 'Notifications' && (
              <Panel title="Notifications">
                {(data?.notifications || []).map((notification) => (
                  <div key={notification.id} className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold text-primary-700">{notification.channel}</p>
                    <h3 className="font-semibold text-slate-950">{notification.title}</h3>
                    <p className="text-slate-600">{notification.message}</p>
                  </div>
                ))}
              </Panel>
            )}
            {active === 'Payment History' && (
              <Panel title="Payment History">
                {(data?.payments || []).map((payment) => (
                  <div key={payment.id} className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="font-semibold text-slate-950">{payment.bookingId}</h3>
                    <p className="text-slate-600">{payment.providerName} - Rs {payment.amount} - {payment.status}</p>
                  </div>
                ))}
              </Panel>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

function Panel({ title, children }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold text-slate-950">{title}</h2>
      <div className="mt-5 grid gap-4">{children}</div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-950">{value || '-'}</p>
    </div>
  );
}

function ProfileEditor({ profile, onSaved }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', age: '', gender: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) setForm({
      name: profile.name || '',
      phone: profile.phone || '',
      email: profile.email || '',
      age: profile.age || '',
      gender: profile.gender || '',
    });
  }, [profile]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateUserProfile(form);
      onSaved('Profile saved.');
    } catch (err) {
      onSaved(err.message);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <Field label="Full name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" /></Field>
      <Field label="Phone"><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="h-input" /></Field>
      <Field label="Email"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="h-input" /></Field>
      <Field label="Age"><input type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} className="h-input" /></Field>
      <Field label="Gender" wide>
        <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })} className="h-input">
          <option value="">Select…</option>
          <option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option>
        </select>
      </Field>
      <div className="md:col-span-2">
        <button disabled={saving} className="h-primary-btn px-6 py-3 disabled:opacity-50">{saving ? 'Saving…' : 'Save profile'}</button>
      </div>
    </form>
  );
}

function RateBooking({ booking, onRated }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await api.rateBooking(booking.id, { rating, comment });
      onRated('Thanks for the rating!');
      setOpen(false);
    } catch (e) { onRated(e.message); }
    finally { setSaving(false); }
  };

  if (!open) return <button onClick={() => setOpen(true)} className="mt-2 rounded-full border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-700">Rate visit</button>;

  return (
    <div className="mt-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-left">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} onClick={() => setRating(value)} className={`text-2xl ${value <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional feedback…" className="mt-2 w-full rounded-lg border border-slate-200 p-2 text-sm" />
      <div className="mt-2 flex gap-2">
        <button onClick={submit} disabled={saving} className="rounded-full bg-primary-600 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">{saving ? 'Saving…' : 'Submit'}</button>
        <button onClick={() => setOpen(false)} className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold">Cancel</button>
      </div>
    </div>
  );
}

function Field({ label, children, wide }) {
  return (
    <label className={`block ${wide ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{label}</span>
      {children}
    </label>
  );
}

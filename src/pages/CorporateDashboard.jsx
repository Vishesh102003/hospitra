import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const CORPORATE_DATA = {
  topConcerns: [
    { name: 'Hypertension screenings', bookings: '312 bookings', percent: '78%', color: 'bg-rose-600', width: 'w-[78%]' },
    { name: 'Diabetes panels', bookings: '248 bookings', percent: '62%', color: 'bg-amber-500', width: 'w-[62%]' },
    { name: 'Lipid profile', bookings: '196 bookings', percent: '50%', color: 'bg-indigo-600', width: 'w-[50%]' },
    { name: 'Mental wellness sessions', bookings: '142 bookings', percent: '36%', color: 'bg-slate-800', width: 'w-[36%]' },
    { name: 'Vision check', bookings: '128 bookings', percent: '32%', color: 'bg-emerald-600', width: 'w-[32%]' },
    { name: 'Maternity care', bookings: '64 bookings', percent: '16%', color: 'bg-primary-600', width: 'w-[16%]' }
  ],
  activePlans: [
    { name: 'Acme Care · L1', details: 'All employees', price: '₹400 / mo', enrolled: '1,148 enrolled' },
    { name: 'Acme Care · L2', details: 'Tech & R&D + family', price: '₹1,200 / mo', enrolled: '412 enrolled' },
    { name: 'Acme Wellness', details: 'Optional · therapy + fitness', price: '₹300 / mo', enrolled: '286 enrolled' }
  ],
  upcomingCamps: [
    { month: 'Mar', day: '12', title: 'Eye check + fitting', details: 'Whitefield campus · Lenskart × Hospitra', signedUp: '84 signed up' },
    { month: 'Mar', day: '22', title: 'Cardiac screen', details: 'Manyata HQ · Apollo team · 4 doctors', signedUp: '56 signed up' },
    { month: 'Apr', day: '04', title: 'Mental health day', details: 'All locations · virtual · 12 therapists', signedUp: '142 signed up' }
  ],
  adoptionLocation: [
    { name: 'Whitefield HQ', percent: '96%', fraction: '486 of 506', color: 'bg-emerald-500', width: 'w-[96%]' },
    { name: 'Manyata', percent: '92%', fraction: '284 of 308', color: 'bg-emerald-500', width: 'w-[92%]' },
    { name: 'Pune', percent: '88%', fraction: '212 of 240', color: 'bg-indigo-500', width: 'w-[88%]' },
    { name: 'Hyderabad', percent: '84%', fraction: '126 of 150', color: 'bg-primary-500', width: 'w-[84%]' },
    { name: 'Mumbai', percent: '64%', fraction: '40 of 62', color: 'bg-amber-500', width: 'w-[64%]' }
  ],
  activeNudges: [
    { title: 'Quarterly diabetes panel', details: '382 employees due · ₹999 covered', action: 'Send', actionColor: 'bg-amber-500 text-white' },
    { title: 'Eye exam reminder', details: '612 due · campaign live since Feb', action: 'Boost', actionColor: 'bg-amber-500 text-white' },
    { title: 'Mental health Mondays', details: 'Weekly therapy slot promo', action: 'Edit', actionColor: 'bg-slate-700 text-slate-300 border border-slate-600' }
  ]
};

const SIDEBAR_MENU = [
  { section: 'Overview', items: [
    { label: 'Members', icon: 'users', active: true, badge: '1,248' },
    { label: 'Plans', icon: 'document' },
    { label: 'Bookings', icon: 'calendar' },
    { label: 'Wellness analytics', icon: 'chart-bar' },
  ]},
  { section: 'Programs', items: [
    { label: 'On-site camps', icon: 'heart' },
    { label: 'Wellness nudges', icon: 'speakerphone' },
  ]},
  { section: 'Account', items: [
    { label: 'Billing', icon: 'credit-card' },
    { label: 'Settings', icon: 'cog' },
  ]}
];

export default function CorporateDashboard() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState('Members');

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/corporate-dashboard');
    if (user.role !== 'corporate' && user.role !== 'admin') return navigate('/');
  }, [user, isLoading, navigate]);

  if (isLoading || !user || (user.role !== 'corporate' && user.role !== 'admin')) return null;

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-primary-50 via-slate-50 to-white overflow-hidden text-slate-900 font-sans fixed inset-0 z-50">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-[#0c1322] text-slate-300 flex flex-col h-full">
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-primary-600 text-white font-serif font-bold text-lg">
            h
          </div>
          <div>
            <div className="text-sm font-bold text-white">Hospitra</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Corporate · Acme Inc</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 hide-scrollbar space-y-8">
          {SIDEBAR_MENU.map((group, idx) => (
            <div key={idx} className="px-4">
              <div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.section}
              </div>
              <ul className="space-y-1">
                {group.items.map(item => (
                  <li key={item.label}>
                    <button
                      onClick={() => setActiveItem(item.label)}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
                        activeItem === item.label ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/50 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <FilledIcon name={item.icon} className={`h-4 w-4 ${activeItem === item.label ? 'text-amber-500' : 'text-slate-500'}`} />
                        {item.label}
                      </div>
                      {item.badge && (
                        <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 lg:p-12">
        {activeItem !== 'Members' ? <CorporateSection name={activeItem} /> :
        <div className="mx-auto max-w-6xl space-y-8">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-primary-700 mb-2">Acme Inc · 1,248 Employees · 14 Locations</div>
              <h1 className="font-serif text-4xl font-bold text-slate-900">Wellness, in one dashboard.</h1>
            </div>
            <div className="flex gap-3">
              <button className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 shadow-sm">
                <FilledIcon name="arrow-down" className="h-4 w-4" /> Quarterly report
              </button>
              <button className="flex items-center gap-2 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-800 shadow-md shadow-primary-200">
                <FilledIcon name="plus" className="h-4 w-4" /> Schedule on-site camp
              </button>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Active employees</div>
              <div className="font-serif text-4xl font-bold text-slate-900">1,148</div>
              <div className="text-xs font-bold text-primary-700 mt-2">92% adoption</div>
            </div>
            <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Bookings this Q</div>
              <div className="font-serif text-4xl font-bold text-slate-900">3,412</div>
              <div className="text-xs font-bold text-emerald-600 mt-2">↑ 22% QoQ</div>
            </div>
            <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Spend this Q</div>
              <div className="font-serif text-4xl font-bold text-slate-900">₹38.4L</div>
              <div className="text-xs font-medium text-amber-700 mt-2">Of ₹50L budget</div>
            </div>
            <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Wellness score</div>
              <div className="font-serif text-4xl font-bold text-slate-900">72<span className="text-2xl text-slate-400">/100</span></div>
              <div className="text-xs font-medium text-slate-500 mt-2">Industry avg 64</div>
            </div>
          </div>

          {/* Two Col Row */}
          <div className="grid lg:grid-cols-[1fr_400px] gap-6">
            
            {/* Top Concerns */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
              <div className="mb-6">
                <h2 className="font-serif text-2xl font-bold text-slate-900">Top concerns across your workforce</h2>
                <p className="text-xs font-medium text-slate-500 mt-1">Aggregated, anonymized · DPDP-compliant · n {'>'} 50 only</p>
              </div>

              <div className="space-y-5">
                {CORPORATE_DATA.topConcerns.map((item, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-sm font-bold text-slate-900 mb-2">
                      <span>{item.name}</span>
                      <span className="text-slate-500">{item.bookings} · {item.percent}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full ${item.color} ${item.width} rounded-full`}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Plans */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <h2 className="font-serif text-xl font-bold text-slate-900">Active plans</h2>
                <button className="flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  Manage <FilledIcon name="arrow-right" className="h-3 w-3" />
                </button>
              </div>

              <div className="space-y-4 flex-1">
                {CORPORATE_DATA.activePlans.map((plan, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-bold text-slate-900">{plan.name}</h3>
                      <span className="font-bold text-primary-700">{plan.price}</span>
                    </div>
                    <p className="text-xs text-slate-500 mb-3">{plan.details}</p>
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {['bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-primary-100 text-primary-700', 'bg-amber-100 text-amber-700'].map((color, j) => (
                          <div key={j} className={`h-6 w-6 rounded-full border-2 border-slate-50 flex items-center justify-center text-[8px] font-bold ${color}`}>
                            {['AL', 'CT', 'ET', 'G'][j]}
                          </div>
                        ))}
                      </div>
                      <span className="text-xs font-bold text-slate-500 ml-1">{plan.enrolled}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Three Col Row */}
          <div className="grid md:grid-cols-3 gap-6 pb-20">
            
            {/* Upcoming Camps */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Upcoming on-site camps</h2>
              <div className="space-y-4">
                {CORPORATE_DATA.upcomingCamps.map((camp, i) => (
                  <div key={i} className="flex gap-4 items-start border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-primary-100 bg-primary-50 h-14 w-12 shrink-0">
                      <span className="text-[10px] font-bold text-primary-600 uppercase">{camp.month}</span>
                      <span className="text-lg font-bold text-primary-900 leading-none">{camp.day}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{camp.title}</h3>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{camp.details}</p>
                      <p className="text-[11px] font-bold text-emerald-600 mt-1">{camp.signedUp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Adoption by location */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Adoption by location</h2>
              <div className="space-y-4">
                {CORPORATE_DATA.adoptionLocation.map((loc, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-[11px] font-bold mb-1.5">
                      <span className="text-slate-900">{loc.name}</span>
                      <span className="text-slate-500">{loc.percent} · {loc.fraction}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full ${loc.color} ${loc.width} rounded-full`}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Nudges */}
            <div className="rounded-[24px] bg-[#0c1322] p-6 shadow-lg text-white">
              <h2 className="font-serif text-xl font-bold mb-6 text-white">Active nudges</h2>
              <div className="space-y-5">
                {CORPORATE_DATA.activeNudges.map((nudge, i) => (
                  <div key={i} className="flex items-center justify-between gap-4 border-b border-slate-800 pb-5 last:border-0 last:pb-0">
                    <div>
                      <h3 className="font-bold text-sm text-slate-200">{nudge.title}</h3>
                      <p className="text-[11px] text-slate-400 mt-1">{nudge.details}</p>
                    </div>
                    <button className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${nudge.actionColor}`}>
                      {nudge.action}
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>

          <EmployeesSection />

        </div>}
      </main>
    </div>
  );
}

function CorporateSection({ name }) {
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [mySubs, setMySubs] = useState([]);

  useEffect(() => {
    api.getCorporateDashboard().then(setData).catch(() => {});
    if (name === 'Plans' || name === 'Billing') {
      api.getSubscriptionPlans('corporate').then(setPlans).catch(() => {});
      api.getMySubscriptions().then(setMySubs).catch(() => {});
    }
  }, [name]);

  if (!data) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">Loading…</div>;

  const { company, bookings = [], reports = [], analytics = {} } = data || {};

  if (name === 'Plans') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Programs" title="Wellness plans" subtitle={`${company?.plan} · code ${company?.code} · ${company?.discountPercent}% corporate discount`} />
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold text-slate-900">{p.name}</h3>
              <p className="text-2xl font-bold text-primary-900 mt-2">₹{p.priceMonthly.toLocaleString('en-IN')}<span className="text-xs text-slate-500 font-normal"> / mo</span></p>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                {p.features.map((f) => <li key={f}>• {f}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <a href="/subscriptions" className="inline-flex items-center gap-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold">Manage subscription →</a>
      </div>
    );
  }

  if (name === 'Bookings') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Programs" title="Employee bookings" subtitle={`${bookings.length} booking${bookings.length === 1 ? '' : 's'} from your workforce`} />
        {bookings.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No employee bookings yet.</div> :
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500"><tr>
              <th className="px-4 py-3">Booking</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-mono font-bold">{b.bookingId}</td>
                  <td className="px-4 py-3">{b.provider?.name}</td>
                  <td className="px-4 py-3 text-slate-600">{b.date}</td>
                  <td className="px-4 py-3 font-bold">₹{(b.amount || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : b.status === 'completed' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </div>
    );
  }

  if (name === 'Wellness analytics') {
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const pending = bookings.filter((b) => b.status === 'pending').length;
    const totalSpend = bookings.reduce((s, b) => s + (b.amount || 0), 0);
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Programs" title="Wellness analytics" subtitle="Aggregated, anonymised, DPDP-compliant." />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Stat label="Employees" value={analytics.employees || 0} />
          <Stat label="Family covered" value={analytics.familyMembers || 0} />
          <Stat label="Bookings" value={analytics.bookings || 0} />
          <Stat label="Discount applied" value={`${analytics.discountPercent || 0}%`} />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Stat label="Completed visits" value={completed} />
          <Stat label="Pending" value={pending} />
          <Stat label="Spend (₹)" value={totalSpend.toLocaleString('en-IN')} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-bold text-slate-900 mb-3">Reports generated</h3>
          {reports.length === 0 ? <p className="text-sm text-slate-500">No reports yet.</p> :
          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-3 text-sm flex justify-between items-center">
                <div>
                  <div className="font-semibold">{r.title}</div>
                  <div className="text-xs text-slate-500">{r.providerName}</div>
                </div>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 text-[10px] uppercase font-bold px-2 py-0.5 text-emerald-700">{r.status}</span>
              </div>
            ))}
          </div>}
        </div>
      </div>
    );
  }

  if (name === 'On-site camps') {
    return <CampsPanel />;
  }
  if (name === 'Wellness nudges') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Programs" title="Wellness nudges" subtitle="Targeted reminders to drive screening adoption." />
        <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
          <div className="text-3xl mb-2">📣</div>
          <h3 className="font-bold text-primary-900">Talk to your account manager</h3>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">Custom nudge campaigns are part of the Growth & Scale plans.</p>
          <a href="/contact" className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold">Contact Hospitra →</a>
        </div>
      </div>
    );
  }

  if (name === 'Billing') {
    const inv = mySubs.flatMap((s) => s.invoices || []);
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Account" title="Billing" subtitle={`${mySubs.length} subscription${mySubs.length === 1 ? '' : 's'} · ${inv.length} invoice${inv.length === 1 ? '' : 's'}`} />
        {inv.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No invoices yet. <a href="/subscriptions" className="text-primary-700 font-bold">Pick a plan →</a></div> :
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500"><tr>
              <th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody>
              {inv.map((i) => {
                const sub = mySubs.find((s) => s.invoices?.some((x) => x.id === i.id));
                return (
                  <tr key={i.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono font-bold">{i.invoiceNumber}</td>
                    <td className="px-4 py-3">{sub?.planName}</td>
                    <td className="px-4 py-3 font-bold">₹{i.amount.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-slate-500">{new Date(i.paidAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800">{i.status}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
      </div>
    );
  }

  if (name === 'Settings') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <Header eyebrow="Account" title="Company settings" subtitle="Manage your company profile and corporate code." />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Company</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{company?.name}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Corporate code</div>
            <div className="font-mono font-bold text-primary-700 text-lg mt-1">{company?.code}</div>
            <p className="text-xs text-slate-500 mt-1">Employees use this to unlock {company?.discountPercent}% off</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Plan</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{company?.plan}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Employees</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{(company?.employees || []).length}</div>
          </div>
        </div>
      </div>
    );
  }

  return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">{name} — coming soon.</div>;
}

function CampsPanel() {
  const [camps, setCamps] = useState([]);
  const [form, setForm] = useState({ type: 'health_check', location: '', expectedAttendees: '', preferredDate: '', services: 'Health check, Eye check', notes: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.getHealthCamps().then(setCamps).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const c = await api.requestHealthCamp({
        type: form.type,
        location: form.location,
        expectedAttendees: form.expectedAttendees,
        preferredDates: [form.preferredDate].filter(Boolean),
        services: form.services.split(',').map((s) => s.trim()).filter(Boolean),
        notes: form.notes,
      });
      flash(`${c.campNumber} requested. We'll respond within 24 hours.`);
      setForm({ type: 'health_check', location: '', expectedAttendees: '', preferredDate: '', services: 'Health check, Eye check', notes: '' });
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {toast && <div className={`rounded-2xl px-4 py-3 text-sm font-semibold ${toast.kind === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}>{toast.msg}</div>}
      <Header eyebrow="Programs" title="On-site health camps" subtitle="Schedule a multi-day camp at any of your locations. Hospitra handles doctors, equipment, scheduling and reports." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Your camp requests</h3>
          {camps.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No camp requests yet.</div>}
          <div className="space-y-3">
            {camps.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-slate-900">{c.campNumber}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{c.type.replace('_', ' ')} · {c.location} · {c.expectedAttendees} attendees</p>
                  </div>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${
                    c.status === 'scheduled' ? 'bg-emerald-100 text-emerald-800' :
                    c.status === 'completed' ? 'bg-sky-100 text-sky-800' :
                    c.status === 'cancelled' ? 'bg-rose-100 text-rose-800' :
                    'bg-amber-100 text-amber-800'
                  }`}>{c.status}</span>
                </div>
                {c.preferredDates?.length > 0 && <p className="mt-2 text-xs text-slate-600">Preferred: {c.preferredDates.join(', ')}</p>}
                {c.services?.length > 0 && <p className="mt-1 text-xs text-slate-600">Services: {c.services.join(', ')}</p>}
                {c.scheduledAt && <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2 text-xs text-emerald-900">📅 Scheduled for {c.scheduledAt}</p>}
                {c.notes && <p className="mt-2 text-sm text-slate-700">{c.notes}</p>}
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="h-fit rounded-3xl border border-slate-200 p-6 space-y-3 sticky top-6">
          <h3 className="text-lg font-bold text-slate-900">Request a camp</h3>
          <CampField label="Type">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5">
              <option value="health_check">Health check</option>
              <option value="vaccination">Vaccination drive</option>
              <option value="wellness_screening">Wellness screening</option>
              <option value="mental_health">Mental health</option>
            </select>
          </CampField>
          <CampField label="Location"><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required placeholder="Whitefield HQ, Bangalore" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" /></CampField>
          <CampField label="Expected attendees"><input type="number" min="10" value={form.expectedAttendees} onChange={(e) => setForm({ ...form, expectedAttendees: e.target.value })} required className="w-full rounded-xl border border-slate-200 px-3 py-2.5" /></CampField>
          <CampField label="Preferred date"><input type="date" value={form.preferredDate} onChange={(e) => setForm({ ...form, preferredDate: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" /></CampField>
          <CampField label="Services (comma-separated)"><input value={form.services} onChange={(e) => setForm({ ...form, services: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" /></CampField>
          <CampField label="Notes"><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" /></CampField>
          <button disabled={busy} className="w-full rounded-full bg-primary-700 hover:bg-primary-800 text-white py-3 font-bold disabled:opacity-50">
            {busy ? 'Submitting…' : 'Submit request'}
          </button>
        </form>
      </div>
    </div>
  );
}

function CampField({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">{label}</span>
      {children}
    </label>
  );
}

function Header({ eyebrow, title, subtitle }) {
  return (
    <div className="border-b border-slate-200 pb-6">
      <div className="text-xs font-bold uppercase tracking-widest text-primary-700 mb-2">{eyebrow}</div>
      <h1 className="font-serif text-4xl font-bold text-slate-900">{title}</h1>
      {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
      <div className="font-serif text-3xl font-bold text-slate-900 mt-2">{value}</div>
    </div>
  );
}

function EmployeesSection() {
  const [data, setData] = useState(null);
  const [bulk, setBulk] = useState('');
  const [single, setSingle] = useState({ name: '', email: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  const load = () => api.getCorporateDashboard().then(setData).catch(e => setToast(e.message));
  useEffect(() => { load(); }, []);

  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2400); };

  const addOne = async (e) => {
    e?.preventDefault();
    if (!single.name || !single.email) return flash('Name and email required');
    setBusy(true);
    try { await api.addCorporateEmployee(single); flash('Employee added'); setSingle({ name: '', email: '', phone: '' }); await load(); }
    catch (e) { flash(e.message); }
    finally { setBusy(false); }
  };

  const addBulk = async () => {
    if (!bulk.trim()) return flash('Paste rows as: Name, Email, Phone, Members');
    setBusy(true);
    try {
      const result = await api.bulkAddEmployees({ csv: bulk });
      flash(`Imported ${result.added.length} employees`);
      setBulk('');
      await load();
    } catch (e) { flash(e.message); }
    finally { setBusy(false); }
  };

  const sendInvites = async () => {
    setBusy(true);
    try {
      const result = await api.shareEmployeeInvites({ channels: ['Email', 'WhatsApp'] });
      flash(`Invites queued via ${result.channels.join(', ')} (${result.sent.length} messages)`);
      await load();
    } catch (e) { flash(e.message); }
    finally { setBusy(false); }
  };

  const copyCode = async (code) => {
    await navigator.clipboard.writeText(code);
    flash('Code copied');
  };

  const company = data?.company;
  const employees = company?.employees || [];

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      {toast && <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[120] rounded-full px-5 py-2.5 text-sm font-semibold bg-slate-900 text-white shadow-lg">{toast}</div>}

      <div className="rounded-[24px] bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-xl font-bold text-slate-900">Employees & unique IDs</h2>
          {company?.code && (
            <button onClick={() => copyCode(company.code)} className="inline-flex items-center gap-2 rounded-full bg-primary-50 hover:bg-primary-100 px-3 py-1.5 text-xs font-bold text-primary-800">
              <FilledIcon name="check" className="h-3.5 w-3.5" /> Company code: {company.code}
            </button>
          )}
        </div>

        {employees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500 text-sm">
            No employees yet. Add them on the right.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Unique ID</th>
                  <th className="py-2 pr-4">Phone</th>
                </tr>
              </thead>
              <tbody>
                {employees.map(e => (
                  <tr key={e.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 pr-4 font-semibold text-slate-900">{e.name}</td>
                    <td className="py-3 pr-4 text-slate-600">{e.email}</td>
                    <td className="py-3 pr-4">
                      <button onClick={() => copyCode(e.uniqueId || e.id)} className="font-mono text-xs bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded font-bold text-slate-800">{e.uniqueId || e.id}</button>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{e.phone || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-[24px] bg-white border border-slate-200 p-6">
        <h2 className="font-serif text-xl font-bold text-slate-900 mb-4">Add employees</h2>
        <form onSubmit={addOne} className="space-y-3 mb-6">
          <input value={single.name} onChange={e => setSingle({ ...single, name: e.target.value })} placeholder="Full name" className="h-input" />
          <input value={single.email} onChange={e => setSingle({ ...single, email: e.target.value })} placeholder="Email" type="email" className="h-input" />
          <input value={single.phone} onChange={e => setSingle({ ...single, phone: e.target.value })} placeholder="Phone (optional)" className="h-input" />
          <button disabled={busy} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">Add employee</button>
        </form>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Bulk import (CSV)</div>
          <textarea value={bulk} onChange={e => setBulk(e.target.value)} className="h-input min-h-[100px] font-mono text-xs" placeholder={`Aman Verma, aman@acme.com, +919812345678
Riya Singh, riya@acme.com
Karan Patel, karan@acme.com, +918888888888`} />
          <button onClick={addBulk} disabled={busy} className="mt-3 w-full rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-6 py-3 text-sm font-bold text-slate-800 disabled:opacity-50">
            {busy ? 'Importing…' : 'Import CSV'}
          </button>
          <button onClick={sendInvites} disabled={busy || employees.length === 0} className="mt-2 w-full rounded-full bg-emerald-600 hover:bg-emerald-700 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
            Send invites via Email + WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

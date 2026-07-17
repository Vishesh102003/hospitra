import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FilledIcon } from '../components/ui/FilledIcon';
import Toast from '../components/ui/Toast';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import ProfileHoverCard from '../components/ui/ProfileHoverCard';
import { fadeUp, scaleIn, stagger, staggerUp, ease, duration } from '../utils/motionTokens';
import { Drawer, PageHeader, StatusPill } from '../components/ui/WorkspaceUI';

// Color palettes for derived charts (categories/locations are unknown until
// real data arrives, so we cycle through these.)
const BAR_COLORS = ['bg-rose-600', 'bg-amber-500', 'bg-indigo-600', 'bg-slate-800', 'bg-emerald-600', 'bg-primary-600'];
const LOC_COLORS = ['bg-emerald-500', 'bg-emerald-500', 'bg-indigo-500', 'bg-primary-500', 'bg-amber-500'];

// Convert a 0..1 ratio into an inline width style. (Tailwind JIT cannot resolve
// dynamic arbitrary-value classes, so we use inline styles for these bars.)
function widthStyle(ratio) {
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return { width: `${pct}%` };
}

function monthShort(date) {
  return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][new Date(date).getMonth()] || '—';
}

const SIDEBAR_MENU = [
  { section: 'Overview', items: [
    { label: 'Members', icon: 'users', active: true },
    { label: 'Plans', icon: 'document' },
    { label: 'Bookings', icon: 'calendar' },
    { label: 'Wellness analytics', icon: 'chart-bar' },
  ]},
  { section: 'Programs', items: [
    { label: 'On-site camps', icon: 'heart' },
    { label: 'Wellness nudges', icon: 'speakerphone' },
    { label: 'B2B contracts', icon: 'building' },
  ]},
  { section: 'Account', items: [
    { label: 'Billing', icon: 'credit-card' },
    { label: 'Settings', icon: 'cog' },
  ]}
];

export default function CorporateDashboard() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState('Members');
  const [overview, setOverview] = useState(null);
  const [camps, setCamps] = useState([]);
  const [subs, setSubs] = useState([]);

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/corporate-dashboard');
    if (user.role !== 'corporate' && user.role !== 'admin') return navigate('/');
  }, [user, isLoading, navigate]);

  useEffect(() => {
    if (!user || (user.role !== 'corporate' && user.role !== 'admin')) return;
    api.getCorporateDashboard().then(setOverview).catch(() => {});
    api.getHealthCamps().then((list) => setCamps(Array.isArray(list) ? list : [])).catch(() => {});
    api.getMySubscriptions().then((list) => setSubs(Array.isArray(list) ? list : [])).catch(() => {});
  }, [user]);

  // ── Derive board values from real data ──────────────────────────────────
  const company = overview?.company;
  const employees = company?.employees || [];
  const companyBookings = overview?.bookings || [];
  const analytics = overview?.analytics || {};

  const stats = useMemo(() => {
    const completed = companyBookings.filter((b) => b.status === 'completed').length;
    const total = companyBookings.length;
    const spend = companyBookings.reduce((sum, b) => sum + (b.amount || 0), 0);
    const familyCovered = analytics.familyMembers || 0;
    const activeEmployees = employees.length;
    return { activeEmployees, total, spend, familyCovered, completed };
  }, [companyBookings, employees, analytics]);

  const topConcerns = useMemo(() => {
    const counts = new Map();
    companyBookings.forEach((b) => {
      // Doctor bookings aggregate as "Consultation" (BUG-6), not the doctor's
      // underlying service row.
      const key = (b.doctor || b.doctorId) ? 'Consultation' : (b.service?.name || b.service?.category || b.packageName || 'General consultation');
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = sorted[0]?.[1] || 1;
    return sorted.map(([name, count], i) => ({
      name,
      bookings: `${count} booking${count === 1 ? '' : 's'}`,
      percent: `${Math.round((count / Math.max(1, companyBookings.length)) * 100)}%`,
      color: BAR_COLORS[i % BAR_COLORS.length],
      widthStyle: widthStyle(count / max),
    }));
  }, [companyBookings]);

  const activePlans = useMemo(() => {
    const active = subs.filter((s) => s.status === 'active');
    if (active.length) {
      return active.map((s) => ({
        name: s.planName,
        details: `${s.role.charAt(0).toUpperCase() + s.role.slice(1)} plan · renews ${new Date(s.renewsAt).toLocaleDateString()}`,
        price: `₹${s.priceMonthly.toLocaleString('en-IN')} / mo`,
        enrolled: `${employees.length} enrolled`,
      }));
    }
    if (company?.plan) {
      return [{
        name: company.plan,
        details: `${company.discountPercent || 0}% corporate discount applied`,
        price: '—',
        enrolled: `${employees.length} enrolled`,
      }];
    }
    return [];
  }, [subs, company, employees]);

  const upcomingCamps = useMemo(() => {
    return camps
      .filter((c) => ['requested', 'scheduled'].includes(c.status))
      .slice(0, 3)
      .map((c) => {
        const date = c.scheduledAt || c.preferredDates?.[0] || c.createdAt;
        return {
          month: monthShort(date),
          day: String(new Date(date).getDate()).padStart(2, '0'),
          title: c.type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          details: `${c.location || 'Pending location'} · ${c.expectedAttendees || 0} attendees`,
          signedUp: `${c.status}`,
        };
      });
  }, [camps]);

  // Adoption by location is approximate without per-employee booking data —
  // we use bookings-per-employee as a proxy.
  const adoptionLocation = useMemo(() => {
    if (!employees.length) return [];
    const bookingsByEmail = new Map();
    companyBookings.forEach((b) => {
      const email = b.patient?.email?.toLowerCase();
      if (!email) return;
      bookingsByEmail.set(email, (bookingsByEmail.get(email) || 0) + 1);
    });
    const engaged = employees.filter((e) => bookingsByEmail.has(e.email?.toLowerCase())).length;
    const ratio = engaged / employees.length;
    return [{
      name: company?.name || 'All locations',
      percent: `${Math.round(ratio * 100)}%`,
      fraction: `${engaged} of ${employees.length}`,
      color: LOC_COLORS[0],
      widthStyle: widthStyle(ratio),
    }];
  }, [employees, companyBookings, company]);

  // Active nudges = open camp requests + employees who haven't yet booked.
  const activeNudges = useMemo(() => {
    const list = [];
    const pendingCamps = camps.filter((c) => c.status === 'requested').length;
    if (pendingCamps) list.push({ title: 'Pending camp requests', details: `${pendingCamps} awaiting Hospitra response`, action: 'View', actionColor: 'bg-amber-500 text-white', target: 'On-site camps' });
    const notBooked = employees.length - new Set(companyBookings.map((b) => b.patient?.email?.toLowerCase()).filter(Boolean)).size;
    if (notBooked > 0) list.push({ title: 'Employees yet to book', details: `${notBooked} have not used the platform`, action: 'Nudge', actionColor: 'bg-amber-500 text-white', target: 'Wellness nudges' });
    if (!list.length) list.push({ title: 'No active nudges', details: 'Workforce engagement is healthy', action: '—', actionColor: 'bg-slate-700 text-slate-300 border border-slate-600' });
    return list;
  }, [camps, employees, companyBookings]);

  if (isLoading || !user || (user.role !== 'corporate' && user.role !== 'admin')) return null;

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-primary-50 via-slate-50 to-white overflow-hidden text-slate-900 font-sans fixed inset-0 z-50">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10 text-primary-100 lg:flex h-full">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <img src="/logo.jpeg" alt="Hospitra" className="h-9 w-9 shrink-0 rounded-xl object-cover" />
          <div>
            <div className="text-sm font-bold text-white">Hospitra</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-primary-200">Corporate · {company?.name || 'Workspace'}</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 hide-scrollbar space-y-8">
          {SIDEBAR_MENU.map((group, idx) => (
            <div key={idx} className="px-4">
              <div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-primary-200/70">
                {group.section}
              </div>
              <ul className="space-y-1">
                {group.items.map(item => (
                  <li key={item.label}>
                    <button
                      onClick={() => setActiveItem(item.label)}
                      className={`press relative flex w-full items-center justify-between rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
                        activeItem === item.label ? 'text-primary-300' : 'hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {activeItem === item.label && (
                        <motion.span layoutId="corp-nav-active" className="absolute inset-0 rounded-lg bg-primary-400/15" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                      )}
                      <div className="relative z-10 flex items-center gap-3">
                        <FilledIcon name={item.icon} className={`h-4 w-4 ${activeItem === item.label ? 'text-primary-300' : 'text-primary-200/70'}`} />
                        {item.label}
                      </div>
                      {item.label === 'Members' && employees.length > 0 && (
                        <span className="relative z-10 rounded bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {employees.length.toLocaleString('en-IN')}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Identity + logout — this console hides the consumer navbar. */}
        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3 px-2">
            <ProfileHoverCard name={user.name} subtitle={user.email} roleLabel="Corporate" onLogout={async () => { await logout(); navigate('/'); }}>
              <div tabIndex={0} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-sm font-bold text-white">
                {user.name?.charAt(0) || 'C'}
              </div>
            </ProfileHoverCard>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{user.name}</div>
              <div className="truncate text-[11px] text-primary-200">{user.email}</div>
            </div>
          </div>
          <button
            onClick={async () => { await logout(); navigate('/'); }}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium text-primary-100 hover:bg-white/5 hover:text-white transition-colors"
          >
            <svg className="h-4 w-4 text-primary-200/70" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden p-4 sm:p-6 lg:p-12">
        <div className="mb-5 flex shrink-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:hidden">
          <img src="/logo.jpeg" alt="Hospitra" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">Corporate dashboard section</span>
            <select value={activeItem} onChange={(event) => setActiveItem(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800">
              {SIDEBAR_MENU.flatMap((group) => group.items).map((item) => <option key={item.label} value={item.label}>{item.label}</option>)}
            </select>
          </label>
          <button onClick={async () => { await logout(); navigate('/'); }} aria-label="Log out" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50">
            <FilledIcon name="arrow-right" className="h-4 w-4" />
          </button>
        </div>
        {activeItem !== 'Members' ? <CorporateSection name={activeItem} /> :
        <div className="mx-auto max-w-[1500px] h-full flex flex-col w-full">

          {/* Header */}
          <PageHeader
            bordered
            className="mb-6 shrink-0"
            eyebrow={`${company?.name || 'Your workspace'} · ${employees.length.toLocaleString('en-IN')} Employee${employees.length === 1 ? '' : 's'} · ${company?.discountPercent || 0}% corporate discount`}
            title="Wellness, in one dashboard."
            description="Employee administration and privacy-safe aggregate program insights stay clearly separated. No employee report content is shown here."
            actions={<>
              <button onClick={() => setActiveItem('Wellness analytics')} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 shadow-sm">
                <FilledIcon name="arrow-down" className="h-4 w-4" /> Wellness report
              </button>
              <button onClick={() => setActiveItem('On-site camps')} className="flex items-center gap-2 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-800 shadow-md shadow-primary-200">
                <FilledIcon name="plus" className="h-4 w-4" /> Schedule on-site camp
              </button>
            </>}
          />

          {/* Stats Row */}
          <motion.div variants={stagger(0.08)} initial="hidden" animate="visible" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div variants={scaleIn} whileHover={{ y: -4 }} className="rounded-[20px] border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:shadow-glass-lg transition-shadow p-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Active employees</div>
              <div className="font-serif text-4xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={stats.activeEmployees.toLocaleString('en-IN')} /></div>
              <div className="text-xs font-bold text-primary-700 mt-2">{(analytics.familyMembers || 0).toLocaleString('en-IN')} dependants covered</div>
            </motion.div>
            <motion.div variants={scaleIn} whileHover={{ y: -4 }} className="rounded-[20px] border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:shadow-glass-lg transition-shadow p-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Bookings</div>
              <div className="font-serif text-4xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={stats.total.toLocaleString('en-IN')} /></div>
              <div className="text-xs font-bold text-emerald-600 mt-2">{stats.completed} completed</div>
            </motion.div>
            <motion.div variants={scaleIn} whileHover={{ y: -4 }} className="rounded-[20px] border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:shadow-glass-lg transition-shadow p-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Spend</div>
              <div className="font-serif text-4xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={`₹${stats.spend.toLocaleString('en-IN')}`} /></div>
              <div className="text-xs font-medium text-amber-700 mt-2">{company?.discountPercent || 0}% corporate discount</div>
            </motion.div>
            <motion.div variants={scaleIn} whileHover={{ y: -4 }} className="rounded-[20px] border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:shadow-glass-lg transition-shadow p-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Plan</div>
              <div className="font-serif text-2xl font-bold text-slate-900 mt-1">{subs.find((s) => s.status === 'active')?.planName || company?.plan || '—'}</div>
              <div className="text-xs font-medium text-slate-500 mt-2">Code {company?.code || '—'}</div>
            </motion.div>
          </motion.div>

          {/* Two Col Row */}
          <div className="grid lg:grid-cols-[1fr_400px] gap-6">
            
            {/* Top Concerns */}
            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6 md:p-8">
              <div className="mb-6">
                <h2 className="font-serif text-2xl font-bold text-slate-900">Top concerns across your workforce</h2>
                <p className="text-xs font-medium text-slate-500 mt-1">Aggregated, anonymized · DPDP-compliant · n {'>'} 50 only</p>
              </div>

              <div className="space-y-5">
                {topConcerns.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No bookings yet — concerns will appear once your team books services.</div>
                )}
                {topConcerns.map((item, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: duration.base, ease: ease.smooth, delay: i * 0.06 }}>
                    <div className="flex justify-between text-sm font-bold text-slate-900 mb-2">
                      <span>{item.name}</span>
                      <span className="text-slate-500">{item.bookings} · {item.percent}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <motion.div className={`h-full ${item.color} rounded-full`} initial={{ width: 0 }} whileInView={{ width: item.widthStyle.width }} viewport={{ once: true }} transition={{ duration: duration.slow, ease: ease.smooth, delay: 0.15 + i * 0.06 }}></motion.div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Active Plans */}
            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6 flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <h2 className="font-serif text-xl font-bold text-slate-900">Active plans</h2>
                <button onClick={() => setActiveItem('Plans')} className="flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  Manage <FilledIcon name="arrow-right" className="h-3 w-3" />
                </button>
              </div>

              <div className="space-y-4 flex-1">
                {activePlans.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">No active plan. <a href="/subscriptions" className="text-primary-700 font-bold">Pick one →</a></div>
                )}
                {activePlans.map((plan, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-bold text-slate-900">{plan.name}</h3>
                      <span className="font-bold text-primary-700">{plan.price}</span>
                    </div>
                    <p className="text-xs text-slate-500 mb-3">{plan.details}</p>
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {['bg-blue-100 text-blue-700', 'bg-emerald-500/15 text-emerald-700', 'bg-primary-100 text-primary-700', 'bg-amber-100 text-amber-700'].map((color, j) => (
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
            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
              <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Upcoming on-site camps</h2>
              <div className="space-y-4">
                {upcomingCamps.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">No camps scheduled. <button onClick={() => setActiveItem('On-site camps')} className="text-primary-700 font-bold">Request one →</button></div>
                )}
                {upcomingCamps.map((camp, i) => (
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
            <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
              <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Adoption by location</h2>
              <div className="space-y-4">
                {adoptionLocation.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">Add employees to see adoption.</div>
                )}
                {adoptionLocation.map((loc, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-[11px] font-bold mb-1.5">
                      <span className="text-slate-900">{loc.name}</span>
                      <span className="text-slate-500">{loc.percent} · {loc.fraction}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <motion.div className={`h-full ${loc.color} rounded-full`} initial={{ width: 0 }} whileInView={{ width: loc.widthStyle.width }} viewport={{ once: true }} transition={{ duration: duration.slow, ease: ease.smooth, delay: 0.15 }}></motion.div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Nudges */}
            <div className="rounded-[24px] bg-[#0d1226]/90 backdrop-blur-md border border-white/10 p-6 shadow-glass-lg text-white">
              <h2 className="font-serif text-xl font-bold mb-6 text-white">Active nudges</h2>
              <div className="space-y-5">
                {activeNudges.map((nudge, i) => (
                  <div key={i} className="flex items-center justify-between gap-4 border-b border-white/10 pb-5 last:border-0 last:pb-0">
                    <div>
                      <h3 className="font-bold text-sm text-slate-200">{nudge.title}</h3>
                      <p className="text-[11px] text-slate-400 mt-1">{nudge.details}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => nudge.target && setActiveItem(nudge.target)}
                      disabled={!nudge.target}
                      className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-colors disabled:cursor-default disabled:opacity-70 ${nudge.actionColor}`}
                    >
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

  const { company, bookings = [], analytics = {} } = data || {};

  if (name === 'Plans') {
    return (
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Header eyebrow="Programs" title="Wellness plans" subtitle={`${company?.plan} · code ${company?.code} · ${company?.discountPercent}% corporate discount`} />
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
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
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Header eyebrow="Programs" title="Employee bookings" subtitle={`${bookings.length} booking${bookings.length === 1 ? '' : 's'} from your workforce`} />
        {bookings.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No employee bookings yet.</div> :
        <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500"><tr>
              <th className="px-4 py-3">Booking</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                  <td className="px-4 py-3 font-mono font-bold">{b.bookingId}</td>
                  <td className="px-4 py-3">{b.provider?.name}</td>
                  <td className="px-4 py-3 text-slate-600">{b.date}</td>
                  <td className="px-4 py-3 font-bold">₹{(b.amount || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.status === 'confirmed' ? 'bg-emerald-500/15 text-emerald-700' : b.status === 'completed' ? 'bg-primary-400/15 text-primary-500' : 'bg-amber-400/20 text-amber-800'}`}>{b.status}</span></td>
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
      <div className="mx-auto max-w-[1500px] space-y-6">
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
          <h3 className="font-bold text-slate-900 mb-1">Reports generated</h3>
          <p className="text-xs text-slate-500 mb-4">Aggregate counts only. Employee medical reports remain private.</p>
          <div className="text-3xl font-black tabular-nums text-primary-800">{analytics.reportsGenerated || 0}</div>
          {Object.keys(analytics.reportTypes || {}).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(analytics.reportTypes).map(([type, count]) => (
                <span key={type} className="rounded-full border border-primary-100 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-700">{type}: {count}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (name === 'On-site camps') {
    return <CampsPanel />;
  }
  if (name === 'B2B contracts') {
    return <B2BPanel />;
  }
  if (name === 'Wellness nudges') {
    return (
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Header eyebrow="Programs" title="Wellness nudges" subtitle="Targeted reminders to drive screening adoption." />
        <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
          <div className="mb-3 flex justify-center"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-500 ring-1 ring-primary-200/60"><FilledIcon name="bell" className="h-6 w-6" /></span></div>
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
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Header eyebrow="Account" title="Billing" subtitle={`${mySubs.length} subscription${mySubs.length === 1 ? '' : 's'} · ${inv.length} invoice${inv.length === 1 ? '' : 's'}`} />
        {inv.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No invoices yet. <a href="/subscriptions" className="text-primary-700 font-bold">Pick a plan →</a></div> :
        <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500"><tr>
              <th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody>
              {inv.map((i) => {
                const sub = mySubs.find((s) => s.invoices?.some((x) => x.id === i.id));
                return (
                  <tr key={i.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                    <td className="px-4 py-3 font-mono font-bold">{i.invoiceNumber}</td>
                    <td className="px-4 py-3">{sub?.planName}</td>
                    <td className="px-4 py-3 font-bold">₹{i.amount.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-slate-500">{new Date(i.paidAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-emerald-500/15 text-emerald-700">{i.status}</span></td>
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
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Header eyebrow="Account" title="Company settings" subtitle="Manage your company profile and corporate code." />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Company</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{company?.name}</div>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Corporate code</div>
            <div className="font-mono font-bold text-primary-700 text-lg mt-1">{company?.code}</div>
            <p className="text-xs text-slate-500 mt-1">Employees use this to unlock {company?.discountPercent}% off</p>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Plan</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{company?.plan}</div>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Employees</div>
            <div className="font-bold text-slate-900 text-lg mt-1">{(company?.employees || []).length}</div>
          </div>
        </div>
      </div>
    );
  }

  return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">{name} — coming soon.</div>;
}

// ── B2BPanel — corporate side of the sales pipeline (PRD §3) ──────────────
// Sees pipelines submitted under their company. Can review the quotation,
// accept/reject, sign the agreement, and watch the scheduled-services list.
// The admin counterpart (AdminB2BPipelinePanel) drives every other transition.
const B2B_STATUS_TONE = {
  requested:        'bg-slate-100 text-slate-700',
  analysing:        'bg-amber-400/20 text-amber-800',
  quoted:           'bg-primary-400/15 text-primary-500',
  accepted:         'bg-emerald-500/15 text-emerald-700',
  rejected:         'bg-rose-500/15 text-rose-700',
  agreement_sent:   'bg-violet-500/15 text-violet-700',
  signed:           'bg-indigo-500/15 text-indigo-700',
  scheduling:       'bg-primary-400/15 text-primary-500',
  live:             'bg-emerald-500/15 text-emerald-700',
  completed:        'bg-emerald-500/15 text-emerald-700',
};

function B2BPanel() {
  const [pipelines, setPipelines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.getMyB2BPipelines().then(setPipelines).catch((e) => flash(e.message, 'error'));
  useEffect(() => { load(); }, []);

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      <Toast toast={toast} />
      <Header eyebrow="Programs" title="B2B contracts" subtitle="Track your service requests, quotations, and agreements with Hospitra." />

      {pipelines.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-200 p-10 text-center">
          <h3 className="font-bold text-primary-900">No active contracts yet</h3>
          <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">Submit a request from <a href="/corporate" className="text-primary-700 font-bold underline">/corporate</a> and our team will analyse and quote within 24 hours.</p>
        </div>
      )}

      <div className="grid gap-4">
        {pipelines.map((p) => (
          <div key={p.id} className="rounded-3xl border border-slate-200/60 bg-white/90 p-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 text-lg">{p.companyName}</h3>
                  <span className="text-[10px] font-mono text-slate-500">{p.pipelineNumber}</span>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${B2B_STATUS_TONE[p.status] || 'bg-slate-100 text-slate-700'}`}>
                    {p.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {p.employees.toLocaleString('en-IN')} employees · {(p.serviceTypes || []).join(', ')}
                </div>
                {p.quotation && (
                  <div className="text-xs text-slate-700 mt-2">
                    Quotation <span className="font-mono font-bold">{p.quotation.quoteNumber}</span> — total ₹{p.quotation.total.toLocaleString('en-IN')} incl GST · valid until {p.quotation.validUntil}
                  </div>
                )}
              </div>
              <button onClick={() => setSelected(p)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Open</button>
            </div>
          </div>
        ))}
      </div>

      {selected && <CorporateB2BDrawer pipeline={selected} onClose={() => setSelected(null)} onChange={() => { setSelected(null); load(); }} flash={flash} />}
    </div>
  );
}

function CorporateB2BDrawer({ pipeline, onClose, onChange, flash }) {
  return (
    <Drawer open onClose={onClose} title={pipeline.companyName} description={pipeline.pipelineNumber}>
        <div className="space-y-6 p-5 sm:p-6">
          <StatusPill tone={pipeline.status === 'signed' || pipeline.status === 'live' ? 'success' : pipeline.status === 'rejected' ? 'danger' : 'info'}>{pipeline.status.replace(/_/g, ' ')}</StatusPill>
          {pipeline.analysis && (
            <Card title="Analysis from Hospitra">
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{pipeline.analysis.notes}</p>
              {pipeline.analysis.recommendedPlan && (
                <p className="text-xs text-slate-500 mt-3"><span className="font-bold text-slate-800">Recommended plan:</span> {pipeline.analysis.recommendedPlan}</p>
              )}
            </Card>
          )}

          {pipeline.quotation && (
            <CorporateQuotationCard pipeline={pipeline} onChange={onChange} flash={flash} />
          )}

          {pipeline.agreement && (
            <CorporateAgreementCard pipeline={pipeline} onChange={onChange} flash={flash} />
          )}

          {(pipeline.scheduledServices || []).length > 0 && (
            <Card title="Scheduled services">
              <ul className="space-y-2">
                {pipeline.scheduledServices.map((s) => (
                  <li key={s.id} className="rounded-xl border border-slate-200 p-3 text-sm flex flex-wrap items-center gap-3">
                    <span className="font-bold text-slate-900">{s.type.replace(/_/g, ' ')}</span>
                    <span className="text-slate-500">{s.date}</span>
                    <span className="text-slate-500">{s.location}</span>
                    <span className={`ml-auto rounded-full text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${s.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : s.status === 'in_progress' ? 'bg-primary-400/15 text-primary-500' : s.status === 'cancelled' ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>{s.status.replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {pipeline.timeline && pipeline.timeline.length > 0 && (
            <Card title="Timeline">
              <ul className="space-y-2 text-sm">
                {[...pipeline.timeline].reverse().map((e, i) => (
                  <li key={i} className="rounded-xl border border-slate-100 p-3">
                    <div className="text-xs font-bold text-slate-900">{e.label}</div>
                    <div className="text-[11px] text-slate-500">{e.actor} · {new Date(e.at).toLocaleString()}</div>
                    {e.note && <div className="text-xs text-slate-600 mt-1">{e.note}</div>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
    </Drawer>
  );
}

function CorporateQuotationCard({ pipeline, onChange, flash }) {
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const q = pipeline.quotation;
  const expired = Date.parse(q.validUntil + 'T23:59:59') < Date.now();

  const accept = async () => {
    if (!(await confirm({ title: 'Accept quotation?', message: 'Hospitra will draft the agreement next.', confirmText: 'Accept' }))) return;
    setBusy(true);
    try { await api.acceptB2BQuotation(pipeline.id); flash('Quotation accepted.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const reject = async () => {
    const reason = await confirm({ title: 'Reject quotation', message: 'Optionally tell Hospitra why.', input: true, inputLabel: 'Reason (optional)', confirmText: 'Reject quotation', tone: 'danger' });
    if (reason === null) return;  // user cancelled
    setBusy(true);
    try { await api.rejectB2BQuotation(pipeline.id, reason); flash('Quotation rejected.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Card title={`Quotation ${q.quoteNumber}`}>
      <div className="rounded-xl border border-slate-200 overflow-hidden mb-3">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-[10px] uppercase tracking-widest text-slate-500">
            <tr><th className="px-3 py-2">Service</th><th className="px-3 py-2 w-16">Qty</th><th className="px-3 py-2 w-28 text-right">Unit (₹)</th><th className="px-3 py-2 w-32 text-right">Subtotal (₹)</th></tr>
          </thead>
          <tbody>
            {q.lineItems.map((li, i) => (
              <tr key={i} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                <td className="px-3 py-2">{li.service}</td>
                <td className="px-3 py-2">{li.qty}</td>
                <td className="px-3 py-2 text-right">{li.unitPrice.toLocaleString('en-IN')}</td>
                <td className="px-3 py-2 text-right font-bold">{li.total.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-sm text-slate-700 space-y-1">
        <div>Subtotal: <span className="font-bold">₹{q.subtotal.toLocaleString('en-IN')}</span></div>
        <div>GST (18%): <span className="font-bold">₹{q.gst.toLocaleString('en-IN')}</span></div>
        <div className="text-lg">Total: <span className="font-bold text-primary-700">₹{q.total.toLocaleString('en-IN')}</span></div>
        <div className="text-xs text-slate-500">Valid until {q.validUntil}{expired ? ' (expired)' : ''}</div>
      </div>
      {q.terms && <p className="text-xs text-slate-600 mt-3 whitespace-pre-wrap">{q.terms}</p>}

      {q.acceptedAt ? (
        <p className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-start gap-2"><FilledIcon name="check" className="w-4 h-4 mt-0.5 shrink-0" /><span>Accepted on {new Date(q.acceptedAt).toLocaleString()} by {q.acceptedBy}.</span></p>
      ) : q.rejectedAt ? (
        <p className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900">Rejected on {new Date(q.rejectedAt).toLocaleString()}. {q.rejectionReason && `Reason: ${q.rejectionReason}`}</p>
      ) : (
        <div className="mt-4 flex gap-2 flex-wrap">
          <button onClick={accept} disabled={busy || expired} className="rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-bold">
            {busy ? 'Working…' : expired ? 'Quotation expired' : 'Accept quotation'}
          </button>
          <button onClick={reject} disabled={busy} className="rounded-full border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 px-5 py-2.5 text-sm font-bold">
            Reject
          </button>
        </div>
      )}
    </Card>
  );
}

function CorporateAgreementCard({ pipeline, onChange, flash }) {
  const [signedName, setSignedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSign, setShowSign] = useState(false);
  const a = pipeline.agreement;

  const sign = async () => {
    if (!signedName || signedName.length < 2) return flash('Type your full name to sign.', 'error');
    setBusy(true);
    try { await api.signB2BAgreement(pipeline.id, signedName); flash('Agreement signed. Scheduling begins next.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Card title={`Agreement ${a.agreementNumber}`}>
      <pre className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">{a.terms}</pre>
      {a.startDate && <div className="mt-2 text-xs text-slate-600">Effective {a.startDate}{a.endDate ? ` to ${a.endDate}` : ''}</div>}
      {a.signedAt ? (
        <p className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-start gap-2"><FilledIcon name="check" className="w-4 h-4 mt-0.5 shrink-0" /><span>Signed on {new Date(a.signedAt).toLocaleString()} by {a.signedBy}.</span></p>
      ) : !showSign ? (
        <button onClick={() => setShowSign(true)} className="mt-4 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold">
          Sign agreement
        </button>
      ) : (
        <div className="mt-4 rounded-xl border border-primary-200 bg-primary-50/30 p-4">
          <label className="block">
            <span className="block text-xs font-bold uppercase tracking-widest text-slate-700 mb-1.5">Type your full legal name to sign</span>
            <input value={signedName} onChange={(e) => setSignedName(e.target.value)} placeholder="Jane Doe" className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
          </label>
          <div className="mt-3 flex gap-2 flex-wrap">
            <button onClick={sign} disabled={busy || !signedName} className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-bold">
              {busy ? 'Signing…' : 'I AGREE TO THESE TERMS — sign'}
            </button>
            <button onClick={() => setShowSign(false)} className="rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 px-5 py-2.5 text-sm font-bold">Cancel</button>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">By signing, you agree the digital signature carries the same legal weight as a handwritten one. Your IP and timestamp are recorded.</p>
        </div>
      )}
    </Card>
  );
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
    <div className="mx-auto max-w-[1500px] space-y-6">
      <Toast toast={toast} />
      <Header eyebrow="Programs" title="On-site health camps" subtitle="Schedule a multi-day camp at any of your locations. Hospitra handles doctors, equipment, scheduling and reports." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Your camp requests</h3>
          {camps.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No camp requests yet.</div>}
          <div className="space-y-3">
            {camps.map((c) => (
              <div key={c.id} className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-slate-900">{c.campNumber}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{c.type.replace('_', ' ')} · {c.location} · {c.expectedAttendees} attendees</p>
                  </div>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${
                    c.status === 'scheduled' ? 'bg-emerald-500/15 text-emerald-700' :
                    c.status === 'completed' ? 'bg-primary-400/15 text-primary-500' :
                    c.status === 'cancelled' ? 'bg-rose-500/15 text-rose-700' :
                    'bg-amber-400/20 text-amber-800'
                  }`}>{c.status}</span>
                </div>
                {c.preferredDates?.length > 0 && <p className="mt-2 text-xs text-slate-600">Preferred: {c.preferredDates.join(', ')}</p>}
                {c.services?.length > 0 && <p className="mt-1 text-xs text-slate-600">Services: {c.services.join(', ')}</p>}
                {c.scheduledAt && <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2 text-xs text-emerald-900 flex items-center gap-1.5"><FilledIcon name="calendar" className="w-3.5 h-3.5 shrink-0" />Scheduled for {c.scheduledAt}</p>}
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
    <motion.div variants={scaleIn} initial="hidden" whileInView="visible" viewport={{ once: true }} whileHover={{ y: -4 }} className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
      <div className="font-serif text-3xl font-bold tabular-nums text-slate-900 mt-2"><AnimatedCounter value={String(value)} /></div>
    </motion.div>
  );
}

function Card({ title, children }) {
  return (
    <div className="rounded-3xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
      <h3 className="font-serif text-lg font-bold text-slate-900 mb-3">{title}</h3>
      {children}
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
      <Toast toast={toast} />

      <div className="rounded-[24px] bg-white/75 border border-white/60 ring-1 ring-slate-200/50 shadow-glass p-6">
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
                  <tr key={e.id} className="border-b border-slate-200/60 hover:bg-primary-50/50 last:border-0">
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

      <div className="rounded-[24px] bg-white/75 border border-white/60 ring-1 ring-slate-200/50 shadow-glass p-6">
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

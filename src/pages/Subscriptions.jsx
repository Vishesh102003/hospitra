import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PageHero } from '../components/ui/PageHero';
import Toast from '../components/ui/Toast';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import PaymentSuccess from '../components/ui/PaymentSuccess';
import { stagger, fadeUp, cardHover, spring } from '../utils/motionTokens';

export default function Subscriptions() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [mySubs, setMySubs] = useState([]);
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const [paidSub, setPaidSub] = useState(null); // activated sub → payment-success overlay

  const role = user?.role === 'corporate' ? 'corporate' : 'provider';
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };

  const load = () => {
    api.getSubscriptionPlans(role).then(setPlans).catch(() => {});
    if (user) api.getMySubscriptions().then(setMySubs).catch(() => {});
  };

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/subscriptions');
    if (user.role !== 'provider' && user.role !== 'corporate' && user.role !== 'admin') return navigate('/');
    load();
  }, [user, isLoading, navigate]);

  const subscribe = async (planId) => {
    setBusy(planId);
    try {
      const sub = await api.subscribe({ planId, paymentMethod: 'UPI' });
      if (sub.status === 'active') {
        setPaidSub(sub);
        flash(`${sub.planName} activated until ${new Date(sub.renewsAt).toLocaleDateString()}`);
      } else {
        flash(`${sub.planName} is awaiting payment confirmation.`, 'info');
      }
      load();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const cancel = async (id) => {
    setBusy(id);
    try {
      await api.cancelSubscription(id, false);
      flash('Cancellation scheduled — active until period end.');
      load();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const active = mySubs.find((s) => s.status === 'active');

  return (
    <main className="bg-white pb-20">
      {paidSub && (
        <PaymentSuccess
          message="Subscription activated"
          amountLabel={paidSub.priceMonthly != null ? `₹${Number(paidSub.priceMonthly).toLocaleString('en-IN')} / month` : undefined}
          reference={paidSub.subscriptionNumber || paidSub.planName}
          onClose={() => setPaidSub(null)}
        />
      )}
      <PageHero
        eyebrow="Subscriptions"
        title="Plans & recurring billing"
        subtitle={role === 'provider'
          ? 'Pick the storefront tier that fits your hospital, clinic, or lab. Switch or cancel anytime — billed monthly.'
          : 'Choose the corporate health package that matches your workforce size.'}
      />

      <section className="mx-auto max-w-[1500px] px-6 pt-12">
        <Toast toast={toast} />

        {active && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.soft}
            className="mb-10 rounded-3xl border border-primary-200/70 bg-primary-50/70 backdrop-blur-md ring-1 ring-white/60 shadow-glass p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Current plan</div>
              <div className="mt-1 text-xl font-bold text-primary-900">{active.planName}</div>
              <div className="text-sm text-slate-600">₹{active.priceMonthly.toLocaleString('en-IN')} / month · renews {new Date(active.renewsAt).toLocaleDateString()}</div>
              {active.cancelAtPeriodEnd && <div className="mt-1 text-xs font-semibold text-amber-700">Cancellation scheduled — ends on {new Date(active.renewsAt).toLocaleDateString()}.</div>}
            </div>
            <div className="flex gap-2">
              {!active.cancelAtPeriodEnd && (
                <button onClick={() => cancel(active.id)} disabled={busy === active.id} className="press rounded-full border border-rose-200 hover:bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 disabled:opacity-50">
                  {busy === active.id ? 'Cancelling…' : 'Cancel at period end'}
                </button>
              )}
            </div>
          </motion.div>
        )}

        <motion.div
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="grid gap-6 md:grid-cols-3"
        >
          {plans.map((plan, i) => {
            const isCurrent = active?.planId === plan.id;
            const featured = i === 1;
            return (
              <motion.div
                key={plan.id}
                variants={fadeUp}
                whileHover={cardHover}
                className={`rounded-3xl border p-7 flex flex-col will-change-transform ${featured ? 'border-primary-500 bg-gradient-to-br from-primary-50 via-white to-primary-50 shadow-glass-lg' : 'border-white/60 bg-white/70 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass hover:border-primary-300 hover:shadow-glow-aqua transition-all'}`}
              >
                {featured && <div className="self-start mb-3 rounded-full bg-primary-700 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 animate-pop-in">Most popular</div>}
                <h3 className="text-2xl font-bold text-slate-900">{plan.name}</h3>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-primary-900"><AnimatedCounter value={`₹${plan.priceMonthly.toLocaleString('en-IN')}`} duration={1.4} /></span>
                  <span className="text-sm text-slate-500">/ month</span>
                </div>
                {plan.commissionPercent !== undefined && plan.role === 'provider' && (
                  <div className="mt-1 text-xs font-semibold text-amber-700">{plan.commissionPercent}% platform commission</div>
                )}
                <ul className="mt-6 space-y-3 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-slate-700">
                      <svg className="mt-0.5 h-4 w-4 flex-none text-primary-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => subscribe(plan.id)}
                  disabled={busy === plan.id || isCurrent}
                  className={`press mt-7 w-full rounded-full py-3 text-sm font-bold transition-colors ${isCurrent ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : featured ? 'bg-primary-700 hover:bg-primary-800 text-white' : 'border border-primary-300 text-primary-800 hover:bg-primary-50'}`}
                >
                  {isCurrent ? '✓ Current plan' : busy === plan.id ? 'Activating…' : 'Subscribe'}
                </button>
              </motion.div>
            );
          })}
        </motion.div>

        {mySubs.length > 0 && (
          <motion.section
            className="mt-16"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={spring.soft}
          >
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Billing history</h2>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 shadow-glass overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <tr><th className="px-4 py-3">Subscription</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th></tr>
                </thead>
                <tbody>
                  {mySubs.flatMap((sub) => sub.invoices.map((inv, ri) => (
                    <motion.tr
                      key={inv.id}
                      initial={{ opacity: 0, x: -12 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: Math.min(ri * 0.04, 0.4) }}
                      className="border-t border-slate-100"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900">{sub.planName}</td>
                      <td className="px-4 py-3 font-mono text-xs">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">₹{inv.amount.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3">{inv.method}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">{inv.status}</span></td>
                      <td className="px-4 py-3 text-slate-500">{new Date(inv.paidAt).toLocaleDateString()}</td>
                    </motion.tr>
                  )))}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}
      </section>
    </main>
  );
}

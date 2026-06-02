import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

// Personal insurance policy wallet — DARK until INSURANCE_DISPLAY_ENABLED. The
// policies endpoint 503s while the flag is off, so this stays hidden by default.
// Display only — record insurer + policy number (returned masked). No claims.
export default function PolicyWallet() {
  const [enabled, setEnabled] = useState(false);
  const [policies, setPolicies] = useState([]);
  const [form, setForm] = useState({ insurer: '', policyNumber: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = () => api.getInsurancePolicies()
    .then((list) => { setEnabled(true); setPolicies(Array.isArray(list) ? list : []); })
    .catch(() => { setEnabled(false); }); // 503 when off → hidden

  useEffect(() => { load(); }, []);

  if (!enabled) return null;

  const add = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.insurer.trim() || !form.policyNumber.trim()) return setError('Insurer and policy number are required.');
    setBusy(true);
    try {
      await api.addInsurancePolicy({ insurer: form.insurer.trim(), policyNumber: form.policyNumber.trim() });
      setForm({ insurer: '', policyNumber: '' });
      await load();
    } catch (err) {
      setError(err?.message || 'Could not save policy.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => { try { await api.removeInsurancePolicy(id); await load(); } catch { /* ignore */ } };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6">
      <h2 className="font-serif text-xl font-bold text-slate-900">Insurance wallet</h2>
      <p className="mt-1 text-sm text-slate-500">Save your policy so it's handy at in-network hospitals. We never share it without your say-so.</p>

      <div className="mt-4 space-y-2">
        {policies.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3">
            <div><span className="font-semibold text-slate-800">{p.insurer}</span><span className="ml-2 text-sm text-slate-500">{p.policyNumber}</span></div>
            <button onClick={() => remove(p.id)} className="text-xs font-semibold text-rose-600 hover:underline">Remove</button>
          </div>
        ))}
        {policies.length === 0 && <p className="text-sm text-slate-400">No policies saved yet.</p>}
      </div>

      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input value={form.insurer} onChange={(e) => setForm({ ...form, insurer: e.target.value })} placeholder="Insurer (e.g. Star Health)" className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-primary-500" />
        <input value={form.policyNumber} onChange={(e) => setForm({ ...form, policyNumber: e.target.value })} placeholder="Policy number" className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-primary-500" />
        <button type="submit" disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:bg-slate-200 text-white font-bold px-5 py-2.5 text-sm">{busy ? 'Saving…' : 'Save'}</button>
      </form>
      {error && <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>}
    </section>
  );
}

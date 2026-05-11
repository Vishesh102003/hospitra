import { useState } from 'react';
import { api } from '../lib/api';
import { PageHero } from '../components/ui/PageHero';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [message, setMessage] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await api.submitContact({ ...form, subject: 'Website inquiry' });
      setMessage(result.message || 'Thank you. Your message has been received.');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <main className="h-page bg-white">
      <PageHero
        eyebrow="Contact"
        title="Get in touch"
        subtitle="Talk to our patient support, partnerships team, or corporate sales — whichever fits."
      />
      <section className="h-wrap grid gap-12 py-16 lg:grid-cols-[0.8fr_1fr]">
        <div>
          <div className="space-y-4 text-lg text-slate-600">
            <p><span className="font-semibold text-slate-900">Email:</span> support@hospitra.com</p>
            <p><span className="font-semibold text-slate-900">Phone:</span> +91-7676082181</p>
            <p><span className="font-semibold text-slate-900">Location:</span> Bangalore</p>
          </div>
        </div>
        <form className="h-card p-8" onSubmit={submit}>
          <h2 className="text-2xl font-semibold text-slate-950">Send a message</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Input label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
            <Input label="Email" type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} required />
            <Input label="Phone" type="tel" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} required />
            <label className="md:col-span-2">
              <span className="mb-2 block font-medium text-slate-700">Message</span>
              <textarea required minLength={10} rows="5" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} className="h-input" />
            </label>
          </div>
          <button className="h-primary-btn mt-6 px-8 py-4">Submit</button>
          {message && <p className="mt-4 font-medium text-emerald-700">{message}</p>}
        </form>
      </section>
    </main>
  );
}

function Input({ label, type = 'text', value, onChange, required = false }) {
  return (
    <label>
      <span className="mb-2 block font-medium text-slate-700">{label}</span>
      <input required={required} type={type} value={value} onChange={(event) => onChange(event.target.value)} className="h-input" />
    </label>
  );
}

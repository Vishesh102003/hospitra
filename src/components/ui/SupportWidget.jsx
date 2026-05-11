import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FilledIcon } from './FilledIcon';
import { api } from '../../lib/api';

const QUICK_ACTIONS = [
  { icon: 'phone',    label: 'Call us',     href: 'tel:+917676082181' },
  { icon: 'envelope', label: 'Email',       href: 'mailto:support@hospitra.com' },
  { icon: 'ambulance', label: 'Emergency',  href: '/sos' },
];

export default function SupportWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { from: 'agent', text: "Hi! I'm Asha from Hospitra support. How can I help today?" },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const send = async (e) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages(m => [...m, { from: 'me', text }]);
    setDraft('');
    setSending(true);
    try {
      await api.submitContact({ name: 'Live chat user', email: 'chat@hospitra.local', phone: '', subject: 'Live chat', message: text });
      setTimeout(() => {
        setMessages(m => [...m, { from: 'agent', text: "Got it. A specialist will reach out shortly. Anything else I can help with?" }]);
        setSending(false);
      }, 700);
    } catch (err) {
      setMessages(m => [...m, { from: 'agent', text: `Couldn't reach the team — try ${err.message}` }]);
      setSending(false);
    }
  };

  return (
    <>
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.6 }}
        onClick={() => setOpen(v => !v)}
        className="fixed bottom-5 right-5 z-40 h-14 w-14 rounded-full bg-gradient-to-br from-primary-600 to-primary-800 text-white shadow-xl shadow-primary-300/40 flex items-center justify-center"
        aria-label="Open support chat"
      >
        <AnimatePresence mode="wait">
          {open ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} className="text-2xl leading-none">×</motion.span>
          ) : (
            <motion.span key="msg" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }}>
              <FilledIcon name="envelope" className="h-6 w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            className="fixed bottom-24 right-5 z-40 w-[min(92vw,360px)] rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
            style={{ height: 'min(70vh, 540px)' }}
          >
            <header className="bg-gradient-to-br from-primary-600 to-primary-800 text-white p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center font-bold">A</div>
              <div>
                <div className="font-bold leading-tight">Hospitra Support</div>
                <div className="text-[11px] text-primary-100 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" /> Online · replies in 2 min
                </div>
              </div>
            </header>

            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
              {QUICK_ACTIONS.map(a => (
                <a key={a.label} href={a.href} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-800 whitespace-nowrap">
                  <FilledIcon name={a.icon} className="h-3.5 w-3.5" />{a.label}
                </a>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.from === 'me' ? 'bg-primary-700 text-white rounded-br-md' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-2.5 text-sm text-slate-400 flex gap-1">
                    <span className="animate-bounce">·</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.15s' }}>·</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.3s' }}>·</span>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={send} className="p-3 border-t border-slate-100 flex gap-2 bg-white">
              <input
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="Type a message…"
                className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
              <button type="submit" disabled={!draft.trim()} className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:bg-slate-200 text-white px-4 py-2.5 text-sm font-bold">
                Send
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

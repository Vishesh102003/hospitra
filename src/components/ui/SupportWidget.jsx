import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FilledIcon } from './FilledIcon';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const QUICK_ACTIONS = [
  { icon: 'phone',    label: 'Call us',    href: 'tel:+917676082181' },
  { icon: 'envelope', label: 'Email',      href: 'mailto:support@hospitra.com' },
];

const POLL_INTERVAL_MS = 5000;

export default function SupportWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [unread, setUnread] = useState(0);
  const scrollRef = useRef(null);
  const pollTimer = useRef(null);
  const wasOpen = useRef(false);

  // Open / refresh the user's support thread when the widget is opened.
  const openThread = async () => {
    if (!user) return;
    try {
      const t = await api.openChatThread('General support');
      setThread(t);
      const msgs = await api.getChatMessages(t.id);
      setMessages(msgs || []);
      setUnread(0);
      setError(null);
    } catch (err) {
      setError(err.message || "Couldn't open chat.");
    }
  };

  useEffect(() => {
    if (open && !wasOpen.current) {
      wasOpen.current = true;
      openThread();
    }
    if (!open) wasOpen.current = false;
  }, [open, user]);

  // Poll for new messages while widget is open. Also poll quietly in the
  // background when closed (every 30s) so the badge stays accurate.
  useEffect(() => {
    if (!user) return;
    const tick = async () => {
      if (!user) return;
      try {
        if (open && thread) {
          const msgs = await api.getChatMessages(thread.id);
          setMessages(msgs || []);
        } else {
          // Background poll — refresh thread metadata to update unread badge.
          const all = await api.getMyChatThreads().catch(() => []);
          const active = all.find((t) => t.status === 'open');
          if (active) setUnread(active.unreadForUser || 0);
        }
      } catch { /* swallow — UI handles persistent errors via send */ }
    };
    const interval = open ? POLL_INTERVAL_MS : 30_000;
    pollTimer.current = setInterval(tick, interval);
    return () => { if (pollTimer.current) clearInterval(pollTimer.current); };
  }, [open, thread?.id, user]);

  // Autoscroll on new messages.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length]);

  const send = async (e) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || !thread) return;
    setSending(true);
    setError(null);
    // Optimistic: render immediately.
    const optimistic = { id: `tmp-${Date.now()}`, from: 'user', body: text, at: new Date().toISOString(), authorName: user?.name };
    setMessages((m) => [...m, optimistic]);
    setDraft('');
    try {
      await api.sendChatMessage(thread.id, text);
      const refreshed = await api.getChatMessages(thread.id);
      setMessages(refreshed || []);
    } catch (err) {
      setError(err.message || 'Could not send. Please try again.');
      // Roll back optimistic message.
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
    } finally {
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
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-40 h-14 w-14 rounded-full bg-gradient-to-br from-primary-700 via-primary-600 to-primary-500 text-white ring-1 ring-white/40 shadow-glow-aqua flex items-center justify-center"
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
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 rounded-full bg-rose-500 border-2 border-white text-[10px] font-bold text-white flex items-center justify-center px-1">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            className="fixed bottom-24 right-5 z-40 w-[min(92vw,360px)] rounded-3xl bg-white/85 backdrop-blur-2xl shadow-glass-lg border border-white/60 ring-1 ring-slate-200/50 overflow-hidden flex flex-col"
            style={{ height: 'min(70vh, 540px)' }}
          >
            <header className="bg-gradient-to-br from-[#131945] via-[#232c63] to-[#2d3876] text-white p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center font-bold">H</div>
              <div className="min-w-0">
                <div className="font-bold leading-tight">Hospitra Support</div>
                <div className="text-[11px] text-primary-100 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" /> Online · replies in a few minutes
                </div>
              </div>
            </header>

            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
              {QUICK_ACTIONS.map((a) => (
                <a key={a.label} href={a.href} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-800 whitespace-nowrap">
                  <FilledIcon name={a.icon} className="h-3.5 w-3.5" />{a.label}
                </a>
              ))}
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
              {!user && (
                <div className="rounded-2xl bg-white border border-slate-200 p-4 text-sm text-slate-700">
                  Please <a href="/login" className="font-bold text-primary-700 underline">sign in</a> to start a support conversation. Or use the call / email buttons above.
                </div>
              )}
              {user && !thread && !error && (
                <div className="text-center text-sm text-slate-500 py-8">Opening conversation…</div>
              )}
              {error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                  {error}
                </div>
              )}
              {user && thread && messages.length === 0 && !error && (
                <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-4 text-sm text-slate-500 text-center">
                  Send your first message — a Hospitra specialist will reply shortly.
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.from === 'user' ? 'bg-primary-700 text-white rounded-br-md' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'}`}>
                    {m.body}
                    <div className={`text-[10px] mt-1 ${m.from === 'user' ? 'text-primary-100' : 'text-slate-400'}`}>
                      {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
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

            <form onSubmit={send} className="p-3 border-t border-slate-100/80 flex gap-2 bg-white/80 backdrop-blur-sm">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={user ? 'Type a message…' : 'Sign in to chat'}
                disabled={!user || !thread}
                className="flex-1 rounded-full border border-slate-200 bg-white/80 px-4 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 disabled:bg-slate-100 disabled:text-slate-400"
              />
              <button type="submit" disabled={!draft.trim() || !user || !thread || sending} className="rounded-full bg-gradient-to-br from-primary-700 to-primary-500 hover:from-primary-800 hover:to-primary-500 disabled:bg-slate-200 disabled:bg-none text-white px-4 py-2.5 text-sm font-bold">
                Send
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

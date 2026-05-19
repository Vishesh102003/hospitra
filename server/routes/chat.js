// Live chat — user ↔ Hospitra support, REST + poll-based (no WebSocket dep).
// Each user has at most one open thread at a time. Ownership enforced — a
// user can only read/post in their own thread; admins see everything.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { chatThreads, chatMessages, users } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { addNotification } from '../helpers/notifications.js';
import { openThreadSchema, sendMessageSchema } from '../schemas/chat/index.js';

const router = Router();

function findOrCreateOpenThread(userId, subject) {
  let thread = chatThreads.find((t) => t.userId === userId && t.status === 'open');
  if (thread) return thread;
  thread = {
    id: id('thread'),
    userId,
    subject: String(subject || 'Support request').slice(0, 120),
    status: 'open',
    createdAt: now(),
    updatedAt: now(),
    lastMessagePreview: '',
    unreadForUser: 0,
    unreadForSupport: 0,
  };
  chatThreads.unshift(thread);
  return thread;
}

router.post('/chat/threads', auth, openThreadSchema, validate, (req, res) => {
  const thread = findOrCreateOpenThread(req.user.id, req.body.subject);
  ok(res, thread, 'Thread ready.');
});

router.get('/chat/threads', auth, (req, res) => {
  const mine = chatThreads.filter((t) => t.userId === req.user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  ok(res, mine);
});

router.get('/chat/threads/:threadId/messages', auth, (req, res) => {
  const thread = chatThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ success: false, message: 'Thread not found.' });
  if (thread.userId !== req.user.id && req.user.role !== 'admin') {
    // Return 404 (not 403) so attackers can't enumerate valid thread IDs.
    return res.status(404).json({ success: false, message: 'Thread not found.' });
  }
  const list = chatMessages.filter((m) => m.threadId === thread.id).sort((a, b) => a.at.localeCompare(b.at));
  if (req.user.role === 'admin') {
    if (thread.unreadForSupport) { thread.unreadForSupport = 0; persistItem('chatThreads', thread); }
  } else {
    if (thread.unreadForUser) { thread.unreadForUser = 0; persistItem('chatThreads', thread); }
  }
  ok(res, list);
});

router.post('/chat/threads/:threadId/messages', auth, sendMessageSchema, validate, (req, res) => {
  const thread = chatThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ success: false, message: 'Thread not found.' });
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && thread.userId !== req.user.id) {
    // 404 (not 403) — same enumeration-safe behaviour as the GET handler (F14).
    return res.status(404).json({ success: false, message: 'Thread not found.' });
  }
  if (thread.status === 'closed') {
    return res.status(409).json({ success: false, message: 'This conversation has been closed. Start a new one.' });
  }
  const msg = {
    id: id('msg'),
    threadId: thread.id,
    from: isAdmin ? 'support' : 'user',
    authorId: req.user.id,
    authorName: req.user.name,
    body: req.body.body,
    at: now(),
    read: false,
  };
  chatMessages.unshift(msg);
  thread.updatedAt = now();
  thread.lastMessagePreview = msg.body.slice(0, 120);
  if (isAdmin) { thread.unreadForUser += 1; }
  else { thread.unreadForSupport += 1; }
  persistItem('chatThreads', thread);
  if (isAdmin) {
    addNotification(thread.userId, 'New reply from Hospitra support', msg.body.slice(0, 140), 'Dashboard');
  } else {
    const admin = users.find((u) => u.role === 'admin');
    if (admin) addNotification(admin.id, `New support message from ${req.user.name}`, msg.body.slice(0, 140), 'Dashboard');
  }
  ok(res, msg, 'Message sent.', 201);
});

router.get('/admin/chat/threads', auth, role('admin'), (req, res) => {
  const enriched = chatThreads
    .map((t) => ({ ...t, user: users.find((u) => u.id === t.userId)?.name || 'Unknown' }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  ok(res, enriched);
});

router.patch('/admin/chat/threads/:threadId/close', auth, role('admin'), (req, res) => {
  const thread = chatThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ success: false, message: 'Thread not found.' });
  thread.status = 'closed';
  thread.closedAt = now();
  persistItem('chatThreads', thread);
  addNotification(thread.userId, 'Support conversation closed', 'Your support thread has been closed. Open a new one anytime.', 'Dashboard');
  ok(res, thread, 'Thread closed.');
});

export default router;

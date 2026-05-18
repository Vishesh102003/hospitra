// addNotification — write to the notifications store + fire-and-forget the
// real-world delivery (WhatsApp / SMS / Email via notify.js dispatcher).
// Dashboard channel is in-app only — no external send.
import { notifications, users } from '../state/index.js';
import { dispatch as dispatchNotification } from '../utils/notify.js';
import { persistItem } from '../db/store.js';
import { id, now } from './ids.js';

export function addNotification(userId, title, message, channel = 'Dashboard', extras = {}) {
  const record = {
    id: id('notif'),
    userId,
    channel,
    title,
    message,
    read: false,
    createdAt: now(),
    delivery: 'queued',
    ...extras,
  };
  notifications.unshift(record);

  const recipient = users.find((item) => item.id === userId);
  if (recipient && channel !== 'Dashboard') {
    dispatchNotification({ user: recipient, channel, title, message, templateId: extras.templateId, params: extras.params })
      .then((result) => {
        record.delivery = result.ok ? 'sent' : (result.dev ? 'dev' : 'failed');
        record.deliveryDetail = result.provider || result.error || result.skipped || '';
        persistItem('notifications', record);  // F9: async status must reach Mongo
      })
      .catch((err) => {
        record.delivery = 'failed';
        record.deliveryDetail = err.message;
        persistItem('notifications', record);  // F9: async status must reach Mongo
      });
  } else if (channel === 'Dashboard') {
    record.delivery = 'in_app';
  }
  return record;
}

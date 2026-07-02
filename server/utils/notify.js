// Unified notification gateway for Hospitra.
// - WhatsApp via MessageBird (templates) — keys from MESSAGE_BIRD_*
// - Email via SendGrid (preferred) or SMTP (Nodemailer)
// - SMS via MessageBird Conversations (text channel)
//
// There is NO dev/console fallback: if a provider's credentials are absent a
// send returns { ok:false, error } and is recorded as a failed delivery. The
// app never crashes (dispatch() catches), but it also never pretends a message
// was "sent" — production requires real provider credentials to be configured.

import nodemailer from 'nodemailer';
import sgMail from '@sendgrid/mail';
import fetch from 'node-fetch';
import { sendMessageBirdTemplate } from './messagebird.js';
import { flagEnabled } from '../helpers/flags.js';
import { featureFlags } from '../state/index.js';

const FROM_EMAIL = process.env.MAIL_FROM || 'no-reply@hospitra.com';
const FROM_NAME  = process.env.MAIL_FROM_NAME || 'Hospitra';

// Escape user-controlled text before interpolating it into HTML email bodies.
// dispatch() sends plain `text` (which routinely contains attacker-settable
// names / summaries delivered to another user), so the auto-HTML fallback below
// must never render it as live markup.
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

if (process.env.SENDGRID_API_KEY) sgMail.setApiKey(process.env.SENDGRID_API_KEY);

let transporter = null;
function smtp() {
  if (transporter || !process.env.SMTP_HOST) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

export async function sendEmail({ to, subject, text, html }) {
  if (!to) return { ok: false, skipped: 'no-to' };
  if (process.env.SENDGRID_API_KEY) {
    try {
      const [resp] = await sgMail.send({
        to,
        from: { email: FROM_EMAIL, name: FROM_NAME },
        subject,
        text,
        html: html || `<p>${escapeHtml(text)}</p>`,
      });
      return { ok: true, provider: 'sendgrid', status: resp.statusCode };
    } catch (err) {
      console.error('[email:sendgrid] failed', err.response?.body || err.message);
      return { ok: false, provider: 'sendgrid', error: err.message };
    }
  }
  const tp = smtp();
  if (tp) {
    try {
      const info = await tp.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, to, subject, text, html });
      return { ok: true, provider: 'smtp', id: info.messageId };
    } catch (err) {
      console.error('[email:smtp] failed', err.message);
      return { ok: false, provider: 'smtp', error: err.message };
    }
  }
  console.warn('[email] no SENDGRID_API_KEY or SMTP_HOST configured — email NOT sent to', to);
  return { ok: false, error: 'email provider not configured' };
}

export async function sendWhatsApp({ to, templateId, params = [], languageCode = 'en' }) {
  if (!to) return { ok: false, skipped: 'no-to' };
  const tpl = templateId || process.env.MESSAGE_BIRD_NOTIFY_TEMPLATE || process.env.MESSAGE_BIRD_TEMPLATE_ID;
  if (!tpl) {
    console.warn('[whatsapp] no template configured — message NOT sent', { to });
    return { ok: false, skipped: 'no-template' };
  }
  // The default `one_time_password_new` template only accepts a single text
  // parameter, so collapse multi-arg notifications into a single string. WA
  // strips line breaks in HSM body params, so use a separator instead.
  const collapsed = (params.length <= 1) ? params : [params.filter(Boolean).join(' — ')];
  return sendMessageBirdTemplate({ to, templateId: tpl, params: collapsed, languageCode });
}

export async function sendSMS({ to, body }) {
  if (!to) return { ok: false, skipped: 'no-to' };
  // MessageBird SMS endpoint
  if (process.env.MESSAGE_BIRD_KEY) {
    try {
      const digits = String(to).replace(/\D/g, '');
      const recipient = digits.length > 10 ? `+${digits}` : `+${process.env.MESSAGE_BIRD_COUNTRY_CODE || '91'}${digits}`;
      const res = await fetch('https://rest.messagebird.com/messages', {
        method: 'POST',
        headers: {
          Authorization: `AccessKey ${process.env.MESSAGE_BIRD_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originator: process.env.MESSAGE_BIRD_SMS_FROM || 'Hospitra',
          recipients: [recipient],
          body,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error('[sms:messagebird] failed', res.status, json);
        return { ok: false, status: res.status };
      }
      return { ok: true, provider: 'messagebird', id: json.id };
    } catch (err) {
      console.error('[sms:messagebird] exception', err.message);
      return { ok: false, error: err.message };
    }
  }
  console.warn('[sms] no MESSAGE_BIRD_KEY configured — SMS NOT sent to', to);
  return { ok: false, error: 'sms provider not configured' };
}

// WhatsApp is only usable when WHATSAPP_EN is on AND an approved template is
// configured. Real Meta/MessageBird template IDs + approval + provider creds
// are activation-time concerns; until then this stays false and WhatsApp
// messages fall back to SMS.
export function whatsappApproved(templateId) {
  const tpl = templateId || process.env.MESSAGE_BIRD_NOTIFY_TEMPLATE || process.env.MESSAGE_BIRD_TEMPLATE_ID;
  return flagEnabled('WHATSAPP_EN', featureFlags) && Boolean(tpl);
}

// Resolve the EFFECTIVE channel. A WhatsApp message falls back to SMS whenever
// WhatsApp isn't approved/enabled — it is never silently dropped.
export function resolveChannel(channel, templateId) {
  const ch = String(channel || 'Dashboard').toLowerCase();
  if (ch === 'whatsapp') return whatsappApproved(templateId) ? 'whatsapp' : 'sms';
  return ch;
}

// Dispatch: pick channels based on the notification record.
// channels: ['Email'|'SMS'|'WhatsApp'|'Dashboard']
export async function dispatch({ user, channel, title, message, templateId, params }) {
  if (!user) return { ok: false, skipped: 'no-user' };
  const ch = resolveChannel(channel, templateId);
  try {
    if (ch === 'email')    return await sendEmail({ to: user.email, subject: title, text: message });
    if (ch === 'sms')      return await sendSMS({ to: user.phone, body: `${title}: ${message}` });
    if (ch === 'whatsapp') return await sendWhatsApp({ to: user.phone, templateId, params: params || [title, message] });
    return { ok: true, channel: 'dashboard' }; // dashboard-only, no external send
  } catch (err) {
    console.error('[notify:dispatch] error', err.message);
    return { ok: false, error: err.message };
  }
}

// MessageBird WhatsApp HSM sender.
// Backend targets Node 14, which has no global fetch — polyfill via node-fetch.
//
// HSM template + sandbox notes:
// • The recipient WhatsApp number must be opted in to your MessageBird
//   workspace OR the template must be pre-approved for cold messaging.
// • For sandbox workspaces, only test numbers explicitly added under
//   "Sandbox recipients" will actually receive messages — every other
//   number returns a successful API call but never delivers.
// • If you see `OTP sent.` but no message arrives, check the workspace
//   status page or use the `devCode` fallback exposed in non-production
//   environments below.

import fetch from 'node-fetch';

const ENDPOINT = 'https://conversations.messagebird.com/v1/send';

const NAMESPACE = process.env.MESSAGE_BIRD_NAMESPACE;
const CHANNEL   = process.env.MESSAGE_BIRD_CHANNEL;
const COUNTRY   = process.env.MESSAGE_BIRD_COUNTRY_CODE || '91';
const IS_PROD = process.env.NODE_ENV === 'production';

function maskPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

function normalizeTo(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) throw new Error('Phone required');
  // If user provided country prefix (e.g. starts with 91 and length 12), use as-is
  if (digits.length > 10) return `+${digits}`;
  return `+${COUNTRY}${digits}`;
}

export async function sendMessageBirdTemplate({ to, templateId, params = [], languageCode = 'en' }) {
  const KEY = process.env.MESSAGE_BIRD_KEY;
  if (!KEY) {
    console.warn('[messagebird] MESSAGE_BIRD_KEY not set — message NOT sent.');
    if (!IS_PROD) console.log('[messagebird:dev]', { to: maskPhone(to), templateId, paramCount: params.length });
    return { ok: false, dev: !IS_PROD, error: 'MessageBird key not configured' };
  }
  if (!NAMESPACE || !CHANNEL) {
    console.warn('[messagebird] MESSAGE_BIRD_NAMESPACE / MESSAGE_BIRD_CHANNEL not configured — template send skipped.');
    return { ok: false, dev: !IS_PROD, skipped: 'no-namespace-or-channel' };
  }

  const toNormalized = normalizeTo(to);
  const body = {
    type: 'hsm',
    content: {
      hsm: {
        namespace: NAMESPACE,
        templateName: templateId,
        language: { code: languageCode },
        ...(params.length > 0 && {
          components: [
            {
              type: 'body',
              parameters: params.map((p) => ({ type: 'text', text: String(p) })),
            },
          ],
        }),
      },
    },
    to: toNormalized,
    from: CHANNEL,
  };

  console.log('[messagebird] sending', { to: maskPhone(toNormalized), template: templateId, namespace: NAMESPACE, channel: CHANNEL });

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `AccessKey ${KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    console.log('[messagebird] response', res.status, json.id || json.status || '');
    if (!res.ok) {
      console.error('[messagebird] failed', res.status, json);
      return { ok: false, status: res.status, payload: json };
    }
    // MessageBird accepts the request but the WhatsApp Business backend may
    // still reject it later. Treat the HTTP 200/202 as "queued" rather than
    // "delivered" — surface the message id to the caller for tracing.
    return { ok: true, id: json.id, status: json.status, payload: json };
  } catch (err) {
    console.error('[messagebird] exception', err);
    return { ok: false, error: err.message };
  }
}

export async function sendOtp({ to, code, templateId }) {
  const tpl = templateId || process.env.MESSAGE_BIRD_TEMPLATE_ID || 'one_time_password_new';
  return sendMessageBirdTemplate({ to, templateId: tpl, params: [code] });
}

// ─────────────────────────────────────────────────────────────────────────
// MessageBird Verify API — the production-grade path for delivering OTPs.
// Why use this instead of HSM templates:
// • SMS delivery works for any phone number with no opt-in / approval step.
// • MessageBird generates and tracks the token; we never have to store it.
// • Built-in retries, expiry, rate-limiting, and brute-force protection.
// • Docs: https://developers.messagebird.com/api/verify/
// ─────────────────────────────────────────────────────────────────────────

const VERIFY_ENDPOINT = 'https://rest.messagebird.com/verify';
const VERIFY_ORIGINATOR = process.env.MESSAGE_BIRD_SMS_FROM || 'Hospitra';

export async function startVerify({ to, length = 6, ttl = 300, language = 'en-gb' }) {
  const KEY = process.env.MESSAGE_BIRD_KEY;
  if (!KEY) {
    console.warn('[verify] MESSAGE_BIRD_KEY missing — cannot start Verify.');
    return { ok: false, dev: !IS_PROD, error: 'SMS provider not configured' };
  }
  const recipient = normalizeTo(to);
  const body = {
    recipient,
    originator: VERIFY_ORIGINATOR,
    type: 'sms',
    template: 'Your Hospitra verification code is %token. It expires in 5 minutes.',
    tokenLength: length,
    timeout: ttl,
    language,
  };
  console.log('[verify] starting', { recipient: maskPhone(recipient), originator: VERIFY_ORIGINATOR });
  try {
    const res = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `AccessKey ${KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    console.log('[verify] response', res.status, json.id || json.status || '');
    if (!res.ok) {
      return { ok: false, status: res.status, payload: json, error: json?.errors?.[0]?.description || `HTTP ${res.status}` };
    }
    // MessageBird returns: { id, href, recipient, status: 'sent', validUntil, ... }
    return { ok: true, id: json.id, status: json.status, payload: json };
  } catch (err) {
    console.error('[verify] exception', err.message);
    return { ok: false, error: err.message };
  }
}

export async function confirmVerify({ id, token }) {
  const KEY = process.env.MESSAGE_BIRD_KEY;
  if (!KEY) return { ok: false, dev: true };
  if (!id || !token) return { ok: false, error: 'id and token required' };
  try {
    const url = `${VERIFY_ENDPOINT}/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `AccessKey ${KEY}` },
    });
    const json = await res.json().catch(() => ({}));
    console.log('[verify] confirm response', res.status, json.status || '');
    if (res.status === 200 && json.status === 'verified') {
      return { ok: true, payload: json };
    }
    // MessageBird returns 422 with error description on invalid/expired token
    return { ok: false, status: res.status, payload: json, error: json?.errors?.[0]?.description || 'Invalid OTP' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function cancelVerify({ id }) {
  const KEY = process.env.MESSAGE_BIRD_KEY;
  if (!KEY || !id) return;
  try {
    await fetch(`${VERIFY_ENDPOINT}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `AccessKey ${KEY}` },
    });
  } catch {}
}

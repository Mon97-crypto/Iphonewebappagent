// POST /api/verify
import crypto from 'node:crypto';
//   { session_id }  -> after Stripe Checkout returns: issue a Pro pass
//   { token }       -> refresh a pass if the subscription is still active
//   { code }        -> redeem a beta/founder code listed in PRO_CODES
import { stripe, ACTIVE, periodEnd } from './_lib/stripe.js';
import { sign, verify, json } from './_lib/token.js';

const GRACE = 3 * 86400;

// Best-effort cap on free passes per IP per day (per warm instance), so nobody
// mints thousands of passes to get around the per-pass AI limit.
const mints = new Map();
function tooManyMints(ip) {
  const key = `${new Date().toISOString().slice(0, 10)}:${ip}`;
  const n = (mints.get(key) || 0) + 1;
  mints.set(key, n);
  if (mints.size > 5000) mints.clear();
  return n > Number(process.env.FREE_PASSES_PER_IP || 10);
} // keep working 3 days past the period end while renewal settles

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
  const { session_id, token, code, free } = req.body || {};
  try {
    if (free) {
      // Free launch: every device gets an AI pass. Turn off with FREE_MODE=0 to go paid.
      if (process.env.FREE_MODE === '0') return json(res, 403, { error: 'free_off' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (tooManyMints(ip)) return json(res, 429, { error: 'Too many new devices today' });
      const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
      return json(res, 200, { token: sign({ kind: 'free', sub: 'free_' + crypto.randomUUID(), exp }), exp, free: true });
    }

    if (code) {
      const codes = (process.env.PRO_CODES || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (!codes.includes(String(code).trim().toUpperCase())) return json(res, 403, { error: "That code didn't work" });
      const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
      return json(res, 200, { token: sign({ kind: 'code', sub: 'code_' + crypto.randomUUID(), exp }), exp });
    }

    if (session_id) {
      if (!/^cs_[A-Za-z0-9_]+$/.test(session_id)) return json(res, 400, { error: 'Bad session' });
      const s = await stripe('GET', `checkout/sessions/${session_id}`, { expand: ['subscription'] });
      const sub = s.subscription;
      if (s.status !== 'complete' || !sub || !ACTIVE.has(sub.status)) return json(res, 402, { error: 'Subscription is not active' });
      const exp = periodEnd(sub) + GRACE;
      return json(res, 200, { token: sign({ kind: 'stripe', sub: sub.id, cus: s.customer, exp }), exp });
    }

    if (token) {
      const p = verify(token);
      if (!p) return json(res, 401, { error: 'Pass expired' });
      if (p.kind === 'free') {
        if (process.env.FREE_MODE === '0') return json(res, 403, { error: 'free_off' });
        const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
        return json(res, 200, { token: sign({ ...p, exp }), exp, free: true });
      }
      if (p.kind !== 'stripe') return json(res, 200, { token, exp: p.exp });
      const sub = await stripe('GET', `subscriptions/${p.sub}`);
      if (!ACTIVE.has(sub.status)) return json(res, 402, { error: 'Subscription is not active' });
      const exp = periodEnd(sub) + GRACE;
      return json(res, 200, { token: sign({ ...p, exp }), exp });
    }

    return json(res, 400, { error: 'Nothing to verify' });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message });
  }
}

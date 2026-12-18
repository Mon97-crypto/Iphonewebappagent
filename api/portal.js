// POST /api/portal (Bearer pass) -> { url } : Stripe customer portal to manage/cancel.
import { stripe } from './_lib/stripe.js';
import { verify, bearer, json, origin } from './_lib/token.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
  const p = verify(bearer(req));
  if (!p || p.kind !== 'stripe') return json(res, 401, { error: 'No subscription on this device' });
  try {
    const s = await stripe('POST', 'billing_portal/sessions', { customer: p.cus, return_url: origin(req) });
    return json(res, 200, { url: s.url });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message });
  }
}

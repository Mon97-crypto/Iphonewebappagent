// POST /api/checkout -> { url } : starts a $2/month Stripe Checkout subscription.
import { stripe } from './_lib/stripe.js';
import { json, origin } from './_lib/token.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
  try {
    const price = process.env.STRIPE_PRICE_ID;
    if (!price) return json(res, 503, { error: 'Payments are not configured yet' });
    const base = origin(req);
    const session = await stripe('POST', 'checkout/sessions', {
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?checkout=cancelled`,
      allow_promotion_codes: 'true',
      subscription_data: process.env.TRIAL_DAYS ? { trial_period_days: process.env.TRIAL_DAYS } : undefined,
    });
    return json(res, 200, { url: session.url });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message });
  }
}

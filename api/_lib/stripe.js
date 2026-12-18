// Minimal Stripe REST client (no SDK needed for three calls).
export async function stripe(method, path, params) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw Object.assign(new Error('Payments are not configured yet'), { status: 503 });
  const url = new URL(`https://api.stripe.com/v1/${path}`);
  const init = { method, headers: { Authorization: `Bearer ${key}` } };
  if (params) {
    const body = new URLSearchParams();
    const add = (k, v) => {
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach((x, i) => add(`${k}[${i}]`, x));
      else if (typeof v === 'object') Object.entries(v).forEach(([kk, vv]) => add(`${k}[${kk}]`, vv));
      else body.append(k, String(v));
    };
    Object.entries(params).forEach(([k, v]) => add(k, v));
    if (method === 'GET') url.search = body.toString();
    else {
      init.body = body;
      init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    }
  }
  const r = await fetch(url, init);
  const data = await r.json();
  if (!r.ok) throw Object.assign(new Error(data?.error?.message || 'Stripe error'), { status: 502 });
  return data;
}

export const ACTIVE = new Set(['active', 'trialing']);

export function periodEnd(sub) {
  // Newer Stripe API versions moved current_period_end onto subscription items.
  return sub?.current_period_end || sub?.items?.data?.[0]?.current_period_end || Math.floor(Date.now() / 1000) + 32 * 86400;
}

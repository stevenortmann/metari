// Normal document navigations only. The private console validates the signature
// and keeps the activity log behind its owner check. No tracking cookie or script.
import { next, waitUntil } from '@vercel/functions';

export const config = {
  runtime: 'nodejs',
  matcher: ['/', '/((?!admin(?:/|$)|api/|_vercel/|assets/|.*\\.(?!html?$)[^/]+$).*)']
};

const documents = new Set([
  '/', '/1x', '/food-service', '/gov', '/health', '/hospitality', '/micro1',
  '/micro1/command-center', '/retail', '/voice', '/investors', '/earn', '/campus',
  '/campus.html', '/gov/brief/capability-brief.html', '/gov/brief/og/og-card.html'
]);

function pageName(request) {
  const h = request.headers;
  const { hostname, pathname } = new URL(request.url);
  if (hostname !== 'www.metari.io' || request.method !== 'GET') return;
  if (!h.get('accept')?.includes('text/html')) return;
  if (h.has('sec-fetch-mode') && h.get('sec-fetch-mode') !== 'navigate') return;
  if (h.has('sec-fetch-dest') && h.get('sec-fetch-dest') !== 'document') return;
  if (/prefetch|prerender/i.test([h.get('sec-purpose'), h.get('purpose'), h.get('x-purpose')].join(' '))) return;
  const agent = h.get('user-agent') || '';
  if (!/Mozilla\//.test(agent) || /bot\b|spider|crawler|headless|preview|slurp|scanner|lighthouse|uptime|facebookexternalhit|whatsapp/i.test(agent)) return;
  const path = pathname.replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';
  return documents.has(path) ? path : undefined;
}

function details(request) {
  const h=request.headers;
  let city='';
  try { city=decodeURIComponent(h.get('x-vercel-ip-city')||'').slice(0,70); } catch {}
  return {ip:(h.get('x-real-ip')||h.get('x-vercel-forwarded-for')||'').slice(0,48),
    city,region:(h.get('x-vercel-ip-country-region')||'').slice(0,3),
    country:(h.get('x-vercel-ip-country')||'').slice(0,2),
    ua:(h.get('user-agent')||'').slice(0,360)};
}

async function notify(path, key, request) {
  const payload = JSON.stringify({ path, id: crypto.randomUUID(), at: Date.now(), visitor: details(request) });
  const encoder = new TextEncoder();
  const secret = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = await crypto.subtle.sign('HMAC', secret, encoder.encode(payload));
  const signature = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch('https://metari-training-console.vercel.app/admin/public-view', {
        method: 'POST', redirect: 'error', body: payload, signal: AbortSignal.timeout(6500),
        headers: { 'Content-Type': 'application/json', 'X-Metari-Signature': signature }
      });
      if (r.ok) return;
      if (r.status < 500 && r.status !== 429) break;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
  }
  console.warn('Metari page notification unavailable');
}

export default function middleware(request) {
  try {
    const secret = process.env.METARI_VIEW_SIGNING_KEY;
    if (process.env.VERCEL_ENV === 'production' && secret) {
      const path = pageName(request);
      if (path) waitUntil(notify(path, secret, request).catch(() => console.warn('Page notification delayed')));
    }
  } catch {}
  return next();
}

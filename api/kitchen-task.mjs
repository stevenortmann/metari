import source from '../assets/metari-replay/frames.js';

// Fixed annotation for the last frame of this simulation. The hand points and
// knife motion do not establish the shape of the food.
const observed = 'rounds';
const fps = 24;
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const hand = pts => Array.isArray(pts) && pts.length === 21 && pts.every(p => vector(p, 3));

function readAnnotations() {
  if (source.length !== 121) return null;
  const strokes = [], frames = [];
  for (const [index, f] of source.entries()) {
    if (f.frame !== index || !Number.isFinite(f.source_ms) ||
        Math.abs(f.source_ms - index * 1000 / fps) > 0.001 ||
        !hand(f.left_hand?.xyz) || !hand(f.right_hand?.xyz) ||
        !vector(f.left, 2) || !vector(f.right, 2) ||
        (f.blade_visible ? !vector(f.blade, 2) : f.blade !== null)) return null;
    const frame = index + 1;
    if (f.action === 'Downstroke' && source[index - 1]?.action !== f.action) strokes.push(frame);
    frames.push({
      frame, ms: f.source_ms, action: f.action, points: f.left_hand.xyz.length + f.right_hand.xyz.length,
      left: f.left, right: f.right, knife: f.blade_visible ? f.blade : null, method: f.blade_method
    });
  }
  return { frameCount: frames.length, fps, strokes, frames };
}
const trace = readAnnotations();

export default function kitchenTask(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, value) => { res.statusCode = status; res.end(JSON.stringify(value)); };
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(405, { error: 'Use GET.' });
  }
  const query = new URL(req.url, 'https://metari.io').searchParams;
  const target = query.get('target');
  if (query.size !== 1 || (target !== 'rounds' && target !== 'cubes')) {
    return send(400, { error: 'Choose rounds or cubes.' });
  }
  if (!trace) return send(503, { error: 'Frame annotations unavailable.' });
  return send(200, {
    tool: 'evaluate_cut', target, observed, result: target === observed ? 'PASS' : 'FAIL',
    basis: 'scripted', ...trace
  });
}

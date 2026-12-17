import source from './frames.js';
const fps = 24;
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const hand = pts => Array.isArray(pts) && pts.length === 21 && pts.every(p => vector(p, 3));

export function readAnnotations() {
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

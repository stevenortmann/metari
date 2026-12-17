// Fixed annotation for the last frame of this simulation. The hand points and
// knife motion do not establish the shape of the food.
const observed = 'rounds';
export default function kitchenTask(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, value) => { res.statusCode = status; res.end(JSON.stringify(value)); };
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(405, { error: 'Use GET.' });
  }
  const query = new URL(req.url, 'https://metari.io').searchParams;
  // Hosts may expose a parsed query separately or attach routing parameters.
  // Only the single, allowlisted task selector is used in the check.
  const values = query.getAll('target');
  const parsed = req.query?.target;
  const target = values.length ? values[0] : parsed;
  if (values.length > 1 || (parsed !== undefined && parsed !== target) ||
      (target !== 'rounds' && target !== 'cubes')) {
    return send(400, { error: 'Choose rounds or cubes.' });
  }
  return send(200, {
    tool: 'evaluate_cut', target, observed, result: target === observed ? 'PASS' : 'FAIL',
    basis: 'scripted', episode:'kitchen_prep_0418', frame:121
  });
}

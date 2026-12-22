// The Blender rig uses metres. RelayTorso's local +Y is up and -Z is forward.
// The jacket front, neckline, braid and clasp share one displacement.
// The field fades to zero under the scarf and above the belt.
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function weight(x, y, depth, tile) {
  // Tile numbers follow the 4 x 4 atlas in art/courier.py.
  const clasp = (tile === 4 || tile === 8 || tile === 9) &&
    x < .022 && depth > .15 && y > .24 && y < .322;
  if (clasp) return 1; // Keep the faceted stone and gold setting rigid.
  if (tile !== 0 && tile !== 1 && tile !== 4 && tile !== 7) return 0;
  return smooth(.19, .277, y) * (1 - smooth(.365, .414, y)) *
         smooth(.042, .112, depth) * (1 - smooth(.087, .163, x));
}

export function createCoatMotion(torso) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const {position, uv} = torso.geometry.attributes;
  const indices = [], rest = [], weights = [], ranges = [];
  for (let i = 0; i < position.count; i++) {
    const tile = Math.floor(uv.getX(i) * 4) + 4 * Math.floor(uv.getY(i) * 4);
    const y = position.getY(i);
    const w = weight(Math.abs(position.getX(i)), y, -position.getZ(i), tile);
    if (w < .001) continue;
    indices.push(i);
    rest.push(y);
    weights.push(w);
    // Coalesce nearby writes so the renderer can upload a few compact ranges.
    const last = ranges.at(-1);
    if (!last || i - last.end > 64) ranges.push({start:i, end:i});
    else last.end = i;
  }

  let previousY, previousVelocity = 0, lag = 0, rate = 0, applied = 0;
  return (dt, hipY, move, grounded) => {
    if (reduced?.matches || !(dt > 0 && dt <= .1) || !Number.isFinite(hipY)) {
      previousY = undefined;
      previousVelocity = lag = rate = 0;
    } else {
      const active = grounded && move > .001 && previousY !== undefined;
      const velocity = active ? Math.max(-2, Math.min(2, (hipY - previousY) / dt)) : 0;
      // Changes in vertical velocity give the coat an opposing impulse.
      // The exact critically damped solution is stable at 30, 60 and 120 Hz.
      if (active) rate -= .106 * move * (velocity - previousVelocity);
      previousY = hipY;
      previousVelocity = velocity;
      const omega = 22, decay = Math.exp(-omega * dt), slope = rate + omega * lag;
      lag = (lag + slope * dt) * decay;
      rate = (rate - omega * slope * dt) * decay;
      if (Math.abs(lag) < 1e-6 && Math.abs(rate) < 1e-5) lag = rate = 0;
    }

    // A smooth stop below 3.4 mm, even on an unusually abrupt step.
    const offset = .00335 * Math.tanh(lag / .00335);
    if (offset === applied) return;
    applied = offset;
    for (let j = 0; j < indices.length; j++) {
      position.setY(indices[j], rest[j] + offset * weights[j]);
    }
    // The toon outline references this same geometry. Replace stale ranges
    // when multiple simulation ticks precede a frame or the avatar is hidden.
    if (position.clearUpdateRanges && position.addUpdateRange) {
      position.clearUpdateRanges();
      for (const {start, end} of ranges) position.addUpdateRange(3 * start, 3 * (end - start + 1));
    }
    position.needsUpdate = true;
  };
}

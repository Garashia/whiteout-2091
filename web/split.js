// Depth is interpolated from the corners of a triangle. On a face hundreds of
// metres long that passes under the camera, rounding grows to centimetres and
// layers a few centimetres apart trade places from frame to frame. Long boxes
// are therefore drawn as a row of shorter ones; nothing else changes.
export const LONGEST = 24;

/** Calls f(x, y, z, w, h, d) for each piece of an unrotated box. */
export function pieces(x, y, z, w, h, d, f) {
  // Large floors keep to about a hundred pieces.
  const limit = Math.max(LONGEST, Math.sqrt(w * d / 100));
  const n = Math.max(1, Math.ceil(w / limit - .01)), m = Math.max(1, Math.ceil(d / limit - .01));
  if (n * m === 1) return f(x, y, z, w, h, d);
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) f(x + w * ((i + .5) / n - .5), y, z + d * ((k + .5) / m - .5), w / n, h, d / m);
}

/** Ground sheet with small triangles around its centre and large ones far out. */
export function sheet(T, half) {
  const line = [0, 1.5, 3, 5, 8, 12, 18, 27, 40, 60, 90, 140, 220, 340, 520, 760, half], at = [...line.slice(1).reverse().map(v => -v), ...line];
  const g = new T.PlaneGeometry(1, 1, at.length - 1, at.length - 1), p = g.attributes.position, n = at.length;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.setXY(j * n + i, at[i], -at[j]);
  g.computeBoundingSphere();
  return g;
}

/** Rounds to a grid and stays there until the value is well past the halfway
 * line, so standing on a boundary cannot switch the scene back and forth. */
export function steady(step, slack = .15) {
  let at = null;
  return value => {
    const q = value / step;
    if (at === null || Math.abs(q - at) > .5 + slack) at = Math.round(q);
    return at;
  };
}

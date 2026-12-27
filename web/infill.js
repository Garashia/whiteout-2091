// Fill the gaps between the large buildings of an ordinary block. Real Sapporo
// blocks have a continuous street wall of narrow lots, a lane through the
// middle, coin parking and back yards. Everything here is deterministic.
const EDGE = 42.6;          // Street wall, just behind the 16.5m sidewalk line.
const LANE = 3.3;           // Half width of the service lane through the block.

const hit = (a, b, gap) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.z0 < b.z1 + gap && a.z1 > b.z0 - gap;

// kinds: [style, pattern, palette key, weight]. Patterns come from facade.js.
const CHARACTERS = {
  downtown: {floors: [4, 11], lot: [9, 17], depth: [15, 24], gap: .7, parking: 1,
    kinds: [[0, 1, 'TILE'], [0, 2, 'TILE'], [0, 1, 'PANEL'], [2, 0, 'DARK'], [0, 5, 'PANEL'], [1, 2, 'TOWN']]},
  nightlife: {floors: [5, 10], lot: [7, 13], depth: [14, 20], gap: .6, parking: 1,
    kinds: [[1, 2, 'TOWN'], [1, 1, 'DARK'], [1, 5, 'TOWN'], [0, 2, 'TILE'], [1, 1, 'TOWN']]},
  residential: {floors: [3, 14], lot: [13, 24], depth: [13, 17], gap: 2.6, parking: 2,
    kinds: [[0, 4, 'TILE'], [0, 4, 'PANEL'], [0, 4, 'TILE'], [0, 2, 'TILE'], [0, 1, 'PANEL'], [0, 4, 'TOWN']]},
  workshop: {floors: [2, 6], lot: [14, 26], depth: [16, 24], gap: 2.4, parking: 2,
    kinds: [[0, 2, 'TILE'], [7, 7, 'PANEL'], [0, 1, 'PANEL'], [0, 4, 'TILE'], [7, 7, 'METAL'], [0, 2, 'TOWN']]}
};

/** The pay station of a car park, at its street corner. */
export const payStation = lot => lot.side === 'yard' ? null : {x: lot.x + lot.w / 2 - .5, z: lot.z - lot.d / 2 + .5};

/** The canopy over a building's door: the face it is on, how wide, and where its two posts stand. */
export function entranceOf(b) {
  if ((b.y0 || 0) >= .6 || b.infill || b.south || b.custom) return null;
  const open = b.open || {n: 1, s: 1, e: 1, w: 1}, faces = [];
  if (open.s) faces.push([0, 1]); if (open.n) faces.push([0, -1]); if (open.e) faces.push([1, 0]); if (open.w) faces.push([-1, 0]);
  if (!faces.length) return null;
  const roll = Math.sin(b.x * 12.9898 + b.z * 78.233 + 21 * 37.719) * 43758.5453, face = faces[Math.floor((roll - Math.floor(roll)) * faces.length)];
  const [fx, fz] = face, wide = Math.min(9, (fx ? b.d : b.w) * .3), reach = 2.6;
  return {face, wide, reach, posts: [-1, 1].map(s => { const a = s * (wide / 2 - .4); return fx ? {x: b.x + fx * (b.w / 2 + reach), z: b.z + a} : {x: b.x + a, z: b.z + fz * (b.d / 2 + reach)}; })};
}

export function fillBlock(out, character, hash, {open = [], maxFloors = 99} = {}) {
  const {cx, cz, i, j} = out;
  const spec = CHARACTERS[character];
  let salt = 300;
  const r = () => hash(i, j, salt++);
  const pick = ([lo, hi]) => lo + (hi - lo) * r();
  // Local rectangles that must stay clear: towers, trees, declared plazas.
  const solid = out.buildings.filter(b => b.y0 < 2.8).map(b => ({
    x0: b.x - b.w / 2 - cx, x1: b.x + b.w / 2 - cx, z0: b.z - b.d / 2 - cz, z1: b.z + b.d / 2 - cz
  }));
  const keep = [...open.map(([x0, z0, x1, z1]) => ({x0, z0, x1, z1})),
    ...out.trees.map(t => ({x0: t.x - cx - 3, x1: t.x - cx + 3, z0: t.z - cz - 3, z1: t.z - cz + 3}))];
  const placed = [];
  const clear = (q, gap) => !solid.some(s => hit(q, s, gap)) && !keep.some(s => hit(q, s, .4)) && !placed.some(s => hit(q, s, .45));

  // The lane runs east-west where the towers leave room for it.
  keep.push({x0: -EDGE, x1: EDGE, z0: -LANE, z1: LANE});
  out.lane = !solid.some(s => s.z0 < LANE && s.z1 > -LANE && s.x1 - s.x0 > 40);

  function lots(side) {
    const along = side === 'n' || side === 's';
    const sign = side === 's' || side === 'e' ? 1 : -1;
    let at = -EDGE;
    let guard = 0;
    while (at < EDGE - 5.5 && guard++ < 40) {
      const w = Math.min(pick(spec.lot), EDGE - at);
      let fitted = null;
      for (const width of [w, w * .72, 6.4]) {
        if (width < 5.8 || at + width > EDGE + .01) continue;
        for (const depth of [pick(spec.depth), 12, 8.5]) {
          const front = sign * EDGE, back = sign * (EDGE - depth);
          const lo = Math.min(front, back), hi = Math.max(front, back);
          const q = along ? {x0: at, x1: at + width, z0: lo, z1: hi} : {x0: lo, x1: hi, z0: at, z1: at + width};
          if (clear(q, 1.1)) { fitted = q; break; }
        }
        if (fitted) break;
      }
      if (!fitted) { at += 2.3; continue; }
      const width = along ? fitted.x1 - fitted.x0 : fitted.z1 - fitted.z0;
      fitted.side = side;
      // An occasional open lot becomes timed parking with real cars.
      if (width > 12 && r() < .09 * spec.parking) fitted.parking = true;
      placed.push(fitted);
      at += width + spec.gap + (r() > .86 ? 2.6 : 0);
    }
  }
  for (const side of (i + j) % 2 ? ['n', 's', 'e', 'w'] : ['e', 'w', 'n', 's']) lots(side);

  out.lots = [];
  let index = 0;
  for (const q of placed) {
    const w = q.x1 - q.x0, d = q.z1 - q.z0;
    const x = cx + (q.x0 + q.x1) / 2, z = cz + (q.z0 + q.z1) / 2;
    if (q.parking) {
      out.lots.push({x, z, w, d, side: q.side, seed: r()});
      continue;
    }
    const [style, pattern, palette] = spec.kinds[Math.floor(r() * spec.kinds.length)];
    // Neighbours differ in height. Slender lots do not become towers.
    const cap = Math.min(maxFloors, spec.floors[1], 2 + Math.floor(Math.min(w, d) * .85));
    const floors = Math.max(2, Math.round(spec.floors[0] + (cap - spec.floors[0]) * r() ** 1.35));
    const storey = pattern === 4 ? 3.05 : pattern === 2 ? 3.45 : 3.95;
    const h = Math.round((floors > 2 ? 5.2 : 3.7) * 10 + ((floors - 1) * storey + 1.2) * 10) / 10;
    out.addBuilding(x, z, w, d, h, style, {
      infill: true, front: q.side, pattern, palette,
      id: `cell.${i}.${j}.lot.${index++}`,
      title: `${out.addr} ${pattern === 4 ? '共同住宅' : pattern === 7 ? '作業所' : '沿道ビル'}（${floors}階）`,
      intent: '大きな建物の間を埋め、歩道に沿って連続した街並みをつくる中小の建物。',
      issue: '外観のみ。入口は閉まっている。'
    });
  }
  // Yards behind the street wall: cars, sheds and snow piles go here.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const q = {x0: Math.min(sx * 5, sx * 17), x1: Math.max(sx * 5, sx * 17), z0: Math.min(sz * 4.6, sz * 15), z1: Math.max(sz * 4.6, sz * 15)};
    if (clear(q, 1.2)) out.lots.push({x: cx + sx * 11, z: cz + sz * 9.8, w: 12, d: 10.4, side: 'yard', seed: r()});
  }
  // Cars in each bay, with matching planar hit boxes.
  out.cars = [];
  for (const lot of out.lots) {
    const along = lot.side === 'e' || lot.side === 'w';
    const span = along ? lot.d : lot.w, deep = along ? lot.w : lot.d;
    const bays = Math.floor((span - 1) / 2.7);
    const rows = deep > 14 ? [-1, 1] : [0];
    for (const row of rows) for (let k = 0; k < bays; k++) {
      if (hash(i * 31 + k, j * 17 + Math.round(lot.x), 41 + row) > .62) continue;
      const a = (k - (bays - 1) / 2) * 2.7, b = row * (deep / 2 - 3);
      const x = lot.x + (along ? b : a), z = lot.z + (along ? a : b);
      const angle = along ? Math.PI / 2 : 0;
      out.cars.push({x, z, angle: angle + (row > 0 ? Math.PI : 0), tone: hash(i + k, j - k, 77)});
      const [w, d] = along ? [4.4, 1.86] : [1.86, 4.4];
      out.colliders.push({x: x - w / 2, y: z - d / 2, w, h: d});
    }
  }
}

// Which faces of each building look onto the sidewalk? Shops, canopies and
// signs belong only there.
export function exposeFronts(out) {
  const {cx, cz, buildings} = out;
  for (const b of buildings) {
    if (b.y0 > .5) continue;
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
    const blockedBy = (u0, u1, v0, v1) => buildings.some(o => o !== b && o.y0 < .5 &&
      o.x - o.w / 2 < u1 && o.x + o.w / 2 > u0 && o.z - o.d / 2 < v1 && o.z + o.d / 2 > v0);
    const reach = 7;
    b.open = {
      n: z0 - (cz - 43.5) < 12 && !blockedBy(x0 + .5, x1 - .5, z0 - reach, z0 - .05),
      s: cz + 43.5 - z1 < 12 && !blockedBy(x0 + .5, x1 - .5, z1 + .05, z1 + reach),
      w: x0 - (cx - 43.5) < 12 && !blockedBy(x0 - reach, x0 - .05, z0 + .5, z1 - .5),
      e: cx + 43.5 - x1 < 12 && !blockedBy(x1 + .05, x1 + reach, z0 + .5, z1 - .5)
    };
  }
}

// What rises out of the paving: kerbs, bollards of light, benches, tree grates
// and ploughed snow (art/ground.py). Positions only; district.js draws them.
import {busStops} from './bus-line.js';
import {CELL, ZONE, getCell} from './map.js';
import {CROSSING, WALKS} from './paving-plan.js';
import {finishMaterial} from './surfaces.js';

const KERB = 9, TURN = Math.PI / 2, FROM = KERB + CROSSING.corner, LOW = 16.5, HIGH = LOW + 1;
// The station hall stands across two streets.
const indoors = (x, z) => z < -604 && z > -812 && x > -122 && x < 228;

/** Room for the shelters where the buses call. */
let shelters;
const atStop = (x, z, r) => (shelters ??= busStops()).some(q => Math.hypot(q.x + q.nx * 3 - x, q.z + q.nz * 3 - z) < r);

/** Kerb stones round block (i, j): [part, x, z, angle, length]. */
export function kerbsOf(i, j) {
  const zone = getCell(i, j).zone, x0 = i * CELL, z0 = j * CELL, out = [];
  // Towards the street: north, east, south, west.
  const sides = [[0, -1, Math.PI], [1, 0, TURN], [0, 1, 0], [-1, 0, -TURN]].map(([u, v, angle]) => ({u, v, angle,
    street: zone !== ZONE.FOREST || getCell(i + u, j + v).zone !== ZONE.FOREST}));
  sides.forEach(({u, v, angle, street}, k) => {
    if (!street) return;
    const c = Math.cos(angle), s = Math.sin(angle);
    // Along the kerb in the direction its stones are modelled; t in metres.
    const at = t => [x0 + 60 + u * (60 - KERB) + c * (t - 60), z0 + 60 + v * (60 - KERB) - s * (t - 60)];
    const put = (part, from, to) => { const [x, z] = at(from); if (!indoors(x, z) && !indoors(...at(to))) out.push([part, x, z, angle, to - from]); };
    const gaps = [];
    if (u) for (const [z, west, east, half] of WALKS) {
      const x = x0 + (u > 0 ? CELL : 0);
      if (z > z0 && z < z0 + CELL && x > west && x < east) { const t = 60 - s * (z - z0 - 60); gaps.push([t - half - .4, t + half + .4]); }
    }
    gaps.sort((p, q) => p[0] - q[0]);
    let from = HIGH;
    put('low', FROM, LOW); put('rise', LOW, HIGH);
    for (const [a, b] of [...gaps, null].map(g => g ?? [CELL - LOW, 0])) {
      // Long lengths are cut, so each piece stays near the middle of its light.
      for (const end = a - 1; from < end - .01;) { const to = Math.min(end, from + 14); put('run', from, to); from = to; }
      put('drop', a - 1, a);
      if (b) { put('low', a, b); put('rise', b, b + 1); from = b + 1; }
    }
    put('low', CELL - LOW, CELL - FROM);
    if (sides[(k + 3) % 4].street) {
      // The rounded corner that joins the side before.
      const w = sides[(k + 3) % 4], x = x0 + 60 + (u + w.u) * (60 - FROM), z = z0 + 60 + (v + w.v) * (60 - FROM);
      if (!indoors(x, z)) out.push(['corner', x, z, angle - TURN, 1]);
    }
  });
  return out;
}

/** Street furniture of block (i, j): [part, x, z, angle, half width, half depth] of what one can bump into. */
export function furnitureOf(i, j) {
  const cell = getCell(i, j), {zone} = cell, cx = i * CELL + 60, cz = j * CELL + 60, out = [];
  if (zone === ZONE.FOREST) return out;
  // Three posts guard every corner.
  for (const u of [-1, 1]) for (const v of [-1, 1]) for (const turn of [-.42, 0, .42]) {
    const a = Math.PI / 4 + turn, x = cx + u * (60 - FROM + Math.cos(a) * 2.35), z = cz + v * (60 - FROM + Math.sin(a) * 2.35);
    if (!indoors(x, z)) out.push(['bollard', x, z, 0, .07, .07]);
  }
  const bench = (x, z, angle) => out.push(['bench', x, z, angle, 1.22, .27]);
  if (zone === ZONE.STATION && j === -5) for (let k = 0; k < 8; k++) {
    // Around the crystal, clear of the skylights and the way down.
    const side = Math.sign(cx), a = (k + .5) * Math.PI / 4, x = side * 43 + Math.cos(a) * 23.4, z = -560 + Math.sin(a) * 23.4;
    if (z < -583 || Math.abs(x) < 27 || Math.abs(x) > 63 && z > -561 && z < -539) continue;
    bench(x, z, TURN - a);
  }
  if (zone === ZONE.AKAPLA && j === -3 && i > -5) for (const dx of [-25.5, -8.5, 8.5, 25.5]) for (const v of [-1, 1]) bench(cx + dx, cz + v * 14.5, 0);
  return out;
}
/** Trees that stand in paving get a grate. */
export function gratesOf(i, j) {
  const {zone, trees} = getCell(i, j);
  if (zone === ZONE.FOREST || zone === ZONE.ODORI || zone === ZONE.CANAL || i === -5 && j === -3) return [];
  return (trees ?? []).map(t => ['grate', t.x, t.z, 0]);
}

/** Banks left by the plough, clear of crossings, walks, lamps and signals. */
export function banksOf(i, j) {
  const out = [], {zone, lots} = getCell(i, j);
  if (zone === ZONE.FOREST) return out;
  // Pushed aside in the car parks, and behind the trees of the brick avenue.
  for (const lot of lots ?? []) out.push(['bank' + (lot.seed > .5 ? 0 : 1), lot.x + (lot.seed > .5 ? 1 : -1) * (lot.w / 2 - 2.6), lot.z + lot.d / 2 - 1, lot.seed * .3 - .15]);
  if (zone === ZONE.AKAPLA && j === -3 && i > -4) for (const v of [-1, 1]) for (const dx of [-25, -9, 8, 26]) out.push(['bank' + (dx + 25) % 3, i * CELL + 60 + dx, j * CELL + 60 + v * 16.4, dx * .01]);
  for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (let k = 0; k < 5; k++) {
    const h = Math.abs(Math.sin((i * 37.1 + j * 91.7 + u * 13.3 + v * 7.9 + k * 3.31) * 12.9898) * 43758.5453) % 1;
    if (h < .16) continue;
    const t = [-36, -19, 0, 18, 35][k] + (h - .5) * 5, x = i * CELL + 60 + (u ? u * 51.3 : t), z = j * CELL + 60 + (v ? v * 51.3 : t);
    if (indoors(x, z) || u && WALKS.some(([at, west, east, half]) => x > west && x < east && Math.abs(z - at) < half + 5) || atStop(x, z, 13)) continue;
    out.push(['bank' + Math.floor(h * 997 % 3), x, z, (u ? TURN : 0) + (h > .58 ? Math.PI : 0) + (h - .5) * .10]);
  }
  return out;
}

export const PART_KINDS = Object.freeze({run: ['granite'], low: ['granite'], drop: ['granite'], rise: ['granite'], corner: ['granite'],
  bollard: ['steel', 'neon'], bench: ['granite', 'timber', 'steel', 'neon'], grate: ['steel'], bank0: ['snow'], bank1: ['snow'], bank2: ['snow']});

export function groundMaterials(T) {
  const granite = finishMaterial(T, 'concrete', {vertexColors: true, bump: .9}), stock = granite.onBeforeCompile;
  granite.customProgramCacheKey = () => 'kerb';
  granite.onBeforeCompile = function (s, r) {
    stock.call(this, s, r);
    // Joints every metre of the street grid. Kerbs lie on whole metres, joints on halves.
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `
      { vec2 jd = abs(fract(fP.xz) - .5), jw = fwidth(fP.xz) + .002; vec2 jc = clamp((min(jd + jw * .5, .005) - max(jd - jw * .5, -.005)) / jw, 0., 1.); diffuseColor.rgb *= 1. - .7 * max(jc.x, jc.y); }
      #include <roughnessmap_fragment>`);
  };
  return {granite, timber: finishMaterial(T, 'oak', {vertexColors: true}), steel: finishMaterial(T, 'paint', {vertexColors: true, metal: .75, gloss: .6}),
    snow: finishMaterial(T, 'snow', {vertexColors: true, grime: .25}), neon: new T.MeshBasicMaterial({vertexColors: true})};
}

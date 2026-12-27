// 丸北百貨店: cosmetics at street level, clothes with fitting rooms above them and the big
// dining hall on the third floor, round an atrium with a chandelier. Metres from (56, 190).
import {createKit} from './kit.js';
import {escalator, escalatorRun} from './escalator.js';
import {createLifts, liftLandings} from './lift-view.js';
import {glassRail, slidingEntrance} from './mall.js';
import {place as furnish, poster, shop, wordmark} from './shops.js';

export const STORE = Object.freeze({x: 56, z: 190, w: 33, d: 28, floors: Object.freeze([.08, 5.08, 10.08]), roof: 15.1, height: 37.4,
  /** Where things happen, in metres of the city: the make-up stool, the mirror, the clerks. */
  beauty: Object.freeze({x: 56, z: 207.35, y: .092, yaw: 0, clerk: [57.35, 204.5]}), mirror: Object.freeze({x: 56, z: 209.1, y: 5.092, yaw: Math.PI, clerk: [59.6, 207.2]})});
const {w: W, d: D, floors: F, roof: ROOF, height: TOP} = STORE, HALF = Math.PI / 2, H = 4.25;
const CREAM = 0xe6ddc9, BRONZE = 0x6e563a, IVORY = 0xf3eee2, DARK = 0x2c2622, WINE = 0x5a2230, GOLD = 0xc9a25a, MARBLE = 0xeae5db;
const RUN = escalatorRun(5), C = -1, WELL = {z0: C - RUN / 2, z1: C + RUN / 2}, LIFT = {x: 0, z: -21.6};

/** The house mark: 北 in a ring. */
export const crest = (bg = '#5a2230', fg = '#f6e7c4') => { const draw = (g, w, h) => { g.clearRect(0, 0, w, h); const r = Math.min(w, h) / 2; g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, r * .98, 0, 7); g.fill(); g.strokeStyle = fg; g.lineWidth = r * .09; g.beginPath(); g.arc(w / 2, h / 2, r * .80, 0, 7); g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${r * 1.02}px "Hiragino Mincho ProN","Noto Serif JP",serif`; g.fillText('北', w / 2, h / 2 + r * .05); }; draw.key = 'crest' + bg + fg; return draw; };
const upright = (text, bg, fg) => { const draw = (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(w * .74, h * .94 / text.length); g.font = `800 ${s}px "Hiragino Mincho ProN","Noto Serif JP","Yu Mincho",serif`; [...text].forEach((c, k) => g.fillText(c, w / 2, h * (.5 + (k - (text.length - 1) / 2) * .94 / text.length))); }; draw.key = 'up' + text + bg + fg; return draw; };

function outside(kit) {
  const {put, hit, sign, beam, prop} = kit;
  // One side at a time: a along the wall, o outwards from its face.
  const sides = [{along: 'x', at: D, out: 1, half: W, bays: 10, yaw: 0, open: [4, 5], show: true}, {along: 'z', at: -W, out: -1, half: D, bays: 8, yaw: -HALF, open: [3, 4], show: true},
    {along: 'x', at: -D, out: -1, half: W, bays: 10, yaw: Math.PI, open: [], show: false}, {along: 'z', at: W, out: 1, half: D, bays: 8, yaw: HALF, open: [], show: false}];
  sides.forEach(({along, at, out, half, bays, yaw, open, show}, side) => {
    const B = (a, y, o, w, h, d, col, kind, geo) => along === 'x' ? put(a, y, at + out * o, w, h, d, col, kind, geo) : put(at + out * o, y, a, d, h, w, col, kind, geo);
    const K = (a, y, w, h, d = .5) => along === 'x' ? hit(a, y, at, w, h, d) : hit(at, y, a, d, h, w);
    const K2 = (a, y, o, w, h, d) => along === 'x' ? hit(a, y, at + out * o, w, h, d) : hit(at + out * o, y, a, d, h, w);
    const S = (a, y, o, w, h, draw, opt) => along === 'x' ? sign(a, y, at + out * o, w, h, yaw, draw, opt) : sign(at + out * o, y, a, w, h, yaw, draw, opt);
    const step = 2 * half / bays, levels = [ROOF + 1.2, ROOF + 5.5, ROOF + 9.8, ROOF + 14.1, ROOF + 18.4];
    B(0, (4.6 + TOP) / 2, -.06, 2 * half, TOP - 4.6, .50, CREAM, 'stone'); if (!show) { B(0, 2.3, 0, 2 * half, 4.6, .5, CREAM, 'stone'); K2(0, 2.3, .08, 2 * half, 4.6, .66); }
    K(0, (4.4 + TOP) / 2, 2 * half, TOP - 4.4);
    for (let k = 0; k <= bays; k++) {
      const a = -half + k * step, door = show && open.includes(k - 1) && open.includes(k);
      B(a, TOP / 2 + (door ? 2.4 : 0), .34, .92, TOP - (door ? 4.8 : 0) + .8, .62, 0xf0e8d6, 'stone'); B(a, TOP / 2 + 3, .70, .30, TOP - 7, .16, BRONZE, 'metal');
      if (!door) { B(a, .55, .40, 1.06, 1.1, .74, 0x4a4642, 'granite'); K2(a, 2.2, .1, 1.06, 4.4, 1.36); }
      if (k === bays) continue;
      const c = a + step / 2, w = step - 1.0;
      // Upper storeys: tall bronze windows in threes, ribbed panels between them.
      for (const y of [6.7, 11.6, ...levels.map(v => v + 1.5)]) for (const m of [-1, 0, 1]) {
        const u = c + m * w / 3; B(u, y + .2, .22, w / 3 - .34, 3.0, .06, 0x9fb0b4, 'window'); B(u, y - 1.42, .30, w / 3 - .16, .16, .30, BRONZE, 'metal'); B(u, y + .9, .27, w / 3 - .34, .06, .08, BRONZE, 'metal');
        if (m > -1) B(u - w / 6, y + .2, .29, .12, 3.3, .14, BRONZE, 'metal');
      }
      for (const y of [4.95, 9.4, 14.2, ...levels.slice(1).map(v => v - .75)]) { B(c, y, .24, w, 1.05, .10, 0xd6c9ad, 'stone'); for (let q = -4; q <= 4; q++) B(c + q * w / 9.4, y, .31, .10, .92, .08, 0xc0b08f, 'stone'); }
      if (!show) { B(c, 2.1, .30, w - .3, 3.4, .10, 0x5c5046, 'body'); for (let q = 0; q < 10; q++) B(c, .7 + q * .32, .37, w - .4, .05, .05, 0x74675a, 'detail'); continue; }
      if (open.includes(k)) continue;
      // A show window: a lit stage 1.3 m deep, different in every bay.
      B(c, 2.16, .16, w, 3.5, .02, 0xffffff, 'pane'); K2(c, 2.2, -.53, w, 4.4, 1.64); B(c, .26, .20, w, .52, .30, 0x4a4642, 'granite'); B(c, 4.12, .20, w, .55, .22, BRONZE, 'metal');
      B(c, .50, -.60, w, .06, 1.4, [0x7a4a38, 0xd8cbb0, 0x3f4a55, 0x6a5a48][k % 4], 'in-plank'); B(c, 2.2, -1.32, w, 3.5, .06, [0x8c3340, 0x2f4658, 0xd9c7a4, 0x51604a][(k + side) % 4], 'in-cloth'); B(c, 3.92, -.5, w - .3, .03, .10, 0xffe6bf, 'in-glow');
      for (const m of [-1, 1]) B(c + m * w / 2, 2.2, -.58, .06, 3.5, 1.44, IVORY, 'in-body');
      const at2 = (a2, o) => along === 'x' ? [a2, at + out * o] : [at + out * o, a2];
      for (const [u, o, t] of [[-1.5, -.55, .3], [-.2, -.75, -.2], [1.3, -.5, .15]].slice(0, 2 + k % 2)) { const [x, z] = at2(c + u, o); prop('torso', x, .53, z, yaw + t); }
      S(c + w * .27, 2.7, -1.27, 1.35, 1.9, poster(...[['冬のコート', 'WINTER COAT 2091', 0x4a2a34, 0xe9cfa8, 0], ['朝焼け', 'ASAYAKE ROUGE', 0xb5453a, 0xf6dcc4, 1], ['あたたかい贈りもの', 'GIFTS', 0x2f4a42, 0xeadfb8, 2], ['雪の日の靴', 'SNOW BOOTS', 0x35475c, 0xdde6ea, 0]][(k + side) % 4]), {bright: 1.1});
    }
    // Bronze canopy with a warm soffit, cornices and the lit crown.
    B(0, 4.62, 1.35, 2 * half + 2.9, .20, 2.9, BRONZE, 'metal'); B(0, 4.50, 1.35, 2 * half + 2.6, .05, 2.6, 0x9a7446, 'plank'); B(0, 4.44, 2.55, 2 * half + 2, .04, .10, 0xffdca8, 'glow'); B(0, 4.72, 2.82, 2 * half + 3, .46, .10, 0x8a6b40, 'metal');
    for (const y of [ROOF + .35, TOP - .6]) { B(0, y, .55, 2 * half + 1.1, .75, 1.1, 0xf3ecdb, 'stone'); B(0, y + .43, .55, 2 * half + 1.3, .10, 1.3, BRONZE, 'metal'); }
    B(0, TOP + .4, .30, 2 * half + .6, 1.2, .5, 0xf0e8d6, 'stone'); B(0, TOP - 1.22, 1.02, 2 * half + 1.6, .10, .10, 0xffc98a, 'neon'); B(0, ROOF - .10, 1.02, 2 * half + 1.6, .08, .08, 0xffc98a, 'neon');
  });
  slidingEntrance(kit, {x: 0, z: D + .1, width: 12.2, out: 1}); sign(0, 5.32, D + 2.92, 7.4, 1.0, 0, wordmark('丸北百貨店', 'MARUKITA  since 1919', WINE, 0xf6e7c4, 0, true), {bright: 1.5, near: 260}); put(0, 5.32, D + 2.84, 7.7, 1.2, .12, BRONZE, 'metal');
  // West doors, on the avenue: the same glass, turned by hand.
  const x = -W - .1; for (const row of [x, x + 3.4]) for (const m of [-1, 1]) {
    for (const e of [-1, 1]) { put(row, 1.32, m * 3.5 + e * 2.45, .03, 2.5, 1.7, 0xffffff, 'pane'); hit(row, 1.3, m * 3.5 + e * 2.45, .14, 2.6, 1.7); put(row, 1.32, m * 3.5 + e * 1.6, .10, 2.56, .07, GOLD, 'metal'); put(row, 2.1, m * 3.5 + e * 3.36, .18, 4.2, .16, BRONZE, 'metal'); }
    put(row, 2.75, m * 3.5, .26, .30, 7, BRONZE, 'metal'); put(row, 3.55, m * 3.5, .03, 1.3, 7, 0xffffff, 'pane');
  }
  for (const m of [-1, 1]) { put(x + 1.7, 2.1, m * 7.0, 3.4, 4.2, .12, BRONZE, 'metal'); hit(x + 1.7, 2.1, m * 7.0, 3.4, 4.2, .12); }
  put(x + 1.7, .10, 0, 2.9, .02, 13.6, 0x4a2a30, 'in-cloth'); sign(-W - 2.92, 5.32, 0, 7.4, 1.0, -HALF, wordmark('丸北百貨店', 'MARUKITA  since 1919', WINE, 0xf6e7c4, 0, true), {bright: 1.5, near: 260}); put(-W - 2.84, 5.32, 0, .12, 1.2, 7.7, BRONZE, 'metal');
  // Corner of the avenue: a clock below the house mark, and the blade everybody meets at.
  for (const [u, v, yaw] of [[-W - .75, D - 3.4, -HALF], [-W + 3.4, D + .75, 0]]) {
    const f = yaw === 0 ? [0, 1] : [-1, 0]; put(u, 30.4, v, yaw === 0 ? 4.6 : .5, 5.2, yaw === 0 ? .5 : 4.6, BRONZE, 'metal'); sign(u + f[0] * .27, 30.4, v + f[1] * .27, 4.1, 4.1, yaw, crest(), {bright: 1.7, near: 700});
  }
  const bx = -W - 2.6, bz = D + 2.6; put(bx, 16.6, bz, 1.3, 17.6, 1.3, WINE, 'enamel', 'box', Math.PI / 4); for (const y of [9, 24]) beam(-W - .3, y, D + .3, bx, y, bz, .22, BRONZE, 'metal');
  for (const t of [Math.PI / 4 + Math.PI, -Math.PI / 4, Math.PI / 4, Math.PI * .75]) sign(bx + Math.sin(t) * .67, 16.6, bz + Math.cos(t) * .67, 1.16, 16.6, t, upright('丸北百貨店', '#5a2230', '#ffe9bd'), {bright: 1.9, near: 700});
  // On the roof: a little garden, a small wheel for children, water tank and plant.
  put(0, TOP - .1, 0, 2 * W - .6, .4, 2 * D - .6, 0x9a9890, 'panel'); put(16, TOP + 1.6, -8, 20, 3.2, 16, 0xbfb6a4, 'panel'); for (let k = 0; k < 4; k++) put(9 + k * 4.6, TOP + 3.6, -8, 3, .8, 3, 0x8f9598, 'metal', 'round');
  put(-20, TOP + 2.2, -16, 5, 4.4, 5, 0xc9bfa8, 'panel');
  for (const m of [-1, 1]) { beam(-14 - 2.6, TOP, 14 + m * 1.2, -14, TOP + 7.2, 14 + m * .9, .20, 0xf0ece2, 'metal'); beam(-14 + 2.6, TOP, 14 + m * 1.2, -14, TOP + 7.2, 14 + m * .9, .20, 0xf0ece2, 'metal'); }
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, b = a + Math.PI / 12, r = 5.8, y = TOP + 7.2; for (const m of [-1, 1]) beam(-14 + Math.sin(a) * r, y + Math.cos(a) * r, 14 + m * .7, -14 + Math.sin(b) * r, y + Math.cos(b) * r, 14 + m * .7, .13, k % 2 ? 0xd8604a : 0xf0ece2, 'metal'); if (k % 2 === 0) { beam(-14, y, 14, -14 + Math.sin(a) * r, y + Math.cos(a) * r, 14, .07, 0xe8e4da, 'metal'); const u = -14 + Math.sin(a) * r, v = y + Math.cos(a) * r - .9; put(u, v, 14, 1.25, 1.1, 1.2, [0xd8604a, 0xe8b23a, 0x4a9a8a, 0x5a7ab0][k / 2 % 4], 'enamel'); put(u, v + .75, 14, 1.4, .10, 1.35, 0xf6f1e4, 'enamel'); put(u, y + Math.cos(a) * r, 14.8, .16, .16, .10, 0xffe2a0, 'glow'); } }
}

/** Floor plate with its two holes, ceiling, columns, light and the rails round the atrium. */
function hall(kit, f) {
  const {put, hit, sign, prop} = kit, y = F[f], [ox, oz] = kit.at(), half = f === 0 ? 0 : f === 1 ? 9.9 : 11.9, P = (n, x, z, t = 0, o) => furnish(kit, n, x, y, z, t, o);
  const tone = [0xd9d2c4, 0xb58d62, 0xa9825c][f], kind = ['in-granite', 'in-plank', 'in-plank'][f];
  if (!f) { kit.floor(0, y, 0, 2 * W, 2 * D, tone, kind, .10); } else {
    kit.addSlabWithHole(ox - W, ox + W, oz - D, oz + D, y, [{minX: ox - half, maxX: ox + half, minZ: oz + WELL.z0, maxZ: oz + WELL.z1}, {minX: ox + LIFT.x - 1.42, maxX: ox + LIFT.x + 1.42, minZ: oz + LIFT.z - 1.32, maxZ: oz + LIFT.z + 1.58}]);
    const slab = (x0, x1, z0, z1) => { put((x0 + x1) / 2, y - .05, (z0 + z1) / 2, x1 - x0, .10, z1 - z0, tone, kind); put((x0 + x1) / 2, y - .33, (z0 + z1) / 2, x1 - x0, .44, z1 - z0, IVORY, 'in-board'); };
    slab(-W, W, WELL.z1, D); slab(-W, -half, WELL.z0, WELL.z1); slab(half, W, WELL.z0, WELL.z1); slab(-W, W, LIFT.z + 1.58, WELL.z0); slab(-W, LIFT.x - 1.42, -D, LIFT.z + 1.58); slab(LIFT.x + 1.42, W, -D, LIFT.z + 1.58); slab(LIFT.x - 1.42, LIFT.x + 1.42, -D, LIFT.z - 1.32);
    const edge = (x, z, w, d) => { put(x, y - .30, z, w + .06, .62, d + .06, 0xf6f1e6, 'in-enamel'); put(x, y - .63, z, Math.max(.05, w - .1), .03, Math.max(.05, d - .1), 0xffe2b4, 'in-glow'); };
    edge(0, WELL.z0, 2 * half, .12); edge(0, WELL.z1, 2 * half, .12); for (const m of [-1, 1]) edge(m * half, C, .12, RUN);
    const arrive = f === 1 ? 'z0' : 'z1', other = f === 1 ? 'z1' : 'z0', inner = half - 1.85;
    glassRail(kit, -inner, WELL[arrive], inner, WELL[arrive], y); glassRail(kit, -half, WELL[other], half, WELL[other], y); for (const m of [-1, 1]) glassRail(kit, m * half, WELL.z0, m * half, WELL.z1, y);
  }
  if (f === 2) put(0, y + H + .10, 0, 2 * W, .2, 2 * D, IVORY, 'in-board');
  const wall = (x, z, w, d, col = 0xefe8da, k = 'in-board') => { put(x, y + H / 2, z, w, H, d, col, k); };
  wall(0, -D + .3, 2 * W, .1); wall(W - .3, 0, .1, 2 * D); if (f) { wall(0, D - .3, 2 * W, .1); wall(-W + .3, 0, .1, 2 * D); }
  // Upstairs: tall windows between curtains over a panelled dado, on the two street sides.
  const S = D - .36, bay = f === 1 ? 0x2f4658 : 0x7a3a34;
  if (f) for (const [along, half, at, sg] of [['x', W, S, 1], ['z', D, -W + .36, -1]]) {
    const B = (a, yy, o, w, h, d, col, k) => along === 'x' ? put(a, yy, at - sg * o, w, h, d, col, k) : put(at - sg * o, yy, a, d, h, w, col, k), n = along === 'x' ? 10 : 8, step = 2 * half / n;
    B(0, y + .46, .03, 2 * half, .92, .06, 0x6a4a34, 'in-plank'); B(0, y + .94, .05, 2 * half, .05, .11, GOLD, 'in-metal'); B(0, y + H - .16, .06, 2 * half, .22, .14, 0xf6f1e6, 'in-enamel');
    for (let k = 0; k < n; k++) { const c = -half + (k + .5) * step, w = step - 2.6; if (along === 'x' && f === 1 && Math.abs(c) < 8 || along === 'z' && Math.abs(c + 2) < 13) continue;
      B(c, y + 2.42, .02, w, 2.7, .04, 0xbfd2dc, 'glass'); for (const m of [-1, 0, 1]) B(c + m * w / 2, y + 2.42, .06, .07, 2.8, .07, BRONZE, 'in-metal'); B(c, y + 3.0, .06, w, .05, .06, BRONZE, 'in-metal'); B(c, y + 1.02, .12, w + .3, .06, .26, 0xf6f1e6, 'in-enamel');
      B(c, y + 3.92, .16, step - .5, .05, .05, GOLD, 'in-metal'); for (const m of [-1, 1]) for (let q = 0; q < 6; q++) B(c + m * (w / 2 + .05 + q * .15), y + 2.42, .14 + (q % 2) * .04, .17, 2.96, .12, bay, 'in-cloth'); }
  }
  // Marble columns with a bronze foot and a ring of light at the head.
  for (const x of [-22, 22]) for (const z of [-9.5, 8.6]) { put(x, y + H / 2, z, .9, H, .9, MARBLE, 'in-stone', 'round'); put(x, y + .12, z, 1.02, .24, 1.02, GOLD, 'in-metal', 'round'); put(x, y + H - .30, z, 1.5, .08, 1.5, GOLD, 'in-metal', 'round'); put(x, y + H - .36, z, 1.36, .03, 1.36, 0xffe2b4, 'in-glow', 'round'); hit(x, y + H / 2, z, .8, H, .8); }
  for (const x of [-27, -18, 18, 27]) for (const z of [-14, -5, 4, 13, 21]) prop('downlight', x, y + H, z); for (const x of [-10, -3.4, 3.4, 10]) for (const z of [-13, 7.4, 13, 21]) prop('downlight', x, y + H, z);
  for (const z of [-16.4, 9.6]) put(0, y + H - .012, z, 40, .024, .10, 0xffeccd, 'in-glow'); for (const x of [-14.8, 14.8]) put(x, y + H - .012, -3.4, .10, .024, 26, 0xffeccd, 'in-glow');
  // Lift bank: stone, bronze doors, the floor list.
  const z = LIFT.z + 1.5; for (const m of [-1, 1]) { put(m * 3.2, y + H / 2, z, 4.6, H, .2, MARBLE, 'in-stone'); hit(m * 3.2, y + H / 2, z, 4.6, H, .2); put(m * 5.4, y + H / 2, z - 3.2, .2, H, 6.4, MARBLE, 'in-stone'); hit(m * 5.4, y + H / 2, z - 3.2, .2, H, 6.4); }
  put(0, y + (2.28 + H) / 2, z, 1.9, H - 2.28, .2, MARBLE, 'in-stone'); sign(0, y + 3.1, z + .12, 3.2, .42, 0, wordmark('エレベーター', 'LIFT', 0xeae5db, 0x5a2230, 0, true), {bright: 1.0});
  sign(3.5, y + 1.75, z + .12, 1.5, 1.9, 0, guide(f), {bright: 1.2}); put(3.5, y + 1.75, z + .105, 1.62, 2.02, .03, GOLD, 'in-metal');
  for (const m of [-1, 1]) { P('planter', m * 14.6, -12.4, 0); P('bench', m * 14.8, 3.4, HALF); P('tree_pot', m * 13.2, 7.4); }
  prop('extinguisher', -4.4, y, z + .13); prop('exitsign', -14, y + H, 14, 0);
}
const guide = here => { const draw = (g, w, h) => { g.fillStyle = '#5a2230'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6e7c4'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `800 ${w * .11}px "Hiragino Mincho ProN","Noto Serif JP",serif`; g.fillText('フロアのご案内', w / 2, h * .10); [['3', '大食堂・本', 'Dining hall, books'], ['2', '服・靴・試着室', 'Fashion, fitting rooms'], ['1', '化粧品・菓子・花', 'Beauty, sweets, flowers']].forEach(([n, ja, en], k) => { const y = h * (.30 + k * .24); if (Number(n) === here + 1) { g.fillStyle = '#c9a25a55'; g.fillRect(w * .05, y - h * .10, w * .9, h * .20); g.fillStyle = '#f6e7c4'; } g.textAlign = 'left'; g.font = `800 ${w * .16}px serif`; g.fillText(n, w * .10, y); g.font = `700 ${w * .078}px "Hiragino Mincho ProN","Noto Serif JP",serif`; g.fillText(ja, w * .27, y - h * .03, w * .66); g.font = `500 ${w * .046}px serif`; g.fillText(en, w * .27, y + h * .05, w * .66); }); }; draw.key = 'marukita' + here; return draw; };

/** Crystal in three tiers under the ceiling of the third floor. */
function chandelier(kit) {
  const {put, beam} = kit, top = F[2] + H; beam(0, top, C, 0, 11.4, C, .05, GOLD, 'in-metal', 'pipe');
  [[11.3, 2.7, 30], [10.3, 1.9, 22], [9.4, 1.1, 14]].forEach(([y, r, n]) => {
    for (let k = 0; k < 28; k++) { const a = k * Math.PI / 14, b = a + Math.PI / 14; beam(Math.sin(a) * r, y, C + Math.cos(a) * r, Math.sin(b) * r, y, C + Math.cos(b) * r, .07, GOLD, 'in-metal'); }
    for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, u = Math.sin(a) * r, v = C + Math.cos(a) * r; put(u, y + .16, v, .05, .24, .05, 0xffe9c4, 'in-glow', 'round'); for (let q = 0; q < 3; q++) put(u, y - .16 - q * .15, v, .07 - q * .012, .11, .07 - q * .012, 0xffffff, 'in-pane', 'round'); }
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; beam(0, y + .7, C, Math.sin(a) * r, y, C + Math.cos(a) * r, .03, GOLD, 'in-metal'); }
  });
  put(0, 9.0, C, .34, .34, .34, 0xffffff, 'in-pane', 'ball'); put(0, 9.0, C, .16, .16, .16, 0xffe9c4, 'in-glow', 'ball');
}

/** 白石's counter: a ring of drawers, lit mirrors and stools, seen from both entrances. */
function beauty(kit) {
  const {put, hit, sign, prop} = kit, y = F[0] + .012, z = 15.2;
  put(0, y + .006, z, 13, .012, 7.4, 0xe9dcd3, 'in-cloth');
  put(0, y + 3.62, z - .4, 9.2, .16, 3.6, 0xf8f3ea, 'in-enamel'); put(0, y + 3.53, z - .4, 8.6, .02, 3.0, 0xffe9cc, 'in-glow'); for (const m of [-1, 1]) for (const e of [-1, 1]) put(m * 4.4, y + 3.9, z - .4 + e * 1.6, .03, .7, .03, GOLD, 'in-metal');
  for (const yaw of [0, Math.PI]) sign(0, y + 3.62 + .30, z - .4 + (yaw ? -1.7 : 1.7), 4.6, .52, yaw, wordmark('丸北 ビューティー', 'MARUKITA BEAUTY', 0xf8f3ea, 0x8a2f3c, 0, true), {bright: 1.15});
  // Front counter in three lengths with a gap by the stool.
  for (const [x, w] of [[-3.2, 3.4], [3.6, 2.8]]) { put(x, y + .45, z + .9, w, .90, .62, 0xf6efe6, 'in-enamel'); put(x, y + .92, z + .9, w + .08, .04, .70, MARBLE, 'in-stone'); put(x, y + .10, z + 1.21, w, .06, .02, GOLD, 'in-metal'); hit(x, y + .5, z + .9, w, 1, .7);
    for (let k = 0; k < Math.floor(w / .30); k++) { const u = x - w / 2 + .22 + k * .30; prop('downlight', u, y + 3.52, z - .4); for (let q = 0; q < 2; q++) { put(u + q * .10, y + .985, z + .80 + q * .16, .022, .085, .022, [0xb5333f, 0xd8705a, 0x8f2f4a, 0xc85a6a, 0xe59a86][(k + q * 2) % 5], 'in-enamel', 'round'); put(u + q * .10, y + .955, z + .80 + q * .16, .026, .035, .026, GOLD, 'in-metal', 'round'); } } }
  for (const m of [-1, 1]) { put(m * 4.9, y + .45, z - .6, .62, .90, 2.6, 0xf6efe6, 'in-enamel'); put(m * 4.9, y + .92, z - .6, .70, .04, 2.7, MARBLE, 'in-stone'); hit(m * 4.9, y + .5, z - .6, .7, 1, 2.7); }
  // The dressing table one is asked to sit down at.
  put(0, y + .37, z + .72, 1.5, .74, .52, 0xf6efe6, 'in-enamel'); put(0, y + .755, z + .72, 1.62, .035, .60, MARBLE, 'in-stone'); hit(0, y + .4, z + .72, 1.6, .8, .5);
  put(0, y + 1.36, z + .50, .96, 1.08, .05, GOLD, 'in-metal'); for (const m of [-1, 1]) for (let k = 0; k < 5; k++) put(m * .46, y + .98 + k * .19, z + .55, .05, .05, .05, 0xfff0d2, 'in-glow', 'ball');
  for (let k = 0; k < 9; k++) put(-.62 + k * .15, y + .80, z + .86, .045, .05 + (k % 3) * .03, .045, [0xe7c1b2, 0x3a3436, 0xc85a6a, 0xe9dcc8][k % 4], 'in-enamel', 'round');
  put(0, y + .24, z + 1.86, .44, .48, .44, 0xc7a27c, 'in-cloth', 'round'); put(0, y + .47, z + 1.86, .48, .08, .48, 0x8a2f3c, 'in-cloth', 'round');
  for (const x of [-11.6, -8.6, 8.6, 11.6]) for (const q of [12.4, 16.6]) furnish(kit, 'cosmetic', x, F[0], q, 0);
  for (const m of [-1, 1]) { sign(m * 8.2, y + 1.9, z + 5.4, 1.2, 1.7, m > 0 ? -.5 : .5, poster('朝焼け', 'ASAYAKE ROUGE  since 1931', 0xb5453a, 0xf6dcc4, 1), {bright: 1.2}); put(m * 8.2, y + 1.9, z + 5.4 - .04, 1.3, 1.8, .05, GOLD, 'in-metal', 'box', m > 0 ? -.5 : .5); put(m * 8.2, y + .5, z + 5.36, .05, 1, .05, GOLD, 'in-metal'); hit(m * 8.2, y + 1, z + 5.36, .8, 2, .3); }
}

/** Fitting rooms: five curtained cabins, a round carpet and a mirror in three leaves. */
function fitting(kit) {
  const {put, hit, sign, prop} = kit, y = F[1] + .012, z = 19.1;
  put(0, y + .02, z, 3.6, .05, 3.6, 0x8a2f3c, 'in-cloth', 'round'); put(0, y + .012, z, 3.9, .03, 3.9, GOLD, 'in-metal', 'round');
  put(0, y + 1.262, z - 2.29, 2.66, 2.46, .06, GOLD, 'in-metal'); put(0, y + .10, z - 2.35, 2.9, .20, .34, 0x5a4030, 'in-plank'); for (const m of [-1, 1]) for (let k = 0; k < 6; k++) put(m * 1.31, y + .42 + k * .34, z - 2.22, .05, .05, .05, 0xfff0d2, 'in-glow', 'ball'); hit(0, y + 1.1, z - 2.2, 3.1, 2.2, .5);
  put(0, y + 3.3, z - .3, 4.8, .10, 4.2, 0xf8f3ea, 'in-enamel', 'round'); put(0, y + 3.24, z - .3, 4.3, .02, 3.7, 0xffe9cc, 'in-glow', 'round');
  const Z = 27.4; for (let k = 0; k <= 5; k++) { const x = -7.5 + k * 3; put(x, y + 1.25, Z - 1.1, .10, 2.5, 2.2, 0xe7dccb, 'in-plank'); hit(x, y + 1.25, Z - 1.1, .12, 2.5, 2.2); if (k === 5) continue; const c = x + 1.5;
    put(c, y + 2.36, Z - 2.2, 2.9, .05, .05, GOLD, 'in-metal'); const open = k === 2 ? .55 : 1; for (let q = 0; q < 24 * open; q++) put(x + .12 + q * .1165, y + 1.24, Z - 2.2 + (q % 2 ? .012 : -.012), .135, 2.22, .10, [0x5a2230, 0x2f4658][k % 2], 'in-cloth', 'round'); hit(c, y + 1.2, Z - 2.2, 2.9, 2.4, .16);
    put(c, y + 1.3, Z - .12, .8, 1.9, .03, 0xb9c8ce, 'in-steel'); prop('downlight', c, y + H - .02, Z - 1.1); sign(c, y + 2.62, Z - 2.24, .5, .28, Math.PI, wordmark(String(k + 1), '試着室', 0xe7dccb, 0x5a2230, 0, true)); }
  sign(0, y + 3.1, Z - 2.32, 4.6, .5, Math.PI, wordmark('試着室', 'FITTING ROOMS', 0xefe8da, 0x5a2230, 0, true), {bright: 1.05});
  for (const m of [-1, 1]) { furnish(kit, 'sofa', m * 4.6, F[1], 20.2, m > 0 ? -HALF : HALF); furnish(kit, 'planter', m * 4.6, F[1], 18.2, 0); furnish(kit, 'rail', m * 7.6, F[1], 16.2, 0); furnish(kit, 'stack_table', m * 10.6, F[1], 16.2, 0); furnish(kit, 'rail_coats', m * 10.6, F[1], 19.6, 0); prop('torso', m * 2.9, F[1], 16.0, m * .4); }
}

function dining(kit) {
  const {put, sign, prop} = kit, y = F[2];
  sign(0, y + 3.45, 9.9, 5.6, .7, 0, wordmark('丸北 大食堂', 'THE DINING HALL', 0x5a2230, 0xf6e7c4, 0, true), {bright: 1.3}); put(0, y + 3.45, 9.82, 5.9, .9, .08, GOLD, 'in-metal'); for (const m of [-1, 1]) put(m * 2.6, y + 4.05, 9.82, .03, .5, .03, GOLD, 'in-metal');
  for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) { const x = -26 + i * 5.2, z = 13.6 + j * 4.7; if (Math.abs(x) < 6 && j === 0) continue; furnish(kit, 'table_long', x, y, z, 0); put(x, y + .748, z, 1.72, .008, .66, 0xf8f5ee, 'in-cloth'); for (const m of [-1, 1]) for (const e of [-1, 1]) prop('chair_oak', x + m * .45, y, z + e * .66, e > 0 ? Math.PI : 0); put(x, y + .82, z, .07, .13, .07, 0xc9a25a, 'in-metal', 'round'); put(x, y + .92, z, .10, .10, .10, [0xd8604a, 0xf0d070, 0xe9e4da][(i + j) % 3], 'in-cloth', 'ball'); if ((i + j) % 2 === 0) prop('pendant', x, y + H - .1, z); }
  // The glass case of wax dishes everybody studies first.
  put(-3.4, y + 1.0, 9.0, 3.0, 2.0, .7, 0xffffff, 'in-pane'); put(-3.4, y + .15, 9.0, 3.1, .3, .8, 0x5a4030, 'in-plank'); put(-3.4, y + 2.05, 9.0, 3.1, .10, .8, GOLD, 'in-metal'); kit.hit(-3.4, y + 1, 9.0, 3.1, 2, .8);
  for (let r = 0; r < 3; r++) { put(-3.4, y + .5 + r * .52, 9.0, 2.9, .02, .56, 0xffffff, 'in-pane'); for (let k = 0; k < 7; k++) { const x = -4.6 + k * .4; put(x, y + .53 + r * .52, 9.0, .26, .03, .26, 0xf8f5ee, 'in-enamel', 'round'); put(x, y + .57 + r * .52, 9.0, .18, .07, .18, [0xc8783a, 0xe8d8a0, 0xb5453a, 0x7a9a4a, 0x6a4030][(k + r * 2) % 5], 'in-cloth', 'ball'); } }
}

export function buildStore(plan) {
  const kit = createKit(plan), area = '丸北百貨店', {x: ox, z: oz} = STORE;
  kit.place(ox, oz, 'Marukita', {near: 190, far: 1200, low: -3, high: 60, rooms: 170}); outside(kit);
  const row = (f, list) => list.forEach(([x, z, turn, w, d, ja, en, bg, fg, type, look = 0, serif = 1, skin, tone], k) => shop(kit, {x, z, y: F[f], turn, w, d, h: H - .05, type, ja, en, bg, fg, look, serif: Boolean(serif), skin, tone, id: `store.${f + 1}f.${k}`, area: `${area} ${f + 1}F`}));
  F.forEach((y, f) => {
    kit.place(ox, oz, `Marukita ${f + 1}F`, {near: 90, far: 170, low: y - (f ? 9 : 3), high: y + 9.4, rooms: 110, inside: true}); hall(kit, f);
    if (f === 0) { row(0, [[-25.2, -18.6, 0, 13.6, 9, '白樺化粧品', 'SHIRAKABA COSMETICS', 0xf1ebe2, 0x6d5642, 'cosmetic'], [-12, -18.6, 0, 12.4, 9, '香りの棚', 'KAORI', 0x3a3440, 0xe9d9c0, 'cosmetic'], [12, -18.6, 0, 12.4, 9, 'すずらん洋菓子', 'SUZURAN', 0xf5efe4, 0x5a7a62, 'sweets'], [25.2, -18.6, 0, 13.6, 9, '花の丸北', 'MARUKITA FLOWERS', 0x4a5c48, 0xf3efe2, 'flowers'], [24.6, -8.6, -HALF, 11, 8, '北国かばん店', 'KITAGUNI BAGS', 0x4a2f24, 0xf0dfc0, 'bags'], [24.6, 5, -HALF, 13, 8, '贈りもの処', 'GIFT SALON', 0x5a2230, 0xf6e7c4, 'gift']]); beauty(kit); chandelier(kit); }
    if (f === 1) { row(1, [[-25.2, -18.6, 0, 13.6, 9, '雪原コート館', 'SETSUGEN COATS', 0x33405a, 0xe9eef2, 'outdoor'], [-12, -18.6, 0, 12.4, 9, '毛糸と編みもの', 'KEITO', 0xe9dcc4, 0x7a3f35, 'fashion'], [12, -18.6, 0, 12.4, 9, 'ネオンウェア', 'NEON WEAR', 0x14181f, 0x55f0ff, 'fashion', 0, 0], [25.2, -18.6, 0, 13.6, 9, '靴の丸北', 'MARUKITA SHOES', 0x5a4030, 0xf3e6cc, 'shoes'], [24.6, -8.6, -HALF, 11, 8, '仕立て 青葉', 'AOBA TAILOR', 0x2f4a42, 0xeadfb8, 'fashion'], [24.6, 5, -HALF, 13, 8, '旅のかばん', 'TABI', 0x6a5a48, 0xf4ecdc, 'bags'], [-24.6, -8.6, HALF, 11, 8, '春夏の間', 'BREEZE', 0xdfe8e4, 0x3f6b6b, 'fashion'], [-24.6, 5, HALF, 13, 8, '帽子と手ぶくろ', 'HATS & GLOVES', 0x4a3a52, 0xefe2ea, 'goods']]); fitting(kit); }
    if (f === 2) { row(2, [[-25.2, -18.6, 0, 13.6, 9, '丸北書房', 'MARUKITA BOOKS', 0x2f3f52, 0xf0e8d4, 'books'], [-12, -18.6, 0, 12.4, 9, '文具と便箋', 'STATIONERY', 0xe8dfcc, 0x4a4036, 'goods'], [12, -18.6, 0, 12.4, 9, '喫茶 展望', 'CAFE TENBO', 0x3a2d24, 0xf0dcb0, 'cafe'], [25.2, -18.6, 0, 13.6, 9, '中華そば 北斗', 'HOKUTO', 0x8a2a24, 0xffedc8, 'noodles', 1], [24.6, -8.6, -HALF, 11, 8, 'おもちゃの丸北', 'TOYS', 0xd8604a, 0xfff3dc, 'goods', 1, 0], [-24.6, -8.6, HALF, 11, 8, '画廊 氷柱', 'GALLERY TSURARA', 0xf0ece2, 0x3a3f44, 'goods']]); dining(kit); }
    if (f < 2) for (const m of [-1, 1]) escalator(kit, {lo: C + (f ? -RUN / 2 : RUN / 2), dir: f ? 1 : -1, cross: m * (f ? 11 : 9), y0: y, y1: F[f + 1], up: m < 0, accent: WINE});
    kit.describe(`store.floor.${f + 1}`, `丸北百貨店 ${f + 1}F`, area, 0, y + 2, 0, 2 * W, H, 2 * D, ['化粧品カウンターで色を試し、席に着いて化粧ができる。', '試着室の鏡の前で着替えられる。', '大食堂では注文して食事ができる。'][f], '4階から上は外観のみ。');
  });
  kit.place(ox, oz, 'Marukita lift', {near: 90, far: 170, rooms: 110, inside: true}); liftLandings(kit, 'store_a'); createLifts(kit, ['store_a']);
  const [bx, bz] = STORE.beauty.clerk, [mx, mz] = STORE.mirror.clerk;
  kit.post(bx - ox, F[0] + .012, bz - oz, Math.PI, {id: 'store.beauty', cast: 'shiraishi', counter: .9, greets: true}); kit.post(mx - ox, F[1] + .012, mz - oz, Math.PI / 2 + .5, {id: 'store.fitting', trade: 'fitting', shop: '丸北 試着室', name: '試着室の係', greets: true, act: 'clasp'}); kit.post(-6.2, F[2] + .012, 10.4, Math.PI, {id: 'store.dining', trade: 'hall', shop: '丸北 大食堂', name: '給仕さん', greets: true, act: 'clasp', wear: 1});
  return kit.finish();
}

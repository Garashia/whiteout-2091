// East 1 redevelopment: an excavation with real depth, propped walls, a
// reactor base under construction and two lattice tower cranes.
import {PIT} from './ground.js';
import {createKit} from './kit.js';

const RUST = 0x7d5138, STEEL = 0x55616d, CONC = 0x99a0a3, EARTH = 0x6a5645, WHITE = 0xe6e8e6, RED = 0xc63a30, AMBER = 0xe09a2a;

export function buildPit(plan) {
  const k = createKit(plan), {put, hit, solid, beam, railing} = k;
  const H = PIT.half, D = PIT.depth;
  k.place(PIT.x, PIT.z, '東1丁目 掘削現場', {near: 190, far: 760});
  // Soldier piles and lagging on four sides, with a drainage kerb.
  for (const s of [-1, 1]) for (const along of [0, 1]) {
    const side = (a, y, b, w, h, d, col, kind = 'in-body', geo) => along ? put(a, y, s * b, w, h, d, col, kind, geo) : put(s * b, y, a, d, h, w, col, kind, geo);
    side(0, D / 2, H + .3, 2 * H + 1, -D, .6, 0x5d4a3a, 'in-plank');
    side(0, -.1, H + .4, 2 * H + 2, .5, 1.2, CONC);
    for (let q = -18; q <= 18; q++) side(q * 2.1, D / 2, H - .08, .3, -D, .26, RUST, 'in-detail');
    for (const y of [-3.4, -8.2, -12]) side(0, y, H - .4, 2 * H, .62, .62, RUST);
  }
  // Cross props leave the core open. King posts carry the crossings.
  for (const y of [-3.4, -8.2]) for (const a of [-27, -17, 17, 27]) {
    for (const dz of [-.5, .5]) { put(0, y, a + dz, 2 * H - 1, .55, .3, RUST, 'in-body'); put(a + dz, y - .6, 0, .3, .55, 2 * H - 1, RUST, 'in-body'); }
  }
  for (const a of [-27, -17, 17, 27]) for (const b of [-27, -17, 17, 27]) put(a, D / 2 - 1, b, .5, -D - 1, .5, STEEL, 'in-body');
  // Ground: uneven earth, then the blinding slab and reinforcement.
  put(0, D - .3, 0, 2 * H, .6, 2 * H, EARTH, 'in-body');
  for (let n = 0; n < 34; n++) {
    const a = n * 2.4, r = 21 + n % 5 * 3.4;
    put(Math.cos(a) * r, D + .1, Math.sin(a) * r, 5 + n % 3 * 2, 1.1 + n % 4 * .4, 5, n % 3 ? EARTH : 0x7b6652, 'in-body', 'rock', a);
  }
  put(0, D + .25, 0, 44, .5, 44, CONC, 'in-panel');
  for (let n = -10; n <= 10; n++) { put(n * 2, D + .62, 0, .06, .06, 42, RUST, 'in-detail'); put(0, D + .68, n * 2, 42, .06, .06, RUST, 'in-detail'); }
  // The circular reactor base: poured shells, coils and starter bars.
  for (let n = 0; n < 40; n++) {
    const a = n * Math.PI / 20, c = Math.cos(a), s = Math.sin(a), low = n > 26 && n < 36;
    put(s * 13, D + (low ? 1.8 : 3.4), c * 13, 2.1, low ? 3.6 : 6.8, 1.2, CONC, 'in-panel', 'box', a);
    if (n % 2 === 0) for (const o of [-.4, .4]) put(s * (13 + o), D + (low ? 4.3 : 7.5), c * (13 + o), .06, 1.5, .06, RUST, 'in-detail');
    if (n % 4 === 0) {
      put(s * 9, D + 2.5, c * 9, 1.3, 4.6, 2.2, 0x3f6f86, 'in-body', 'box', a);
      put(s * 8.6, D + 2.5, c * 8.6, .9, 3.4, 1.6, 0x58e4ff, 'neon', 'box', a);
    }
  }
  put(0, D + .9, 0, 13, .9, 13, 0x3b4754, 'in-body', 'round');
  put(0, D + 1.5, 0, 9.6, .3, 9.6, 0x58e4ff, 'neon', 'round');
  put(0, D + 3.3, 0, 3.4, 4, 3.4, 0x718391, 'in-body', 'round');
  put(0, D + 5.6, 0, 4.4, .5, 4.4, AMBER, 'in-body', 'round');
  // Lift core rising toward the street, shuttered on its top lift.
  for (const [x, z, w, d] of [[-20, -20, 9, .5], [-20, -13, 9, .5], [-24.3, -16.5, .5, 7], [-15.7, -16.5, .5, 7]]) {
    put(x, D + 7.2, z, w, 14.4, d, CONC, 'in-panel');
    put(x, D + 15.4, z, w + .3, 2.6, d + .35, 0xc79a55, 'in-plank');
  }
  // Scaffold wraps the core.
  for (const x of [-26, -23, -20, -17, -14]) for (const z of [-21.6, -11.4]) put(x, D + 8.5, z, .07, 17, .07, STEEL, 'in-detail');
  for (let y = 0; y < 9; y++) for (const z of [-21.6, -11.4]) {
    put(-20, D + 1 + y * 1.9, z, 12.4, .06, .06, STEEL, 'in-detail');
    put(-20, D + .95 + y * 1.9, z - Math.sign(z + 16) * .5, 12.2, .05, .8, 0xa9864f, 'in-detail');
  }
  // Haul road: two inclined ramps against the east and south walls.
  const ramp = (x0, y0, z0, x1, y1, z1, w) => {
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), run = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(y1 - y0, run);
    if (x0 === x1) put(x0, (y0 + y1) / 2 - .5, (z0 + z1) / 2, w, 1, len, EARTH, 'in-body', 'box', 0, -a * Math.sign(z1 - z0));
    else put((x0 + x1) / 2, (y0 + y1) / 2 - .5, z0, len, 1, w, EARTH, 'in-body', 'box', 0, 0, a * Math.sign(x1 - x0));
  };
  ramp(33, 0, -36, 33, -7.6, 26, 8);
  put(32.5, -11.2, 32.5, 11, 7.6, 11, EARTH, 'in-body');
  ramp(28, -7.6, 33, -14, D, 33, 8);
  for (let q = 0; q < 8; q++) put(28.8, -1 - q * .93, -30 + q * 8, .12, 1.1, .12, AMBER, 'in-detail');

  // Plant: excavator, dumpers and stacked material.
  function digger(x, y, z, a, col) {
    const c = Math.cos(a), s = Math.sin(a);
    const at = (u, h, v, w, hh, d, tint, rx = 0) => put(x + u * c + v * s, y + h, z - u * s + v * c, w, hh, d, tint, 'in-body', 'box', a, rx);
    for (const t of [-1.2, 1.2]) at(t, .5, 0, .7, 1, 4, 0x24272b);
    at(0, 1.6, .3, 2.9, 1.3, 3.4, col); at(-.8, 2.6, -.7, 1.1, 1.5, 1.6, 0x2a3640);
    const p = (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c];
    const q = [p(.4, 1.8, -1.2), p(.4, 5.4, -4), p(.4, 3.2, -7.2), p(.4, 1.2, -6.6)];
    for (let n = 0; n < 3; n++) beam(...q[n], ...q[n + 1], .46, col, 'in-body');
    at(.4, .9, -6.4, 1.3, 1, 1, 0x33383d);
  }
  function truck(x, y, z, a, load) {
    const c = Math.cos(a), s = Math.sin(a);
    const at = (u, h, v, w, hh, d, tint, geo = 'box') => put(x + u * c + v * s, y + h, z - u * s + v * c, w, hh, d, tint, 'in-body', geo, a);
    at(0, .9, 0, 2.3, .3, 7.4, 0x2a2e33); at(0, 1.9, -2.7, 2.3, 1.9, 1.7, WHITE); at(0, 2.2, -3.56, 2, .8, .06, 0x1d2830);
    at(0, 1.8, 1.1, 2.4, 1.4, 4.9, AMBER); if (load) at(0, 2.6, 1.1, 2.1, 1.1, 4.4, EARTH, 'rock');
    for (const u of [-1, 1]) for (const v of [-2.5, 1.4, 2.7]) at(u, .5, v, .4, 1, 1, 0x17191c);
  }
  digger(24, D + .3, 8, 2.2, AMBER); digger(-29, D + .3, 20, -.7, 0xd9b030); digger(8, D + .3, 28, .6, AMBER);
  truck(20, D + .4, 20, 2.6, true); truck(33, -3.9, -4, 0, false); truck(-10, D + .4, 28, 1.7, true);
  for (let n = 0; n < 5; n++) put(-30, D + .5 + n * .3, -4, 9, .22, 2.4, RUST, 'in-body');
  for (let n = 0; n < 4; n++) put(-30 + n * 1.3, D + 1, 5, .9, .9, 7, 0x6f7b84, 'in-body', 'pipe', 0, Math.PI / 2);
  // Floodlights and safety lines give the depth a scale after dark.
  for (const [x, z] of [[-36, -36], [36, -36], [36, 36], [-36, 36]]) {
    put(x * 1.07, 3, z * 1.07, .24, 6, .24, STEEL); put(x * 1.06, 6.1, z * 1.06, 1.5, .8, .5, 0xfff0cf, 'glow', 'box', Math.atan2(-x, -z), .5);
  }
  for (const y of [-1.2, -6, -11]) for (const s of [-1, 1]) { put(0, y, s * (H - .8), 70, .06, .06, 0xffb84d, 'glow'); put(s * (H - .8), y, 0, .06, .06, 70, 0xffb84d, 'glow'); }

  // Hoarding on the plot line. Clear panels sit at eye height on the west.
  const F = 41.8;
  for (const s of [-1, 1]) for (const along of [0, 1]) for (let q = -10; q <= 10; q++) {
    const a = q * 4, west = !along && s < 0;
    if (west && a > 15 && a < 29) continue;
    const wall = (y, h, col, kind) => along ? put(a, y, s * F, 3.94, h, .1, col, kind) : put(s * F, y, a, .1, h, 3.94, col, kind);
    if (west || !along && q % 5 === 0 || along && q % 4 === 0) { wall(.5, 1, WHITE); wall(1.75, 1.5, 0xaad2e0, 'pane'); wall(2.75, .5, WHITE); }
    else { wall(1.5, 3, q % 2 ? WHITE : 0xd8dcdc); wall(2.3, .22, RED, 'detail'); }
    if (along) put(a + 2, 1.5, s * (F - .16), .12, 3, .12, STEEL, 'detail'); else put(s * (F - .16), 1.5, a + 2, .12, 3, .12, STEEL, 'detail');
  }
  for (const [x, z, w, d] of [[0, -F, 84, .4], [0, F, 84, .4], [F, 0, .4, 84], [-F, -14, .4, 56], [-F, 36, .4, 14]]) hit(x, 1.5, z, w, 3.2, d);

  // Public viewing deck in the south-west: stairs, balcony and information.
  k.floor(-37.3, 2.4, 22, 9, 13, 0x9a7650, 'plank', .24);
  for (const x of [-41, -33.6]) for (const z of [16.4, 27.6]) put(x, .6, z, .3, 3.4, .3, STEEL);
  put(-33.4, .1, 22, .5, .6, 13, STEEL);
  k.stair('x', -46.6, -41.8, 25.4, 3.4, 0, 2.4, 0xaab0b2, {rail: STEEL});
  railing(-32.9, 2.4, 15.6, -32.9, 28.4, {block: 2.6, bars: 4, col: STEEL});
  railing(-41.7, 2.4, 15.6, -32.9, 15.6, {block: 2.6, bars: 4, col: STEEL});
  railing(-41.7, 2.4, 28.4, -32.9, 28.4, {block: 2.6, bars: 4, col: STEEL});
  railing(-41.7, 2.4, 15.6, -41.7, 23.6, {block: 2.6, bars: 4, col: STEEL});
  hit(-41.7, 1.1, 19.6, .2, 2.2, 8); hit(-41.7, 1.1, 27.7, .2, 2.2, 1.2);
  put(-39.4, 3.6, 15.9, 3.4, 1.5, .1, 0x16324a); put(-39.4, 3.6, 15.97, 3.1, 1.2, .04, 0xbfe9f2, 'glow');
  for (const z of [18.6, 22, 25.2]) { put(-33.7, 3.1, z, .1, 1.4, .1, STEEL, 'detail'); put(-33.6, 3.9, z, .5, .34, .3, 0x39434d, 'detail'); }

  // Site offices stacked in the north-east corner.
  for (const y of [0, 2.9]) {
    put(33, y + 1.45, -41.6 + 6.4, 14, 2.7, 5, WHITE); k.put(33, y + 1.6, -37.75 + 5.1, 12.4, 1, .1, 0xbcd6de, 'window');
    put(33, y + 2.85, -35.2, 14.4, .18, 5.5, STEEL);
  }

  // Tower cranes. The slewing part is its own section, so it can turn.
  function mast(x, z, h, col, w) {
    k.place(PIT.x + x, PIT.z + z, 'タワークレーン基部', {near: 420, far: 900});
    const r = w / 2, bay = w * 1.25, n = Math.round((h - D) / bay);
    put(0, D + .6, 0, 6, 1.2, 6, CONC, 'in-body');
    for (const [a, b] of [[-r, -r], [r, -r], [r, r], [-r, r]]) put(a, (h + D) / 2, b, .26, h - D, .26, col);
    for (let q = 0; q < n; q++) {
      const y = D + 1 + q * bay, up = q % 2 ? 1 : -1;
      for (const s of [-1, 1]) {
        put(0, y, s * r, w, .1, .1, col, 'body'); put(s * r, y, 0, .1, .1, w, col, 'body');
        beam(-r * up, y, s * r, r * up, y + bay, s * r, .1, col, 'body'); beam(s * r, y, -r * up, s * r, y + bay, r * up, .1, col, 'body');
      }
    }
  }
  function jib(x, z, h, col, len, lift, w) {
    const part = k.T ? (k.place(PIT.x + x, PIT.z + z, 'クレーン旋回体', {near: 420, far: 900}), true) : false;
    if (!part) return () => {};
    put(0, h + .4, 0, w * 1.5, .8, w * 1.5, STEEL, 'body', 'round');
    put(0, h + 1.6, 4.4, 3, 1.7, 7.6, col); put(0, h + 2.4, 7.8, 3.6, 2.8, 2.2, 0x7b8084);
    put(w * .95, h + 2, -1.4, 1.5, 2.1, 2, WHITE); put(w * .95, h + 2.2, -2.44, 1.3, 1.2, .06, 0x33454f, 'glass');
    const c = Math.cos(lift), s = Math.sin(lift), P = (t, a, b) => [a, h + 1.8 + t * s + b * c, -1.6 - t * c + b * s];
    const n = Math.round(len / 2.6);
    for (const [a, b] of [[-.8, 0], [.8, 0], [0, 1.3]]) beam(...P(0, a, b), ...P(len, a * .4, b * .4), .2, col, 'body');
    for (let q = 0; q < n; q++) {
      const t = q * len / n, u = (q + 1) * len / n, f = 1 - .6 * q / n, g = q % 2 ? 1 : -1, paint = Math.floor(q / 4) % 2 ? WHITE : col;
      beam(...P(t, -.8 * f, 0), ...P(t, .8 * f, 0), .1, paint, 'body');
      beam(...P(t, -.8 * f, 0), ...P(u, 0, 1.3 * f), .1, paint, 'body'); beam(...P(t, .8 * f, 0), ...P(u, 0, 1.3 * f), .1, paint, 'body');
      beam(...P(t, -.8 * f * g, 0), ...P(u, .8 * f * g, 0), .1, paint, 'body');
    }
    const top = [0, h + 9.5, 2.6];
    for (const a of [-.9, .9]) { beam(a, h + 1.6, .4, ...top, .22, col, 'body'); beam(a, h + 1.6, 6.8, ...top, .22, col, 'body'); }
    for (const a of [-.25, .25]) beam(top[0] + a, top[1], top[2], ...P(len * .96, a, .4), .06, 0x2c3238, 'body');
    const tip = P(len, 0, 0);
    beam(...tip, tip[0], tip[1] - h * .55, tip[2], .07, 0x2c3238, 'body');
    put(tip[0], tip[1] - h * .55 - .5, tip[2], .8, 1, .8, AMBER); put(tip[0], tip[1] - h * .55 - 3, tip[2], 5, .5, .5, RUST);
    for (const a of [-2.2, 2.2]) beam(tip[0], tip[1] - h * .55 - .9, tip[2], tip[0] + a, tip[1] - h * .55 - 2.8, tip[2], .05, 0x2c3238, 'body');
    put(tip[0], tip[1] + .5, tip[2], .5, .5, .5, 0xff3328, 'neon', 'ball'); put(top[0], top[1] + .4, top[2], .45, .45, .45, 0xff3328, 'neon', 'ball');
    return true;
  }
  mast(-24, 24, 47, RED, 2.4); jib(-24, 24, 47, RED, 38, .92, 2.4);
  mast(25, -22, 33, AMBER, 2.1); jib(25, -22, 33, AMBER, 33, .62, 2.1);
  const tick = k.finish();

  plan.note?.('landmark.quantum_pit', '東一丁目・量子再開発の掘削現場', '東一丁目・量子再開発コア', PIT.x, -7, PIT.z, 80, 15, 80,
    '地面を76m四方、深さ15mまで掘り、土留め・切梁・炉の基礎・搬路を工事の順に組んだ。', '底部へは降りられない。建設機械は停車したまま。');
  plan.note?.('landmark.quantum_deck', '掘削現場の見学デッキ', '東一丁目・量子再開発コア', PIT.x - 37, 3.5, PIT.z + 22, 9, 3, 13,
    '西の歩道から階段で上がり、掘削の底とクレーンを見渡す公開デッキ。', '双眼鏡は飾り。');
  if (!tick) return;
  return frame => {
    tick(frame);
    const heads = plan.group.children.filter(c => c.name === 'クレーン旋回体');
    heads.forEach((c, n) => { c.rotation.y = (n ? 2.5 : -.7) + (n ? .55 : .42) * Math.sin(frame.time * (n ? .031 : .023)); });
  };
}

// Sosei river: a real cutting between the two avenues, with a riverside walk
// 3.2m below the street that continues under every bridge.
import {CELL} from './map.js';
import {CANAL} from './ground.js';
import {createKit} from './kit.js';

const STONE = 0x8f8a80, COPING = 0xb4aea2, STEEL = 0x36424f, PAVE = 0x9b948a, CYAN = 0x46e6ff, ROSE = 0xff5c93;

export function buildCanal(plan, first = -24, last = 24) {
  const k = createKit(plan), {put, hit, solid, floor, beam, railing, lamp, bench} = k;
  const {walk, water, end, half} = CANAL;
  for (let j = first; j <= last; j++) {
    const cz = (j + .5) * CELL, seed = Math.abs(j * 37 + 11) % 7;
    k.place(CANAL.x, cz, '創成川 ' + j, {near: 130, far: 620});
    const central = j >= -9 && j <= 7;
    for (const s of [-1, 1]) {
      // Retaining wall, coping and promenade run the full cell, bridges included.
      put(s * (half + .4), -2.75, 0, .8, 5.5, 120, STONE, 'stone');
      hit(s * (half + .55), -3.2, 0, 1.1, 5.6, 120);
      put(s * (half + .15), .1, 0, .9, .2, 2 * end, COPING);
      put(s * 15.3, walk - .15, 0, 5.4, .3, 120, PAVE, 'paver');
      plan.addSlab(CANAL.x + s * 15.3, cz, 5.6, 120, walk);
      put(s * 12.9, walk + .03, 0, .5, .1, 120, COPING);
      put(s * 12.45, walk - .32, 0, .5, .5, 120, STONE, 'stone');
      put(s * 11.95, walk - .56, 0, .6, .5, 120, STONE, 'stone');
      put(s * 12.68, walk + .02, 0, .05, .07, 120, s < 0 ? CYAN : ROSE, 'neon');
      put(s * (half - .03), -.12, 0, .05, .07, 2 * end, s < 0 ? CYAN : ROSE, 'neon');
      // Wall pilasters, drains and low lights.
      for (let q = -5; q <= 5; q++) {
        put(s * (half - .1), -1.6, q * 10.9, .3, 3.2, .9, 0x7e796f, 'stone');
        put(s * (half - .3), walk + .62, q * 10.9 + 2.4, .1, .16, .5, 0xffd9a0, 'glow');
        if (q % 2) put(s * (half - .06), walk + .5, q * 10.9 + 5, .1, .5, .5, 0x23282e, 'detail', 'pipe', 0, 0, Math.PI / 2);
      }
      // The parapet at the water's edge.
      railing(s * 12.86, walk, -60, s * 12.86, 60, {h: 1.02, col: STEEL, step: 2, bars: 2, block: 0});
      hit(s * 12.6, walk + 1.6, 0, .5, 4.4, 120);

      // Flight down from the street, one on each bank.
      const z0 = s * -30.6, z1 = s * -24.2, land = s * -32.3;
      const x = s * 16.7;
      put(x, -.1, land, 2.4, .2, 3.4, COPING);
      plan.addSlab(CANAL.x + s * 16.85, cz + land, 2.7, 3.6, 0);
      put(x, (walk - .2) / 2, land, 2.4, -walk - .2, 3.4, STONE, 'stone');
      hit(x, (walk - .4) / 2, land, 2.4, -walk - .4, 3.4);
      k.stair('z', z1, z0, x, 2.2, walk, 0, COPING, {rail: STEEL});
      for (let n = 0; n < 8; n++) {
        const t = (n + .5) / 8, h = -walk * t;
        solid(s * 15.62, walk + h / 2, z1 + (z0 - z1) * t, .16, h, 6.4 / 8 + .01, STONE, 'stone');
      }
      const edge = {h: 1.05, col: STEEL, step: 1.5, bars: 4, block: 2.6};
      railing(s * 15.55, 0, land - 1.7, s * 15.55, land + 1.7, edge);
      const back = land - s * 1.7;
      railing(s * 15.55, 0, back, s * 17.8, back, edge);
      // Street railing with an opening at the landing.
      const gapLo = land - 1.7, gapHi = land + 1.7;
      railing(s * (half + .1), 0, -end, s * (half + .1), gapLo, edge);
      railing(s * (half + .1), 0, gapHi, s * (half + .1), end, edge);

      // Riverside garden at street level.
      put(s * 22, .035, 0, 4, .07, 86, 0xa29a8d, 'paver');
      for (const t of [-1, 1]) put(s * 22 + t * 2.05, .06, 0, .12, .12, 86, COPING);
      for (let q = -2; q <= 2; q++) {
        lamp(s * 24.7, 0, q * 17.2, 3.4);
        k.hit(s * 24.7, 1.4, q * 17.2, .3, 2.8, .3);
        if (q < 2) bench(s * 24.9, .02, q * 17.2 + 8.6, -s * Math.PI / 2);
        const pz = q * 17.2 + 2.6, on = (q + seed) % 3;
        put(s * 31, .22, pz, 6.4, .44, 9.6, COPING);
        put(s * 31, .44, pz, 5.9, .1, 9.1, 0x4b3c30);
        k.hit(s * 31, .35, pz, 6.4, .7, 9.6);
        put(s * 31, .54, pz, 5.7, .22, 8.9, 0xe4eef5, 'snow');
        for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) {
          put(s * 31 + (b - 1) * 1.8, .78, pz + (a - 2) * 1.75, 1.7, .75, 1.6, on ? 0x47764a : 0x5b7f46, 'leaf', 'rock', a + b);
          if (on) put(s * 31 + (b - 1) * 1.8 + .2, 1.08, pz + (a - 2) * 1.75, .85, .4, .8, [0, 0xb98cd6, 0xe39ab6][on], 'leaf', 'rock', a * 2 + b);
        }
      }
      // Hedge between the garden and the avenue sidewalk.
      for (const q of [-1, 1]) {
        put(s * 41.6, .55, q * 23, 1.1, 1.1, 34, 0x3f6a45, 'leaf');
        put(s * 41.6, .42, q * 23, 1, .84, 34, 0x5b5148, 'snow');
        put(s * 41.6, .9, q * 23, 1.15, .3, 34.1, 0xe7f0f6, 'snow');
        k.hit(s * 41.6, .55, q * 23, 1.1, 1.1, 34);
      }
    }
    // Water below everything, including the dark reach under the bridge decks.
    put(0, water - .1, 0, 24, .2, 120, 0x808080, 'water');

    // Half a bridge at each end of the cell.
    for (const e of [-1, 1]) {
      const z = e * 51.5;
      put(0, -.46, z, 2 * half + .8, .86, 17, 0x5e6872, 'in-panel');
      for (let q = -2; q <= 2; q++) put(0, -1.02, e * 44.6 + e * (q + 2) * 3.5, 2 * half, .34, .5, STEEL);
      put(0, -.55, e * (end + .12), 2 * half, 1.05, .3, STEEL);
      put(0, -.02, e * (end + .1), 2 * half + .4, .24, .8, COPING);
      put(0, -.92, e * (end - .06), 2 * half - 1, .07, .06, e < 0 ? CYAN : ROSE, 'neon');
      // Shallow arch ribs spring from piers in the water.
      for (const x of [-6.2, 6.2]) {
        put(x, -2.5, z, 1.1, 3.4, 16.6, STONE, 'stone');
        put(x, -4.1, z, 1.7, .7, 17, 0x6d685f, 'stone');
        for (const s of [-1, 1]) for (let n = 0; n < 4; n++) {
          const f = u => -2.3 + 1.35 * Math.sin(u * Math.PI / 2), a = n / 4, b = (n + 1) / 4;
          beam(x + s * a * 5.6, f(a), e * (end + .3), x + s * b * 5.6, f(b), e * (end + .3), .34, STEEL, 'body');
        }
      }
      railing(-half, .1, e * (end + .12), half, e * (end + .12), {h: 1.05, col: STEEL, step: 1.8, bars: 4, block: 2.6, cap: 0x9aa3ab});
      for (const x of [-half, -6, 6, half]) {
        put(x, .75, e * (end + .12), .8, 1.5, .8, COPING, 'stone');
        put(x, 1.55, e * (end + .12), .96, .14, .96, STONE);
        lamp(x, 1.5, e * (end + .12), 1.7);
      }
      for (const s of [-1, 1]) for (const q of [46.5, 52.5, 58.5]) put(s * 15.3, -.92, e * q, 3.4, .05, .26, 0xffe3b0, 'glow');
    }

    // Boats, stepping weirs and planters vary by reach.
    if (central && seed % 2 === 0) {
      const bz = -8 + seed * 3, s = seed % 4 ? 1 : -1, x = s * 9.4;
      put(x, water + .32, bz, 3.1, .72, 13, 0x25323f);
      put(x, water + .72, bz, 3.3, .12, 13.2, 0xd8d3c6);
      put(x, water + 1.42, bz + .8, 2.7, 1.3, 9, 0xcfe4ea, 'glass');
      put(x, water + 2.14, bz + .8, 3.1, .14, 9.6, 0xe8e6de);
      for (let n = 0; n < 6; n++) put(x, water + 1.42, bz - 3.7 + n * 1.8, 2.76, 1.34, .1, 0x3a4753);
      for (const t of [-1, 1]) put(x + t * 1.6, water + .5, bz, .05, .08, 12.6, t < 0 ? CYAN : 0xffd27a, 'neon');
      put(x, water + .32, bz - 7.2, 2, .6, 1.6, 0x25323f, 'body', 'gable', 0, Math.PI / 2);
      beam(x + s * 1.6, water + .8, bz - 5.4, s * 12.8, walk + .5, bz - 7, .05, 0xcab98c);
      beam(x + s * 1.6, water + .8, bz + 5.4, s * 12.8, walk + .5, bz + 7, .05, 0xcab98c);
    }
    if (central) for (const s of [-1, 1]) for (const q of [-12, 6, 24]) {
      bench(s * 17.1, walk, s * q + 4, -s * Math.PI / 2);
      put(s * 17.2, walk + .35, s * q, 1, .7, 2, COPING);
      put(s * 17.2, walk + .95, s * q, .9, .8, 1.8, 0x547a4c, 'leaf', 'rock');
      put(s * 17.2, walk + .72, s * q, .9, .12, 1.8, 0xe6eff5, 'snow');
      k.hit(s * 17.2, walk + .5, s * q, 1, 1, 2);
    }
    if (j >= -4 && j <= 3 && plan.note) k.describe('canal.reach.' + j, '創成川・水辺の歩廊（' + (j < 0 ? '北' : '南') + '）', '創成川サイバー運河',
      0, -2, 0, 36, 4, 86, '街路より3.2m低い両岸の歩廊。各岸の階段で下り、橋の下をくぐって南北へ歩ける。', '水面は簡略な反射表現。遊覧艇は係留のみで乗船できない。');
  }
  return k.finish();
}

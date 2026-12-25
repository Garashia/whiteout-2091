// A street stall, in the towns (away-town.js) and at the end of Tanukikoji.
import {wordmark} from './shops.js';
const PI = Math.PI;
const pick = (list, k) => list[Math.floor(Math.abs(Math.sin(k * 91.7 + 3.1) * 4375.5) % 1 * list.length)];
const letters = (ja, en, ink, bg, look = 0, serif = false) => wordmark(ja, en, bg, ink, look, serif);

/** A street stall: tiled counter on three sides, stools, cloth curtain, a red lantern and the cook inside. Opens to -z before `turn`. */
export function yatai(site, x, z, {turn = 0, y, ja, en = '', col = 0x8a2f28, w = 3.4, d = 2.9, trade = 'dining', id = ja} = {}) {
  const p = site.at(x, z, 'Stall', {turn, y: y ?? site.land(x, z), near: 120, far: 500}), W = w / 2, D = d / 2, wood = 0x7a5436, dark = 0x3a2a20; p.floor(0, .06, 0, w + .2, d + .2, 0x6b4c34, 'plank', .2);
  for (const m of [-1, 1]) for (const v of [-D, D]) p.put(m * W, 1.25, v, .1, 2.5, .1, wood, 'plank'); p.put(0, 1.2, D, w, 2.4, .06, wood, 'plank'); p.hit(0, 1.2, D, w, 2.4, .1); for (const m of [-1, 1]) { p.put(m * W, 1.75, .3, .05, 1.4, d - .7, wood, 'plank'); p.put(m * (W - .04), .55, .3, .06, 1.1, d - .6, wood, 'plank'); p.hit(m * W, 1.2, .3, .1, 2.4, d - .6); }
  p.put(0, .5, -D + .42, w - .2, .92, .08, 0xd8cdb4, 'granite'); for (let k = 0; k < 9; k++) p.put(-W + .3 + k * (w - .6) / 8, .5, -D + .37, .02, .86, .02, wood, 'plank'); p.put(0, .99, -D + .34, w + .1, .07, .56, 0xb98a58, 'plank'); p.hit(0, .5, -D + .36, w, 1, .5);
  for (let k = 0; k < 4; k++) { const u = -W + .5 + k * (w - 1) / 3; p.prop('stool', u, .02, -D - .36, 0); p.put(u, 1.05, -D + .3, .17, .06, .17, pick([0xf2ede0, 0x2f4a6a, 0x8a3a2c], k), 'enamel', 'round'); if (k % 2) p.put(u + .22, 1.13, -D + .36, .07, .22, .07, 0x5a3a1c, 'enamel', 'round'); }
  p.put(-.6, .74, .55, 1.1, .6, .5, 0x9aa0a4, 'metal'); p.put(-.85, 1.12, .55, .42, .3, .42, 0x8f959a, 'metal', 'round'); p.put(-.36, 1.08, .55, .38, .2, .38, 0x3a3d40, 'metal', 'round'); p.put(.8, 1.5, D - .16, 1.2, .05, .24, wood, 'plank'); for (let k = 0; k < 7; k++) p.put(.32 + k * .16, 1.66, D - .16, .08, .27, .08, pick([0x6a3a1c, 0x2f5a3a, 0xd9cdb0], k), 'enamel', 'round');
  for (const m of [-1, 1]) p.put(0, 2.62 + .14, m * (D * .5 + .1), w + .7, .05, D + .5, 0x4a4f55, 'sheet', 'box', 0, m * .22); p.put(0, 2.42, -D - .05, w + .1, .3, .05, dark, 'plank'); p.sign(0, 2.42, -D - .085, Math.min(w - .2, 2.6), .27, PI, letters(ja, en, 0xf6ecd6, dark, 0, true), {near: 60, bright: 1.15});
  for (let k = 0; k < 5; k++) p.put(-W + .36 + k * (w - .72) / 4, 2.0, -D - .06, (w - .5) / 5 - .05, .5, .02, col, 'cloth'); p.put(-W - .12, 1.85, -D - .16, .3, .46, .3, 0xff6a4a, 'glow', 'ball'); p.put(-W - .12, 2.1, -D - .16, .16, .05, .16, dark, 'detail', 'round'); p.put(-W - .12, 1.6, -D - .16, .16, .05, .16, dark, 'detail', 'round'); p.put(0, 2.28, .1, .16, .12, .16, 0xffe2b0, 'glow', 'ball');
  p.light(0, -D - .5, 6, '#ffb478', 1.3); p.post(.2, .07, .1, PI, {id: 'yatai.' + id, trade, shop: ja, counter: .95, greets: true}); return p;
}

// The country between the towns, seen from the train: it repeats every 480 m along the line.
import {hills, smooth, h2} from '../away.js';
import {house, gable, fence} from '../away-town.js';
export const FLOOR = 4.2;
const P = 480, wave = (x, k, p = 0) => Math.sin((x / P * k + p) * Math.PI * 2);
const COAST = ['wakkanai', 'kushiro', 'nemuro', 'hakodate', 'muroran', 'otaru', 'tomakomai'];
export function rideRegion(l) {
  const coast = COAST.includes(l.id), flat = ['obihiro', 'tomakomai', 'kushiro', 'asahikawa'].includes(l.id), sea = coast ? 0 : -1.2;
  const roll = (x, z) => (wave(x, 1, z * .0013) * .5 + wave(x, 2, .3 + z * .004) * .3 + wave(x, 5, z * .011) * .12);
  const height = (x, z) => {
    const d = Math.abs(z), bank = 2.9 * (1 - smooth(3.2, 8.5, d));
    if (z < 0 && coast) return bank * 1 + (1 - smooth(3, 8, d)) * 0 + (1.6 + .6 * roll(x, z)) * (1 - smooth(26 + 12 * wave(x, 2), 70 + 16 * wave(x, 3), d)) - 3.5 * smooth(60, 120, d);
    const near = smooth(18, 60, d), far = smooth(120, 520, d), top = flat ? 5 : 26; const y = 1 + near * (1 + roll(x, z)) * (flat ? 1 : 5) + far * top * (1.2 + roll(x, z * .7)) + smooth(500, 1800, d) * (flat ? 60 : 260) * (.7 + .5 * wave(x, 3, z * .0004) * wave(x, 2, .1));
    const river = Math.abs(((x + 150 + 26 * Math.sin(z / 60) + P / 2) % P + P) % P - P / 2); return Math.max(bank, coast ? y : y * smooth(5, 16, river + (d < 9 ? 30 : 0)) - 3 * (1 - smooth(5, 14, river)) * smooth(9, 15, d));
  };
  return {
    id: 'ride', name: `特急「${l.name}」`, label: `${l.town}へ`, height, sea, clear: .5, calm: .5, bounds: [-20, 20, -4, 4], way: 'この列車は、終点まで止まりませんよ。',
    chart(c) { c.rect('stone', 0, 0, 960, 6); for (const o of [-P, 0]) { for (let k = 0; k < 7; k++) { const z = 40 + 24 * (k % 3), x = o + 40 + k * 64; c.rect('soil', x, z, 46, 20); if (!coast) c.rect('soil', x, -z - 8, 50, 22); } c.line('road', [[o, 24], [o + P, 24]], 5); } },
    trees() {
      const out = []; for (let k = 0; k < 150; k++) { const x = h2(k, 3) * P, s = h2(k, 5) > .5 ? 1 : -1, d = 13 + h2(k, 9) ** 1.6 * 230; if (s < 0 && coast && d > 32) continue; if (Math.abs(((x + 150 + P / 2) % P) - P / 2) < 18) continue; const z = s * d, kind = l.id === 'obihiro' || h2(k, 2) > .5 ? {deciduous: true} : {species: 'spruce'}; if (d > 21 && d < 27) continue; for (const o of [-P * 2, -P, 0, P]) out.push({x: x + o, z, s: .8 + h2(k, 7) * .6, ...kind}); }
      return out;
    },
    build(site) {
      for (const o of [-P, 0]) {
        for (const [x, z, k] of [[70, 34, 3], [96, 36, 5], [262, 35, 8], [388, 34, 12]]) { const p = site.at(o + x, z, 'Farm', {far: 700}); house(p, 0, 0, {seed: k, face: 0}); if (k % 2 === 0) { p.put(16, 3.4, 9, 11, 6.8, 18, 0x9c3f34, 'plank'); gable(p, 16, 6.8, 9, 11, 18, 4, 0x39424a, {across: true, wall: 0x9c3f34}); p.put(26, 5, 5, 5.2, 10, 5.2, 0xb8bcbe, 'metal', 'round'); p.put(26, 10, 5, 5.4, 2.6, 5.4, 0x9c3f34, 'sheet', 'hemi'); } }
        const w = site.at(o + 0, 0, 'Line', {y: 0, far: 700}); for (let k = 0; k < 8; k++) { const x = k * 60 + 30; w.put(x, 6.4, -4.4, .26, 9, .26, 0x59636c, 'metal', 'pipe'); w.beam(x, 9.6, -4.4, x, 9.9, .4, .1, 0x59636c, 'metal'); } w.beam(0, 9.2, 0, P, 9.2, 0, .03, 0x2a2e33, 'metal'); fence(w, 0, 16, P, 16, {step: 6, col: 0x7c6a54, y0: 1.2, block: false});
        for (let k = 0; k < 9; k++) { const x = k * 53 + 20; w.put(x, 4.6, 28, .24, 8, .24, 0x6a5a48, 'plank', 'pipe'); w.put(x, 8, 28, 1.9, .14, .14, 0x6a5a48, 'plank'); } for (const q of [-.7, .7]) w.beam(0, 8.05, 28 + q * .1, P, 8.05, 28 + q * .1, .025, 0x22262b, 'detail');
      }
    }
  };
}

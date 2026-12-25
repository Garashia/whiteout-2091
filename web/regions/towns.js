// Eleven towns in their first, simple form: a station, a street, one thing to go and see, and a
// board in front of the station that says so. Each gets a map of its own later, as Hakodate has.
import {hills, smooth, cone, scatter} from '../away.js';
import {station, house, shop, block, gable, win, flat, mast, fence, board, boat, lighthouse, beamOf, letters, avenue, pick} from '../away-town.js';
const PI = Math.PI;

/** The notice in front of every station that is still to be rebuilt. */
export function notice(site, x, z, town) {
  const p = site.at(x, z, 'Notice', {near: 200, far: 500}), draw = (g, w, h) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1d1f'; for (let k = -2; k < 26; k++) for (const y of [0, h * .9]) { g.beginPath(); g.moveTo(k * w * .05, y + h * .1); g.lineTo(k * w * .05 + w * .025, y + h * .1); g.lineTo(k * w * .05 + w * .05, y); g.lineTo(k * w * .05 + w * .025, y); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * .17}px sans-serif`; g.fillText('街づくり 準備中', w / 2, h * .27, w * .9); g.font = `600 ${h * .1}px sans-serif`; g.fillText(`${town}の街は、いまは仮の姿です。`, w / 2, h * .48, w * .9); g.fillText('のちほど、しっかり作り直します。', w / 2, h * .62, w * .9); g.font = `500 ${h * .07}px sans-serif`; g.fillText('TOWN UNDER CONSTRUCTION  —  COMING BACK BETTER', w / 2, h * .78, w * .9);
  }; draw.key = 'notice.' + town;
  for (const m of [-1, 1]) { p.put(m * 1.5, 1.2, 0, .1, 2.4, .1, 0x6a7076, 'metal', 'pipe'); p.put(m * 1.5, .1, 0, .5, .2, .7, 0x8d8b85, 'panel'); } p.put(0, 1.75, 0, 3.3, 1.75, .06, 0x4a4f55, 'metal');
  p.sign(0, 1.75, .04, 3.2, 1.65, 0, draw, {near: 120, bright: 1.05}); p.sign(0, 1.75, -.04, 3.2, 1.65, PI, draw, {near: 120, bright: 1.05}); p.hit(0, 1.2, 0, 3.2, 2.4, .3); p.light(0, 1.4, 6, '#ffe08a');
  for (const m of [-2.3, 2.3]) { p.put(m, .32, .2, .34, .62, .34, 0xe8642a, 'enamel', 'cone'); p.put(m, .03, .2, .44, .06, .44, 0xe8642a, 'enamel'); }
}

/** `coast` is the z of the shore north of town, or null; `relief(x, z)` adds hills and peaks. */
function town({id, name, label, en, coast = null, relief = () => 0, form = 'hall', look = {}, shops, sight, trees = 'elm', way, hello, homes = 14, ...rest}) {
  const height = (x, z) => { const far = Math.max(Math.abs(x), Math.abs(z)), base = 2 + relief(x, z) * smooth(190, 420, far) + smooth(180, 700, far) * 6 * (1 + hills(x, z, 260)); if (coast === null) return base; const s = coast + 8 * Math.sin(x / 70); return -7 + (base + 7) * smooth(s - 9, s + 5, z) + Math.max(0, relief(x, z)) * (1 - smooth(s - 9, s + 5, z)); };
  return {
    id, name, label, height, sea: coast === null ? null : 0, clear: .3, calm: .5, bounds: [-200, 200, coast === null ? -190 : coast + 4, 60], hello, way, ...rest,
    arrive: {x: 0, z: 26, yaw: 0}, station: {x: 0, z: 55.4, y: 3.05, gate: [0, 40]},
    chart(c) { c.rect('stone', 0, 26, 70, 26); c.rect('road', 0, -50, 12, 132); c.rect('road', 0, 6, 360, 11); c.rect('road', 0, -62, 300, 9); c.rect('stone', 0, -122, 70, 44); rest.paint?.(c); },
    trees: land => [...avenue(-9.5, -52, -9.5, -4, 12, trees, .75), ...avenue(9.5, -52, 9.5, -4, 12, trees, .75), ...scatter(420, -440, 440, -440, 440, (x, z, r) => Math.abs(x) > 130 || z < -150 || z > 90 ? {x, z, s: .7 + r * .6, ...(r > .5 ? {species: 'spruce'} : {deciduous: true})} : null, name.charCodeAt(0) % 17), ...(rest.more?.() ?? [])],
    build(site) {
      station(site.at(0, 42, name + ' station', {y: 2}), {ja: name, en, form, next: '札幌', ...look}); notice(site, 4.6, 14.5, name);
      shops.forEach(([ja, sub, trade, bg], k) => { const s = k % 2 ? 1 : -1; shop(site.at(s * 17, -10 - Math.floor(k / 2) * 14, 'Shop', {turn: s < 0 ? -PI / 2 : PI / 2, far: 700}), 0, 0, {w: 11, d: 11, ja, en: sub, trade, bg, seed: k + 3, form: k % 3 ? 'gable' : 'flat', wall: pick([0xcab79a, 0xb7c3c2, 0xd8cdb8, 0xa9836a], k + name.length)}); });
      for (let k = 0; k < homes; k++) { const s = k % 2 ? 1 : -1, x = s * (42 + Math.floor(k / 4) * 22), z = k % 4 < 2 ? -12 : -46; house(site.at(x, z, 'House', {far: 800}), 0, 0, {seed: k * 3 + name.charCodeAt(0) % 7, face: z < -30 ? 0 : 1}); }
      block(site.at(-44, 22, 'Hotel', {far: 1200}), 0, 0, {w: 22, d: 13, floors: 5, ja: `ホテル${name}`, en: 'HOTEL ' + en, balcony: true, seed: name.length + 2, wall: 0xd8cfbf});
      for (const [x, z, t] of [[-8, -20, -PI / 2], [8, -40, PI / 2], [-60, 13, 0], [60, 13, 0], [-26, 13, 0], [26, 13, 0]]) mast(site.at(x, z, 'Light', {near: 200, far: 500}), 0, 0, 6.4, 1.5, t);
      sight(site);
    },
    acts: rest.acts
  };
}
const gaze = (label, x, z, r, from, to, lines, note) => ({x, z, r, label, async run({life, host, x: X}) { life.shot = {from: [X + from[0], from[1], from[2]], to: [X + to[0], to[1], to[2]], fov: 42}; await life.wait(3); await life.ui.talk({name: 'わたし', lines}); life.env().note(note, '景色'); life.shot = null; }});
const rail = (p, w, z = -20) => { fence(p, -w, z, w, z, {h: 1.1, col: 0x59636c, kind: 'metal'}); };
const spin = (site, x, y, z, r, blades, speed) => { const {T} = site, g = new T.Group(), m = new T.MeshLambertMaterial({color: 0xf2f4f4}); for (let k = 0; k < blades; k++) { const b = new T.Mesh(new T.CylinderGeometry(.12, .55, r, 8).translate(0, r / 2, 0), m); b.scale.z = .3; b.rotation.z = k / blades * PI * 2; g.add(b); } g.position.set(x, y, z); site.move(g, t => { g.rotation.z = t * speed; }); };
const crane = (p, x, z, col = 0xc8452e) => { for (const a of [-1, 1]) for (const b of [-1, 1]) p.beam(x + a * 5, 0, z + b * 7, x + a * 3.4, 26, z + b * 7, .9, col, 'metal'); for (const b of [-1, 1]) { p.beam(x - 14, 27, z + b * 2.5, x + 34, 27, z + b * 2.5, 1.1, col, 'metal'); p.beam(x - 14, 27, z + b * 2.5, x, 40, z, .4, col, 'metal'); p.beam(x + 34, 27, z + b * 2.5, x, 40, z, .4, col, 'metal'); } for (const b of [-1, 1]) p.beam(x, 26, z + b * 7, x, 40, z, .8, col, 'metal'); p.put(x + 14, 25, z, 3, 2.6, 3, 0xf0ede4, 'enamel'); p.hit(x, 3, z, 11, 6, 15); };
const box = (p, x, y, z, col) => { p.solid(x, y, z, 12, 2.6, 2.5, col, 'metal'); for (let k = 0; k < 16; k++) p.put(x - 5.7 + k * .76, y, z, .1, 2.4, 2.58, col, 'metal'); };

export const TOWNS = {
  muroran: town({id: 'muroran', name: '室蘭', en: 'MURORAN', label: '室蘭・白い橋と工場', coast: -122, homes: 8, look: {form: 'modern', wall: 0x8a8f94, kind: 'panel'}, relief: (x, z) => 90 * smooth(-700, -1300, z) * (.7 + .5 * hills(x, z, 260)),
    hello: '室蘭、室蘭です。夜の工場は、海ぞいからどうぞ。', way: '海ぞいの柵から、橋と工場が見えます。夜がおすすめです。', shops: [['やきとり 鉄火', 'YAKITORI', 'dining', 0x7a2f22], ['カレーラーメン港', 'CURRY RAMEN', 'noodles', 0x8a5a1c], ['ボルタ工芸', 'BOLT CRAFT', 'goods', 0x3a424e], ['夜景バー 白鳥', 'SWAN', 'cafe', 0x2b3038]],
    sight(s) { // A white suspension bridge, and the works across the water lit all night.
      const p = s.at(0, -330, 'White bridge', {y: 0, far: 4000}), W = 0xf2f5f7; for (const x of [-150, 150]) for (const z of [-5, 5]) p.put(x, 34, z, 3.4, 76, 3.4, W, 'plaster'); for (const x of [-150, 150]) for (const y of [26, 50, 70]) p.put(x, y, 0, 3, 3, 12, W, 'plaster'); p.put(0, 24, 0, 720, 2, 12, W, 'plaster'); for (const z of [-5, 5]) { let a = null; for (let k = -30; k <= 30; k++) { const x = k * 12, t = Math.abs(x) <= 150 ? 30 + 41 * (x / 150) ** 2 : 71 - (Math.abs(x) - 150) * .22; if (a) p.beam(a[0], a[1], z, x, t, z, .45, W, 'metal'); a = [x, t]; p.beam(x, 25, z, x, t, z, .12, W, 'metal'); if (k % 2 === 0) p.put(x, t + .4, z, .7, .7, .7, 0x9fe8ff, 'neon', 'ball'); } }
      const q = s.at(-120, -230, 'Works', {y: 0, far: 3000}); q.put(0, 1, 0, 190, 4, 60, 0x6a6e72, 'panel'); for (let k = 0; k < 9; k++) { const x = -84 + k * 21, h = 16 + (k * 7 % 5) * 6; q.put(x, h / 2, -6 + (k % 3) * 9, 5, h, 5, 0x8a8f94, 'metal', k % 2 ? 'round' : 'box'); q.put(x + 9, h * .7, 10, 1.6, h * 1.4, 1.6, 0xb8bcbe, 'metal', 'pipe'); q.beam(x, h * .7, 6, x + 21, h * .6, 6, .7, 0x9a9fa4, 'metal', 'pipe'); q.beam(x, h * .4, 14, x + 21, h * .4, 14, .5, 0x9a9fa4, 'metal', 'pipe'); for (let y = 5; y < h; y += 5) for (const m of [-1, 1]) q.put(x + m * 2.7, y, 12, .5, .5, .5, k % 3 ? 0xffb05a : 0xa0f0e0, 'glow', 'ball'); q.put(x + 9, h * 1.42, 10, .7, .7, .7, 0xff5a3a, 'neon', 'ball'); s.light(-120 + x, -198, 14, '#ffab5a', 1); }
      const r = s.at(0, -110, 'Promenade', {far: 900}); rail(r, 92, -8); for (let k = 0; k < 7; k++) { r.lamp(-78 + k * 26, 0, -5, 3.6, 0x2b3038); r.bench(-66 + k * 26, 0, -5, 0); } },
    acts: [gaze('工場と橋の夜景を眺める', 0, -113, 16, [30, 6, -104], [-60, 18, -260], ['煙突の灯りが、オルゴールみたいに並んでる。', '眠らない街、だ。'], '室蘭で、工場と白い橋を眺めた。')]}),
  toya: town({id: 'toya', name: '洞爺湖', en: 'TOYA', label: '洞爺湖・温泉街', coast: -122, calm: .22, water: [.03, .13, .24], homes: 8, look: {wall: 0x9a7452, roof: 0x3a4650}, relief: (x, z) => cone(x, z, 0, -1400, 330, 620, .12) + cone(x, z, 520, -1550, 220, 420, .1) + 330 * smooth(1700, 3400, Math.hypot(x, z + 1400)) * (.75 + .4 * hills(x, z, 500)) + cone(x, z, 1500, 900, 380, 420, .1),
    hello: '洞爺湖、洞爺湖です。湖の花火は、日が暮れてから。', way: '湖は北です。夜になると、花火が上がりますよ。', shops: [['わかさいもの家', 'SWEETS', 'sweets', 0x8a5a2c], ['湖の宿 売店', 'GIFTS', 'gift', 0x2f5a88], ['温泉たまご', 'ONSEN EGG', 'market', 0x6a4a2c], ['湖畔の珈琲', 'LAKESIDE', 'cafe', 0x3a5a5a]],
    sight(s) { // Islands in the lake, a paddle boat, and fireworks after dark.
      const {T} = s, p = s.at(0, -110, 'Lakeside', {far: 900}); rail(p, 92, -8); for (let k = 0; k < 7; k++) { p.lamp(-78 + k * 26, 0, -5); p.bench(-66 + k * 26, 0, -5, 0); } block(s.at(-92, -84, 'Lake hotel', {far: 1500}), 0, 0, {w: 40, d: 14, floors: 8, ja: '湖畔亭', en: 'KOHANTEI', balcony: true, wall: 0xe0d8c8});
      const b = s.at(50, -150, 'Lake boat', {y: 0, far: 1500}); b.put(0, 1, 0, 30, 2.4, 8, 0xf6f4ee, 'enamel'); b.put(0, 3.4, 0, 24, 2.6, 7, 0xf6f4ee, 'enamel'); b.put(0, 6, 0, 16, 2.4, 6, 0xf6f4ee, 'enamel'); for (const y of [3.5, 6]) b.put(0, y, 3.55 - (y > 5 ? .5 : 0), y > 5 ? 14 : 22, 1.2, .1, 0xffffff, 'window'); for (const x of [-9, 0, 9]) { b.put(x, 9.6, 0, 3, 5, 3, 0xe8e0d0, 'plaster', 'round'); b.put(x, 13.4, 0, 3.6, 3, 3.6, 0x2f5f96, 'sheet', 'cone'); }
      const N = 220, at = new Float32Array(N * 3), dir = Array.from({length: N}, (_, k) => { const y = 1 - 2 * (k + .5) / N, a = k * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; }), tint = [0xff6a9a, 0xffd06a, 0x7ae8ff, 0xb08aff, 0x8aff9a]; for (let k = 0; k < 3; k++) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(at.slice(), 3)); const m = new T.PointsMaterial({size: 2.2, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false}), o = new T.Points(geo, m); o.frustumCulled = false; s.move(o, (t, dt, night) => { const T0 = 5.4, u = (t + k * 1.9) % T0, n = Math.floor((t + k * 1.9) / T0), a = u - 1.1; o.visible = night; if (!night) return; const X = -60 + ((n * 53 + k * 41) % 130), H = 66 + (n * 17 + k * 23) % 34, q = geo.attributes.position; m.color.set(tint[(n + k * 2) % 5]); if (a < 0) { for (let i = 0; i < N; i++) q.setXYZ(i, X, H * (u / 1.1) - (i % 12) * .5, -300); m.opacity = .9; } else { const r = 34 * (1 - Math.exp(-a * 2.2)), f = 2.4 * a * a; for (let i = 0; i < N; i++) { const d = dir[i], w = i % 3 ? 1 : .55; q.setXYZ(i, X + d[0] * r * w, H + d[1] * r * w - f, -300 + d[2] * r * w); } m.opacity = Math.max(0, 1.5 - a * .42); } q.needsUpdate = true; }); }
    }, acts: [gaze('湖を眺める', 0, -113, 16, [8, 5, -102], [-10, 34, -300], ['まるい湖の、まんなかに島。', '…どん、って。おなかに響く。'], '洞爺湖のほとりで、湖を眺めた。')]})
};

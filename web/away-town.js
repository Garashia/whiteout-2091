// What towns out of the city are put together from: houses, shops, stations, harbours, lights.
// Everything is laid out in the local metres of a place opened with site.at(); z- is the street side.
import {wordmark, poster, shop as unit} from './shops.js';
import {slab, steam} from './away-parts.js';
const PI = Math.PI, H = PI / 2;
export const pick = (list, k) => list[Math.floor(Math.abs(Math.sin(k * 91.7 + 3.1) * 4375.5) % 1 * list.length)];
export const letters = (ja, en, ink = 0xf4efe2, bg = 0x26323c, look = 0, serif = false) => wordmark(ja, en, bg, ink, look, serif);

/** A window with frame, sill and bars, set on a wall that faces -z (side 0) or any quarter turn from it. */
export function win(p, a, b, c, w, h, side = 0, {frame = 0xe9e6dc, bars = 1, sill = true, kind = 'window', tint = 0xffffff, depth = .07} = {}) {
  const s = Math.sin(side * H), k = Math.cos(side * H), at = (u, v) => [a + u * k - v * s, c - u * s - v * k];
  const box = (u, y, v, ww, hh, dd, col, m) => { const [x, z] = at(u, v); p.put(x, y, z, side % 2 ? dd : ww, hh, side % 2 ? ww : dd, col, m); };
  box(0, b, .015, w, h, .03, tint, kind);
  for (const m of [-1, 1]) { box(m * (w / 2 + .035), b, depth / 2, .07, h + .14, depth, frame, 'detail'); box(0, b + m * (h / 2 + .035), depth / 2, w, .07, depth, frame, 'detail'); }
  for (let n = 1; n <= bars; n++) box(-w / 2 + w * n / (bars + 1), b, .035, .045, h, .05, frame, 'detail');
  if (sill) box(0, b - h / 2 - .1, .09, w + .22, .06, .2, frame, 'detail');
}
/** Pitched roof of standing-seam steel with eaves, ridge, gutter and seams. Ridge along x, or along z when `across`. */
export function gable(p, x, y, z, w, d, rise, col, {across = false, over = .55, kind = 'sheet', wall = 0xd8d0c0, wallKind = 'plank', seams = true} = {}) {
  const [L, S] = across ? [d, w] : [w, d], t = across ? 0 : H, run = S / 2 + over, len = Math.hypot(run, rise * run / (S / 2)), tilt = Math.atan2(rise, S / 2), top = y + rise;
  p.put(x, y, z, S, rise, L - .02, wall, wallKind, 'gable', t);
  for (const m of [-1, 1]) {
    const off = m * run / 2, h = top - rise * run / S + .09, a = across ? off : 0, b = across ? 0 : off;
    if (across) p.put(x + a, h, z, len, .13, L + 2 * over, col, kind, 'box', 0, 0, -m * tilt); else p.put(x, h, z + b, L + 2 * over, .13, len, col, kind, 'box', 0, m * tilt, 0);
    if (seams) for (let k = 0, n = Math.round((L + 2 * over) / .62); k <= n; k++) { const u = -(L / 2 + over) + (L + 2 * over) * k / n; if (across) p.put(x + a, h + .085, z + u, len, .045, .035, col, 'detail', 'box', 0, 0, -m * tilt); else p.put(x + u, h + .085, z + b, .035, .045, len, col, 'detail', 'box', 0, m * tilt, 0); }
    const e = y - rise * over / (S / 2) + .02; if (across) p.put(x + m * (run + .05), e, z, .12, .12, L + 2 * over, 0x4a4f55, 'detail'); else p.put(x, e, z + m * (run + .05), L + 2 * over, .12, .12, 0x4a4f55, 'detail');
  }
  p.put(x, top + .16, z, across ? .3 : L + 2 * over, .09, across ? L + 2 * over : .3, col, 'detail');
}
/** Flat roof with parapet, plant and a rail. */
export function flat(p, x, y, z, w, d, col = 0xc4c0b6, seed = 1) {
  for (const m of [-1, 1]) { p.put(x + m * (w / 2 - .12), y + .4, z, .24, .8, d, col, 'panel'); p.put(x, y + .4, z + m * (d / 2 - .12), w - .48, .8, .24, col, 'panel'); }
  p.put(x, y + .05, z, w - .4, .1, d - .4, 0x6c6e70, 'panel'); p.put(x + w * .18, y + 1.2, z + d * .12, Math.min(4, w * .3), 2.2, Math.min(3.4, d * .3), 0xa9acae, 'panel');
  for (let k = 0; k < 2; k++) { p.put(x - w * .24 + k * 1.7, y + .75, z - d * .1, 1.2, 1.1, .8, 0xd4d6d4, 'enamel'); p.put(x - w * .24 + k * 1.7, y + .78, z - d * .1 - .41, .8, .8, .02, 0x3b4046, 'detail', 'box'); }
}
const SIDING = [0xe6dfcf, 0xcfd8d8, 0x9fb4b8, 0xd8c3a0, 0xb98f78, 0x8fa38c, 0xdcd3c8, 0x7d8d9c, 0xc9b7a6, 0xe9e4da], ROOF = [0x6b3a34, 0x33475a, 0x3f4a44, 0x4a4f57, 0x7a4534, 0x2f3a46, 0x5b6470];
/** A Hokkaido house: clapboard, steep steel roof, glazed snow porch, stove pipe and oil tank. */
export function house(p, x, z, {w = 8.4, d = 7.6, floors = 2, seed = 1, wall = pick(SIDING, seed), roof = pick(ROOF, seed + 7), kind = 'plank', face = 0, porch = true} = {}) {
  const h = .35 + floors * 2.75, q = face ? 1 : -1, f = z + q * d / 2, trim = 0xefebe0, side = face ? 2 : 0;
  p.put(x, -.6, z, w + .12, 1.9, d + .12, 0x8d8b85, 'panel'); p.put(x, .35 + (h - .35) / 2, z, w, h - .35, d, wall, kind); p.hit(x, h / 2, z, w, h, d);
  for (const a of [-1, 1]) for (const b of [-1, 1]) p.put(x + a * (w / 2), .35 + (h - .35) / 2, z + b * (d / 2), .16, h - .35, .16, trim, 'detail');
  if (floors > 1) for (const b of [-1, 1]) { p.put(x, 3.15, z + b * d / 2, w + .1, .14, .08, trim, 'detail'); p.put(x + b * w / 2, 3.15, z, .08, .14, d + .1, trim, 'detail'); }
  const across = seed % 2 < 1; gable(p, x, h, z, w, d, (across ? w : d) * (.32 + .1 * (seed % 3)), roof, {across, wall, wallKind: kind});
  for (let k = 0; k < floors; k++) { const y = 1.75 + k * 2.75; for (const m of [-1, 1]) { if (!(k === 0 && m > 0 && porch)) win(p, x + m * w * .25, y, f, 1.7, 1.25, side); win(p, x + m * w * .24, y, z - q * d / 2, 1.5, 1.1, 2 - side); win(p, x + m * w / 2, y, z + d * .18, 1.3, 1.1, m > 0 ? 3 : 1); } }
  if (porch) { const u = x + w * .25, v = f + q * .75; p.put(u, .12, v, 2.2, .24, 1.5, 0x9a968c, 'panel'); for (const m of [-1, 1]) p.put(u + m * 1.02, 1.35, v, .1, 2.2, 1.4, trim, 'detail'); p.put(u, 1.32, f + q * 1.42, 1.9, 2.1, .04, 0xffffff, 'pane'); p.put(u, 1.25, f + q * .02, .95, 2, .06, pick([0x6a3a2c, 0x2f4a5a, 0x37503c], seed), 'plank'); p.put(u, 2.52, v, 2.4, .1, 1.8, roof, 'sheet', 'box', 0, q * .12); p.put(u + .8, 2.1, f + q * .12, .16, .22, .16, 0xffdca0, 'glow'); p.light(u, f + q * 2, 5); p.hit(u, 1.2, v, 2.2, 2.4, 1.5); }
  p.put(x - w * .22, h + 1.9, z + .8, .24, 3.2, .24, 0x8a8d90, 'metal', 'pipe'); p.put(x - w * .22, h + 3.6, z + .8, .4, .16, .4, 0x6a6d70, 'metal', 'pipe');
  p.put(x - w / 2 - .45, 1.05, z - d * .2, .6, 1, 1.3, 0xd0ccc0, 'enamel'); for (const m of [-1, 1]) p.put(x - w / 2 - .45, .3, z - d * .2 + m * .5, .5, .6, .06, 0x55595e, 'detail'); p.hit(x - w / 2 - .45, .8, z - d * .2, .6, 1.6, 1.3);
}
/** A shop with a real front: glass, awning, board, goods inside, and somebody to serve. */
export function shop(p, x, z, {w = 8, d = 9, h = 7.4, ja, en, trade, wall = 0xcab79a, kind = 'plank', ink = 0xf6efe0, bg = 0x3a2c22, awning = 0xa4392e, roof = 0x3f4750, form = 'gable', seed = 1, serif = false, lines, name} = {}) {
  const f = z - d / 2; p.put(x, -.5, z, w + .1, 1.5, d + .1, 0x8d8b85, 'panel'); p.hit(x, 2, z + .7, w, 4, d - 1.4); for (const m of [-1, 1]) p.hit(x + m * (w / 2 - .15), 2, f + .7, .3, 4, 1.4);
  p.put(x, 3.4 + (h - 3.4) / 2, z, w, h - 3.4, d, wall, kind); p.put(x, 1.75, z + .72, w, 3.3, d - 1.44, wall, kind); for (const m of [-1, 1]) p.put(x + m * (w / 2 - .18), 1.75, f + .72, .36, 3.3, 1.44, wall, kind);
  p.put(x, .13, f + .7, w - .7, .1, 1.5, 0xb9a58a, 'plank'); p.put(x, 3.36, f + .7, w - .7, .08, 1.5, 0xf4e6c8, 'glow'); p.put(x, 1.75, f + 1.43, w - .8, 3.1, .02, 0xffffff, 'window');
  p.put(x, 1.0, f + .95, w - 1.6, .92, .6, 0x7c5636, 'plank'); p.put(x, 1.49, f + .95, w - 1.5, .06, .72, 0xe8dcc4, 'plank'); p.hit(x, .8, f + .95, w - 1.6, 1.6, .6);
  for (let k = 0, n = Math.floor((w - 2) / .55); k < n; k++) { const u = x - (n - 1) * .275 + k * .55; if (Math.abs(u - x) > .7) p.put(u, 1.62, f + .85, .4, .2, .3, pick([0xe2b46a, 0xb8573a, 0x5f8a4a, 0xf0e6d0, 0x3f6f8c, 0xd98a9a], k + seed), 'enamel'); }
  for (let k = 0, n = Math.round(w / .5); k < n; k++) p.put(x - w / 2 + (k + .5) * w / n, 3.02, f - .62, w / n, .05, 1.4, k % 2 ? 0xf2ece0 : awning, 'sheet', 'box', 0, -.38);
  p.sign(x, 4.05, f - .09, w * .82, .92, PI, letters(ja, en, ink, bg, 0, serif), {bright: 1.05}); p.put(x, 4.05, f - .035, w * .86, 1.04, .07, 0x2b2622, 'detail'); for (const m of [-1, 1]) { p.beam(x + m * w * .3, 4.75, f, x + m * w * .3, 4.9, f - .5, .04, 0x2c2c2c); p.put(x + m * w * .3, 4.82, f - .5, .2, .14, .2, 0xffe0a8, 'glow'); }
  for (const m of [-1, 1]) win(p, x + m * w * .24, Math.min(h - .9, 5.7), f, w * .22, 1.2, 0, {frame: 0x3a2f28});
  for (const m of [-1, 1]) for (const q of [-.12, .28]) { win(p, x + m * w / 2, Math.min(h - .9, 5.5), z + q * d, 1.5, 1.2, m > 0 ? 3 : 1, {frame: 0x3a2f28}); win(p, x + m * w / 2, 1.9, z + q * d, 1.5, 1.3, m > 0 ? 3 : 1, {frame: 0x3a2f28}); }
  if (form === 'gable') gable(p, x, h, z, w, d, w * .3, roof, {across: true, wall, wallKind: kind}); else flat(p, x, h, z, w, d, wall, seed);
  p.light(x, f - 1.5, 8, '#ffd49a', 1.1); p.post(x, .19, f + 1.32 - .02, 0, {id: 'away.' + ja, trade, shop: ja, name, counter: .9, ...(lines ? {line: lines} : {})});
}
/** Offices, flats and hotels: bands of windows, entrance, sign on the parapet. */
export function block(p, x, z, {w = 18, d = 14, floors = 6, wall = 0xcfc8ba, kind = 'panel', seed = 1, ja, en, bg = 0x243240, ink = 0xf4efe4, balcony = false, base = 0x7a736a} = {}) {
  const h = 4 + (floors - 1) * 3.3; p.put(x, h / 2 - .5, z, w, h + 1, d, wall, kind); p.hit(x, h / 2, z, w, h, d); p.put(x, 1.6, z, w + .12, 4.6, d + .12, base, 'stone');
  for (let k = 0; k < floors; k++) for (const [span, side, at] of [[w, 0, -d / 2], [w, 2, d / 2], [d, 1, -w / 2], [d, 3, w / 2]]) {
    const y = k ? 4 + (k - 1) * 3.3 + 1.75 : 2.1, n = Math.max(2, Math.floor(span / 3.1)), e = k ? 0 : .06;
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * span / n; if (!k && side === 0 && Math.abs(u) < 2) continue; if (side % 2) win(p, x + at + Math.sign(at) * e, y, z + u, 1.9, k ? 1.6 : 2.3, side, {bars: 1, sill: false}); else win(p, x + u, y, z + at + Math.sign(at) * e, 1.9, k ? 1.6 : 2.3, side, {bars: 1, sill: false}); }
    if (balcony && k && side % 2 === 0) { const v = z + at + Math.sign(at) * .62; p.put(x, y - 1.55, v, w - 1, .14, 1.2, 0xd8d4ca, 'panel'); p.put(x, y - 1, v + Math.sign(at) * .56, w - 1, .95, .05, 0xffffff, 'pane'); p.put(x, y - .5, v + Math.sign(at) * .56, w - 1, .06, .08, 0x5a6068, 'metal'); }
    if (k) for (const m of [-1, 1]) p.put(x, y - 1.32, z + m * (d / 2 + .03), w + .1, .1, .1, 0xe9e4d8, 'detail');
  }
  const f = z - d / 2; p.put(x, 1.45, f - .1, 3, 2.7, .06, 0xffffff, 'window'); p.put(x, 3.15, f - 1.1, 4.6, .16, 2.2, 0x3b444d, 'metal'); for (const m of [-1, 1]) p.put(x + m * 2.1, 1.55, f - 2, .12, 3.1, .12, 0x3b444d, 'metal'); p.put(x, 3.04, f - 1.1, 3.8, .04, 1.6, 0xfff0d0, 'glow'); p.light(x, f - 2, 9);
  flat(p, x, h, z, w, d, wall, seed); if (ja) { p.sign(x, h + 1.05, f - .2, Math.min(w * .8, 13), 1.6, PI, letters(ja, en, ink, bg), {bright: 1.3, near: 420}); p.put(x, h + 1.05, f - .08, Math.min(w * .8, 13) + .3, 1.9, .16, 0x20262c, 'detail'); }
}
/** Modern street light, neon-tipped as in the city. */
export function mast(p, x, z, h = 6.4, arm = 1.5, turn = 0, glow = 0xffe2b0) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]; p.put(x, h / 2, z, .13, h, .13, 0x39424c, 'metal', 'pipe'); p.put(x, .25, z, .3, .5, .3, 0x39424c, 'metal', 'pipe'); p.beam(x, h - .1, z, x - s * arm, h + .12, z - c * arm, .09, 0x39424c, 'metal'); p.put(x - s * arm, h + .08, z - c * arm, .3, .08, .72, 0x39424c, 'metal', 'box', turn); p.put(x - s * arm * .98, h + .03, z - c * arm * .98, .22, .03, .6, glow, 'glow', 'box', turn); p.hit(x, 1.2, z, .22, 2.4, .22); p.light(x - s * arm, z - c * arm, 13);
}
export function fence(p, x0, z0, x1, z1, {h = 1.05, col = 0xe8e4da, step = 1.8, y0 = 0, y1 = y0, kind = 'plank', rails = 2, block = true} = {}) {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / step)); for (let k = 0; k <= n; k++) { const t = k / n; p.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + h / 2, z0 + (z1 - z0) * t, .11, h, .11, col, kind); }
  for (let r = 0; r < rails; r++) p.beam(x0, y0 + h * (.92 - r * .42), z0, x1, y1 + h * (.92 - r * .42), z1, .07, col, kind, 'box', .1);
  if (block) for (let k = 0, m = Math.max(1, Math.round(l / 2)); k < m; k++) { const t = (k + .5) / m; p.hit(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + .6, z0 + (z1 - z0) * t, Math.abs(x1 - x0) / m + .12, 1.3, Math.abs(z1 - z0) / m + .12); }
}
/** Board about a place: what it is, and why one comes here. */
export function board(p, x, z, title, en, text, yaw = PI, bg = 0x2b4a4a) {
  const s = Math.sin(yaw), c = Math.cos(yaw), key = 'board.' + title; for (const m of [-1, 1]) p.put(x + m * 1.05 * c, .9, z - m * 1.05 * s, .1, 1.8, .1, 0x5b4632, 'plank'); p.put(x, 1.5, z, 2.3, 1.36, .07, 0x3a2f26, 'plank', 'box', yaw); p.put(x, 2.26, z, 2.6, .08, .4, 0x3a2f26, 'plank', 'box', yaw);
  const draw = (g, w, h) => { g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, h); g.fillStyle = '#f5efdf'; g.textAlign = 'left'; g.textBaseline = 'top'; g.font = `700 ${h * .17}px sans-serif`; g.fillText(title, w * .06, h * .1, w * .88); g.font = `500 ${h * .075}px sans-serif`; g.fillText(en, w * .06, h * .31, w * .88); g.fillRect(w * .06, h * .42, w * .88, 2); g.font = `500 ${h * .084}px sans-serif`; let y = h * .49, line = ''; for (const ch of text) { if (g.measureText(line + ch).width > w * .87) { g.fillText(line, w * .06, y); y += h * .125; line = ''; } line += ch; } g.fillText(line, w * .06, y); }; draw.key = key;
  p.sign(x + s * .045, 1.5, z + c * .045, 2.14, 1.22, yaw, draw, {near: 60}); p.hit(x, 1, z, Math.abs(c) * 2.2 + .2, 2, Math.abs(s) * 2.2 + .2);
}
export function lighthouse(p, x, z, h = 24, {col = 0xf2f2ee, band = 0xc8372e, bands = 3, r = 4.2} = {}) {
  p.put(x, .5, z, r * 2.2, 1.4, r * 2.2, 0xb8b4aa, 'stone', 'eight'); p.put(x, h * .42 + .6, z, r * 1.5, h * .84, r * 1.5, col, 'enamel', 'taper'); p.hit(x, 4, z, r * 1.5, 8, r * 1.5);
  for (let k = 0; k < bands; k++) { const t = (k * 2 + 1.5) / (bands * 2 + 1), rr = r * 1.5 * (1 - .28 * t); p.put(x, .6 + h * .84 * t, z, rr + .06, h * .84 / (bands * 2 + 1), rr + .06, band, 'enamel', 'taper'); }
  p.put(x, h * .85 + .7, z, r * 1.35, .3, r * 1.35, 0x4a4f55, 'metal', 'round'); for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI; p.put(x + Math.cos(a) * r * .64, h * .85 + 1.35, z + Math.sin(a) * r * .64, .05, 1.1, .05, 0x4a4f55, 'metal'); } p.put(x, h * .85 + 1.9, z, r * 1.3, .5, r * 1.3, 0x4a4f55, 'metal', 'ring');
  p.put(x, h * .85 + 2.2, z, r * .72, 2.6, r * .72, 0xffffff, 'pane', 'eight'); p.put(x, h * .85 + 2.1, z, .9, 1.6, .9, 0xfff0c0, 'glow', 'eight'); p.put(x, h * .85 + 3.5, z, r * .86, 1.3, r * .86, band, 'sheet', 'cone'); p.put(x, h * .85 + 4.4, z, .1, 1.4, .1, 0x33383e, 'metal', 'pipe'); win(p, x, 1.9, z - r * .77, .9, 2, 0, {bars: 0});
}
/** The turning light of a lighthouse. */
export function beamOf(site, x, y, z, speed = .7) {
  const {T} = site, g = new T.Group(), geo = new T.CylinderGeometry(.35, 7, 170, 20, 1, true).translate(0, -85, 0).rotateX(PI / 2 - .015), m = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {}, vertexShader: 'varying float d; varying vec3 n,v; void main(){ d=length(position); vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float d; varying vec3 n,v; void main(){ float e=pow(abs(dot(normalize(n),normalize(v))),1.6); gl_FragColor=vec4(vec3(1.,.93,.75)*.34*e*exp(-d*.022),1.); }'});
  for (const a of [0, PI]) { const b = new T.Mesh(geo, m); b.rotation.y = a; b.userData.noShadow = true; g.add(b); } g.position.set(x, y, z); site.move(g, (t, dt, night) => { g.visible = night; g.rotation.y = t * speed; });
}
export function boat(p, x, z, {l = 11, col = 0xf0ede4, stripe = 0x2f5f8a, turn = 0, y = 0, squid = false} = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], put = (a, h, b, w, hh, d, cc, k = 'enamel', g, rx = 0, rz = 0, an = 0) => { const [u, v] = at(a, b); p.put(u, y + h, v, w, hh, d, cc, k, g, turn + an, rx, rz); };
  const B = Math.min(3.1, l * .27); put(0, -.55, 0, l, 2.3, B, col, 'enamel', 'hull'); put(0, -.55, 0, l * 1.004, 2.3, B * 1.02, stripe, 'enamel', 'strake');
  put(-l * .08, .86, 0, l * .66, .06, B * .80, 0xa58a66, 'plank'); put(-l * .16, 1.95, 0, l * .24, 1.9, 1.9, 0xf7f5ee); put(-l * .16 + l * .122, 2.3, 0, .03, .7, 1.6, 0xffffff, 'window'); for (const m of [-1, 1]) put(-l * .16, 2.3, m * .96, l * .18, .6, .03, 0xffffff, 'window'); put(-l * .16, 2.96, 0, l * .27, .12, 2.2, stripe); put(-l * .18, 4.1, 0, .1, 2.3, .1, 0xd8d8d4, 'metal', 'pipe');
  for (const m of [-1, 1]) for (let k = 0; k < 5; k++) put(-l * .32 + k * l * .17, 1.4, m * 1.4, .05, .7, .05, 0xc9ccd0, 'metal'); if (squid) for (const m of [-1, 1]) { put(l * .06, 3.1, m * 1.1, l * .7, .05, .05, 0x8c9096, 'metal'); for (let k = 0; k < 9; k++) put(-l * .26 + k * l * .08, 2.95, m * 1.1, .22, .3, .22, 0xeafff8, 'glow', 'ball'); }
}
/** The railway station of a town: platform, waiting express, hall with a clock and a name board. Tracks lie behind it (+z). */
export function station(p, {ja, en, w = 34, d = 13, h = 7, wall = 0xc9b48e, kind = 'plank', roof = 0x3c4650, trim = 0xefe8d8, clock = true, form = 'hall', next = ''} = {}) {
  const f = -d / 2; p.put(0, -.5, 0, w + .4, 1.3, d + .4, 0x8f8b82, 'stone'); p.floor(0, .17, f - 2.2, w + 6, 4.6, 0xa39c8f, 'stone', .3);
  for (const m of [-1, 1]) { const s = (w - 6) / 2; p.put(m * (3 + s / 2), h / 2, 0, s, h, d, wall, kind); p.hit(m * (3 + s / 2), h / 2, 0, s, h, d); for (let k = 0, n = Math.floor(s / 3.4); k < n; k++) { const u = m * (3 + (k + .5) * s / n); win(p, u, 2.5, f, 1.8, 3, 0, {frame: trim, bars: 1}); win(p, u, 2.5, d / 2, 1.8, 3, 2, {frame: trim}); win(p, u, h - 1.1, f, 1.8, .9, 0, {frame: trim, sill: false}); } }
  p.put(0, h - 1.2, 0, 6, 2.4, d, wall, kind); p.put(0, h - 2.45, 0, 6, .1, d, 0xfff2d6, 'glow'); p.floor(0, .18, 0, 6, d, 0xb9ab94, 'in-granite'); for (const m of [-1, 1]) { p.put(m * 2.94, 2.3, 0, .1, 4.6, d, 0x7b5a3c, 'plank'); for (const q of [-1, 0, 1]) { const k = (q + 1) + (m > 0 ? 3 : 0), [a, b, u, v] = [['雪まつり', 'SNOW FESTIVAL', 0x1d4f86, 0xe9f3fa], ['春の' + ja, 'SPRING IN ' + en, 0xc8567a, 0xfbe9ee], ['特急でめぐる十二の街', 'TWELVE TOWNS', 0x1f3a4a, 0xf0c878], ['灯りの夜', 'NIGHT OF LIGHTS', 0x2a2148, 0xffc46a], ['北のごちそう', 'NORTHERN TABLE', 0x8a3a24, 0xf6e6c8], ['秋、' + ja, 'AUTUMN', 0x8a5a1c, 0xf7ecd2]][k]; p.put(m * 2.88, 1.75, q * d * .29, .05, 2.3, 1.72, 0x2b2622, 'detail'); p.sign(m * 2.84, 1.75, q * d * .29, 1.6, 2.18, -m * H, poster(a, b, u, v, k % 3), {near: 40}); } }
  if (form === 'hall') { gable(p, 0, h, 0, w, d, d * .28, roof, {wall, wallKind: kind, over: .9}); gable(p, 0, h - .2, f - .6, 9, 5, 3.4, roof, {across: true, wall, wallKind: kind, over: .5}); p.put(0, h + .2, f - .6, 9, 1.2, 5, wall, kind); if (clock) { p.put(0, h + 1.6, f - 3.16, 1.9, .1, 1.9, 0xf6f2e6, 'glow', 'round', 0, H); p.put(0, h + 1.6, f - 3.14, 2.15, .1, 2.15, 0x3a3f46, 'metal', 'round', 0, H); p.put(0, h + 1.95, f - 3.23, .09, .7, .03, 0x22262b, 'detail'); p.put(.26, h + 1.6, f - 3.23, .52, .08, .03, 0x22262b, 'detail'); } for (const m of [-1, 1]) p.put(m * 4.1, h / 2 - .1, f - 2.7, .5, h - .2, .5, trim, 'plank'); }
  else { p.put(0, h + .35, 0, w + 1.6, .7, d + 2.4, roof, 'metal'); p.put(0, h + .72, 0, w + 1.8, .1, d + 2.6, 0xdfe5e8, 'metal'); p.put(0, h - .02, f - .9, w + 1, .05, .4, 0x8fe8ff, 'neon'); p.put(0, h - 2.3, f - .02, 6.4, 4.4, .05, 0xffffff, 'pane'); }
  p.sign(0, h - .85, f - (form === 'hall' ? 3.2 : .4), 6.6, 1.3, PI, letters(ja + '駅', en + ' STATION', 0xf7f2e4, 0x22384a, 0, true), {bright: 1.25, near: 320}); p.put(0, h - .85, f - (form === 'hall' ? 3.12 : .32), 7, 1.55, .1, 0x2b3a46, 'detail');
  p.post(-1.9, .19, 1.5, 0, {id: 'gate.' + en, role: 'staff', name: '駅員', lines: [`${ja}へようこそ。`, `札幌へ戻るときは、この改札からどうぞ。特急は、お客さまを待ってから出ますよ。`]});
  platform(p, {ja, en, w, d, roof, next});
}
/** Platform, awning and the tracks behind a hall of `w` by `d` metres. */
export function platform(p, {ja, en, w = 34, d = 13, roof = 0x3c4650, next = '札幌'}) {
  const z = d / 2 + 4; p.floor(0, 1.05, z, w + 90, 7, 0xb4afa4, 'stone', 1.6); for (let k = 0; k < 5; k++) p.floor(0, .18 + .175 * (k + 1), d / 2 + .2 + k * .3, 6, .34, 0xa8a294, 'stone', .3); p.put(0, 1.065, z + 2.7, w + 88, .02, .32, 0xe2b93c, 'detail'); for (let k = -4; k <= 4; k++) { const u = k * 9; p.put(u, 3.1, z - 1.6, .24, 4.1, .24, 0x46525c, 'metal'); p.hit(u, 2.4, z - 1.6, .3, 3, .3); p.beam(u, 4.4, z - 1.6, u, 5.1, z + 2.4, .14, 0x46525c, 'metal'); p.put(u + 4.5, 4.92, z + .3, .16, .05, 2.4, 0xfff2d6, 'glow'); } p.put(0, 5.2, z + .3, 82, .16, 6, roof, 'sheet', 'box', 0, -.06); p.light(0, z, 26, '#ffdcae', .8);
  for (const m of [-1, 1]) { p.put(m * 11, 2.35, z - 1.2, 3.4, 1.1, .12, 0xf4f4f0, 'enamel'); p.sign(m * 11, 2.35, z - 1.13, 3.3, 1.02, 0, letters(ja, `${en}　←  ${next}`, 0x1b2a36, 0xf6f6f2, 0), {bright: 1.1}); p.sign(m * 11, 2.35, z - 1.27, 3.3, 1.02, PI, letters(ja, en, 0x1b2a36, 0xf6f6f2, 0), {bright: 1.1}); for (const q of [-1, 1]) p.put(m * 11 + q * 1.5, 1.6, z - 1.2, .1, 1.1, .1, 0x46525c, 'metal'); p.bench(m * 17, 1.05, z - 1.4, 0); }
  for (const r of [0, 1]) for (const g of [-.53, .53]) p.put(0, .2, z + 5.4 + r * 4.6 + g, 420, .16, .08, 0x9aa0a4, 'steel'); p.put(0, -.15, z + 7.6, 430, .5, 10, 0x77726a, 'panel'); for (let k = -120; k < 120; k++) for (const r of [0, 1]) p.put(k * 1.75, .12, z + 5.4 + r * 4.6, .24, .1, 2.1, 0x5d5348, 'plank');
  p.hit(0, 1, z + 3.75, w + 90, 5, .3); fence(p, -210, z + 13.4, 210, z + 13.4, {h: 1.3, col: 0x6a7076, kind: 'metal', step: 3, block: false}); p.hit(0, 1, z + 13.4, 430, 3, .4); for (const m of [-1, 1]) { fence(p, m * (w / 2 + .2), d / 2 + .3, m * 62, d / 2 + .3, {h: 1.3, col: 0x6a7076, kind: 'metal'}); }
  p.platform = [0, z + 5.4];
}
/** Trees along a road. */
export const avenue = (x0, z0, x1, z1, step, species, s = 1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / step); return Array.from({length: n + 1}, (_, k) => ({x: x0 + (x1 - x0) * k / n, z: z0 + (z1 - z0) * k / n, s, deciduous: species !== 'spruce', ...(species ? {species} : {})})); };

/** A shop one can walk into: a house over it, and shelves, counter and clerk inside. Faces -z before `turn`. */
export function store(site, x, z, {turn = 0, y, w = 9, d = 9, h = 7.4, type = 'goods', ja, en, bg = 0x2b3036, fg = 0xf6f1e6, wall = 0xcab79a, kind = 'plank', trim = 0xefe8d8, roof = 0x3f4750, form = 'gable', serif = false, look = 0, awning = null, frames = 0x3a2f28, stone = 0x8d8b85} = {}) {
  const base = y ?? site.land(x, z) + .14, p = site.at(x, z, ja, {turn, y: base, far: 1000}), H1 = 3.42, f = -d / 2, W = w / 2;
  p.floor(0, 0, -.35, w + .5, d + 1.1, stone, 'stone', 1.6);
  for (const m of [-1, 1]) { p.put(m * (W + .1), H1 / 2, 0, .2, H1, d + .2, wall, kind); for (const q of [-.22, .22]) win(p, m * (W + .2), 1.75, q * d, 1.4, 1.5, m > 0 ? 3 : 1, {frame: frames}); }
  p.put(0, H1 / 2, d / 2 + .1, w + .4, H1, .2, wall, kind); p.put(0, (H1 + h) / 2, .02, w + .4, h - H1, d + .24, wall, kind); p.put(0, H1 + .06, f - .16, w + .5, .2, .5, trim, 'detail');
  const n = Math.max(2, Math.round(w / 3)); for (let k = 0; k < n; k++) { const u = (k + .5 - n / 2) * w / n; win(p, u, (H1 + h) / 2 + .1, f - .1, Math.min(1.7, w / n - .7), Math.min(1.7, h - H1 - 1.5), 0, {frame: frames}); win(p, u, (H1 + h) / 2, d / 2 + .2, 1.2, 1.2, 2, {frame: frames}); } for (const m of [-1, 1]) win(p, m * (W + .2), (H1 + h) / 2, 0, 1.4, 1.4, m > 0 ? 3 : 1, {frame: frames});
  if (awning !== null) for (let k = 0, q = Math.round((w - 1) / .46); k < q; k++) p.put(-(w - 1) / 2 + (k + .5) * (w - 1) / q, 2.78, f - .74, (w - 1) / q, .04, 1.2, k % 2 ? 0xf4efe4 : awning, 'sheet', 'box', 0, -.36);
  for (const m of [-1, 1]) { p.beam(m * (W - .9), H1 + .5, f - .1, m * (W - .9), H1 + .55, f - .75, .035, 0x2c2c2c); p.put(m * (W - .9), H1 + .47, f - .75, .2, .16, .2, 0xffe0a8, 'glow', 'ball'); }
  if (form === 'gable') gable(p, 0, h, 0, w + .4, d + .2, w * .36, roof, {across: true, wall, wallKind: kind}); else if (form === 'side') gable(p, 0, h, 0, w + .4, d + .2, d * .3, roof, {wall, wallKind: kind}); else flat(p, 0, h, 0, w + .4, d + .2, wall, w);
  p.light(0, f - 2, 8, '#ffd9a4', 1.1);
  const q = site.at(x, z, ja + ' inside', {turn, y: base, inside: true, near: 28, far: 130, rooms: 64, low: base - 4, high: base + 8});
  unit(q, {x: 0, z: f, y: 0, turn: PI, w, d, h: H1, type, ja, en, bg, fg, look, serif, skin: 'enamel'}); site.room('store.' + ja, ja, x, z, w, d - .3, base - .5, base + 3.4, turn); return p;
}
/** A long warehouse with a passage through the middle and shops on both sides of it. Doors face -z and +z before `turn`. */
export function hall(site, x, z, {turn = 0, y, w = 32, d = 18, h = 7, wall = 0x9a4a36, kind = 'brick', trim = 0xc9bda4, roof = 0x3a3d42, ja, en, bg = 0x2b2420, fg = 0xf4e6c4, frame = 0x2f4a40, units, ivy = false, foot = 1.4} = {}) {
  const base = y ?? site.land(x, z) + .14, p = site.at(x, z, ja, {turn, y: base, far: 1500}), D = 1.9, T1 = 3.5, side = w / 2 - D;
  p.put(0, -foot / 2 - .03, 0, w + .5, foot, d + .5, 0x8f887a, 'stone'); p.floor(0, 0, 0, w, d + .8, 0x8d857a, 'stone', .1);
  for (const s of [-1, 1]) {
    const f = s * d / 2, o = s < 0 ? 0 : 2;
    for (const m of [-1, 1]) { p.put(m * (D + side / 2), h / 2, f - s * .2, side, h, .4, wall, kind); p.hit(m * (D + side / 2), h / 2, f - s * .2, side, h, .4); p.put(m * (D + .16), T1 / 2, f + s * .04, .34, T1, .5, trim, 'stone'); p.put(m * (D + 1.15), 1.75, f + s * .07, 1.5, 3.4, .1, frame, 'plank'); for (const q of [.7, 2.6]) p.put(m * (D + 1.15), q, f + s * .13, 1.5, .1, .03, 0x23262a, 'metal');
      const n = Math.max(1, Math.floor((side - 2.6) / 3.3)); for (let k = 0; k < n; k++) { const u = m * (D + 3.7 + k * (side - 3.4) / n); win(p, u, 2.1, f, 1.3, 2.2, o, {frame}); p.put(u, 3.42, f + s * .06, 1.9, .3, .16, trim, 'stone'); win(p, u, h - 1.35, f, 1.2, 1.3, o, {frame}); p.put(u + m * 1.62, h / 2, f + s * .1, .5, h, .24, wall, kind); } }
    p.put(0, (T1 + h) / 2, f - s * .2, 2 * D, h - T1, .4, wall, kind); p.put(0, T1 + .16, f + s * .05, 2 * D + 1.1, .34, .5, trim, 'stone'); p.put(0, h - 1.5, f + s * .06, 7.6, 1.24, .1, 0x1f1a17, 'detail'); p.sign(0, h - 1.5, f + s * .13, 7.3, 1.06, s < 0 ? PI : 0, letters(ja, en, fg, bg, 0, true), {near: 260, bright: 1.05}); for (const m of [-1, 1]) { p.beam(m * 2.7, h - .7, f, m * 2.7, h - .62, f + s * .7, .04, 0x23262a); p.put(m * 2.7, h - .72, f + s * .7, .26, .18, .26, 0xffd9a0, 'glow', 'ball'); p.put(m * (D + .16), 2.9, f + s * .42, .26, .44, .26, 0xffc878, 'glow', 'eight'); } p.light(0, f + s * 2.6, 12, '#ffc27a', 1.3); for (const m of [-1, 1]) p.light(m * w * .32, f + s * 1.5, 7, '#ffc27a', .6);
  }
  for (const m of [-1, 1]) { p.put(m * (w / 2 - .2), h / 2, 0, .4, h, d - .8, wall, kind); p.hit(m * (w / 2 - .2), h / 2, 0, .4, h, d); for (const q of [-.28, 0, .28]) { win(p, m * w / 2, 2.1, q * d, 1.3, 2.2, m > 0 ? 3 : 1, {frame}); win(p, m * w / 2, h - 1.35, q * d, 1.2, 1.3, m > 0 ? 3 : 1, {frame}); } p.put(m * w / 2, h + d * .14, 0, .1, 1.8, 1.8, trim, 'stone', 'round', 0, 0, H); }
  gable(p, 0, h, 0, w, d, d * .29, roof, {wall, wallKind: kind, over: .45, kind: 'slate', seams: false}); for (const m of [-1, 1]) p.put(m * w * .26, h + d * .29 + .5, 0, 1.2, 1.4, 1.2, 0x6a6d70, 'metal');
  if (ivy) for (let k = 0; k < 60; k++) { const a = Math.abs(Math.sin(k * 7.13)) % 1, b = Math.abs(Math.sin(k * 3.77)) % 1; p.put(-w / 2 + 1 + a * w * .34, .6 + b * (h - 1.2) * (1 - a * .4), -d / 2 - .1, .9 + b * .7, .8 + a * .6, .16, k % 3 ? 0x4a6a34 : 0x5f7d3c, 'summer', 'rock', a * 3); }
  // Inside: brick above the shop fronts, open timber overhead, lamps down the middle.
  const q = site.at(x, z, ja + ' inside', {turn, y: base, inside: true, near: 34, far: 120, rooms: 60, low: base - 4, high: base + 9}), L = d - .8;
  q.put(0, .008, 0, 5.3, .016, L, 0x9a8f80, 'in-paver'); for (const m of [-1, 1]) { q.put(m * 2.72, (3.42 + h) / 2, 0, .12, h - 3.42, L, wall, 'in-brick'); for (let k = 0; k < 4; k++) { const v = -L / 2 + (k + .5) * L / 4; q.put(m * 2.6, h / 2 + 1.72, v, .3, h - 3.5, .3, 0x6e4c34, 'in-plank'); q.beam(m * 2.6, h - 1.4, v, m * 1.2, h - .25, v, .2, 0x6e4c34, 'in-plank'); } for (const s of [-1, 1]) q.put(m * 2.36, h / 2, s * (L / 2 - .02), .75, h, .06, wall, 'in-brick'); } for (const s of [-1, 1]) q.put(0, (T1 + h) / 2, s * (L / 2 - .02), 3.9, h - T1, .06, wall, 'in-brick');
  for (let k = 0; k < 4; k++) { const v = -L / 2 + (k + .5) * L / 4; q.put(0, h - .26, v, 5.4, .3, .28, 0x6e4c34, 'in-plank'); q.prop('pendant', 0, h - .42, v, 0); } q.put(0, h - .04, 0, 5.5, .06, L, 0x8a6544, 'in-plank'); q.prop('planter', -2.05, .01, 0, H, {size: [1.22, 1.3, .48]}); q.prop('bench', 2.0, .01, 0, -H, {size: [2.1, .72, 1.02]});
  units.forEach(([sja, sen, type, sbg], k) => { const m = k % 2 ? 1 : -1, v = (k < 2 ? -1 : 1) * L / 4; unit(q, {x: m * 2.66, z: v, y: 0, turn: -m * H, w: L / 2 - .06, d: w / 2 - 3.1, h: 3.42, type, ja: sja, en: sen, bg: sbg, serif: true, id: undefined}); });
  site.room('hall.' + ja, ja, x, z, w - .6, d - .6, base - .5, base + h, turn); return p;
}
/** Zebra crossing or lane marks, a finger above the road. */
export function crossing(site, x, z, w, l, along = 'x', col = 0xe8e8e4) { (site.marks ??= []).push([x, z, l / 2 + 3]); const p = site.at(x, z, 'Crossing', {near: 90, far: 260}); for (let k = 0, n = Math.round(w / .9); k < n; k++) { const u = (k + .5 - n / 2) * .9, [a, b] = along === 'x' ? [u, 0] : [0, u]; p.put(a, site.land(x + a, z + b) - p.y + .02, b, along === 'x' ? .45 : l, .012, along === 'x' ? l : .45, col, 'detail'); } }
/** A tiled roof with four slopes and a sweep towards the eaves; ridge along the longer side. */
export function hipped(p, x, y, z, w, d, h, col, kind = 'slate', sweep = .35) {
  const {T} = p, long = w >= d, L = Math.max(w, d) / 2, S = Math.min(w, d) / 2, R = Math.max(.05, L - S * .95), n = 6, pos = [], quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e), at = (u, v, hh) => long ? [u, hh, v] : [-v, hh, u];
  const row = k => { const t = k / n; return [L + (R - L) * t, S * (1 - t) + .001, h * (t * (1 - sweep) + sweep * t * t)]; };
  for (let k = 0; k < n; k++) { const [a, b, c] = row(k), [e, f, g] = row(k + 1); for (const m of [1, -1]) { quad(at(-a * m, b * m, c), at(a * m, b * m, c), at(e * m, f * m, g), at(-e * m, f * m, g)); quad(at(a * m, b * m, c), at(a * m, -b * m, c), at(e * m, -f * m, g), at(e * m, f * m, g)); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); p.custom(g, col, kind, x, y, z);
  p.put(x, y - .1, z, w - .1, .22, d - .1, 0x5a4638, 'plank'); p.put(x, y + h + .1, z, long ? 2 * R + .5 : .5, .42, long ? .5 : 2 * R + .5, col, kind); for (const m of [-1, 1]) p.put(x + (long ? m * (R + .1) : 0), y + h + .3, z + (long ? 0 : m * (R + .1)), .34, .7, .34, col, kind);
}
/** Cherry trees: pink in May, green in summer, red in autumn. */
export const CHERRY = {deciduous: true, tint: Object.assign([0xf4b8cc, 0x5f8a4a, 0xc2583a], {glow: [1.25, 1, 1]})}, BIRCH = {deciduous: true, bark: 0xdcdcd6, tint: [0xa8cc7c, 0x7da85a, 0xe2b640]};
/** Strings of small lamps between two points, with a sag. */
export function string(p, a, b, n = 14, sag = .8, col = 0xffd9a0) { const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]; for (let k = 0; k < 8; k++) p.beam(...at(k / 8), ...at((k + 1) / 8), .025, 0x2a2d31, 'detail'); for (let k = 0; k < n; k++) { const [x, y, z] = at((k + .5) / n); p.put(x, y - .09, z, .11, .15, .11, Array.isArray(col) ? col[k % col.length] : col, 'glow', 'ball'); } }
/** A bed of flowers in rows, w by d, seen from spring to autumn: leaves below, heads of several sizes above. */
export function bed(p, x, z, w, d, cols, {y = 0, step = .36, edge = true, h = .42} = {}) {
  if (edge) { p.put(x, y + .1, z, w + .3, .26, d + .3, 0x8f887a, 'stone'); p.put(x, y + .16, z, w, .22, d, 0x4a3a2c, 'body'); } const nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(d / step));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u0 = x - w / 2 + (i + .5) * w / nx, v0 = z - d / 2 + (j + .5) * d / nz, q = Math.abs(Math.sin(u0 * 12.9 + v0 * 78.2) * 43.7) % 1, e = Math.abs(Math.sin(u0 * 39.3 + v0 * 11.1) * 91.3) % 1, u = u0 + (q - .5) * step * .7, v = v0 + (e - .5) * step * .7, col = cols[(Math.floor(j / Math.max(1, Math.round(.7 / step))) + (q > .92 ? 1 : 0)) % cols.length], top = y + .22 + h * (.62 + q * .38);
    p.put(u, y + .18 + h * .22, v, step * 1.25, h * .62, step * 1.25, e > .5 ? 0x44702f : 0x5a863c, 'summer', 'rock', q * 6, e, q); for (const [a, r] of [[q * 6, .24], [q * 6 + 2.2, .30], [q * 6 + 4.1, .20]]) p.put(u + Math.cos(a) * r * step, top - r * .12, v + Math.sin(a) * r * step, step * (.34 + r * .3), step * .20, step * (.34 + r * .3), col, 'summer', 'eight', a, (q - .5) * .7, (e - .5) * .7); }
}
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
/** A dairy barn with a gambrel roof, gable end towards -z, and its silo. */
export function barn(p, x, z, {w = 11, d = 19, wall = 0x9a3a2c, roof = 0x4a5560, silo = true} = {}) {
  const {T} = p, h = 4.2, prof = [[-w / 2 - .5, h - .3], [-w / 2 + 1.5, h + 3.4], [0, h + 5.4], [w / 2 - 1.5, h + 3.4], [w / 2 + .5, h - .3]], shape = new T.Shape([[-w / 2, 0], [-w / 2, h], [-w / 2 + 1.6, h + 3.2], [0, h + 5.15], [w / 2 - 1.6, h + 3.2], [w / 2, h], [w / 2, 0]].map(([a, b]) => new T.Vector2(a, b)));
  p.put(x, .1, z, w + .3, .9, d + .3, 0x9a968c, 'panel'); p.custom(new T.ExtrudeGeometry(shape, {depth: d, bevelEnabled: false}).translate(0, 0, -d / 2), wall, 'plank', x, .3, z); p.hit(x, 3, z, w, 6, d); prof.slice(1).forEach(([b, v], k) => { const [a, u] = prof[k], L = Math.hypot(b - a, v - u); p.put(x + (a + b) / 2, .42 + (u + v) / 2, z, L + .06, .14, d + 1.1, roof, 'sheet', 'box', 0, 0, Math.atan2(v - u, b - a)); });
  for (const s of [-1, 1]) { const f = z + s * (d / 2 + .03); p.put(x, 2, f, 3.4, 3.4, .08, 0xf2eee2, 'plank'); p.put(x, 2, f + s * .02, 3.1, 3.1, .08, wall, 'plank'); for (const m of [-1, 1]) p.put(x + m * .78, 2, f + s * .05, .12, 3.9, .06, 0xf2eee2, 'plank', 'box', 0, 0, m * .46); p.put(x, h + 2.6, f, 1.5, 1.7, .08, 0xf2eee2, 'plank'); p.put(x, h + 2.6, f + s * .03, 1.2, 1.4, .08, 0x33261e, 'plank'); for (const m of [-1, 1]) win(p, x + m * w * .36, 2.2, f, 1, 1.1, s < 0 ? 0 : 2, {frame: 0xf2eee2}); }
  for (const m of [-1, 1]) for (let k = 0; k < 5; k++) win(p, x + m * w / 2, 2.2, z - d * .38 + k * d * .19, 1, .9, m > 0 ? 3 : 1, {frame: 0xf2eee2}); for (const k of [-1, 1]) { p.put(x, h + 6.1, z + k * d * .25, .9, 1, .9, 0xc9ced2, 'metal', 'round'); p.put(x, h + 6.9, z + k * d * .25, 1.2, .6, 1.2, 0xaab0b4, 'metal', 'cone'); }
  if (silo) { const u = x + w / 2 + 2.6; p.solid(u, 5.2, z - d * .25, 3.8, 10.4, 3.8, 0x9a5a44, 'brick', 'round'); for (let k = 0; k < 6; k++) p.put(u, 1.2 + k * 1.7, z - d * .25, 3.88, .1, 3.88, 0x5a4a44, 'metal', 'round'); p.put(u, 10.4, z - d * .25, 4.0, 1.7, 4.0, roof, 'sheet', 'hemi'); }
}
/** A car ferry of `l` metres at the quay, bow towards +x, water line at y = 0. */
export function ferry(p, {l = 96, col = 0xf4f3ee, stripe = 0x1f4f8a, name = '', en = ''} = {}) {
  const {T} = p, B = l * .17, box = (x, y, w, d, h, c = col, r = 2.4) => p.custom(slab(T, w, d, h, Math.min(r, d * .3), .12), c, 'enamel', x, y, 0), row = (x0, x1, y, z, w = 1.3, h = .9, gap = 2.2) => { for (let x = x0; x < x1; x += gap) for (const m of [-1, 1]) p.put(x, y, m * z, w, h, .06, 0xffffff, 'window'); };
  p.put(0, -2.4, 0, l, 8.6, B, col, 'enamel', 'hull'); p.put(0, -2.4, 0, l * 1.002, 8.6, B * 1.012, stripe, 'enamel', 'strake'); p.put(0, -2.5, 0, l * .97, 3.0, B * .95, 0x8a2f2a, 'enamel', 'hull'); p.hit(0, 2, 0, l, 9, B);
  box(-l * .06, 5.6, l * .74, B * .92, 2.9); box(-l * .05, 8.6, l * .66, B * .84, 2.7); box(-l * .03, 11.4, l * .52, B * .74, 2.5); box(l * .20, 14.0, l * .09, B * .86, 2.6, col, 1.2); for (const [y, w, d] of [[8.5, .76, .96], [11.3, .68, .88], [13.9, .54, .78]]) p.custom(slab(T, l * w, B * d, .16, 2.4), 0xd3d6d4, 'enamel', -l * .05, y, 0);
  row(-l * .40, l * .28, 7.2, B * .462); row(-l * .36, l * .26, 10.1, B * .422, 1.5, 1.1); row(-l * .27, l * .20, 12.7, B * .372, 1.5, 1.0); for (let k = 0; k < 9; k++) p.put(l * .247, 15.5, -B * .34 + k * B * .085, .08, 1.1, B * .07, 0xffffff, 'window'); for (const m of [-1, 1]) for (let k = 0; k < 6; k++) p.put(-l * .24 + k * 5.4, 9.9, m * B * .50, 3.6, 1.5, 1.5, 0xe8702a, 'enamel', 'ball');
  p.put(-l * .22, 17.0, 0, 5.6, 6.6, 3.8, stripe, 'enamel', 'taper'); p.put(-l * .22, 18.6, 0, 5.2, 1.0, 3.9, 0xf4f3ee, 'enamel'); p.put(-l * .22, 20.4, 0, 3.0, .5, 2.0, 0x2a2c30, 'metal'); p.put(l * .17, 19.4, 0, .3, 5.6, .3, 0xe8e8e4, 'metal', 'pipe'); p.put(l * .17, 20.4, 0, .2, .2, 4.6, 0xe8e8e4, 'metal'); p.put(l * .17, 21.8, 0, 2.6, .2, .3, 0xffffff, 'enamel'); for (const m of [-1, 1]) { p.put(l * .36, 6.4, m * B * .27, .07, .07, l * .001, 0xffffff, 'metal'); p.sign(-l * .02, 3.7, m * (B * .506), l * .24, 2.1, m > 0 ? 0 : PI, letters(name, en, 0x1f3f6a, col, 0), {near: 500}); }
  for (let k = 0; k < 18; k++) { const x = -l * .40 + k * l * .038; for (const m of [-1, 1]) p.put(x, 9.1, m * B * .45, .06, 1.0, .06, 0xe8e8e4, 'metal'); } for (const m of [-1, 1]) for (const y of [9.1, 9.6]) p.put(-l * .08, y, m * B * .45, l * .66, .05, .05, 0xe8e8e4, 'metal'); for (let k = 0; k < 8; k++) for (const m of [-1, 1]) p.light(-l * .36 + k * l * .1, m * (B * .5 + 2), 9, '#ffe2b8', .9);
}

/** A stone foot bath under a timber roof, 17 by 13 m. One sits on the south bench and faces the water. */
export function footbath(site, bx, bz, {y, water = 0xbfd6d2, roof = 0x33475a, text = ['足湯', 'Foot bath', ''], keeper = [], id = 'bath', open = false} = {}) {
  const {T} = site, p = site.at(bx, bz, 'Foot bath', {y, far: 1000}), W = 0x5c4430, S = 0x8f887a, H = PI / 2; p.floor(0, .12, 0, 17, 13, 0xa9a090, 'stone', .3);
  for (const [x, z, w, d] of [[0, -3, 12, 1.1], [0, 3, 12, 1.1], [-5.6, 0, 1.0, 5], [5.6, 0, 1.0, 5]]) { p.put(x, .34, z, w, .56, d, S, 'in-stone'); p.put(x, .64, z, w, .08, d, 0xb08a5c, 'in-plank'); p.hit(x, .4, z, w, .7, d); }
  const milk = new T.Mesh(new T.PlaneGeometry(10.4, 5.1).rotateX(-H), new T.MeshStandardMaterial({color: water, roughness: .12, transparent: true, opacity: .93})); milk.position.set(bx, y + .46, bz); site.move(milk, (t, dt, night) => { milk.material.emissive.set(0xffd9a4); milk.material.emissiveIntensity = night ? .16 : 0; milk.position.y = y + .46 + Math.sin(t * 1.3) * .004; });
  for (const a of [-7.4, 0, 7.4]) for (const b of [-5, 5]) { p.solid(a, 2, b, .34, 4, .34, W, 'plank'); p.beam(a, 3.2, b, a + (a ? -Math.sign(a) : 0) * 1.1, 4, b, .16, W, 'plank'); } for (const b of [-5, 5]) p.put(0, 4.0, b, 16, .3, .3, W, 'plank');
  if (open) { for (let k = 0; k <= 16; k++) p.put(-8 + k, 4.24, 0, .12, .2, 12.4, W, 'plank'); for (let k = 0; k < 9; k++) p.put(0, 4.42, -5.6 + k * 1.4, 17, .08, .1, 0x7a5f42, 'plank'); } else gable(p, 0, 4.1, 0, 17, 13, 3.2, roof, {wall: W});
  for (const a of [-4, 4]) { p.put(a, 3.3, 0, .5, .6, .5, 0xffd9a4, 'glow', 'eight'); p.put(a, 3.62, 0, .66, .08, .66, W, 'plank'); p.beam(a, 3.65, 0, a, open ? 4.2 : 4.8, 0, .04, 0x2a2826, 'metal'); p.light(a, 0, 10, '#ffcf94', 1.2); }
  for (const [x, z, r] of [[-6.6, -4, 1.4], [6.8, 4.2, 1.7], [-6.9, 4.4, 1.2]]) p.put(x, .3, z, r, r * .7, r, 0x77726a, 'in-stone', 'rock', x); p.put(-4.6, 1.0, -1.9, .5, 1.1, .5, 0x77726a, 'in-stone', 'rock', 2); p.beam(-4.6, 1.35, -1.9, -3.7, 1.1, -1.4, .14, 0xb08a5c, 'in-plank'); p.beam(-3.72, 1.1, -1.42, -3.6, .5, -1.32, .07, 0xd8e6e6, 'in-glass');
  board(p, -10.6, 3, ...text, H, 0x3a5a6a); steam(site, [[bx - 3, y + .5, bz, .9], [bx + 1, y + .5, bz + .8, 1.0], [bx + 3.6, y + .5, bz - .6, .8]], {n: 10, rise: 3.4, opacity: .10}); if (keeper.length) p.post(8.6, .12, 1.6, 2, {id, role: 'staff', name: '湯守', lines: keeper}); return p;
}
/** The act that belongs to a foot bath: sit down, feet in, fully dressed. lines(season, night) → what one says. */
export const soak = (bx, bz, y, lines, note) => ({x: bx, z: bz + 4.6, r: 5, label: '足湯につかる', async run({life, host, ui, foley, x}) {
  const {state: me} = host, was = [me.x, me.y, me.z], {season, night} = host.env(); await ui.fade(true); Object.assign(me, {x: x + bx + 1.2, y: y + .30, z: bz + 2.75, vy: 0}); host.facing = 0; life.act.sit = true; life.act.drop = .36 / 1.105;
  life.shot = {from: [x + bx - 2.2, y + 1.7, bz - 1.5], to: [x + bx + 1.1, y + 1.0, bz + 2.6], fov: 48, cut: true}; await life.wait(.5); await ui.fade(false); foley.good(); await life.wait(2.6); life.shot = {from: [x + bx + 3.6, y + 1.9, bz + 5.4], to: [x + bx - .6, y + .9, bz - 3], fov: 54, cut: true}; await life.wait(1.8); await ui.talk({name: 'わたし', lines: lines(season, night)}); await life.wait(1);
  life.env().note(note, '景色'); await ui.fade(true); [me.x, me.y, me.z] = was; life.act.sit = false; life.shot = null; host.cut(); await life.wait(.25); await ui.fade(false);
}});

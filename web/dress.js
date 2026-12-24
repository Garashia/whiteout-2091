// Relief geometry for the procedural blocks: roofscapes, balconies, fins,
// canopies, signs, parked cars and corner gardens. The caller owns the batches.
import {loadParts} from './models.js';
import {reflectSky} from './surfaces.js';
import {STYLE} from './map.js';
import {PATTERN as P, gridOf, skinOf, seedOf} from './facade.js';

const CONCRETE = 0x8b919a, STEEL = 0x56616f, IRON = 0x2b323d, PALE = 0xc6cbd0;

export function shade(hex, k) {
  const f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return f(hex >> 16) << 16 | f(hex >> 8 & 255) << 8 | f(hex & 255);
}
export function mix(a, b, t) {
  const f = s => Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t);
  return f(16) << 16 | f(8) << 8 | f(0);
}

// lod: 0 street detail, 1 skyline detail, 2 silhouette only.
export function dressBuilding(b, lod, kit) {
  const {trim, dome, ring, block, wedge, sign, night, signage} = kit;
  const {x, z, w, d, h} = b, y0 = b.y0 || 0, top = y0 + h;
  const {pattern, color} = skinOf(b);
  const {shop, storey, floors} = gridOf(b);
  const r = n => seedOf(x, z, n + 10);
  const accent = night ? b.accent : mix(b.accent, 0x7f8b99, .72);
  const light = shade(color, 1.12), dark = shade(color, .62);
  const rim = (y, hh, over, col, t = .32) => {
    for (const s of [-1, 1]) {
      trim(x + s * (w / 2 + over / 2 - t / 2), y, z, t, hh, d + over, col);
      trim(x, y, z + s * (d / 2 + over / 2 - t / 2), w + over, hh, t, col);
    }
  };

  // -- Roof edge and rooftop plant -------------------------------------------
  if (lod < 2) {
    rim(top + .32, .74, .24, dark);
    const infill = b.infill;
    const px = x + (r(1) - .5) * w * .34, pz = z + (r(2) - .5) * d * .34;
    if (infill || !['stepped', 'slant'].includes(b.roofType)) {
      const pw = infill ? Math.min(4.2, w * .42) : w * (.30 + .14 * r(3));
      const pd = infill ? Math.min(5, d * .32) : d * (.30 + .14 * r(4));
      const ph = infill ? 3 : 5.4;
      trim(px, top + ph / 2, pz, pw, ph, pd, shade(color, .84));
      trim(px, top + ph + .12, pz, pw + .3, .24, pd + .3, dark);
      if (!infill) {
        for (let k = 0; k < 6; k++) trim(px, top + 1 + k * .62, pz, pw + .1, .12, pd + .1, STEEL);
      } else if (r(5) > .45) {
        // Water tank on its frame.
        dome(px, top + ph + 1.35, pz, .92, 1.6, .92, PALE);
        for (const [a, c] of [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]) trim(px + a, top + ph + .4, pz + c, .09, .7, .09, IRON);
      }
    }
    const units = infill ? 1 + Math.floor(r(6) * 3) : 4 + Math.floor(r(6) * 5);
    if (b.roofType !== 'slant') for (let k = 0; k < units; k++) {
      const ux = x + (r(20 + k) - .5) * (w - 4), uz = z + (r(40 + k) - .5) * (d - 4);
      if (!infill && Math.abs(ux - px) < w * .26 && Math.abs(uz - pz) < d * .26) continue;
      if (r(60 + k) > .6 && !infill) {
        dome(ux, top + 1.2, uz, 1.35, 2.1, 1.35, PALE);
        dome(ux, top + 2.35, uz, .95, .24, .95, IRON);
      } else {
        trim(ux, top + .82, uz, 1.5 + r(80 + k), 1.25, 1.1, 0xa9b0b7);
        if (lod === 0) trim(ux, top + .82, uz, 1.0, .8, 1.16, STEEL);
      }
    }
    if (!infill && r(7) > .35) trim(x - w * .32, top + .7, z, .7, .5, d * .72, 0x98a1aa);
    if (r(8) > .72) {
      trim(x + w * .36, top + 3, z + d * .36, .12, 6, .12, STEEL);
      trim(x + w * .36, top + 4.7, z + d * .36, 1.3, .07, .07, STEEL);
      trim(x + w * .36, top + 5.4, z + d * .36, .9, .07, .07, STEEL);
    }
  }

  // -- Crowns -----------------------------------------------------------------
  const skin = {style: b.style, skin: b.skin};
  if (b.roofType === 'stepped') {
    const a = Math.max(8, h * .085), c = Math.max(6, h * .055);
    block(x, top + a / 2, z, w * .76, a, d * .76, skin);
    block(x + w * .05, top + a + c / 2, z - d * .04, w * .46, c, d * .46, skin);
    trim(x, top + a + .2, z, w * .78, .4, d * .78, dark);
    trim(x + w * .05, top + a + c + .2, z - d * .04, w * .48, .4, d * .48, accent);
  } else if (b.roofType === 'spire') {
    const sx = x + w * .15, sz = z - d * .15, a = Math.max(6.8, h * .07);
    block(sx, top + a / 2, sz, w * .44, a, d * .44, skin);
    trim(sx, top + a + .25, sz, w * .46, .5, d * .46, dark);
    trim(sx, top + a + 6, sz, 1.1, 12, 1.1, PALE);
    trim(sx, top + a + 16, sz, .55, 9, .55, PALE);
    trim(sx, top + a + 23, sz, .22, 6, .22, PALE);
    for (const k of [3, 7, 11]) trim(sx, top + a + k, sz, 2.6, .12, 2.6, STEEL);
    trim(sx, top + a + 26.2, sz, .7, .7, .7, 0xff3344);
  } else if (b.roofType === 'mast') {
    // Red and white microwave tower: four legs, girts and cross bracing.
    for (let k = 0; k < 7; k++) {
      const lo = 3.1 - k * .36, hi = 3.1 - (k + 1) * .36, y = top + 1 + k * 5.4;
      const col = k % 2 ? 0xe9edf0 : 0xc8402f;
      if (lod > 1) { trim(x, y + 2.7, z, lo * 1.3, 5.4, lo * 1.3, col); continue; }
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) trim(x + a * (lo + hi) / 2, y + 2.7, z + c * (lo + hi) / 2, .34, 5.5, .34, col);
      for (const s of [-1, 1]) {
        trim(x, y, z + s * lo, lo * 2, .22, .22, col);
        trim(x + s * lo, y, z, .22, .22, lo * 2, col);
        const len = Math.hypot(lo * 2, 5.4), a = Math.atan2(5.4, lo * 2);
        for (const q of [-1, 1]) {
          trim(x, y + 2.7, z + s * (lo + hi) / 2, len, .16, .16, col, 0, 0, q * a);
          trim(x + s * (lo + hi) / 2, y + 2.7, z, .16, .16, len, col, q * a, 0, 0);
        }
      }
      if (k === 2 || k === 4) for (const s of [-1, 1]) dome(x + s * (lo + .8), y + 2, z, .9, .9, .9, PALE);
    }
    trim(x, top + 42, z, .32, 8, .32, 0xe9edf0);
    trim(x, top + 46.4, z, .6, .6, .6, 0xff3344);
  } else if (b.roofType === 'holoRing') {
    dome(x, top + 3.2, z, w * .28, 6.4, d * .28, shade(color, .9));
    dome(x, top + 6.7, z, w * .30, .6, d * .30, dark);
    ring(x, top + 9.4, z, w * .40, accent);
    ring(x, top + 12.6, z, w * .27, night ? 0xff4496 : 0x9c7f92);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + .3;
      trim(x + Math.sin(a) * w * .335, top + 8, z + Math.cos(a) * w * .335, .28, 8.6, .28, PALE, Math.cos(a) * .22, 0, -Math.sin(a) * .22);
    }
  } else if (b.roofType === 'slant') {
    wedge(x, top + 5.2, z, w, 10.4, d, color, r(9) > .5 ? 0 : Math.PI);
    trim(x, top + .12, z, w + .5, .24, d + .5, accent);
  } else if (b.roofType === 'helipad') {
    const q = Math.min(w, d) * .30;
    dome(x, top + 6.2, z, q, .5, q, STEEL);
    dome(x, top + 6.5, z, q * .9, .1, q * .9, 0x5f7480);
    for (const s of [-1, 1]) trim(x + s * 1.5, top + 6.6, z, .5, .08, 4.6, 0xf1f3f3);
    trim(x, top + 6.6, z, 3, .08, .5, 0xf1f3f3);
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) trim(x + a * q * .55, top + 3, z + c * q * .55, .4, 6.4, .4, STEEL);
    ring(x, top + 6.6, z, q * .97, night ? 0x9ff5b8 : 0x8a9aa0);
  }
  if (lod > 1) return;

  // -- Elevation relief ---------------------------------------------------------
  const base = y0 + shop;
  if (y0 < .6) {
    trim(x, .13, z, w + .4, .26, d + .4, 0x6f757c);
    if (shop && h > 6) {
      trim(x, base - .06, z, w + .34, .34, d + .34, dark);
      if (!b.infill) trim(x, base + .16, z, w + .4, .09, d + .4, accent);
    }
  } else trim(x, y0 + .2, z, w + .4, .4, d + .4, dark);
  if (pattern === P.RIBBON && (lod === 0 || h < 60)) {
    for (let k = 0; k < floors; k++) trim(x, base + (k + .27) * storey, z, w + .42, .16, d + .42, light);
  } else if (pattern === P.CURTAIN) {
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) trim(x + a * w / 2, base + (h - shop) / 2, z + c * d / 2, .42, h - shop, .42, light);
    for (let k = 9; k < floors; k += 10) trim(x, base + k * storey, z, w + .3, .7, d + .3, dark);
  } else if (pattern === P.PUNCHED) {
    trim(x, top - .7, z, w + .7, .34, d + .7, light);
    for (let k = 3; k < floors; k += 3) trim(x, base + k * storey + .1, z, w + .3, .2, d + .3, light);
  }
  if (lod > 0) return;

  const faces = [];
  const open = b.open || {n: 1, s: 1, e: 1, w: 1};
  if (open.s) faces.push([0, 1]);
  if (open.n) faces.push([0, -1]);
  if (open.e) faces.push([1, 0]);
  if (open.w) faces.push([-1, 0]);
  // Place a box on a face: a along it, out from it.
  const on = ([fx, fz], a, y, out, along, hh, thick, col) => fx
    ? trim(x + fx * (w / 2 + out), y, z + a, thick, hh, along, col)
    : trim(x + a, y, z + fz * (d / 2 + out), along, hh, thick, col);
  const all = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  if (pattern === P.FINS) for (const f of all) {
    const W = f[0] ? d : w, bays = Math.max(1, Math.round((W - .6) / 1.6)), step = bays > 22 ? 2 : 1;
    for (let k = 0; k <= bays; k += step) on(f, -W / 2 + .3 + k * (W - .6) / bays, base + (h - shop) / 2, .24, .3, h - shop - .4, .5, light);
  }
  if (pattern === P.MEGAFRAME) for (const f of all) {
    const W = f[0] ? d : w, bays = Math.max(1, Math.round((W - 1.4) / 3.9));
    for (let k = 0; k <= bays; k += 2) on(f, -W / 2 + .7 + k * (W - 1.4) / bays, base + (h - shop) / 2, .2, .72, h - shop, .44, light);
    for (let k = 0; k <= floors; k += 2) on(f, 0, base + k * storey + .1, .18, W, .5, .4, light);
  }
  if (pattern === P.BALCONY) for (const f of (d > w ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]])) {
    const W = f[0] ? d : w, units = Math.max(1, Math.round((W - 1.4) / 5.8));
    for (let k = 0; k < floors; k++) {
      const y = base + k * storey;
      on(f, 0, y + .02, .56, W - 1.2, .15, 1.12, PALE);
      on(f, 0, y + .56, 1.1, W - 1.2, .95, .07, k % 2 ? light : shade(color, .92));
    }
    for (let k = 0; k <= units; k++) on(f, -W / 2 + .7 + k * (W - 1.4) / units, base + (h - shop) / 2, .54, .1, floors * storey, 1.06, shade(color, .86));
  }
  if (pattern === P.DIAGRID) for (const f of all) {
    const W = f[0] ? d : w, HH = h - shop - 1.2;
    for (const s of [-1, 1]) for (let k = -12; k < 16; k++) {
      // u/11 + s*v/15.8 = k + .5, clipped to the face.
      const u = v => 11 * (k + .5 - s * v / 15.8), v = q => (k + .5 - q / 11) * s * 15.8;
      const ends = [];
      for (const q of [0, HH]) if (u(q) >= 0 && u(q) <= W) ends.push([u(q), q]);
      for (const q of [0, W]) if (v(q) > 0 && v(q) < HH) ends.push([q, v(q)]);
      if (ends.length < 2) continue;
      const [[a, c], [e, g]] = ends, len = Math.hypot(e - a, g - c);
      if (len < 3) continue;
      const mid = (a + e) / 2 - W / 2, y = base + (c + g) / 2, tilt = Math.atan2(g - c, e - a);
      if (f[0]) trim(x + f[0] * (w / 2 + .12), y, z + mid, .42, .62, len, light, -tilt, 0, 0);
      else trim(x + mid, y, z + f[1] * (d / 2 + .12), len, .62, .42, light, 0, 0, tilt);
    }
  }
  if (pattern === P.PLANT) {
    for (const f of faces) {
      const W = f[0] ? d : w;
      for (let k = 0; k < 3; k++) on(f, -W * .38 + k * 1.1, h / 2, .4, .34, h - 1, .34, k === 1 ? 0xb8863e : PALE);
      on(f, W * .12, 2.1, .1, Math.min(5.4, W * .3), 4.2, .2, STEEL);
      on(f, W * .12, 4.5, .8, Math.min(6.4, W * .36), .16, 1.6, IRON);
    }
  }
  // Entrances: canopy, posts and a lit soffit on the main street face.
  const front = faces[Math.floor(r(11) * faces.length)];
  if (front && y0 < .6 && !b.infill) {
    const W = front[0] ? d : w, cw = Math.min(9, W * .3);
    on(front, 0, 4.1, 1.5, cw, .28, 3, STEEL);
    on(front, 0, 3.94, 1.5, cw - .5, .05, 2.5, night ? 0xffd9a0 : 0xe7dfd0);
    for (const s of [-1, 1]) on(front, s * (cw / 2 - .4), 2, 2.6, .2, 4, .2, STEEL);
  }
  if (b.infill && b.front) {
    const f = {n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0]}[b.front];
    const W = f[0] ? d : w;
    on(f, 0, shop - .55, .55, W - .8, .12, 1.1, r(12) > .5 ? 0x3a4350 : shade(color, .7));
    // Drain pipes and meters keep narrow facades from reading as flat cards.
    on(f, W / 2 - .3, h / 2, .1, .13, h - .6, .13, PALE);
    if (signage && h > 14 && r(13) > (signage > 1 ? .12 : .55)) {
      const sh = Math.min(h - shop - 1.5, 6 + r(14) * 9), side = r(15) > .5 ? 1 : -1;
      const a = side * (W / 2 - .75), y = shop + .8 + sh / 2;
      const sx = x + (f[0] ? f[0] * (w / 2 + .85) : a), sz = z + (f[0] ? a : f[1] * (d / 2 + .85));
      sign(sx, y, sz, 1.35, sh, .3, f[0] ? 0 : Math.PI / 2, 'blade', r(16));
      for (const q of [-.36, .36]) on(f, a, y + q * sh, .3, .1, .1, .6, IRON);
    }
  }
  // Rooftop hoardings only where the district guidelines allow them.
  if (signage > 1 && h < 74 && b.roofType === 'flat' && r(17) > .45) {
    const f = faces[0] || [0, 1], W = Math.min(14, (f[0] ? d : w) - 2), sh = W * .36;
    const bx = x + f[0] * (w / 2 - 1.1), bz = z + f[1] * (d / 2 - 1.1);
    sign(bx, top + 2.4 + sh / 2, bz, W, sh, .5, f[0] ? f[0] * Math.PI / 2 : f[1] > 0 ? 0 : Math.PI, 'board', r(18));
    for (let k = -2; k <= 2; k++) trim(bx + (f[0] ? -.5 : k * W / 4.6), top + 1.2 + sh / 2, bz + (f[0] ? k * W / 4.6 : -.5 * f[1]), .14, sh + 2.4, .14, IRON);
  }
}

// Corner gardens, parking and yards at the scale of a whole block.
export function dressCell(cell, kit) {
  const {trim, dome, car, winter, night} = kit;
  for (const lot of cell.lots || []) {
    trim(lot.x, .02, lot.z, lot.w, .05, lot.d, 0x4b515a);
    const along = lot.side === 'e' || lot.side === 'w';
    const span = along ? lot.d : lot.w, deep = along ? lot.w : lot.d;
    const n = Math.floor((span - 1) / 2.7);
    for (let k = 0; k <= n; k++) {
      const a = (k - n / 2) * 2.7;
      trim(lot.x + (along ? 0 : a), .05, lot.z + (along ? a : 0), along ? deep - 1 : .1, .02, along ? .1 : deep - 1, 0xc9cdd0);
    }
    if (winter) {
      const s = lot.seed > .5 ? 1 : -1;
      dome(lot.x + s * (lot.w / 2 - 1.2), .55, lot.z + lot.d / 2 - 1.2, 1.5, 1.2, 1.4, 0xdbe6f0);
    }
    if (lot.side !== 'yard') {
      // Pay station.
      const px = lot.x + lot.w / 2 - .5, pz = lot.z - lot.d / 2 + .5;
      trim(px, 1.5, pz, .12, 3, .12, 0x2b323d);
      trim(px, 2.7, pz, .9, .9, .14, night ? 0xffd34d : 0xd9b030);
      trim(px, .7, pz + .5, .5, 1.4, .4, 0xd9b030);
    }
  }
  for (const c of cell.cars || []) car(c, kit.near);
  const g = cell.garden;
  if (g) {
    trim(g.x, .03, g.z, g.w, .06, g.d, 0x8d8880);
    for (const s of [-1, 1]) {
      trim(g.x + s * (g.w / 2 - 2.4), .28, g.z, 3, .52, g.d * .62, 0x9a958c);
      trim(g.x + s * (g.w / 2 - 2.4), .56, g.z, 2.6, .12, g.d * .60, winter ? 0xdfe8ef : 0x4f7a4c);
      trim(g.x + s * 5.2, .44, g.z + 3, .6, .1, 4.4, 0x8a5c3d);
      for (const q of [1.2, 4.8]) trim(g.x + s * 5.2, .2, g.z + q, .5, .4, .2, 0x2b323d);
    }
    dome(g.x, .2, g.z - 6, 3.2, .4, 3.2, 0x9a958c);
    dome(g.x, 1.9, g.z - 6, .8, 3, .8, 0x6c7680);
  }
}

// Fictional tenants. Vertical blades on the left, wide boards on the right.
const BLADES = [
  ['炉ばた雪灯', '#b7311f', '#fff3d8'], ['純喫茶極光', '#143a4a', '#9ff0e4'], ['酒場北極星', '#f0e6cf', '#7c1d1a'], ['麺処六花', '#d9a11e', '#33180d'],
  ['カラオケ白夜', '#5a1f57', '#ffd3f0'], ['旅の宿薄野', '#17213c', '#ffe3a1'], ['羊肉ひつじ雲', '#f5efe0', '#1c1c22'], ['氷見の湯', '#1d5c8c', '#ffffff'],
  ['占い銀河', '#2a1c4a', '#ffd873'], ['BAR零度', '#0d1118', '#7fe6ff'], ['古書凍蝶', '#5e3b26', '#ffeccc'], ['鮨すが漏れ', '#f7f3e8', '#1f3a5a'],
  ['映像館白樺', '#e8e8e4', '#b02a2a'], ['ダンス円舞', '#c02a5c', '#fff'], ['歯科ミネ', '#eaf3f4', '#13706c'], ['将棋道場', '#28402f', '#f1e4be']
];
const BOARDS = [
  ['北都麦酒', 'SINCE 1876', '#12243f', '#ffd36b'], ['極光電機', 'AURORA ELECTRIC', '#e9edf0', '#c0232b'], ['白樺製菓', '雪どけショコラ', '#5b1f2c', '#ffe6d4'], ['石狩観光', '流氷と花の旅', '#16627d', '#f4fbff'],
  ['藻岩索道', '夜景まで五分', '#1a1e3c', '#ffe9a8'], ['吹雪放送', 'WHITEOUT 91.2', '#c83c1e', '#fff6e2'], ['北海蟹市場', '朝六時から', '#f3ead6', '#b3271e'], ['十勝乳業', '冬の牛乳', '#e8f1f6', '#1c4f8a']
];
export function createSigns(T, scene, capacity = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  BLADES.forEach(([text, back, ink], k) => {
    const x = (k % 8) * 128, y = k < 8 ? 0 : 512;
    c.fillStyle = back; c.fillRect(x, y, 128, 512);
    c.strokeStyle = ink; c.lineWidth = 4; c.globalAlpha = .7; c.strokeRect(x + 9, y + 9, 110, 494); c.globalAlpha = 1;
    c.fillStyle = ink;
    const marks = /^BAR/.test(text) ? ['BAR', '零', '度'] : [...text];
    const size = Math.min(92, 440 / marks.length);
    marks.forEach((m, n) => {
      c.font = `900 ${m.length > 1 ? 44 : size}px "Hiragino Sans","Noto Sans CJK JP","Yu Gothic",sans-serif`;
      c.fillText(m === 'ー' ? '｜' : m, x + 64, y + 256 + (n - (marks.length - 1) / 2) * 440 / marks.length);
    });
  });
  BOARDS.forEach(([text, sub, back, ink], k) => {
    const x = 1024 + (k % 2) * 512, y = Math.floor(k / 2) * 256;
    c.fillStyle = back; c.fillRect(x, y, 512, 256);
    c.fillStyle = ink;
    c.font = '900 98px "Hiragino Sans","Noto Sans CJK JP","Yu Gothic",sans-serif';
    c.fillText(text, x + 256, y + 104, 470);
    c.font = '700 40px "Hiragino Sans","Noto Sans CJK JP","Yu Gothic",sans-serif';
    c.fillText(sub, x + 256, y + 200, 470);
    c.fillRect(x + 40, y + 168, 432, 4);
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const power = {value: 1};
  const material = new T.MeshBasicMaterial({map});
  material.onBeforeCompile = s => {
    s.uniforms.signPower = power;
    s.vertexShader = 'attribute vec4 tile;\nvarying float vSignFace;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vSignFace = abs(normal.z);
      vMapUv = tile.xy + uv * tile.zw;`);
    s.fragmentShader = 'uniform float signPower;\nvarying float vSignFace;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = mix(vec3(.05, .06, .075), diffuseColor.rgb * signPower, step(.5, vSignFace));`);
  };
  const geometry = new T.BoxGeometry();
  const tile = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  geometry.setAttribute('tile', tile);
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.name = 'District signs'; mesh.count = 0; mesh.frustumCulled = false;
  scene.add(mesh);
  const unit = new T.Object3D();
  return {
    start(night) { mesh.count = 0; power.value = night ? 1.12 : .74; },
    add(x, y, z, w, h, t, angle, kind, seed) {
      if (mesh.count >= capacity) return;
      unit.position.set(x, y, z); unit.rotation.set(0, angle, 0); unit.scale.set(w, h, t); unit.updateMatrix();
      const k = Math.floor(seed * (kind === 'blade' ? 16 : 8));
      if (kind === 'blade') tile.setXYZW(mesh.count, (k % 8) / 16, k < 8 ? .5 : 0, 1 / 16, .5);
      else tile.setXYZW(mesh.count, .5 + (k % 2) * .25, .75 - Math.floor(k / 2) * .25, .25, .25);
      mesh.setMatrixAt(mesh.count++, unit.matrix);
    },
    end() { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; tile.needsUpdate = true; }
  };
}

// One merged car: body, cabin, wheels and lamps. The body takes the tint.
export function createCars(T, scene, dressMaterial, capacity = 900) {
  const position = [], normal = [], color = [], index = [];
  const part = (x, y, z, w, h, d, tint, taper = 1) => {
    const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, base = position.length / 3;
    for (let k = 0; k < p.count; k++) {
      const s = p.getY(k) > 0 ? taper : 1;
      position.push(p.getX(k) * (s + 1) / 2 + x, p.getY(k) + y, p.getZ(k) * s + z);
      normal.push(g.attributes.normal.getX(k), g.attributes.normal.getY(k), g.attributes.normal.getZ(k));
      color.push(...tint);
    }
    for (const k of g.index.array) index.push(k + base);
  };
  const body = [1, 1, 1], glass = [.035, .045, .06], rubber = [.012, .012, .014], silver = [.35, .36, .38];
  part(0, .56, 0, 1.76, .56, 4.25, body, .97);
  part(0, 1.09, .12, 1.58, .56, 2.6, glass, .74);
  part(0, 1.40, .12, 1.34, .10, 1.9, body, .94);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      part(s * .80, .33, e * 1.33, .22, .64, .64, rubber);
      part(s * .905, .33, e * 1.33, .03, .34, .34, silver);
    }
    part(s * .62, .68, -2.13, .36, .16, .05, [.9, .88, .78]);
    part(s * .66, .72, 2.13, .30, .14, .05, [.42, .02, .02]);
    part(s * .93, .98, -.75, .16, .12, .10, body);
  }
  part(0, .32, 0, 1.7, .16, 4.3, rubber);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  const material = dressMaterial(reflectSky(new T.MeshStandardMaterial({vertexColors: true, roughness: .24, metalness: .12}), 1.1));
  // Street-side cars use the Blender bodies. Beyond that a simple shape is enough.
  const kinds = ['taxi', 'kei', 'suv', 'van'];
  const meshes = [...kinds, 'far'].map(name => {
    const mesh = new T.InstancedMesh(geometry, material, name === 'far' ? capacity : 150);
    mesh.name = 'Parked cars'; mesh.count = 0; mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  loadParts('cars').then(parts => kinds.forEach((name, k) => {
    const part = parts.get('car.' + name);
    if (part) meshes[k].geometry = part.geometry;
  })).catch(e => console.warn('Using simple cars', e));
  const unit = new T.Object3D(), tint = new T.Color();
  const paints = [0xe8e9e6, 0xe8e9e6, 0xb9bec4, 0x2b2f36, 0x32405a, 0x7b2028, 0x5d666f, 0x7d8d7a, 0xc9b58e];
  return {
    start() { for (const m of meshes) m.count = 0; },
    add({x, z, angle, tone}, near = true) {
      const kind = near ? tone < .12 ? 0 : 1 + Math.floor(tone * 97) % 3 : 4, mesh = meshes[kind];
      if (mesh.count >= mesh.instanceMatrix.count) return;
      unit.position.set(x, 0, z); unit.rotation.set(0, angle, 0); unit.updateMatrix();
      mesh.setMatrixAt(mesh.count, unit.matrix);
      mesh.setColorAt(mesh.count++, tint.set(kind ? paints[Math.floor(tone * 7919 % 1 * paints.length)] : tone < .06 ? 0x23262c : 0xe0a83a));
    },
    end() {
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  };
}

// District rule used by dress and by signage tests: none beside Odori Park or
// around the heritage buildings, dense in Susukino.
export function signageLevel(i, j) {
  if (j >= 3 && j <= 8 && i >= -4 && i <= 1) return 2;
  if ((j === -1 || j === 1) && i >= -12 && i <= 2) return 0;
  if (j <= -2 && j >= -4 && i <= -4) return 0;
  return 1;
}

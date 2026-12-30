// The city map: one vector drawing used by the corner map and the atlas. It
// reads the same plots, floors and walls the player walks on, at any level.
import {TRAM_STOPS, TRAM_CIRCUIT} from './tram-loop.js';
import {CELL, HALF_GRID, STYLE, ZONE, getCell} from './map.js';
import {CHIKAHO_HOLES, LIFTS, getOpenWorld} from './interiors.js';
import {TRACK_Z} from './station.js';

export const LEVELS = Object.freeze([
  {id: 'street', y: 0, label: '地上', note: '1F'},
  {id: 'under', y: -6, label: '地下', note: 'B1F'},
  {id: 'mall2', y: 4.5, label: '駅ビル', note: '2F'},
  {id: 'transfer', y: 9, label: '駅2F', note: 'ビル3F'},
  {id: 'mall4', y: 13.5, label: '駅ビル', note: '4F'},
  {id: 'platform', y: 16.5, label: 'ホーム', note: '3F'}
]);

// Smoked glass from below: dark blocks, lit streets, brass for what is old.
export const THEME = {
  road: '#5d6171', kerb: '#363a47', plot: '#2b2e39', plaza: '#363a47', building: '#4b4f60', edge: '#666b7d', tower: '#81859a', heritage: '#a9603f', heritageEdge: '#e6b487',
  hall: '#434757', hallEdge: '#b3b6c2', station: '#4a4f61', water: '#366889', bank: '#35474f', pit: '#5a4a3a', wall: '#c8cad2', stair: '#9da2b3', belt: '#7fb4cf', lift: '#9fd0e6',
  rail: '#e2ddd0', sleeper: '#3d414e', deck: '#5e6477', tram: '#6fce9b', under: '#a99ae0', underFill: '#433e63', text: '#f6f2e9', soft: '#c3bfb4', halo: '#171920', path: '#5c5849', tree: '#5f9068',
  accent: '#e8644c', panel: '#171920', brass: '#edd3a0', park: ['#40584f', '#3f654a', '#42684a', '#6a5d3b'], wood: ['#374a43', '#365640', '#385940', '#584e33']
};
export const FONT = 'Text,"Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic",system-ui,sans-serif';

const HERITAGE = new Set([STYLE.MEIJI_BRICK, STYLE.TAISHO_STONE]);
const half = CELL / 2, WALK = CELL / 2 - 9, PLOT = CELL / 2 - 16.5;

// Streets and quarters worth a name. `min` is the scale (px per metre) at which it appears.
const STREETS = [
  {text: '札幌駅前通', x: 0, z: -200, up: true}, {text: '創成川通', x: 360, z: 60, up: true}, {text: '石山通', x: -1200, z: 330, up: true}, {text: '東3丁目通', x: 480, z: -330, up: true},
  {text: '北5条・手稲通', x: -820, z: -600}, {text: '北1条・雁来通', x: -560, z: -120}, {text: '月寒通', x: 620, z: 360}, {text: '南1条通', x: -700, z: 120}, {text: '北8条通', x: 640, z: -960}
];
const AREAS = [
  {text: '大通公園', x: -700, z: 60, color: 'wood', size: 13}, {text: '北海道大学', x: -1080, z: -900, size: 15}, {text: '北大植物園', x: -900, z: -330, size: 12},
  {text: 'すすきの', x: -240, z: 520, size: 14}, {text: '創成川公園', x: 300, z: 300, size: 11, up: true}, {text: '創成イースト', x: 800, z: -130, size: 13},
  {text: 'ネオ札幌駅', x: -330, z: -760, size: 14}, {text: '円山・藻岩山麓', x: -1430, z: 700, size: 12}, {text: '北口', x: -190, z: -900, size: 11}
];

function strokeRect(g, x, y, w, h, fill, edge, line = 1) {
  if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
  if (edge) { g.strokeStyle = edge; g.lineWidth = line; g.strokeRect(x, y, w, h); }
}

// Walls and floors sorted by level once, so panning stays cheap.
const cache = new Map();
let world = null;
function storey(y) {
  const now = getOpenWorld();
  if (now !== world) { world = now; cache.clear(); }
  if (cache.has(y)) return cache.get(y);
  const flat = y === 0, out = {
    slabs: now.slabs.filter(s => Math.abs(s.y - y) < .4 && (!flat || s.y > .02)),
    walls: now.colliders.filter(c => !c.under && c.yMin < y + 1.25 && c.yMax > y + .55 && c.w < 200 && c.d < 200),
    ramps: now.ramps.filter(r => Math.min(Math.abs(r.yStart - y), Math.abs(r.yEnd - y)) < .5),
    belts: now.belts.filter(b => b.yMin < y + 1 && b.yMax > y - .3 && (Math.abs(b.yMin - y) < .6 || Math.abs(b.yMax - y) < .6)),
    lifts: LIFTS.filter(l => l.stops.some(s => Math.abs(s.y - y) < .9)),
    names: now.debugNotes.filter(n => /^(tanuki\.shop|mall\.\df|station\.(shop|street|north|east|ramen|lounge)|odori\.park)\./.test(n.id) && n.y > y - .5 && n.y < y + 4)
      .map(n => ({x: n.x, z: n.z, w: n.w, d: n.d, text: n.title.replace(/（.*/, '').replace(/^.*丁目.*?・/, '')}))
  };
  cache.set(y, out);
  return out;
}

/** Draw the static map. View: {x, z, s, w, h} = centre in metres, px per metre, size in px. */
export function drawChart(g, view, {season = 0, level = 0, dpr = 1}) {
  const c = THEME, {s, w, h} = view, X = v => (v - view.x) * s + w / 2, Z = v => (v - view.z) * s + h / 2;
  const x0 = view.x - w / 2 / s, x1 = view.x + w / 2 / s, z0 = view.z - h / 2 / s, z1 = view.z + h / 2 / s;
  const hair = Math.max(.6, .8 * dpr), px = s / dpr;
  const box = (a, b, ww, dd, fill, edge, line) => strokeRect(g, X(a - ww / 2), Z(b - dd / 2), ww * s, dd * s, fill, edge, line);
  const seen = (a, b, ww, dd) => a + ww / 2 > x0 && a - ww / 2 < x1 && b + dd / 2 > z0 && b - dd / 2 < z1;
  g.save();
  g.fillStyle = c.road; g.fillRect(0, 0, w, h);
  const i0 = Math.max(-HALF_GRID, Math.floor(x0 / CELL)), i1 = Math.min(HALF_GRID - 1, Math.floor(x1 / CELL));
  const j0 = Math.max(-HALF_GRID, Math.floor(z0 / CELL)), j1 = Math.min(HALF_GRID - 1, Math.floor(z1 / CELL));
  const wild = (i, j) => getCell(i, j).zone === ZONE.FOREST;
  const cells = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells.push(getCell(i, j));

  // 1. Ground: pavements, plots, parks and water.
  for (const cell of cells) {
    const {i, j, cx, cz, zone} = cell;
    if (zone === ZONE.FOREST) {
      // Woodland runs on across the lanes between its cells.
      const l = wild(i - 1, j) ? half : WALK, r = wild(i + 1, j) ? half : WALK, t = wild(i, j - 1) ? half : WALK, b = wild(i, j + 1) ? half : WALK;
      strokeRect(g, X(cx - l) - .3, Z(cz - t) - .3, (l + r) * s + .6, (t + b) * s + .6, c.wood[season]);
      g.fillStyle = c.path;
      if (l === half) g.fillRect(X(cx - half) - 2.5 * s / 2, Z(cz - t), 5 * s / 2, (t + b) * s);
      if (t === half) g.fillRect(X(cx - l), Z(cz - half) - 2.5 * s / 2, (l + r) * s, 5 * s / 2);
      continue;
    }
    box(cx, cz, WALK * 2, WALK * 2, c.kerb);
    if (zone === ZONE.CANAL) {
      box(cx, cz, PLOT * 2, PLOT * 2, c.park[season]); box(cx, cz, 36, 86, c.bank); box(cx, cz, 19, 86, c.water);
    } else if (zone === ZONE.ODORI) {
      box(cx, cz, PLOT * 2, PLOT * 2, c.park[season]);
      if (cell.kind === 'park') { box(cx, cz, PLOT * 2, 9, c.path); box(cx, cz, 7.6, PLOT * 2, c.path); for (const z of [34, 86]) box(cx, z, PLOT * 2, 4, c.path); }
    } else if (zone === ZONE.PIT) box(180, -540, 76, 76, c.pit, c.edge, hair);
    else if (zone === ZONE.ARCADE) { box(cx, cz, PLOT * 2, PLOT * 2, c.plot); box(cx, cz, CELL, 11, c.path); }
    else box(cx, cz, PLOT * 2, PLOT * 2, zone === ZONE.STATION ? c.station : zone === ZONE.AKAPLA ? c.plaza : c.plot);
  }
  // The avenue of the campus.
  if (z0 < -1130 && z1 > -1150) { g.fillStyle = c.road; g.fillRect(X(-1440), Z(-1143.5), 960 * s, 7 * s); }

  // 2. Trees, then buildings with a short cast shade.
  if (px > .34) {
    g.fillStyle = c.tree; g.globalAlpha = .75;
    g.beginPath();
    for (const cell of cells) for (const t of cell.trees) { const r = Math.min(3.1 * t.s, 4.4) * s; g.moveTo(X(t.x) + r, Z(t.z)); g.arc(X(t.x), Z(t.z), r, 0, 7); }
    g.fill(); g.globalAlpha = 1;
  }
  const off = level !== 0 ? .28 : 1;
  g.globalAlpha = off;
  if (px > .5) { g.fillStyle = 'rgba(0,0,0,.28)'; for (const cell of cells) for (const b of cell.buildings) if (b.y0 < 6) { const k = Math.min(9, b.h * .10); g.fillRect(X(b.x - b.w / 2 - k * .8), Z(b.z - b.d / 2 - k), b.w * s, b.d * s); } }
  for (const cell of cells) for (const b of cell.buildings) {
    if (b.y0 > 6 || /^viaduct/.test(b.id || '')) continue;
    const old = HERITAGE.has(b.style);
    box(b.x, b.z, b.w, b.d, old ? c.heritage : b.h > 85 ? c.tower : c.building, px > .22 ? (old ? c.heritageEdge : c.edge) : null, hair * .8);
  }
  g.globalAlpha = 1;

  // 3. Walkable interiors at this level.
  const plan = storey(level), under = level < -1;
  if (level !== 0) { g.fillStyle = 'rgba(23,25,32,.62)'; g.fillRect(0, 0, w, h); }
  for (const f of plan.slabs) {
    const ww = f.maxX - f.minX, dd = f.maxZ - f.minZ, mx = (f.minX + f.maxX) / 2, mz = (f.minZ + f.maxZ) / 2;
    if (!seen(mx, mz, ww, dd)) continue;
    const old = level === 0 && !(mz < -600 && mx > -140 && mx < 235);
    box(mx, mz, ww, dd, under ? c.underFill : old && px < .9 ? c.heritage : c.hall, null);
  }
  for (const r of plan.ramps) {
    const ww = r.maxX - r.minX, dd = r.maxZ - r.minZ, mx = (r.minX + r.maxX) / 2, mz = (r.minZ + r.maxZ) / 2;
    if (!seen(mx, mz, ww, dd) || px < .3) continue;
    box(mx, mz, ww, dd, c.hall, c.stair, hair * .7);
    if (px > .8) {
      g.strokeStyle = c.stair; g.lineWidth = hair * .6; g.beginPath();
      const along = r.axis === 'x' ? ww : dd, n = Math.max(2, Math.floor(along / Math.max(.9, 3.2 / px)));
      for (let k = 1; k < n; k++) if (r.axis === 'x') { const a = X(r.minX + ww * k / n); g.moveTo(a, Z(r.minZ)); g.lineTo(a, Z(r.maxZ)); } else { const a = Z(r.minZ + dd * k / n); g.moveTo(X(r.minX), a); g.lineTo(X(r.maxX), a); }
      g.stroke();
    }
  }
  if (px > .3) for (const b of plan.belts) box((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, b.maxZ - b.minZ, c.belt);
  g.fillStyle = under ? c.under : c.wall;
  const small = .9 * dpr;
  for (const b of plan.walls) {
    if (!seen(b.x, b.z, b.w, b.d)) continue;
    const ww = b.w * s, dd = b.d * s;
    if (Math.max(ww, dd) < small * 1.8) continue;
    g.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), Math.max(ww, small * .8), Math.max(dd, small * .8));
  }

  // 4. Railway deck, tram and underground passages.
  if (level === 0 || level === 16.5) {
    if (level === 0) {
      for (const [a, b] of [[-HALF_GRID * CELL, -128], [128, HALF_GRID * CELL]]) { const l = Math.max(a, x0 - 10), r = Math.min(b, x1 + 10); if (r > l) { g.globalAlpha = .82; g.fillStyle = c.deck; g.fillRect(X(l), Z(-790), (r - l) * s, 56 * s); g.globalAlpha = 1; } }
    }
    const track = Math.max(1.1 * dpr, Math.min(3.2 * dpr, 1.7 * s));
    if (px > .10) for (const z of TRACK_Z) {
      if (z < z0 - 5 || z > z1 + 5) continue;
      g.globalAlpha = level === 0 ? .9 : 1;
      const dash = Math.max(5 * dpr, 9 * s);
      // Close up, the ground floor plan hides the tracks overhead.
      for (const [a, b] of level === 0 && px > .9 ? [[0, Math.min(w, X(-128))], [Math.max(0, X(128)), w]] : [[0, w]]) {
        if (b <= a) continue;
        const phase = (((X(0) - a) % (dash * 2)) + dash * 2) % (dash * 2), line = () => { g.beginPath(); g.moveTo(a, Z(z)); g.lineTo(b, Z(z)); g.stroke(); };
        g.strokeStyle = c.rail; g.lineWidth = track; g.setLineDash([]); line();
        g.strokeStyle = c.sleeper; g.lineWidth = track * .5; g.setLineDash([dash, dash]); g.lineDashOffset = -phase; line(); g.setLineDash([]);
      }
    }
    g.globalAlpha = 1;
  }
  if (level === 0) {
    const {west, east, north, south, radius} = TRAM_CIRCUIT;
    g.strokeStyle = c.tram; g.lineWidth = Math.max(1.6 * dpr, Math.min(1.3 * s, 3 * dpr));
    for (const o of px > .9 ? [-3, 3] : [0]) { g.beginPath(); g.roundRect(X(west - o), Z(north - o), (east - west + 2 * o) * s, (south - north + 2 * o) * s, (radius + o) * s); g.stroke(); }
    if (px > .12) {
      // Underground walk, dashed below the street.
      g.strokeStyle = c.under; g.lineWidth = 1.5 * dpr; g.setLineDash([4 * dpr, 3 * dpr]);
      for (const f of storey(-6).slabs) { const ww = f.maxX - f.minX, dd = f.maxZ - f.minZ; if (Math.max(ww, dd) > 60) g.strokeRect(X(f.minX), Z(f.minZ), ww * s, dd * s); }
      g.setLineDash([]);
    }
  }
  if (level <= 0 && px > .24) for (const o of CHIKAHO_HOLES) box((o.minX + o.maxX) / 2, (o.minZ + o.maxZ) / 2, o.maxX - o.minX, o.maxZ - o.minZ, c.under);
  if (px > .7) for (const l of plan.lifts) {
    const r = Math.max(5 * dpr, 1.1 * s), a = X(l.x), b = Z(l.z);
    strokeRect(g, a - r, b - r, r * 2, r * 2, c.lift); g.fillStyle = c.panel; g.beginPath();
    g.moveTo(a, b - r * .7); g.lineTo(a + r * .45, b - r * .1); g.lineTo(a - r * .45, b - r * .1); g.moveTo(a, b + r * .7); g.lineTo(a + r * .45, b + r * .1); g.lineTo(a - r * .45, b + r * .1); g.fill();
  }
  g.restore();
}

/** Lettering for the atlas. Returns nothing; earlier names win the space. */
export function drawNames(g, view, {level = 0, dpr = 1, taken = []}) {
  const c = THEME, {s, w, h} = view, X = v => (v - view.x) * s + w / 2, Z = v => (v - view.z) * s + h / 2, px = s / dpr;
  const text = (label, x, y, size, color, {up = false, weight = 700, space = .06, halo = 3, face = 'Text'} = {}) => {
    const f = size * dpr;
    g.font = `${weight} ${f}px ${face},${FONT}`; g.letterSpacing = space * f + 'px';
    const tw = g.measureText(label).width, bw = up ? f * 1.3 : tw + 4, bh = up ? label.length * f * (1.04 + space) : f * 1.35;
    const r = [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2];
    if (r[2] < 0 || r[0] > w || r[3] < 0 || r[1] > h || taken.some(q => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) return false;
    taken.push(r);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = c.halo; g.lineWidth = halo * dpr; g.fillStyle = color;
    const put = (t, a, b) => { g.strokeText(t, a, b); g.fillText(t, a, b); };
    if (up) [...label].forEach((t, k) => put(t, x, r[1] + (k + .5) * bh / label.length)); else put(label, x, y);
    return true;
  };
  g.save();
  if (level === 0) for (const a of AREAS) text(a.text, X(a.x), Z(a.z), a.size * Math.min(1.5, Math.max(.86, .7 + px * .9)), a.color ? '#b5d6ae' : c.text, {weight: 700, space: .16, up: a.up, face: 'Title'});
  if (level === 0 && px > .16) for (const a of STREETS) {
    // Road names slide along their road to stay in view.
    const x = a.up ? X(a.x) : Math.min(w * .86, Math.max(w * .14, X(a.x))), z = a.up ? Math.min(h * .84, Math.max(h * .16, Z(a.z))) : Z(a.z);
    text(a.text, x, z, 11, c.soft, {up: a.up, space: .12});
  }
  if (level === 0 && px > .55) for (const t of TRAM_STOPS) text(t.name, X(t.x + t.nx * 3) + 1, Z(t.z) + 13 * dpr, 11, c.tram, {weight: 700});
  if (level <= 0 && px > .9) CHIKAHO_HOLES.forEach((o, k) => text('出入口' + (k + 1), X((o.minX + o.maxX) / 2), Z((o.minZ + o.maxZ) / 2), 11, c.under, {weight: 700}));
  if (px > 1.5) for (const n of storey(level).names) {
    const room = n.w > n.d ? n.w : Math.max(n.w, n.d * .8), size = Math.min(13, room * px / Math.max(3, n.text.length) * .92);
    if (size > 9) text(n.text, X(n.x), Z(n.z), size, c.text, {space: 0, halo: 2.6});
  }
  g.restore();
}

/** A bar scale and north, in the lower corner. */
export function drawFrame(g, view, {dpr = 1}) {
  const c = THEME, {s, w, h} = view, px = s / dpr;
  // The longest round length under 110 px.
  const metres = [1000, 500, 200, 100, 50, 20, 10].find(m => m * px < 110) || 10, bar = metres * s, x = 26 * dpr, y = h - 22 * dpr;
  g.save(); g.lineJoin = 'round'; g.strokeStyle = c.halo; g.lineWidth = 4 * dpr; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 ${12 * dpr}px Num,${FONT}`;
  const word = metres >= 1000 ? metres / 1000 + ' km' : metres + ' m', line = () => { g.beginPath(); g.moveTo(x, y - 5 * dpr); g.lineTo(x, y); g.lineTo(x + bar, y); g.lineTo(x + bar, y - 5 * dpr); g.stroke(); };
  line(); g.strokeText(word, x + 5 * dpr, y - 10 * dpr); g.strokeStyle = c.brass; g.lineWidth = 1.5 * dpr; line(); g.fillStyle = c.text; g.fillText(word, x + 5 * dpr, y - 10 * dpr);
  g.restore();
}

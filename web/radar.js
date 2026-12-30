// The corner map and the city atlas. Both draw chart.js; this file owns the
// view, the live layer on top (trains, trams, the player) and the input.
import {TRAM_CIRCUIT} from './tram-loop.js';
import {Particles, clamp} from './engine.js';
import {CELL, PLACES, isWalkable} from './map.js';
import {OPEN_INTERIOR_SPOTS, isClear3D, isClearHorizontal, queryLocationZone, supportY} from './interiors.js';
import {loadStationConfig} from './station.js';
import {LIFE_SPOTS, stopSpots} from './warps.js';
import {LEVELS, FONT, THEME, drawChart, drawNames, drawFrame} from './chart.js';

const REACH = {x0: -13 * CELL, x1: 10 * CELL, z0: -12 * CELL, z1: 9 * CELL};
const MINI = {street: .40, indoor: 1.25};
const MARKS = {station: '駅', tram: '電', arcade: '地', chikaho: '地', jr: '展', tv: '展', akarenga: '館', brewery: '館'};
export const markOf = id => MARKS[id.split('_')[0]] || '館';
const NAMES = {
  station_south: '南口広場', arcade_west: '地下街 西通り', arcade_east: '地下街 東通り', tram_station: '市電 駅前通北', station_link: '駅への直結階段', station_gates: '中央改札', station_transfer: '乗換コンコース',
  station_platform_b: '3・4番線', station_platform: '1・2番線', station_mall: '駅ビル', chikaho: 'チ・カ・ホ', akarenga_hall: '庁舎 大広間', jr_skylobby: '展望室 T38', tv_deck: 'テレビ塔', brewery_hall: 'ビヤホール'
};
const spots = [
  ...PLACES.map(p => ({...p, y: 0, level: 0, text: p.label || p.name, detail: p.sub})),
  ...[...LIFE_SPOTS, ...stopSpots()].map(p => ({...p, level: LEVELS.reduce((a, l) => Math.abs(l.y - p.y) < Math.abs(a - p.y) ? l.y : a, 0), text: p.short, detail: p.name, inside: p.y !== 0, minor: p.mark === '電' || p.mark === '停'})),
  ...OPEN_INTERIOR_SPOTS.map(p => ({...p, level: p.y > 20 ? 0 : LEVELS.reduce((a, l) => Math.abs(l.y - p.y) < Math.abs(a - p.y) ? l.y : a, 0), text: NAMES[p.id] || p.name, detail: p.name, mark: markOf(p.id), inside: true}))
];

/** A town is painted for the daylight on its roads; on the map it goes with the dark city plan. */
function dusk(g, w, h) {
  g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = .3; g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1; g.fillStyle = '#a3a9c4'; g.fillRect(0, 0, w, h); g.restore();
}

export class CityRadar {
  constructor(miniCanvas, atlasCanvas, onTeleport) {
    this.mini = miniCanvas; this.miniCtx = miniCanvas.getContext('2d');
    this.atlas = atlasCanvas; this.atlasCtx = atlasCanvas?.getContext('2d');
    this.onTeleport = onTeleport;
    this.particles = new Particles(); this.atlasParticles = new Particles();
    this.hoverPlace = null; this.season = 0;
    this.stationCfg = loadStationConfig(); this.liveTrains = null;
    this.level = 0; this.view = {x: (REACH.x0 + REACH.x1) / 2, z: (REACH.z0 + REACH.z1) / 2, s: 0};
    this.sheet = document.createElement('canvas'); this.tile = document.createElement('canvas');
    this.sheetKey = this.tileKey = '';
    this.reach = REACH; this.town = null;
    this.revision = 0;
    this.bindAtlasInteraction();
  }
  setStationConfig(cfg) { this.stationCfg = cfg; this.revision++; }
  setLiveTrains(trains) { this.liveTrains = trains; }

  // Fit the whole city; also the lower limit of the zoom.
  /** Out of town the atlas is the town's own: `town` is {world, spots}, or null for the city. */
  setTown(town) {
    if (town) town = {...town, spots: town.spots.map(p => ({...p, level: 0, text: p.short, detail: p.sub}))};
    const same = this.town?.world === town?.world; this.town = town; this.hoverPlace = null; this.sheetKey = ''; this.revision++;
    if (same) return;
    if (town) {
      const r = town.world.region, boxes = [r.bounds ?? [-300, 300, -300, 160], ...(r.also ?? [])], x = town.world.x;
      this.reach = {x0: x + Math.min(...boxes.map(b => b[0])) - 30, x1: x + Math.max(...boxes.map(b => b[1])) + 30, z0: Math.min(...boxes.map(b => b[2])) - 30, z1: Math.max(...boxes.map(b => b[3])) + 30};
      this.cityView ??= this.view; this.cityLevel ??= this.level; this.view = {x: (this.reach.x0 + this.reach.x1) / 2, z: (this.reach.z0 + this.reach.z1) / 2, s: 0}; this.level = 0;
    } else if (this.cityView) { this.reach = REACH; this.view = this.cityView; this.setLevel(this.cityLevel); this.cityView = this.cityLevel = null; }
    const tabs = document.getElementById('mapLevels'), legend = document.querySelector('#atlas .legend'); if (tabs) tabs.hidden = Boolean(town); if (legend) legend.hidden = Boolean(town);
  }
  fit() { const r = this.atlas.getBoundingClientRect(), R = this.reach; return Math.min(r.width / (R.x1 - R.x0), r.height / (R.z1 - R.z0)) || .2; }
  hold() {
    const v = this.view, least = this.fit(), r = this.atlas.getBoundingClientRect(); v.s = clamp(v.s || least, least, 9);
    const hx = r.width / 2 / v.s, hz = r.height / 2 / v.s, mid = (a, b, h, q) => b - a <= 2 * h ? (a + b) / 2 : clamp(q, a + h, b - h);
    v.x = mid(this.reach.x0, this.reach.x1, hx, v.x); v.z = mid(this.reach.z0, this.reach.z1, hz, v.z);
  }
  zoom(k, cx, cy) {
    const r = this.atlas.getBoundingClientRect(), v = this.view, dx = (cx ?? r.width / 2) - r.width / 2, dy = (cy ?? r.height / 2) - r.height / 2;
    const x = v.x + dx / v.s, z = v.z + dy / v.s, s = clamp(v.s * k, this.fit(), 9);
    v.x = x - dx / s; v.z = z - dy / s; v.s = s; this.hold();
  }
  setLevel(y) { this.level = y; this.hoverPlace = null; for (const b of this.levelButtons || []) b.setAttribute('aria-pressed', +b.dataset.y === y); }
  focus(x, z, s, y = 0) { Object.assign(this.view, {x, z, s}); this.setLevel(LEVELS.reduce((a, l) => Math.abs(l.y - y) < Math.abs(a - y) ? l.y : a, 0)); this.hold(); }

  bindAtlasInteraction() {
    const el = this.atlas;
    if (!el) return;
    const pointers = new Map(), at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let moved = 0;
    const pick = (a, b) => {
      const r = el.getBoundingClientRect(), v = this.view; let best = null, least = 15;
      for (const p of this.town?.spots ?? spots) { if (p.level !== this.level) continue; const d = Math.hypot((p.x - v.x) * v.s + r.width / 2 - a, (p.z - v.z) * v.s + r.height / 2 - b); if (d < least) { best = p; least = d; } }
      return best;
    };
    el.addEventListener('pointerdown', e => { el.setPointerCapture?.(e.pointerId); if (!pointers.size) moved = 0; pointers.set(e.pointerId, at(e)); });
    el.addEventListener('pointermove', e => {
      const now = at(e), was = pointers.get(e.pointerId);
      if (!was) { this.hoverPlace = pick(...now); el.style.cursor = this.hoverPlace ? 'pointer' : 'grab'; return; }
      const others = [...pointers].filter(([id]) => id !== e.pointerId);
      if (others.length) {
        const o = others[0][1], before = Math.hypot(was[0] - o[0], was[1] - o[1]), after = Math.hypot(now[0] - o[0], now[1] - o[1]);
        moved = 99; if (before > 8) this.zoom(after / before, (now[0] + o[0]) / 2, (now[1] + o[1]) / 2);
      } else {
        moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
        if (moved > 5) { this.view.x -= (now[0] - was[0]) / this.view.s; this.view.z -= (now[1] - was[1]) / this.view.s; this.hold(); el.style.cursor = 'grabbing'; }
      }
      pointers.set(e.pointerId, now);
    });
    const leave = e => { pointers.delete(e.pointerId); el.style.cursor = 'grab'; };
    el.addEventListener('pointercancel', e => { moved = 99; leave(e); });
    el.addEventListener('pointerup', e => {
      const held = pointers.has(e.pointerId); leave(e);
      if (!held || moved > 5 || pointers.size) return;
      const [a, b] = at(e), place = pick(a, b), r = el.getBoundingClientRect(), v = this.view;
      if (place) { this.onTeleport(place.x, place.z, place.yaw, place.pitch, place.y); return; }
      this.goNear(v.x + (a - r.width / 2) / v.s, v.z + (b - r.height / 2) / v.s);
    });
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-clamp(e.deltaY, -160, 160) * .0022), ...at(e)); }, {passive: false});
    const tools = document.getElementById('mapTools'), tabs = document.getElementById('mapLevels');
    tools?.addEventListener('click', e => {
      const act = e.target.closest('button')?.dataset.map, p = this.player;
      if (act === 'in') this.zoom(1.6); if (act === 'out') this.zoom(1 / 1.6);
      if (act === 'here' && p) this.focus(p.x, p.z, Math.max(this.view.s, 1.1), this.town || p.y > 20 ? 0 : p.y);
      if (act === 'all') { this.setLevel(0); this.view.s = 0; this.hold(); }
    });
    if (tabs) {
      this.levelButtons = LEVELS.map(l => {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.y = l.y; b.setAttribute('aria-pressed', l.y === this.level);
        const strong = document.createElement('strong'), small = document.createElement('small'); strong.textContent = l.label; small.textContent = l.note; b.append(strong, small);
        // Upper floors exist only around the station, the passages only under the avenue.
        b.onclick = () => { this.setLevel(l.y); const v = this.view; if (l.y > 0 && (v.s < 1.2 || v.x < -160 || v.x > 260 || v.z < -840 || v.z > -580)) this.focus(l.id.startsWith('mall') ? 180 : 40, l.id.startsWith('mall') ? -645 : -715, Math.min(3, this.atlas.clientWidth / (l.id.startsWith('mall') ? 130 : 330)), l.y); if (l.y < 0 && v.s < .4) this.focus(0, -330, .8, l.y); };
        tabs.append(b); return b;
      });
    }
  }
  // Closest free floor around the point that was clicked.
  goNear(x, z) {
    const y = this.level;
    if (this.town) {
      const {world} = this.town;
      for (let r = 0; r <= 64; r += 4) for (let a = 0; a < 8; a++) {
        const tx = x + Math.cos(a * Math.PI / 4) * r, tz = z + Math.sin(a * Math.PI / 4) * r, ty = world.floor(tx, tz, world.land(tx - world.x, tz) + 1);
        if (world.clear(tx, ty, tz, .6)) { this.onTeleport(tx, tz, null, null, ty); return; }
      }
      return;
    }
    for (let r = 0; r <= 64; r += y ? 2 : 6) for (let a = 0; a < 8; a++) {
      const tx = x + Math.cos(a * Math.PI / 4) * r, tz = z + Math.sin(a * Math.PI / 4) * r;
      if (y ? Math.abs(supportY(tx, tz, y + .1) - y) < .3 && isClear3D(tx, y + .05, tz) : isWalkable(tx, tz, 1) && isClearHorizontal(tx, 0, tz, .7) && Math.abs(supportY(tx, tz, .1)) < .3) { this.onTeleport(tx, tz, null, null, y); return; }
    }
  }

  ping() { this.pinged = performance.now(); }
  update(dt, x, y, z, morning, season) { this.season = season; this.player = {x, y, z}; }

  // Trams, trains and the player, redrawn every frame over the cached sheet.
  live(g, view, dpr, level) {
    const c = THEME, {s, w, h} = view, X = v => (v - view.x) * s + w / 2, Z = v => (v - view.z) * s + h / 2;
    if (level === 0 || level === 16.5) for (const t of this.liveTrains || []) {
      if (level === 0 && s / dpr > .9 && t.x > -128 && t.x < 235) continue;
      const l = Math.max(9 * dpr, t.totalLen * s), d = Math.max(2.6 * dpr, 2.9 * s);
      g.fillStyle = t.cfg.glowColor; g.strokeStyle = c.panel; g.lineWidth = dpr * .8; g.beginPath(); g.roundRect(X(t.x) - l / 2, Z(t.trackZ) - d / 2, l, d, d * .4); g.fill(); g.stroke();
    }
    if (level === 0) for (const t of this.trams || []) {
      const r = Math.max(2.4 * dpr, 1.4 * s); g.fillStyle = c.tram; g.strokeStyle = c.panel; g.lineWidth = dpr; g.beginPath(); g.arc(X(t.x), Z(t.z), r, 0, 7); g.fill(); g.stroke();
    }
  }
  drawPlayer(g, x, y, yaw, dpr, reach) {
    const a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)), glow = g.createRadialGradient(x, y, 0, x, y, reach);
    g.save(); glow.addColorStop(0, 'rgba(255,240,205,.62)'); glow.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = glow; g.beginPath(); g.moveTo(x, y); g.arc(x, y, reach, a - .55, a + .55); g.fill();
    g.translate(x, y); g.rotate(a + Math.PI / 2); g.scale(dpr, dpr); g.lineJoin = 'round'; g.shadowColor = '#000a'; g.shadowBlur = 5 * dpr;
    const dart = () => { g.beginPath(); g.moveTo(0, -9); g.lineTo(6.6, 6.6); g.lineTo(0, 3.2); g.lineTo(-6.6, 6.6); g.closePath(); };
    dart(); g.strokeStyle = '#171920'; g.lineWidth = 3.4; g.stroke(); g.shadowColor = '#0000'; g.fillStyle = '#fffaf0'; g.fill();
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6.6, 6.6); g.lineTo(0, 3.2); g.closePath(); g.fillStyle = '#e2b56a'; g.fill(); g.restore();
  }
  /** A dark seal with a brass rim: round out of doors, on its corner for what is inside. */
  drawPlace(g, p, x, y, dpr, active) {
    const c = THEME, r = (active ? 13.5 : 10.5) * dpr, seal = q => { g.beginPath(); if (p.inside) { g.moveTo(x, y - q * 1.2); g.lineTo(x + q * 1.2, y); g.lineTo(x, y + q * 1.2); g.lineTo(x - q * 1.2, y); g.closePath(); } else g.arc(x, y, q, 0, 7); };
    g.save(); g.shadowColor = '#000b'; g.shadowBlur = 6 * dpr; seal(r); g.fillStyle = active ? c.brass : c.panel; g.fill(); g.restore();
    seal(r - .8 * dpr); g.strokeStyle = active ? c.panel : c.brass; g.lineWidth = 1.3 * dpr; g.stroke();
    g.fillStyle = active ? c.panel : c.brass; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '0px'; g.font = `700 ${r * 1.04}px Title,${FONT}`; g.fillText(p.mark || '所', x, y + r * .05);
  }

  drawMini(px, py, pz, yaw) {
    const el = this.mini, dpr = Math.min(3, devicePixelRatio || 1), size = el.clientWidth || 134, W = Math.round(size * dpr);
    if (el.width !== W) { el.width = el.height = W; this.tileKey = ''; }
    const zone = queryLocationZone(px, py, pz), high = py > 20, level = high ? 0 : LEVELS.reduce((a, l) => Math.abs(l.y - py) < Math.abs(a - py) ? l.y : a, 0);
    const s = (zone && !high ? MINI.indoor : MINI.street) * dpr, step = 60 * (MINI.street * dpr / s), cx = Math.round(px / step) * step, cz = Math.round(pz / step) * step;
    const key = [cx, cz, s, level, this.season, W, this.revision].join();
    if (key !== this.tileKey) {
      // One tile a little larger than the window, redrawn after a short walk.
      this.tileKey = key; this.tile.width = this.tile.height = Math.ceil(W + step * s * 1.05); this.tileView = {x: cx, z: cz, s, w: this.tile.width, h: this.tile.height};
      drawChart(this.tile.getContext('2d'), this.tileView, {season: this.season, level, dpr});
    }
    const g = this.miniCtx, view = {x: px, z: pz, s, w: W, h: W};
    g.drawImage(this.tile, (cx - px) * s + W / 2 - this.tile.width / 2, (cz - pz) * s + W / 2 - this.tile.height / 2);
    this.live(g, view, dpr, level);
    this.drawPlayer(g, W / 2, W / 2, yaw, dpr * .95, 34 * dpr);
  }

  /** Out of town: the picture its roads are painted from. */
  drawAway(world, px, pz, yaw) {
    const el = this.mini, dpr = Math.min(3, devicePixelRatio || 1), size = el.clientWidth || 134, W = Math.round(size * dpr), g = this.miniCtx;
    if (el.width !== W) { el.width = el.height = W; this.tileKey = ''; }
    const s = .42 * dpr, k = world.plan();
    g.fillStyle = '#1d2430'; g.fillRect(0, 0, W, W);
    const X = u => (u - (px - world.x)) * s + W / 2, Z = v => (v - pz) * s + W / 2;
    g.drawImage(k, X(-480), Z(-480), 960 * s, 960 * s); dusk(g, W, W);
    this.drawPlayer(g, W / 2, W / 2, yaw, dpr * .95, 34 * dpr);
  }

  drawAtlas(px, py, pz, yaw) {
    const el = this.atlas;
    if (!el || !el.clientWidth) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(el.clientWidth * dpr), H = Math.round(el.clientHeight * dpr);
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; this.hold(); }
    if (!this.view.s) this.hold();
    const v = this.view, view = {x: v.x, z: v.z, s: v.s * dpr, w: W, h: H}, level = this.level, options = {season: this.season, level, dpr};
    const key = [v.x, v.z, v.s, W, H, level, this.season, this.revision].join();
    const X = q => (q - v.x) * view.s + W / 2, Z = q => (q - v.z) * view.s + H / 2, shown = (this.town?.spots ?? spots).filter(p => p.level === level && !(p.minor && v.s < .9)); // Stops wait for a closer look.
    if (key !== this.sheetKey) {
      this.sheetKey = key; this.sheet.width = W; this.sheet.height = H;
      const g = this.sheet.getContext('2d'), c = THEME, taken = [];
      if (this.town) {
        const {world} = this.town;
        g.fillStyle = '#1d2430'; g.fillRect(0, 0, W, H);
        g.drawImage(world.plan(960), X(world.x - 480), Z(-480), 960 * view.s, 960 * view.s); dusk(g, W, H);
      } else drawChart(g, view, options);
      // Pins close to one already placed wait for a closer look.
      const kept = this.pins = [];
      for (const p of shown) {
        const x = X(p.x), y = Z(p.z); if (x < 0 || y < 0 || x > W || y > H || kept.some(q => Math.hypot(q[1] - x, q[2] - y) < 23 * dpr)) continue;
        kept.push([p, x, y]); taken.push([x - 13 * dpr, y - 13 * dpr, x + 13 * dpr, y + 13 * dpr]);
      }
      g.lineJoin = 'round'; g.textBaseline = 'middle';
      for (const [p, x, y] of kept) {
        this.drawPlace(g, p, x, y, dpr, false);
        g.font = `700 ${11.5 * dpr}px ${FONT}`; const tw = g.measureText(p.text).width, th = 7 * dpr;
        const options2 = [[x + 16 * dpr, y], [x - 16 * dpr - tw, y], [x - tw / 2, y + 21 * dpr], [x - tw / 2, y - 21 * dpr]];
        const spot = options2.find(([a, b]) => a > 8 * dpr && a + tw < W - 6 * dpr && !taken.some(q => q[0] < a + tw && q[2] > a && q[1] < b + th && q[3] > b - th));
        if (!spot) continue;
        taken.push([spot[0], spot[1] - th, spot[0] + tw, spot[1] + th]);
        g.textAlign = 'left'; g.strokeStyle = c.halo; g.lineWidth = 3.4 * dpr; g.fillStyle = c.text; g.strokeText(p.text, ...spot); g.fillText(p.text, ...spot);
      }
      if (!this.town) { drawNames(g, view, {...options, taken}); drawFrame(g, view, options); }
    }
    const g = this.atlasCtx; g.drawImage(this.sheet, 0, 0);
    if (!this.town) this.live(g, view, dpr, level);
    const hot = this.hoverPlace;
    if (hot) {
      const x = X(hot.x), y = Z(hot.z), c = THEME; this.drawPlace(g, hot, x, y, dpr, true);
      g.font = `700 ${12 * dpr}px ${FONT}`; const a = g.measureText(hot.name).width; g.font = `500 ${10 * dpr}px ${FONT}`; const b = g.measureText(hot.detail || '').width, bw = Math.max(a, b) + 20 * dpr, bh = 42 * dpr;
      const bx = clamp(x - bw / 2, 20 * dpr, W - bw - 6 * dpr), by = y - bh - 15 * dpr < 20 * dpr ? y + 15 * dpr : y - bh - 15 * dpr;
      g.fillStyle = c.panel; g.strokeStyle = c.edge; g.lineWidth = dpr; g.beginPath(); g.roundRect(bx, by, bw, bh, 5 * dpr); g.fill(); g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = c.text; g.font = `700 ${12 * dpr}px ${FONT}`; g.fillText(hot.name, bx + 10 * dpr, by + 14 * dpr); g.fillStyle = c.soft; g.font = `500 ${10 * dpr}px ${FONT}`; g.fillText(hot.detail || '', bx + 10 * dpr, by + 30 * dpr);
    }
    this.drawPlayer(g, clamp(X(px), 22 * dpr, W - 8 * dpr), clamp(Z(pz), 22 * dpr, H - 8 * dpr), yaw, dpr * 1.25, 44 * dpr);
  }
}

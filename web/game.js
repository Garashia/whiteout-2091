// Carol 2D Seamless Open-World Classic Mode — automatic roof-cutaway interiors,
// Chikaho B1F underground tunnel cutaway, and shared live Neo Sapporo Station config!
import {clamp, GameLoop, Sound} from './engine.js';
import {CELL, STYLE, ZONE, SEASONS, TIMES, PLACES, districtName, getCell} from './map.js';
import {OPEN_INTERIOR_SPOTS, queryLocationZone, getOpenWorld, rebuildOpenWorld, supportY, isClearHorizontal} from './interiors.js';
import {TRACK_Z, TRACK_DIR, CAR_LENGTH, CAR_GAP, loadStationConfig, STATION_STORAGE_KEY} from './station.js';
import {createTramLoop, TRAM_STOPS, TRAM_CIRCUIT} from './tram-loop.js';

export function start() {
  const $ = id => document.getElementById(id), cv = $('city'), screen = cv.getContext('2d', {alpha: false});
  const sound = new Sound();
  const B = 264, D = 216, SX = B / CELL, SY = D / CELL;
  let g = screen, W = 400, H = 300;
  let wx = PLACES[0].x, wy = 0, wz = PLACES[0].z; // Real continuous 1:1 world meters (x, y, z)!
  let t = 0, low = false, mode = 0, paused = false;
  let timeIdx = 0, seasonIdx = 0;
  let stationCfg = loadStationConfig();
  // Canvas uses the shared positions and tangents directly. No WebGL objects
  // or assets are required for the two tracks or their moving contact zones.
  const trams = createTramLoop(Array.from({length: 3}, () => ({
    position: {set() {}}, rotation: {y: 0}
  })));
  const mod = (x, n) => (x % n + n) % n, round = Math.round;

  function resize() {
    const s = Math.max(1.25, innerWidth / 820, innerHeight / 560, Math.min(2.5, innerWidth / 320));
    W = cv.width = round(innerWidth / s);
    H = cv.height = round(innerHeight / s);
    screen.imageSmoothingEnabled = false;
  }
  resize();
  addEventListener('resize', resize);

  function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(round(x), round(y), round(w), round(h)); }
  function txt(s, x, y, size, c) { g.fillStyle = c; g.font = '900 ' + size + 'px sans-serif'; g.textAlign = 'center'; g.fillText(s, x, y); }

  const mint = '#60fff9', pink = '#ff4a96', gold = '#ffc46b', ink = '#0f1630';
  const halos = new Map();
  function glow(x, y, r, c) {
    if (timeIdx === 1) r *= 0.45;
    if (!halos.has(c)) {
      const a = document.createElement('canvas'); a.width = a.height = 96;
      const p = a.getContext('2d'), l = p.createRadialGradient(48, 48, 0, 48, 48, 48);
      l.addColorStop(0, c + 'aa'); l.addColorStop(0.36, c + '52'); l.addColorStop(1, c + '00');
      p.fillStyle = l; p.fillRect(0, 0, 96, 96); halos.set(c, a);
    }
    g.globalCompositeOperation = 'lighter';
    g.drawImage(halos.get(c), round(x - r), round(y - r), round(r * 2), round(r * 2));
    g.globalCompositeOperation = 'source-over';
  }

  const tiles = new Map();
  function tile(i, j) {
    const k = [i, j, timeIdx, seasonIdx].join(':');
    if (tiles.has(k)) return tiles.get(k);
    const cell = getCell(i, j);
    const morning = timeIdx === 1;
    const sn = SEASONS[seasonIdx];
    const isWinter = sn.id === 'winter';

    let seed = (i * 19213 ^ j * 71393 ^ 0xab123) >>> 0;
    const rand = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };

    const a = document.createElement('canvas'); a.width = B; a.height = D; g = a.getContext('2d');
    // 18m Carriageway band (0..20px from tile edges)
    rect(0, 0, B, D, morning ? '#4e607a' : '#1b2644');
    // 7.5m Pedestrian Sidewalk band (20..36px in X, 16..30px in Y — hosts the 6 Chikaho sidewalk portals!)
    const swX = round(9.0 * SX), swY = round(9.0 * SY);
    const plotX = round(16.5 * SX), plotY = round(16.5 * SY);
    rect(swX, swY, B - swX * 2, D - swY * 2, morning ? '#8da0b8' : '#2d3d63');
    for (const x of [plotX + 2, B - plotX - 12]) {
      for (let n = 2; n < swY - 2; n += 4) { rect(x, n, 9, 2, '#c8dcf0'); rect(x, D - n - 2, 9, 2, '#c8dcf0'); }
    }

    const padCol = cell.zone === ZONE.AKAPLA
      ? (morning ? '#8b838c' : '#181e3b')
      : (cell.zone === ZONE.ODORI || cell.zone === ZONE.FOREST)
        ? (isWinter ? (morning ? '#e3f1ff' : '#9dc0ea') : sn.id === 'autumn' ? '#8c6e3d' : '#3a7d56')
        : (isWinter ? (morning ? '#d7e8fb' : '#96b7e3') : (morning ? '#95a5ba' : '#38486b'));
    rect(plotX, plotY, B - plotX * 2, D - plotY * 2, morning ? '#3c4c66' : '#131a35');
    rect(plotX + 2, plotY + 2, B - (plotX + 2) * 2, D - (plotY + 2) * 2, padCol);

    if (cell.zone === ZONE.CANAL) {
      rect(92, 0, 80, D, morning ? '#2d7fb8' : '#152e5c');
      for (let n = 0; n < 65; n++) rect(96 + rand(70), rand(D), 8 + rand(12), 1, '#62fbff88');
      rect(90, 0, 3, D, mint); rect(171, 0, 3, D, mint);
      rect(84, 0, 96, 22, morning ? '#687a96' : '#28385e');
    } else if (cell.zone === ZONE.PIT) {
      rect(48, 40, 168, 136, '#101526');
      for (let x = 56; x < 208; x += 28) rect(x, 42, 4, 132, '#8a5d42');
      for (let y = 48; y < 168; y += 28) rect(50, y, 164, 4, '#8a5d42');
      glow(132, 108, 44, mint);
      rect(84, 24, 6, 85, '#e83548'); rect(84, 24, 68, 5, '#f2f7ff');
      rect(172, 36, 5, 75, gold); rect(130, 36, 47, 4, gold);
    }

    const treeTop = isWinter ? '#e8f7ff' : sn.id === 'spring' ? '#f598c4' : sn.id === 'autumn' ? '#f0a824' : '#3eb86d';
    const treeShade = isWinter ? '#2b4f78' : sn.id === 'spring' ? '#468a6a' : sn.id === 'autumn' ? '#b83c28' : '#1f6642';
    for (const tr of cell.trees) {
      const tx = (tr.x - i * CELL) * SX, ty = (tr.z - j * CELL) * SY;
      rect(tx - 2, ty - 4, 4, 8, ink);
      rect(tx - 8, ty - 14, 16, 11, treeShade);
      rect(tx - 7, ty - 16, 14, 8, treeTop);
      if (!morning && tr.led) glow(tx, ty - 10, 18, '#4da6ff');
    }

    for (const b of cell.buildings) {
      const bx = (b.x - b.w * 0.5 - i * CELL) * SX;
      const bz = (b.z - b.d * 0.5 - j * CELL) * SY;
      const bw = Math.max(12, b.w * SX);
      const bd = Math.max(10, b.d * SY);
      const bh = clamp(b.h * 0.42, 10, 76);
      const topY = bz - bh * 0.5;

      const wall = b.style === STYLE.MEIJI_BRICK ? (morning ? '#9e3e34' : '#732924')
        : b.style === STYLE.TAISHO_STONE ? (morning ? '#dcd6c8' : '#8e8a88')
        : b.style === STYLE.GLASS_CURTAIN ? (morning ? '#3b82b6' : '#1a4269')
        : b.style === STYLE.JR_MONOLITH ? (morning ? '#6a82a4' : '#2a3c5e')
        : b.style === STYLE.NEO_ARCOLOGY ? '#162749' : '#232352';
      const roof = isWinter ? '#d8ecff' : (b.style === STYLE.MEIJI_BRICK ? '#3a495e' : b.style === STYLE.TAISHO_STONE ? '#459e84' : '#5878a8');

      rect(bx - 1, topY - 1, bw + 2, bd + bh * 0.5 + 2, ink);
      rect(bx, topY + bd * 0.45, bw, bh * 0.5 + bd * 0.55, wall);
      rect(bx, topY, bw, bd * 0.48, roof);
      const winC = b.style === STYLE.MEIJI_BRICK || b.style === STYLE.TAISHO_STONE ? gold : (b.style === STYLE.GLASS_CURTAIN ? '#9ef7ff' : pink);
      for (let wy2 = topY + bd * 0.48 + 4; wy2 < bz + bd - 6; wy2 += 9) {
        for (let wx2 = bx + 4; wx2 < bx + bw - 6; wx2 += 8) rect(wx2, wy2, 5, 5, rand(3) ? winC : (morning ? '#5578a4' : '#24365c'));
      }
    }

    g = screen;
    if (tiles.size >= 64) tiles.delete(tiles.keys().next().value);
    tiles.set(k, a);
    return a;
  }

  let keys = {}, stick = null, dx = 0, dy = 0, sprint = false, trail = [], steps = 0, flipped = false;
  function clearInput() { keys = {}; dx = dy = 0; sprint = false; stick = null; $('pad').firstChild.style.transform = ''; $('run').className = ''; }
  function stop(v) { paused = v; clearInput(); $('pause').textContent = v ? '▶' : 'Ⅱ'; }
  function menu(v) { $('atlas').hidden = !v; stop(v); }

  for (const p of PLACES) {
    const b = document.createElement('button');
    b.textContent = p.name;
    b.onclick = () => {
      sound.unlock(); sound.tone(440, 0.12, 'triangle', 880);
      wx = p.x; wy = 0; wz = p.z; trail = []; menu(false);
    };
    $('spots').append(b);
  }
  if ($('interiors')) {
    for (const sp of OPEN_INTERIOR_SPOTS) {
      const b = document.createElement('button');
      b.textContent = '🏛️ ' + sp.short;
      b.onclick = () => {
        sound.unlock(); sound.tone(440, 0.12, 'triangle', 880);
        wx = sp.x; wy = sp.y; wz = sp.z; trail = []; menu(false);
      };
      $('interiors').append(b);
    }
  }

  $('map').onclick = () => menu(true);
  $('back').onclick = () => menu(false);
  $('pause').onclick = () => stop(!paused);
  $('quality').onclick = () => { mode = (mode + 1) % 3; low = mode === 1; $('quality').textContent = ['自動', '軽量', '高密度'][mode]; };
  if ($('time')) $('time').onclick = () => {
    sound.unlock(); timeIdx = (timeIdx + 1) % TIMES.length; tiles.clear();
    $('time').textContent = (timeIdx === 0 ? '🌙 ' : '☀️ ') + TIMES[timeIdx].label;
    sound.tone(timeIdx ? 528 : 396, 0.12, 'sine', timeIdx ? 792 : 264);
  };
  if ($('season')) $('season').onclick = () => {
    sound.unlock(); seasonIdx = (seasonIdx + 1) % SEASONS.length; tiles.clear();
    $('season').textContent = ['❄️ ', '🌸 ', '🌿 ', '🍁 '][seasonIdx] + SEASONS[seasonIdx].label;
    sound.tone(520, 0.11, 'triangle', 660);
  };

  $('run').onpointerdown = e => { e.target.setPointerCapture(e.pointerId); sprint = true; e.target.className = 'active'; };
  $('run').onlostpointercapture = () => { sprint = false; $('run').className = ''; };
  cv.onpointerdown = e => { sound.unlock(); if (stick || paused) return; stick = e; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => {
    if (stick?.pointerId !== e.pointerId) return;
    const u = e.clientX - stick.clientX, v = e.clientY - stick.clientY, r = Math.max(38, Math.hypot(u, v));
    dx = u / r; dy = v / r; $('pad').firstChild.style.transform = `translate(${dx * 31}px,${dy * 31}px)`;
  };
  cv.onlostpointercapture = () => { dx = dy = 0; stick = null; $('pad').firstChild.style.transform = ''; };
  addEventListener('keydown', e => {
    sound.unlock(); keys[e.code] = 1;
    if (!e.repeat && e.code === 'Escape') menu(false);
    if (!e.repeat && e.code === 'KeyM') menu($('atlas').hidden);
    if (!e.repeat && e.code === 'KeyT' && $('time')) $('time').click();
    if (!e.repeat && e.code === 'KeyG' && $('season')) $('season').click();
  });
  addEventListener('keyup', e => delete keys[e.code]);
  addEventListener('blur', clearInput);
  addEventListener('storage', e => {
    if (e.key && e.key !== STATION_STORAGE_KEY) return;
    stationCfg = loadStationConfig();
    rebuildOpenWorld(stationCfg);
    basement = null;
  });

  const particles = Array.from({length: 680}, () => [Math.random(), Math.random(), Math.random()]);
  const hero = ['   krrrrk   ', '  khhhhhhk  ', ' khhhhhhhhk ', ' khhsssshkk ', ' khscsscshk ', '  kssssssk  ', '  krrrrrrrk ', ' kwwwwwwwwkk', ' kwKwwwwKkwk', ' kkKKKKKKkkk', '  kKKgKKKkk ', '  kKKKKKKkk ', '  kbbkkkkbb ', '   kkk kkk  ', '   kkk kkk  '];
  const colors = {k: '#090e23', K: '#244277', h: '#bfd6f6', s: '#ffe8d8', w: '#fff7e7', r: '#ff2542', g: '#ffca61', b: '#1d2347', c: '#16aeed'};
  let walking = 0;

  function update(dt) {
    if (paused || document.hidden) return;
    t += dt;
    const player = {x: wx, y: wy, z: wz};
    trams.update(dt, player);
    wx = player.x;
    wz = player.z;
    const u = dx + (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0);
    const v = dy + (keys.KeyS || keys.ArrowDown || 0) - (keys.KeyW || keys.ArrowUp || 0);
    // A sprint can span more than a metre in a frame. Resolve short steps
    // on each axis against the same shelves, walls and inclines as 3D.
    if (!u && !v) { walking = 0; return; }
    const fast = sprint || keys.ShiftLeft || keys.ShiftRight;
    const indoor = queryLocationZone(wx, wy, wz)?.isIndoors;
    const speed = indoor ? (fast ? 29 : 12) : (fast ? 68 : 28);
    const n = Math.ceil(speed * dt / .38);
    const step = speed * dt / (n * Math.max(1, Math.hypot(u, v)));
    const lastX = wx, lastZ = wz;
    for (let i = 0; i < n; i++) {
      if (u) moveTo(wx + u * step, wz);
      if (v) moveTo(wx, wz + v * step);
    }
    walking = Math.hypot(wx - lastX, wz - lastZ) * 2.5;
    steps += walking;
    if (u) flipped = u < 0;
    if (walking && (!trail.length || steps - trail[trail.length - 1].s > 6)) {
      trail.push({x: wx * SX, y: wz * SY, height: wy, s: steps, t});
      if (trail.length > 36) trail.shift();
    }
  }

  function moveTo(x, z) {
    const y = supportY(x, z, wy);
    // Top-down mode has no jump button. Keep both sides of a stair usable
    // without letting a sideways step drop from one floor to another.
    if (Math.abs(y - wy) > .86 || !isClearHorizontal(x, y, z, .43) || trams.blocks(x, y, z)) return;
    wx = x;
    wy = y;
    wz = z;
  }

  function drawHero(x, y) {
    rect(x - 11, y - 2, 23, 5, '#09112bab');
    const dir = flipped ? -1 : 1, step = walking ? Math.sin(steps * 0.42) * 3 : 0;
    for (const n of [-1, 1]) rect(x + n * 4 - 3, y - 7 + n * step * 0.6, 6, 8, ink);
    for (let n = 0; n < 12; n++) rect(x - dir * (8 + n), y - 15 + Math.sin(t * 7 + n * 0.35) * 2, 2, 4, '#ff355a');
    hero.forEach((line, j) => [...line].forEach((s, i) => { if (colors[s]) rect(x + dir * (i * 2 - 11) - 1, y - 34 + j * 2 - Math.abs(step * 0.55), 2, 2, colors[s]); }));
    glow(x + dir * 4, y - 24, 9, mint);
  }

  function stairways(ow, l, top, below) {
    for (const r of ow.ramps) {
      if (r.yStart >= 0 && r.yEnd >= 0) continue;
      const x = r.minX * SX - l, y = r.minZ * SY - top;
      const w = (r.maxX - r.minX) * SX, h = (r.maxZ - r.minZ) * SY;
      const north = (r.yStart < r.yEnd) !== below;
      const color = below ? gold : mint;
      rect(x - 1, y - 1, w + 2, h + 2, color);
      rect(x, y, w, h, ink);
      for (let i = 1; i < 12; i++) rect(x + 1, y + h * i / 12, w - 2, 1, '#51718d');
      const end = north ? y + h : y;
      rect(x - 2, end - 1, w + 4, 3, color);
      rect(x - 5, y + h / 2 - 6, w + 10, 12, ink);
      const direction = north ? 1 : -1;
      for (let i = 0; i < 4; i++) rect(x + w / 2 - i, y + h / 2 + (i - 3) * direction, 2*i + 1, 1, color);
      rect(x + w / 2, y + h / 2 + (north ? 0 : -3), 1, 4, color);
    }
  }

  // Bake the whole B1 plan only once. The two shopping streets, their
  // connecting passages and each shop doorway come from the collision plan.
  let basement = null;
  function bakeBasement(ow) {
    const floors = ow.slabs.filter(s => s.y < -1);
    const left = Math.floor(Math.min(...floors.map(s => s.minX)) * SX) - 32;
    const top = Math.floor(Math.min(...floors.map(s => s.minZ)) * SY) - 20;
    const map = document.createElement('canvas');
    map.width = Math.ceil(Math.max(...floors.map(s => s.maxX)) * SX) - left + 32;
    map.height = Math.ceil(Math.max(...floors.map(s => s.maxZ)) * SY) - top + 20;
    g = map.getContext('2d');
    for (const s of floors) {
      const x = s.minX * SX - left, y = s.minZ * SY - top;
      const w = (s.maxX - s.minX) * SX, h = (s.maxZ - s.minZ) * SY;
      const main = s.minX < 0 && s.maxX > 0;
      const color = main ? mint : s.maxX < 0 ? '#7ff5c5' : '#ff987e';
      rect(x, y, w, h, main ? '#192c48' : '#33415c');
      for (let i = 0; i < h; i += 8) rect(x, y+i, w, 1, '#16223c66');
      const cx = x + w / 2;
      for (const dir of [-1, 1]) {
        rect(cx + dir * (main ? 5.5 : 2.92) * SX, y + 2, 1, h - 4, color);
      }
      if (!main) {
        for (const dz of [7, h - 8]) {
          rect(cx - 24, y + dz - 6, 48, 12, ink);
          txt(s.maxX < 0 ? '西通り' : '東通り', cx, y + dz + 3, 9, color);
        }
      }
    }
    for (const b of ow.colliders) {
      if (b.yMin > -4.32 || b.yMax < -5.62) continue;
      const x = (b.x - b.w / 2) * SX - left, y = (b.z - b.d / 2) * SY - top;
      const w = Math.max(1, b.w * SX), h = Math.max(1, b.d * SY);
      const wall = b.yMax > -2;
      rect(x, y + 1, w, h, '#071120');
      rect(x, y, w, h, wall ? '#92c3da' : '#bf7959');
      if (w > 2) rect(x, y, w, 1, wall ? mint : gold);
    }
    stairways(ow, left, top, true);
    txt('↑ 札幌駅  1F', -left, 12, gold);
    txt('大通', -left, map.height - 6, mint);
    g = screen;
    return {map, left, top};
  }

  function drawStreetcars(l, top) {
    const {west, east, north, south, radius} = TRAM_CIRCUIT;
    g.save();
    g.translate(-l, -top);
    g.scale(SX, SY);
    for (const {line} of trams.cars.slice(0, 2)) {
      const r = line.radius;
      const x = west + radius, y = north + radius, u = east - radius, v = south - radius;
      g.beginPath();
      g.moveTo(x, y-r);
      g.arcTo(u+r, y-r, u+r, v, r);
      g.arcTo(u+r, v+r, x, v+r, r);
      g.arcTo(x-r, v+r, x-r, y, r);
      g.arcTo(x-r, y-r, x, y-r, r);
      g.closePath();
      g.strokeStyle = '#9cb7cc';
      g.lineWidth = 2;
      g.stroke();
      g.strokeStyle = '#203454';
      g.lineWidth = 1.28;
      g.stroke();
    }
    for (const stop of TRAM_STOPS) {
      for (const d of [-5.71, 5.71]) {
        const x = stop.x + stop.nx * d, z = stop.z + stop.nz * d;
        g.fillStyle = '#ffce61';
        if (stop.nx) g.fillRect(x - .68, z - 7.5, 1.36, 15);
        else g.fillRect(x - 7.5, z - .68, 15, 1.36);
      }
    }
    for (const car of trams.cars) {
      g.save();
      g.transform(car.tx, car.tz, -car.tz, car.tx, car.x, car.z);
      g.fillStyle = '#08172e';
      g.fillRect(-7.1, -1.35, 14.2, 2.7);
      g.fillStyle = car.dir > 0 ? mint : pink;
      for (const left of [-6.6, .36]) g.fillRect(left, -1.15, 6.24, 2.3);
      g.fillStyle = '#dbeded';
      for (const left of [-5.8, .81]) g.fillRect(left, -.7, 4.99, 1.4);
      g.fillStyle = '#fff3c6';
      g.fillRect(6.61, -.85, .68, 1.7);
      g.restore();
    }
    g.restore();
  }

  function drawOpenWorldCutaways(l, top, zone) {
    const ow = getOpenWorld();
    if (wy < -1.8) {
      basement ??= bakeBasement(ow);
      rect(0, 0, W, H, '#030c21e8');
      g.drawImage(basement.map, basement.left - l, basement.top - top);
      return;
    }
    const floor = zone?.floorY ?? wy;
    for (const s of ow.slabs) {
      if (s.y < -1 || Math.abs(s.y - floor) > 1.8) continue;
      const sx0 = s.minX * SX - l, sy0 = s.minZ * SY - top;
      const sw = (s.maxX - s.minX) * SX, sh = (s.maxZ - s.minZ) * SY;
      if (sx0 + sw < 0 || sx0 > W || sy0 + sh < 0 || sy0 > H) continue;
      rect(sx0, sy0, sw, sh, '#182b4dcc');
    }
    for (const trm of ow.trims) {
      if (trm.y > floor + 3.2 || trm.y < floor - .5 || trm.portal) continue;
      const sx0 = (trm.x - trm.w * 0.5) * SX - l, sy0 = (trm.z - trm.d * 0.5) * SY - top;
      const sw = Math.max(2, trm.w * SX), sh = Math.max(2, trm.d * SY);
      if (sx0 + sw < 0 || sx0 > W || sy0 + sh < 0 || sy0 > H) continue;
      rect(sx0, sy0, sw, sh, '#' + trm.col.toString(16).padStart(6, '0'));
    }
    for (const c of ow.colliders) {
      if (c.yMin > floor + 1.68 || c.yMax < floor + .38) continue;
      const x = (c.x - c.w * .5) * SX - l, y = (c.z - c.d * .5) * SY - top;
      if (x > W || x + c.w * SX < 0 || y > H || y + c.d * SY < 0) continue;
      rect(x, y, Math.max(1, c.w * SX), Math.max(1, c.d * SY), '#517796');
    }
    if (floor < 1.5) {
      drawStreetcars(l, top);
      stairways(ow, l, top, false);
    }
    // Live 4-Track Futuristic Trains using saved stationCfg!
    stationCfg.trains.forEach((tr, ti) => {
      const ty = TRACK_Z[ti] * SY - top;
      if (ty < -24 || ty > H + 24) return;
      rect(0, ty - 4, W, 8, '#142340');
      const trainWorldX = TRACK_DIR[ti] * (((t * tr.speed + ti * 480) % 2400) - 1200);
      const lenPx = tr.cars * (CAR_LENGTH + CAR_GAP) * SX;
      const tx = trainWorldX * SX - lenPx * 0.5 - l;
      rect(tx, ty - 5, lenPx, 10, tr.bodyColor);
      rect(tx + 3, ty - 1, lenPx - 6, 3, tr.glowColor);
      glow(tx + lenPx * 0.5, ty, 24, tr.glowColor);
    });
    // Station title label
    const stY = -650 * SY - top;
    if (stY > -40 && stY < H + 40) txt(stationCfg.stationTitleJa, -l, stY, 12, stationCfg.accent);
  }

  function draw() {
    if (paused || document.hidden) return;
    const X = wx * SX, Y = wz * SY;
    const l = round(X) - Math.floor(W / 2), top = round(Y) - Math.floor(H / 2);
    for (let j = Math.floor(top / D); j * D < top + H; j++) {
      for (let i = Math.floor(l / B); i * B < l + W; i++) g.drawImage(tile(i, j), i * B - l, j * D - top);
    }
    const zone = queryLocationZone(wx, wy, wz);
    drawOpenWorldCutaways(l, top, zone);
    for (const p of trail) if (t - p.t < 6 && Math.abs(p.height - wy) < 1)
      rect(p.x - l - 2 + (Math.floor(p.s / 6) % 2) * 3, p.y - top, 2, 3, '#09162dbb');
    g.save();
    g.translate(round(X) - l, round(Y) - top);
    if (zone?.isIndoors) g.scale(.5, .5);
    drawHero(0, 0);
    g.restore();

    const sn = SEASONS[seasonIdx];
    const pCol = sn.id === 'winter' ? '#f4feffdf' : sn.id === 'spring' ? '#ffb7d9dd' : sn.id === 'autumn' ? '#ffb84add' : '#7effd4bb';
    const wind = 20 + Math.sin(t * 0.51) * 14;
    if (!zone?.isIndoors) for (let n = 0; n < Math.min(particles.length, (W * H) / (low ? 950 : 340)); n++) {
      const [a, b, z] = particles[n], q = 0.4 + z;
      const sx = mod(a * W - t * wind * q - l * q, W);
      const sy = mod(b * H + t * (sn.id === 'summer' ? -12 : 34 + z * 56) - top * q, H);
      rect(sx, sy, z > 0.82 ? 2 : 1, z > 0.72 ? 3 : 1, pCol);
    }

    const ci = Math.floor(wx / CELL), cj = Math.floor(wz / CELL);
    const label = zone ? (zone.id.startsWith('station') ? stationCfg.stationTitleJa : zone.name) : districtName(ci, cj);
    const temp = timeIdx === 1 ? sn.tempDay : sn.tempNight;
    const ns = cj <= -1 ? `北${Math.abs(cj)}条` : cj === 0 ? '大通' : `南${cj}条`;
    const ew = ci <= 0 ? `西${Math.abs(ci) + 1}丁目` : `東${ci}丁目`;
    const alt = Math.abs(wy) > 0.6 ? `${wy > 0 ? '+' : ''}${Math.round(wy)}m` : '地上';
    const pos = `${ns}${ew} • ${alt} • ${sn.label}/${TIMES[timeIdx].label} ${temp}`;
    if ($('zone').textContent !== label) $('zone').textContent = label;
    if ($('pos').textContent !== pos) $('pos').textContent = pos;
  }

  if (innerWidth >= 850 && !navigator.maxTouchPoints) $('hint').textContent = 'WASD 移動　SHIFT 疾走　T 朝/夜　G 四季　M 都市図';
  new GameLoop(update, draw, 60).start();
}

// Carol 2D Seamless Open-World Classic Mode — automatic roof-cutaway interiors,
// Chikaho B1F underground tunnel cutaway, and shared live Neo Sapporo Station config!
import {clamp, GameLoop, Sound} from './engine.js';
import {CELL, STYLE, ZONE, SEASONS, TIMES, PLACES, districtName, getCell} from './map.js';
import {CHIKAHO_HOLES, OPEN_INTERIOR_SPOTS, CUTAWAY_ZONES, queryLocationZone, getOpenWorld} from './interiors.js';
import {TRACK_Z, TRACK_DIR, CAR_LENGTH, CAR_GAP, loadStationConfig} from './station.js';

export function start() {
  const $ = id => document.getElementById(id), cv = $('city'), screen = cv.getContext('2d', {alpha: false});
  const sound = new Sound();
  const B = 264, D = 216, SX = B / CELL, SY = D / CELL;
  let g = screen, W = 400, H = 300;
  let wx = PLACES[0].x, wy = 0, wz = PLACES[0].z; // Real continuous 1:1 world meters (x, y, z)!
  let t = 0, low = false, mode = 0, paused = false;
  let timeIdx = 0, seasonIdx = 0;
  let stationCfg = loadStationConfig();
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

    // Draw 6 Chikaho glass stairwell pavilions strictly on the pedestrian sidewalks (|x| ∈ [10.6m, 15.6m])!
    for (const h of CHIKAHO_HOLES) {
      if (h.maxX >= i * CELL && h.minX <= (i + 1) * CELL && h.maxZ >= j * CELL && h.minZ <= (j + 1) * CELL) {
        const hx = (h.minX - i * CELL) * SX, hy = (h.minZ - j * CELL) * SY;
        const hw = Math.max(6, (h.maxX - h.minX) * SX), hd = Math.max(10, (h.maxZ - h.minZ) * SY);
        rect(hx - 1, hy - 1, hw + 2, hd + 2, mint);
        rect(hx, hy, hw, hd, '#061028');
        glow(hx + hw * 0.5, hy + hd * 0.5, 16, mint);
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
  addEventListener('storage', () => { stationCfg = loadStationConfig(); tiles.clear(); });

  const particles = Array.from({length: 680}, () => [Math.random(), Math.random(), Math.random()]);
  const hero = ['    kkkkk   ', '   kwwwwwk  ', '  kwwoooooK ', '  kwoooooook', '  koKKKKKKKk', '  koKcCccKKk', '  koKKKKKKk ', '   koooook  ', '  krrRRrrrk ', ' kkoooooookk', ' kwokkkkokwk', ' kkoKCCKookk', '  koKKKKook ', '  koooooook ', '   kkk kkk  '];
  const colors = {k: '#090e23', K: '#283156', w: '#fff1cd', o: '#ff9b35', r: '#ff315d', R: '#ff9972', C: '#ebffff', c: mint};
  let walking = 0;

  function update(dt) {
    if (paused || document.hidden) return;
    t += dt;
    const u = dx + (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0);
    const v = dy + (keys.KeyS || keys.ArrowDown || 0) - (keys.KeyW || keys.ArrowUp || 0);
    const s = (dt * (sprint || keys.ShiftLeft || keys.ShiftRight ? 68 : 28)) / Math.max(1, Math.hypot(u, v));
    const nx = clamp(wx + u * s, -24 * CELL, 24 * CELL);
    const nz = clamp(wz + v * s, -24 * CELL, 24 * CELL);
    walking = Math.hypot(nx - wx, nz - wz) * 2.5;
    steps += walking;
    if (u) flipped = u < 0;
    if (walking && (!trail.length || steps - trail[trail.length - 1].s > 6)) {
      trail.push({x: wx * SX, y: wz * SY, s: steps, t});
      if (trail.length > 36) trail.shift();
    }
    wx = nx; wz = nz;
    // Automatically descend/ascend seamlessly when crossing any of the 6 sidewalk Chikaho stairwell portals!
    for (const h of CHIKAHO_HOLES) {
      if (wx >= h.minX && wx <= h.maxX && wz >= h.minZ && wz <= h.maxZ) {
        const p = (wz - h.minZ) / (h.maxZ - h.minZ);
        wy = (h.dir === 'south' ? p : 1 - p) * -6.0;
      }
    }
  }

  function drawHero(x, y) {
    rect(x - 11, y - 2, 23, 5, '#09112bab');
    const dir = flipped ? -1 : 1, step = walking ? Math.sin(steps * 0.42) * 3 : 0;
    for (const n of [-1, 1]) rect(x + n * 4 - 3, y - 7 + n * step * 0.6, 6, 8, ink);
    for (let n = 0; n < 12; n++) rect(x - dir * (8 + n), y - 15 + Math.sin(t * 7 + n * 0.35) * 2, 2, 4, '#ff355a');
    hero.forEach((line, j) => [...line].forEach((s, i) => { if (colors[s]) rect(x + dir * (i * 2 - 11) - 1, y - 34 + j * 2 - Math.abs(step * 0.55), 2, 2, colors[s]); }));
    glow(x + dir * 4, y - 24, 9, mint);
  }

  function drawOpenWorldCutaways(l, top) {
    const ow = getOpenWorld();
    const zone = queryLocationZone(wx, wy, wz);
    // Draw live underground Chikaho X-ray tube seamlessly when player is underground!
    if (wy < -1.8) {
      rect(-16.5 * SX - l, -606 * SY - top, 33 * SX, 626 * SY, '#0b1836ee');
      txt('地下歩行空間 チ・カ・ホ (B1F・歩道6出入口直結)', -l, wz * SY - top - 28, 11, '#8efaff');
    }
    // Always draw 3-level Neo Sapporo Station + open-world hollow footprints & automatic roof cutaway!
    for (const s of ow.slabs) {
      if (s.y < -1 || s.y > 40) continue;
      const sx0 = s.minX * SX - l, sy0 = s.minZ * SY - top;
      const sw = (s.maxX - s.minX) * SX, sh = (s.maxZ - s.minZ) * SY;
      if (sx0 + sw < 0 || sx0 > W || sy0 + sh < 0 || sy0 > H) continue;
      rect(sx0, sy0, sw, sh, '#182b4dcc');
    }
    for (const trm of ow.trims) {
      if (trm.y > 22 || trm.y < -0.5) continue;
      if (zone && !zone.isIndoors && trm.y > 17) continue;
      const sx0 = (trm.x - trm.w * 0.5) * SX - l, sy0 = (trm.z - trm.d * 0.5) * SY - top;
      const sw = Math.max(2, trm.w * SX), sh = Math.max(2, trm.d * SY);
      if (sx0 + sw < 0 || sx0 > W || sy0 + sh < 0 || sy0 > H) continue;
      rect(sx0, sy0, sw, sh, '#' + trm.col.toString(16).padStart(6, '0'));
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
    for (const p of trail) if (t - p.t < 6) rect(p.x - l - 2 + (Math.floor(p.s / 6) % 2) * 3, p.y - top, 2, 3, '#09162dbb');

    drawOpenWorldCutaways(l, top);
    drawHero(round(X) - l, round(Y) - top);

    const sn = SEASONS[seasonIdx];
    const pCol = sn.id === 'winter' ? '#f4feffdf' : sn.id === 'spring' ? '#ffb7d9dd' : sn.id === 'autumn' ? '#ffb84add' : '#7effd4bb';
    const wind = 20 + Math.sin(t * 0.51) * 14;
    for (let n = 0; n < Math.min(particles.length, (W * H) / (low ? 950 : 340)); n++) {
      const [a, b, z] = particles[n], q = 0.4 + z;
      const sx = mod(a * W - t * wind * q - l * q, W);
      const sy = mod(b * H + t * (sn.id === 'summer' ? -12 : 34 + z * 56) - top * q, H);
      rect(sx, sy, z > 0.82 ? 2 : 1, z > 0.72 ? 3 : 1, pCol);
    }

    const ci = Math.floor(wx / CELL), cj = Math.floor(wz / CELL);
    const zone = queryLocationZone(wx, wy, wz);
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

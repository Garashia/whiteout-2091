// Getting on: buses and trams one can walk about in, sit down in and leave at any stop.
// While somebody rides, the vehicle's own metres are what counts: +u forward, +v to the right.
import {BUS_LINES, busRoute, busStops, createBuses} from './bus-line.js';
import {createCoachwork} from './vehicles.js';
import {TRAM_STOPS} from './tram-loop.js';
import {TIMES} from './map.js';
import {yen} from './purse.js';

const HALF = Math.PI / 2, TRAM_LOOK = {seat: [0x7a2f3a, 0xe0b070], weave: 3, wood: 0xb98a5a};
const LAYOUT = {
  tram: {fare: 230, name: '市電', doors: [-3.72, 3.72], sides: [-1, 1], step: 1.02, floor: () => .50, rooms: [[-5.75, 5.75, -.44, .44], [-4.28, -3.16, -1, 1], [3.16, 4.28, -1, 1], [-.3, .3, -.8, .8]],
    seats: [-1, 1].flatMap(s => [-2.55, -1.95, -1.35, -.75, .75, 1.35, 1.95, 2.55, -5.70, -5.15, 5.15, 5.70].map(u => ({u, v: s * .97, turn: s > 0 ? HALF : -HALF}))), ends: [[5.90, 2.58, -HALF], [-5.90, 2.58, HALF]], hold: [1.95, 2.24]},
  bus: {fare: 240, name: 'バス', doors: [4.17, -.07], sides: [-1], step: .98, floor: u => u < -2.62 ? .60 : .36, rooms: [[-2.7, 3.02, -.42, .42], [-4.25, -2.6, -.15, .15], [-.52, .36, -1, .42], [2.62, 4.4, -1, -.44], [2.62, 3.02, -1, .42]],
    seats: [...[.95, 1.72, 2.50].map(u => ({u: u - .12, v: .92, turn: 0})), ...[1.35, 2.15].map(u => ({u, v: -.92, turn: 0})), {u: -1.62, v: .92, turn: 0}, ...[-3.05, -3.85].flatMap(u => [-.94, -.52, .52, .94].map(v => ({u, v, turn: 0}))), ...[-.92, -.46, 0, .46, .92].map(v => ({u: -4.66, v, turn: 0}))], ends: [[3.33, 2.42, -HALF]]}
};
const TIPS = {駅前通北: '百貨店とオフィス街はこちらです。', 時計台通: '時計台は東へ三分です。', 大通公園: 'チカホ、バスはお乗りかえです。', 狸小路: 'アーケードの三丁目口です。', 南三条東: '創成川の水辺はこの先です。', 創成川南: '橋の上からネオンが映えます。', 創成川公園: '水辺へは階段で降りられます。', 北一条東: 'お足もとにお気をつけください。', 駅東口: '特急はお乗りかえです。', 北四条東: '赤煉瓦の醸造所はこちらです。'};

export function createRides(life, host) {
  const {T, scene, state, tramLoop, camera} = host, {ui, foley, purse, people, act} = life;
  const coach = createCoachwork(T), group = new T.Group(); scene.add(group);
  const service = createBuses({trams: tramLoop.cars});
  let on = null, saloon = null, ready = false, stops = [], signs = [], requested = false, spoken = '', lit = -1;

  // -- Pictures --------------------------------------------------------------------
  function plate(w, h, paint, glow = 1) {
    const cv = document.createElement('canvas'), k = 256 / h > 640 ? 640 : Math.min(420, 220 / h); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: tex, color: new T.Color(glow, glow, glow)}));
    mesh.show = (...a) => { paint(cv.getContext('2d'), cv.width, cv.height, ...a); tex.needsUpdate = true; return mesh; };
    return mesh;
  }
  const fit = (g, s, x, y, w, font, size) => { let k = size; do { g.font = `${font} ${k}px "Hiragino Sans","Noto Sans JP",sans-serif`; } while (g.measureText(s).width > w && --k > 7); g.fillText(s, x, y); };
  const led = (g, w, h, number, text, small = '') => { g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.fillStyle = '#ffc267'; if (number) { g.textAlign = 'left'; fit(g, number, h * .18, h * .53, h * 1.3, '800', h * .78); } g.textAlign = 'center'; const x = number ? (w + h * 1.25) / 2 : w / 2; fit(g, text, x, h * (small ? .40 : .53), w - h * (number ? 1.5 : .3), '700', h * (small ? .48 : .66)); if (small) { g.fillStyle = '#e8e4da'; fit(g, small, x, h * .80, w - h * .4, '500', h * .22); } };

  Promise.all(['bus', 'tram'].map(coach.parts)).then(([bus, tram]) => {
    for (const b of service.buses) {
      const look = b.line.look, mesh = new T.Group(); b.mesh = mesh; b.kind = 'bus'; mesh.name = 'bus.' + b.line.id;
      b.inside = coach.assemble(bus.get('bus'), look, {only: ['inside']}); mesh.add(coach.assemble(bus.get('bus'), look, {only: ['shell']}), b.inside);
      b.leaves = [[4.17, -1], [4.17, 1], [-.07, -1], [-.07, 1]].map(([u, s]) => { const l = coach.assemble(bus.get('busleaf'), look); l.scale.x = s * (u > 0 ? 1 : 1.18); l.userData = {u, s, w: u > 0 ? .5 : .62}; mesh.add(l); return l; });
      const front = plate(1.84, .27, led).show(b.line.id, b.line.name), back = plate(1.2, .25, led).show(b.line.id, b.line.short); front.position.set(5.155, 2.57, 0); front.rotation.y = HALF; back.position.set(-5.30, 2.57, 0); back.rotation.y = -HALF;
      b.board = plate(.92, .20, led); b.board.position.set(3.345, 2.42, 0); b.board.rotation.y = -HALF; mesh.add(front, back); b.inside.add(b.board);
      group.add(mesh);
    }
    saloon = coach.assemble(tram.get('tram'), TRAM_LOOK); saloon.visible = false; saloon.doors = saloon.children.filter(m => /^d\d/.test(m.userData.group));
    saloon.boards = LAYOUT.tram.ends.map(([u, y, r]) => { const p = plate(1.0, .19, led); p.position.set(u, y, 0); p.rotation.y = r; saloon.add(p); return p; }); group.add(saloon);
    // Shelters where the buses call; the four bays at the station have their own.
    for (const s of busStops()) {
      const g = new T.Group(), yaw = Math.atan2(-s.nx, -s.nz); g.rotation.y = Math.PI + yaw; g.position.set(s.x + s.nx * 4.35, 0, s.z + s.nz * 4.35);
      if (!s.plaza) {
        const shelter = coach.assemble(bus.get('stop'), {wood: 0xa8794c}, {only: ['shell']}), pole = coach.assemble(bus.get('stop'), {}, {only: ['pole']});
        // The model faces +Y in Blender, −Z here; the bus stands on that side.
        shelter.position.set(0, 0, .2); pole.position.set(-3.5, 0, -1.45); g.add(shelter, pole);
        const ids = [...new Set(s.lines.map(q => q.line.id))].join('・');
        const round = plate(.56, .56, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f5f3ea'; c.beginPath(); c.arc(w / 2, h / 2, w * .49, 0, 7); c.fill(); c.fillStyle = '#1f6f6a'; c.beginPath(); c.arc(w / 2, h / 2, w * .42, 0, 7); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, ids, w / 2, h * .42, w * .7, '800', h * .3); fit(c, 'のりば', w / 2, h * .68, w * .6, '700', h * .15); }).show(); round.material.transparent = true;
        const name = plate(.58, .22, (c, w, h) => { c.fillStyle = '#f5f3ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#23282d'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, s.name, w / 2, h * .53, w * .92, '700', h * .5); }).show();
        const table = plate(.40, .72, (c, w, h) => { c.fillStyle = '#f7f5ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#23282d'; c.textAlign = 'left'; c.textBaseline = 'top'; let y = h * .03; for (const q of s.lines) { c.fillStyle = '#' + (q.line.look.band).toString(16).padStart(6, '0'); c.fillRect(w * .04, y, w * .92, h * .06); c.fillStyle = '#fff'; fit(c, `${q.line.id} ${q.line.name}`, w * .07, y + h * .012, w * .86, '700', h * .036); y += h * .075; c.fillStyle = '#23282d'; for (let k = 0; k < 6; k++) { c.font = `600 ${h * .028}px monospace`; c.fillText(`${String(7 + k * 3).padStart(2, '0')}  ${[4, 11, 19, 26, 34, 41, 49, 56].map(m => String((m + k * 3 + q.index) % 60).padStart(2, '0')).join(' ')}`, w * .06, y); y += h * .037; } y += h * .02; } }).show();
        const place = (m, x, y, z, r) => { m.position.set(x, y, z); m.rotation.y = r; g.add(m); };
        for (const f of [1, -1]) { const at = f > 0 ? 0 : Math.PI; const q = f > 0 ? [round, name, table] : [round.clone(), name.clone(), table.clone()]; place(q[0], -3.5, 2.62, -1.45 + f * .031, at); place(q[1], -3.5, 2.15, -1.45 + f * .028, at); place(q[2], -3.5, 1.43, -1.45 + f * .028, at); }
        const map = plate(.70, 1.18, (c, w, h) => { c.fillStyle = '#10262e'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0e6c8'; c.textAlign = 'center'; fit(c, 'ネオ札幌 ' + s.name, w / 2, h * .08, w * .9, '700', h * .045); s.lines.slice(0, 2).forEach((q, n) => { const x = w * (s.lines.length > 1 ? .26 + n * .44 : .32), list = busRoute(q.line).stops; c.strokeStyle = '#e8a03a'; c.lineWidth = w * .02; c.beginPath(); c.moveTo(x, h * .16); c.lineTo(x, h * .92); c.stroke(); list.forEach((t, k) => { const y = h * (.16 + .76 * k / (list.length - 1)); c.fillStyle = t.name === s.name ? '#ff6a4a' : '#f0e6c8'; c.beginPath(); c.arc(x, y, w * .022, 0, 7); c.fill(); c.textAlign = 'left'; fit(c, t.name, x + w * .05, y + h * .01, w * (s.lines.length > 1 ? .34 : .56), '600', h * .026); }); }); }, 1.05).show();
        place(map, 1.62, 1.36, .2 + .612, Math.PI); map.position.z = .2 + .66 - .05;
      }
      g.updateMatrixWorld(true); group.add(g); signs.push(g);
    }
    ready = true;
  }).catch(e => console.warn('No buses today', e));
  stops = busStops();

  // -- Where things are ---------------------------------------------------------------
  const heading = c => Math.atan2(-c.tz, c.tx);
  const world = (c, u, v) => [c.x + u * c.tx - v * c.tz, c.z + u * c.tz + v * c.tx];
  const local = (c, x, z) => [(x - c.x) * c.tx + (z - c.z) * c.tz, (z - c.z) * c.tx - (x - c.x) * c.tz];
  const within = (L, u, v, r = 0) => L.rooms.some(([a, b, c, d]) => u >= a - r && u <= b + r && v >= c - r && v <= d + r);
  const kindOf = c => c.kind ?? 'tram';
  /** Trams stop for six seconds with every door open. */
  const open = c => kindOf(c) === 'bus' ? c.door : c.stop ? Math.min(1, Math.max(0, Math.min(c.since ?? 0, c.rest ?? 6) / .8)) : 0;
  const stopName = c => kindOf(c) === 'bus' ? (c.halted ? c.route.stops[c.next].name : null) : c.stop?.name ?? null;
  function nextName(c) {
    if (kindOf(c) === 'bus') return c.route.stops[c.halted ? (c.next + 1) % c.route.stops.length : c.next];
    const {intervals} = c.line, n = intervals.length; for (let k = 1; k < n; k++) { const q = intervals[((c.interval + c.dir * k) % n + n) % n]; if (q.station) return {name: q.station.name, tip: TIPS[q.station.name] ?? ''}; }
    return {name: '', tip: ''};
  }
  /** Which way the platform is: trams open towards their island. */
  const kerb = c => kindOf(c) === 'bus' ? -1 : c.stop ? Math.sign(local(c, c.stop.x, c.stop.z)[1]) * -1 || 1 : 1;

  // -- Company on board -----------------------------------------------------------------
  const company = [];
  function fill() {
    const e = host.env(), L = on.layout, warm = e.season === 2 || e.season === 1 && !e.night, cast = warm ? ['summer_woman', 'summer_man', 'summer_student', 'summer_elder', 'summer_youth'] : ['shopper', 'office_man', 'student', 'grandma', 'neighbour', 'young_man', 'grandpa'];
    const seats = L.seats.map((s, k) => [Math.sin(k * 12.9 + on.seed) * 43758.5 % 1, s]).sort((a, b) => a[0] - b[0]).slice(0, e.night ? 4 : 5).map(q => q[1]);
    seats.forEach((s, k) => { const p = people.enter({figure: cast[Math.floor(on.seed * 7 + k * 3) % cast.length], seed: (on.seed * .37 + k * .23) % 1, x: state.x, y: -40, z: state.z, yaw: 0}); if (!p) return; p.move.sit = true; p.move.drop = .39; p.move.act = [undefined, 'fold', undefined, 'clasp', 'fold'][k % 5]; company.push({p, s}); });
    if (L.hold) for (const [u, v] of [[1.95, .60], [-2.6, -.60]].slice(0, e.night ? 1 : 2)) { const p = people.enter({figure: cast[Math.floor(on.seed * 5 + u) % cast.length], seed: (on.seed + .4) % 1, x: state.x, y: -40, z: state.z, yaw: 0}); if (p) { p.move.act = 'strap'; company.push({p, s: {u, v, turn: v > 0 ? HALF : -HALF, stand: true}}); } }
  }
  const clearOut = () => { for (const {p} of company) people.leave(p); company.length = 0; };

  // -- Boarding, sitting, leaving ----------------------------------------------------------
  function board(c, door) {
    return life.run(async () => {
      const kind = kindOf(c), L = LAYOUT[kind];
      if (kind === 'bus') c.hold = 5; else tramLoop.hold(c, 4);
      life.face(...world(c, L.doors[door], 0)); foley.pass(); await ui.fade(true);
      const paid = purse.can(L.fare); if (paid) purse.spend(L.fare);
      on = {c, kind, layout: L, u: L.doors[door], v: kerb(c) * .55, h: heading(c), seat: null, seed: Math.abs(c.x * 7.13 + c.z) % 97, from: stopName(c)}; requested = false; spoken = '';
      if (kind === 'tram') { c.mesh.visible = false; saloon.visible = true; }
      life.crowd.clear(); fill(); carry(0, 0, 0); host.aim(on.h - HALF, -.02); host.facing = on.h - HALF; host.cut();
      await ui.fade(false);
      ui.flash(kind === 'bus' ? `${c.line.id} ${c.line.name}` : '市電 外回り・内回り', paid ? `運賃 ${yen(L.fare)}（残高 ${yen(purse.data.money)}）` : '運転士さん「今日はそのままどうぞ。気をつけて」');
      purse.note(kind === 'bus' ? `${c.line.id}番のバス「${c.line.name}」に乗った。` : '市電に乗って、街を一周した。', '乗りもの');
    });
  }
  function alight(door) {
    return life.run(async () => {
      const {c, layout: L} = on, side = kerb(c); if (kindOf(c) === 'bus') c.hold = 2; else tramLoop.hold(c, 1.5);
      const name = stopName(c); await ui.fade(true);
      let [x, z] = world(c, L.doors[door], side * (c.halfWidth ?? 1.35) + side * .75); const y = kindOf(c) === 'bus' ? 0 : .07;
      off(); Object.assign(state, {x, y, z, vy: 0}); host.aim(Math.atan2(-side * -c.tz, -side * c.tx), .02); host.facing = Math.atan2(-side * -c.tz, -side * c.tx); host.cut();
      await ui.fade(false); if (name) ui.flash(name, 'で降りた');
    });
  }
  function off() {
    if (!on) return; if (on.kind === 'tram') { on.c.mesh.visible = true; saloon.visible = false; } if (on.seat) { on.seat = null; act.sit = false; } clearOut(); on = null; ui.hush();
  }
  function sit(s) {
    on.seat = s; act.sit = true; act.drop = .39 / 1.105; foley.cloth(); carry(0, 0, 0); host.aim(on.h - HALF + s.turn, -.02); host.facing = on.h - HALF + s.turn;
  }
  const rise = () => { const s = on.seat; on.seat = null; act.sit = false; foley.cloth(); on.u = s.u; for (let v = s.v; ; v -= Math.sign(s.v) * .05) { if (within(on.layout, s.u, v) || Math.abs(v) < .06) { on.v = v; break; } } if (!within(on.layout, on.u, on.v)) on.u = Math.max(on.u, -4.2); };

  /** Moves the visitor with the vehicle; (mx, mz) is their own step in the world. */
  function carry(mx, mz, dt) {
    const {c, layout: L} = on, h = heading(c), dh = Math.atan2(Math.sin(h - on.h), Math.cos(h - on.h)); on.h = h; if (dh) host.turn(dh);
    let walked = 0;
    if (on.seat) { on.u = on.seat.u; on.v = on.seat.v; host.facing = h - HALF + on.seat.turn; }
    else {
      const du = mx * c.tx + mz * c.tz, dv = mz * c.tx - mx * c.tz, u0 = on.u, v0 = on.v;
      if (within(L, on.u + du, on.v + dv)) { on.u += du; on.v += dv; } else if (within(L, on.u + du, on.v)) on.u += du; else if (within(L, on.u, on.v + dv)) on.v += dv;
      walked = dt ? Math.hypot(on.u - u0, on.v - v0) / dt : 0;
      if (walked > .05) { const a = Math.atan2(-mx, -mz) - host.facing; host.facing += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-15 * dt)); }
    }
    [state.x, state.z] = world(c, on.u, on.v); state.y = L.floor(on.u); state.vy = 0; state.liftTargetY = null;
    return walked;
  }

  // -- Waiting at a stop: the clock runs on for everybody ------------------------------------
  function pass(there, limit = 700) {
    let t = 0;
    for (; t < limit; t += .1) { tramLoop.update(.1, null); service.update(.1, null); if (there()) break; }
    return t;
  }
  function waitFor(what, there) {
    return life.run(async () => {
      act.act = 'phone'; await life.wait(.5); await ui.fade(true); const t = pass(there); host.cut(); await life.wait(.2); act.act = undefined; await ui.fade(false);
      ui.flash(what, `${t < 60 ? Math.ceil(t / 10) * 10 + '秒' : Math.round(t / 60) + '分'}ほど待った`);
    });
  }
  const tramStop = (x, z) => { let best = null, r = 11; for (const s of TRAM_STOPS) { const d = Math.hypot(x - s.x, z - s.z), across = Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz); if (d < r && across > 4.3 && across < 7) { r = d; best = s; } } return best; };

  life.providers.push(s => {
    if (!ready) return null;
    if (on) {
      const {c, layout: L} = on;
      if (on.seat) return {label: open(c) > .5 ? `立って降りる（${stopName(c)}）` : '立ち上がる', near: 0, run: () => { const o = open(c) > .5; rise(); if (o) alight(L.doors.reduce((a, d, k) => Math.abs(d - on.u) < Math.abs(L.doors[a] - on.u) ? k : a, 0)); }};
      const door = L.doors.findIndex(d => Math.abs(on.u - d) < .9 && (on.kind === 'tram' || on.v < .1));
      if (door >= 0 && open(c) > .5) return {label: `${stopName(c)}で降りる`, near: 0, run: () => alight(door)};
      let best = null, r = .95; for (const q of L.seats) { if (company.some(m => m.s === q)) continue; const d = Math.hypot(q.u - on.u, q.v - on.v); if (d < r) { r = d; best = q; } }
      if (best) return {label: '座る', near: .3, run: () => sit(best)};
      if (!requested && !open(c)) return {label: '降車ボタンを押す', near: 1, run: () => { requested = true; act.act = 'press'; setTimeout(() => { act.act = undefined; }, 500); foley.stop(); ui.voice('つぎ、とまります。バスが止まるまで、そのままお待ちください。'.replace('バス', L.name), on.kind === 'bus' ? '自動放送' : '車掌'); }};
      return null;
    }
    if (Math.abs(s.y) > .6) return null;
    for (const c of [...service.buses, ...tramLoop.cars]) {
      if (Math.abs(c.x - s.x) > 9 || Math.abs(c.z - s.z) > 9 || open(c) < .5) continue;
      const L = LAYOUT[kindOf(c)], [u, v] = local(c, s.x, s.z), k = L.doors.findIndex(d => Math.abs(u - d) < 1.5);
      if (k >= 0 && Math.abs(v) < (kindOf(c) === 'bus' ? 4.5 : 3.8) && Math.sign(v) === kerb(c)) return {label: kindOf(c) === 'bus' ? `${c.line.id} ${c.line.name}に乗る（${yen(L.fare)}）` : `市電に乗る（${yen(L.fare)}）`, near: .1, run: () => board(c, k)};
    }
    const t = tramStop(s.x, s.z), side = t && Math.sign((s.x - t.x) * t.nx + (s.z - t.z) * t.nz);
    if (t && !tramLoop.cars.some(c => c.stop === t)) return {label: '次の市電を待つ', near: 1.3, run: () => waitFor('市電がまいります', () => tramLoop.cars.some(c => Math.hypot(c.x - t.x, c.z - t.z) < 34 && Math.sign((c.x - t.x) * t.nx + (c.z - t.z) * t.nz) === side && !c.stop && ((t.x - c.x) * c.tx + (t.z - c.z) * c.tz) > 12))};
    for (const q of stops) {
      const u = (s.x - q.x) * q.tx + (s.z - q.z) * q.tz, w = (s.x - q.x) * q.nx + (s.z - q.z) * q.nz; if (Math.abs(u) > 6.5 || w < 1.2 || w > 6) continue;
      if (service.buses.some(b => b.halted && q.lines.some(l => l === b.route.stops[b.next]))) return null;
      return {label: `次のバスを待つ（${q.name}）`, near: 1.4, run: () => waitFor('バスがまいります', () => service.buses.some(b => !b.halted && q.lines.some(l => l === b.route.stops[b.next]) && Math.hypot(b.x - q.x, b.z - q.z) < 46))};
    }
    return null;
  });

  const motor = foley.bed({from: 180}), hum = foley.bed({from: 700, kind: 'bandpass', q: 2});
  const rides = {
    service, coach, get aboard() { return on; }, get tram() { return saloon; }, board, sit, off, pass, stops, local, world,
    /** Everything that moves, before the visitor does. */
    advance(dt, walker) {
      for (const c of tramLoop.cars) { c.since = c.stop ? (c.since ?? 0) + dt : 0; c.rest = c.stop ? tramLoop.remaining(c) : 0; }
      service.update(dt, on ? null : walker);
      if (!on && walker && Math.abs(walker.y) < 2.5) for (const b of service.buses) if (Math.abs(b.x - walker.x) < 9 && Math.abs(b.z - walker.z) < 9) tramLoop.contact(b, walker.x, walker.z, .43, walker, dt);
    },
    carry,
    blocks(x, y, z, r = .43) {
      if (y < -.5 || y > 3.2 || on && !act) return false;
      for (const b of service.buses) if (b !== on?.c && Math.abs(b.x - x) < 9 && Math.abs(b.z - z) < 9 && tramLoop.contact(b, x, z, r)) return true;
      for (const q of stops) if (!q.plaza && Math.abs(q.x - x) < 9 && Math.abs(q.z - z) < 9) { const u = (x - q.x) * q.tx + (z - q.z) * q.tz, w = (x - q.x) * q.nx + (z - q.z) * q.nz; if (Math.abs(u) < 2.2 + r && Math.abs(w - 5.35) < .06 + r || Math.abs(u - (q.pole ??= 3.5)) < .12 + r && Math.abs(w - 2.9) < .12 + r || Math.abs(u + .55 * (q.flip ?? 1)) < 1.3 + r && Math.abs(w - 4.98) < .24 + r) return true; }
      return false;
    },
    /** For the camera: stays between the walls of what one rides in. */
    inside(x, z) { const [u, v] = local(on.c, x, z), end = on.kind === 'tram' ? 5.7 : 4.4; return u > (on.kind === 'tram' ? -end : -4.7) && u < end && Math.abs(v) < .95; },
    get label() { return on ? `乗車中: ${on.kind === 'bus' ? on.c.line.id + ' ' + on.c.line.name : 'ネオ札幌市電'}` : null; },
    get detail() { return on ? `${Math.round(on.c.speed * 3.6)} km/h　次は ${nextName(on.c).name}` : null; }
  };
  life.rides = rides;
  life.extras.push({
    veto: p => stops.some(q => !q.plaza && Math.hypot(p.x - q.x, p.z - q.z) < 9),
    leave: () => off(),
    update(dt) {
      const near = service.buses.reduce((m, b) => Math.min(m, Math.hypot(b.x - state.x, b.z - state.z)), 99), b = on ? on.c : service.buses.find(q => Math.hypot(q.x - state.x, q.z - state.z) <= near + .01), v = b?.speed ?? 0;
      motor(on ? .035 + v * .004 : near < 30 ? .05 * (1 - near / 30) : 0, 90 + v * 22); hum(on ? v * .0012 : 0, 420 + v * 60);
      if (!on) return;
      // With the vehicle, step by step: whoever looks at them before the next picture finds them where they are.
      const h = heading(on.c); for (const {p, s} of company) { [p.x, p.z] = world(on.c, s.u, s.v); p.y = on.layout.floor(s.u); const want = h - HALF + s.turn;
        if (!s.stand) p.yaw = want; else if (!p.talking) p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 6); // Back to the strap after a word.
      }
      const c = on.c, here = stopName(c), next = nextName(c), key = here ? 'at ' + here : 'to ' + next.name;
      if (key !== spoken) {
        const first = spoken === ''; spoken = key;
        if (here) { if (!first) { foley.door(); ui.voice(`${here}です。${on.kind === 'bus' ? 'ご乗車ありがとうございました。' : 'お足もとにご注意ください。'}`, '自動放送'); } requested = false; }
        else { foley.chime(); ui.voice(`次は、${next.name}、${next.name}です。${next.tip ?? ''}`, '自動放送', 7000); }
      }
    },
    draw(dt, e) {
      if (!ready) return;
      if (lit !== Number(e.night)) { lit = Number(e.night); const tm = TIMES[e.night ? 0 : 1]; coach.light(e.night, 0, e.night ? 0x0a1230 : 0x6f9fd0, e.night ? 0x2a3a66 : tm.fog ?? 0xdfe8ee); }
      for (const b of service.buses) {
        const d = Math.hypot(b.x - state.x, b.z - state.z), show = d < (e.light ? 200 : 420) && state.y > -3 && state.y < 90; b.mesh.visible = show; if (!show) continue;
        b.mesh.position.set(b.x, 0, b.z); b.mesh.rotation.y = heading(b); b.inside.visible = d < 90;
        for (const l of b.leaves) l.position.set(l.userData.u + l.userData.s * b.door * l.userData.w, 0, -.05 * Math.min(1, b.door * 5));
        if (d < 90) { const n = nextName(b), key = b.halted ? b.route.stops[b.next].name : '次は ' + n.name; if (b.boarded !== key + requested) { b.boarded = key + requested; b.board.show('', key, on?.c === b && requested && !b.halted ? 'つぎ とまります' : ''); } }
      }
      for (const g of signs) g.visible = Math.hypot(g.position.x - state.x, g.position.z - state.z) < 170 && state.y > -3;
      if (!on) return;
      if (on.kind === 'tram') {
        saloon.position.set(on.c.x, 0, on.c.z); saloon.rotation.y = heading(on.c); const k = open(on.c), side = kerb(on.c);
        for (const m of saloon.doors) { const [, s, , r] = m.userData.group; m.position.x = (Number(s) ? -1 : 1) === side ? (Number(r) ? 1 : -1) * k * .60 : 0; m.position.z = m.position.x ? -side * .03 : 0; }
        const n = nextName(on.c), key = on.c.stop ? on.c.stop.name : '次は ' + n.name; if (saloon.shown !== key + requested) { saloon.shown = key + requested; for (const p of saloon.boards) p.show('', key, requested && !on.c.stop ? 'つぎ とまります' : ''); }
      }
      void dt; void camera;
    }
  });
  return rides;
}

// Bus lines of ネオ札幌: roads, stops and driving. Metres and seconds; every loop turns left,
// so the doors always face the pavement. No drawing here, so tests can run a whole day.
import {CELL} from './map.js';

export const LANE = 3.4, BAY = 7.15, RADIUS = 13, PULL = 21;
const FRONT_AXLE = 3.02, REAR_AXLE = 2.72, TOP = 12.5, BEND = 5.6;
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** `corners` are road crossings (i, j); a stop names the leg it is on and its place along it. */
export const BUS_LINES = Object.freeze([
  {id: '01', name: '大通・すすきの 循環', short: '大通・すすきの', buses: 2, look: {base: 0xf2efe6, band: 0x1f6f6a, accent: 0xe8a03a, style: 1, seat: [0x2f6f6a, 0xf0d890], weave: 2},
    corners: [[-1, -5], [-1, 2], [1, 2], [1, -5]], stops: [
      [3, -39, 'ネオ札幌駅前', '特急とチカホはこちらです。', 15], [0, -330, '北3条広場', '赤れんが庁舎へはこちらでお降りください。'], [0, 34, '大通公園西3丁目', '壁泉とテレビ塔が左手に見えてまいります。'], [0, 196, '南2条西4丁目', '狸小路はこの先です。'],
      [1, -62, '南2条西3丁目', '狸小路、夜のすすきのへは歩いて四分です。'], [1, 66, '丸北百貨店前', '丸北百貨店、コスメと冬物のお買いものはこちらが便利です。'], [2, 30, 'テレビ塔前', '展望台へはこちらです。'], [2, -176, '時計台前', '鐘は毎時、鳴ります。']]},
  {id: '02', name: '円山公園 行き', short: '円山公園', buses: 1, look: {base: 0xe9ecee, band: 0x3b5f8a, accent: 0xd8573a, style: 2, seat: [0x34557c, 0xe4e0d0], weave: 1},
    corners: [[-13, -5], [-13, 0], [1, 0], [1, -5]], stops: [
      [3, -56.2, 'ネオ札幌駅前', '特急とチカホはこちらです。', 15], [3, -590, '植物園・北大前', 'イチョウ並木は北へ四分です。'], [0, -310, '円山公園', '樹海の入口です。エゾリスに会えるかもしれません。'], [1, -1130, '大通西18丁目', '美術館はこちらです。'], [1, -560, '大通西13丁目', 'バラ園は公園の中です。'], [1, -160, '大通西4丁目', '市電はお乗りかえです。'], [2, -290, '北2条西2丁目', '次は終点、駅前です。']]},
  {id: '03', name: '時計台・大通', short: '時計台・大通', buses: 1, look: {base: 0xf0ead8, band: 0x8a2f3a, accent: 0x3a4a6a, style: 0, seat: [0x7a2f3c, 0xe8cf9a], weave: 3},
    corners: [[-2, -5], [-2, -1], [1, -1], [1, -5]], stops: [
      [3, 39, 'ネオ札幌駅前', '特急とチカホはこちらです。', 15], [0, -330, '赤れんが庁舎前', '前庭の池が見どころです。'], [0, -170, '北1条西5丁目', '次は大通へまいります。'], [1, -60, '大通西3丁目', 'チカホ入口はすぐ前です。'], [2, -176, '時計台前', '鐘は毎時、鳴ります。']]}
]);

/** The road of one loop as points half a metre apart. */
export function routeOf(line) {
  const n = line.corners.length, X = [], Z = [], bend = [], stops = [], step = .5;
  const node = k => line.corners[(k + n) % n].map(v => v * CELL), dir = k => { const [a, b] = node(k), [c, d] = node(k + 1), l = Math.hypot(c - a, d - b); return [(c - a) / l, (d - b) / l, l]; };
  let s = 0;
  for (let k = 0; k < n; k++) {
    const [x0, z0] = node(k), [ux, uz, long] = dir(k), [qx, qz] = dir(k + 1), lx = uz, lz = -ux;
    if (Math.abs(lx - qx) + Math.abs(lz - qz) > .01) throw new Error(`${line.id}: every corner must turn left`);
    const from = LANE + RADIUS, to = long - LANE - RADIUS, mine = line.stops.map((q, i) => ({i, q})).filter(({q}) => q[0] === k).map(({i, q}) => ({i, at: ux ? (q[1] - x0) * ux : (q[1] - z0) * uz}));
    const m = Math.round((to - from) / step);
    for (let i = 0; i < m; i++) {
      const t = from + (to - from) * i / m, off = LANE + (BAY - LANE) * mine.reduce((v, w) => Math.max(v, smooth((PULL + 1.5 - Math.abs(t - w.at)) / PULL)), 0);
      X.push(x0 + ux * t + lx * off); Z.push(z0 + uz * t + lz * off); bend.push(0);
    }
    for (const w of mine) stops[w.i] = {s: s + (w.at - from) / (to - from) * m * step};
    const cx = x0 + ux * to + lx * (LANE + RADIUS), cz = z0 + uz * to + lz * (LANE + RADIUS), a = Math.round(RADIUS * Math.PI / 2 / step);
    for (let i = 0; i < a; i++) { const t = Math.PI / 2 * i / a, c = Math.cos(t), d = Math.sin(t); X.push(cx - lx * RADIUS * c + ux * RADIUS * d); Z.push(cz - lz * RADIUS * c + uz * RADIUS * d); bend.push(1); }
    s += (m + a) * step;
  }
  const count = X.length, length = count * step;
  const point = d => { const f = ((d % length + length) % length) / step, i = Math.floor(f) % count, j = (i + 1) % count, t = f - Math.floor(f); return [X[i] + (X[j] - X[i]) * t, Z[i] + (Z[j] - Z[i]) * t]; };
  const pose = d => { const [a, b] = point(d + FRONT_AXLE), [c, e] = point(d - REAR_AXLE), l = Math.hypot(a - c, b - e), tx = (a - c) / l, tz = (b - e) / l; return {x: c + tx * REAR_AXLE, z: e + tz * REAR_AXLE, tx, tz}; };
  const nearBend = d => { for (let k = 0; k < 40; k += 2) if (bend[(Math.floor(((d + k + FRONT_AXLE) % length + length) % length / step)) % count]) return Math.max(0, k - 2); return bend[Math.floor(((d - REAR_AXLE) % length + length) % length / step) % count] ? 0 : 99; };
  line.stops.forEach(([, , name, tip, dwell = 8], i) => { const p = pose(stops[i].s); Object.assign(stops[i], p, {name, tip, dwell, line, index: i, nx: p.tz, nz: -p.tx}); });
  return {line, stops, length, point, pose, nearBend};
}

const routes = new Map();
export const busRoute = line => { if (!routes.has(line)) routes.set(line, routeOf(line)); return routes.get(line); };
/** Every pavement a bus calls at, once each: {x, z} of the bus, (nx, nz) towards the kerb. */
export function busStops() {
  const out = [];
  for (const line of BUS_LINES) for (const s of busRoute(line).stops) {
    const same = out.find(o => Math.hypot(o.x - s.x, o.z - s.z) < 14);
    if (same) same.lines.push(s); else out.push({x: s.x, z: s.z, tx: s.tx, tz: s.tz, nx: s.nx, nz: s.nz, name: s.name, lines: [s], plaza: s.dwell > 10});
  }
  return out;
}

export function createBuses({trams = []} = {}) {
  const buses = BUS_LINES.flatMap(line => Array.from({length: line.buses}, (_, k) => {
    const route = busRoute(line), first = Math.round(k * line.stops.length / line.buses) % line.stops.length, s = route.stops[first].s;
    return {line, route, s, v: 0, next: first, wait: route.stops[first].dwell * .6 + k * 3, door: 1, halted: true, halfLength: 5.36, halfWidth: 1.26, height: 3.1, speed: 0, ...route.pose(s)};
  }));
  const ahead = (b, x, z, reach, wide) => { const dx = x - b.x, dz = z - b.z, a = dx * b.tx + dz * b.tz, c = Math.abs(dx * b.tz - dz * b.tx); return a > 0 && a < reach && c < wide; };
  function clear(b, walker) {
    for (const o of buses) if (o !== b) for (const e of [-4, 0, 4]) if (ahead(b, o.x + o.tx * e, o.z + o.tz * e, 12 + b.v * b.v * .17, 2.75)) return false;
    // A tram has the right of way: wait before its rails until it has gone by.
    for (const t of trams) {
      const c = t.tx * b.tx + t.tz * b.tz; if (Math.abs(c) > .5) continue;
      const dx = t.x - b.x, dz = t.z - b.z, gap = dx * b.tx + dz * b.tz, side = dx * b.tz - dz * b.tx, along = (t.tx * b.tz - t.tz * b.tx) * side;
      if (gap > 9 && gap < 12 + b.v * b.v * .18 && Math.abs(side) < 88 && (along < 12)) return false;
    }
    if (walker && Math.abs(walker.y) < 1 && ahead(b, walker.x, walker.z, 8 + b.v * b.v * .16, 1.9)) return false;
    return true;
  }
  /** Somebody passing on the outside goes first. */
  const coming = b => buses.some(o => { if (o === b || o.halted || o.v < 1) return false; const dx = o.x - b.x, dz = o.z - b.z, a = dx * b.tx + dz * b.tz; return a > -75 && a < 12 && Math.abs(dx * b.tz - dz * b.tx) < 6 && o.tx * b.tx + o.tz * b.tz > .5; });
  function step(b, dt, walker) {
    const stop = b.route.stops[b.next];
    if (b.halted) {
      const waiting = b.wait > 0 || b.hold > 0;
      b.wait -= dt; b.hold = Math.max(0, (b.hold ?? 0) - dt);
      b.door = Math.min(1, Math.max(0, b.door + (waiting ? dt : -dt) / 1.1));
      if (!waiting && b.door === 0 && clear(b, walker) && !coming(b)) { b.halted = false; b.left = stop; b.next = (b.next + 1) % b.route.stops.length; b.calls = (b.calls ?? 0) + 1; }
      b.speed = 0; return;
    }
    const L = b.route.length, gap = ((stop.s - b.s) % L + L) % L, taken = buses.some(o => o !== b && o.halted && Math.hypot(o.x - stop.x, o.z - stop.z) < 19), d = gap > L - 2 ? 0 : taken ? Math.max(0, gap - PULL - 4) : gap;
    let top = Math.min(TOP, Math.sqrt(2 * 1.25 * Math.max(0, d - .02)) + .05); const c = b.route.nearBend(b.s); if (c < 99) top = Math.min(top, Math.sqrt(BEND * BEND + 2 * 1.3 * c));
    if (!clear(b, walker)) top = 0;
    b.v = b.v < top ? Math.min(top, b.v + 1.35 * dt) : Math.max(top, b.v - (top ? 2.2 : 3.4) * dt);
    const go = Math.min(d, b.v * dt); b.s = (b.s + go) % L; b.speed = b.v;
    if (!taken && d - go < .06) { b.s = stop.s; b.v = b.speed = 0; b.halted = true; b.wait = stop.dwell; b.door = 0; }
    Object.assign(b, b.route.pose(b.s));
  }
  return {buses, update(dt, walker) { for (let t = dt; t > 1e-6; t -= .05) for (const b of buses) step(b, Math.min(.05, t), walker); }};
}

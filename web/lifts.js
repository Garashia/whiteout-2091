// Passenger lifts. A call brings the car, the doors open, passengers walk in
// and pick a floor, and the car carries whoever stands inside it. The same
// numbers drive physics, the drawn cab and the floor buttons.
import {clamp} from './engine.js';

// Inside the car and across the landing door, in metres.
export const CAB = Object.freeze({w: 2.8, d: 2.6, h: 2.45, door: 1.6, sill: 1.56});

// `turn` is the direction of the door: 0 opens south, PI/2 east.
const lift = (id, name, x, z, turn, stops, {speed = 2.5, accel = 1.1, accent = 0xffc36a, area = 'ネオ札幌超電導駅'} = {}) => Object.freeze({
  id, name, x, z, turn, speed, accel, accent, area, r: 1.9, c: Math.cos(turn), s: Math.sin(turn),
  stops: Object.freeze(stops.map(([y, tag, label]) => Object.freeze({y, tag, label}))), yBottom: stops[0][0], yTop: stops.at(-1)[0]
});
const mall = [[.08, '1F', '北の食卓・おみやげ'], [4.5, '2F', '服と靴'], [9, '3F', '本と雑貨・駅2F連絡口'], [13.5, '4F', 'レストラン']];
const rail = [[.08, '1F', '中央改札内'], [9, '2F', '乗換コンコース']];

export const LIFTS = Object.freeze([
  lift('jr_lift', '展望直通エレベーター', 176.6, -662.4, 0, [[.08, '1F', '駅ビル1階'], [152, '38F', '展望室 T38']], {speed: 12.5, accel: 2}),
  lift('mall_a', '駅ビル エレベーター1号機', 180, -662.4, 0, mall),
  lift('mall_b', '駅ビル エレベーター2号機', 183.4, -662.4, 0, mall),
  lift('platform_a', '1・2番線 エレベーター', 66, -744, -Math.PI / 2, [...rail, [16.5, '3F', '1・2番線ホーム']]),
  lift('platform_b', '3・4番線 エレベーター', 66, -780, -Math.PI / 2, [...rail, [16.5, '3F', '3・4番線ホーム']]),
  lift('tv_lift', 'テレビ塔 展望エレベーター', 180, 60, -Math.PI / 2, [[.08, '1F', '大通公園'], [90.38, '展望台', '90m 展望デッキ']], {speed: 7, accel: 1.6, area: '大通公園・西1丁目'}),
  lift('store_a', '丸北百貨店 エレベーター', 56, 168.4, 0, [[.08, '1F', '化粧品・菓子・花'], [5.08, '2F', '服・靴・試着室'], [10.08, '3F', '大食堂・本']], {accent: 0xc9a25a, area: '丸北百貨店'})
]);

export const cars = LIFTS.map(l => ({lift: l, y: l.stops[0].y, v: 0, stop: 0, goal: null, door: 0, hold: 0, heading: 1, chime: 0}));
export const carOf = id => cars.find(c => c.lift.id === id);

const local = (l, x, z) => { const a = x - l.x, b = z - l.z; return [a * l.c - b * l.s, a * l.s + b * l.c]; };
const within = (car, x, z, u = CAB.w / 2, v = CAB.d / 2) => { const [a, b] = local(car.lift, x, z); return Math.abs(a) < u && Math.abs(b) < v; };

/** The car a body stands in, if any. */
export function cabAt(x, y, z) {
  return cars.find(c => Math.abs(y - c.y) < .7 && within(c, x, z)) || null;
}
/** Landing whose doors are within reach: {car, stop}. */
export function landingAt(x, y, z) {
  for (const car of cars) {
    const [u, v] = local(car.lift, x, z);
    if (Math.abs(u) > 2 || v < CAB.d / 2 || v > 4.4) continue;
    const stop = car.lift.stops.findIndex(s => Math.abs(s.y - y) < .7);
    if (stop >= 0) return {car, stop};
  }
  return null;
}

export function sendCar(car, stop) {
  if (stop === car.stop && car.goal === null) { car.hold = 5; car.opening = true; return; }
  if (car.goal === null || car.v === 0) { car.goal = stop; car.heading = Math.sign(car.lift.stops[stop].y - car.y) || 1; car.hold = 0; car.opening = false; }
}
/** Next floor in the current direction, turning round at the ends. */
export function nextStop(car) {
  const last = car.lift.stops.length - 1, dir = car.stop === last ? -1 : car.stop === 0 ? 1 : car.heading;
  return clamp(car.stop + dir, 0, last);
}

/** Advance every car. `people` are bodies that may stand in a doorway. */
export function stepLifts(dt, people = []) {
  for (const car of cars) {
    const {stops, speed, accel} = car.lift;
    if (car.goal !== null) {
      if (car.door > 0) {
        const held = people.some(p => Math.abs(p.y - car.y) < .7 && blocksDoor(car, p));
        car.door = clamp(car.door + (held ? dt : -dt) / 1.3, 0, 1);
        continue;
      }
      const left = stops[car.goal].y - car.y, dir = Math.sign(left) || 1, gap = Math.abs(left);
      const pace = Math.min(speed, Math.sqrt(2 * accel * gap), Math.abs(car.v) + accel * dt);
      if (gap <= Math.max(.004, pace * dt)) {
        Object.assign(car, {y: stops[car.goal].y, v: 0, stop: car.goal, goal: null, hold: 6, opening: true, chime: car.chime + 1});
      } else { car.v = dir * pace; car.y += car.v * dt; }
      continue;
    }
    car.hold = Math.max(0, car.hold - dt);
    if (people.some(p => Math.abs(p.y - car.y) < .7 && blocksDoor(car, p))) car.hold = Math.max(car.hold, 1.2);
    // A car with someone aboard waits open for them to choose.
    const aboard = people.some(p => cabAt(p.x, p.y, p.z) === car);
    const open = car.hold > 0 || (car.opening && aboard);
    car.door = clamp(car.door + (open ? dt : -dt) / 1.3, 0, 1);
    if (!open && car.door === 0) car.opening = false;
  }
}
function blocksDoor(car, p) {
  const [u, v] = local(car.lift, p.x, p.z);
  return Math.abs(u) < CAB.door / 2 + .25 && v > CAB.d / 2 - .35 && v < CAB.sill + .55;
}

/** Null away from a shaft, otherwise whether a body of this radius fits. */
export function liftClear(x, y, z, radius) {
  for (const car of cars) {
    const l = car.lift, [u, v] = local(l, x, z), r = Math.min(radius, .32);
    if (y < l.yBottom - 1.6 || y > l.yTop + 2.6) continue;
    if (Math.abs(u) > 1.66 + r || v < -1.55 - r || v > CAB.sill + .1 + r) continue;
    const mouth = Math.abs(u) < CAB.door / 2 - r, inside = v < CAB.d / 2 - .06 - r;
    if (inside) return Math.abs(u) < CAB.w / 2 - r && v > -CAB.d / 2 + r;
    // In the opening: both doors have to stand open, level with the landing.
    return mouth && car.goal === null && car.door > .8 && Math.abs(car.y - y) < .7;
  }
  return null;
}
/** Car floor under a body, if it stands over a shaft. */
export function liftFloor(x, y, z) {
  for (const car of cars) if (within(car, x, z, 1.5, CAB.sill) && Math.abs(car.y - y) < .95) return car.y;
  return null;
}

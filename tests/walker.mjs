// Moves a body through the same solver as the game. Used by the route tests.
import assert from 'node:assert/strict';
import {queryLocationZone, stepOpenWorldPlayer} from '../web/interiors.js';
import {cabAt, cars, landingAt, sendCar, stepLifts} from '../web/lifts.js';

export const DT = 1 / 60;
export class Walker {
  constructor(x, y, z) { Object.assign(this, {x, y, z, vy: 0, liftTargetY: null, ridingTrain: null}); }
  get zone() { return queryLocationZone(this.x, this.y, this.z)?.id ?? null; }
  tick(dx = 0, dz = 0) { stepLifts(DT, [this]); stepOpenWorldPlayer(this, dx, dz, DT); }
  /** Walk straight to each point in turn. Stopping short of one is a failure. */
  go(...points) {
    for (const [x, z] of points) {
      let still = 0;
      for (let n = 0; Math.hypot(x - this.x, z - this.z) > .12; n++) {
        const dx = x - this.x, dz = z - this.z, len = Math.hypot(dx, dz), step = Math.min(len, 3.2 * DT), ox = this.x, oz = this.z;
        this.tick(dx / len * step, dz / len * step);
        still = Math.hypot(this.x - ox, this.z - oz) < step * .2 ? still + 1 : 0;
        assert.ok(still < 20 && n < 9000, `blocked at ${this.x.toFixed(2)}, ${this.y.toFixed(2)}, ${this.z.toFixed(2)} on the way to ${x}, ${z}`);
      }
    }
    return this;
  }
  wait(seconds) { for (let n = 0; n < seconds / DT; n++) this.tick(); return this; }
  at(y, tolerance = .05) { assert.ok(Math.abs(this.y - y) <= tolerance, `expected height ${y}, got ${this.y.toFixed(2)} at ${this.x.toFixed(1)}, ${this.z.toFixed(1)}`); return this; }
  /** Call a car from the landing, step in, choose a floor, step out. Returns the time aboard. */
  ride(id, floor) {
    const call = landingAt(this.x, this.y, this.z);
    assert.equal(call?.car.lift.id, id, 'not at the landing of ' + id);
    const {car, stop} = call, {lift} = car, sin = lift.s, cos = lift.c;
    sendCar(car, stop);
    let n = 0;
    while (car.goal !== null || car.door < .99) { this.tick(); assert.ok(++n < 60 * 90, 'the car never came'); }
    this.go([lift.x + sin * 2.4, lift.z + cos * 2.4], [lift.x, lift.z]);
    assert.equal(cabAt(this.x, this.y, this.z), car);
    sendCar(car, floor);
    n = 0;
    while (car.goal !== null || car.door < .99) { this.tick(); assert.ok(++n < 60 * 90, 'the car never arrived'); }
    this.at(lift.stops[floor].y);
    this.go([lift.x + sin * 3, lift.z + cos * 3]);
    return n * DT;
  }
}
export {cars};

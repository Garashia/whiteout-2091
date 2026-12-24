// The superconducting line across the city: girders on portal frames, tied
// arches over the canal and a depot at either end (art/viaduct.py).
import {createKit} from './kit.js';

export const DEPOT = Object.freeze({west: -15, east: 14});     // First depot cell on each side.

/** What stands on the line in column i of the grid, or null inside the station and beyond the depots. */
export function lineCell(i) {
  if (i < DEPOT.west - 1 || i > DEPOT.east + 1 || i === -1 || i === 0) return null;
  return i <= DEPOT.west || i >= DEPOT.east ? 'depot' : i === 2 ? 'bridge' : 'span';
}

export function buildViaduct(plan) {
  const kit = createKit(plan), {place, model, hit, finish} = kit;
  for (let i = DEPOT.west - 1; i <= DEPOT.east + 1; i++) {
    const kind = lineCell(i);
    if (!kind) continue;
    place(i * 120 + 60, -762, 'Line ' + i, {near: 170, far: kind === 'span' ? 950 : 1300});
    model('viaduct/' + kind, kind, {turn: kind === 'depot' && i > 0 ? Math.PI : 0});
    if (kind === 'depot') { hit(i > 0 ? 5 : -5, 15, 0, 111, 30, 77); continue; }
    for (const x of kind === 'bridge' ? [-40, 40] : [-40, 0, 40]) for (const z of [-22, -7, 7, 22]) hit(x, 6.2, z, 2.1, 12.4, 2.4);
  }
  return finish();
}

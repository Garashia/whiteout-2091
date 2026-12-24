// Places where the street plane is genuinely cut away. The shader, the walking
// solver and the weather all read the same numbers.
import {CELL} from './map.js';

export const CANAL = Object.freeze({cell: 2, x: 300, half: 18, end: 43, walk: -3.2, water: -3.95});
export const PIT = Object.freeze({x: 180, z: -540, half: 38, depth: -15});

export function inCanal(x, z) {
  if (Math.abs(x - CANAL.x) >= CANAL.half) return false;
  const j = Math.floor(z / CELL);
  return j >= -24 && j <= 24;
}
// Bridges keep the street plane, so only the open reach counts as a hole.
export function groundCut(x, z) {
  if (inCanal(x, z)) return Math.abs(z - (Math.floor(z / CELL) + .5) * CELL) < CANAL.end;
  return Math.abs(x - PIT.x) < PIT.half && Math.abs(z - PIT.z) < PIT.half;
}

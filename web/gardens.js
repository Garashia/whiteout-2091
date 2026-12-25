// Corner gardens: raised beds of granite, seats and a stand of light reeds over
// a round of mosaic that the street shader lays (yard 4 and 5 in street.js).
import {getCell} from './map.js';
import {createKit} from './kit.js';

const STONE = 0xb7b2a8, STEEL = 0x39424b;
export const GARDEN_CELLS = Object.freeze({west: -15, east: 15, north: -14, south: 9});

export function buildGardens(plan) {
  const kit = createKit(plan), {place, put, beam, hit, prop} = kit;
  for (let i = GARDEN_CELLS.west; i <= GARDEN_CELLS.east; i++) for (let j = GARDEN_CELLS.north; j <= GARDEN_CELLS.south; j++) {
    const g = getCell(i, j).garden;
    if (!g) continue;
    const seed = Math.abs(i * 7 + j * 13), long = g.d * .62;
    place(g.x, g.z, 'Garden ' + i + ':' + j, {near: 90, far: 260});
    for (const s of [-1, 1]) {
      const x = s * (g.w / 2 - 2.3);
      put(x, .21, 0, 2.6, .42, long, STONE, 'stone'); put(x, .45, 0, 2.84, .07, long + .24, 0xc9c5bc, 'panel');
      put(x, .47, 0, 2.3, .06, long - .3, 0x3d2f26); put(x, .53, 0, 2.2, .16, long - .4, 0xe4eef5, 'snow');
      put(x - s * 1.43, .36, 0, .02, .05, long - .4, 0x8dffc8, 'neon');
      hit(x, .28, 0, 2.84, .56, long + .24);
      // Clipped hedge at the back, something in flower towards the seats.
      const n = Math.floor((long - .6) / 2);
      for (let k = 0; k < n; k++) {
        const z = (k - (n - 1) / 2) * 2;
        prop('hedge', x + s * .62, .46, z, Math.PI * (k % 2 + .5), {scale: .78}); prop('hedge_snow', x + s * .62, .46, z, Math.PI / 2, {scale: .78});
        for (const t of [-.5, .5]) prop((seed + (k >> 1)) % 3 === 2 ? 'roses' : 'lavender', x - s * .52, .47, z + t, k * 2.4 + t);
      }
      prop('bench', s * 6.1, 0, 5, -s * Math.PI / 2, {size: [1.9, .8, .7]});
    }
    // Light reeds on a round plinth. Thin rods of steel, each lit along its tip.
    put(0, .16, -6, 4.2, .32, 4.2, STONE, 'stone', 'round'); put(0, .335, -6, 4.36, .05, 4.36, 0xc9c5bc, 'panel', 'round');
    hit(0, .5, -6, 3.6, 1, 3.6);
    for (let k = 0; k < 17; k++) {
      const a = k * 2.39996 + seed, r = 1.72 * Math.sqrt((k + .5) / 17), x = Math.cos(a) * r, z = -6 + Math.sin(a) * r;
      const h = 2.1 + 2.7 * Math.abs(Math.sin(k * 1.9 + seed)) * (1 - r * .22), lean = .05 * h, tip = .62 + .3 * (k % 3);
      const at = y => [x + Math.cos(a) * lean * y / h, y, z + Math.sin(a) * lean * y / h];
      beam(...at(.3), ...at(h - tip), .045, STEEL, 'steel', 'pipe'); beam(...at(h - tip), ...at(h), .052, [0x59e6ff, 0xa9ffd6, 0xff8fd0][(seed + (k % 5 === 0)) % 3], 'neon', 'pipe');
    }
  }
  // The beds of Odori park (park-red.js): lavender and roses in changing company.
  for (let n = 2; n <= 12; n++) {
    const beds = [], cx = 60 - 120 * (n - 2);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (n < 12) beds.push([t * 27, s * 21.7, 13.2, 1.75]);
      else for (let j = 0; j < 3; j++) for (const z of [9, 16]) beds.push([(6 + 12 * j) * s, z * t, 9.7, 2.7]);
    }
    place(cx, 60, 'Beds ' + n, {near: 90, far: 200});
    beds.forEach(([x, z, w, d], b) => {
      const m = Math.round(w / 1.45), rows = d > 2 ? 2 : 1;
      for (let k = 0; k < m; k++) for (let r = 0; r < rows; r++) {
        const rose = n === 12 || (n + b + Math.floor(k / 3)) % 2, tint = [0xffffff, 0xffe0a0, 0xffc4da, 0xf4ecff][(n + b + k + r) % 4];
        prop(rose ? 'roses' : 'lavender', x + ((k + .5) / m - .5) * w, .17, z + (r - (rows - 1) / 2) * 1.3, k * 2.4 + b, {scale: rows > 1 ? .72 : .84, tint: rose ? tint : 0xffffff});
      }
    });
  }
  return kit.finish();
}

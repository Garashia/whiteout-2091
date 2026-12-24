// The city's brick and stone landmarks. Walls and roofs come from Blender
// (art/heritage.py); floors, hit volumes, furniture and light are laid out here.
import {createKit} from './kit.js';
import {place as furnish, wordmark} from './shops.js';

const HALF = Math.PI / 2, F = .08;
const COPPER = 0xb86c44, OAK = 0x7a5237, WALNUT = 0x553725, IRON = 0x2f3437, WARM = 0xffdcae, RED = 0x7c2530;
const GREENS = [0x7fc06a, 0x9ad070, 0x5fa862, 0xb4cf66, 0x74b88c];

/** Block letters cut in stone or cast in metal. */
const letters = (ja, en, bg, fg, serif = true) => wordmark(ja, en, bg, fg, 0, serif);

// Former Faculty of Science. The front faces east, down the lawn to the avenue.
export function buildMuseum(plan) {
  const kit = createKit(plan), {place, model, hit, put, sign, lamp, bench, finish} = kit, X = -650.7;
  place(X, -1020, 'University museum', {near: 230, far: 820});
  model('heritage/museum', 'museum', {turn: HALF});
  hit(-3.5, 8, 0, 17, 16, 68.4); hit(1.2, 10, 0, 15.2, 20, 15.4);
  for (const m of [-1, 1]) { hit(-19.5, 8, m * 29, 15.4, 16, 10.4); hit(9.9, .7, m * 7, 2.8, 1.4, 1.2); }
  kit.addRamp(X + 8.6, X + 11.3, -1024.9, -1015.1, 1.2, 0, 'x');
  sign(8.62, 6.02, 0, 9.4, .46, HALF, letters('総合博物館', 'THE UNIVERSITY MUSEUM', 0xc3b08c, 0x2d2a24), {bright: .9, near: 160});
  for (const m of [-1, 1]) {
    for (const x of [14, 24, 34]) lamp(x, 0, m * 4.1, 3.9);
    bench(18, 0, m * 5.0, m > 0 ? Math.PI : 0); bench(29, 0, m * 5.0, m > 0 ? Math.PI : 0);
    // Clipped yews below the windows.
    for (let k = 0; k < 7; k++) put(6.5, .55, m * (11.2 + k * 3.4), 1.3, 1.1, 2.7, 0x33473a, 'leaf', 'rock');
  }
  return finish();
}

// Former court of appeal, closing the western end of Odori.
export function buildArchive(plan) {
  const kit = createKit(plan), {place, model, hit, put, sign, lamp, finish} = kit, X = -1264;
  place(X, 60, 'Odori archive', {near: 230, far: 900});
  model('heritage/archive', 'archive', {turn: HALF});
  hit(0, 7, 0, 23.4, 14, 62.6); hit(12, 7, 0, 2.6, 14, 13.4);
  for (const a of [0, 1, 2, 6, 7, 8]) hit(13.5 + 3.2 * Math.sin(Math.PI * a / 8), 2.9, 4.3 * Math.cos(Math.PI * a / 8), .55, 4, .55);
  kit.addSlab(X + 15.4, 60, 4.6, 9.6, .95);
  kit.addRamp(X + 17.6, X + 19.5, 57.4, 62.6, .95, 0, 'x');
  sign(13.46, 11.62, 0, 8.6, .62, HALF, letters('札幌市資料館', 'SAPPORO CITY ARCHIVE', 0xb3aa99, 0x2b2722), {bright: .9, near: 170});
  for (const m of [-1, 1]) { for (const x of [17, 26]) lamp(x, 0, m * 6.6, 3.9); for (let k = 0; k < 5; k++) put(14.6, .5, m * (11 + k * 4.3), 1.2, 1, 3.2, 0x33473a, 'leaf', 'rock'); }
  return finish();
}

// Three gabled brick halls under open trusses, with coppers and long tables.
export function buildBrewery(plan) {
  const kit = createKit(plan), {place, put, beam, hit, solid, floor, sign, model, describe, finish} = kit, X = 650, Z = -420;
  place(X, Z, 'Brewery', {near: 240, far: 1300});
  model('heritage/brewery', 'brewery', {turn: -HALF, inner: 46});
  // Walls with the 7.6 m doorway to the west, and the stack in the yard.
  for (const m of [-1, 1]) { hit(-23.5, 9, m * 16.4, 1, 18, 25.2); hit(0, 6, m * 28.5, 48, 12, 1); hit(-24.3, 2.2, m * 4.95, .3, 4.4, 1.9); }
  hit(23.5, 9, 0, 1, 18, 58); hit(28, 27, -24, 7.4, 54, 7.4);
  for (const m of [-1, 1]) for (let k = 0; k < 7; k++) hit(-18.8 + k * 6.27, 5.5, m * 9.667, .55, 11, .55);

  place(X, Z, 'Brewery hall', {near: 34, far: 70, low: -2, high: 12, rooms: 58, inside: true});
  floor(0, F, 0, 47, 57, 0x8d7d6b, 'in-paver');
  put(-2, F + .006, 0, 43, .012, 5.4, 0x9a6f4b, 'in-plank');
  // Copper kettles on a brick plinth, seen straight through the door.
  put(15.2, .40, 0, 11, .65, 17.6, 0x8d4a37, 'in-brick'); hit(15.2, 1.6, 0, 11, 3.2, 17.6); put(15.2, .74, 0, 11.3, .07, 17.9, 0xb9ad97, 'in-stone');
  for (const z of [-5.7, 0, 5.7]) {
    put(15.4, 1.9, z, 4.5, 2.3, 4.5, COPPER, 'in-brass', 'round'); put(15.4, .98, z, 4.75, .30, 4.75, 0x8a4c30, 'in-brass', 'round'); put(15.4, 3.06, z, 4.72, .14, 4.72, 0xd08a5a, 'in-brass', 'round');
    put(15.4, 3.1, z, 4.5, 1.5, 4.5, COPPER, 'in-brass', 'hemi'); put(15.4, 5.1, z, .95, 1.5, .95, COPPER, 'in-brass', 'taper'); put(15.4, 8.4, z, .62, 5.6, .62, COPPER, 'in-brass', 'pipe');
    beam(15.4, 11.1, z, 22.8, 11.4, z, .56, COPPER, 'in-brass', 'pipe'); put(13.2, 3.3, z + .2, .74, .10, .74, 0xd8a56b, 'in-brass', 'round', 0, 0, .5);
    for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; put(15.4 + 2.27 * Math.cos(a), 3.06, z + 2.27 * Math.sin(a), .07, .20, .07, 0xe0b483, 'in-brass', 'ball'); }
    // Cooling collars of 2091 clamped round the old copper: steel jacket, lit coil, frosted feed.
    for (const [y, r] of [[2.62, 2.44], [1.42, 2.44]]) {
      put(15.4, y, z, r * 2, .30, r * 2, 0xb9c0c4, 'in-steel', 'round'); put(15.4, y, z, r * 2 + .06, .07, r * 2 + .06, 0x4de9ff, 'in-glow', 'round');
      for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; put(15.4 + (r + .05) * Math.cos(a), y, z + (r + .05) * Math.sin(a), .16, .40, .22, 0x596267, 'in-steel', 'box', -a); }
    }
    beam(17.8, 2.62, z + .5, 21.6, 2.62, z + .5, .16, 0xe6eef0, 'in-cloth', 'pipe'); beam(21.6, 2.62, z + .5, 21.6, 10.6, z + .5, .16, 0xe6eef0, 'in-cloth', 'pipe');
    put(12.92, 1.8, z, .16, .52, .52, 0xe8e2d2, 'in-enamel', 'round', 0, 0, HALF); put(12.82, 1.8, z, .03, .36, .04, 0x222222, 'in-enamel', 'box', 0, .7);
    beam(13.0, 1.2, z - 1.4, 10.2, 1.2, z - 1.4, .14, COPPER, 'in-brass', 'pipe'); beam(10.2, 1.2, z - 1.4, 10.2, .74, z - 1.4, .14, COPPER, 'in-brass', 'pipe');
  }
  for (let k = 0; k <= 12; k++) put(9.35, 1.24, -8.4 + k * 1.4, .05, .95, .05, 0xb08d4f, 'in-brass', 'pipe');
  for (const y of [1.0, 1.35, 1.7]) beam(9.35, y, -8.4, 9.35, y, 8.4, .045, 0xb08d4f, 'in-brass', 'pipe');
  sign(9.62, .42, 0, 6.4, .46, -HALF, letters('量子醸造釜 1890 / 2091', 'SUPERCONDUCTING COPPERS', 0x14242b, 0x9ff0ff), {bright: 1.1});
  // Long oak tables under the trusses.
  const table = (x, z) => {
    put(x, .80, z, 5.6, .07, 1.0, OAK, 'in-plank'); hit(x, .45, z, 5.6, .9, 1.0);
    for (const m of [-2.2, 2.2]) { put(x + m, .44, z, .10, .72, .82, IRON, 'in-enamel'); put(x + m, .12, z, .14, .07, 1.7, IRON, 'in-enamel'); }
    for (const s of [-1, 1]) { put(x, .47, z + s * .82, 5.4, .06, .34, OAK, 'in-plank'); hit(x, .25, z + s * .82, 5.4, .5, .34); for (const m of [-2.2, 2.2]) put(x + m, .27, z + s * .82, .08, .36, .30, IRON, 'in-enamel'); }
    for (let k = 0; k < 6; k++) {
      const a = x - 2.3 + k * .92, b = z + (k % 2 ? .22 : -.22);
      put(a, .925, b, .085, .17, .085, 0xd99a35, 'in-enamel', 'round'); put(a, 1.025, b, .088, .04, .088, 0xf6efdc, 'in-enamel', 'round'); put(a + .065, .93, b, .03, .10, .02, 0xd9d4c4, 'in-enamel');
      if (k % 3 === 1) { put(a + .3, .845, z, .26, .02, .26, 0xe9e4d8, 'in-enamel', 'round'); put(a + .3, .87, z, .15, .05, .12, 0xb8843f, 'in-cloth', 'ball'); }
    }
  };
  for (const m of [-1, 1]) for (const x of [-17, -9.6, -2.2, 5.2]) for (const z of [6.0, 13.8, 17.8, 22.6]) if (z > 7 || x > -14) table(x, m * z);
  // The bar along the south wall, taps in brass.
  solid(-2, .6, 26.3, 26, 1.1, .8, WALNUT, 'in-plank'); put(-2, 1.18, 26.25, 26.4, .07, 1.05, 0x9c6a45, 'in-plank'); beam(-15, .28, 25.7, 11, .28, 25.7, .05, 0xb08d4f, 'in-brass', 'pipe');
  for (let k = 0; k < 6; k++) { const x = -12 + k * 4; put(x, 1.55, 26.3, .16, .68, .16, 0xc79a55, 'in-brass', 'round'); put(x, 1.9, 26.3, 1.2, .14, .14, 0xc79a55, 'in-brass'); for (const o of [-.42, 0, .42]) { put(x + o, 1.80, 26.15, .035, .12, .10, 0xc79a55, 'in-brass'); put(x + o, 2.06, 26.28, .05, .2, .05, k % 2 ? 0x7c2530 : 0x22382f, 'in-enamel'); } }
  for (const y of [1.6, 2.15, 2.7]) { put(-2, y, 27.75, 25, .05, .34, WALNUT, 'in-plank'); for (let k = 0; k < 62; k++) if ((k * 7) % 11 > 2) put(-14.2 + k * .4, y + .11, 27.75, .09, .18 + (k % 3) * .03, .09, [0x5b3a1c, 0x2f4a38, 0xc9a35d, 0xd8d3c4][(k * 5 + y * 10 | 0) % 4], 'in-enamel', 'round'); }
  sign(-2, 3.5, 27.92, 8, .8, Math.PI, letters('開拓赤煉瓦 量子ビヤホール', 'NEO SAPPORO QUANTUM BEER HALL', 0x3a241a, 0xe9d6a8), {bright: 1.3});
  // Casks by the north wall, dark hanging lamps along every bay.
  for (let k = 0; k < 9; k++) for (let q = 0; q < (k % 3 === 2 ? 1 : 2); q++) {
    const x = -20 + k * 2.4 + q * .1; put(x, .85 + q * 1.24, -27.0, 1.24, 1.5, 1.24, 0x8a6040, 'in-plank', 'round', 0, HALF);
    for (const o of [-.55, 0, .55]) put(x, .85 + q * 1.24, -27.0 + o, 1.27, .07, 1.27, IRON, 'in-enamel', 'round', 0, HALF);
  }
  hit(-10.4, 1.2, -27.0, 21, 2.4, 1.6);
  for (const z of [-19.3, -11.8, -4.2, 4.2, 11.8, 19.3]) for (let k = 0; k < 6; k++) {
    const x = -18 + k * 7.2; if (Math.abs(z) < 5 && x > 8) continue;
    beam(x, 5.0, z, x, 11.3, z, .025, IRON, 'in-enamel', 'pipe'); put(x, 4.86, z, .82, .34, .82, 0x24322c, 'in-enamel', 'taper'); put(x, 4.67, z, .30, .16, .30, WARM, 'in-glow', 'ball');
  }
  for (const [x, z, t] of [[-21.5, -9, 0], [-21.5, 9, 0]]) furnish(kit, 'planter', x, F, z, t + HALF);
  sign(-22.94, 7.2, 0, 7.6, 1.0, HALF, letters('明治二十三年 創業の醸造所', 'BREWING ON THIS SITE SINCE 1890', 0x3a241a, 0xe9d6a8), {bright: 1.3});
  describe('landmark.brewery_hall', '開拓赤煉瓦・量子ビヤホールとプラズマ煙突', '創成イースト・赤煉瓦工廠', 0, 18, 0, 62, 54, 60,
    '開拓使麦酒醸造所の系譜をくむ煉瓦の工場。三つ並ぶ切妻、石の帯、櫛形アーチの窓、高さ約56mの八角煙突を造形し、西の大扉から中へ入れる。館内は木の小屋組の下に、超電導の冷却環を巻いた銅の仕込み釜3基、長卓、立ち飲みのカウンターを置いた。煙突の環と切妻の縁は夜に光る。',
    '注文や飲食はできない。架空の館で、店名と創業年の掲示は演出。');
  return finish();
}

// Freight sheds east of the brewery.
export function buildWarehouse(plan) {
  const kit = createKit(plan), {place, model, hit, put, finish} = kit;
  place(774, -420, 'Brewery stores', {near: 220, far: 900});
  model('heritage/warehouse', 'warehouse', {turn: -HALF});
  hit(0, 7, 0, 62.4, 14, 70.4); kit.addSlab(774 - 32.1, -420, 2.4, 70, .5);
  for (const s of [-1, 1]) kit.addRamp(774 - 33.3, 774 - 30.9, -420 + (s > 0 ? 35 : -37.6), -420 + (s > 0 ? 37.6 : -35), s > 0 ? .5 : 0, s > 0 ? 0 : .5, 'z');
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) put(-32.1, .06 + k * .11, s * (37.3 - k * .65), 2.4, .12, 1.3, 0x9d968a, 'stone');
  // Crates and casks waiting on the dock.
  for (const [z, n] of [[-28, 3], [-20, 2], [4, 3], [13, 2], [26, 3]]) for (let k = 0; k < n; k++) {
    if (k % 2) { put(-31.5, 1.05, z + k * 1.2, 1.0, 1.1, 1.0, 0x8a6040, 'plank', 'round'); for (const y of [.7, 1.4]) put(-31.5, y, z + k * 1.2, 1.04, .06, 1.04, IRON, 'metal', 'round'); hit(-31.5, 1, z + k * 1.2, 1, 1.2, 1); }
    else { put(-31.5, .95, z + k * 1.2, 1.0, .9, 1.0, 0x9a744c, 'plank'); for (const y of [.62, 1.28]) put(-31.5, y, z + k * 1.2, 1.04, .1, 1.04, 0x7d5b3a, 'plank'); hit(-31.5, 1, z + k * 1.2, 1, 1, 1); }
  }
  return finish();
}

// Brick and white stone, two copper domes, and a concert hall inside.
export function buildCivic(plan) {
  const kit = createKit(plan), {place, put, beam, hit, solid, floor, stair, sign, model, lamp, describe, finish} = kit, X = -300, Z = 660;
  place(X, Z, 'Civic hall', {near: 230, far: 1100});
  model('heritage/civic', 'civic', {turn: Math.PI, inner: 44});
  for (const m of [-1, 1]) {
    hit(m * 10.4, 7, -21.5, 13.2, 14, 1); hit(m * 27.5, 7, 5, 1, 14, 34); hit(m * 22, 13, -17, 10, 26, 10);
    for (const x of [9.2, 7.2, 4.7]) hit(m * x, 3, -25.6, 1, 6, 1);
  }
  hit(0, 7, 21.5, 56, 14, 1);
  floor(0, .06, -24.4, 21, 4.8, 0xa9a49a, 'stone');
  sign(0, 6.18, -26.36, 9.0, .52, Math.PI, letters('豊平大正公会堂・電脳交響ホール', 'NEO SAPPORO SYMPHONY HALL', 0xd3ccbc, 0x2b2722), {bright: .95, near: 170});
  for (const m of [-1, 1]) for (const x of [13, 21]) lamp(m * x, 0, -29.5, 4.1);

  place(X, Z, 'Concert hall', {near: 34, far: 70, low: -2, high: 12, rooms: 60, inside: true});
  floor(0, F, 0, 54.2, 42.2, 0x8c6243, 'in-plank');
  for (const x of [0, -12.4, 12.4]) put(x, F + .008, -5.6, x ? 1.7 : 2.6, .014, 30, RED, 'in-cloth');
  put(0, F + .008, -18.2, 30, .014, 3.0, RED, 'in-cloth');
  // Stalls: red plush on iron, in four blocks with three aisles.
  for (let r = 0; r < 14; r++) {
    const z = -14.6 + r * 1.28;
    for (const [a, n] of [[-20.6, 13], [-11.3, 17], [1.55, 17], [13.45, 13]]) {
      for (let k = 0; k < n; k++) {
        const x = a + (k + .5) * .575;
        put(x, .48, z, .47, .11, .46, RED, 'in-cloth'); put(x, .84, z - .27, .49, .66, .09, RED, 'in-cloth', 'box', 0, -.13); put(x, .84, z - .335, .52, .72, .035, WALNUT, 'in-plank', 'box', 0, -.13);
      }
      for (let k = 0; k <= n; k++) { put(a + k * .575, .62, z - .02, .045, .05, .46, WALNUT, 'in-plank'); put(a + k * .575, .32, z - .10, .035, .55, .30, IRON, 'in-enamel'); }
      hit(a + n * .575 / 2, .55, z - .06, n * .575, 1.0, .62);
    }
  }
  // Platform, steps on the centre line, organ behind and a grand piano.
  floor(0, 1.3, 15.1, 54.2, 11.8, 0x9a6b45, 'in-plank'); put(0, .66, 9.24, 42, 1.24, .1, WALNUT, 'in-plank'); put(0, 1.29, 9.2, 42.2, .06, .3, 0xb9975a, 'in-brass');
  for (const m of [-1, 1]) hit(m * 12.8, .65, 9.4, 16.4, 1.3, .5);
  stair('z', 6.4, 9.2, 0, 9, F, 1.3, 0x8c6243, {kind: 'in-plank', nosing: 0xb9975a, rail: 0xb9975a});
  for (const m of [-1, 1]) hit(m * 24, 6, 9.3, 6.4, 12, .6);
  hit(0, 4, 19.5, 27, 8, 2); solid(0, 2, 17.2, 1.9, 1.4, .9, WALNUT, 'in-plank'); put(0, 1.72, 16.0, 1.5, .08, .4, WALNUT, 'in-plank'); for (const m of [-.6, .6]) put(m, 1.5, 16.0, .06, .42, .3, WALNUT, 'in-plank');
  put(-7.6, 2.12, 13.2, 1.5, .32, 2.3, 0x14110f, 'in-mirror'); put(-7.6, 2.0, 11.86, 1.5, .10, .42, 0x14110f, 'in-mirror'); put(-7.6, 2.07, 11.80, 1.25, .03, .16, 0xf0ebdc, 'in-enamel'); put(-7.05, 2.72, 13.3, 1.55, .035, 2.2, 0x14110f, 'in-mirror', 'box', 0, 0, .66);
  for (const [a, b] of [[-8.2, 12.2], [-7.0, 12.2], [-7.6, 14.2]]) put(a, 1.63, b, .11, .66, .11, 0x14110f, 'in-mirror', 'taper'); hit(-7.6, 1.9, 13, 1.7, 1.3, 2.9);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 9 + r * 2; k++) { const a = Math.PI * (.16 + .68 * k / (8 + r * 2)), q = 4.4 + r * 1.5, x = 1.6 + q * Math.cos(a) * 1.25, z = 10.9 + q * Math.sin(a) * .78; if (Math.hypot(x + 7.6, z - 13) < 2.4 || z > 17.6) continue; put(x, 1.75, z, .42, .05, .42, 0x23211f, 'in-cloth'); put(x, 2.1, z + .2, .42, .4, .04, 0x23211f, 'in-cloth'); for (const [i, j] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) put(x + i, 1.52, z + j, .025, .44, .025, 0xb9975a, 'in-brass'); }
  // Sound halo over the platform, then chandeliers and gallery lights.
  put(0, 9.6, 14.2, 9.4, 9.4, 9.4, 0xb9c0c4, 'in-steel', 'ring'); put(0, 9.52, 14.2, 9.4, 9.4, 9.4, 0x4de9ff, 'in-glow', 'ring');
  for (const m of [-1, 1]) for (const q of [-1, 1]) beam(m * 3.3, 9.6, 14.2 + q * 3.3, m * 3.3, 12.6, 14.2 + q * 3.3, .03, IRON, 'in-enamel', 'pipe');
  for (const [x, z, r] of [[0, -4, 2.3], [-13, -4, 1.5], [13, -4, 1.5]]) {
    beam(x, 9.2, z, x, 12.6, z, .04, 0xb9975a, 'in-brass', 'pipe'); put(x, 9.0, z, .5, .7, .5, 0xb9975a, 'in-brass', 'ball'); put(x, 8.6, z, r * 2, r * 2, r * 2, 0xb9975a, 'in-brass', 'ring'); put(x, 9.2, z, r * 1.2, r * 1.2, r * 1.2, 0xb9975a, 'in-brass', 'ring');
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; put(x + r * Math.cos(a), 8.82, z + r * Math.sin(a), .20, .28, .20, WARM, 'in-glow', 'ball'); beam(x, 8.95, z, x + r * Math.cos(a), 8.62, z + r * Math.sin(a), .03, 0xb9975a, 'in-brass', 'pipe'); }
  }
  for (const m of [-1, 1]) for (let k = 0; k < 6; k++) { put(m * 21.6, 5.55, -14 + k * 4.6, .10, .18, .10, 0xb9975a, 'in-brass'); put(m * 21.55, 5.36, -14 + k * 4.6, .2, .2, .2, WARM, 'in-glow', 'ball'); hit(m * 22.1, 3, -16.4 + k * 4.6, .5, 6, .5); }
  for (const x of [-15, -9, -3, 3, 9, 15]) { put(x, 11.9, 12, .3, .34, .3, IRON, 'in-enamel', 'round'); put(x, 11.7, 12, .24, .06, .24, 0xfff2dc, 'in-glow', 'round'); }
  for (const m of [-1, 1]) put(m * 18.2, 6.4, 9.75, 3.6, 10.2, .16, RED, 'in-cloth');
  put(0, 11.0, 9.75, 33, 1.5, .16, RED, 'in-cloth');
  describe('landmark.taisho_civic_hall', '豊平大正公会堂・電脳交響ホール', '南5条・大正白石公会堂', 0, 18, 0, 60, 36, 52,
    '煉瓦に白い石の帯を重ねた大正の公会堂。銅のドームを載せた双塔、列柱の車寄せ、弓形の破風を造形した。北の玄関から客席へ入り、中央の階段で舞台に上がれる。舞台奥は、四本に一本が発光するガラス管の量子パイプオルガン。双塔と軒の光の線は夜に灯る。',
    '架空の建物。座席には座れず、二階の桟敷へ上がる階段は省いた。演奏の音は鳴らない。');
  return finish();
}

// Palm house in the botanic garden, warm all winter.
export function buildGlasshouse(plan) {
  const kit = createKit(plan), {place, put, beam, hit, floor, model, prop, sign, finish} = kit, X = -900, Z = -300;
  place(X, Z, 'Palm house', {near: 200, far: 620});
  model('heritage/glasshouse', 'glasshouse');
  for (const m of [-1, 1]) {
    for (const s of [-1, 1]) { hit(s * 18, 3, m * 8, 16, 6, .5); hit(s * 26, 3, m * 4.85, .5, 6, 6.3); hit(s * 10, 3, m * 9, .5, 6, 2.4); }
    hit(0, 5, m * 10, 20, 10, .5);
  }
  sign(-26.12, 3.5, 0, 3.0, .42, -HALF, letters('電脳バイオ大温室', 'BIOSPHERE', 0x14302a, 0x9dffd4, false), {bright: 1.2});
  sign(26.12, 3.5, 0, 3.0, .42, HALF, letters('電脳バイオ大温室', 'BIOSPHERE', 0x14302a, 0x9dffd4, false), {bright: 1.2});
  place(X, Z, 'Palm house beds', {near: 60, far: 170, rooms: 150, inside: true});
  floor(0, F, 0, 52, 3.3, 0xb4aa9a, 'in-paver'); floor(0, F, 0, 5, 14, 0xb4aa9a, 'in-paver');
  // Raised beds with stone edging; a small pool below the lantern.
  const rnd = k => { const v = Math.sin(k * 57.3 + 9.1) * 43758.5; return v - Math.floor(v); };
  for (const s of [-1, 1]) for (const m of [-1, 1]) {
    for (const [x, w, deep] of [[s * 18, 15.2, 5.8], [s * 6.3, 7, 7.7]]) {
      const z = m * (1.75 + deep / 2);
      put(x, .26, z, w, .5, deep, 0x3d2f25, 'in-cloth'); hit(x, .3, z, w, .6, deep);
      put(x, .30, z - m * deep / 2, w + .2, .6, .22, 0xbdb5a6, 'in-stone'); for (const e of [-1, 1]) put(x + e * w / 2, .30, z, .22, .6, deep, 0xbdb5a6, 'in-stone');
      const tall = Math.abs(x) < 10, n = tall ? 7 : 13;
      for (let k = 0; k < n; k++) {
        const q = k * 13 + x * 3 + z * 7, a = x + (rnd(q) - .5) * (w - 1.4), b = z + (rnd(q + 1) - .5) * (deep - 1.4), size = tall ? 2.0 + rnd(q + 2) * 1.7 : 1.0 + rnd(q + 2) * .85;
        prop('tree_pot', a, .5 - .62 * size, b, rnd(q + 3) * 6.28, {scale: size, tint: GREENS[(rnd(q + 4) * 5) | 0]});
      }
      for (let k = 0; k < Math.round(w * 1.1); k++) prop('planter', x - w / 2 + .9 + k * (w - 1.8) / Math.round(w * 1.1), .02, z - m * (deep / 2 - .55), rnd(k + x) * .5, {scale: .9, tint: GREENS[(k * 3 + (x > 0 ? 1 : 0)) % 5]});
    }
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = s * (11.8 + k * 4.1); beam(x, 6.2, 0, x, 9.4, 0, .02, IRON, 'metal', 'pipe'); put(x, 6.1, 0, .34, .34, .34, WARM, 'glow', 'ball'); }
  for (const x of [-6, 0, 6]) { beam(x, 9, 0, x, 17.8, 0, .02, IRON, 'metal', 'pipe'); put(x, 8.8, 0, .5, .5, .5, WARM, 'glow', 'ball'); }
  for (const x of [-15, 15]) for (const z of [-1.3]) kit.bench(x, F, z, 0, 2);
  return finish();
}

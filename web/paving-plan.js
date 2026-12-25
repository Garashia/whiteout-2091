// Which ground lies where. Plain numbers shared by the street shader, the
// kerbs and the tests: every block has a paving theme, every street a kind.
const CELL = 120;

/** Layers of the paving sheet, in the order of art/paving.py, with their size in metres. */
export const LAYERS = Object.freeze({herring: [1.6, 1.6], basalt: [1.8, 1.8], fan: [1.6, 1.6], wave: [1.2, 1.2], hex: [1.8, 2.0784609690826525],
  terrazzo: [1.2, 1.2], plank: [1.68, 1.68], slab: [2.4, 2.4], gravel: [2, 2], cobble: [1.6, 1.6], block: [1.2, 1.2]});
const layer = Object.fromEntries(Object.keys(LAYERS).map((k, i) => [k, i]));

/** Letters and signs of the marks sheet, in the order they are packed. */
export const LETTERS = [...new Set('0123456789北南東西大通条丁目止まれバス専用市電赤んが時計台公園狸小路すきの創成川優先雪札幌駅歩行者自転車')].join('');
export const SIGNS = Object.freeze({ahead: 0, aheadLeft: 1, right: 2, bicycle: 3, paw: 4, ginkgo: 5, tanuki: 6, clock: 7, tower: 8, brick: 9, lantern: 10, water: 11});
/** Manhole covers in the order they are packed. */
export const LIDS = Object.freeze(['さっぽろ時計台', '雪のまち札幌', '豊平川の鮭', 'ライラック札幌', '開拓使の麦と泡', '大通公園の塔',
  '市電環状線', '北大の銀杏並木', '狸小路商店街', 'ネオ札幌超電導', '赤れんが庁舎', 'すすきの夜の味']);

// How the accent stone is laid into the main one.
const BAND = 0, PIXEL = 1, FRAME = 2, RIVER = 3, DIAMOND = 4, CIRCUIT = 5;
/** main stone, accent stone, pattern, colour of the light set into it */
export const THEMES = Object.freeze({
  office:   [layer.slab, layer.basalt, BAND, 0x49dcff],
  ekimae:   [layer.slab, layer.basalt, PIXEL, 0x9fe8ff],
  akapla:   [layer.herring, layer.slab, FRAME, 0xffa24a],
  odori:    [layer.slab, layer.fan, FRAME, 0x6dffa0],
  clock:    [layer.fan, layer.slab, DIAMOND, 0xffe2a0],
  tanuki:   [layer.terrazzo, layer.basalt, DIAMOND, 0xffb02e],
  susukino: [layer.basalt, layer.terrazzo, PIXEL, 0xff3fa0],
  canal:    [layer.wave, layer.slab, BAND, 0x35c8ff],
  brewery:  [layer.herring, layer.cobble, BAND, 0xff9a3c],
  campus:   [layer.gravel, layer.slab, FRAME, 0xd8ffb0],
  north:    [layer.hex, layer.basalt, RIVER, 0xa58cff],
  west:     [layer.cobble, layer.gravel, RIVER, 0x8dffb8],
  tech:     [layer.basalt, layer.hex, CIRCUIT, 0x3dfff0],
  hexes:    [layer.hex, layer.slab, BAND, 0x9fd8ff],
  bricked:  [layer.slab, layer.herring, PIXEL, 0xffc27a],
  fans:     [layer.fan, layer.herring, RIVER, 0xffd9a0]
});
export const THEME_NAMES = Object.freeze(Object.keys(THEMES));
export const KINDS = Object.freeze({standard: 0, tram: 1, boulevard: 2, bicycle: 3, cobbled: 4, charging: 5, shared: 6, patched: 7});

function roll(i, j, salt) {
  let n = Math.imul(i + 811, 374761393) ^ Math.imul(j - 233, 668265263) ^ Math.imul(salt + 7, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

/** Name of the paving of block (i, j). */
export function themeOf(i, j) {
  if (i === 1 && j === -2) return 'clock';
  if (i === 2) return 'canal';
  if (j === -3 && i >= -5 && i <= -2) return 'akapla';
  if (i >= 3 && i <= 7 && j >= -5 && j <= -3) return 'brewery';
  if (j === 0 && i >= -11 && i <= 1) return 'odori';
  if (j === 2 && i >= -5 && i <= 1) return 'tanuki';
  if (j >= 3 && j <= 6 && i >= -4 && i <= 1) return 'susukino';
  if ((i === -1 || i === 0) && j >= -7 && j <= 3) return 'ekimae';
  if (j <= -8 && i <= -4) return 'campus';
  if (j <= -8 && i <= 4) return 'north';
  if (i <= -10) return 'west';
  if (i >= 8 && j >= -8) return 'tech';
  // The rest of the city changes its paving every couple of blocks.
  const near = i >= -9 && i <= 7 && j >= -7 && j <= 6;
  const pool = near ? ['office', 'office', 'bricked', 'fans', 'hexes', 'ekimae'] : ['hexes', 'bricked', 'fans', 'office', 'north', 'west'];
  return pool[roll(Math.floor(i / 2), j, 1) % pool.length];
}

/** Seed of block (i, j), one byte: patterns, yards and covers all follow from it. */
export const seedOf = (i, j) => roll(i, j, 2) & 255;

/**
 * Kind of the street on grid line `line`, along the block `at`.
 * axis 'x' is a north-south street at x = line * 120, axis 'z' runs east-west.
 */
export function streetKind(axis, line, at) {
  const ns = axis === 'x';
  if (ns ? (line === 0 || line === 3) && at >= -4 && at <= 2 : (line === -4 || line === 3) && at >= 0 && at <= 2) return KINDS.tram;
  if (ns ? line === 0 : (line === 0 || line === 1) && at >= -12 && at <= 1) return KINDS.boulevard;
  const i = ns ? line : at, j = ns ? at : line;
  if (i >= 4 && i <= 7 && j >= -5 && j <= -2) return KINDS.cobbled;
  if (!ns && j >= 3 && j <= 5 && i >= -4 && i <= -1) return KINDS.shared;
  if (!ns && (j === -2 || j === -3) && i >= -4 && i <= -2) return KINDS.shared;
  if (ns && j <= -8 && i > -4 && i <= 4) return KINDS.bicycle;
  if (i >= 8 && j >= -8) return KINDS.charging;
  const outer = i < -9 || i > 7 || j < -7 || j > 6, r = roll(line * 2 + ns, Math.floor(at / 4), 3) % 100;
  if (outer) return r < 46 ? KINDS.patched : r < 62 ? KINDS.bicycle : r < 72 ? KINDS.shared : r < 80 ? KINDS.charging : KINDS.standard;
  return r < 42 ? KINDS.standard : r < 66 ? KINDS.bicycle : r < 84 ? KINDS.charging : KINDS.boulevard;
}

/** Ground behind the buildings: 0 car park, 1 concrete, 2 court, 3 gravel, 4 and 5 the garden on the west or east corner, 6 the forecourt of a landmark. */
export function yardOf(i, j, {zone, garden, lots} = {}) {
  if (zone === 1) return 6;
  if (garden) return garden.x < i * CELL + 60 ? 4 : 5;
  return lots?.length ? 1 : Math.floor(seedOf(i, j) / 7) % 4;
}

/** Bytes for the city texture: yard and theme, streets on the west (low) and north (high) edge, seed. */
export function groundCode(i, j, cell) {
  return [THEME_NAMES.indexOf(themeOf(i, j)) | yardOf(i, j, cell) << 4, streetKind('x', i, j) | streetKind('z', j, i) << 4, seedOf(i, j)];
}

/** Lines of light from the station. West and east bundles follow the avenue, then branch off. */
const SPINE = 13.3, APART = .32, START = -594;
export const GUIDES = Object.freeze([
  {name: '赤れんが庁舎', colour: 0xff5a3c, sign: 'brick', side: -1, slot: 1, end: -346.7, then: [[-133.3, -346.7], [-133.3, -300], [-392, -300]]},
  {name: '狸小路', colour: 0xffb02e, sign: 'tanuki', side: -1, slot: 0, end: 300, then: [[-84, 300]]},
  {name: 'すすきの', colour: 0xff3fa0, sign: 'lantern', side: -1, slot: -1, end: 345, then: []},
  {name: '時計台', colour: 0xffe9a8, sign: 'clock', side: 1, slot: 1, end: -133.3, then: [[133.3, -133.3], [133.3, -176]]},
  {name: 'テレビ塔', colour: 0x4dff8a, sign: 'tower', side: 1, slot: 0, end: 34, then: [[150, 34]]},
  {name: '創成川', colour: 0x35c8ff, sign: 'water', side: 1, slot: -1, end: 86, then: [[254, 86]]}
]);
/** Branches as straight pieces [x0, z0, x1, z1, line]. */
export function guidePieces() {
  return GUIDES.flatMap((g, k) => {
    let at = [g.side * (SPINE + g.slot * APART), g.end];
    return g.then.map(next => { const piece = [...at, ...next, k]; at = next; return piece; });
  });
}
export const GUIDE = Object.freeze({spine: SPINE, apart: APART, start: START});

/** Walks across the middle of a block: z of the walk, west and east end, half width. */
export const WALKS = Object.freeze([[34, -1210, 250, 2], [86, -1210, 250, 2], [300, -590, 230, 3], [-300, -525, -150, 3]]);
/** True where the kerb on a north-south street gives way to one of them. */
export const crossedAt = (x, z) => WALKS.some(([at, west, east, half]) => x > west && x < east && Math.abs(z - at) < half + 1);

// Distances from the centre of a crossing, along the street.
export const CROSSING = Object.freeze({from: 11.2, to: 14.6, stop: 16.3, corner: 3});

/** The dial in front of the clock tower: centre and radius. */
export const DIAL = Object.freeze({x: 165, z: -147, r: 9});

/** Covers set into the pavement of block (i, j): where, and which picture. */
export function lidsOf(i, j) {
  const seed = seedOf(i, j), list = [];
  // One on every side, in the half where the traffic beside it leaves the crossing.
  for (let side = 0; side < 4; side++) {
    const b = 23 + (seed * (side + 3)) % 24, a = 11.65, u = 60 - a, v = 60 - b;
    const [x, z] = [[-u, -v], [u, v], [v, -u], [-v, u]][side];
    list.push({x: i * CELL + 60 + x, z: j * CELL + 60 + z, picture: (seed + side * 5 + i * 3 + j * 7 + 1200) % 12});
  }
  return list;
}

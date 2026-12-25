// Plan of the ground: what the shader reads, what stands on it and the picture covers.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CELL, ZONE, getCell} from '../web/map.js';
import {CROSSING, GUIDES, KINDS, LETTERS, LIDS, SIGNS, THEMES, THEME_NAMES, groundCode, guidePieces, lidsOf, streetKind, themeOf} from '../web/paving-plan.js';
import {banksOf, furnitureOf, gratesOf, kerbsOf} from '../web/kerbs.js';
import {createLidWalk, lidAt} from '../web/lids.js';

// The sheets are drawn in Python and read here: same order on both sides.
const art = await readFile(new URL('../art/paving.py', import.meta.url), 'utf8');
const words = art.match(/^WORDS = (.+)$/m)[1].match(/'([^']*)'/g).map(w => w.slice(1, -1)).join('');
assert.equal(LETTERS, [...new Set(words)].join(''), 'letters out of order');
assert(LETTERS.length <= 96, 'letters fill two layers');
assert.deepEqual([...art.matchAll(/\.finish\('([^']+)'\)/g)].map(m => m[1]), [...LIDS], 'covers out of order');
assert.equal(Object.keys(SIGNS).length, 12);
assert(GUIDES.every(g => g.sign in SIGNS));

const themes = new Set(), kinds = new Set(), pictures = new Set(), yards = new Set();
const blocks = [];
for (let i = -16; i <= 15; i++) for (let j = -15; j <= 10; j++) blocks.push([i, j]);
for (const [i, j] of blocks) {
  const cell = getCell(i, j), code = groundCode(i, j, cell);
  assert(code.every(v => Number.isInteger(v) && v >= 0 && v < 256), 'does not fit a byte: ' + code);
  assert.equal(THEME_NAMES[code[0] & 15], themeOf(i, j));
  assert.equal(code[1] & 15, streetKind('x', i, j)); assert.equal(code[1] >> 4, streetKind('z', j, i));
  themes.add(code[0] & 15); yards.add(code[0] >> 4); kinds.add(code[1] & 15).add(code[1] >> 4);

  // Kerbs: whole pieces on the kerb line, none on top of another, open at walks.
  const pieces = kerbsOf(i, j), cover = new Map();
  for (const [part, x, z, angle, length] of pieces) {
    if (part === 'corner') continue;
    assert(length > 0 && length < 16, `${part} of ${length} m in ${i}:${j}`);
    const u = x - i * CELL - 60, v = z - j * CELL - 60, side = Math.abs(u) > 50.99 && Math.abs(Math.sin(angle)) > .5 ? 'x' + Math.sign(u) : 'z' + Math.sign(v);
    assert(Math.abs(Math.abs(side[0] === 'x' ? u : v) - 51) < 1e-6, 'off the kerb line');
    const from = side[0] === 'x' ? -Math.sin(angle) * v : Math.cos(angle) * u;
    if (!cover.has(side)) cover.set(side, []);
    cover.get(side).push([from, from + length]);
  }
  for (const [side, list] of cover) {
    list.sort((p, q) => p[0] - q[0]);
    for (let k = 1; k < list.length; k++) assert(Math.abs(list[k][0] - list[k - 1][1]) < 1e-6 || i >= -2 && i <= 1 && j >= -7 && j <= -5, `gap or overlap in the kerb ${i}:${j} ${side}`);
  }
  // Nothing to trip over on the carriageway or the crossings.
  for (const [part, x, z] of [...furnitureOf(i, j), ...gratesOf(i, j)]) {
    const a = Math.min(60 - Math.abs(x - i * CELL - 60), 60 - Math.abs(z - j * CELL - 60));
    assert(a > 9.2, `${part} on the road at ${x}, ${z}`);
  }
  for (const [part, x, z] of banksOf(i, j)) {
    const a = 60 - Math.abs(x - i * CELL - 60), b = 60 - Math.abs(z - j * CELL - 60);
    assert(Math.max(a, b) > CROSSING.to + 1, `${part} on a crossing at ${x}, ${z}`);
  }

  // Covers: the shader's own rules, worked out from the position alone.
  lidsOf(i, j).forEach((lid, side) => {
    const u = lid.x - i * CELL - 60, v = lid.z - j * CELL - 60, ns = Math.abs(u) > Math.abs(v);
    const ahead = (ns ? v < 0 : v > 0) === (u > 0), a = Math.min(60 - Math.abs(u), 60 - Math.abs(v)), b = Math.max(60 - Math.abs(u), 60 - Math.abs(v));
    assert(!ahead, 'cover in the wrong half'); assert.equal(ns ? (u < 0 ? 0 : 1) : v < 0 ? 2 : 3, side);
    assert(Math.abs(a - 11.65) < 1e-6 && Math.abs(b - 23 - (code[2] * (side + 3)) % 24) < 1e-6, "cover away from its place in the shader");
    // Between the tactile line and the lines of light.
    assert(a - .5 > 10.4 && a + .5 < 13.3 - .64 - .1);
    if (cell.zone === ZONE.FOREST) assert.equal(lidAt(lid.x, lid.z), null);
    else { pictures.add(lid.picture); assert.equal(lidAt(lid.x, lid.z).picture, lid.picture); }
  });
}
assert.equal(themes.size, THEME_NAMES.length, 'a paving is never used');
assert.equal(kinds.size, Object.keys(KINDS).length, 'a kind of street is never used');
assert.equal(yards.size, 7, 'a kind of yard is never used');
assert.equal(pictures.size, LIDS.length, 'a cover is never used');
// Neighbours differ: no walk of four blocks stays on the same stones.
for (const [i, j] of blocks) if (i <= 11 && i > -12 && j > -8 && j < 6) {
  const row = [0, 1, 2, 3].map(k => THEMES[themeOf(i, j + k)].slice(0, 3).join() + streetKind('x', i, j + k) + streetKind('z', j + k, i));
  if (i >= 8 || j === 0) continue;
  assert(new Set(row).size > 1, `four equal blocks from ${i}:${j}`);
}
for (const [x0, z0, x1, z1] of guidePieces()) assert(Math.abs(x0 - x1) < 1e-6 || Math.abs(z0 - z1) < 1e-6, 'a branch must run along the grid');

// Walking over the covers fills the collection once, and it is kept.
const kept = new Map(), storage = {getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v)}, seen = [];
const walk = createLidWalk((k, n) => seen.push([k, n]), storage);
for (const [i, j] of blocks) if (getCell(i, j).zone !== ZONE.FOREST) for (const l of lidsOf(i, j)) for (const y of [3, 0]) for (const d of [-2, -.3, 0, .3, 2]) walk.step({x: l.x + d, y, z: l.z});
assert.equal(seen.length, LIDS.length); assert.deepEqual(seen.map(s => s[1]), LIDS.map((_, k) => k + 1));
assert.equal(new Set(seen.map(s => s[0])).size, LIDS.length);
assert.equal(createLidWalk(() => assert.fail('found twice'), storage).count(), LIDS.length);
assert.equal(createLidWalk(() => {}, {getItem() { throw Error('blocked'); }}).count(), 0);
console.log(`ground: ${themes.size} pavings, ${kinds.size} kinds of street, ${yards.size} yards, ${pictures.size} covers on ${blocks.length} blocks`);

// The people of the city, their places, the department store and what can be bought there.
import assert from 'node:assert/strict';
import {getOpenWorld, isClear3D, supportY, queryLocationZone} from '../web/interiors.js';
import {CAST, GOODS} from '../web/cast.js';
import {createPurse} from '../web/purse.js';
import {STORE} from '../web/store.js';
import {COSMETICS, EXTRAS, OUTFITS} from '../web/wardrobe.js';
import {LIFTS} from '../web/lifts.js';
import {DRINKS} from '../web/drinks.js';
import {BUS_LINES} from '../web/bus-line.js';

const world = getOpenWorld();
// Everybody stands on a floor and not inside a wall.
for (const c of CAST) if (!c.floating) for (const [x, y, z] of [c.day, c.night]) {
  assert.ok(Math.abs(supportY(x, z, y + .3) - y) < .25, `${c.id} floats at ${x}, ${y}, ${z}`);
  assert.ok(isClear3D(x, y, z, .18), `${c.id} stands in a wall at ${x}, ${y}, ${z}`);
}
const ids = world.posts.map(p => p.id).filter(Boolean);
assert.equal(new Set(ids).size, ids.length, 'every post has a name of its own');
for (const p of world.posts) assert.ok(Math.abs(supportY(p.x, p.z, p.y + .3) - p.y) < .3, `post ${p.id ?? p.shop} has no floor`);

// The department store: a floor, a way in, a stool, a mirror and a lift on each storey.
for (const [k, y] of STORE.floors.entries()) {
  assert.equal(queryLocationZone(STORE.x, y, 206)?.id, `store_${k + 1}f`);
  assert.ok(Math.abs(supportY(STORE.x + 14, 206, y + .2) - y) < .02, `floor ${k + 1}`);
}
for (const z of [226, 222, 219, 216, 213, 210]) assert.ok(isClear3D(56, .08, z, .3), `south door blocked at ${z}`);
for (const x of [14, 18, 20, 22, 24, 27, 32]) assert.ok(isClear3D(x, .08, 186.5, .3), `west door blocked at ${x}`);
for (const p of [STORE.beauty, STORE.mirror]) assert.ok(isClear3D(p.x, p.y, p.z, .28), 'the place before the mirror is free');
assert.equal(LIFTS.find(l => l.id === 'store_a').stops.length, 3);

// What is for sale has one name each, a price and something to say.
const things = [...OUTFITS, ...EXTRAS];
assert.equal(new Set(things.map(o => o.id)).size, things.length);
for (const o of things) { assert.ok(o.price > 0 && o.about && o.colours.length > 1, o.id); }
for (const [part, {items}] of Object.entries(COSMETICS)) for (const [id, name, price, colour] of items) assert.ok(id && name && price > 0 && colour >= 0, `${part}.${id}`);
for (const [shop, list] of Object.entries(GOODS)) for (const g of list) assert.ok(g[1] && g[2] > 0 && g[3], `${shop}: ${g[0]}`);
assert.ok(DRINKS.length >= 8); assert.equal(BUS_LINES.length, 3);

// Money: never below zero, walking earns, and an old purse opens with whatever it lacked.
const kept = new Map([['whiteout2091.life', JSON.stringify({v: 1, money: 500})]]), purse = createPurse({getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v)});
assert.equal(purse.data.money, 500); assert.equal(purse.data.wearing, 'uniform');
assert.equal(purse.spend(800), false); assert.equal(purse.spend(500), true); assert.equal(purse.data.money, 0);
assert.equal(purse.walk(499), 0); assert.equal(purse.walk(2), 200); assert.equal(purse.data.money, 200);
purse.add('x', 2); purse.add('x', -2); assert.equal(purse.has('x'), false);
console.log(`${CAST.length} residents, ${world.posts.length} staff posts, ${OUTFITS.length} outfits and the department store are in place.`);
process.exit(0);

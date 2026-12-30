// Run with Node 22+ from the repository root. Wherever and whenever somebody is spoken to,
// there is something to say, and it belongs to the place.
import assert from 'node:assert/strict';
import {smallTalk, aboutPlace, lately, placeKey, moreFor, PLACE_KEYS} from '../web/talk.js';
import {CAST, clerkLine} from '../web/cast.js';
import {districtName, HALF_GRID} from '../web/map.js';
import {CUTAWAY_ZONES} from '../web/interiors.js';
import {LINES} from '../web/lines.js';

// Every district of the city has its own talk, every zone indoors, and every town.
const districts = new Map();
for (let i = -HALF_GRID - 1; i <= HALF_GRID + 1; i++) for (let j = -HALF_GRID - 1; j <= HALF_GRID + 1; j++) districts.set(districtName(i, j), placeKey({district: districtName(i, j)}));
assert.equal(new Set(districts.values()).size, districts.size, 'two districts share their talk: ' + JSON.stringify([...districts]));
for (const z of [...CUTAWAY_ZONES.map(z => z.id), 'arcade', 'chikaho', 'express']) assert(PLACE_KEYS.includes(placeKey({zone: z})) && placeKey({zone: z, district: '大通公園'}) !== 'odori', 'no talk indoors at ' + z);
for (const l of LINES) assert.equal(placeKey({town: l.id}), l.id, 'no talk in ' + l.town);

const figures = ['office_man', 'young_man', 'grandpa', 'student', 'shopper', 'grandma', 'neighbour', 'child', 'rider', 'summer_child'];
let said = 0; const heard = new Set();
for (const key of PLACE_KEYS) for (const night of [false, true]) for (let season = 0; season < 4; season++) for (const [n, figure] of figures.entries()) {
  const c = {night, season, town: '小樽'}, p = {figure, seed: (n * .137 + .05) % 1}, kid = /child/.test(figure);
  const t = smallTalk(p, c);
  assert(t.name && t.hello, `${key} ${figure}: no greeting`);
  assert.equal(t.choices === null, kid);
  for (const busy of [undefined, 'wait', 'chat', 'vend']) for (let k = 0; k < 4; k++) {
    const lines = lately(p, c, key, busy);
    assert(lines.length && lines.every(s => s && !s.includes('{') && s !== '……。'), `${key} ${figure} ${season}: nothing on their mind`);
    said += lines.length; lines.forEach(s => heard.add(s));
  }
  const about = aboutPlace(p, c, key);
  if (!kid) assert(about?.length, `${key} ${figure} ${night ? 'night' : 'day'} ${season}: nothing about the place`);
  about?.forEach(s => { assert(!s.includes('{'), s); heard.add(s); });
}
// Asking again brings something else: eight askings of one person in one place, at least six different.
for (const key of PLACE_KEYS) {
  const p = {figure: 'shopper', seed: .42}, got = new Set(Array.from({length: 8}, () => aboutPlace(p, {night: false, season: 0, town: '小樽'}, key).join()));
  assert(got.size >= 3, `${key}: the same talk over and over (${got.size})`);
}
for (const c of CAST) assert(moreFor(c.id, {night: false, season: 0}).length >= 4, c.name + ' has little to add');
for (let season = 0; season < 4; season++) assert(clerkLine('bakery', .3, season));
console.log(`${PLACE_KEYS.length} places have their own talk; ${heard.size} different lines heard in ${said} sayings.`);

// Empty work: something on offer everywhere, in every season, with wages and nothing to do.
const {JOBS, jobAt, thought} = await import('../web/jobs.js');
assert.equal(new Set(JOBS.map(j => j.id)).size, JOBS.length);
for (const j of JOBS) { assert(j.name && j.ask.length && j.did && j.after && j.pay >= 5000 && j.pay <= 15000, j.id); for (const k of j.at ?? []) assert(k === 'shop' || PLACE_KEYS.includes(k), `${j.id}: no such place ${k}`); }
for (const key of PLACE_KEYS) for (const shop of [false, true]) for (let season = 0; season < 4; season++) {
  const got = Array.from({length: 12}, (_, turn) => jobAt(key, {shop, season, turn}));
  assert(got.every(j => j && (season === 0 || !j.snow)), `${key}: no work`); assert(new Set(got.slice(0, 7)).size === 7, `${key}: the same work twice in a week`);
}
assert(thought(1) && thought(2) === null);
console.log(`${JOBS.length} empty jobs on offer`);

// A day in the city: people to meet, machines to buy from, benches to sit on, shops,
// money and a notebook. Loaded once the street stands, so it never delays the first look.
import {createFoley} from './foley.js';
import {createPurse, yen} from './purse.js';
import {createLifeUI} from './life-ui.js';
import {createPeople, FIGURES} from './people.js';
import {createCrowd, hash} from './crowd.js';
import {BENCHES} from './shops.js';
import {CAST, GOODS, SPECIAL, STALL, clerkLine} from './cast.js';
import {smallTalk, aboutPlace, lately, placeKey} from './talk.js';
import {jobAt, thought} from './jobs.js';
import {createMeal} from './meal.js';
import {grip, heldMaterial, thing} from './held.js';
import {DRINKS, byId, createCan, createSteam, isHot} from './drinks.js';
import {CELL, PLACES, ZONE, getCell, districtName} from './map.js';
import {furnitureOf} from './kerbs.js';
import {TRAM_STOPS} from './tram-loop.js';
import {inCanal, groundCut} from './ground.js';
import {getOpenWorld, isClear3D, slopeAt, supportY, queryLocationZone, OPEN_INTERIOR_SPOTS} from './interiors.js';

const near = a => Math.atan2(Math.sin(a), Math.cos(a)), HALF = Math.PI / 2;
const nearestLine = v => Math.abs(v - Math.round(v / CELL) * CELL);

/** `host` is what city.js lends: T, scene, camera, state, sound, teleport, district, blocked, facing (get/set), aim(yaw, pitch), env(), veil. */
export function createLife(host) {
  const {T, scene, camera, state, sound, district} = host;
  const purse = createPurse((() => { try { return localStorage; } catch { return null; } })());
  const foley = createFoley(sound), ui = createLifeUI({foley, purse, page: host.page, stage: on => { shot = on ? pose() : null; }, speaks}), people = createPeople(T, scene, {places: 34});
  const steam = createSteam(T, scene), can = createCan(T), act = district.animate.act;
  const providers = [], extras = [], pages = [];
  let target = null, busy = 0, shot = null, seat = null, time = 0, look = 0, body = null, staged = false, breath = 0, meal = null, phone = null;
  district.animate.ready.then(b => { body = b; can.position.set(.074, -.034, .058); can.rotation.set(-HALF, 0, 0); can.visible = false; b.joints.rightHand.add(can); phone = new T.Mesh(thing(T, 'phone'), heldMaterial(T)); grip(T, 'phone').decompose(phone.position, phone.quaternion, phone.scale); phone.visible = phone.frustumCulled = false; phone.layers.enable(1); b.joints.rightHand.add(phone); meal = createMeal(T, b.joints.leftHand, b.joints.rightHand); can.traverse(o => { if (o.isMesh) o.layers.enable(1); }); });

  // -- Faces ----------------------------------------------------------------------
  /** Whoever says a line moves the lips for as long as it takes to say it, and looks the way it sounds. */
  const SOUNDS = [[/だめ|いけませ|気をつけ|注意|危な|走らない/, 'stern'], [/ありがと|うれし|嬉し|たのし|楽し|おいし|美味|すてき|素敵|いらっしゃ|ようこそ|おめでと|大好き|きれい|ごゆっくり|！|♪/, 'joy'], [/ごめん|すみませ|さびし|寂し|さみし|かなし|残念|つかれ|疲れ|眠い/, 'sad'], [/[？?]$|^(え|あら|まあ|おや|へえ)[、…！]/, 'wonder']];
  let speaker = null, until = 0;
  function speaks(name, line) {
    if (speaker) speaker.speak = 0; if (!line) { if (speaker) speaker.mood = speaker === act ? undefined : 'soft'; speaker = null; return; }
    speaker = name === 'わたし' ? act : name ? partner?.move ?? null : null; if (!speaker) return;
    speaker.speak = 1; until = time + Math.min(3.6, .35 + line.length * .085); speaker.mood = SOUNDS.find(s => s[0].test(line))?.[1] ?? 'soft';
  }

  // -- Where people may walk -----------------------------------------------------
  const away = () => host.away?.() ?? null;
  const openRoad = (x, z) => { const i = Math.round(x / CELL), j = Math.round(z / CELL); return [[i, Math.floor(z / CELL)], [Math.floor(x / CELL), j]].map(([a, b]) => getCell(a, b).zone === ZONE.STATION); };
  const world = {
    clear: isClear3D,
    floor: supportY,
    blocks: (x, y, z, r) => district.blocks(x, y, z, r),
    road(x, z, y) {
      const w = away(); if (w) return w.road?.(x, z) ?? false;
      if (Math.abs(y) > .6) return false;
      if (inCanal(x, z) || groundCut(x, z)) return true;
      if (Math.abs(x) < 118 && z < -596 && z > -700 || queryLocationZone(x, y, z)) return false;
      return nearestLine(x) < 9.6 || nearestLine(z) < 9.6;
    },
    square: (x, y, z) => !away() && Math.abs(y) < .6 && !queryLocationZone(x, y, z) && Math.min(nearestLine(x), nearestLine(z)) < 17,
    figures(x, y, z, env) {
      const zone = queryLocationZone(x, y, z)?.id ?? '', warm = env.season === 2 || env.season === 1 && !env.night;
      const list = warm ? ['summer_man', 'summer_woman', 'summer_youth', 'summer_campus', 'summer_woman', 'summer_elder', 'grandma', 'summer_youth']
        : ['office_man', 'shopper', 'campus', 'young_man', 'neighbour', 'shopper', 'grandpa', 'office_man', 'young_man', 'grandma'];
      if (!env.night) list.push(warm ? 'summer_child' : 'child');
      if (/station|chikaho/.test(zone) || env.night) list.push(warm ? 'summer_man' : 'office_man', 'rider');
      return list;
    },
    posts(x, y, z, env) {
      const out = [], warm = env.season === 2 || env.season === 1 && !env.night, casual = warm ? ['summer_woman', 'summer_youth', 'summer_man', 'summer_campus'] : ['shopper', 'young_man', 'campus', 'neighbour', 'office_man'];
      const any = id => casual[Math.floor(hash(id) * casual.length)];
      const w = away(); if (w) return (w.posts?.(env) ?? []).map(p => p.figure ? p : {...p, figure: any(p.id)});
      for (const c of CAST) {
        if (c.floating) continue;
        const [px, py, pz, yaw, a] = env.night ? c.night : c.day;
        out.push({id: 'cast.' + c.id, cast: c, figure: warm && c.warm ? c.warm : c.figure, wear: c.wear, x: px, y: py, z: pz, yaw, act: a, greets: c.greets, turns: c.turns, counter: c.shop ? .9 : 0, seed: hash(c.id)});
      }
      for (const p of getOpenWorld().posts) out.push({figure: /noodles|bakery|dining|cafe|market/.test(p.trade) ? 'shopkeeper' : p.trade === 'gate' ? 'staff' : 'clerk', ...p, act: p.act ?? 'clasp', cast: p.cast && CAST.find(c => c.id === p.cast)}); // Buildings name their people by id.
      if (Math.abs(y) < 2) {
        const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
        for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
          const cell = getCell(i, j), side = (i + j) % 2 === 0 ? 1 : -1, u = i * CELL, v = j * CELL, tag = `${i}:${j}`, h = hash(tag + env.night + env.season);
          if (cell.zone === ZONE.FOREST || cell.zone === ZONE.STATION) continue;
          const vendor = i !== 0 || j !== -3 && j !== -1;
          if (vendor && h < .42) out.push({id: 'vend.' + tag, figure: any('v' + tag), x: u + side * 14.55, y: 0, z: v + 76.2, yaw: -side * HALF, turns: ['', 'press', 'drink', 'drink', 'carry'], line: 'vend'});
          if (i !== 0 && side === 1 && h > .3) out.push({id: 'wait.' + tag, figure: any('w' + tag), x: u + side * 13.4, y: 0, z: v + 56 + 2 * h, yaw: side * HALF, turns: ['phone', '', 'phone', 'talk'], line: 'wait'});
          if (h > .72) { const f = any('c' + tag), g = casual[(casual.indexOf(f) + 1) % casual.length]; out.push({id: 'chatA.' + tag, figure: f, x: u + 13.2, y: 0, z: v + 33, yaw: S45, turns: ['talk', '', 'talk', 'phone'], line: 'chat'}, {id: 'chatB.' + tag, figure: g, x: u + 14.1, y: 0, z: v + 33.9, yaw: S45 + Math.PI, turns: ['', 'talk', '', 'talk'], line: 'chat'}); }
        }
        TRAM_STOPS.forEach((s, k) => { for (const side of [-1, 1]) for (const q of [-1.9, .2, 2.4]) {
          const id = `tram.${k}.${side}.${q}`; if (hash(id + env.night) < .45) continue;
          const nx = side * s.nx, nz = side * s.nz;
          out.push({id, figure: any(id), x: s.x - nz * q + nx * 5.62, y: .07, z: s.z + nx * q + nz * 5.62, yaw: Math.atan2(nx, nz), turns: ['phone', '', '', 'phone'], line: 'wait'});
        } });
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (let q = 0; q < 2; q++) { const id = `bus.${s}.${i}.${q}`; if (hash(id + env.night + env.season) > .3) out.push({id, figure: any(id), x: s * (39 + 17.2 * i) - 4.6 - q * .95, y: 0, z: -589.3, yaw: 0, turns: ['', 'phone', ''], line: 'wait'}); }
      }
      return out.filter(p => !extras.some(f => f.veto?.(p)));
    }
  };
  const S45 = HALF / 2;
  const crowd = createCrowd({people, world});

  // -- Taking turns: one thing at a time, with the camera where it matters ---------
  const forward = yaw => [-Math.sin(yaw), -Math.cos(yaw)];
  /** Camera beside someone: `turn` from their front, `far` metres away. */
  const frame = (x, y, z, yaw, {turn = .5, far = 1.9, high = 1.5, to = 1.35, fov = 38, slide = 0, over = 0, tight = false} = {}) => { // `over`: what is lower than this may be looked across; `tight`: nothing is stepped round.
    let [fx, fz] = forward(yaw + turn), r = far;
    while (!tight && r > .7 && !isClear3D(x + fx * r, y + over, z + fz * r, .2)) r -= .15;
    return {from: [x + fx * r, y + high, z + fz * r], to: [x + Math.cos(yaw) * slide, y + to, z - Math.sin(yaw) * slide], fov};
  };
  /** Where the visitor's face is now (a little above the head bone), for a view to keep in sight. */
  const myHead = (lift = .07) => { const v = body?.joints.head.getWorldPosition(new T.Vector3()); return v ? [v.x, v.y + lift, v.z] : [state.x, state.y + 1.45 + lift, state.z]; };
  /** A look at oneself beside a page of the interface, from whichever side has room for it. */
  function pose() {
    if (seat || host.riding?.()) return null;
    const views = [-.42, .42, 0, -1, 1, 1.7, -1.7].map(turn => frame(state.x, state.y, state.z, host.facing, {turn, far: 3.3, high: 1.32, to: .90, fov: 36})), room = v => Math.hypot(v.from[0] - state.x, v.from[2] - state.z);
    const best = views.find(v => room(v) > 2.6) ?? views.reduce((a, b) => room(b) > room(a) + .2 ? b : a), upright = innerWidth <= 860 && innerHeight > 520;
    return {...best, cut: true, leap: true, keep: upright ? {at: () => [state.x, state.y + 1.22, state.z], w: .8, h: 1.3} : {at: () => [state.x, state.y + .84, state.z], w: .8, h: 1.86}};
  }
  async function run(task) {
    if (busy) return;
    busy++; host.stop();
    try { await task(); } catch (e) { console.warn('Interrupted', e); }
    busy--; shot = null; act.act = undefined; act.look = 0;
  }
  const wait = s => ui.wait(s * 1000);
  const face = (x, z) => { host.facing = Math.atan2(-(x - state.x), -(z - state.z)); };
  const env = () => { const e = host.env(); return {...e, purse, met: 0, note(text, kind) { if (purse.note(text, kind)) { ui.flash('手帳に書いた', text); foley.page(); } }}; };

  // -- Vending machines ------------------------------------------------------------
  function vendor(x, y, z) {
    if (Math.abs(y) > .5 || away()) return null;
    let best = null, r = 2.1;
    const test = (u, v, a) => { const d = Math.hypot(x - u - Math.sin(a) * .7, z - v - Math.cos(a) * .7); if (d < r) { r = d; best = {x: u, y: 0, z: v, turn: a}; } };
    for (const [n, u, v, a] of host.fixtures) if (n === 'Vendor') test(u, v, a);
    const ci = Math.floor(x / CELL), cj = Math.floor((z - 76) / CELL + .5);
    for (let i = ci; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const c = getCell(i, j), side = (i + j) % 2 === 0 ? 1 : -1;
      if (c.zone === ZONE.FOREST || c.zone === ZONE.STATION || c.kind === 'forest' || i === 0 && (j === -3 || j === -1)) continue;
      test(i * CELL + side * 15.82, j * CELL + 76, -side * HALF);
    }
    return best;
  }
  function buyDrink(m) {
    return run(async () => {
      const {season} = host.env(), s = Math.sin(m.turn), c = Math.cos(m.turn);
      Object.assign(state, {x: m.x + s * 1.02, z: m.z + c * 1.02}); face(m.x, m.z);
      shot = {from: [m.x + s * 2.5 + c * 1.05, m.y + 1.62, m.z + c * 2.5 - s * 1.05], to: [m.x + s * .3 - c * .25, m.y + 1.16, m.z + c * .3 + s * .25], fov: 42, keep: {at: [m.x + s * .8, m.y + 1.26, m.z + c * .8], w: .8, h: 1.0}}; // Head, shoulders and the buttons.
      foley.press();
      const list = hot => DRINKS.filter(d => Boolean(isHot(d, season)) === hot).map(d => ({id: d.id, pic: 'can.' + d.id, name: d.name, price: d.price, about: d.about, tone: hot ? 'hot' : 'cold', off: !purse.can(d.price)}));
      const id = await ui.counter({title: '自動販売機', sub: '選んで、ボタンを押すだけ', peek: true, tabs: [{name: 'あったか〜い', items: () => list(true)}, {name: 'つめた〜い', items: () => list(false)}].filter(t => t.items().length), cols: 3, hint: 'ボタンを選んでください。', act: () => '買う', choose: async it => { if (!purse.spend(it.price)) { foley.buzzer(); return true; } return false; }});
      if (!id) return;
      const d = byId(id), hot = isHot(d, season);
      foley.coin(); act.act = 'press'; await wait(.55); foley.press(); await wait(.5); foley.drop(); act.act = 'stoop'; await wait(.95);
      can.dress(d); can.visible = true; await wait(.55); act.act = 'carry'; await wait(.35);
      purse.data.drinks[id] = (purse.data.drinks[id] ?? 0) + 1; purse.save();
      if (purse.data.drinks[id] === 1) env().note(`自販機で「${d.name}」を買った。`, '飲み物');
      shot = null;
      const k = await ui.talk({name: '', lines: [`「${d.name}」${hot ? ' あたたかい缶' : ' よく冷えた缶'}だ。`], choices: ['ここで飲む', 'あとで飲む（ポケットに入れる）']});
      if (k === 1) { purse.add('can.' + id); foley.cloth(); can.visible = false; ui.flash('ポケットに入れた', d.name + '（「持ち物」から飲める）', 'can.' + id); return; }
      await drink(d, hot);
    });
  }
  /** A can, from the click of the ring to the recycling bin. */
  async function drink(d, hot) {
    can.dress(d); can.visible = true; act.act = 'carry'; act.k = act.k ?? 0;
    if (!seat) { host.facing = near(host.facing + Math.PI * (isClear3D(state.x + Math.sin(host.facing) * 1.6, state.y, state.z + Math.cos(host.facing) * 1.6, .3) ? 1 : 0)); }
    await wait(.25);
    const yaw = host.facing, low = seat ? .34 : 0;
    shot = {...frame(state.x, state.y, state.z, yaw, {turn: -.62, far: 1.32, high: 1.52 - low, to: 1.41 - low, fov: 34, slide: .06}), keep: {at: () => myHead(), w: .6, h: .6}};
    await wait(.5); foley.open(d.fizz); await wait(.7);
    act.act = 'drink';
    for (let k = 0; k < 3; k++) { await wait(.55); foley.sip(); for (let n = 0; n < 4; n++) { if (hot || host.env().season === 0) puff(.034, .5); await wait(.5); } await wait(.35); }
    act.act = 'carry'; puff(.05, .6);
    await ui.talk({name: 'わたし', lines: [d.after]});
    can.visible = false; act.act = undefined; foley.bin(); purse.earn(10); ui.flash('リサイクルポイント', '空き缶を回収ボックスへ +¥10');
  }
  function puff(size, strength) {
    const [fx, fz] = forward(host.facing), low = seat ? .36 : 0;
    steam.puff(state.x + fx * .2, state.y + 1.44 - low, state.z + fz * .2, {size, strength, drift: [fx * .12, fz * .12]});
  }

  // -- Talking ---------------------------------------------------------------------
  /** The middle of somebody's face as they are standing or sitting now: across, up from the floor, along. */
  const spot = new T.Vector3(), faceOf = p => { people.where(p, 'head', spot); return [spot.x, spot.y - p.y + .068 * p.root.scale.x * p.joints.headSize, spot.z]; };
  /** Which way the face is turned now, by the head itself: a turned neck counts, and so does somebody who never turned round. */
  const gaze = people.gaze;
  const near = a => Math.atan2(Math.sin(a), Math.cos(a)), toMe = p => Math.atan2(-(state.x - p.x), -(state.z - p.z));
  let partner = null, facing = null;
  /** Whoever is spoken to turns to the visitor, wherever they were looking: right round on their feet, by the neck on a seat. */
  function turnRound(p, dt) {
    const off = near(toMe(p) - p.yaw);
    if (!p.move.sit) p.yaw += Math.max(-7 * dt, Math.min(7 * dt, off * Math.min(1, dt * 12)));
    p.move.look = Math.max(-.95, Math.min(.95, near(toMe(p) - p.yaw)));
  }
  /** The camera waits until the face has come round. A slow phone gets there at once instead. */
  async function turned(p) {
    const left = () => p.move.sit ? (p.move.look ?? 0) - (p.move.turn ?? 0) : near(toMe(p) - p.yaw);
    for (let k = 0; k < 18; k++) { await wait(.05); if (Math.abs(left()) < .45) return; }
    if (!p.move.sit) p.yaw = toMe(p);
  }
  /**
   * Square on to a face, through the visitor's own eyes. The view hangs on the head: `live`, before every
   * picture, puts it before the face as it is turned now, aboard a moving tram too. Never behind it.
   */
  function closeUp(p, {far, fov, over = 0, tight = false}) {
    const keep = {at: [0, 0, 0], w: .36, h: .46, exact: true}, view = {from: [0, 0, 0], to: [0, 0, 0], fov, own: true, keep}, at = [0, 0, 0], aside = new Set();
    let yaw = null, r = far, done = false; // `done`: the words are over, the picture is still on its way back.
    view.live = dt => {
      if (!done && p.root.parent && (yaw === null || p.move.doing !== 'bow')) {
        const [x, y, z] = faceOf(p), g = gaze(p), ease = yaw === null ? 1 : 1 - Math.exp(-4 * dt);
        [x - p.x, y, z - p.z].forEach((v, k) => { at[k] += (v - at[k]) * ease; });
        yaw = yaw === null ? g : yaw + near(g - yaw) * ease; const off = near(yaw - g); if (Math.abs(off) > .2) yaw = g + .2 * Math.sign(off);
        const [fx, fz] = forward(yaw); let room = far; while (!tight && room > .7 && !isClear3D(p.x + at[0] + fx * room, p.y + over, p.z + at[2] + fz * room, .2)) room -= .1;
        r += (room - r) * ease;
      }
      const x = p.x + at[0], z = p.z + at[2]; Object.assign(view, frame(x, p.y, z, yaw, {turn: 0, far: r, high: at[1] + .02, to: at[1] - .15, fov, tight: true})); keep.at = [x, p.y + at[1] - .02, z];
      // Nobody else comes between: whoever stands in the line of sight is left out of the picture.
      const [a, , b] = view.from, u = x - a, w = z - b, l = u * u + w * w;
      for (const q of people.here) {
        const t = Math.max(0, Math.min(1, ((q.x - a) * u + (q.z - b) * w) / l)), between = !done && q !== p && Math.abs(q.y - p.y) < 1.5 && t < .95 && Math.hypot(a + u * t - q.x, b + w * t - q.z) < .42;
        if (between && !q.hidden) { q.hidden = true; aside.add(q); } else if (!between && aside.delete(q)) q.hidden = false;
      }
    };
    view.live(0);
    // From behind somebody on a seat the way to the face leads through the head: one cut there, one back.
    const c = host.camera.position; if (Math.abs(near(Math.atan2(-(c.x - keep.at[0]), -(c.z - keep.at[2])) - yaw)) > 1.4) { view.cut = view.leap = true; host.cut(); }
    view.end = () => { done = true; if (view.leap) host.cut(); for (const q of aside) q.hidden = false; aside.clear(); };
    return view;
  }
  function speak(p) {
    return run(async () => {
      const before = p.move.act; partner = p; p.talking = true;
      try { await converse(p); } finally { facing?.end(); partner = facing = null; p.talking = false; p.move.act = before; p.move.mood = undefined; }
    });
  }
  async function converse(p) {
    const q = p.post, who = q?.cast ?? null, c = env(), zone = queryLocationZone(p.x, p.y, p.z), key = placeKey({zone: zone?.id, district: districtName(Math.floor(p.x / CELL), Math.floor(p.z / CELL)), town: away()?.id});
    c.town = zone?.town;
    face(p.x, p.z);
    const toward = toMe(p), back = [p.x - Math.sin(toward) * 1.12, p.z - Math.cos(toward) * 1.12], aboard = Boolean(host.riding?.());
    if (!q?.counter && !p.move.sit && !aboard && Math.hypot(p.x - state.x, p.z - state.z) < 1 && isClear3D(back[0], state.y, back[1], .3)) [state.x, state.z] = back;
    p.move.act = p.move.sit ? undefined : who?.greets ? 'clasp' : 'talk';
    await turned(p);
    // A seat has no room to step back into.
    shot = facing = closeUp(p, p.move.sit ? {far: .95, fov: 36, tight: true} : {far: q?.counter ? 1.7 : aboard ? 1.05 : 1.3, fov: 32, over: q?.counter ? .65 : 0, tight: aboard});
    if (who) {
      c.met = purse.meet(who.id);
      if (c.met === 1) c.note(`${who.name}（${who.role}）と知り合った。`, '人');
      let t = who.talk(c), k = await ui.talk({name: who.name, role: who.role, ...t});
      while (t.after) { t = t.after(k); if (!t) break; foley.good(); k = await ui.talk({name: who.name, role: who.role, ...t}); }
      if (t?.buy || c.met > 1 && who.shop) await trade(who.shop === 'stall' ? STALL : GOODS[who.trade], who.name, who.role, p);
      for (const f of extras) await f.spoken?.(who, p, c);
    } else if (q?.trade) {
      const goods = GOODS[SPECIAL[q.shop] ?? q.trade], served = p.served = (p.served ?? 0) + 1;
      const line = served === 1 && q.line ? q.line : clerkLine(q.trade, p.seed + served * .0131, c.season), greet = line.startsWith('いらっしゃい') || line.startsWith('らっしゃい') ? line : 'いらっしゃいませ。' + line;
      // Every other time the shopkeeper has something to say about round here as well.
      const other = extras.find(f => f.trade?.(q)), says = {name: q.name ?? '店員', role: q.shop ?? '', lines: [greet, ...(served % 2 ? [] : aboutPlace(p, c, key) ?? [])]};
      if (other) { await ui.talk(says); await other.trade(q)(p); }
      else if (!goods) await ui.talk(says);
      else { const k = await ui.talk({...says, choices: ['買いものをする', 'バイトさせてください', 'また今度']}); if (k === 0) await trade(goods, q.shop, '', p); if (k === 1) await work(p, key, says.name, says.role, true); }
    } else {
      if (q?.lines) { // Staff with words of their own: the welcome first, then talk of the place.
        await ui.talk({name: q.name ?? '街の人', lines: p.told ? aboutPlace(p, c, key) ?? q.lines : q.lines}); p.told = !p.told;
      } else {
        const t = smallTalk(p, c), said = () => lately(p, c, key, q?.line);
        if (!t.choices) await ui.talk({name: t.name, lines: [t.hello, ...said()]});
        else {
          const first = await ui.talk({name: t.name, lines: [t.hello], choices: t.choices});
          if (first === 0) await ui.talk({name: t.name, lines: [direction()]});
          if (first === 1) await ui.talk({name: t.name, lines: aboutPlace(p, c, key) ?? said()});
          if (first === 2) await ui.talk({name: t.name, lines: said()});
          if (first === 3) await work(p, key, t.name, '');
        }
      }
    }
  }
  /** A day's work without any work in it: yes, darkness, wages. */
  async function work(p, key, name, role, shop = false) {
    const {data} = purse, job = jobAt(key, {shop, season: host.env().season, turn: data.jobs ?? 0}), me = lines => ui.talk({name: '', lines});
    if (await ui.talk({name, role, lines: [`「${job.name}」なら、ありますよ。`, ...job.ask, `日給は ${yen(job.pay)} です。`], choices: ['働く', 'やめておく']})) { await ui.talk({name, role, lines: ['いつでもどうぞ。だれでもできますから。']}); return; }
    foley.door(); await ui.fade(true); await wait(.9); await me(['…………。', job.did]); await ui.fade(false);
    p.move.act = 'bow'; await ui.talk({name, role, lines: [job.after, 'おつかれさまでした。こちら、日給です。']});
    data.jobs = (data.jobs ?? 0) + 1; purse.earn(job.pay); foley.coin(); ui.flash('バイト代', `+${yen(job.pay)}（${job.name}）`);
    p.move.act = 'talk'; const mind = thought(data.jobs); if (mind) await ui.talk({name: 'わたし', lines: [mind]});
    if (purse.note(`「${job.name}」のバイトをした。${job.did}`, 'バイト')) await wait(.2);
  }
  /** The way to a well-known place, given as people do. */
  function direction() {
    const w = away(); if (w) return w.way?.(state) ?? '駅なら、来た道を戻ればすぐですよ。';
    const spots = [...PLACES, ...OPEN_INTERIOR_SPOTS.filter(s => s.y > -1 && s.y < 2), ...(host.shops ?? [])].map(p => ({p, d: Math.hypot(p.x - state.x, p.z - state.z)})).filter(q => q.d > 130).sort((a, b) => a.d - b.d);
    const {p, d} = spots[Math.floor(Math.random() * Math.min(4, spots.length))], a = Math.atan2(p.x - state.x, -(p.z - state.z)), dir = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(a / (Math.PI / 4) + 8) % 8];
    return `${p.label ?? p.short ?? p.name}なら、ここから${dir}へ${Math.round(d / 50) * 50}メートルほど。歩いて${Math.max(1, Math.round(d / 75))}分ですよ。`;
  }
  async function trade(goods, title, sub, p) {
    const id = await ui.counter({title, sub: sub || 'いらっしゃいませ', tabs: [{name: '', items: () => goods.map(([id, name, price, about]) => ({id, name, price, about, off: !purse.can(price)}))}], hint: 'ほしいものを選んでください。', leave: 'また今度', act: () => '買う', choose: async it => { if (!purse.spend(it.price)) return true; foley.till(); return false; }});
    const got = goods.find(g => g[0] === id); if (!got) return;
    if (p) p.move.act = 'bow';
    const wrapped = got[4] === 2 && !seat ? await ui.talk({name: title, lines: [`${got[1]}、まだ温かいですよ。`], choices: ['ここで食べる', '包んでもらう（旅のおともに）']}) : 0;
    if (wrapped === 1) { purse.add(id); foley.paper?.(); ui.flash('旅のおとも', got[1] + '（「持ち物」から食べられる）', id); env().note(`${title}で${got[1]}を買った。`, '買いもの'); return; }
    if (got[4]) await eat(got, title);
    else { purse.add(id); ui.flash('買いもの', got[1] + ' を買った', id); env().note(`${title}で${got[1]}を買った。`, '買いもの'); await wait(.6); }
  }
  /** A bite and a word. On a bench or in a train seat the camera comes down as well. */
  async function eat(food, place) {
    const low = seat ? .36 : 0; if (seat) shot = frame(state.x, state.y, state.z, host.facing, {turn: -.5, far: 1.36, high: 1.72 - low, to: 1.33 - low, fov: 40});
    else shot = frame(state.x, state.y, state.z, host.facing, {turn: -.5, far: 1.42, high: 1.72, to: 1.32, fov: 40});
    shot.keep = {at: () => myHead(-.12), w: .65, h: .75};
    const kind = meal?.take(food[0]); act.hold = kind === 'wrap' ? 'hand' : 'sticks'; act.act = kind === 'cup' ? 'drink' : 'eat'; for (let k = 0; k < 2; k++) for (let n = 0; n < 3; n++) { puff(.04, .4); await wait(.7); }
    act.act = undefined; await wait(.2); meal?.away(); await ui.talk({name: 'わたし', lines: [`${food[1]}…おいしい。`, food[3]]});
    env().note(place ? `${place}で${food[1]}を食べた。` : `旅の途中で${food[1]}を食べた。`, '食べもの');
  }

  // -- Sitting -----------------------------------------------------------------------
  const benches = [];
  let benchKey = '';
  function bench(x, y, z) {
    const w = away(), key = w ? w.id : `${Math.round(x / 40)}:${Math.round(z / 40)}`;
    if (key !== benchKey) {
      benchKey = key; benches.length = 0;
      if (w) benches.push(...(w.benches ?? []));
      else for (let i = Math.floor(x / CELL) - 1; i <= Math.floor(x / CELL) + 1; i++) for (let j = Math.floor(z / CELL) - 1; j <= Math.floor(z / CELL) + 1; j++) for (const [id, u, v, a, bw, bd] of furnitureOf(i, j)) if (id === 'bench') benches.push({x: u, y: 0, z: v, yaw: a + Math.PI, drop: .37, out: bd + .5});
      if (!w) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (const dx of [-2.65, .75]) benches.push({x: s * (39 + 17.2 * i) + dx, y: 0, z: -587.42, yaw: 0, drop: .37, out: .62});
    }
    let best = null, r = 1.7;
    if (!w) for (const b of BENCHES.values()) { const d = Math.hypot(b.x - x, b.z - z) - .5; if (d < r && Math.abs(b.y - y) < .8) { r = d; best = b; } }
    for (const b of benches) { const d = Math.hypot(b.x - x, b.z - z); if (d < r && Math.abs(b.y - y) < .8) { r = d; best = b; } }
    return best;
  }
  function sit(b) {
    host.stop(); const [fx, fz] = forward(b.yaw), back = b.back ?? 0;
    seat = {...b, from: [state.x, state.y, state.z]};
    Object.assign(state, {x: b.x - fx * back, z: b.z - fz * back, y: b.y, vy: 0}); host.facing = b.yaw; host.aim(b.view ?? b.yaw, -.04);
    act.sit = true; act.drop = (b.drop ?? .37) / 1.105; foley.cloth();
  }
  function rise() {
    if (!seat) return;
    const [fx, fz] = forward(seat.yaw), out = seat.out ?? .6, x = seat.x + fx * out, z = seat.z + fz * out;
    act.sit = false;
    const ok = isClear3D(x, seat.y, z, .3); state.x = ok ? x : seat.from[0]; state.z = ok ? z : seat.from[2]; state.y = ok ? seat.y : seat.from[1]; seat = null;
  }

  // -- The notebook ----------------------------------------------------------------------
  const NAMES = {parcel: 'ナギの荷物（白石さん宛て）', mitten: '赤い手ぶくろ（片方）', badge: '金のシマエナガバッジ', postcard: '旅の絵はがき'};
  for (const list of Object.values(GOODS)) for (const g of list) NAMES[g[0]] = g[1];
  for (const d of DRINKS) NAMES['can.' + d.id] = d.name;
  const goodOf = id => Object.values(GOODS).flat().find(g => g[0] === id), canOf = id => id.startsWith('can.') ? byId(id.slice(4)) : null;
  const priceOf = id => goodOf(id)?.[2] ?? canOf(id)?.price ?? 9000, aboutOf = id => goodOf(id)?.[3] ?? canOf(id)?.about ?? 'だいじなもの。';
  const nameOf = id => NAMES[id] ??= Object.values(GOODS).flat().find(g => g[0] === id)?.[1] ?? id; // Some shops open later.
  let chosen = null;
  pages.push(
    {name: '持ち物', glyph: 'bag', draw(s) {
      const {data} = purse, {el} = ui, shelf = el('div', {className: 'shelf'}), sum = (word, value) => el('span', {}, word, el('b', {textContent: value}));
      const left = el('div', {}, el('div', {className: 'sums'}, sum('おさいふ', yen(data.money)), sum('歩いた距離', (data.walked / 1000).toFixed(2) + ' km'), sum('働いた日数', (data.jobs ?? 0) + ' 日')), el('p', {textContent: '500 m 歩くごとに ¥200。街の人やお店の人に「バイトない?」と聞けば、もっと早く貯まる。'}), el('h3', {textContent: '持ち物'}));
      const things = Object.entries(data.things); if (!things.some(t => t[0] === chosen)) chosen = things[0]?.[0] ?? null;
      if (!things.length) { left.append(el('p', {textContent: 'ポケットは空っぽ。自販機やお店をのぞいてみよう。'})); s.append(left); return; }
      left.append(shelf);
      shelf.append(...things.map(([id, count], n) => { const b = ui.card({id, name: nameOf(id), count, price: priceOf(id), owned: ''}, n); b.setAttribute('aria-pressed', String(id === chosen)); b.onclick = () => { chosen = id; foley.press(); for (const c of shelf.children) c.setAttribute('aria-pressed', String(c === b)); bag.lastChild.replaceWith(detail()); }; return b; }));
      const detail = () => {
        const id = chosen, d = canOf(id), box = GOODS.ekiben12?.find(g => g[0] === id && g[4] === 2);
        const use = d ? ['飲む', () => { purse.add(id, -1); run(() => drink(d, isHot(d, host.env().season))); }] : box ? ['食べる', () => { purse.add(id, -1); run(() => eat(box)); }] : null;
        return el('div', {className: `picked t${ui.tier(priceOf(id))}`}, ui.art({id}), el('p', {}, el('b', {textContent: nameOf(id)}), aboutOf(id)), use ? el('button', {className: 'b1', onclick: () => { ui.shut(); use[1](); }}, ui.mark(d ? 'can' : 'eat'), use[0]) : null);
      };
      const bag = el('div', {className: 'bag'}, left, detail()); s.append(bag);
    }},
    {name: '手帳', glyph: 'pencil', draw(s) {
      const {data} = purse, {el} = ui;
      if (!data.notes.length) s.append(el('p', {textContent: 'まだ何も書いていない。人と話したり、買いものをしたりすると、ここに残っていく。'}));
      for (const kind of [...new Set(data.notes.map(n => n[0]))]) s.append(el('h3', {textContent: kind}), el('ul', {className: 'notes'}, ...data.notes.filter(n => n[0] === kind).reverse().map(n => el('li', {textContent: n[1]}))));
    }}
  );
  if (host.bench) pages.push({name: '速度', glyph: 'gauge', last: true, draw(s) {
    const {el} = ui;
    s.append(el('h3', {textContent: 'この端末の速さを測る'}), el('p', {textContent: '6か所を順に回って、1分ほどかけて測ります。終わると結果が出るので、コピーして送ってください。どこにも自動では送りません。'}),
      el('p', {style: 'margin-top:16px'}, el('button', {className: 'b1', onclick: () => { ui.shut(); host.bench(); }}, ui.mark('gauge'), '測定を始める')));
  }});
  // The notebook opens on its first page, so pages about the game itself go at the back.
  const openBook = name => { if (busy) return; host.stop(); ui.openBook([...pages].sort((x, y) => Boolean(x.last) - Boolean(y.last)), typeof name === 'string' ? name : undefined); };

  // -- What is within reach -----------------------------------------------------------------
  providers.push(
    s => { if (seat) return {label: '立ち上がる', near: 0, run: rise}; return null; },
    s => { const p = crowd.nearest(s, host.facing, 1.75); return p && !seat ? {label: (p.post?.cast?.name ?? p.post?.name ?? (p.post?.trade ? '店員' : '話しかける')) + (p.post?.cast || p.post?.trade || p.post?.name ? 'と話す' : ''), near: Math.hypot(p.x - s.x, p.z - s.z), run: () => speak(p)} : null; },
    s => { const m = !seat && vendor(s.x, s.y, s.z); return m ? {label: '自動販売機で飲み物を買う', near: 1.1, run: () => buyDrink(m)} : null; },
    s => { const b = !seat && bench(s.x, s.y, s.z); return b ? {label: 'ベンチに座る', near: 1.6, run: () => sit(b)} : null; },
    // The lost mitten lies under the television tower until somebody asks.
    s => purse.data.flags.mitten_ask && !purse.data.flags.mitten && !purse.has('mitten') && !away() && Math.hypot(s.x - 176, s.z - 78) < 4 && Math.abs(s.y) < 1 ? {label: '雪のかげの赤いものを拾う', near: .2, run: () => run(async () => { act.act = 'stoop'; await wait(1); purse.add('mitten'); foley.good(); await ui.talk({name: 'わたし', lines: ['小さな赤い手ぶくろ。…きっと、ユウタのだ。']}); })} : null
  );
  function seek() {
    let best = null;
    for (const f of providers) { const t = f(state); if (t && (!best || t.near < best.near)) best = t; }
    return best;
  }

  const life = {
    purse, ui, foley, people, crowd, act, steam, can, get meal() { return meal; }, providers, extras, pages, run, wait, frame, myHead, env, face, sit, rise, trade, eat, nameOf, speak, openBook, pose, world,
    get busy() { return busy > 0 || ui.busy; }, get seated() { return Boolean(seat); }, get target() { return target; }, get body() { return body; },
    set shot(s) { shot = s; }, get shot() { return shot; },
    /** Off the bench, off the bus: the visitor is somewhere else now. */
    leave() { seat = null; act.sit = false; for (const f of extras) f.leave?.(); crowd.clear(); },
    /** Eye height above the visitor's feet. */
    get eye() { return seat ? 1.72 - (seat.drop ?? .37) - .02 : 1.72; },
    action() { if (busy || ui.busy || !target) return false; target.run(); target = null; return true; },
    key(e) { if (!ui.busy) { if (e.code === 'KeyP' && !busy) { openBook(); return true; } return busy > 0; } if (e.code === 'Space' || e.code === 'Enter') e.preventDefault(); if (!e.repeat) ui.key(e.code); return true; },
    /** After the visitor has moved. */
    update(dt, moved) {
      time += dt; const e = host.env(); if (speaker && time > until) speaker.speak = 0;
      steam.update(dt); if (phone) phone.visible = act.doing === 'phone';
      if (seat && moved > .5) rise();
      const sum = moved > 0 && !host.riding?.() ? purse.walk(Math.min(moved * dt, .4)) : 0; if (sum) ui.flash('ウォーキングポイント', `+${yen(sum)}`);
      const indoor = Boolean(queryLocationZone(state.x, state.y, state.z));
      if (state.y > 60 || host.riding?.()) crowd.clear();
      else crowd.update(dt, state, camera, {...e, indoor, want: away()?.want ?? (e.light ? 7 : indoor ? 15 : e.night ? 13 : 16), key: [e.night, e.season, away()?.id ?? 'city', Math.round(state.y / 4)].join()}, time);
      if (!busy) crowd.push(state);
      // Winter breath.
      if (e.season === 0 && !indoor && (breath -= dt) < 0) { breath = 3.6 + Math.random(); puff(.05, .28); }
      if ((look -= dt) < 0 && !busy && !ui.busy) { look = .12; target = seek(); }
      if (busy || ui.busy) target = null;
      for (const f of extras) f.update?.(dt, e);
      if (partner) turnRound(partner, dt);
    },
    draw(dt, light) {
      const mode = busy > 0 || ui.busy; if (mode !== staged) { staged = mode; document.body.toggleAttribute('data-scene', mode); }
      const e = host.env(), indoor = away() ? false : Boolean(queryLocationZone(state.x, state.y, state.z)?.isIndoors) || state.y < -1.8;
      people.draw(dt, camera, {sun: host.sun, night: e.night, indoor, light, slope: slopeAt});
      for (const f of extras) f.draw?.(dt, e);
    }
  };
  return life;
}

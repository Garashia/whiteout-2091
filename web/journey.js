// Excursions. A ticket, an express, an hour of landscape in about a minute, and a town at the
// other end with its own map (web/regions). The same train waits there to bring one home.
import {region} from './regions/index.js';
import {LINES, lineOf} from './lines.js';
import {GOODS} from './cast.js';
import {createAway, AWAY_X} from './away.js';
import {seatPlaces} from './express.js';
import {CAR_GAP, CAR_LENGTH, PLATFORM_Y, TRACK_Z} from './station.js';

const PI = Math.PI, yen = n => '¥' + n.toLocaleString('ja-JP'), HOME = {x: 0, z: -743, yaw: 0, y: 16.52};
export const BENTO = {
  wakkanai: ['かにめし', 1480, 'ふたを開けると、いちめんのかに。'], asahikawa: ['旭岳しょうゆ飯', 1180, '焦がし醤油の香りがする。'], obihiro: ['炭火の豚丼弁当', 1280, 'ひもを引くと温まる。'], kushiro: ['さばの棒ずし', 1320, '脂がのって、口の中でほどける。'],
  nemuro: ['花咲がに寿司', 1580, '甘くて、すこし海の味。'], otaru: ['うにいくら弁当', 1680, 'ちいさな宝石箱。'], hakodate: ['いかめし', 880, 'もち米がぎゅっと詰まっている。'], tomakomai: ['ほっきめし', 980, 'ほんのり桜色のほっき貝。'],
  rusutsu: ['高原野菜のサンド', 760, 'しゃきしゃきの音がする。'], niseko: ['じゃがバター弁当', 860, 'ほくほくを、ひと口ずつ。'], muroran: ['やきとり弁当', 940, '豚なのに、やきとり。洋からしで。'], toya: ['わかさぎ天むす', 820, '湖の小さな魚が、ぴょこん。']
};

/** One boxed lunch for every town. Bought at the station they can be wrapped and eaten later. */
GOODS.ekiben12 = [...Object.entries(BENTO).map(([id, [name, price, about]]) => ['eki.' + id, name, price, about, 2]), ['eki.tea', '急須のお茶', 180, 'ふたが湯のみになる。', 1]];

export function createJourney(life, host) {
  const {T, state} = host, {purse, ui, foley, run, providers, extras, pages} = life;
  let world = null, coach = null, line = null, travelled = 0, speed = 0, clock = 0, ride = null, asked = '', nearTown = null;
  purse.data.stamps ??= {};

  function setWorld(place) {
    coach?.dispose?.(); coach = null; world = place ? createAway(T, {scene: host.scene, snow: host.snow, light: host.env().light}, place) : null; host.setAfar(world); return world;
  }
  async function standTrain(l, x, y, z, cars, dir = 1) {
    await host.expresses.load(); if (!host.expresses.ready) return null;
    const set = host.expresses.build({cars, nose: l.nose, look: l.look, dir}); set.group.position.set(x, y, z); host.scene.add(set.group);
    const drop = set.dispose; set.dispose = () => { host.scene.remove(set.group); drop(); }; return set;
  }
  const arrive = async (r, place) => { host.teleport(AWAY_X + place.x, place.z, place.yaw ?? 0, place.pitch ?? .02, place.y ?? world.land(place.x, place.z) + .02); state.y = world.floor(state.x, state.z, (place.y ?? world.land(place.x, place.z)) + 1); };

  /** Straight to a town: the end of a ride, or a link. */
  async function visit(id) {
    const place = await region(id); ride = null; line = lineOf(id);
    setWorld(place); await arrive(place, place.arrive); const s = place.station;
    coach = await standTrain(line, AWAY_X + s.x, s.y, s.z, 3, s.dir ?? -1); coach?.doors(-1, 1);
    host.cut(); life.crowd.clear();
  }
  async function stamp(id) {
    const l = lineOf(id), first = !purse.data.stamps[id]; if (!first) return;
    purse.data.stamps[id] = Date.now(); purse.save(); foley.good?.(); const n = Object.keys(purse.data.stamps).length;
    ui.flash('駅スタンプ', `${l.town}（${n} / ${LINES.length}）`); life.env().note(`特急「${l.name}」で${l.town}へ行った。${l.words}。`, '遠出');
    if (n === LINES.length) { purse.earn(20000); ui.flash('十二の街、ぜんぶ', '記念の旅費 +¥20,000'); }
  }
  async function goHome() {
    await ui.fade(true); const l = line; setWorld(null); line = null; ride = null;
    host.teleport(HOME.x, HOME.z, HOME.yaw, .04, HOME.y); host.cut(); await life.wait(.5); await ui.fade(false); if (l) ui.voice(`${l.town}からの特急「${l.name}」は、ネオ札幌に到着しました。`, '駅の放送');
  }

  // -- Aboard ---------------------------------------------------------------------------
  async function depart(l) {
    await ui.fade(true); line = l; purse.data.ticket = null; purse.save(); host.trainFleet.uncall?.();
    const {rideRegion, FLOOR} = await import('./regions/ride.js'); setWorld(rideRegion(l)); travelled = 0; speed = 12; clock = 0;
    const X = AWAY_X, seats = seatPlaces.map(([x, z]) => ({x: X + x, z, yaw: -PI / 2})), taken = new Set();
    world.floor = () => FLOOR; world.want = 0;
    world.clear = (x, y, z, r = .3) => { const u = Math.abs(x - X), v = Math.abs(z); return u < 11.4 && (u > 1.55 && u < 11 ? v < .36 : v < 1.18); };
    world.zone = () => ({id: 'express', name: `特急「${l.name}」車内`, town: l.town, isIndoors: true, floorTag: '指定席'});
    const riders = seats.map((s, k) => ({...s, k})).filter(s => Math.abs(Math.sin(s.k * 77.7 + l.km)) > .72);
    riders.forEach(s => taken.add(s.k)); const list = riders.map(s => ({id: 'seat.' + s.k, figure: undefined, x: s.x, y: FLOOR, z: s.z + (s.z > 0 ? .24 : -.24), yaw: s.yaw, sit: true, act: ['', 'phone', ''][s.k % 3] || undefined, line: 'wait'}));
    list.push({id: 'wagon', figure: 'clerk', role: 'staff', trade: 'ekiben', shop: '車内販売', name: '車内販売', x: X + .9, y: FLOOR, z: .78, yaw: PI, counter: .4});
    world.posts = () => list; world.benches = seats.filter((_, k) => !taken.has(k)).map(s => ({x: s.x, y: FLOOR, z: s.z + (s.z > 0 ? .24 : -.24), yaw: s.yaw, drop: .4, out: 0, back: 0, view: s.yaw + (s.z > 0 ? -1 : 1) * 1.42})); // Out of the window, not along the carriage.
    GOODS.ekiben = [['eki.' + l.id, BENTO[l.id][0], BENTO[l.id][1], BENTO[l.id][2], 1], ['eki.tea', '急須のお茶', 180, 'ふたが湯のみになる。', 1], ['eki.ice', 'かたいアイス', 360, 'スプーンが刺さるまで、三駅。', 1], ['eki.pie', '栗のパイ', 240, 'ぽろぽろ落ちるのも旅のうち。', 1]];
    coach = await standTrain(l, X, FLOOR, 0, 3); coach?.doors(1, 0); host.teleport(X, 0, -PI / 2, -.02, FLOOR); ride = {l, end: 70, said: 0}; host.cut(); life.crowd.clear();
    region(l.id).catch(e => console.warn('No such town', e)); // Fetched while the snow goes by.
    await life.wait(.5); await ui.fade(false);
  }
  async function reach(id) { await ui.fade(true); await visit(id); await life.wait(.8); await ui.fade(false); await stamp(id); ui.voice(world.region.hello ?? `${lineOf(id).town}です。`, '駅の放送'); }

  /** Aboard and there: one cut to the town. Whoever asked for the window seat rides along instead. */
  async function leave(l, slow) {
    if (slow) return depart(l);
    region(l.id).catch(() => {}); foley.chime?.(); purse.data.ticket = null; purse.save(); host.trainFleet.uncall?.(); await reach(l.id);
  }
  async function conductor(l) {
    const ok = purse.data.ticket === l.id;
    if (ok) { ui.flash('改札済み', `${l.town}ゆき 特急「${l.name}」`); return leave(l, purse.data.slow); }
    const k = await ui.talk({name: '車掌', role: `特急「${l.name}」`, lines: [`ご乗車ありがとうございます。この列車は、${l.town}ゆきです。`, `${l.words}…片道${l.minutes}分の旅ですよ。乗車券は、お持ちですか？`], choices: [`${l.town}へ、すぐ着く（${yen(l.fare)}）`, `車窓を眺めて行く（${yen(l.fare)}・約1分）`, 'まちがえました、降ります']});
    if (k < 2 && purse.can(l.fare)) { purse.spend(l.fare); foley.coin(); return leave(l, k === 1); }
    if (k < 2) await ui.talk({name: '車掌', lines: ['おや、すこし足りないようですね。街の人に「バイトない?」と聞いてみては。…だいたい、あります。']});
    await ui.fade(true); host.teleport(HOME.x, HOME.z, HOME.yaw, .04, HOME.y); await ui.fade(false);
  }

  /** The ticket machine: twelve towns, and the train that is coming for you. */
  const tickets = () => run(async () => {
    foley.press(); const have = purse.data.ticket;
    const id = await ui.counter({title: '指定席券売機', sub: '丸の数字は、のりば', rows: true, tabs: [{name: 'のりば順', items: () => [...LINES].sort((a, b) => a.track - b.track).map(l => ({id: l.id, badge: l.track + 1, mark: purse.data.stamps[l.id] ? '行った街' : '', name: `${l.town}　「${l.name}」`, sub: `${l.km} km・${l.minutes}分　${l.words}`, price: l.fare, about: `${l.track + 1}番のりば。${l.words}。`, off: !purse.can(l.fare)}))}], hint: have ? `いまの乗車券：${lineOf(have).town}ゆき` : '行き先を選んでください', act: l => `${lineOf(l.id).town}ゆきを買う`, choose: () => false});
    if (!id) return; const l = lineOf(id); purse.spend(l.fare); foley.coin(); await life.wait(.5); foley.paper?.(); purse.data.ticket = id; purse.save(); host.trainFleet.call(id); region(id).catch(() => {}); // Fetched on the way to the platform.
    purse.data.slow = await ui.talk({name: '指定席券売機', lines: [`${l.town}ゆき 特急「${l.name}」。${l.track + 1}番のりばから発車します。`, '列車は、お客さまが乗るまでホームで待っています。乗ったあとは、どうしますか？'], choices: ['すぐ着く', '車窓を眺めて行く（約1分）']}) === 1; purse.save(); life.env().note(`${l.town}ゆきの乗車券を買った（${l.track + 1}番のりば）。`, '遠出');
  });
  // -- Coin lockers: what is put away here leaves the pocket until it is fetched ---------------------------
  const nearLocker = s => { if (world || Math.abs(s.y - .08) > 1.2 || s.x > -93) return null; const d = s.z > -686 && s.z < -670 ? s.x + 96.6 : s.z < -788 && s.z > -795 ? s.x + 97.2 : 9; return d < 1.7 ? d : null; };
  const lockers = () => run(async () => {
    purse.data.locker ??= {}; const box = purse.data.locker, list = (from, word) => Object.entries(from).map(([id, n]) => ({id: word + id, pic: id, name: life.nameOf(id), count: n, about: word === 'in:' ? 'ロッカーに預けます。' : 'ロッカーから取り出します。'}));
    host.facing = PI / 2; foley.press(); let open = false;
    if (!Object.keys(purse.data.things).length && !Object.keys(box).length) { await ui.talk({name: 'コインロッカー', lines: ['預ける荷物がありません。', 'お買いものの帰りに、またどうぞ。']}); return; }
    await ui.counter({title: 'コインロッカー', sub: Object.keys(box).length ? 'L2-07 使用中' : '1回 ¥300・何度でも出し入れできます', tabs: [{name: '預ける', items: () => list(purse.data.things, 'in:')}, {name: '取り出す', items: () => list(box, 'out')}], hint: 'お荷物を選んでください。', leave: '扉を閉める', act: it => it.id.startsWith('in:') ? Object.keys(box).length || open ? '預ける' : '預ける（¥300）' : '取り出す', choose(it) {
      const put = it.id.startsWith('in:'), id = it.id.slice(3); if (put) { if (!open && !Object.keys(box).length) { if (!purse.spend(300)) { ui.flash('お金が足りない', '街の人に「バイトない?」と聞けば、すぐ稼げます。'); return true; } foley.coin(); open = true; } if (!purse.has(id)) return true; purse.add(id, -1); box[id] = (box[id] ?? 0) + 1; foley.drop(); }
      else { if (!box[id]) return true; if (--box[id] <= 0) delete box[id]; purse.add(id); foley.cloth(); } purse.save(); return true; }});
    const n = Object.values(box).reduce((a, b) => a + b, 0); if (n) { ui.flash('カチャン', `L2-07 に ${n} 個。鍵はポケットへ。`); life.env().note('札幌駅のコインロッカーに荷物を預けた。', '街'); }
  });
  const MACHINES = [...Array.from({length: 12}, (_, k) => [-55 + k * 2, -673.2, 0]), ...Array.from({length: 9}, (_, k) => [-95.6, -656 + k * 2, 0])]; // Both ticket walls of the station hall.
  life.tickets = {open: tickets, machines: MACHINES, visit, goHome};

  providers.push(
    s => { const d = nearLocker(s); return d === null ? null : {label: 'コインロッカーを使う', near: Math.max(.3, d * .6), run: lockers}; },
    s => { if (ride && !life.seated && clock > 1.5) return {label: '着くまで目を閉じる', near: 3.4, run: () => run(async () => { ride.end = 0; })}; return null; },
    s => { const r = world?.region; if (!r?.station || ride) return null; const g = r.station.gate, d = Math.hypot(s.x - AWAY_X - g[0], s.z - g[1]); return d < 3.2 ? {label: '特急で札幌へ帰る', near: d * .5 + .2, run: () => run(goHome)} : null; },
    s => { const r = world?.region; if (!r?.acts || ride) return null; let best = null; for (const a of r.acts) { const d = Math.hypot(s.x - AWAY_X - a.x, s.z - a.z); if (d < (a.r ?? 2.4) && Math.abs(s.y - (a.y ?? s.y)) < 2.5 && (!a.when || a.when(host.env())) && (!best || d < best.near)) best = {label: a.label, near: d * .8 + .1, run: () => run(() => a.run({life, host, world, ui, purse, foley, x: AWAY_X}))}; } return best; },
    s => { if (world || s.y > 14 || Math.abs(s.x) > 160 || s.z > -640) return null; let best = null; for (const m of MACHINES) { const d = Math.hypot(s.x - m[0], s.z - m[1]); if (Math.abs(s.y - m[2]) < 1.5 && d < 1.9 && (!best || d < best.near)) best = {label: '乗車券を買う', near: d + .1, run: tickets}; } return best; }
  );
  /** With a ticket in the pocket: which platform, and whether the train is in. */
  function platformGuide() {
    const l = purse.data.ticket && !world && !state.ridingTrain && lineOf(purse.data.ticket); if (!l) return ui.guide(null);
    const tr = host.trainFleet.trains[l.track]; if (!tr) return ui.guide(null);
    const side = l.track % 2 ? 1 : -1, z = TRACK_Z[l.track] + side * 4.1, x = (tr.psd.length - 1) / 2 * (CAR_LENGTH + CAR_GAP), there = Math.abs(state.y - PLATFORM_Y) < 1.2 && Math.abs(state.z - z) < 7;
    const now = tr.line?.id !== l.id ? (Math.abs(tr.x) < 1 ? 'いま停まっているのは別の列車。次にまいります' : 'もうすぐ入線します') : Math.abs(tr.x) > 420 ? 'もうすぐ入線します' : tr.doorOpen > .9 ? '停車中。開いたドアから乗れます' : Math.abs(tr.x) > 1 ? 'まもなく到着' : 'ドアが開くのを待っています';
    ui.guide(`${l.town}ゆき 特急「${l.name}」`, `3F ${l.track + 1}番のりば・${now}`, there ? '' : 'ホームへ', () => { host.teleport(x, z, side > 0 ? 0 : PI, .02, PLATFORM_Y); host.cut(); });
  }
  extras.push({
    update(dt) {
      // The city map can take one straight home: then the town, and its waiting train, are done with.
      if (world && host.away() !== world) { coach?.dispose?.(); coach = null; world = null; line = null; ride = null; }
      const l = state.ridingTrain?.line;
      if (l && !world) {
        const tr = host.trainFleet.trains.find(t => t.line?.id === l); const away = tr && (Math.abs(tr.x) > 90 || purse.data.ticket === l && !purse.data.slow); // Straight away with a ticket in hand.
        if (away && asked !== l && !life.busy) { asked = l; run(() => conductor(lineOf(l))); }
      } else if (!l) asked = '';
      if (purse.data.ticket && !world && !host.trainFleet.trains.some(t => t.called)) host.trainFleet.call(purse.data.ticket);
      platformGuide();
      if (!ride) return;
      clock += dt; const {l: q} = ride, left = ride.end - clock; speed += ((left < 7 ? 14 : 52) - speed) * Math.min(1, dt * .35); travelled += speed * dt; world.region.gone = travelled; host.slide(-(travelled % 480) + 240);
      if (coach) { const s = Math.sin(clock * 3.1) * .004 + Math.sin(clock * 7.3) * .002; coach.group.position.y = coach.group.userData.y ??= coach.group.position.y; coach.group.rotation.x = s * .3; }
      const say = [[2, `本日も、特急「${q.name}」をご利用いただき、ありがとうございます。終点、${q.town}まで参ります。`, '車内放送'], [17, `車内販売が参りました。${BENTO[q.id][0]}に、温かいお茶はいかがですか。`, '車内販売'], [33, `窓の外をごらんください。${q.words}。${q.town}は、もうすぐです。`, '車内放送'], [ride.end - 9, `まもなく、終点、${q.town}、${q.town}です。お忘れ物のないようご注意ください。`, '車内放送']];
      if (ride.said < say.length && clock > say[ride.said][0]) { const [, t, who] = say[ride.said++]; ui.voice(t, who); }
      if (left <= 0 && !life.busy) { ride = null; if (life.seated) life.rise(); run(() => reach(q.id)); }
    },
    draw() { if (!coach) return; const p = coach.group.position, e = host.env(), c = host.camera.position; coach.show(c.x - p.x, Math.hypot(c.y - p.y - 1.4, c.z - p.z), e.light, e.night); }
  });
  pages.push({name: '遠出', glyph: 'train', draw(s) {
    const {el} = ui, have = purse.data.stamps, medals = el('div', {className: 'medals'});
    s.append(el('h3', {textContent: `駅スタンプ　${Object.keys(have).length} / ${LINES.length}`}), el('p', {textContent: purse.data.ticket ? `手元の乗車券：${lineOf(purse.data.ticket).town}ゆき（${lineOf(purse.data.ticket).track + 1}番のりば）` : '札幌駅の指定席券売機で乗車券を買って、特急に乗ろう。'}), medals);
    for (const l of LINES) { const got = Boolean(have[l.id]); medals.append(el('div', {className: got ? 'got' : ''}, el('i', {}, ui.mark('star'), l.town), el('b', {textContent: `特急「${l.name}」`}), got ? l.words : `${l.track + 1}番のりば・${yen(l.fare)}`)); }
  }});
  const town = new URLSearchParams(location.search).get('town'); if (LINES.some(l => l.id === town)) visit(town).then(() => stamp(town));
  return {visit, goHome, depart: id => depart(lineOf(id)), get world() { return world; }, get ride() { return ride; }};
}

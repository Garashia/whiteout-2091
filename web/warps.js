// Where the city map can take you beyond the sights and the station halls: places with something
// to do, the stops, and, out of town, the town's own sights and shops.
import {STORE} from './store.js';
import {TRAM_STOPS} from './tram-loop.js';
import {busStops} from './bus-line.js';

const PI = Math.PI, [F1, F2, F3] = STORE.floors;
/** Things to do in the city. Each stands where the thing answers to a tap. */
export const LIFE_SPOTS = Object.freeze([
  {id: 'beauty', name: '丸北百貨店 1F・化粧の椅子', short: '化粧の椅子', tag: 'メイク', sub: '鏡の前に座って色を試す', mark: '美', x: 56, y: F1 + .012, z: 208.4, yaw: 0, pitch: .05},
  {id: 'fitting', name: '丸北百貨店 2F・試着の鏡', short: '試着の鏡', tag: '着替え', sub: '持っている服に着替える', mark: '服', x: 56, y: F2 + .012, z: 207.9, yaw: PI, pitch: .05},
  {id: 'dining', name: '丸北百貨店 3F・大食堂', short: '百貨店の大食堂', tag: '食事', sub: 'お子様ランチもオムライスも', mark: '食', x: 49.8, y: F3 + .012, z: 201.9, yaw: 0, pitch: .05},
  {id: 'ramen', name: '狸小路の屋台「みかみ」', short: '屋台みかみ', tag: 'ラーメン', sub: '味噌・塩・醤油', mark: '麺', x: -165, y: 0, z: 303.6, yaw: PI, pitch: .04},
  {id: 'tickets', name: '札幌駅・指定席券売機', short: '特急の券売機', tag: 'きっぷ', sub: '十二の町への特急', mark: '券', x: -45, y: .08, z: -671.8, yaw: 0, pitch: .02},
  {id: 'lockers', name: '札幌駅・コインロッカー', short: 'コインロッカー', tag: '荷物', sub: '買った物を預ける', mark: '箱', x: -95.3, y: .08, z: -678, yaw: PI / 2, pitch: .02},
  {id: 'mall_2f', name: '駅ビル2F・服と靴の店', short: '駅ビル 2F 服', tag: '駅ビル 2F', sub: '外套・靴・鞄', mark: '服', x: 152, y: 4.51, z: -660, yaw: Math.PI / 2, pitch: .04},
  {id: 'mall_3f', name: '駅ビル3F・本と雑貨', short: '駅ビル 3F 本', tag: '駅ビル 3F', sub: '本・文具・寝具・おもちゃ', mark: '本', x: 178, y: 9.01, z: -678, yaw: 0, pitch: .04},
  {id: 'mall_4f', name: '駅ビル4F・食堂街', short: '駅ビル 4F 食堂', tag: '駅ビル 4F', sub: 'そば・すし・スープカリー', mark: '食', x: 150, y: 13.51, z: -660, yaw: Math.PI / 2, pitch: .04}
]);

/** One waiting place for every tram stop, and one for every name on the buses. */
export function stopSpots() {
  const out = TRAM_STOPS.map((s, k) => ({id: 'tram_' + k, name: '市電 ' + s.name, short: s.name, tag: '市電', sub: '環状線の停留所', mark: '電', x: s.x + s.nx * 5.7, y: 0, z: s.z + s.nz * 5.7, yaw: Math.atan2(s.nx, s.nz), pitch: .03}));
  const seen = new Set();
  for (const [k, q] of busStops().entries()) if (!seen.has(q.name)) { seen.add(q.name); out.push({id: 'bus_' + k, name: 'バス停 ' + q.name, short: q.name, tag: 'バス', sub: q.lines.length > 1 ? 'いくつもの系統が停まる' : 'バスの停留所', mark: '停', x: q.x + q.nx * 3.2, y: 0, z: q.z + q.nz * 3.2, yaw: Math.atan2(q.nx, q.nz), pitch: .03}); }
  return out;
}

/** A town's own places: its station, its sights (acts that carry a `spot` name) and its shops. */
export function townSpots(world, env) {
  const r = world.region, sights = [], shops = [];
  // Without a height of its own a place is on whatever is built there, not on the bed of the water under it.
  const at = (x, z, y) => ({x: world.x + x, z, y: world.floor(world.x + x, z, (y ?? Math.max(world.land(x, z), r.sea ?? -99)) + 1.2)});
  // The camera hangs behind the shoulder: face the way that leaves it room, the wished one first.
  const roomy = (x, y, z, yaw) => { for (let d = .18; d < 2.4; d += .18) if (!world.clear(x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d, .22)) return false; return true; };
  /** The nearest place to stand and be seen: here, or a step or two round about. */
  const stand = (s, reach = 3.6, step = 1) => {
    let any = null;
    for (let d = 0; d <= reach; d += .4) for (let a = 0; a < (d ? 16 : 1); a++) {
      const x = s.x + Math.sin(a * PI / 8) * d, z = s.z + Math.cos(a * PI / 8) * d, y = world.floor(x, z, s.y + step - .4);
      if (Math.abs(y - s.y) >= step || !world.clear(x, y, z, .32)) continue;
      any ??= {...s, x, y, z};
      for (const turn of [0, .5, -.5, 1, -1, 1.5, -1.5, 2]) { const yaw = s.yaw + turn * PI / 2; if (roomy(x, y, z, yaw)) return {...s, x, y, z, yaw}; }
    }
    return any;
  };
  const g = r.station.gate;
  sights.push({id: 'arrive', name: `${r.name}駅前`, short: '駅前', tag: '駅', sub: '着いたところ', mark: '駅', ...at(r.arrive.x, r.arrive.z, r.arrive.y), yaw: r.arrive.yaw ?? 0, pitch: r.arrive.pitch ?? .02});
  const gate = {id: 'gate', name: `${r.name}駅の改札`, short: '帰りの改札', tag: '札幌ゆき', sub: '特急で札幌へ帰る', mark: '札', ...at(g[0], g[1], r.arrive.y), yaw: PI, pitch: .02};
  sights.push(stand(gate) ?? gate);
  (r.acts ?? []).forEach((a, k) => {
    if (!a.spot) return;
    const s = {id: 'act_' + k, name: a.spot, short: a.spot, tag: '見どころ', sub: a.label, mark: '観', ...at(a.x, a.z, a.y), yaw: a.face ?? 0, pitch: .04}, far = (a.r ?? 2.4) - .2;
    // Failing that (a pier one may not walk on), anywhere the sight still answers from.
    sights.push(stand(s, Math.min(3.6, far)) ?? stand(s, far, 2.4) ?? s);
  });
  const seen = new Set();
  for (const p of world.posts(env)) {
    if (!p.trade || !p.shop || p.trade === 'gate' || seen.has(p.shop)) continue; seen.add(p.shop);
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), y = p.y ?? 0; let spot = null;
    for (let d = 1.3; d < 2.8 && !spot; d += .3) { const x = p.x + fx * d, z = p.z + fz * d, f = world.floor(x, z, y + .5); if (Math.abs(f - y) < .6 && world.clear(x, f, z, .3)) spot = {x, z, y: f}; }
    if (spot) shops.push({id: 'shop_' + shops.length, name: p.shop, short: p.shop, tag: 'お店', sub: `${r.name}のお店`, mark: '店', ...spot, yaw: p.yaw, pitch: .04});
  }
  return {sights, shops};
}

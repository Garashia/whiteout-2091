// The working parts of Sapporo station that people touch: shops, gates between
// the paid and the free side, escalators, lifts, waiting rooms, and the outer
// walls on the north, east and west. World metres; z grows to the south.
import {createKit} from './kit.js';
import {escalator, FLAT, PITCH} from './escalator.js';
import {createLifts, liftLandings} from './lift-view.js';
import {LIFTS} from './lifts.js';
import {place as furnish, poster, shop, wordmark} from './shops.js';
import {way, windowWall, slidingEntrance} from './mall.js';
import {loadStationConfig, MEZZANINE_Y as M, PLATFORM_Y as P3} from './station.js';

const F = .08, HALF = Math.PI / 2, WHITE = 0xf0eee8, STONE = 0xdcd5c8, STEEL = 0xffffff, IRON = 0x33373a, OAK = 0xb58a5c;
const AREA = 'ネオ札幌超電導駅';

// Six rental units beside the gates follow the editor's shop count.
const FRONT = [
  ['駅の売店 ひとやすみ', 'KIOSK HITOYASUMI', 0x2f5f86, 0xffffff, 'market', 0], ['北海道銘菓 雪あかり', 'YUKIAKARI', 0x6d2f2c, 0xf6e6c6, 'gift', 0, 1], ['北都ステーションカフェ', 'HOKUTO CAFE', 0x3a2c22, 0xf0dfc0, 'cafe', 0, 1, 'in-plank', 0x6d4b34],
  ['超電導駅弁 十二駅', 'EKIBEN', 0xb8482f, 0xfff3dc, 'market', 0, 1], ['旅の本と地図', 'TRAVEL BOOKS', 0x2f4a3f, 0xf4eddb, 'books', 0, 1], ['焼きたて 麦の駅', 'MUGI NO EKI', 0xeadfcb, 0x4a3426, 'bakery', 0, 1, 'in-plank', 0xc9a67a]
];
const STREET = [
  ['総菜 つちのか', 'TSUCHINOKA', 0x5a6b3e, 0xf6f0dc, 'market', 0, 1], ['札幌スープ食堂', 'SOUP SHOKUDO', 0xc0762f, 0x2a1f16, 'dining', 0], ['書店 改札口', 'KAISATSU BOOKS', 0x24435a, 0xf2ecdc, 'books', 0, 1], ['立ち食いそば 汽笛', 'KITEKI SOBA', 0xe9e1cf, 0x33362f, 'noodles', 0, 1, 'in-plank', 0x9a7650],
  ['薬と日用品 北斗', 'HOKUTO DRUG', 0xf4f6f5, 0x2f6f5b, 'market', 0], ['靴下と手袋 ぬく', 'NUKU', 0x7b3b38, 0xf4e9d6, 'goods', 0, 1], ['コーヒー 二番線', 'NIBANSEN', 0x2b231d, 0xeedcb8, 'cafe', 0, 1, 'in-plank', 0x5b4231], ['花屋 停車場', 'TEISHAJO FLOWERS', 0x59664f, 0xf3efe2, 'flowers', 0, 1]
];
const NORTH = [
  ['酒蔵 雪国', 'YUKIGUNI SAKE', 0x2b2622, 0xf0dcb0, 'gift', 0, 1], ['パン工房 北口', 'KITAGUCHI BAKERY', 0xf0e4cf, 0x5a3a24, 'bakery', 0, 1, 'in-plank', 0xc3a074], ['学生書房 楡', 'NIRE BOOKS', 0x31503f, 0xf1ecd9, 'books', 0, 1], ['コンビニ ポラリス 北口', 'POLARIS', 0x2d5f94, 0xffffff, 'market', 0],
  ['旅行鞄 いってきます', 'ITTEKIMASU', 0x4b3a5a, 0xf2ead8, 'bags', 0], ['眼鏡 北光 駅店', 'HOKKO OPTICAL', 0xdfe4e6, 0x26343c, 'cosmetic', 0], ['雪具レンタル', 'SNOW GEAR', 0x24506a, 0xf4f2ea, 'outdoor', 0]
];
const EAST = [
  ['チョコレート 六角', 'ROKKAKU', 0x3c241b, 0xf0dcc0, 'gift', 0, 1], ['手紙と切手', 'LETTERS', 0xb23a34, 0xfff4e4, 'goods', 0, 1], ['メンズ 北緯43', 'N43', 0x23282c, 0xeeece6, 'fashion', 1], ['おやつ市場', 'OYATSU', 0xe6b84c, 0x46301c, 'market', 0], ['帽子と傘 時雨', 'SHIGURE', 0x3a5560, 0xf1efe6, 'bags', 0, 1]
];
const RAMEN = [
  ['味噌らーめん 雪虫', 'YUKIMUSHI', 0x8a2f26, 0xf8ecd2], ['旭川醤油 銀河', 'GINGA', 0x1f2a36, 0xf0c878], ['函館塩 汐風', 'SHIOKAZE', 0xe4ddcb, 0x2a4558], ['釧路細麺 霧笛', 'MUTEKI', 0x3d5c63, 0xf3eedd], ['室蘭カレー 工場夜景', 'KOJO YAKEI', 0xc98a35, 0x231c14], ['札幌味噌 大釜', 'OGAMA', 0x4a2a1e, 0xf4dfb0]
];
const LOUNGE = [
  ['乗換ラウンジ 待合珈琲', 'TRANSIT COFFEE', 0x33291f, 0xefdfc2, 'cafe', 0, 1, 'in-plank', 0x6d4b34], ['発車前の本屋', 'LAST MINUTE BOOKS', 0x2b4a5c, 0xf2ecd9, 'books', 0], ['お弁当と飲みもの', 'BENTO & DRINKS', 0xb8482f, 0xfff3dc, 'market', 0], ['北の手みやげ 最終便', 'SAISHUBIN', 0x5a3a2a, 0xf4e4c4, 'gift', 0, 1]
];

function unit(kit, tenant, at, id, area) {
  const [ja, en, bg, fg, type = 'noodles', look = 0, serif = 1, skin = 'in-enamel', tone] = tenant;
  shop(kit, {h: 3.62, ja, en, bg, fg, type, look, serif: !!serif, skin, tone, id, area, ...at});
  // Lid and parapet, because these units stand below a much taller ceiling.
  const side = Math.abs(Math.sin(at.turn)) > .7, c = Math.cos(at.turn), s = Math.sin(at.turn), cx = at.x - s * at.d / 2, cz = at.z - c * at.d / 2, w = side ? at.d : at.w, d = side ? at.w : at.d;
  kit.put(cx, at.y + 3.72, cz, w, .20, d, 0xdedbd3, 'in-board'); kit.put(at.x - s * .1, at.y + 3.92, at.z - c * .1, side ? .22 : w, .22, side ? w : .22, 0xc9c5bb, 'in-enamel');
}

// Card reader consoles. Travellers pass between them along `z` or `x`.
function fareGates(kit, {along, at, y, centres, reach, back}) {
  const {put, hit} = kit, B = (a, yy, b, w, h, d, col, kind) => along === 'z' ? put(a, y + yy, at + b, w, h, d, col, kind) : put(at + b, y + yy, a, d, h, w, col, kind);
  const H = (a, yy, w, h, d) => along === 'z' ? hit(a, y + yy, at, w, h, d) : hit(at, y + yy, a, d, h, w);
  const reader = (g, w, h) => { g.fillStyle = '#0d1114'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6fd3ff'; g.lineWidth = w * .06; g.beginPath(); g.arc(w / 2, h * .42, w * .24, 0, 7); g.stroke(); g.fillStyle = '#e8f6ff'; g.font = `700 ${w * .22}px system-ui,sans-serif`; g.textAlign = 'center'; g.fillText('IC', w / 2, h * .50); g.fillText('タッチ', w / 2, h * .90, w * .9); };
  reader.key = 'reader';
  for (const a of centres) {
    H(a, .52, .34, 1.04, 2.06);
    B(a, .50, 0, .30, .92, 1.96, 0xe9e8e4, 'in-enamel'); B(a, .985, 0, .34, .06, 2.04, 0x2a2d30, 'in-enamel'); B(a, .06, 0, .33, .12, 2.0, 0x3a3d40, 'in-steel');
    for (const m of [-1, 1]) { B(a, .50, m * .985, .26, .86, .05, 0xd3d5d5, 'in-steel'); B(a + m * .152, .62, 0, .012, .50, 1.2, 0xb9bcbd, 'in-steel'); B(a + m * .165, .50, m * .30, .03, .60, .44, 0xd65a3a, 'in-enamel'); B(a, 1.035, m * .72, .27, .05, .34, 0x15181a, 'in-enamel'); B(a, 1.03, m * .40, .05, .05, .05, 0x6fe08a, 'in-glow'); }
    for (const m of [-1, 1]) { const f = m > 0 ? 0 : Math.PI; along === 'z' ? kit.sign(a, y + .70, at + m * 1.013, .24, .34, f, reader, {bright: 1.3}) : kit.sign(at + m * 1.013, y + .70, a, .24, .34, m * HALF, reader, {bright: 1.3}); }
  }
  // Glass closes the line on both sides of the lanes.
  for (const [a, b] of [[reach[0], centres[0] - .17], [centres.at(-1) + .17, reach[1]]]) {
    const len = b - a, c = (a + b) / 2;
    if (len < .1) continue;
    B(c, .60, 0, len, 1.02, .02, WHITE, 'in-pane'); B(c, 1.13, 0, len, .05, .07, STEEL, 'in-steel'); B(c, .07, 0, len, .14, .08, STEEL, 'in-steel'); H(c, .60, len, 1.2, .12);
    for (let k = 0, n = Math.max(1, Math.round(len / 1.6)); k <= n; k++) B(a + len * k / n, .6, 0, .05, 1.08, .06, STEEL, 'in-steel');
  }
  if (back) for (const m of [-1, 1]) B((reach[0] + reach[1]) / 2, .004, m * 1.7, centres.at(-1) - centres[0], .008, .30, 0xd9a92f, 'in-enamel');
}

// Free-standing glass and steel shaft for the platform lifts.
function liftTower(kit, id, top) {
  const {put, hit} = kit, l = LIFTS.find(l => l.id === id), {x, z, s} = l;
  const B = (u, y, v, w, h, d, col, kind) => put(x + v * s, y, z - u * s, d, h, w, col, kind), H = (u, y, v, w, h, d) => hit(x + v * s, y, z - u * s, d, h, w);
  for (const m of [-1, 1]) { B(m * 1.72, top / 2, 0, .12, top, 3.3, 0xc9cbc9, 'in-enamel'); H(m * 1.72, top / 2, 0, .12, top, 3.3); for (const v of [-1.62, 1.62]) B(m * 1.72, top / 2, v, .20, top, .20, 0x8d9296, 'in-steel'); }
  B(0, top / 2, -1.66, 3.44, top, .12, 0xc9cbc9, 'in-enamel'); H(0, top / 2, -1.66, 3.44, top, .12); B(0, top + .10, 0, 3.7, .22, 3.6, 0x8d9296, 'in-steel');
  const ys = l.stops.map(k => k.y);
  ys.forEach((y, k) => {
    const next = ys[k + 1] ?? top, head = y + 2.27;
    for (const m of [-1, 1]) { B(m * 1.36, y + 1.14, 1.62, .78, 2.28, .10, 0x8d9296, 'in-steel'); H(m * 1.36, y + 1.14, 1.62, .78, 2.3, .12); }
    B(0, (head + next) / 2, 1.62, 3.44, next - head, .10, 0xc9cbc9, 'in-enamel'); H(0, (head + next) / 2, 1.62, 3.44, next - head, .12);
    kit.sign(x + s * 1.70, y + 2.95, z, 2.9, .52, s * HALF, wordmark(l.stops[k].label, 'LIFT', 0x24282b, 0xf4f1ea, 0), {bright: 1.25});
    if (k) B(0, y - .35, 1.68, 3.5, .10, .05, 0xffe8c4, 'in-glow');
  });
  liftLandings(kit, id);
}

// Information pillar with the station map on both faces.
function pillar(kit, x, y, z, turn, here) {
  furnish(kit, 'totem', x, y, z, turn);
  const art = (g, w, h) => {
    g.fillStyle = '#12171b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3efe6'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `700 ${w * .11}px system-ui,sans-serif`; g.fillText('駅構内のご案内', w * .08, h * .07, w * .84); g.font = `500 ${w * .055}px system-ui,sans-serif`; g.fillText('Station Guide', w * .08, h * .125);
    [['3F', '1–4番線ホーム', 'Platforms'], ['2F', '乗換・ラーメン横丁', 'Transfer / Ramen Alley'], ['1F', '改札・きっぷ・自由通路', 'Gates / Tickets'], ['B1F', '地下歩行空間・大通', 'Underground / Odori']].forEach(([tag, ja, en], k) => {
      const yy = h * (.25 + k * .17), on = tag === here; if (on) { g.fillStyle = '#c9743a'; g.fillRect(w * .05, yy - h * .072, w * .9, h * .144); }
      g.fillStyle = '#f3efe6'; g.font = `700 ${w * .12}px system-ui,sans-serif`; g.fillText(tag, w * .08, yy, w * .24); g.font = `600 ${w * .062}px system-ui,sans-serif`; g.fillText(ja, w * .36, yy - h * .02, w * .57); g.font = `400 ${w * .044}px system-ui,sans-serif`; g.fillText(en, w * .36, yy + h * .028, w * .57);
    });
  };
  art.key = 'pillar' + here;
  for (const f of [0, Math.PI]) kit.sign(x + Math.sin(turn + f) * .072, y + 1.08, z + Math.cos(turn + f) * .072, .70, 1.48, turn + f, art, {bright: 1.35});
}
const seats = (kit, x, y, z, turn = 0) => furnish(kit, 'bench', x, y, z, turn);

function southHall(kit, cfg) {
  const {put, solid, prop} = kit, P = (n, x, z, t = 0, o) => furnish(kit, n, x, F, z, t, o);
  FRONT.forEach((tenant, k) => {
    const side = k % 2 ? 1 : -1, n = Math.floor(k / 2), w = 13.95;
    unit(kit, tenant, {x: side * (56.05 + w * (n + .5)), y: F, z: -672.5, turn: 0, w, d: 13.6, open: k < cfg.shopCount}, `station.shop.${k}`, AREA + ' 1F');
  });
  unit(kit, ['珈琲と朝食 時計広場', 'CLOCK SQUARE CAFE', 0x3a2f26, 0xf0e2c6, 'cafe', 0, 1, 'in-plank', 0x7a5a3e], {x: -97.6, y: F, z: -627.6, turn: HALF, w: 17, d: 14}, 'station.shop.square', AREA + ' 1F');
  unit(kit, ['旅の相談 北海道案内所', 'HOKKAIDO INFORMATION', 0x1f5f8a, 0xffffff, 'books', 0, 0], {x: -97.6, y: F, z: -663.5, turn: HALF, w: 11.6, d: 11}, 'station.shop.info', AREA + ' 1F');
  // Back-of-house walls behind the machines and the lockers.
  for (const [a, b] of [[-657.7, -636.1], [-686.2, -669.3]]) solid(-99.1, 4.3, (a + b) / 2, .3, 8.6, b - a, STONE, 'in-stone');
  put(-99.1, 6.2, -627.6, .3, 4.9, 17, STONE, 'in-stone'); put(-99.1, 6.2, -663.5, .3, 4.9, 11.6, STONE, 'in-stone');
  for (const m of [-1, 1]) {
    for (const z of [-640.5, -644.5]) seats(kit, m * 20, F, z, 0);
    P('planter', m * 20, -642.5); P('planter', m * 23.2, -642.5, HALF); P('tree_pot', m * 30, -626); P('tree_pot', m * 62, -626); P('bins', m * 34.5, -666, 0); pillar(kit, m * 15.6, F, -655, 0, '1F');
    for (const z of [-634, -658]) { seats(kit, m * 68, F, z, HALF); P('planter', m * 68, z - 2.6); }
  }
  for (const z of [-646, -650]) P('atm', -70 + (z + 646) * .4, -668.5 + 0, 0);
  for (let k = 0; k < 3; k++) P('vending', 116.2, -676 + k * 1.15, -HALF);
  prop('extinguisher', 116.7, F, -680);
}

function northHall(kit) {
  const {put, solid, hit, sign, prop} = kit, P = (n, x, z, t = 0, o) => furnish(kit, n, x, F, z, t, o), A = AREA + ' 1F';
  // Ceiling below the transfer floor: panels, lines of light, sprinklers.
  put(0, 8.49, -761.2, 236, .10, 85.6, 0xf2f0ea, 'in-board');
  for (let x = -112; x <= 112; x += 8) for (const [z, d] of [[-725.5, 12], [-770.4, 13.5], [-794.5, 14]]) { put(x, 8.425, z, .12, .05, d, 0xfff3de, 'in-glow'); put(x, 8.44, z, .22, .04, d + .1, 0xd6d4ce, 'in-enamel'); }
  // Shopping street between the gates: two blocks, four frontages.
  let k = 0;
  for (const m of [-1, 1]) {
    for (const n of [0, 1]) for (const [z, turn] of [[-732, 0], [-762, Math.PI]]) unit(kit, STREET[k], {x: m * (24 + 20 * n), y: F, z, turn, w: 19.95, d: 10}, `station.street.${k++}`, A + ' 北みち');
    for (const x of [14.1, 53.9]) { solid(m * x, 1.9, -747, .3, 3.8, 10.2, STONE, 'in-stone'); }
    put(m * 34, 3.72, -747, 40, .2, 10, 0xdedbd3, 'in-board');
    for (const z of [-749.6, -744.4]) sign(m * 13.94, 1.7, z, 1.5, 2.2, -m * HALF, poster(...[['冬の車窓', 'WINTER LINES', 0x35566e, 0xd6e0e4, 0], ['駅弁の日', 'EKIBEN DAY', 0xb8573a, 0xf0d9b8, 2], ['北の音楽祭', 'MUSIC FESTIVAL', 0x5a4a7a, 0xd9c9d6, 1], ['流氷列車', 'DRIFT ICE', 0x2f6f86, 0xe4eef0, 0]][(m > 0 ? 2 : 0) + (z < -747 ? 1 : 0)]), {bright: 1.2});
    // Toilets, nursery and a small waiting area beside each block.
    const x = m * 82;
    solid(x, 1.9, -748, 17.6, 3.8, 18, 0xd9d3c6, 'in-stone'); put(x, 3.9, -748, 17.9, .2, 18.3, 0xdedbd3, 'in-board');
    for (const [z, yaw] of [[-738.98, 0], [-757.02, Math.PI]]) [['お手洗い 女性', 'Women', 0xa8485a, -5.4], ['お手洗い 男性', 'Men', 0x2f5a86, -1.6], ['多目的トイレ', 'Accessible', 0x3f7a5a, 2.2], ['ベビー休憩室', 'Nursery', 0xc08a3a, 5.8]].forEach(([ja, en, col, u]) => {
      const f = yaw ? -1 : 1, z1 = z + f * .02; put(x + f * u, 1.16, z1, 1.6, 2.16, .06, 0x5a5550, 'in-plank'); put(x + f * (u + .6), 1.1, z1 + f * .05, .03, .5, .03, STEEL, 'in-steel'); sign(x + f * u, 2.62, z1 + f * .02, 1.7, .40, yaw, wordmark(ja, en, col, 0xffffff), {bright: 1.15});
    });
    for (const [u, z] of [[68, -724], [76, -724], [84, -724], [76, -770]]) seats(kit, m * u, F, z, 0);
    for (const u of [72, 80]) P('planter', m * u, -724); P('tree_pot', m * 90, -724); P('bins', m * 62, -725.5); pillar(kit, m * 10.6, F, -727, 0, '1F');
    for (let q = 0; q < 3; q++) P('vending', m * (76 + q * 1.1), -735.4 - 2.9, 0);
  }
  // West edge of the paid side, and its closing walls at the gates.
  solid(-98.4, 4.3, -745, .3, 8.6, 118, STONE, 'in-stone');
  for (let z = -780; z < -690; z += 12) sign(-98.22, 2.0, z, 2.2, 3.0, HALF, poster(...[['大雪山', 'DAISETSUZAN', 0x4a6d88, 0xe6eaea, 0], ['小樽の灯', 'OTARU LIGHTS', 0x6a4632, 0xe3b878, 2], ['収穫祭', 'HARVEST', 0x8a6a2f, 0xf0dcae, 1]][Math.abs(z / 12) % 3 | 0]), {bright: 1.15});
  // Shops towards the north concourse, seven metres deep, and the free passage.
  [[-87.6, 20.8], [-66.8, 20.8], [-46, 20.8], [-25.3, 20.6], [26.3, 22.6], [48.8, 22.4]].forEach(([x, w], q) => unit(kit, NORTH[q], {x, y: F, z: -786, turn: Math.PI, w, d: 7.2}, `station.north.${q}`, A + ' 北口'));
  unit(kit, NORTH[6], {x: 80.4, y: F, z: -786, turn: Math.PI, w: 20.6, d: 7.2}, 'station.north.6', A + ' 北口');
  solid(65, 1.9, -785.9, 10.2, 3.8, .3, STONE, 'in-stone'); sign(65, 2.0, -786.07, 6, 2.2, Math.PI, poster('雪都へようこそ', 'WELCOME TO SAPPORO', 0x35566e, 0xe2e8ea, 0), {bright: 1.2});
  EAST.forEach((tenant, q) => unit(kit, tenant, {x: 98.4, y: F, z: -696.1 - q * 19.98, turn: HALF, w: 19.95, d: 7.3}, `station.east.${q}`, A + ' 自由通路'));
  solid(98.2, 2, -686.05, .4, 4, .5, STONE, 'in-stone');
  // North gates, with the free side towards the exit.
  fareGates(kit, {along: 'z', at: -786, y: F, centres: [-5.6, -3.36, -1.12, 1.12, 3.36, 5.6], reach: [-14.9, 14.9], back: true});
  for (const m of [-1, 1]) { solid(m * 14.95, 1.9, -782.5, .3, 3.8, 7.4, STONE, 'in-stone'); }
  hangBoard(kit, 0, 3.55, -786, 14, 0, way('北口　出口', 'North Exit  ·  Hokkaido University', '↑', '#e2b22e', '#1b1f22'), way('北口改札', 'North Gates  ·  Tracks 1–4', '↑'));
  // North concourse furniture.
  for (const x of [-84, -58, -32, 34, 62]) { seats(kit, x, F, -795, 0); P('planter', x + 3, -795); P('planter', x - 3, -795); }
  for (let q = 0; q < 6; q++) P('locker', -97.6, -789 - q * 1.07, HALF); for (const x of [-20, 20, 92]) P('tree_pot', x, -801); P('bins', 24, -801.5, Math.PI); pillar(kit, -17, F, -791, 0, '1F');
  prop('exitsign', 0, 8.5, -801); prop('exitsign', 108, 8.5, -801);
  hangBoard(kit, 108, 4.4, -716, 9, 0, way('北口・北海道大学', 'North Exit', '↑', '#e2b22e', '#1b1f22'), way('南口・駅ビル入口', 'South Exit / Station Building', '↑', '#e2b22e', '#1b1f22'));
  hangBoard(kit, 108, 4.4, -768, 9, 0, way('北口・北海道大学', 'North Exit', '↑', '#e2b22e', '#1b1f22'), way('南口・駅ビル入口', 'South Exit / Station Building', '↑', '#e2b22e', '#1b1f22'));
  for (let z = -780; z < -700; z += 16) for (const u of [0]) { seats(kit, 113.4, F, z, HALF); P('planter', 113.4, z + 2.4); }
  hit(0, 4.3, -804.6, 0, 0, 0);
}
function hangBoard(kit, x, y, z, w, yaw, front, back) {
  const h = w > 10 ? 1.0 : .82, side = Math.abs(Math.sin(yaw)) > .7;
  kit.put(x, y, z, side ? .14 : w, h + .08, side ? w : .14, 0x24282b, 'in-enamel');
  for (const [f, art] of [[0, front], [Math.PI, back]]) if (art) kit.sign(x + Math.sin(yaw + f) * .074, y, z + Math.cos(yaw + f) * .074, w - .1, h, yaw + f, art, {bright: 1.35});
  for (const m of [-1, 1]) kit.put(x + (side ? 0 : m * w * .4), y + h / 2 + 1.2, z + (side ? m * w * .4 : 0), .03, 2.4, .03, STEEL, 'in-steel');
}

function transferFloor(kit) {
  const {put, solid, hit, sign} = kit, P = (n, x, z, t = 0, o) => furnish(kit, n, x, M, z, t, o), A = AREA + ' 2F';
  RAMEN.forEach((t, k) => { const front = k < 3; unit(kit, t, {x: -57.35 - (k % 3) * 14.65, y: M, z: front ? -733 : -772, turn: front ? 0 : Math.PI, w: 14.6, d: 13}, `station.ramen.${k}`, A + ' 札幌ラーメン横丁'); });
  LOUNGE.forEach((t, k) => { const front = k < 2; unit(kit, t, {x: 76.9 + (k % 2) * 11.7, y: M, z: front ? -733 : -772, turn: front ? 0 : Math.PI, w: 11.65, d: 13}, `station.lounge.${k}`, A); });
  for (const [a, b] of [[-94, -50.05], [71.05, 94.4]]) {
    put((a + b) / 2, M + 3.72, -752.5, b - a, .2, 13, 0xdedbd3, 'in-board');
    for (const x of [a + .15, b - .15]) solid(x, M + 1.9, -752.5, .3, 3.8, 13.2, STONE, 'in-stone');
  }
  hangBoard(kit, -72, M + 4.45, -732.7, 16, 0, wordmark('札幌ラーメン横丁', 'SAPPORO RAMEN ALLEY', 0x7a2a22, 0xf8e8c8, 0, true)); hangBoard(kit, -72, M + 4.45, -772.3, 16, Math.PI, wordmark('札幌ラーメン横丁', 'SAPPORO RAMEN ALLEY', 0x7a2a22, 0xf8e8c8, 0, true));
  sign(-49.88, M + 1.8, -752.5, 7.2, 2.6, HALF, poster('一杯の湯気、六つの街', 'SIX CITIES, SIX BOWLS', 0x7a3a28, 0xe6b878, 2), {bright: 1.15}); sign(70.88, M + 1.8, -752.5, 7.2, 2.6, -HALF, poster('のりかえ時間も旅のうち', 'BETWEEN TRAINS', 0x35566e, 0xdfe6e8, 0), {bright: 1.15});
  for (const x of [-26, -6, 26]) for (const z of [-752, -770]) { seats(kit, x, M, z, 0); P('planter', x + 2.4, z); }
  for (const x of [-24, 24, 60]) { P('vending', x, -792.4, 0); P('vending', x + 1.1, -792.4, 0); P('bins', x + 3, -792.4, 0); }
  pillar(kit, -8, M, -727, 0, '2F'); pillar(kit, 30, M, -727, 0, '2F');

  // Deck over the free passage into the third floor of the station building.
  const y = M, x0 = 84, x1 = 118.75, z0 = -716, z1 = -696, cx = (x0 + x1) / 2, w = x1 - x0;
  kit.addSlab(cx, (z0 + z1) / 2, w, z1 - z0, y);
  put(cx, y - .06, (z0 + z1) / 2, w, .12, 20, 0xd6d1c8, 'in-granite'); put(cx, y - .42, (z0 + z1) / 2, w, .60, 20, WHITE, 'in-enamel');
  for (let x = x0 + 2; x < x1; x += 4) put(x, y - .75, (z0 + z1) / 2, .12, .05, 18, 0xfff3de, 'in-glow');
  const rail = (ax, az, bx, bz) => { const along = az === bz, len = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2; put(mx, y + .58, mz, along ? len : .02, 1.0, along ? .02 : len, WHITE, 'in-pane'); put(mx, y + 1.12, mz, along ? len : .07, .05, along ? .07 : len, OAK, 'in-plank'); put(mx, y + .06, mz, along ? len : .08, .14, along ? .08 : len, STEEL, 'in-steel'); hit(mx, y + .58, mz, along ? len : .12, 1.16, along ? .12 : len); for (let k = 0, n = Math.round(len / 1.6); k <= n; k++) put(ax + (bx - ax) * k / n, y + .58, az + (bz - az) * k / n, .04, 1.1, .04, STEEL, 'in-steel'); };
  rail(x0, z0 - .3, x0, z1); rail(x0, z1, x1 - .6, z1); rail(95.7, z0 + .02, 117, z0 + .02);
  put(117.0, y + 4.3, (z0 - 702) / 2, .2, 8.6, 14, STONE, 'in-stone');
  fareGates(kit, {along: 'x', at: 103, y: M, centres: [-712.2, -709.96, -707.72, -705.48, -703.24, -701], reach: [-715.9, -696.1], back: true});
  hangBoard(kit, 103, y + 3.7, -706, 11, HALF, way('ネオ札幌駅 のりかえ口', 'Transfer Gates  ·  Tracks 1–4', '↑'), way('駅ビル 3F 連絡口', 'Station Building 3F', '↑', '#8a4a2c'));
  sign(118.42, y + 3.62, -698.8, 5.4, .62, -HALF, wordmark(loadStationConfig().mallName + '  3F', 'STATION BUILDING', 0x2b3034, 0xf7f2e6, 0), {bright: 1.4});
  kit.describe('station.link', '2F 連絡改札と駅ビル連絡デッキ', A, cx, y + 1.6, (z0 + z1) / 2, w, 3.4, 20,
    '乗換コンコースの南東から自由通路の上を渡り、連絡改札を通って駅ビル3Fの本と雑貨の階へ入る。', '改札は常に開いた表示のみで、切符の確認は行わない。');
}

function platforms(kit) {
  const {put, solid, hit, sign} = kit, A = AREA + ' 3F';
  for (const [z, name] of [[-744, '1・2番線'], [-780, '3・4番線']]) {
    const lo = 8, run = (P3 - M) / PITCH, hi = lo + run, west = 12.4, P = (n, x, dz, t = 0, o) => furnish(kit, n, x, P3 + .015, z + dz, t, o);
    for (const m of [-1, 1]) escalator(kit, {along: 'x', lo, dir: 1, cross: z + m * .92, y0: M, y1: P3, up: m > 0});
    // Balustrade round the opening, and one newel sign facing arrivals.
    for (const m of [-1, 1]) { put((west + hi) / 2, P3 + .58, z + m * 1.98, hi - west, 1.02, .02, WHITE, 'in-pane'); put((west + hi) / 2, P3 + 1.12, z + m * 1.98, hi - west, .05, .07, STEEL, 'in-steel'); put((west + hi) / 2, P3 - .12, z + m * 1.98, hi - west, .5, .10, WHITE, 'in-enamel'); hit((west + hi) / 2, P3 + .58, z + m * 1.98, hi - west, 1.2, .12); for (let k = 0; k <= 5; k++) put(west + (hi - west) * k / 5, P3 + .56, z + m * 1.98, .05, 1.1, .05, STEEL, 'in-steel'); }
    put(west, P3 + .58, z, .02, 1.02, 3.96, WHITE, 'in-pane'); put(west, P3 + 1.12, z, .07, .05, 4, STEEL, 'in-steel'); put(west, P3 - .12, z, .10, .5, 4, WHITE, 'in-enamel'); hit(west, P3 + .58, z, .12, 1.2, 4);
    hangBoard(kit, 6.2, M + 3.1, z, 4.2, HALF, null, way(name + ' ホーム', 'Platforms', '↗'));
    // Heated waiting rooms: real doorways at both ends, seats along the glass.
    for (const [x, w] of [[42, 16], [-58, 14]]) {
      for (const m of [-1, 1]) { put(x, P3 + 1.7, z + m * 2.8, w, 3.0, .02, WHITE, 'in-pane'); hit(x, P3 + 1.6, z + m * 2.8, w, 3.2, .14); for (const n of [-1, 1]) { hit(x + n * w / 2, P3 + 1.6, z + m * 1.98, .16, 3.2, 1.64); put(x + n * w / 2, P3 + 1.7, z + m * 1.98, .02, 3.0, 1.6, WHITE, 'in-pane'); put(x + n * (w / 2 - .02), P3 + 1.25, z + m * 1.16, .08, 2.5, .08, STEEL, 'in-steel'); } }
      put(x, P3 + .03, z, w, .05, 5.5, 0x9a7a58, 'in-plank'); put(x, P3 + 3.32, z, w, .08, 5.6, 0xf2f0ea, 'in-board'); for (let u = -w / 2 + 2; u < w / 2; u += 3) put(x + u, P3 + 3.26, z, 1.4, .03, .16, 0xfff0d6, 'in-glow');
      for (let u = -w / 2 + 1.9; u < w / 2 - 1.5; u += 2.5) for (const m of [-1, 1]) furnish(kit, 'bench', x + u, P3 + .05, z + m * 2.05, m > 0 ? Math.PI : 0);
    }
    for (const x of [-92, 55]) { for (const m of [-1, 1]) for (const u of [-.52, .52]) P('vending', x + m * .39, u, m * HALF); P('bins', x, 2.0, 0); }
    for (const x of [-102, -70, 86, 102]) seats(kit, x, P3 + .015, z, HALF);
    kit.describe(`station.escalator.${z}`, `2F⇄3F ${name} エスカレーター`, A, (lo + hi) / 2, (M + P3) / 2, z, run + 2 * FLAT, P3 - M, 4, '傾斜30度、有効幅1m。右側が上り、左側が下り。立ち止まっても乗り口から降り口まで運ばれる。', '運転方向の切替や混雑による停止は再現していない。');
  }
}

function envelope(kit) {
  const {put} = kit, H = 17.6;
  windowWall(kit, {along: 'x', at: -804.4, a0: -118, a1: 118, out: -1, height: H, openings: [[-14, 14], [100, 116]]});
  windowWall(kit, {along: 'z', at: -118.4, a0: -804, a1: -619, out: -1, height: H});
  windowWall(kit, {along: 'z', at: 118.2, a0: -804, a1: -703.2, out: 1, height: H});
  slidingEntrance(kit, {z: -804.4, x: 0, width: 28, out: -1, sign: wordmark('ネオ札幌駅　北口', 'NEO SAPPORO STATION  NORTH EXIT', 0x24282b, 0xf6f3ea, 0), inside: -1});
  slidingEntrance(kit, {z: -804.4, x: 108, width: 16, out: -1, sign: wordmark('自由通路', 'NORTH–SOUTH PASSAGE', 0x24282b, 0xf6f3ea, 0), inside: -1});
  // Low roof between the wall and the train shed, then plant and skylights.
  put(0, H - .1, -800.3, 236, .5, 8, 0x9a9890, 'panel');
  for (const [x, z, w, d] of [[-88, -646, 26, 12], [-88, -676, 26, 14], [88, -646, 26, 12], [88, -676, 26, 14]]) {
    put(x, 19.3, z, w, 2.4, d, 0x8a9094, 'panel');
    for (let k = 0; k < 7; k++) for (const m of [-1, 1]) { put(x, 18.4 + k * .32, z + m * d / 2, w + .1, .14, .12, 0xa7adb0, 'metal'); put(x + m * w / 2, 18.4 + k * .32, z, .12, .14, d + .1, 0xa7adb0, 'metal'); }
    for (let k = 0; k < 4; k++) { put(x - 9 + k * 6, 20.8, z, 3.2, .7, 3.2, 0x8f9598, 'metal', 'round'); put(x - 9 + k * 6, 21.18, z, 2.6, .06, 2.6, 0x2b2e30, 'metal', 'round'); }
  }
  for (let x = -104; x <= 104; x += 16) { put(x, 18.5, -704, 11, 1.1, 20, 0xb9bdbe, 'panel'); put(x, 19.12, -704, 10.4, .10, 19.4, 0x9fb7c0, 'window'); for (let k = -2; k <= 2; k++) put(x, 19.2, -704 + k * 4.6, 10.6, .10, .14, 0x8d9296, 'metal'); }
  for (let x = -56; x <= 56; x += 16) for (const z of [-640, -660]) { put(x, 18.4, z, 8, .9, 8, 0xb9bdbe, 'panel'); put(x, 18.92, z, 7.4, .12, 7.4, 0x9fb7c0, 'window'); }
  put(0, 18.25, -690.4, 230, .5, .5, 0xa7adb0, 'metal'); for (let x = -108; x <= 108; x += 12) put(x, 18.1, -690.4, .5, .6, .8, 0x6f7477, 'panel');
}

export function buildStationHall(plan) {
  const kit = createKit(plan), cfg = loadStationConfig(), area = AREA;
  const section = (name, z, options) => kit.place(0, 0, name, {centre: [0, z], rooms: 210, inside: true, ...options});
  section('Station envelope', -711, {near: 260, far: 620, inside: false}); envelope(kit);
  section('Station 1F south', -650, {near: 130, far: 300, low: -7, high: 12.5}); southHall(kit, cfg);
  section('Station 1F north', -750, {near: 130, far: 300, low: -7, high: 12.5}); northHall(kit);
  section('Station stairs', -710, {near: 140, far: 300, low: -7, high: 14.4});
  for (const m of [-1, 1]) for (const [x, up] of [[46.35, true], [48.2, false]]) {
    const hi = -716.05, run = (M - F) / PITCH; escalator(kit, {along: 'z', lo: hi + run, dir: -1, cross: m * x, y0: F, y1: M, up});
  }
  section('Station 2F', -755, {near: 130, far: 300, low: 2, high: 16}); transferFloor(kit);
  section('Station 3F', -762, {near: 150, far: 420, low: 6, high: 60}); platforms(kit);
  section('Station lifts', -762, {near: 150, far: 300, low: -7, high: 30});
  for (const id of ['platform_a', 'platform_b']) liftTower(kit, id, 19.6);
  createLifts(kit, ['platform_a', 'platform_b']);
  kit.describe('station.north_gates', '北口改札とガラス柵', area + ' 1F', 0, F + .6, -786, 30, 1.4, 4, '北口側の改札。改札内の店舗街「北みち」を抜けた正面にあり、外は北口コンコースと北海道大学方面の出口。', '改札機は常に開いた表示のみ。');
  kit.describe('station.free_passage', '東側 南北自由通路', area + ' 1F', 108, 3, -711, 18, 6, 186, '切符なしで南口と北口を行き来できる幅18mの通路。駅ビル1Fの三つの入口と並ぶ。', '通行人は配置していない。');
  for (const [z, name] of [[-744, '1・2番線'], [-780, '3・4番線']]) kit.describe(`station.platform_lift.${z}`, `${name} エレベーター（1F・2F・3F）`, area, 66, 10, z, 3.6, 20, 3.6, '改札内1F、乗換コンコース、ホームを結ぶ三方枠付きの昇降機。呼ぶと来て、扉が開いてから乗り込む。', '非常通話と定員超過の警報は作っていない。');
  return kit.finish();
}

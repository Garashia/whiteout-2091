// The station building: four floors of shops around an atrium, a lift core that
// carries the tower, and the observation floor at 152 m. Metres throughout,
// drawn from the kit origin at the centre of the tower (180, -660).
import {createKit} from './kit.js';
import {escalator, escalatorRun, FLAT} from './escalator.js';
import {createLifts, liftLandings} from './lift-view.js';
import {place as furnish, poster, shop, wordmark} from './shops.js';
import {loadStationConfig} from './station.js';

export const FLOORS = Object.freeze([.08, 4.5, 9, 13.5]);
const OX = 180, OZ = -660, ROOF = 18, SKY = 152, H = 3.42, HALF = Math.PI / 2;
const W0 = -61, W1 = 42, N = -42, S = 42;                 // Inner faces of the podium.
const CORE = {x0: -12, x1: 12, z0: -14, z1: -.7};
const VOID = {x0: -8, x1: 8, z0: 10, z1: 30}, WELL = {z0: 14.8, z1: 25.2};
const WHITE = 0xf0eee8, STONE = 0xdcd5c8, STEEL = 0xffffff, IRON = 0x2f3337, OAK = 0xb58a5c, INK = 0x24292e;

// Fictional tenants: name, Latin name, fascia, lettering, type, look, serif, frontage finish.
const TENANTS = [
  [['北の食卓マーケット', 'KITA FOOD MARKET', 0x2f5a43, 0xf5efdf, 'market', 0], ['北海道みやげ 雪路', 'HOKKAIDO GIFTS', 0x7a2f2a, 0xf6e7c8, 'gift', 0, 1], ['白樺ベーカリー', 'SHIRAKABA', 0xeae0cf, 0x4a3426, 'bakery', 0, 1, 'in-plank', 0xc9a67a],
    ['珈琲 雪だより', 'YUKIDAYORI COFFEE', 0x33291f, 0xefdfc2, 'cafe', 0, 1, 'in-plank', 0x6d4b34], ['菓子舗 すずらん', 'SUZURAN', 0xf3ede2, 0x5d6f58, 'sweets', 0, 1], ['牧場のジェラート', 'BOKUJO GELATO', 0xdfe8e6, 0x3d5a63, 'sweets', 0], ['お茶と豆 宇ノ屋', 'UNOYA', 0x3e4a38, 0xefe6cf, 'gift', 0, 1],
    ['花と緑 ハルニレ', 'HARUNIRE', 0x59664f, 0xf3efe2, 'flowers', 1, 1], ['駅弁とおむすび 米蔵', 'KOMEKURA', 0xb8482f, 0xfff3dc, 'market', 0, 1], ['くすりの白鳥', 'HAKUCHO DRUG', 0xf4f6f5, 0x2f6f5b, 'market', 0], ['チーズ工房 十勝野', 'TOKACHINO', 0xe8c878, 0x4a3520, 'sweets', 0, 1], ['海産 北前屋', 'KITAMAEYA', 0x26425a, 0xf2eee2, 'market', 0, 1],
    ['ワイン蔵 余市坂', 'YOICHIZAKA', 0x4c2430, 0xefdcc0, 'gift', 0, 1], ['はちみつとジャム', 'MITSU', 0xf0d9a0, 0x5a3a1c, 'gift', 0], ['パイとタルト 林檎園', 'RINGOEN', 0xf1e6d7, 0x9a3a30, 'sweets', 0, 1], ['生活雑貨 こもれび', 'KOMOREBI', 0xe9e5da, 0x4b5b4e, 'goods', 0], ['コーヒースタンド 0℃', 'ZERO DEGREE', 0x1f2327, 0xf1f1ee, 'cafe', 1], ['石鹸と香り 紫野', 'MURASAKINO', 0xe9e2ec, 0x5a4a6d, 'cosmetic', 0, 1], ['昆布とだし 礼文', 'REBUN', 0x2f3f39, 0xf0e6cd, 'gift', 0, 1], ['ドーナツ 粉雪', 'KONAYUKI', 0xf6efe6, 0xb0664a, 'bakery', 0], ['酒と肴 角打ち', 'KAKUUCHI', 0x3a2f27, 0xf0dfba, 'gift', 0, 1], ['コンビニ ポラリス', 'POLARIS', 0x2d5f94, 0xffffff, 'market', 0]],
  [['ノルドの外套', 'NORD COAT', 0x23282c, 0xeeece6, 'fashion', 1], ['北辰 紳士服', 'HOKUSHIN TAILOR', 0x2e3a46, 0xe9dcc0, 'fashion', 0, 1, 'in-plank', 0x5b3f2c], ['すずらん靴店', 'SUZURAN SHOES', 0xe8dfd0, 0x4a3527, 'shoes', 0, 1], ['革と鞄 馬具屋', 'BAGUYA', 0x5a3a28, 0xf0dfc2, 'bags', 0, 1, 'in-plank', 0x6a4630], ['カーディガン', 'cardigan', 0xf0ece4, 0x6a5a4c, 'fashion', 1, 1],
    ['デニム 1869', 'DENIM 1869', 0x27394d, 0xf0ead8, 'fashion', 1, 0, 'in-brick', 0xa8714f], ['手袋と帽子 冬支度', 'FUYUJITAKU', 0x7b3b38, 0xf4e9d6, 'goods', 0, 1], ['山道具 KITA', 'KITA OUTDOOR', 0x3b4a3c, 0xf1efe4, 'outdoor', 1], ['スニーカー 路面', 'ROMEN', 0x1e2022, 0xf5f5f2, 'shoes', 1], ['子ども服 どんぐり', 'DONGURI', 0xf3e6c8, 0x8a5a32, 'fashion', 0],
    ['肌着と靴下 つむぎ', 'TSUMUGI', 0xe6e2da, 0x4e5a64, 'goods', 0, 1], ['装身具 暁', 'AKATSUKI', 0x23252b, 0xe6cf9a, 'cosmetic', 0, 1], ['リネン 白糸', 'SHIRAITO LINEN', 0xefeae0, 0x59646b, 'fashion', 0, 1], ['古着 時代屋', 'JIDAIYA', 0x6b5a3a, 0xf4e8cf, 'fashion', 0, 1, 'in-plank', 0x7d5b3a], ['眼鏡 北光', 'HOKKO OPTICAL', 0xdfe4e6, 0x26343c, 'cosmetic', 0], ['時計 正時堂', 'SHOJIDO', 0x2c2b28, 0xe9dcbc, 'cosmetic', 0, 1], ['トラベルと傘', 'TABI & KASA', 0x355560, 0xf0efe8, 'bags', 0], ['ニット工房 羊', 'HITSUJI KNIT', 0xe9e1d3, 0x6b4c38, 'fashion', 0], ['作業着 はたらく', 'HATARAKU', 0xc98a35, 0x23282c, 'outdoor', 0], ['パジャマ 宵', 'YOI', 0x39435a, 0xeee6d8, 'fashion', 0, 1], ['アトリエ 藍', 'ATELIER AI', 0x24365a, 0xf0ece0, 'fashion', 1, 1], ['スキーと雪板', 'SNOW LAB', 0xd9e3e8, 0x1f3a52, 'outdoor', 1], ['小物と雪花', 'YUKIHANA', 0xf0e8e8, 0x7a4a5a, 'goods', 0, 1]],
  [['北の本棚', 'KITA BOOKS', 0x2f4a3f, 0xf4eddb, 'books', 0, 1, 'in-plank', 0x7a5a3e], ['文具と紙 楡', 'NIRE STATIONERY', 0xece6d8, 0x3f4d44, 'goods', 0, 1], ['器と台所 窯元', 'KAMAMOTO', 0x4a4138, 0xefe5d0, 'goods', 0, 1], ['レコードと音響', 'NEEDLE', 0x1f1f22, 0xe8b25c, 'books', 1], ['絵本の森', 'EHON NO MORI', 0xf0dfa8, 0x3f6a4a, 'books', 0], ['化粧品 白露', 'HAKURO', 0xf5efec, 0x8a4a55, 'cosmetic', 0, 1],
    ['寝具と布 冬眠', 'TOMIN', 0xdfe3e6, 0x4a5866, 'goods', 0], ['カメラ 光画堂', 'KOGADO', 0x25282b, 0xf0f0ec, 'cosmetic', 0], ['おもちゃ 積木', 'TSUMIKI', 0xe6b94c, 0x2f3a46, 'goods', 0], ['手芸と糸', 'ITO', 0xefe3dc, 0x9a4a40, 'goods', 0, 1], ['家具と灯り', 'AKARI', 0x6a5a48, 0xf4ead6, 'goods', 1, 1], ['画材 青硝子', 'AOGARASU', 0x2d5a78, 0xf2f2ea, 'goods', 0], ['ブックカフェ 栞', 'SHIORI', 0x4a3527, 0xf0e2c6, 'cafe', 0, 1, 'in-plank', 0x6a4a34], ['香りと暮らし', 'KURASHI', 0xe8e6de, 0x56635a, 'cosmetic', 0], ['旅の窓口 案内', 'TRAVEL', 0x1f5f8a, 0xffffff, 'books', 0], ['革手帳 百年', 'HYAKUNEN', 0x5a3b2a, 0xeed9b4, 'bags', 0, 1], ['家電とあかり', 'DENKA', 0xf2f2f0, 0x2a2e33, 'goods', 0], ['観葉植物 温室', 'ONSHITSU', 0x49604a, 0xf1f0e4, 'flowers', 0, 1], ['ガラス 小樽窓', 'OTARUMADO', 0xd6e2e4, 0x2f4c5a, 'gift', 0, 1], ['パズルと盤遊戯', 'BANYUGI', 0x6d4a7a, 0xf6efe2, 'goods', 0], ['和紙 千代', 'CHIYO', 0xf1ebdd, 0x7a2f35, 'gift', 0, 1], ['アロマ 樅', 'MOMI', 0x33473e, 0xe9e6d6, 'cosmetic', 0, 1], ['北欧雑貨 湖', 'JARVI', 0xe9edee, 0x3a5a70, 'goods', 1]],
  [['麺屋 石狩', 'ISHIKARI', 0x8a2f26, 0xf8ecd2, 'noodles', 0, 1, 'in-plank', 0x5a3f2c], ['スープカリー 木漏れ日', 'SOUP CURRY', 0xc7792f, 0x2a211a, 'dining', 0], ['とんかつ 十勝', 'TOKACHI', 0x3c3a35, 0xf0dfba, 'dining', 0, 1, 'in-plank', 0x7a5a3e], ['そば処 幌の庵', 'HORO NO IORI', 0xe9e1cf, 0x33362f, 'noodles', 0, 1, 'in-plank', 0x9a7650], ['すし 海明け', 'UMIAKE', 0x1f3a52, 0xf5efe0, 'noodles', 0, 1], ['洋食 ポプラ亭', 'POPLAR', 0x6d2f2f, 0xf6e8cc, 'dining', 0, 1, 'in-brick', 0xa8714f],
    ['ジンギスカン 羊蹄', 'YOTEI', 0x2a2724, 0xe88a3c, 'dining', 0, 1], ['パスタ工房 麦', 'MUGI', 0xe9ddc2, 0x6a3c28, 'dining', 0], ['天ぷら 蕗', 'FUKI', 0xdfe2d2, 0x46583c, 'noodles', 0, 1], ['中華 白龍', 'HAKURYU', 0xa8322a, 0xf8dca0, 'dining', 0, 1], ['喫茶 展望', 'TENBO', 0x4a3a2e, 0xf0dcb8, 'cafe', 0, 1, 'in-plank', 0x6a4a34], ['お好み焼き 鉄', 'TETSU', 0x26282a, 0xf0e4cc, 'dining', 0], ['ビヤホール 開拓', 'KAITAKU BEER HALL', 0x5a2a22, 0xf4dfae, 'dining', 0, 1, 'in-brick', 0x9c6142], ['甘味 雪見', 'YUKIMI', 0xf0e6dc, 0x8a4a4a, 'cafe', 0, 1], ['ハンバーグ 牧', 'MAKI', 0x7a4a2c, 0xf7ead0, 'dining', 0], ['釜めし 竈', 'KAMADO', 0x3a322a, 0xefdcb2, 'noodles', 0, 1], ['担々麺 辛夷', 'KOBUSHI', 0xb23a2a, 0xfbf0dc, 'noodles', 0, 1], ['オムライス 卵日和', 'TAMAGOBIYORI', 0xf0cc6a, 0x5a3420, 'dining', 0], ['海鮮丼 運河', 'UNGA', 0x24506a, 0xf4efe2, 'noodles', 0, 1], ['炉端 灯', 'TOMOSHIBI', 0x2b221c, 0xf0b060, 'dining', 0, 1], ['うどん 小麦屋', 'KOMUGIYA', 0xefe8d6, 0x3a3a34, 'noodles', 0, 1], ['タイ食堂 象', 'CHANG', 0xd08a3a, 0x2f2a22, 'dining', 0], ['グリル 赤煉瓦', 'AKARENGA GRILL', 0x7a2f24, 0xf4e4c6, 'dining', 0, 1, 'in-brick', 0xa8614a]]
];
const THEME = ['食品・おみやげ', 'ファッション', '本・生活雑貨', 'レストラン'], THEME_EN = ['Food & Gifts', 'Fashion', 'Books & Living', 'Restaurants'];

// Shop fronts per floor in kit metres: [x, z, turn, width, depth].
function units(f) {
  const out = [], row = (n, a0, a1, make) => { for (let k = 0; k < n; k++) { const w = (a1 - a0) / n; out.push(make(a0 + w * (k + .5), w)); } };
  row(2, -12, 14, (x, w) => [x, -23, 0, w, 14]);                                     // North range, facing the core.
  row(f === 0 ? 5 : 6, -34, 34, (z, w) => [21, z, -HALF, w, f === 3 ? 17 : 14]);     // East range.
  row(3, -37, -4, (z, w) => [-23, z, HALF, w, 14]); row(3, 4, 36, (z, w) => [-23, z, HALF, w, 14]);
  row(3, -35, -4, (z, w) => [-53, z, -HALF, w, 14]); row(3, 4, 36, (z, w) => [-53, z, -HALF, w, 14]);
  return out;
}
const PLATE = [
  [W0, -12, N, S], [12, W1, N, S], [-12, 12, N, -4.2], [-12, -5.15, -4.2, -.75], [5.15, 12, -4.2, -.75], [-12, 12, -.75, VOID.z0], [-12, 12, VOID.z1, S],
  [-12, -8, VOID.z0, WELL.z0], [8, 12, VOID.z0, WELL.z0], [-12, -8, WELL.z1, VOID.z1], [8, 12, WELL.z1, VOID.z1]
];
const HOLES = [[-8, 8, VOID.z0, VOID.z1], [-12, -8, WELL.z0, WELL.z1], [8, 12, WELL.z0, WELL.z1]].map(([a, b, c, d]) => ({minX: OX + a, maxX: OX + b, minZ: OZ + c, maxZ: OZ + d}));

export function glassRail(kit, x0, z0, x1, z1, y, h = 1.12) {
  const {put, hit} = kit, len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const B = (yy, hh, t, col, kind) => put(cx, yy, cz, along ? len : t, hh, along ? t : len, col, kind);
  B(y + .07, .14, .07, STEEL, 'in-steel'); B(y + h / 2 + .06, h - .12, .018, WHITE, 'in-pane'); B(y + h, .05, .075, OAK, 'in-plank');
  for (let k = 0, n = Math.max(1, Math.round(len / 1.5)); k <= n; k++) put(x0 + (x1 - x0) * k / n, y + h / 2, z0 + (z1 - z0) * k / n, along ? .012 : .03, h - .06, along ? .03 : .012, STEEL, 'in-steel');
  hit(cx, y + h / 2, cz, along ? len : .12, h, along ? .12 : len);
}

function publicFloor(kit, f, cfg) {
  const {put, hit, solid, sign, prop} = kit, y = FLOORS[f], P = (name, x, z, t = 0, o) => furnish(kit, name, x, y, z, t, o);
  if (f) kit.addSlabWithHole(OX + W0, OX + W1, OZ + N, OZ + S, y, HOLES); else kit.addSlab(OX + (W0 + W1) / 2, OZ, W1 - W0, S - N, y);
  // Structure, granite and ceiling follow the same plate.
  const plates = f ? PLATE : [[W0, W1, N, S]];
  for (const [a, b, c, d] of plates) {
    put((a + b) / 2, y - .05, (c + d) / 2, b - a, .10, d - c, 0xd6d1c8, 'in-granite');
    if (f) put((a + b) / 2, y - .34, (c + d) / 2, b - a, .48, d - c, 0xc9c6bf, 'in-body');
  }
  for (const [a, b, c, d] of PLATE) put((a + b) / 2, y + H + .04, (c + d) / 2, b - a, .08, d - c, 0xf2f0ea, 'in-board');
  if (f === 3) {
    // Luminous ceiling over the atrium, in a coffered oak frame.
    put(0, y + 3.75, 20, 16, .04, 20, 0xfff2dc, 'in-glow');
    for (let k = 0; k <= 8; k++) put(-8 + k * 2, y + 3.52, 20, .10, .42, 20, OAK, 'in-plank');
    for (let k = 0; k <= 10; k++) put(0, y + 3.52, 10 + k * 2, 16, .42, .10, OAK, 'in-plank');
    for (const m of [-1, 1]) put(m * 10, y + H + .04, 20, 4, .08, 10.4, 0xf2f0ea, 'in-board');
  }
  // Dark border bands along the frontages, cove light round the void.
  for (const [x, z, w, d] of [[-22.8, 0, .3, 76], [20.8, 0, .3, 70], [1, -22.8, 26, .3], [-53.2, 0, .3, 74]]) put(x, y + .004, z, w, .010, d, 0x7d776e, 'in-granite');
  const edge = (x, z, w, d) => { put(x, y - .30, z, w + .06, .66, d + .06, WHITE, 'in-enamel'); put(x, y - .655, z, Math.max(.05, w - .1), .03, Math.max(.05, d - .1), 0xffe8c4, 'in-glow'); };
  if (f) {
    edge(0, VOID.z0, 16, .12); edge(0, VOID.z1, 16, .12);
    for (const m of [-1, 1]) { edge(m * 8, 12.4, .12, 4.8); edge(m * 8, 27.6, .12, 4.8); edge(m * 12, 20, .12, 10.4); for (const z of [WELL.z0, WELL.z1]) edge(m * 10, z, 4, .12); }
    glassRail(kit, -8, VOID.z0, 8, VOID.z0, y); glassRail(kit, -8, VOID.z1, 8, VOID.z1, y);
    for (const m of [-1, 1]) {
      glassRail(kit, m * 8, VOID.z0, m * 8, WELL.z0, y); glassRail(kit, m * 8, WELL.z1, m * 8, VOID.z1, y); glassRail(kit, m * 12.05, WELL.z0, m * 12.05, WELL.z1, y);
      // Ends of the wells where no escalator lands on this floor.
      if (f === 1) glassRail(kit, m * 8, WELL.z1, m * 12, WELL.z1, y);
      if (f === 2) glassRail(kit, m * 8, WELL.z0, m * 12, WELL.z0, y);
      if (f === 3) { glassRail(kit, m * 8, WELL.z1, m * 12, WELL.z1, y); glassRail(kit, m * 10, WELL.z0, m * 12, WELL.z0, y); }
    }
  }
  // Lines of light over the walks, sprinklers and downlights between them.
  const line = (x, z, w, d) => { put(x, y + H - .012, z, w, .024, d, 0xfff3de, 'in-glow'); put(x, y + H + .002, z, w + .07, .02, d + .07, 0xdedcd6, 'in-enamel'); };
  for (let z = -33; z <= 36; z += 6) { line(-57, z, .09, 4.4); if (z > 8 || z < -8) line(-19.6, z, .09, 4.4); else line(-17.5, z, .09, 4.4); line(16.6, z, .09, 4.4); }
  for (let x = -48; x <= 14; x += 6.2) { if (x > -50 && x < -25) line(x, 0, 4.4, .09); if (x > -20) line(x, -18.5, 4.4, .09); line(x, 36, 4.4, .09); }
  for (const z of [-30, -18, -6, 6, 18, 30]) for (const x of [-15, 14]) { prop('downlight', x, y + H, z); if (z % 4) prop('camera', x + .8, y + H, z); }
  for (const x of [-10, -5, 0, 5, 10]) for (const z of [2, 6]) prop('downlight', x, y + H, z);

  // Core: stone cladding, lift hall, hydrants and service doors.
  const wall = (x, z, w, d, col, kind) => { put(x, y + H / 2, z, w, H, d, col, kind); hit(x, y + H / 2, z, w, H, d); };
  wall(0, CORE.z0 + .1, 24, .2, 0xe6e0d4, 'in-stone'); for (const m of [-1, 1]) wall(m * 11.9, (CORE.z0 + CORE.z1) / 2, .2, 13.3, 0xe6e0d4, 'in-stone');
  for (const m of [-1, 1]) { wall(m * 8.6, CORE.z1 - .1, 6.6, .2, 0xe6e0d4, 'in-stone'); }
  for (const x of [-5.2, -1.7, 1.7, 5.2]) wall(x, CORE.z1 - .1, Math.abs(x) > 3 ? .3 : 1.5, .2, 0xe6e0d4, 'in-stone');
  // The express car passes these floors without a door.
  if (f) wall(-3.4, CORE.z1 - .1, 3.6, .2, 0xe6e0d4, 'in-stone');
  put(0, y + (2.28 + H) / 2, CORE.z1 - .1, 10.6, H - 2.28, .2, 0xe6e0d4, 'in-stone');
  put(0, y + H - .10, CORE.z1 + 1.2, 12, .16, 2.3, OAK, 'in-plank'); put(0, y + H - .19, CORE.z1 + 1.2, 11.4, .02, .10, 0xfff0d6, 'in-glow');
  sign(0, y + 3.0, CORE.z1 + .02, 4.6, .36, 0, wordmark('エレベーター', 'LIFTS', 0xe6e0d4, INK, 0), {bright: .95});
  for (const [x, t] of [[-3.4, '展望室 38F 直通'], [0, '1F – 4F'], [3.4, '1F – 4F']].slice(f ? 1 : 0)) sign(x - 1.7 + .0, y + 1.75, CORE.z1 + .02, .62, .30, 0, wordmark(t, 'Lift', 0x2b2f33, 0xf4efe4, 0));
  for (const m of [-1, 1]) {
    furnish(kit, 'bench', m * 8.6, y, CORE.z1 + 1.1, 0); sign(m * 8.6, y + 1.75, CORE.z1 + .03, .95, 1.35, 0, poster(...[['冬の北海道', 'WINTER 2091', 0x4a6d88, 0xd9e2e6, 0], ['春待ちの市', 'SPRING FAIR', 0xb8776a, 0xf0d9c0, 1], ['珈琲まつり', 'COFFEE FESTIVAL', 0x6a4632, 0xd9b98a, 2], ['北の器展', 'CERAMICS', 0x4d5b57, 0xc9cfc2, 1]][(f + (m > 0 ? 2 : 0)) % 4]));
    prop('extinguisher', m * 11.2, y, CORE.z1 + .06); prop('exitsign', m * 14, y + H, -8, 0);
  }
  // Rear of the core: toilets with recessed doors.
  for (const [x, ja, en, col] of [[-7, 'お手洗い 男性', 'Men', 0x2f5a86], [-2.4, 'お手洗い 女性', 'Women', 0xa8485a], [2.4, '多目的トイレ', 'Accessible', 0x3f7a5a], [7, 'ベビー休憩室', 'Nursery', 0xc08a3a]]) {
    put(x, y + 1.08, CORE.z0 - .015, 1.5, 2.16, .05, 0x5a5550, 'in-plank'); put(x + .55, y + 1.05, CORE.z0 - .055, .03, .5, .03, STEEL, 'in-steel');
    sign(x, y + 2.42, CORE.z0 - .02, 1.5, .34, Math.PI, wordmark(ja, en, col, 0xffffff));
  }
  // Columns carry the tower; stone below, painted head.
  for (const [x, z] of [[-12.9, 9.2], [-12.9, 30.8], [12.9, 9.2], [12.9, 30.8], [-38, 0], [-54, 0], [-24.2, 0], ...[-54, -38, -23, 13, 28].map(x => [x, 40.6])]) {
    put(x, y + H / 2, z, .92, H, .92, STONE, 'in-stone'); put(x, y + .08, z, .98, .16, .98, INK, 'in-steel'); put(x, y + H - .10, z, 1.0, .20, 1.0, WHITE, 'in-enamel'); hit(x, y + H / 2, z, .92, H, .92);
  }
  // Rest areas, planting, information.
  for (const [x, z, t] of [[-17.5, 12, HALF], [-17.5, 26, HALF], [16.6, 20, HALF], [-38, 38.6, 0], [28, 38.6, 0]]) P('bench', x, z, t);
  for (const [x, z] of [[-17.5, 9.4], [-17.5, 23.4], [16.6, 17.4], [-41, 38.8], [31, 38.8], [-57.4, -14], [-57.4, 14]]) P('planter', x, z, Math.abs(x) < 20 ? 0 : HALF);
  for (const [x, z] of [[-14.2, 5.6], [14.6, 5.6], [-26, 39], [16, 39]]) P('tree_pot', x, z);
  P('bins', 15.6, -12.6); P('totem', -14.6, 1.6, .3); P('totem', 14.8, 1.6, -.3);
  const guide = floorGuide(cfg.mallName, f);
  for (const [x, t] of [[-14.6, .3], [14.8, -.3]]) for (const m of [0, Math.PI]) sign(x + Math.sin(t + m) * .072, y + 1.08, 1.6 + Math.cos(t + m) * .072, .70, 1.48, t + m, guide, {bright: 1.35});
  // Hanging direction signs, both faces.
  const hang = (x, z, w, yaw, ja, en, mark) => {
    put(x, y + 2.82, z, Math.abs(Math.cos(yaw)) > .5 ? w : .10, .40, Math.abs(Math.cos(yaw)) > .5 ? .10 : w, INK, 'in-enamel');
    for (const m of [0, Math.PI]) sign(x + Math.sin(yaw + m) * .053, y + 2.82, z + Math.cos(yaw + m) * .053, w - .06, .36, yaw + m, way(ja, en, mark), {bright: 1.3});
    for (const k of [-1, 1]) put(x + Math.cos(yaw) * k * w * .4, y + 3.2, z - Math.sin(yaw) * k * w * .4, .02, .42, .02, STEEL, 'in-steel');
  };
  hang(-17.5, 6.6, 3.4, 0, 'エレベーター・お手洗い', 'Lifts / Toilets', '→'); hang(16.4, 6.6, 3.4, 0, 'エレベーター・お手洗い', 'Lifts / Toilets', '←');
  hang(0, 33, 3.4, 0, f ? '下りエスカレーター' : '南口・駅前広場', f ? 'Down' : 'South Exit', f ? '→' : '↓');
  if (f === 0) { hang(-28, 0, 3.4, HALF, 'ネオ札幌駅 改札口', 'Neo Sapporo Station', '←'); hang(-54, -32, 3.4, HALF, '北口・自由通路', 'North Exit', '←'); }
  if (f === 2) { hang(-57, -30, 3.4, 0, 'ネオ札幌駅 2F 乗換', 'Station Transfer Level', '↑'); hang(-28, 0, 3.4, HALF, '駅連絡口', 'To Station', '←'); }
}

function floorGuide(name, here) {
  const draw = (g, w, h) => {
    g.fillStyle = '#101418'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3efe6'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `700 ${w * .095}px system-ui,sans-serif`; g.fillText(name, w * .08, h * .07, w * .84); g.font = `500 ${w * .05}px system-ui,sans-serif`; g.fillText('フロアガイド  Floor Guide', w * .08, h * .125, w * .84);
    [['38F', '展望室 T38', 'Observatory'], ['4F', THEME[3], THEME_EN[3]], ['3F', THEME[2] + '・駅2F連絡口', THEME_EN[2]], ['2F', THEME[1], THEME_EN[1]], ['1F', THEME[0] + '・駅改札', THEME_EN[0]]].forEach(([t, ja, en], k) => {
      const yy = h * (.23 + k * .145), on = t === here + 1 + 'F'; if (on) { g.fillStyle = '#c9743a'; g.fillRect(w * .05, yy - h * .062, w * .9, h * .124); }
      g.fillStyle = '#f3efe6'; g.font = `700 ${w * .11}px system-ui,sans-serif`; g.fillText(t, w * .08, yy, w * .22); g.font = `600 ${w * .056}px system-ui,sans-serif`; g.fillText(ja, w * .34, yy - h * .018, w * .58); g.font = `400 ${w * .042}px system-ui,sans-serif`; g.fillText(en, w * .34, yy + h * .026, w * .58);
    });
  };
  draw.key = 'guide' + name + here;
  return draw;
}
export function way(ja, en, mark, bg = '#1d2226', fg = '#ffffff') {
  const draw = (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textBaseline = 'middle'; const right = '→↗'.includes(mark);
    g.font = `700 ${h * .66}px system-ui,sans-serif`; g.textAlign = 'center'; g.fillText(mark, right ? w - h * .55 : h * .55, h * .52);
    g.textAlign = right ? 'right' : 'left'; const x = right ? w - h * 1.1 : h * 1.1; g.font = `700 ${h * .40}px system-ui,"Noto Sans JP",sans-serif`; g.fillText(ja, x, h * .36, w - h * 1.4); g.font = `500 ${h * .22}px system-ui,sans-serif`; g.fillText(en, x, h * .76, w - h * 1.4);
  };
  draw.key = 'way' + ja + en + mark + bg;
  return draw;
}

/** Outer wall in tuff piers and tall windows, 8.4 m bays. `openings` stay clear to 4 m. */
export function windowWall(kit, {along, at, a0, a1, out, height, openings = []}) {
  const {put, hit} = kit, n = Math.round((a1 - a0) / 8.4), step = (a1 - a0) / n, rows = [6.6, 11.1, 15.5].filter(y => y < height - 1.6);
  const B = (a, y, o, w, h, d, col, kind) => along === 'x' ? put(a, y, at + out * o, w, h, d, col, kind) : put(at + out * o, y, a, d, h, w, col, kind);
  const H = (a, y, w, h) => along === 'x' ? hit(a, y, at, w, h, .6) : hit(at, y, a, .6, h, w);
  const wall = (b0, b1, y0, y1) => { if (b1 - b0 > .05) { B((b0 + b1) / 2, (y0 + y1) / 2, 0, b1 - b0, y1 - y0, .36, 0xcbc7be, 'panel'); B((b0 + b1) / 2, (y0 + y1) / 2, -.24, b1 - b0, y1 - y0, .10, 0xe2ddd2, 'in-stone'); H((b0 + b1) / 2, (y0 + y1) / 2, b1 - b0, y1 - y0); } };
  const clear = (a, m = 0) => openings.some(([p, q]) => a > p - m && a < q + m);
  wall(a0, a1, 4.3, height); let from = a0;
  for (const [p, q] of [...openings, [a1, a1]]) { wall(from, p, 0, 4.3); from = q; }
  for (let k = 0; k <= n; k++) {
    const a = a0 + k * step, c = a + step / 2;
    if (!clear(a, .4)) { B(a, height / 2, .42, 1.1, height, .62, 0xd8cfbd, 'stone'); B(a, .5, .46, 1.2, 1, .7, 0x6d6a66, 'panel'); if (along === 'x') hit(a, 2.2, at + out * .4, 1.2, 4.4, .82); else hit(at + out * .4, 2.2, a, .82, 4.4, 1.2); }
    else B(a, (height + 4.4) / 2, .42, 1.1, height - 4.4, .62, 0xd8cfbd, 'stone');
    if (k === n) continue;
    for (const y of rows) for (const m of [-1, 0, 1]) {
      const u = c + m * 2.1;
      B(u, y, .20, 1.36, 2.7, .06, 0x8fa3ab, 'window'); B(u, y - 1.44, .27, 1.6, .12, .26, 0xbfb8aa, 'stone'); B(u, y, .25, .05, 2.7, .10, IRON, 'metal'); B(u, y + .35, .25, 1.36, .05, .10, IRON, 'metal');
      for (const q of [-1, 1]) B(u + q * .72, y, .26, .08, 2.8, .16, IRON, 'metal');
    }
    if (!clear(c, step / 2)) { B(c, 1.9, .22, step - 2, 3.1, .08, 0x40464b, 'body'); for (let q = 0; q < 9; q++) B(c, .55 + q * .32, .28, step - 2.1, .05, .06, 0x5a6167, 'detail'); }
  }
  for (const y of [4.45, 8.7, 13.2]) if (y < height - 1) B((a0 + a1) / 2, y, .26, a1 - a0, .34, .30, 0xbdb5a6, 'stone');
  B((a0 + a1) / 2, height - .1, .40, a1 - a0 + .6, .62, .9, 0xbfb7a7, 'stone'); B((a0 + a1) / 2, height + .25, .40, a1 - a0 + .8, .08, 1.05, 0x8d9296, 'metal');
}

/** Two rows of glazed doors standing open under a folded steel canopy. */
export function slidingEntrance(kit, {x, z, width, out, sign: art, inside = -out}) {
  const {put, hit} = kit, half = width / 2, bays = Math.max(1, Math.round(width / 8.6)), step = width / bays;
  put(x, 4.35, z + out * 3.1, width + 1, .16, 6.4, 0x8d9296, 'metal'); put(x, 4.24, z + out * 3.1, width + .6, .06, 6, OAK, 'plank'); put(x, 4.32, z + out * 6.3, width + 1.1, .42, .14, 0x5c6469, 'metal');
  for (let k = 0, n = Math.floor(width / 2.1); k <= n; k++) { const a = x + (k - n / 2) * 2.1; put(a, 4.19, z + out * 3.1, .07, .035, 5.4, 0xfff0d6, 'glow'); kit.beam(a, 4.44, z + out * .3, a, 4.44, z + out * 6.2, .10, 0x5c6469, 'metal'); }
  for (const m of [-1, 1]) kit.beam(x + m * (half - .4), 8.2, z + out * .4, x + m * (half - .4), 4.5, z + out * 5.6, .14, 0x5c6469, 'metal', 'pipe');
  if (art) { kit.sign(x, 5.05, z + out * 6.42, Math.min(9.4, width - 1), 1.0, out > 0 ? 0 : Math.PI, art, {bright: 1.5}); put(x, 5.05, z + out * 6.33, Math.min(9.8, width - .6), 1.25, .16, 0x2b3034, 'metal'); }
  for (const row of [z, z - out * 3.4]) for (let k = 0; k < bays; k++) {
    const c = x + (k - (bays - 1) / 2) * step, leaf = (step - 3.4) / 2;
    for (const m of [-1, 1]) { const u = c + m * (1.7 + leaf / 2); put(u, 1.32, row, leaf, 2.5, .03, 0xffffff, 'pane'); hit(u, 1.3, row, leaf, 2.6, .14); put(c + m * 1.7, 1.32, row, .07, 2.56, .10, 0x8d9296, 'metal'); put(c + m * step / 2, 2.1, row, .16, 4.2, .18, 0x8d9296, 'metal'); }
    put(c, 2.75, row, step, .30, .26, 0x8d9296, 'metal'); put(c, 3.55, row, step, 1.3, .03, 0xffffff, 'pane'); put(c, .012, row, step - .2, .02, .5, 0x6f7477, 'metal');
  }
  put(x, .10, z - out * 1.7, width - 1, .02, 2.9, 0x4a4d50, 'in-cloth');
  for (const m of [-1, 1]) { put(x + m * (half - .06), 2.1, z - out * 1.7, .12, 4.2, 3.4, 0xb9bdbe, 'metal'); hit(x + m * (half - .06), 2.1, z - out * 1.7, .12, 4.2, 3.4); }
}

// Curtain wall, entrance, stone flanks and roof of the podium.
function shell(kit, cfg) {
  const {put, solid, hit, sign} = kit, wallH = ROOF + .9;
  // Party wall towards the station with real openings: three at street level, one on the link floor.
  const west = (y0, y1, gaps) => {
    let from = N - .6; for (const [a, b] of [...gaps, [S + .6, S + .6]]) {
      if (a - from > .05) { solid(W0 - .3, (y0 + y1) / 2, (from + a) / 2, .5, y1 - y0, a - from, STONE, 'in-stone'); }
      if (b > a) { put(W0 - .3, y1 - (y1 - y0 - 3) / 2, (a + b) / 2, .5, y1 - y0 - 3, b - a, STONE, 'in-stone'); for (const z of [a, b]) put(W0 - .3, y0 + 1.5, z, .62, 3, .12, STEEL, 'in-steel'); put(W0 - .3, y0 + 3.02, (a + b) / 2, .62, .10, b - a, STEEL, 'in-steel'); }
      from = b;
    }
  };
  west(0, 4.4, [[-38, -28], [-6, 6], [20, 32]]); west(4.4, 8.9, []); west(8.9, 13.4, [[-41.6, -36]]); west(13.4, ROOF, []);
  windowWall(kit, {along: 'x', at: N - .6, a0: W0, a1: W1, out: -1, height: wallH}); windowWall(kit, {along: 'z', at: W1 + .6, a0: N - .6, a1: S + .4, out: 1, height: wallH});
  // South front, 1.5 m modules of glass between stone-clad columns.
  const z = S + .35, bay = (a, b, y0) => {
    const w = b - a, c = (a + b) / 2;
    put(c, (y0 + ROOF - .2) / 2, z, w, ROOF - .2 - y0, .03, 0xffffff, 'pane'); hit(c, wallH / 2 + y0 / 2, z, w, wallH - y0, .3);
    for (let k = 0, n = Math.round(w / 1.5); k <= n; k++) { put(a + w * k / n, (y0 + ROOF) / 2, z + .10, .06, ROOF - y0, .24, 0xb9bdbe, 'metal'); }
    for (const y of FLOORS.slice(1)) { put(c, y - .32, z, w, .78, .16, 0x596166, 'enamel'); put(c, y + 1.05, z + .02, w, .05, .10, 0xb9bdbe, 'metal'); put(c, y + 2.6, z + .02, w, .05, .10, 0xb9bdbe, 'metal'); put(c, y - .72, z + .30, w, .07, .55, 0xb9bdbe, 'metal'); }
    if (y0 < 1) { put(c, .28, z + .02, w, .56, .20, 0x6d6a66, 'stone'); put(c, 3.1, z + .02, w, .05, .10, 0xb9bdbe, 'metal'); }
  };
  bay(W0, -13, 0); bay(13, W1, 0); bay(-13, 13, 4.0);
  for (const x of [W0, -46, -31, -13, 13, 28, W1]) { put(x, wallH / 2, z + .25, 1.0, wallH, .9, 0xd8cfbd, 'stone'); put(x, .5, z + .27, 1.1, 1, 1.0, 0x6d6a66, 'panel'); hit(x, wallH / 2, z + .2, 1, wallH, .9); }
  put((W0 + W1) / 2, wallH - .25, z + .25, W1 - W0 + 1.4, 1.2, 1.1, 0xcfc6b5, 'stone'); put((W0 + W1) / 2, wallH + .40, z + .25, W1 - W0 + 1.6, .08, 1.3, 0x8d9296, 'metal');
  slidingEntrance(kit, {x: 0, z, width: 26, out: 1, sign: wordmark(cfg.mallName, 'NEO SAPPORO STATION BUILDING', 0x2b3034, 0xf7f2e6, 0)});
  // Roof: gravel ballast, parapet, plant screened by louvres.
  put((W0 + W1) / 2, ROOF - .10, 0, W1 - W0 + .8, .5, S - N + .8, 0x9a9890, 'panel');
  for (const [x, zz, w, d] of [[-46, -20, 20, 26], [-46, 18, 18, 22], [35, -14, 9, 40]]) {
    put(x, ROOF + 1.7, zz, w - .4, 3.0, d - .4, 0x7b8286, 'body');
    for (let k = 0; k < 9; k++) { const y = ROOF + .5 + k * .34; for (const m of [-1, 1]) { put(x, y, zz + m * d / 2, w, .16, .10, 0xa7adb0, 'metal'); put(x + m * w / 2, y, zz, .10, .16, d, 0xa7adb0, 'metal'); } }
    for (let k = 0; k < Math.floor(d / 5); k++) { put(x, ROOF + 3.45, zz - d / 2 + 2.6 + k * 5, 2.8, .7, 2.8, 0x8f9598, 'metal', 'round'); put(x, ROOF + 3.82, zz - d / 2 + 2.6 + k * 5, 2.3, .06, 2.3, 0x2b2e30, 'metal', 'round'); }
  }
  put(-20, ROOF + 1.6, -34, 8, 3, 6, 0xbfb8aa, 'panel');
}

// Observation floor, then the plant storeys and the crown above it.
function skyFloor(kit) {
  const {put, hit, solid, sign, prop} = kit, y = SKY, P = (name, x, z, t = 0, o) => furnish(kit, name, x, y, z, t, o), X = 26, Z = 23, h = 5.4;
  kit.addSlab(OX, OZ, 52, 46, y);
  for (const [a, b, c, d] of [[-X, -5.15, -Z, Z], [5.15, X, -Z, Z], [-5.15, 5.15, -Z, -4.2], [-5.15, 5.15, -.75, Z]]) {
    put((a + b) / 2, y - .06, (c + d) / 2, b - a, .12, d - c, 0x66503d, 'in-plank'); put((a + b) / 2, y - .45, (c + d) / 2, b - a, .66, d - c, 0x7d8286, 'enamel');
    put((a + b) / 2, y + h + .06, (c + d) / 2, b - a, .12, d - c, 0x4b4e50, 'in-board');
  }
  // Window wall: 3 m panes, slim bronze fins, a warm sill with place names.
  const names = {s: ['大通公園・藻岩山', 'Odori Park, Mt. Moiwa'], n: ['北大・石狩平野', 'Hokudai, Ishikari Plain'], e: ['創成川・野幌', 'Sosei River, Nopporo'], w: ['赤れんが・手稲山', 'Red Brick Hall, Mt. Teine']};
  for (const [side, len] of [['s', 52], ['n', 52], ['e', 46], ['w', 46]]) {
    const ns = side === 's' || side === 'n', m = side === 's' || side === 'e' ? 1 : -1, off = ns ? Z : X;
    const B = (u, yy, inset, w, hh, d, col, kind) => ns ? put(u, y + yy, m * (off - inset), w, hh, d, col, kind) : put(m * (off - inset), y + yy, u, d, hh, w, col, kind);
    B(0, h / 2, .12, len, h, .02, 0xffffff, 'in-pane'); if (ns) hit(0, y + 1.5, m * (off - .55), len, 3, 1.0); else hit(m * (off - .55), y + 1.5, 0, 1.0, 3, len);
    for (let u = -len / 2; u <= len / 2 + .1; u += len / Math.round(len / 3)) { B(u, h / 2, .05, .08, h + .3, .30, 0x6d5a44, 'metal'); }
    B(0, .20, .30, len - .4, .40, .5, 0x4a3a2c, 'in-plank'); B(0, .42, .42, len - .4, .05, .80, OAK, 'in-plank'); B(0, .36, .86, len - 1, .02, .03, 0xffd9a0, 'in-glow'); B(0, h - .10, .5, len, .25, 1, 0x2b2e31, 'in-body');
    for (const u of [-len / 4, len / 4]) { const yaw = {s: Math.PI, n: 0, e: -HALF, w: HALF}[side]; kit.sign(ns ? u : m * (off - .92), y + .70, ns ? m * (off - .92) : u, 2.6, .34, yaw, wordmark(...names[side], 0x2b241d, 0xf0dfc0), {bright: 1.1}); B(u, .70, .84, 2.7, .42, .06, 0x2b241d, 'in-enamel'); }
  }
  // Core: lift doors, gallery wall and the bar behind.
  const wall = (x, z, w, d, col = 0x5a4737, kind = 'in-plank') => { put(x, y + h / 2, z, w, h, d, col, kind); hit(x, y + h / 2, z, w, h, d); };
  wall(0, CORE.z0 + .1, 24, .2); for (const m of [-1, 1]) wall(m * 11.9, -7.35, .2, 13.3);
  wall(-8.5, -.8, 6.8, .2); wall(5, -.8, 13.9, .2); put(-3.4, y + (2.28 + h) / 2, -.8, 3.5, h - 2.28, .2, 0x5a4737, 'in-plank');
  sign(4.6, y + 2.6, -.68, 5.6, 1.1, 0, wordmark('展望室 T38', '152 m ABOVE SAPPORO', 0x5a4737, 0xf6dfb4, 0, true), {bright: 1.3});
  sign(4.6, y + 1.2, -.68, 5.6, .9, 0, wordmark('営業 10:00–22:00', 'Mind the step near the windows', 0x5a4737, 0xe6d2ae));
  // Low light keeps the glass clear of reflections.
  for (let k = 0; k < 9; k++) for (const [x, z] of [[-20 + k * 5, 6], [-20 + k * 5, 14], [-20 + k * 5, -18]]) prop('downlight', x, y + h, z);
  for (const m of [-1, 1]) for (let k = 0; k < 6; k++) prop('downlight', m * 18.5, y + h, -12 + k * 5);
  put(0, y + h - .02, 10, 22, .03, .07, 0xffe3b4, 'in-glow'); put(0, y + h - .02, 2.4, 22, .03, .07, 0xffe3b4, 'in-glow');
  // Four lounges on rugs along the south window, each under a slatted canopy.
  for (const x of [-18, -6, 6, 18]) {
    put(x, y + .012, 14.6, 8.4, .022, 7.2, 0x6f7a78, 'in-cloth'); put(x, y + .014, 14.6, 8.7, .014, 7.5, 0x3f4a49, 'in-cloth');
    for (const m of [-1, 1]) P('sofa', x + m * 2.0, 17.0, Math.PI); for (const m of [-1, 1]) P('sofa', x + m * 2.0, 12.1, 0);
    for (const m of [-1, 1]) { P('table_round', x + m * 2.0, 14.6); prop('pendant', x + m * 2.0, y + 4.0, 14.6); }
    for (let k = -9; k <= 9; k++) put(x + k * .46, y + 4.12, 14.6, .07, .24, 7.6, OAK, 'in-plank');
    for (const m of [-1, 1]) put(x, y + 4.27, 14.6 + m * 3, 8.6, .06, .10, IRON, 'in-metal');
  }
  for (const x of [-12, 0, 12]) { P('planter', x, 14.0, HALF); P('planter', x, 15.4, HALF); }
  // Bookshelves about the city back onto the west side of the core.
  for (let k = 0; k < 5; k++) P('bookcase', -12.2, -12.6 + k * 1.86, -HALF);
  sign(-12.02, y + 2.75, -8.8, 4.2, .6, -HALF, wordmark('街の本棚', 'SAPPORO LIBRARY', 0x5a4737, 0xf2dcb0, 0, true), {bright: 1.2});
  for (const z of [-10.5, -6]) { put(-17, y + .012, z, 5.4, .022, 3.6, 0x7a4f3c, 'in-cloth'); P('sofa', -18.6, z, HALF); P('table_round', -16.6, z); }
  for (const m of [-1, 1]) for (const z of [2.2, 7.4]) P('bench', m * 20.4, z, HALF);
  for (const x of [-10, 0, 10]) P('bench', x, -18.6, 0);
  for (const [x, z] of [[-23.4, 20.2], [23.4, 20.2], [-23.4, -20.2], [23.4, -20.2], [-13.4, 1.6], [13.6, 1.6]]) P('tree_pot', x, z);
  // Perimeter columns of the tower, clad in bronze.
  for (const x of [-21, -7, 7, 21]) for (const z of [-21, 21]) { put(x, y + h / 2, z, .74, h, .74, 0x6d5a44, 'in-metal'); hit(x, y + h / 2, z, .74, h, .74); }
  for (const x of [-24, 24]) for (const z of [-12, 0, 12]) { put(x, y + h / 2, z, .74, h, .74, 0x6d5a44, 'in-metal'); hit(x, y + h / 2, z, .74, h, .74); }
  // Cafe along the east wall of the core, coin telescopes at the glass.
  P('cakecase', 13.2, -4, HALF); P('till', 13.2, -6.1, HALF); for (let k = 0; k < 4; k++) { P('table_round', 22, -13 + k * 3.4); for (const m of [-1, 1]) prop('chair_oak', 22, y, -13 + k * 3.4 + m * .62, m > 0 ? 0 : Math.PI); }
  sign(12.02, y + 2.5, -5, 3.6, .8, HALF, wordmark('茶房 三十八', 'SKY CAFE 38', 0x3a2d24, 0xf2dcb0, 0, true), {bright: 1.3});
  for (const [x, z, t] of [[-8, 20.6, 0], [8, 20.6, 0], [-23.4, 8, -HALF], [-23.4, -8, -HALF], [0, -20.6, Math.PI]]) {
    put(x, y + .03, z, .46, .06, .46, IRON, 'in-metal', 'round'); put(x, y + .60, z, .09, 1.1, .09, IRON, 'in-metal', 'round'); hit(x, y + .7, z, .4, 1.4, .4);
    put(x, y + 1.32, z, .20, .24, .46, 0x3f5148, 'in-enamel', 'box', t, .08); for (const m of [-1, 1]) put(x + Math.cos(t) * m * .055, y + 1.36, z - Math.sin(t) * m * .055, .07, .50, .07, 0x1d2022, 'in-metal', 'round', t, HALF);
  }
  // Plant storeys: louvres between the tower's piers, a stepped crown, one mast.
  const top = y + h + .5;
  put(0, top + 5.4, 0, 51, 10.8, 45, 0x4d5357, 'body');
  for (let u = -25.5; u <= 25.6; u += 3) for (const m of [-1, 1]) put(u, top + 5.8, m * 23, .9, 12.4, .8, 0xd3cab8, 'panel');
  for (let u = -22.5; u <= 22.6; u += 3) for (const m of [-1, 1]) put(m * 26, top + 5.8, u, .8, 12.4, .9, 0xd3cab8, 'panel');
  for (let k = 0; k < 15; k++) { const yy = top + .7 + k * .7; put(0, yy, 0, 51.6, .14, 45.6, 0x8a9094, 'metal'); }
  put(0, top + 11.4, 0, 53.4, .9, 47.4, 0xcfc6b5, 'panel'); put(0, top - .1, 0, 53.4, .9, 47.4, 0xcfc6b5, 'panel');
  put(0, top + 13.4, 0, 34, 3.4, 28, 0xbfb7a7, 'panel'); put(0, top + 15.3, 0, 35, .5, 29, 0xcfc6b5, 'panel'); put(-6, top + 16.4, 3, 9, 1.8, 7, 0x8d9296, 'metal');
  kit.beam(8, top + 15.4, -4, 8, top + 27, -4, .5, 0xe8e8e4, 'metal', 'pipe'); kit.beam(8, top + 27, -4, 8, top + 38, -4, .22, 0xc0503c, 'metal', 'pipe');
  for (const [x, yy, z] of [[8, top + 38.2, -4], [-26, top + 12.2, -23], [26, top + 12.2, -23], [-26, top + 12.2, 23], [26, top + 12.2, 23]]) put(x, yy, z, .5, .5, .5, 0xff4a36, 'glow', 'ball');
}

export function buildMall(plan) {
  const kit = createKit(plan), cfg = loadStationConfig(), area = 'ネオ札幌駅・駅ビル';
  kit.place(OX, OZ, 'Station building', {near: 190, far: 900, low: -3, high: 30, rooms: 200}); shell(kit, cfg);
  FLOORS.forEach((y, f) => {
    kit.place(OX, OZ, `Station building ${f + 1}F`, {near: 120, far: 210, low: y - (f ? 9.6 : 3), high: y + 9.6, rooms: 150, inside: true});
    publicFloor(kit, f, cfg);
    units(f).forEach(([x, z, turn, w, d], k) => {
      const [ja, en, bg, fg, type, look, serif, skin, tone] = TENANTS[f][k % TENANTS[f].length];
      shop(kit, {x, z, y, turn, w, d, h: H, type, ja, en, bg, fg, look, serif: !!serif, skin, tone, id: `mall.${f + 1}f.${k}`, area: `${area} ${f + 1}F`});
    });
    if (f < 3) {
      const rise = FLOORS[f + 1] - y, run = escalatorRun(rise), north = f % 2 === 0;
      for (const m of [-1, 1]) escalator(kit, {lo: 20 + (north ? run / 2 : -run / 2), dir: north ? -1 : 1, cross: m * (north ? 9 : 11), y0: y, y1: FLOORS[f + 1], up: m < 0});
    }
    kit.describe(`mall.floor.${f + 1}`, `駅ビル ${f + 1}F ${THEME[f]}`, area, -9, y + 1.7, 0, 103, H, 84,
      `${THEME[f]}の階。吹き抜けを一周する通路に店が並び、西側のエスカレーターで上り、東側で下る。中央奥にエレベーターとお手洗いがある。`, '店内は見学のみ。バックヤードと避難階段の内部は作っていない。');
  });
  kit.place(OX, OZ, 'Lifts', {near: 120, far: 260, rooms: 150, inside: true});
  for (const id of ['jr_lift', 'mall_a', 'mall_b']) liftLandings(kit, id);
  createLifts(kit, ['jr_lift', 'mall_a', 'mall_b']);
  kit.place(OX, OZ, 'Observation floor', {near: 90, far: 2600, low: 120, high: 190, rooms: 70, inside: true}); skyFloor(kit);
  kit.describe('station.jr_skylobby_38f', '展望室 T38（地上152m）', area, 0, SKY + 2.7, 0, 52, 5.4, 46,
    'エレベーターを降りると南の大通公園が正面に開ける。四方の窓辺に方角と見える山の名を示し、東側に茶房を置いた。', '望遠鏡はのぞけない。遠い街区の小物は描画距離で省略する。');
  kit.describe('station.building', `駅ビル「${cfg.mallName}」と高層棟（173m）`, area, -9, 86, 0, 104, 173, 86,
    '4層の商業施設の上に高層棟を載せた。1Fは駅の自由通路、3Fは駅2Fの乗換コンコースと直結する。', '高層棟のオフィス階（18〜152m）は外観のみで、エレベーターは通過する。');
  return kit.finish();
}

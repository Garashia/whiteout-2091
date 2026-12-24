// The former Hokkaido government office. Masonry, stairs and furniture come from
// Blender (art/akarenga.py); this file holds what the visitor touches: walls with
// their doorways, floors, flights, and the lettering of the exhibition.
import {createKit} from './kit.js';
import {place as furnish, wordmark} from './shops.js';

const HALF = Math.PI / 2, F1 = .08, MID = 3.23, F2 = 6.38, T = .7;
const FLOOR = 0x7c5234, STONE = 0xb9ae9b;
// The plan of art/akarenga.py: x north, y west. In the game that is -z and -x.
const SIDE = [[-6, -18.2], [6, -18.2], [6, -12.5], [17.5, -12.5], [17.5, -15.25], [27.5, -15.25], [27.5, -4], [30.5, -4], [30.5, 4], [27.5, 4], [27.5, 15.25], [17.5, 15.25], [17.5, 12.5], [6, 12.5]];
const PLAN = [...SIDE, ...SIDE.map(([x, y]) => [-x, -y])];
const MINCHO = '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho",serif';

/** Exhibition panel: a heading, a rule and short lines on cream stock. */
function panel(title, latin, lines, ink = '#2c2620', stock = '#efe6d1') {
  const draw = (g, w, h) => {
    g.fillStyle = stock; g.fillRect(0, 0, w, h); g.fillStyle = '#8f2f28'; g.fillRect(w * .07, h * .10, w * .012, h * .17);
    g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `600 ${h * .115}px ${MINCHO}`; g.fillText(title, w * .11, h * .145, w * .82);
    g.font = `500 ${h * .052}px ${MINCHO}`; g.fillText(latin, w * .11, h * .245, w * .82);
    g.fillRect(w * .07, h * .315, w * .86, Math.max(1, h * .004));
    g.font = `500 ${h * .064}px ${MINCHO}`;
    lines.forEach((line, k) => g.fillText(line, w * .07, h * (.40 + k * .105), w * .86));
  };
  draw.key = 'panel|' + title;
  return draw;
}
/** Framed pictures: two survey sheets, an elevation and a view of the front. */
function picture(kind) {
  const draw = (g, w, h) => {
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.save(); g.translate(w * .05, h * .06); g.scale(w * .9 / 130, h * .88 / 88);
    g.strokeStyle = '#3b3127'; g.fillStyle = '#3b3127'; g.lineWidth = .5; g.strokeRect(0, 0, 130, 88);
    if (kind === 'grid') {
      // The city plan: Odori across the middle, the Sosei canal on the right.
      for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) if (j !== 3) { g.fillStyle = (i * 7 + j * 5) % 6 ? '#d6c49c' : '#c79a74'; g.fillRect(6 + i * 11, 5 + j * 11.4, 9.4, 9.8); g.strokeRect(6 + i * 11, 5 + j * 11.4, 9.4, 9.8); }
      g.fillStyle = '#9fb08a'; g.fillRect(6, 40.4, 119, 7.8); g.strokeStyle = '#4f7c93'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(93.4, 1); g.lineTo(93.4, 87); g.stroke();
      g.fillStyle = '#8f2f28'; g.fillRect(30, 19, 5.5, 7);
    } else if (kind === 'land') {
      // Contours of Moiwa and the Toyohira fan.
      g.lineWidth = .4;
      for (let k = 0; k < 15; k++) { g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a * Math.PI / 20, r = 5 + k * 3.7 + 1.9 * Math.sin(3 * t + k * .5) + 1.2 * Math.sin(5 * t); g.lineTo(38 + r * 1.15 * Math.cos(t), 48 + r * .72 * Math.sin(t)); } g.stroke(); }
      g.strokeStyle = '#4f7c93'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(84, 87); g.bezierCurveTo(88, 60, 104, 48, 100, 30); g.bezierCurveTo(98, 18, 112, 10, 118, 1); g.stroke();
    } else {
      const view = kind === 'view';
      if (view) { const s = g.createLinearGradient(0, 0, 0, 88); s.addColorStop(0, '#7fa3bd'); s.addColorStop(.7, '#e6d9bd'); g.fillStyle = s; g.fillRect(.5, .5, 129, 87); g.fillStyle = '#76875a'; g.fillRect(.5, 74, 129, 13.5); }
      const wall = view ? '#9b4b39' : '#e8dcc0', roof = view ? '#4a5a66' : '#d8c9a8';
      const box = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x, y, a, b); g.strokeRect(x, y, a, b); };
      const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); g.stroke(); };
      box(21, 48, 88, 26, wall); box(16, 46, 20, 28, wall); box(94, 46, 20, 28, wall);
      poly(roof, [36, 48], [39, 41], [91, 41], [94, 48]); poly(roof, [14, 46], [18, 36], [34, 36], [38, 46]); poly(roof, [92, 46], [96, 36], [112, 36], [116, 46]);
      box(57.5, 26, 15, 16, wall); poly(view ? '#58806f' : roof, [56, 26], [57, 22], [62, 15], [68, 15], [73, 22], [74, 26]); g.beginPath(); g.moveTo(65, 15); g.lineTo(65, 4); g.stroke();
      box(53, 46, 24, 28, wall); poly(wall, [52, 46], [65, 38], [78, 46]);
      const hole = view ? '#f0dcae' : '#7c6b54';
      for (const y of [52, 63]) for (const x of [19, 25, 31, 40, 46, 82, 88, 97, 103, 109]) box(x - 1, y, 2.6, 6.5, hole);
      for (const x of [58, 63.7, 69.4]) box(x, 51, 2.8, 7, hole);
      g.fillStyle = '#4a2f22'; g.beginPath(); g.arc(65, 67, 4, Math.PI, 0); g.lineTo(69, 74); g.lineTo(61, 74); g.fill();
    }
    g.restore();
  };
  draw.key = 'picture|' + kind;
  return draw;
}

export function buildAkarenga(plan) {
  const kit = createKit(plan), {place, model, hit, put, floor, sign, lamp, bench, describe, finish} = kit, X = -540, Z = -300;
  place(X, Z, 'Aka-renga', {near: 170, far: 980});
  model('heritage/akarenga', 'akarenga', {turn: HALF});
  // Outer walls, each inside its edge of the plan, open only at the two portals.
  const wall = (x, y, w, d, z0, z1) => hit(-y, (z0 + z1) / 2, -x, d, z1 - z0, w);
  PLAN.forEach(([x0, y0], k) => {
    const [x1, y1] = PLAN[(k + 1) % PLAN.length], s = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / s, ny = (x1 - x0) / s;
    const cx = (x0 + x1) / 2 + nx * T / 2, cy = (y0 + y1) / 2 + ny * T / 2;
    if (!x0 || x0 !== -x1) { wall(cx, cy, Math.abs(x1 - x0) || T, Math.abs(y1 - y0) || T, 0, 14); return; }
    for (const m of [-1, 1]) {
      wall(m * 4.15, cy, 3.7, T, 0, 14); wall(m * 2.24, y0 < 0 ? -16.95 : 16.95, .14, 1.7, 0, 3);
      wall(m * 2.82, y0 + (y0 < 0 ? -.2 : .2), .66, .56, 0, 3.4);
    }
    wall(0, cy, 4.7, T, 5.5, 14);
  });
  for (const m of [-1, 1]) {
    // Lamps, benches and clipped yews before both fronts.
    for (const x of [24, 34]) lamp(x, 0, m * 6.2, 3.9);
    bench(20.4, 0, m * 9.4, HALF); bench(-20.4, 0, m * 9.4, -HALF);
    for (let k = 0; k < 4; k++) { put(13.9, .5, m * (7.6 + k * 2.5), 1.3, 1, 2.1, 0x33473a, 'leaf', 'rock'); put(16.6, .5, m * (19 + k * 2.4), 1.3, 1, 2.1, 0x33473a, 'leaf', 'rock'); }
  }
  sign(18.92, 6.77, 0, 3.4, .30, HALF, wordmark('北海道庁旧本庁舎', 'FORMER HOKKAIDO GOVERNMENT OFFICE', 0xc8bda8, 0x2d2a24, 0, true), {bright: .9, near: 160});

  // -- Inside ------------------------------------------------------------------
  place(X, Z, 'Aka-renga hall', {near: 40, far: 62, low: -2, high: 13, rooms: 62, inside: true});
  model('heritage/akarenga-hall', 'akarenga', {turn: HALF, inner: 60, early: 110});
  model('heritage/akarenga', 'akarenga', {turn: HALF, y: F1 + .83, z: -22.4, scale: 1 / 27, inner: 26, only: 'shell'});
  // Blender's x and y to the hall: the same lustre and table many times over.
  const at = (x, y, z, turn = 0) => ({x: -y, y: z, z: -x, turn: HALF + turn});
  const lustres = [], tables = [];
  for (const s of [-1, 1]) for (const z of [5.78, 11.7]) for (const [x, y] of [[9.1, 0], [15, 0], [9.1, -7.6], [15, -7.6], [9.1, 7.6], [15, 7.6], [22.4, -9.7], [22.4, 0], [22.4, 9.7]]) lustres.push(at(s * x, y, z));
  for (const y of [-10, -5, 5, 10]) tables.push(at(-22.4, y, F1));
  for (const y of [-3.45, 3.45]) tables.push(at(-14, y, F1, HALF), at(14, y, F2, HALF));
  model('heritage/akarenga-hall', 'lustre', {list: lustres, inner: 45, early: 110});
  model('heritage/akarenga-hall', 'library', {list: tables, inner: 45, early: 110});
  const slab = (x0, x1, y0, y1, z, col, kind) => floor(-(y0 + y1) / 2, z, -(x0 + x1) / 2, y1 - y0, x1 - x0, col, kind, .10);
  slab(-6, 6, -18.2, 18.2, F1, 0x9d8f7a, 'in-paver');
  slab(-5.5, 5.5, -17.5, -5.0, F2, FLOOR, 'in-plank');
  kit.addSlab(X - 3, Z, 3.04, 10.98, MID);
  for (const s of [-1, 1]) {
    const across = (a, b) => s > 0 ? [a, b] : [-b, -a];
    for (const z of [F1, F2]) {
      slab(...across(6, 17.6), -11.8, 11.8, z, FLOOR, 'in-plank'); slab(...across(17.6, 26.85), -14.6, 14.6, z, FLOOR, 'in-plank'); slab(...across(26.85, 29.85), -3.35, 3.35, z, FLOOR, 'in-plank');
      // Columns, chimneypieces and the four arches of the stair hall.
      for (const y of [-6.9, 0, 6.9]) wall(s * 11.9, y, .5, .5, z, z + 5);
      let edge = -11.9;
      for (const [c, w] of [[-7.4, 2.3], [0, 3.4], [7.4, 2.3], [13.05, 2.3]]) { wall(s * 17.8, (edge + c - w / 2) / 2, .4, c - w / 2 - edge, z, z + 5.4); edge = c + w / 2; }
      for (const y of [-5.9, 5.9]) wall(s * 6.2, y, .7, 1.9, z, z + 3);
    }
    const pier = (a, b, z0, z1) => wall(s * 5.75, (a + b) / 2, .5, b - a, z0, z1);
    let from = -11.8;
    for (const [c, w, h] of [[-8.85, 3.3, 4.35], [-2.95, 3.3, 4.35], [2.95, 2.1, 2.55], [8.85, 3.3, 4.35]]) { pier(from, c - w / 2, F1, 6.3); pier(c - w / 2, c + w / 2, F1 + h, 6.3); from = c + w / 2; }
    pier(from, 11.8, F1, 6.3); pier(-11.8, -10.55, F2, 11.9); pier(-7.15, 11.8, F2, F2 + 1.1);
    for (const [a, b] of [[-7.15, -4.65], [-1.25, 1.25], [4.65, 7.15], [10.55, 11.8]]) pier(a, b, F2 + 1.1, 11.9);
    wall(s * 1.75, -6.6, .75, 1.25, F1, 6.0); wall(s * 5.2, -6.6, .7, 1.25, F1, 6.0);
    // Return flights and their balustrades.
    kit.addRamp(X - 1.5, X + 5, Z + s * 3.78 - 1.625, Z + s * 3.78 + 1.625, MID, F2, 'x');
    for (let k = 0; k < 5; k++) {
      const x = 5 - 1.3 * (k + .5);
      const low = F1 + (MID - F1) * k / 5, high = MID + (F2 - MID) * (4 - k) / 5;
      hit(x, (low + 1.05) / 2, s * 1.72, 1.3, low + 1.05, .10);
      hit(x, high + .45, s * 2.12, 1.3, 1.2, .10);
    }
    for (const [x, y] of [[5.12, F1], [-1.42, MID]]) hit(x, y + .6, s * (y === F1 ? 1.72 : 2.12), .3, 1.2, .3);
    // Lower balusters under the landing, cases, tables and the model on its plinth.
    for (const z of [1.9, 5.1]) hit(-4.25, 1.5, s * z, .45, 2.9, .45);
  }
  kit.addRamp(X - 1.5, X + 5, Z - 1.675, Z + 1.675, MID, F1, 'x');
  hit(-1.48, 1.45, 0, .10, 2.8, 3.3);
  hit(-4.47, MID + .55, 0, .12, 1.1, 10.9); hit(5.05, F2 + .55, 0, .14, 1.1, 4.3);
  for (const y of [-10.2, -4, 4, 10.2]) { wall(15.5, y, .95, 2.3, F1, 1.4); wall(-15.5, y, .95, 2.3, F2, 7.7); }
  for (const y of [-2.9, 2.9]) wall(-9.2, y, .95, 2.3, F2, 7.7);
  wall(22.4, 0, 1.9, 2.6, F1, 1.95); wall(25, 0, 1.1, 2.2, F2, 7.2); wall(26, 0, .7, .7, F2, 7.6);
  for (const y of [-10, -5, 5, 10]) wall(-22.4, y, 2.7, 1.9, F1, .9);
  for (const y of [-3.45, 3.45]) { wall(-14, y, 1.9, 2.7, F1, .9); wall(14, y, 1.9, 2.7, F2, 7.2); }

  // Pictures, panels and the shelves of the reading room.
  const art = ['view', 'grid', 'front', 'land', 'grid', 'view', 'land', 'front'];
  let n = 0;
  for (const s of [-1, 1]) for (const z of [F1, F2]) for (const m of [-1, 1]) sign(-m * 13.62, z + 2.55, -s * 18.31, 1.18, .80, s > 0 ? Math.PI : 0, picture(art[n++]), {bright: .92, near: 40});
  const board = (x, y, z, turn, w, h, draw) => sign(-y, z, -x, w, h, turn, draw, {bright: .95, near: 40});
  const story = [
    ['赤れんが庁舎のあゆみ', 'A HOUSE FOR THE PREFECTURE', ['1888年、開拓使の跡を継ぐ道庁の庁舎として竣工。', '設計は道庁技師の平井晴二郎ら。', '煉瓦はおよそ250万個。白石や豊平などで焼かれた。']],
    ['火災と復旧', 'FIRE AND REPAIR, 1909–1911', ['1909年の火災で屋根と内装の多くを失う。', '残った煉瓦壁を生かして1911年に復旧した。', '八角塔は1968年の復元で頂に戻った。']],
    ['フランス積み', 'FLEMISH BOND', ['一段の中で長手と小口を交互に見せる積み方。', '明治の北海道に多く残り、', 'この壁でも窓まわりまで目地が通る。']],
    ['改修 2019–2025', 'THE GREAT REPAIR', ['耐震補強と屋根・窓・煉瓦の修理を終え、', '2025年に再び公開された。', 'この館内はその先、2091年の想像の姿。']]
  ];
  // Boards hang between the arches, over the cases.
  const hang = (x, y, z, turn, draw) => { const s = Math.sign(x); put(-y, z, -x, 2.3, 1.34, .05, 0x4e3222, 'in-plank'); board(x - s * .03, y, z, turn, 2.18, 1.22, draw); };
  for (const [y, k] of [[-10.2, 0], [-4, 1], [4, 2], [10.2, 3]]) hang(17.575, y, F1 + 2.35, 0, panel(...story[k]));
  for (const [y, title, latin, lines] of [
    [-10.2, '測る', 'SURVEYING THE NORTH', ['三角測量と水準測量が、', '碁盤の目の街と鉄路を支えた。', '真鍮の器械は模造品。']],
    [-4, '文書のことば', 'PAPERS OF THE OFFICE', ['開拓使から道庁へ、', '土地と人の動きを記した公文書。', '複製を手に取る向きに並べた。']],
    [4, '街路の番号', 'STREETS BY NUMBER', ['大通と創成川を軸に、', '条と丁目で場所を呼ぶ。', 'この街の住所はいまも交点の名。']],
    [10.2, '2091年の庁舎', 'THE HOUSE IN 2091', ['軒の光は冬の夜道の目印。', '煉瓦に触れない位置に留めてある。', '夜だけ灯る。']]]) hang(-17.575, y, F2 + 2.35, Math.PI, panel(title, latin, lines));
  for (const m of [-1, 1]) {
    furnish(kit, 'sofa', m * 2.6, F1, 27.9, Math.PI); furnish(kit, 'sofa', m * 2.6, F2, -23.0, m * -HALF, {});
    for (const y of [3.1, 4.95, 10.4]) { furnish(kit, 'bookcase', m * y, F1, 18.2, 0); furnish(kit, 'bookcase', m * y, F2, -18.2, Math.PI); }
  }
  for (const [z, ja, en] of [[-1, '展示室', 'EXHIBITION'], [1, '閲覧室', 'READING ROOM']]) sign(8.85, 4.78, z * 5.44, 1.9, .34, z > 0 ? Math.PI : 0, wordmark(ja, en, 0x3e281b, 0xe9d7a8, 0, true), {bright: 1, near: 40});

  describe('landmark.akarenga_hall', '北海道庁旧本庁舎・正面玄関', '北3条', 0, 7, 0, 36.4, 14, 61,
    '1888年竣工の庁舎を、公開図面の61m×36mの輪郭と八角塔の高さに合わせてBlenderで組み直した。煉瓦、軟石の帯、腰折れ屋根、玄関の星とバルコニーを作り込み、軒と塔には2091年の光の線を添えている。',
    '窓割りと屋根窓の数は写真と図からの読み取り。地階と小屋裏には入れない。');
  describe('akarenga.cupola', '八角塔と屋根窓', '北3条', 0, 25, 0, 11.3, 16, 11.3,
    '煉瓦の八角胴、縦長窓、銅板の丸屋根と頂塔。軒高約25.8m、屋根の頂は約33m。', '塔の内部へは上がれない。夜の軒の光は2091年の想像。');
  describe('akarenga.stair', '三連アーチと中央階段', '旧道庁', 1, 3, 0, 12, 7, 12,
    '玄関から三連アーチをくぐり、中央の階段で踊り場へ、折り返して2階へ上がる。両翼は展示室、閲覧室、長官室、文書展示。', '展示品は模造で、パネルの文は要約。');
  return finish();
}

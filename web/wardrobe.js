// Clothes, hair and make-up. An outfit is one whole piece of sewing (art/figure/wear.py) that takes the place of the
// one before in a single step; each is a small file of its own, fetched when it is first put on. Make-up is painted
// over the picture of the face, dyes and lenses change colours only.
import {loadModel, loadPicture} from './models.js';
import {foldPicture, SELF, USUAL} from './avatar.js';
import {FACES, blend} from './figure.js';
import {STORE} from './store.js';
import {yen} from './purse.js';
import {STYLES} from './hair.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
/** id, name, price, about, shelf, colours: [name, palette]. */
export const OUTFITS = [
  ['nekopa', 'ねこみみパーカー', 9400, '袖は長め、ポケットに肉球。フードの耳がぴんと立つ。', 'コート', [['白と桃', {top: 0xf1ece4, trim: 0xe9a9b4, inner: 0xf2a7ae, low: 0x5a4a60, accent: 0xe9a9b4, shoe: 0xd8c8b8, metal: 0xd9c49a}], ['黒と桃', {top: 0x2a2730, trim: 0xd77f98, inner: 0xef9bae, low: 0x3b2c38, accent: 0xd77f98, shoe: 0x2a2226, metal: 0xc9ced6}], ['ミント', {top: 0xb4dccb, trim: 0xf4efe2, inner: 0xf5b2b0, low: 0x46586a, accent: 0xf4efe2, shoe: 0xe8e0d0, metal: 0xc9ced6}]]],
  ['duffle', '雪国のダッフルコート', 12800, '木のトグルと、たっぷりの衿。チェックのスカートと。', 'コート', [['キャメル', {top: 0xb98a52, low: 0x5a3038, accent: 0xd8c08a, trim: 0x4a2f20, shoe: 0x3a241c}], ['紺', {top: 0x26324c, low: 0x3f5a52, accent: 0xc9b06a, trim: 0x8a6a45, shoe: 0x2a1c18}], ['生成り', {top: 0xe4dbc6, low: 0x4a5670, accent: 0x9a4a3a, trim: 0x6a4a34, shoe: 0x5a3424}]]],
  ['down', '軽い羽のダウンとデニム', 9800, '驚くほど軽い。雪の日はこれと長靴で決まり。', 'コート', [['雪白', {top: 0xe9ecee, low: 0x35506e, accent: 0x9ab0bd, trim: 0x59646e, shoe: 0x6a5a4a}], ['からし', {top: 0xcf9a35, low: 0x2f3b50, accent: 0x5a4526, trim: 0x3a3430, shoe: 0x4a3a30}], ['夜色', {top: 0x23283a, low: 0x4a525e, accent: 0x55f0ff, trim: 0x8a94a4, shoe: 0x22242a}]]],
  ['trench', 'ベルトの長いコート', 14800, '背筋がすっと伸びる一着。広いズボンとブーツと。', 'コート', [['ベージュ', {top: 0xc9b089, low: 0x3a3634, accent: 0xe9dfca, trim: 0x6a5234, shoe: 0x2a211e}], ['ワイン', {top: 0x6a2433, low: 0x2c2a30, accent: 0xe3d6c4, trim: 0x2c1a1e, shoe: 0x1f1a1c}], ['墨', {top: 0x2e3036, low: 0x6a6a6e, accent: 0xb9463c, trim: 0x15161a, shoe: 0x1a1a1e}]]],
  ['cyber', 'サイバー装甲「蒼雷」', 12800, '立体の装甲に青いラインが走る。背中のコアも光る。', 'ふだん着', [['紺青', {top: 0x1c2436, low: 0x151a26, trim: 0x39465f, accent: 0x50607e, glow: 0x1f9dff, shoe: 0x1c212d, metal: 0x9fb2c8}], ['白磁', {top: 0xe6ebf2, low: 0x2b3345, trim: 0x6f7d96, accent: 0xc2ccdc, glow: 0x1f9dff, shoe: 0xd9dee8, metal: 0x8796ac}]]],
  ['aran', '編みこみセーターと長いスカート', 8600, '縄の模様は、漁師町の家ごとにちがうそう。', 'ふだん着', [['生成り', {top: 0xeae1cd, low: 0x6a4a3a, accent: 0xb9824a, trim: 0x4a3428, shoe: 0x4a2f22}], ['ハスカップ', {top: 0x6a5a8c, low: 0x3a3a48, accent: 0xd8cfe6, trim: 0x2a2634, shoe: 0x2c2228}], ['若草', {top: 0x8aa06a, low: 0x5a5244, accent: 0xe9e2cc, trim: 0x3f3a2c, shoe: 0x4a3626}]]],
  ['cardi', 'やわらかカーディガン', 6900, 'ボタンをひとつ開けて。チェックのスカートつき。', 'ふだん着', [['桜', {top: 0xe0aeb0, low: 0x5a4a58, accent: 0xf3e6dc, trim: 0x8a4a54, shoe: 0x4a2a28}], ['空', {top: 0x9cbdd0, low: 0x3f4f6a, accent: 0xf3efe2, trim: 0x33455c, shoe: 0x3a2c28}], ['苔', {top: 0x5c6a4c, low: 0x7a5236, accent: 0xe7dcbc, trim: 0x37402c, shoe: 0x4a3020}]]],
  ['neon', 'ネオンのブルゾン', 11200, '縫い目が夜だけ光る、2091年の街の服。', 'ふだん着', [['黒と水色', {top: 0x1b1f2a, trim: 0x2c3344, low: 0x2a2d36, accent: 0x55f0ff, glow: 0x55f0ff, shoe: 0xe4e6ea}], ['銀と桃', {top: 0xc6ccd4, trim: 0x868e9a, low: 0x33363f, accent: 0xff5fa8, glow: 0xff5fa8, shoe: 0xf0eef0}], ['深緑と金', {top: 0x24443a, trim: 0x16281f, low: 0x3a3630, accent: 0xffc35a, glow: 0xffc35a, shoe: 0xd9d2c2}]]],
  ['blazer', '仕立てのジャケット', 13600, '仕立て青葉の定番。リボンで少しやわらかく。', 'きれいめ', [['灰', {top: 0x6b7078, low: 0x3a3d44, inner: 0xf4f1ea, accent: 0x8a2f3c, trim: 0x2c2e34, shoe: 0x2a1e1a}], ['白', {top: 0xe9e5da, low: 0xc9c0ae, inner: 0xf7f4ee, accent: 0x33455c, trim: 0x8a7f6c, shoe: 0x5a3a28}], ['藍', {top: 0x27395a, low: 0x27395a, inner: 0xf4f1ea, accent: 0xd8a33c, trim: 0x18233a, shoe: 0x2a1c16}]]],
  ['breeze', 'そよ風のブラウス', 7400, '麻の混じった軽い生地。春と夏の丘に似合う。', 'きれいめ', [['白と青', {top: 0xf5f3ec, low: 0x5b86a8, accent: 0xe3b45a, trim: 0xd8d2c2, shoe: 0xeceae2}], ['檸檬', {top: 0xf0dc8e, low: 0x5a7a68, accent: 0xf7f3e6, trim: 0xcdb45e, shoe: 0xe9e2d0}], ['ラベンダー', {top: 0xf1eef4, low: 0x8f7fb4, accent: 0xb9a4d4, trim: 0xcfc6dc, shoe: 0xe4e0ea}]]]
].map(([id, name, price, about, shelf, colours]) => ({id, name, price, about, shelf, colours}));
export const EXTRAS = [
  ['scarf', 'ふわふわのマフラー', 2800, '首もとに雪が入らない。', [['赤', {accent: 0xa9322f}], ['生成り', {accent: 0xe6dcc6}], ['紺', {accent: 0x2c3c5c}]]],
  ['beret', '手編みのベレー帽', 2400, '少しななめに。', [['ワイン', {accent: 0x6a2433}], ['灰', {accent: 0x8a8c90}], ['からし', {accent: 0xc8942f}]]],
  ['specs', '丸いめがね', 3600, '度は入っていません。', [['金', {metal: 0xc9a25a, trim: 0xc9a25a}], ['べっ甲', {metal: 0x5a3622, trim: 0x5a3622}]]],
  ['tote', '帆布のトートバッグ', 1900, '本も、駅弁も、おみやげも入る。', [['生成り', {accent: 0xe2d6bc, trim: 0x6a4a34}], ['緑', {accent: 0x3f5f4c, trim: 0x2c2620}]]],
  ['phones', 'ネオンのヘッドホン', 5400, '耳まですっぽり。夜は輪が光る。', [['黒と水色', {accent: 0x262b36, trim: 0x15171c, metal: 0xb9c2cc, glow: 0x55f0ff}], ['白と桃', {accent: 0xeceef0, trim: 0x8c7f86, metal: 0xd8c7b8, glow: 0xff6fb5}], ['若葉', {accent: 0x8fb39a, trim: 0x39443c, metal: 0xc9c2a6, glow: 0xb8ff72}]]]
].map(([id, name, price, about, colours]) => ({id, name, price, about, colours}));

/** Only one thing goes on a head: these take each other's place. */
const HEAD = ['beret', 'phones'], slot = key => { const id = key.split('.')[0]; return HEAD.includes(id) ? 'head' : id; };
/** The cat parka's hood is sewn apart from it, so that it can be up or down. It takes the parka's colours. */
const HOODS = {nekohood: 'nekopa', nekodown: 'nekopa'};
/** The hood lies on the back when it was put there, or when something else is on the head. */
export const hoodDown = (data, list = data.extras) => Boolean(data.hoodDown) || list.some(k => slot(k) === 'head');

/** What the beauty counter sells: [id, name, price, colour, about, strength]. */
export const COSMETICS = {
  lips: {name: 'くちびる', items: [['asayake', '口紅「朝焼け」', 3200, 0xc9432f, '1931年から続く色。空気の澄んだ朝の赤。', .78], ['ringo', '口紅「雪りんご」', 2800, 0xb01f34, '雪の上に落ちた、まっかなりんご。', .82], ['haskap', '口紅「ハスカップ」', 2800, 0x7c2f58, '甘酸っぱい紫。夜のネオンに映える。', .74], ['suzuran', 'リップ「すずらん」', 1800, 0xd98a7c, 'もとの色を少しだけ元気に。', .62], ['lilac', 'リップ「ライラック」', 1800, 0xd2739a, '五月の大通公園の色。', .66]]},
  cheeks: {name: 'ほお', items: [['yuki', 'チーク「雪あそび」', 2200, 0xe8685f, '外で遊んで帰ってきたような血色。', .42], ['momo', 'チーク「桃いろ」', 2200, 0xee8fa0, 'やわらかい桃色。', .44], ['anzu', 'チーク「あんず」', 2200, 0xe79a66, '日だまりの色。', .42]]},
  lids: {name: '目もと', items: [['cocoa', 'シャドウ「ココア」', 2600, 0x8a5440, '影をひとつ、そっと足す。', .52], ['sakura', 'シャドウ「円山の桜」', 2600, 0xd9738a, 'うすい桜色。', .50], ['aurora', 'シャドウ「オーロラ」', 3400, 0x3fb0a8, '見る角度で緑から紫へ。', .48], ['neon', 'シャドウ「ネオン札幌」', 3400, 0x7a5cf0, '夜の街にだけ、少しだけ強気。', .52]]},
  eyes: {name: 'ひとみ', items: [['sea', 'カラーレンズ「積丹ブルー」', 2400, 0x3f93c8, '夏の積丹の海の色。', .82], ['forest', 'カラーレンズ「防風林」', 2400, 0x5a9a62, '木もれ日の緑。', .80], ['honey', 'カラーレンズ「はちみつ」', 2400, 0xd09a3c, 'とろりと明るい琥珀。', .82], ['violet', 'カラーレンズ「富良野」', 2400, 0x9a7ad0, 'ラベンダーの丘。', .80]]},
  hair: {name: '髪', items: [['cocoa', 'ヘアカラー「珈琲」', 4200, 0x6a4632, '光に透ける、深い茶。', .88], ['wheat', 'ヘアカラー「小麦畑」', 4200, 0xc49a5c, '十勝の秋の色。', .90], ['snow', 'ヘアカラー「粉雪」', 4800, 0xdfe2ea, '白銀。思いきりがいちばん似合う。', .92], ['rose', 'ヘアカラー「はまなす」', 4800, 0xc45a7c, '海辺に咲く花の色。', .88], ['night', 'ヘアカラー「夜更けの青」', 4200, 0x3a58a0, 'ネオンの下で青く光る。', .86]]}
};
const find = (part, id) => COSMETICS[part].items.find(i => i[0] === id), rgb = c => `${c >> 16},${c >> 8 & 255},${c & 255}`;

/** Paints lips, cheeks and lids over the bare face. `s` is the side of the picture in pixels, `marks` the outlines that came with the head. */
export function paintFace(g, base, make, s, marks) {
  const wide = base.width ?? s; g.clearRect(0, 0, s, s); g.drawImage(base, FACES.young[0] * wide, FACES.young[1] * wide, FACES.young[2] * wide, FACES.young[3] * (base.height ?? s), 0, 0, s, s); if (!marks) return; g.save();
  const lids = find('lids', make.lids), cheeks = find('cheeks', make.cheeks), lips = find('lips', make.lips), P = ([u, v], m = 1) => [(m > 0 ? u : 1 - u) * s, v * s], both = f => { for (const m of [1, -1]) f(m); };
  const line = (pts, move = true) => { pts.forEach(([x, y], k) => k || !move ? g.lineTo(x, y) : g.moveTo(x, y)); }, soft = (px, f) => { g.save(); g.filter = `blur(${px * s / 1024}px)`; f(); g.restore(); };
  const glow = (x, y, rx, ry, c, a, tilt = 0) => { g.save(); g.translate(x, y); g.rotate(tilt); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${rgb(c)},${a})`); r.addColorStop(.5, `rgba(${rgb(c)},${a * .55})`); r.addColorStop(1, `rgba(${rgb(c)},0)`); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  if (cheeks) {
    const [c, side, low] = marks.cheek; g.globalCompositeOperation = 'multiply';
    both(m => { const [x, y] = P(c, m), rx = Math.abs(side[0] - c[0]) * s * 1.35, ry = Math.abs(low[1] - c[1]) * s * 1.25; glow(x, y, rx, ry, cheeks[3], cheeks[5] * .95, m * -.16); });
    g.globalCompositeOperation = 'source-over';
  }
  if (lids) {
    // Three bands along the upper lid, the widest palest; a little under the outer corner closes the shape.
    const second = {aurora: 0x8a6ad8, neon: 0xf05ab0}[lids[0]] ?? lids[3], up = marks.upper, tall = Math.abs(marks.lower[6][1] - up[6][1]) * s; g.globalCompositeOperation = 'multiply'; g.lineCap = g.lineJoin = 'round';
    both(m => {
      for (const [w, a, c, lift, from] of [[.62, .34, second, .30, 1], [.38, .60, lids[3], .16, 2], [.17, .80, lids[3], .05, 3]]) soft(tall * w * .24 * 1024 / s, () => {
        g.strokeStyle = `rgba(${rgb(c)},${Math.min(1, a * lids[5] * 1.7)})`; g.lineWidth = tall * w; g.beginPath(); line(up.slice(from).map(q => { const [x, y] = P(q, m); return [x, y - tall * lift]; })); g.stroke(); });
      const [x, y] = P(up.at(-1), m); glow(x - m * tall * .05, y + tall * .10, tall * .42, tall * .20, lids[3], lids[5] * .6);
    });
    g.globalCompositeOperation = 'source-over';
  }
  if (lips) {
    const [, , , c, , a] = lips, top = marks.lipTop.map(q => P(q)), low = marks.lipLow.map(q => P(q)).reverse(), mid = marks.lipMid.map(q => P(q)), w = top.at(-1)[0] - top[0][0], x = (top[0][0] + top.at(-1)[0]) / 2, y = mid[8][1], h = low[8][1] - y;
    soft(1.3, () => { g.fillStyle = `rgba(${rgb(c)},${a * .86})`; g.beginPath(); line(top); line(low, false); g.closePath(); g.fill(); });
    g.globalCompositeOperation = 'multiply'; soft(.9, () => { g.strokeStyle = `rgba(${rgb(c)},.75)`; g.lineWidth = 2.2 * s / 1024; g.beginPath(); line(mid.slice(1, -1)); g.stroke(); }); g.globalCompositeOperation = 'source-over';
    glow(x - w * .05, y + h * .52, w * .17, h * .22, 0xffffff, .60); glow(x + w * .15, y + h * .50, w * .06, h * .15, 0xffffff, .45);
  }
  g.restore();
}
/** Her colours with the dye and the lenses in. */
export function dyed(make) {
  const hair = find('hair', make.hair)?.[3], eyes = find('eyes', make.eyes)?.[3], out = {...SELF};
  if (hair !== undefined) Object.assign(out, {hair: blend(hair, 0x1c1424, .34), mid: blend(hair, 0xffffff, .10), gleam: blend(hair, 0xffffff, .74), tips: blend(blend(hair, 0xffffff, .22), SELF.tips, .30)});
  if (eyes !== undefined) Object.assign(out, {iris: blend(eyes, 0x0a1020, .66), iris2: blend(eyes, 0xffffff, .34)});
  return out;
}
/** How a hat, a hood or a collar presses the hair (`hat` in figure.js): [crown, below this height it goes in, only behind here]. */
const COLLARS = {scarf: [1436, -200], up: [1446, -24], nekopa: [1418, 10], duffle: [1418, 10], down: [1436, -200]};
const file = id => OUTFITS.some(o => o.id === id) ? 'worn/' + id : id.startsWith('cut-') ? 'worn/' + id : 'worn/extras', KEEP = 4;

export function createWardrobe(life, host) {
  const {T, player, state} = host, {purse, ui, foley, act, extras, pages, providers} = life, {el} = ui;
  purse.data.extras ??= []; purse.data.beauty ??= []; const DEFAULTS = {inner: 0xf1efe8, metal: 0xc9b06a, glow: 0x55f0ff, bag: 0x5a4636, accent: 0x9a3a3a, trim: 0x26272c, shoe: 0x3a2a22, low: 0x3f4148, top: 0x33415c};
  const stock = new Map(), worn = new Map(), recent = []; let shown = 'usual', faces = null, turning = 0, asked = null, novel = false, painted = null;

  // -- Clothes -------------------------------------------------------------------------
  /** The file a piece comes in: its meshes once they are here, null while they are on the way. Whatever was asked for is put on when it arrives. */
  function fetched(name) {
    const known = stock.get(name); if (known) return known.ready ? known : null;
    const entry = {ready: false, meshes: new Map(), folds: null}; stock.set(name, entry);
    const picture = name.startsWith('worn/cut-') ? null : new Promise(done => { loadPicture('fold-' + name.slice(5), done); setTimeout(done, 9000); });
    Promise.all([loadModel(name, 1), picture]).then(([{scene}, image]) => {
      scene.traverse(o => { if (o.isSkinnedMesh) entry.meshes.set((o.userData.name ?? o.name).split('_').slice(1).join('_'), o); });
      entry.folds = image ? foldPicture(T, image) : null; entry.ready = true; if (asked) dress(...asked);
    }).catch(e => { entry.failed = true; console.warn('Not in stock', name, e); });
    return null;
  }
  /** One thing to wear, in one colour. It exists once; another colour is only another palette. */
  function piece(id, colour = 0) {
    const from = fetched(file(id)); if (!from) return null;
    let p = worn.get(id);
    if (!p) { const suit = OUTFITS.some(o => o.id === id), hair = id.startsWith('cut-'); const part = suit ? 'dress' : hair ? 'hair' : id; p = life.body.fit(from.meshes.get(part), {}, {folds: from.folds, name: 'Worn ' + id, coarse: from.meshes.get(part + '_1')}); p.from = from; worn.set(id, p); novel = true; }
    if (id.startsWith('cut-')) return p;
    const info = [...OUTFITS, ...EXTRAS].find(o => o.id === (HOODS[id] ?? id)), colours = info.colours[colour]?.[1] ?? {}; if (p.colours !== colours) { p.colours = colours; p.material.recolour({...DEFAULTS, ...colours}); }
    return p;
  }
  /** Puts everything on at once. Until a new piece has come from the store, what was worn before stays on. */
  function dress(outfit = purse.data.wearing, list = purse.data.extras, cut = purse.data.cut ?? 'natural') {
    const body = life.body; if (!body) return false; asked = [outfit, list, cut];
    const [kind, colour] = outfit.split('.'), up = !hoodDown(purse.data, list), hooded = kind === 'nekopa';
    const parts = [kind === 'usual' ? body.dress : piece(kind, colour), cut === 'natural' ? body.hair : piece('cut-' + cut), ...list.map(key => piece(...key.split('.'))), ...hooded ? [piece(up ? 'nekohood' : 'nekodown', colour)] : []];
    if (parts.includes(null)) return false;
    asked = null; const on = new Set([body.head, ...parts]), has = id => list.some(k => k.startsWith(id));
    for (const p of body.pieces) p.visible = on.has(p);
    const [low, back] = COLLARS[has('scarf') ? 'scarf' : hooded && up ? 'up' : kind] ?? [0, 0];
    body.person.hat.value.set(has('beret') ? 1 : hooded && up ? 2 : 0, low, back, 0);
    body.hairs.clear(); body.hairs.add(parts[1]); body.hanging.clear(); for (const id of ['beret', 'nekohood']) if (on.has(worn.get(id))) body.hanging.add(worn.get(id));
    if (novel) { novel = false; makeUp(painted ?? undefined); }
    act.wide = hooded ? .10 : /down|duffle|trench/.test(kind) ? .05 : 0; act.quiet = hooded && up || has('scarf'); shown = outfit;
    // Pictures and points of clothes not worn for a while leave the graphics memory; they come back from the browser's own when needed.
    if (kind !== 'usual') { const k = recent.indexOf(kind); if (k >= 0) recent.splice(k, 1); recent.push(kind); while (recent.length > KEEP) { const p = worn.get(recent.shift()); p?.from.folds?.dispose(); p?.mesh.geometry.dispose(); } }
    return true;
  }
  /** Puts the hood up (clearing the head for it) or lets it down. */
  function hood(up) { const {data} = purse; data.hoodDown = !up; if (up) data.extras = data.extras.filter(k => slot(k) !== 'head'); }
  const named = key => { const [id, k] = key.split('.'), o = [...OUTFITS, ...EXTRAS].find(o => o.id === id); return o ? `${o.name}（${o.colours[k][0]}）` : 'いつもの服'; };
  const chip = p => `linear-gradient(135deg, ${hex(p.top ?? p.accent ?? p.metal)} 0 52%, ${hex(p.low ?? p.trim ?? p.accent ?? p.metal)} 52% 82%, ${hex(p.accent ?? p.trim ?? 0xffffff)} 82%)`;

  // -- Make-up -------------------------------------------------------------------------
  function face() {
    if (faces || !life.body) return faces;
    const image = life.body.bareSkins().image; if (!(image?.width > 64)) return null;
    const s = 1024, canvas = document.createElement('canvas'); canvas.width = canvas.height = s;
    const t = new T.CanvasTexture(canvas); Object.assign(t, {flipY: false, colorSpace: T.SRGBColorSpace, anisotropy: 4});
    return faces = {s, base: image, texture: t, g: canvas.getContext('2d')};
  }
  function makeUp(make = purse.data.make) {
    const {body} = life; if (!body) return; painted = make;
    const f = face(), done = Boolean(f && (make.lips || make.cheeks || make.lids));
    if (done) { paintFace(f.g, f.base, make, f.s, body.marks); f.texture.needsUpdate = true; }
    body.skins.value = done ? f.texture : body.bareSkins(); body.person.place.value.set(...done ? [0, 0, 1, 1] : FACES.young);
    const {skin, hair, mid, gleam, tips, iris, iris2} = dyed(make); for (const p of body.pieces) p.material.recolour({skin, hair, mid, gleam, tips, iris, iris2});
  }

  // -- Scenes --------------------------------------------------------------------------
  const phone = () => innerWidth < 700, wait = life.wait;
  const spin = async () => { foley.cloth(); turning = Math.PI * 2; await wait(.05); };
  /** The camera for looking somebody up and down. `keep` holds them clear of the sheet, wherever it lies. */
  const whole = yaw => ({...life.frame(state.x, state.y, state.z, yaw, {turn: -.42, far: phone() ? 4.4 : 3.1, high: 1.28, to: .86, fov: 40}), keep: {at: [state.x, state.y + .84, state.z], w: .85, h: 1.78}});
  const close = yaw => { const low = life.seated ? .34 : 0; return {...life.frame(state.x, state.y, state.z, yaw, {turn: -.30, far: phone() ? 1.25 : .98, high: 1.56 - low, to: 1.5 - low, fov: 30}), keep: {at: () => life.myHead(), w: .34, h: .40}}; };

  async function clothes({title = '丸北百貨店 婦人服', sub = '着てみてから、ゆっくりどうぞ', at = null} = {}) {
    if (at) { Object.assign(state, {x: at.x, z: at.z, y: at.y}); host.facing = at.yaw; }
    const {data} = purse; let trying = data.wearing, list = [...data.extras]; const turn = life.shotYaw = host.facing; life.shot = whole(turn); act.act = undefined;
    const items = (kinds, extra) => kinds.flatMap(o => o.colours.map(([name, p], k) => { const id = `${o.id}.${k}`, own = data.clothes.includes(id); return {id, extra, name: o.name, sub: name, about: o.about, price: o.price, art: chip(p), glyph: 'dress', owned: own ? (id === data.wearing || data.extras.includes(id) ? '着用中' : '持っている') : undefined}; }));
    const usual = {id: 'usual', name: 'いつもの服', sub: '生成りのコート', about: 'ここへ来たときの服。長い旅で、体になじんでいる。', art: chip(USUAL), get owned() { return data.wearing === 'usual' ? '着用中' : '持っている'; }};
    await ui.counter({title, sub, cols: 3, peek: true, leave: '終わる', hint: '選ぶと、その場で着てみられます。',
      tabs: [...new Set(OUTFITS.map(o => o.shelf))].map(name => ({name, items: () => items(OUTFITS.filter(o => o.shelf === name))})).concat({name: '小物', items: () => items(EXTRAS, true)}, {name: 'いつもの', items: () => [usual, ...items(OUTFITS.filter(o => o.colours.some((c, k) => data.clothes.includes(`${o.id}.${k}`)))).filter(i => i.owned)]}),
      preview(it) { if (it.extra) list = list.includes(it.id) ? list.filter(i => i !== it.id) : [...list.filter(i => slot(i) !== slot(it.id)), it.id]; else trying = it.id; dress(trying, list); spin(); },
      act: it => data.clothes.includes(it.id) ? it.extra ? (data.extras.includes(it.id) ? 'はずす' : '身につける') : it.id === data.wearing ? (it.id.startsWith('nekopa.') ? (hoodDown(data) ? 'フードをかぶる' : 'フードをおろす') : '') : 'これを着て帰る' : purse.can(it.price) ? `買う ${yen(it.price)}` : '',
      async choose(it) {
        if (!data.clothes.includes(it.id)) { if (!purse.spend(it.price)) { ui.flash('お金が足りない', '街の人に「バイトない?」と聞けば、すぐ稼げます。'); return true; } data.clothes.push(it.id); foley.coin(); life.env().note(`${title}で「${named(it.id)}」を買った。`, '服'); ui.flash('買いもの', named(it.id), it.id); }
        if (it.extra) { const on = data.extras.includes(it.id) && list.includes(it.id) === false; data.extras = data.extras.filter(i => slot(i) !== slot(it.id)); if (!on && !(data.extras.includes(it.id))) data.extras.push(it.id); list = [...data.extras]; }
        else if (it.id === data.wearing && it.id.startsWith('nekopa.')) { hood(hoodDown(data)); list = [...data.extras]; }
        else data.wearing = trying = it.id;
        purse.save(); dress(); foley.good(); return true;
      }});
    dress(); life.shot = null;
  }
  async function beauty({title = '丸北ビューティー', sub = '白石 玲のカウンター'} = {}) {
    const {data} = purse; let trial = {...data.make}; life.shot = close(host.facing); makeUp();
    const items = part => [{id: part + ':', part, name: 'なし', sub: '素のまま', about: '何も足さない。それもひとつ。', art: 'repeating-linear-gradient(45deg,#dfe4e8 0 4px,#aab4bd 4px 8px)', owned: data.make[part] ? '落とす' : '今の顔'}, ...COSMETICS[part].items.map(([id, name, price, c, about]) => { const key = `${part}:${id}`; return {id: key, part, key: id, name: name.replace(/^.*「(.*)」$/, '$1'), sub: name.split('「')[0], about: `${name}。${about}`, price, art: hex(c), owned: data.beauty.includes(key) ? (data.make[part] === id ? '使用中' : '持っている') : undefined}; })];
    await ui.counter({title, sub, cols: 3, peek: true, leave: '終わる', hint: '選ぶと、鏡の中の顔で試せます。',
      tabs: Object.entries(COSMETICS).map(([part, {name}]) => ({name, items: () => items(part)})),
      preview(it) { trial = {...data.make, [it.part]: it.key}; foley.cloth(); makeUp(trial); },
      act: it => !it.key ? (data.make[it.part] ? '落とす' : '') : data.beauty.includes(it.id) ? (data.make[it.part] === it.key ? '' : 'つける') : purse.can(it.price) ? `買ってつける ${yen(it.price)}` : '',
      async choose(it) {
        if (!it.key) delete data.make[it.part];
        else { if (!data.beauty.includes(it.id)) { if (!purse.spend(it.price)) return true; data.beauty.push(it.id); foley.coin(); life.env().note(`${title}で「${it.name}」を買った。`, 'お化粧'); } data.make[it.part] = it.key; ui.flash('メイク', it.sub + '「' + it.name + '」', it.id); }
        purse.save(); makeUp(); foley.good(); return true;
      }});
    makeUp(); life.shot = null;
  }

  // -- Meals in the big dining hall, sitting down -------------------------------------------
  const MENU = [['lunch', 'お子様ランチ', 980, '旗つきのチキンライス、えびフライ、プリンまで。何歳でも頼んでいい。', 'plate'], ['omu', 'ふわとろオムライス', 1080, 'スプーンを入れると、とろり。', 'omelette'], ['napo', '鉄板ナポリタン', 960, 'じゅうじゅう。ふちの卵がごちそう。', 'pasta'], ['soda', 'クリームソーダ', 680, '緑の泡の上に、雪みたいなアイス。', 'soda'], ['pudding', '固めのプリン', 520, 'カラメルはほろ苦い。', 'pudding'], ['parfait', '雪山パフェ', 1180, '羊蹄山のかたち。頂上から食べるのが作法。', 'parfait']];
  let dish = null;
  function serve(kind) {
    const g = new T.Group(), add = (geo, col, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({color: col, roughness: .42, ...o})); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
    const ball = new T.SphereGeometry(1, 32, 20), turn = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 48), plate = () => add(turn([[0, .006], [.075, .006], [.10, .014], [.125, .024], [.128, .027], [.10, .019], [.07, .011], [0, .010]]), 0xfaf7f0, 0, 0, 0, 1, 1, 1, {side: T.DoubleSide, roughness: .2});
    if (kind === 'soda') { add(turn([[0, .004], [.034, .004], [.036, .012], [.010, .02], [.010, .05], [.034, .08], [.042, .17], [.040, .17], [.032, .084], [0, .07]]), 0xdff4f0, 0, 0, 0, 1, 1, 1, {transparent: true, opacity: .35, side: T.DoubleSide, roughness: .05}); add(turn([[0, .074], [.031, .084], [.0385, .15], [0, .15]]), 0x3fc98a, 0, 0, 0, 1, 1, 1, {transparent: true, opacity: .86, emissive: 0x0f5a38}); add(ball, 0xfdf6e4, 0, .165, 0, .032, .028, .032, {roughness: .8}); add(ball, 0xb51f2c, .012, .196, .006, .009, .009, .009, {roughness: .15}); add(new T.CylinderGeometry(.003, .003, .16, 12), 0xf0f0f0, -.02, .20, 0).rotation.z = .2; }
    else if (kind === 'pudding' || kind === 'parfait') { if (kind === 'pudding') { plate(); add(turn([[0, .062], [.030, .062], [.036, .058], [.046, .012], [0, .012]]), 0xf0c95e, 0, 0, 0, 1, 1, 1, {roughness: .3}); add(turn([[0, .066], [.028, .066], [.035, .060], [.040, .040], [.036, .050], [0, .060]]), 0x5a2812, 0, 0, 0, 1, 1, 1, {roughness: .12}); add(ball, 0xfffaf0, 0, .074, 0, .014, .010, .014); add(ball, 0xb51f2c, 0, .088, 0, .008, .008, .008, {roughness: .15}); }
      else { add(turn([[0, .004], [.036, .004], [.010, .016], [.010, .04], [.040, .07], [.058, .15], [.056, .15], [.038, .074], [0, .06]]), 0xeaf4f6, 0, 0, 0, 1, 1, 1, {transparent: true, opacity: .32, side: T.DoubleSide, roughness: .05}); for (const [y, r, c] of [[.075, .036, 0x8a3a5c], [.10, .044, 0xfaf0dc], [.125, .049, 0xd9a24a]]) add(new T.CylinderGeometry(r * 1.08, r, .024, 48), c, 0, y, 0); add(turn([[.056, .145], [.050, .17], [.030, .20], [.014, .232], [0, .24]]), 0xfbfaf6, 0, 0, 0, 1, 1, 1, {roughness: .9}); for (let k = 0; k < 7; k++) { const a = k * .9; add(ball, 0x6a2f58, Math.sin(a) * .044, .165, Math.cos(a) * .044, .0075, .0075, .0075, {roughness: .2}); } } }
    else { plate(); if (kind === 'pasta') { for (let k = 0; k < 60; k++) { const a = k * 2.4, r = .012 + (k % 9) * .006; const t = add(new T.TorusGeometry(.024 + (k % 5) * .005, .0021, 8, 28), k % 3 ? 0xd9692c : 0xe58a3c, Math.sin(a) * r, .020 + (k % 7) * .0045, Math.cos(a) * r); t.rotation.set(1.57 + Math.sin(k) * .5, Math.cos(k * 1.7) * .5, k); } for (let k = 0; k < 9; k++) add(ball, k % 3 ? 0x4a8a3a : 0xb5453a, Math.sin(k * 2.1) * .038, .052, Math.cos(k * 2.1) * .038, .008, .004, .012); }
      else { const lunch = kind === 'plate', x = lunch ? -.03 : 0, size = lunch ? .6 : 1; add(ball, 0xf3c33c, x, .018, 0, .072 * size, .036 * size, .044 * size, {roughness: .36}); add(ball, 0xb4231c, x, .018 + .033 * size, .006, .046 * size, .008, .014 * size, {roughness: .2});
        add(new T.CylinderGeometry(.0014, .0014, .06, 8), 0xe8dcc0, x, .075, 0); add(new T.PlaneGeometry(.034, .022), 0x2b5fae, x + .018, .095, 0, 1, 1, 1, {side: T.DoubleSide}); for (let k = 0; k < 7; k++) add(ball, k % 2 ? 0x5a9a3c : 0x74b04c, .072 + (k % 3) * .012, .022 + (k % 2) * .007, -.035 + k * .010, .014, .009, .012, {roughness: .7}); add(ball, 0xc8322a, .082, .032, .035, .011, .011, .011, {roughness: .12});
        if (lunch) { add(new T.CapsuleGeometry(.012, .055, 8, 24), 0xc98a3c, .032, .026, .03, 1, 1, 1, {roughness: .95}).rotation.set(1.57, 0, .7); add(ball, 0x7a4526, .02, .024, -.045, .024, .014, .020, {roughness: .5}); } } }
    g.add(Object.assign(new T.HemisphereLight(0xfff4e0, 0x8a7a68, 1.6))); return g;
  }
  async function meal() {
    const pickd = await ui.counter({title: '丸北 大食堂', sub: 'お好きな席へどうぞ', leave: 'また今度', tabs: [{name: '', items: () => MENU.map(([id, name, price, about]) => ({id, pic: 'meal.' + id, name, price, about, off: !purse.can(price)}))}], hint: '注文すると、窓ぎわの席へ案内されます。', act: () => '注文する', choose: async it => { purse.spend(it.price); foley.coin(); return false; }});
    const m = MENU.find(q => q[0] === pickd); if (!m) return;
    await ui.fade(true); const x = STORE.x - 5.2 - .45, z = STORE.z + 23.0 - .70, y = STORE.floors[2], back = {x: state.x, z: state.z, yaw: host.facing};
    life.sit({x, y, z, yaw: Math.PI, drop: .41, out: .5}); dish = serve(m[4]); dish.position.set(x, y + .757, z + .50); host.scene.add(dish);
    life.shot = {from: [x - 1.05, y + 1.42, z + 1.25], to: [x - .06, y + .98, z + .1], fov: 38, cut: true, keep: {at: [x, y + .98, z + .2], w: .8, h: .75}}; await wait(.2); await ui.fade(false); await wait(.6);
    await ui.talk({name: '給仕さん', role: '丸北 大食堂', lines: [`お待たせしました、${m[1]}です。ごゆっくりどうぞ。`]});
    life.meal?.cutlery(m[4] === 'pasta' ? 'fork' : 'spoon'); act.hold = 'spoon'; act.act = 'eat'; for (let k = 0; k < 4; k++) { await wait(.9); foley.sip?.(); dish.scale.y = 1 - k * .16; } act.act = undefined; await wait(.25); life.meal?.away();
    await ui.talk({name: 'わたし', lines: [m[3], '…ごちそうさまでした。']}); life.env().note(`丸北の大食堂で「${m[1]}」を食べた。`, '食べもの');
    await ui.fade(true); host.scene.remove(dish); dish.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); dish = null; life.rise(); Object.assign(state, {x: back.x, z: back.z, y}); host.facing = back.yaw; life.shot = null; await wait(.2); await ui.fade(false);
  }

  // -- Where it happens --------------------------------------------------------------------
  const {beauty: stool, mirror} = STORE, nearBy = (s, p, r) => { const d = Math.hypot(s.x - p.x, s.z - p.z); return d < r && Math.abs(s.y - p.y) < .8 ? d + .02 : 0; };
  const sitDown = () => life.run(async () => { life.sit({x: stool.x, y: stool.y, z: stool.z - .29, yaw: 0, drop: .42, out: -.95}); await wait(.5); await beauty(); life.rise(); });
  providers.push(
    s => { const d = !life.seated && nearBy(s, stool, 1.5); return d ? {label: '鏡の前に座ってメイクする', near: d * .5, run: sitDown} : null; },
    s => { const d = !life.seated && nearBy(s, mirror, 2.2); return d ? {label: '鏡の前で着替える', near: d * .6, run: () => life.run(() => clothes({at: mirror}))} : null; });
  extras.push({
    trade(q) {
      if (q.trade === 'fitting' || ['fashion', 'outdoor', 'shoes'].includes(q.trade)) return () => clothes({title: q.shop ?? '洋服', at: q.trade === 'fitting' ? mirror : null});
      if (q.trade === 'cosmetic') return () => beauty({title: q.shop ?? '化粧品', sub: '色を試せます'});
      if (q.trade === 'hall') return () => meal();
      return null;
    },
    async spoken(who) {
      if (who.id !== 'shiraishi') return;
      const k = await ui.talk({name: who.name, role: who.role, lines: ['お掛けになりますか? 鏡をご用意しますね。'], choices: ['メイクをお願いする', '今日は見るだけ']});
      if (k === 0) { life.shot = null; life.sit({x: stool.x, y: stool.y, z: stool.z - .29, yaw: 0, drop: .42, out: -.95}); await wait(.4); await beauty(); life.rise(); await ui.talk({name: who.name, role: who.role, lines: [Object.keys(purse.data.make).length ? 'とてもお似合いです。外の光でも、ぜひ見てくださいね。' : 'またいつでも、お立ち寄りください。']}); }
    },
    update(dt) {
      if (turning > 0) { const a = Math.min(turning, dt * 5.4); turning -= a; host.facing += a; }
    },
    leave() { if (dish) { host.scene.remove(dish); dish = null; } }
  });
  pages.splice(1, 0, {name: 'おしゃれ', glyph: 'dress', stage: true, draw(s) {
    const {data} = purse, small = data.clothes.filter(c => EXTRAS.some(x => x.id === c.split('.')[0]));
    const redraw = () => { const top = s.scrollTop; s.replaceChildren(); this.draw(s); s.scrollTop = top; }, change = f => () => { f(); purse.save(); dress(); makeUp(); foley.cloth(); redraw(); };
    const shelf = (name, cards) => { if (cards.length) s.append(el('h3', {textContent: name}), el('div', {className: 'shelf'}, ...cards.map(([it, on, f], n) => { const b = ui.card({owned: '', ...it, mark: on ? '着用中' : ''}, n); b.setAttribute('aria-pressed', String(on)); b.onclick = change(f); return b; }))); };
    const cloth = (c, on, f) => { const [id, k] = c.split('.'), o = [...OUTFITS, ...EXTRAS].find(o => o.id === id); return [o ? {id: c, name: o.name, sub: o.colours[k][0], price: o.price, art: chip(o.colours[k][1])} : {id: 'usual', name: 'いつもの服', price: 1000, art: chip(USUAL)}, on, f]; };
    shelf('服', data.clothes.filter(c => !small.includes(c)).map(c => cloth(c, c === data.wearing, () => { data.wearing = c; })));
    if (data.wearing.startsWith('nekopa.')) s.append(el('p', {style: 'margin-top:12px'}, el('button', {className: 'b2', onclick: change(() => hood(hoodDown(data)))}, hoodDown(data) ? 'フードをかぶる' : 'フードをおろす')));
    shelf('小物', small.map(c => cloth(c, data.extras.includes(c), () => { const on = data.extras.includes(c); data.extras = data.extras.filter(i => slot(i) !== slot(c)); if (!on) data.extras.push(c); })));
    if (data.cuts?.length) shelf('髪型', STYLES.filter(([id]) => id === 'natural' || data.cuts.includes(id)).map(([id, name]) => [{id: 'cut:' + id, name, price: 1000, glyph: 'scissors'}, (data.cut ?? 'natural') === id, () => { data.cut = id; }]));
    for (const [part, {name, items}] of Object.entries(COSMETICS)) shelf(name, items.filter(i => data.beauty.includes(`${part}:${i[0]}`)).map(i => [{id: `${part}:${i[0]}`, name: i[1].replace(/^.*「(.*)」$/, '$1'), price: i[2], art: hex(i[3])}, data.make[part] === i[0], () => { if (data.make[part] === i[0]) delete data.make[part]; else data.make[part] = i[0]; }]));
    if (data.clothes.length < 2 && !data.beauty.length) s.append(el('p', {style: 'margin-top:14px', textContent: '丸北百貨店（駅前通を南へ、大通公園の先の左手）で、服や化粧品を選べる。'}));
  }});
  host.district.animate.ready.then(b => { b.onSkin = () => makeUp(); dress(); makeUp(); });
  return life.wardrobe = {dress, makeUp, clothes, beauty, meal, get shown() { return shown; }, get waiting() { return Boolean(asked); }, named};
}

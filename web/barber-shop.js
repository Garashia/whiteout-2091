// 理髪店つむじ: a shopfront in the arcade one can walk through, two pump chairs before a long
// glass, and the striped pole turning beside the door. Barber and hairdos: barber.js.
import {createKit} from './kit.js';
import {wordmark} from './shops.js';
import {BARBER} from './barber-plan.js';

const PI = Math.PI;
const WOOD = 0x5a3a28, OAK = 0x7a5436, CREAM = 0xeae2d0, BRASS = 0xc9a45c, TEAL = 0x2d6a70, CHROME = 0xd8dde2, GLASS = 0xbfe0ea;

/** A print of hairstyles for the wall. */
const poster = (title, look) => Object.assign((g, w, h) => {
  g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6f2c27'; g.lineWidth = w * .03; g.strokeRect(w * .05, h * .035, w * .9, h * .93);
  const cx = w / 2, cy = h * .46, r = w * .2;
  g.fillStyle = '#2b3350'; g.beginPath(); g.ellipse(cx, cy - r * .1, r * 1.32, r * (look === 'long' ? 1.9 : 1.4), 0, 0, PI * 2); g.fill();
  if (look === 'twin') for (const m of [-1, 1]) { g.beginPath(); g.ellipse(cx + m * r * 1.55, cy + r * .6, r * .42, r * 1.3, -m * .25, 0, PI * 2); g.fill(); }
  g.fillStyle = '#f4d3bc'; g.beginPath(); g.ellipse(cx, cy + r * .12, r * .92, r * 1.08, 0, 0, PI * 2); g.fill();
  g.fillStyle = '#2b3350'; g.beginPath(); g.ellipse(cx, cy - r * .72, r * 1.0, r * .55, 0, 0, PI * 2); g.fill();
  g.fillStyle = '#6f2c27'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * .09}px serif`; g.fillText(title, cx, h * .86);
}, {key: 'hair-poster|' + look});
const clock = Object.assign((g, w, h) => {
  const c = w / 2; g.fillStyle = '#5a3a28'; g.beginPath(); g.arc(c, c, c, 0, PI * 2); g.fill(); g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(c, c, c * .86, 0, PI * 2); g.fill();
  g.strokeStyle = '#2a2622'; for (let k = 0; k < 12; k++) { const a = k * PI / 6; g.lineWidth = w * (k % 3 ? .012 : .026); g.beginPath(); g.moveTo(c + Math.sin(a) * c * .68, c - Math.cos(a) * c * .68); g.lineTo(c + Math.sin(a) * c * .8, c - Math.cos(a) * c * .8); g.stroke(); }
  for (const [a, len, wide] of [[-1.05, .46, .045], [1.05, .66, .028]]) { g.lineWidth = w * wide; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * c * len, c - Math.cos(a) * c * len); g.stroke(); }
}, {key: 'tsumuji-clock'});

/** The turning sign: a striped drum inside a glass one. Returns what turns it. */
function pole(T, group, x, y, z) {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 256;
  const g = canvas.getContext('2d'); g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 128, 256);
  for (let k = -2; k < 5; k++) for (const [at, col] of [[0, '#c0282e'], [64, '#2452a8']]) {
    const top = k * 128 + at; g.fillStyle = col; g.beginPath(); g.moveTo(0, top); g.lineTo(128, top - 128); g.lineTo(128, top - 98); g.lineTo(0, top + 30); g.fill();
  }
  const map = new T.CanvasTexture(canvas); Object.assign(map, {wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, colorSpace: T.SRGBColorSpace, anisotropy: 8});
  const drum = new T.Mesh(new T.CylinderGeometry(.085, .085, .86, 40, 1, true), new T.MeshBasicMaterial({map}));
  const shell = new T.Mesh(new T.CylinderGeometry(.108, .108, .88, 40, 1, true), new T.MeshBasicMaterial({color: 0xd6efff, transparent: true, opacity: .14, depthWrite: false}));
  const shine = new T.Mesh(new T.CylinderGeometry(.1095, .1095, .84, 8, 1, true, 3.5, .28), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .28, depthWrite: false}));
  for (const m of [drum, shell, shine]) { m.position.set(x, y, z); m.name = 'barber pole'; group.add(m); }
  return time => { map.offset.x = (time * .16) % 1; };
}

export function buildBarber(plan) {
  const kit = createKit(plan), {place, put, hit, post, prop, sign, finish} = kit;
  const {x: X, z: Z, w, deep: D, high: H} = BARBER, W = w / 2;
  place(X, Z, '理髪店 つむじ', {near: 70, far: 500, rooms: 70, centre: [X, Z + D / 2]});

  // -- The front, facing the arcade ------------------------------------------------
  for (const m of [-1, 1]) {
    put(m * (W - .14), 1.95, -.12, .28, 3.9, .34, WOOD, 'plank'); put(m * .92, 1.5, -.1, .2, 3.0, .26, WOOD, 'plank');
    const c = m * 2.62;
    put(c, .36, -.04, 3.2, .72, .16, TEAL, 'enamel'); put(c, .745, -.08, 3.26, .05, .26, 0xd9d2c4, 'granite');
    for (let k = 1; k < 10; k++) put(c - 1.6 + k * .32, .36, -.125, .012, .70, .012, 0x1d474c, 'detail');
    put(c, .36, -.125, 3.2, .012, .012, 0x1d474c, 'detail');
    put(c, 1.66, -.02, 3.2, 1.78, .02, GLASS, 'pane');
    for (const k of [-1.6, -.53, .53, 1.6]) put(c + k, 1.66, -.04, .055, 1.78, .06, BRASS, 'brass');
    put(c, 2.58, -.05, 3.2, .09, .1, WOOD, 'plank'); put(c, 2.82, -.02, 3.2, .40, .02, GLASS, 'pane'); put(c, 3.05, -.05, 3.2, .08, .1, WOOD, 'plank');
    hit(c, 1.6, 0, 3.46, 3.2, .2); hit(m * 4.36, 1.6, 0, .28, 3.2, .34); hit(m * .91, 1.5, 0, .2, 3, .2);
  }
  put(0, 2.6, -.05, 1.64, .12, .14, WOOD, 'plank'); put(0, 2.83, -.02, 1.64, .34, .02, GLASS, 'pane');
  // The door stands open, swung into the room.
  put(-.77, 1.25, .76, .035, 2.45, 1.42, GLASS, 'pane');
  for (const [y, h] of [[.13, .22], [2.44, .08], [1.02, .06]]) put(-.77, y, .76, .06, h, 1.46, WOOD, 'plank');
  for (const v of [.06, 1.46]) put(-.77, 1.25, v, .06, 2.46, .08, WOOD, 'plank');
  put(-.72, 1.05, 1.32, .04, .28, .04, BRASS, 'brass');
  put(0, 3.47, -.1, w - .5, .76, .12, 0x1e2a33, 'plank'); put(0, 3.86, -.18, w - .3, .06, .3, BRASS, 'brass');
  sign(0, 3.47, -.17, 5.6, .68, PI, wordmark('理髪店 つむじ', 'BARBER TSUMUJI', '#1e2a33', '#f4e9cf', 0, true), {bright: 1.3, near: 140});
  sign(2.62, 2.30, -.07, 2.0, .34, PI, wordmark('カット・結い髪・カラー', 'CUT · SET · COLOR', '#f4e9cf', '#6f2c27', 2), {bright: 1.1, near: 60});
  for (let k = 0; k < 18; k++) put(-W + .25 + k * .5, 3.02, -.42, .5, .035, .66, k % 2 ? 0xa83a32 : 0xf2ead8, 'cloth', 'box', 0, -.32);
  for (let k = 0; k < 18; k++) put(-W + .25 + k * .5, 2.83, -.73, .5, .17, .02, k % 2 ? 0xa83a32 : 0xf2ead8, 'cloth');
  // The pole's steelwork; the turning part is made above.
  const px = -1.16, pz = -.34;
  put(px + .1, 2.2, pz + .12, .05, .05, .3, CHROME, 'metal'); put(px + .1, 1.14, pz + .12, .05, .05, .3, CHROME, 'metal');
  for (const y of [1.18, 2.14]) { put(px, y, pz, .25, .07, .25, CHROME, 'metal', 'round'); put(px, y + (y > 1.5 ? .08 : -.08), pz, .2, .09, .2, CHROME, 'metal', 'round'); }
  put(px, 2.3, pz, .17, .15, .17, CHROME, 'metal', 'ball'); put(px, 1.04, pz, .08, .08, .08, CHROME, 'metal', 'ball');
  put(px, 2.20, pz, .2, .05, .2, 0xffedc4, 'glow', 'round');
  hit(px, 1.6, pz, .26, 1.4, .26);
  prop('tree_pot', 3.95, 0, -.52, 0, {scale: .42, size: [.42, 1.2, .42]});

  // -- West wall, seen from the cross street ---------------------------------------
  put(-W - .07, .45, D / 2, .06, .9, D, 0x8d4f3a, 'brick'); put(-W - .07, (H + 2.5) / 2 + .2, D / 2, .06, H - 2.1, D, 0x8d4f3a, 'brick');
  put(-W - .07, 1.7, .5, .06, 1.6, 1.0, 0x8d4f3a, 'brick'); put(-W - .07, 1.7, 5.6, .06, 1.6, 2.4, 0x8d4f3a, 'brick');
  sign(-W - .12, 3.05, 2.7, 3.2, .55, -PI / 2, wordmark('理髪店 つむじ', 'BARBER', '#1e2a33', '#f4e9cf', 0, true), {bright: 1.3, near: 100});

  // -- Inside ----------------------------------------------------------------------
  for (let i = 0; i < 15; i++) for (let j = 0; j * .6 < D - .01; j++) {
    const len = Math.min(.6, D - j * .6);
    put(-W + .3 + i * .6, .006, j * .6 + len / 2, .6, .012, len, (i + j) % 2 ? 0x2f3236 : 0xe7e1d3, 'in-granite');
  }
  put(0, .016, .5, 1.4, .012, .72, 0x5a2a28, 'in-cloth');
  put(0, H / 2, D, w, H, .1, CREAM, 'in-plaster'); put(W - .05, H / 2, D / 2, .1, H, D, CREAM, 'in-plaster');
  put(-W + .05, .45, D / 2, .1, .9, D, CREAM, 'in-plaster'); put(-W + .05, (H + 2.5) / 2, D / 2, .1, H - 2.5, D, CREAM, 'in-plaster');
  put(-W + .05, 1.7, .5, .1, 1.6, 1.0, CREAM, 'in-plaster'); put(-W + .05, 1.7, 5.6, .1, 1.6, 2.4, CREAM, 'in-plaster');
  put(-W + .02, 1.7, 2.7, .02, 1.6, 3.4, GLASS, 'pane');
  for (const v of [1.0, 2.13, 3.27, 4.4]) put(-W + .04, 1.7, v, .06, 1.6, .055, WOOD, 'in-plank');
  for (const y of [.9, 2.5]) put(-W + .06, y, 2.7, .14, .06, 3.46, WOOD, 'in-plank');
  hit(-W, 1.7, D / 2, .14, 3.4, D); hit(W, 1.7, D / 2, .14, 3.4, D); hit(0, 1.7, D + .02, w, 3.4, .12);
  put(0, .45, D - .07, w - .2, .9, .03, OAK, 'in-plank'); put(W - .12, .5, D / 2, .03, 1.0, D - .2, OAK, 'in-plank');
  for (const y of [1.0, 3.4]) put(W - .12, y, D / 2, .06, .05, D - .2, WOOD, 'in-plank');
  put(0, H + .05, D / 2, w, .1, D, 0xf1ecdf, 'in-plaster');
  for (const v of [1.9, 4.5]) { put(0, H - .03, v, 3.8, .05, .42, WOOD, 'in-plank'); put(0, H - .065, v, 3.6, .02, .30, 0xfff3da, 'in-glow'); }

  // One long glass in a brass frame, and lamps over it.
  const g = BARBER.glass, gz = D - .09, top = g.y + g.h / 2, low = g.y - g.h / 2;
  for (const y of [low - .03, top + .03]) put(0, y, gz, g.w + .12, .06, .04, BRASS, 'brass');
  for (const x of [-g.w / 2 - .03, 0, g.w / 2 + .03]) put(x, g.y, gz, .06, g.h + .06, .04, BRASS, 'brass');
  for (const x of [-2.9, -1.2, 1.2, 2.9]) { put(x, top + .22, D - .14, .05, .05, .16, BRASS, 'brass'); put(x, top + .22, D - .24, .15, .15, .15, 0xffe7bb, 'in-glow', 'ball'); }
  sign(0, 2.86, D - .07, .56, .56, PI, clock, {near: 40});

  for (const c of BARBER.chairs) { prop('barber_chair', c.x - X, 0, c.z - Z, 0, {inside: true}); hit(c.x - X, .55, c.z - Z, .74, 1.1, .8); }
  for (const x of [-2.05, 2.05]) { prop('barber_vanity', x, 0, D - .29, PI, {inside: true}); hit(x, .55, D - .29, 2.46, 1.1, .46); }
  prop('barber_basin', 0, 0, D - .31, PI, {inside: true}); hit(0, .55, D - .31, .68, 1.1, .5);
  prop('towel_steamer', W - .5, 0, 5.2, -PI / 2, {inside: true}); hit(W - .5, .6, 5.2, .42, 1.2, .48);
  // A bench under the west window, a table of magazines, and a plant.
  prop('sofa', -W + .55, 0, 2.7, PI / 2, {inside: true}); hit(-W + .55, .45, 2.7, .85, .9, 1.95);
  put(-2.85, .40, 2.7, .52, .045, .92, WOOD, 'in-plank'); for (const a of [-.2, .2]) for (const b of [-.4, .4]) put(-2.85 + a, .19, 2.7 + b, .04, .38, .04, BRASS, 'brass');
  [[0x2f6b73, -.22, .12], [0xa83a32, .06, -.2], [0xe2c46a, .26, .25]].forEach(([col, v, turn], k) => put(-2.85, .428 + k * .004, 2.7 + v, .22, .012, .30, col, 'in-enamel', 'box', turn));
  hit(-2.85, .25, 2.7, .54, .5, .94);
  prop('tree_pot', -W + .5, 0, 5.9, 0, {scale: .55, inside: true}); hit(-W + .5, .6, 5.9, .5, 1.2, .5);
  // Coat pegs with a cape on them, shelves of bottles, the till and pictures.
  put(W - .14, 1.72, 1.1, .06, .08, 1.0, WOOD, 'in-plank'); for (let k = 0; k < 4; k++) put(W - .2, 1.69, .72 + k * .26, .09, .03, .03, BRASS, 'brass');
  put(W - .22, 1.28, 1.24, .08, .80, .46, 0xf2efe8, 'in-cloth'); put(W - .23, 1.28, 1.02, .085, .80, .06, 0x2d6a70, 'in-cloth');
  for (const y of [1.45, 1.85]) put(W - .22, y, 2.9, .26, .028, 1.7, GLASS, 'pane');
  for (const [y, n] of [[1.47, 9], [1.87, 8]]) for (let k = 0; k < n; k++) {
    const v = 2.18 + k * (1.45 / (n - 1)), col = [0x2f6b73, 0xc9a25a, 0x8a3b2c, 0x39465e, 0xe9e2d4][(k * 3 + (y > 1.6 ? 1 : 0)) % 5], tall = .16 + (k % 3) * .035;
    put(W - .2, y + tall / 2, v, .085, tall, .085, col, 'in-enamel', 'round'); put(W - .2, y + tall + .025, v, .04, .05, .04, CHROME, 'metal', 'round');
  }
  put(W - .65, .52, 1.9, .5, 1.04, .9, WOOD, 'in-plank'); put(W - .65, 1.06, 1.9, .58, .045, .98, 0xe9e4da, 'granite'); hit(W - .65, .55, 1.9, .55, 1.1, .95);
  put(W - .65, 1.16, 2.1, .26, .16, .3, 0x2a2f36, 'in-enamel'); put(W - .72, 1.28, 2.1, .08, .09, .22, 0x2a2f36, 'in-enamel', 'box', 0, 0, .35); put(W - .755, 1.29, 2.1, .01, .05, .16, 0x7ef6ff, 'in-glow', 'box', 0, 0, .35);
  [['ボブ', 'bob', 4.05], ['ロング', 'long', 5.0 - .2], ['ふたつ結び', 'twin', 5.75]].forEach(([title, look, v]) => { if (v < D - .5) sign(W - .11, 2.2, v - .2, .64, .9, -PI / 2, poster(title, look), {near: 40}); });
  sign(-W + .11, 2.95, 5.6, 1.7, .36, PI / 2, wordmark('前髪だけでも、どうぞ', '1丁目のつむじ', '#efe6d2', '#6f2c27', 2), {near: 30});

  post(.15, .012, 4.95, PI / 2, {id: 'barber.owner', trade: 'barber', shop: '理髪店 つむじ', name: '店主', greets: true, figure: 'shopkeeper', line: '寒かったでしょう。まず座ってよ。'});

  const {T, group} = plan;
  if (!T) return;
  const turn = typeof document === 'undefined' ? null : pole(T, group, X + px, 1.66, Z + pz), tick = finish();
  return frame => { tick(frame); turn?.(frame.time); };
}

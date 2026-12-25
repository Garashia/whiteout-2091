// Walk-in shop units for the station and its building. Every unit has a shell,
// a frontage, a ceiling with real fittings and stock laid out on walkable
// aisles. The tenants are invented; the furniture sizes are not.
const SIZE = {
  gondola: [1.85, 1.5, .95], wallshelf: [2.44, 2.3, .45], chiller: [2.42, 2.05, .86], till: [2.06, .96, .78], table_round: [.62, .73, .62],
  table_long: [1.8, .74, .72], sofa: [1.95, .8, .85], bench: [2.1, .72, 1.02], rail: [1.55, 1.5, .55], rail_coats: [1.82, 2, .42], torso: [.42, 1.6, .42],
  stack_table: [1.62, 1.1, .92], shoe_wall: [2.02, 2.1, .34], bag_shelf: [2.02, 2.1, .38], bookcase: [1.82, 2.15, .33], booktable: [1.8, .9, 1], cosmetic: [1.64, 1.1, .64],
  breads: [2, 1.1, .76], cakecase: [1.8, 1.2, .72], ramen_counter: [3, 1.1, .62], kitchen: [3, 2.4, .8], booth: [2.1, 1, 1.15], cone_sign: [.6, 1, .5], flowers: [2.1, .9, .85],
  planter: [1.22, 1.3, .48], tree_pot: [1, 3, 1], bins: [1.46, 1, .5], totem: [.88, 1.95, .38], locker: [1.05, 1.95, .6], vending: [1, 1.85, .76], atm: [1, 1.65, .7]
};
const HALF = Math.PI / 2;

/** Every bench set down so far, in world metres, for whoever wants to sit. */
export const BENCHES = new Map();
/** Furniture placed with its real footprint as hit volume. */
export const place = (kit, name, x, y, z, turn = 0, options = {}) => {
  // Back to back: two people on either side, looking away from each other.
  if (name === 'bench') for (const u of [-.52, .52]) for (const v of [-.33, .33]) {
    const c = Math.cos(turn), s = Math.sin(turn), bx = x + c * u + s * v, bz = z - s * u + c * v;
    BENCHES.set([bx, y, bz].map(n => n.toFixed(1)).join(), {x: bx, y, z: bz, yaw: turn + (v > 0 ? Math.PI : 0), drop: .37, out: .8});
  }
  return kit.prop(name, x, y, z, turn, {size: SIZE[name], ...options});
};

const GOTHIC = '"Hiragino Sans","Noto Sans JP","Yu Gothic",system-ui,sans-serif', MINCHO = '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho",serif';
/** Shop lettering. `look`: 0 Japanese first, 1 Latin first, 2 one centred line. */
export function wordmark(ja, en, bg, fg, look = 0, serif = false) {
  const css = c => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c, family = serif ? MINCHO : GOTHIC;
  const draw = (g, w, h) => {
    g.fillStyle = css(bg); g.fillRect(0, 0, w, h); g.fillStyle = css(fg); g.textBaseline = 'middle'; g.textAlign = 'center';
    const fit = (text, px, weight, room, spacing = 0) => {
      g.letterSpacing = spacing * px + 'px'; g.font = `${weight} ${px}px ${family}`;
      const size = g.measureText(text).width;
      if (size > room) { px *= room / size; g.letterSpacing = spacing * px + 'px'; g.font = `${weight} ${px}px ${family}`; }
      return Math.min(size, room);
    };
    if (look === 2) { fit(ja, h * .56, serif ? 600 : 700, w * .86, .12); g.fillText(ja, w / 2, h * .53); return; }
    const [big, small] = look === 1 ? [en, ja] : [ja, en];
    if (w / h > 5.4) {
      const a = fit(big, h * .56, serif ? 600 : 700, w * .52, look === 1 ? .10 : .06); g.fillText(big, w * .5 - w * .10, h * .53);
      fit(small, h * .24, 500, w * .20, .06); g.textAlign = 'left'; g.fillText(small, w * .5 - w * .10 + a / 2 + h * .35, h * .56);
    } else {
      fit(big, h * .46, serif ? 600 : 700, w * .86, look === 1 ? .10 : .06); g.fillText(big, w / 2, h * .42);
      fit(small, h * .17, 500, w * .8, .10); g.fillText(small, w / 2, h * .79);
    }
  };
  draw.key = ['mark', ja, en, css(bg), css(fg), look, serif].join('|');
  return draw;
}

// A poster: a colour field, one strong shape and two lines of type.
export function poster(ja, en, a, b, form = 0) {
  const css = c => '#' + c.toString(16).padStart(6, '0');
  const draw = (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, css(a)); sky.addColorStop(1, css(b)); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.save(); g.globalAlpha = .9;
    if (form === 0) for (let k = 0; k < 4; k++) { g.fillStyle = ['#f3f1ea', '#c9d6dc', '#8ea5b3', '#3c5260'][k]; g.beginPath(); g.moveTo(0, h * (.52 + k * .10)); for (let q = 0; q <= 12; q++) g.lineTo(w * q / 12, h * (.46 + k * .11 + .05 * Math.sin(q * 1.9 + k * 2.3) + .03 * Math.sin(q * 4.1 + k))); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }
    if (form === 1) for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? 'rgba(255,248,232,.85)' : 'rgba(40,46,52,.55)'; g.beginPath(); g.ellipse(w * (.2 + .3 * (k % 3)), h * (.34 + .16 * Math.floor(k / 3)), w * .12, w * .12, 0, 0, 7); g.fill(); }
    if (form === 2) { g.fillStyle = '#f7f0e2'; g.beginPath(); g.ellipse(w * .5, h * .50, w * .34, w * .34, 0, 0, 7); g.fill(); g.fillStyle = css(a); g.beginPath(); g.ellipse(w * .5, h * .50, w * .25, w * .25, 0, 0, 7); g.fill(); }
    g.restore(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `700 ${w * .115}px ${GOTHIC}`; g.fillText(ja, w * .08, h * .13, w * .84); g.font = `500 ${w * .055}px ${GOTHIC}`; g.fillText(en, w * .08, h * .185, w * .84);
    g.fillRect(w * .08, h * .93, w * .84, 1.5);
  };
  draw.key = ['poster', ja, en, a, b, form].join('|');
  return draw;
}

const WOOD = ['in-plank', 0xb98a5a], DARK = ['in-plank', 0x6e4c34], TILE = ['in-granite', 0xcfcac2], PALE = ['in-granite', 0xe2dfd8], CONCRETE = ['in-panel', 0x9d9b96], RUG = ['in-cloth', 0x7b7f80];
const TYPES = {
  fashion: {floor: WOOD, wall: 0xeae6de, front: 'glass'}, outdoor: {floor: CONCRETE, wall: 0x8f8a7e, front: 'open', dark: true}, shoes: {floor: RUG, wall: 0xe6e0d6, front: 'open'},
  bags: {floor: PALE, wall: 0xded5c8, front: 'glass'}, cosmetic: {floor: PALE, wall: 0xf1ebe6, front: 'open'}, books: {floor: WOOD, wall: 0xe9e3d6, front: 'open'},
  goods: {floor: WOOD, wall: 0xeae5da, front: 'open'}, market: {floor: PALE, wall: 0xeeece6, front: 'open'}, gift: {floor: TILE, wall: 0xece4d4, front: 'open'},
  bakery: {floor: DARK, wall: 0xe6d9c4, front: 'glass'}, sweets: {floor: PALE, wall: 0xefe7dc, front: 'open'}, cafe: {floor: DARK, wall: 0xd9cdbb, front: 'open', dark: true},
  noodles: {floor: DARK, wall: 0xcdb893, front: 'glass', dark: true}, dining: {floor: DARK, wall: 0xd6c4a6, front: 'glass', dark: true}, flowers: {floor: CONCRETE, wall: 0xdfe0d8, front: 'open'}
};

/** x, z: centre of the frontage; turn: the way it faces. Depth runs behind it. */
export function shop(kit, {x, z, y = 0, turn = 0, w, d, h = 3.4, type, ja, en = '', bg = 0x2b3036, fg = 0xf6f1e6, skin = 'in-enamel', tone, look = 0, serif = false, id, area, open = true}) {
  const {put, hit, sign} = kit, c = Math.cos(turn), s = Math.sin(turn), side = Math.abs(s) > .7, {floor, wall, front, dark} = TYPES[type];
  const at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const B = (u, yy, v, ww, hh, dd, col, kind = 'in-body', geo = 'box') => { const [a, b] = at(u, v); put(a, y + yy, b, ww, hh, dd, col, kind, geo, turn); };
  const H = (u, yy, v, ww, hh, dd) => { const [a, b] = at(u, v); hit(a, y + yy, b, side ? dd : ww, hh, side ? ww : dd); };
  let tills = 0;
  const serve = (u, v, t = 0, back = .74) => { const [a, b] = at(u - Math.sin(t) * back, v - Math.cos(t) * back); kit.post?.(a, y + .012, b, turn + t + Math.PI, {id: `shop.${id ?? ja}.${tills++}`, trade: type, shop: ja, counter: .9, greets: true}); };
  const P = (name, u, v, t = 0, o) => { const [a, b] = at(u, v); place(kit, name, a, y + .012, b, turn + t, o); if (name === 'till') serve(u, v, t); };
  const light = (name, u, yy, v) => { const [a, b] = at(u, v); kit.prop(name, a, y + yy, b, turn); };
  const S = (u, yy, v, ww, hh, draw, t = 0, o) => { const [a, b] = at(u, v); sign(a, y + yy, b, ww, hh, turn + t, draw, o); };
  const W = w / 2, seed = (Math.abs(Math.round(x * 7 + z * 13)) + ja.length) % 97, mark = wordmark(ja, en, bg, fg, look, serif), roof = Math.min(3.05, h - .3);
  const facing = tone ?? bg;

  // Shell: party walls, back wall, floor finish and a lowered ceiling.
  B(0, .006, -d / 2, w - .02, .012, d, floor[1], floor[0]);
  B(0, .008, 0, w, .016, .09, 0xffffff, 'in-steel');
  for (const m of [-1, 1]) { B(m * (W - .05), h / 2, -d / 2, .10, h, d, wall); H(m * (W - .05), h / 2, -d / 2, .10, h, d); B(m * (W - .11), .06, -d / 2, .02, .12, d, 0x3a3d40, 'in-body'); }
  B(0, h / 2, -d + .05, w, h, .10, wall); H(0, h / 2, -d + .05, w, h, .12);
  B(0, roof + .03, -d / 2, w - .2, .06, d - .1, dark ? 0x3a3835 : 0xf0eee9, dark ? 'in-body' : 'in-board');
  if (dark) for (let v = -1.2; v > -d + .6; v -= 1.2) B(0, roof - .06, v, w - .2, .10, .06, 0x5a4634, 'in-plank');
  B(0, roof - .012, -d + .30, w - 1, .02, .05, 0xfff0d6, 'in-glow');
  const nu = Math.max(1, Math.round((w - 1.6) / 2.4)), nv = Math.max(1, Math.round((d - 1.6) / 2.4));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) light('downlight', (i - (nu - 1) / 2) * (w - 1.4) / nu, roof, -.9 - (j + .5) * (d - 1.6) / nv);

  // Frontage: end piers, a fascia with the name, a lit soffit and one blade sign.
  const lintel = 2.62;
  for (const m of [-1, 1]) { B(m * (W - .21), h / 2, -.08, .42, h, .30, facing, skin); H(m * (W - .21), h / 2, -.08, .42, h, .30); B(m * (W - .21), .07, .078, .44, .14, .02, 0x2b2d30, 'in-steel'); }
  B(0, (lintel + h) / 2, -.06, w, h - lintel, .34, facing, skin);
  B(0, lintel - .012, -.06, w - .9, .024, .10, 0xfff0d6, 'in-glow');
  const wide = Math.min(w - 1, Math.max(2.6, Math.min(5.6, (h - lintel) * .72 * 6.2)));
  S(0, (lintel + h) / 2, .118, wide, (h - lintel) * .78, mark, 0, {bright: 1.25});
  const bladeU = (seed % 2 ? 1 : -1) * (W - .21), blade = wordmark(ja.length > 5 ? ja.slice(0, 4) : ja, en, bg, fg, 0, serif);
  B(bladeU, 2.36, .42, .07, .52, .62, 0x26292d, 'in-enamel'); B(bladeU, 2.36, .12, .03, .04, .10, 0x26292d, 'in-metal');
  for (const m of [-1, 1]) S(bladeU + m * .037, 2.36, .42, .58, .48, blade, m * HALF, {bright: 1.25});
  if (!open) {
    // Between tenants: a painted hoarding with an opening notice.
    B(0, 1.31, -.02, w - .84, 2.62, .06, 0xe9e6de, 'in-enamel'); H(0, 1.31, -.02, w - .84, 2.62, .10);
    for (let u = -W + 1.6; u < W - .6; u += 1.2) B(u, 1.31, .014, .012, 2.62, .006, 0xb8b4aa, 'in-body');
    S(0, 1.5, .02, 2.4, .8, wordmark('開店準備中', 'Opening soon', 0xe9e6de, 0x3a3f44));
    return;
  }
  const door = Math.min(3, w * .42);
  if (front === 'glass') for (const m of [-1, 1]) {
    const len = W - .42 - door / 2, u = m * (door / 2 + len / 2);
    B(u, lintel / 2, -.06, len, lintel, .012, 0xffffff, 'in-pane'); H(u, lintel / 2, -.06, len, lintel, .10);
    for (const e of [-1, 0, 1]) B(u + e * (len / 2 - .02), lintel / 2, -.06, .04, lintel, .07, 0x2b2d30, 'in-metal');
    B(u, .05, -.06, len, .10, .08, 0x2b2d30, 'in-metal'); B(u, 2.12, -.06, len, .03, .06, 0x2b2d30, 'in-metal');
  }

  // Merchandising. Runs along the walls first, then free-standing pieces with
  // at least 1.4 m between them.
  const run = (name, kinds, from = -1.0, to = -d + .5) => {
    const [pw, , pd] = SIZE[name];
    for (const m of kinds) for (let v = from - pw / 2, k = 0; v - pw / 2 > to; v -= pw + .02, k++) P(name, m * (W - .12 - pd / 2), v, m < 0 ? HALF : -HALF);
    return pd + .12;
  };
  const back = (name, inset = .12, skip = 0) => {
    const [pw, , pd] = SIZE[name], room = w - .24 - 2 * inset, n = Math.max(1, Math.floor((room + .02) / (pw + .02)));
    for (let k = 0; k < n - skip; k++) P(name, (k - (n - 1) / 2) * (pw + .02), -d + .12 + pd / 2);
    return pd + .12;
  };
  const grid = (name, half, v0, v1, {gap = 1.5, turn: t = 0, each} = {}) => {
    let [pw, , pd] = SIZE[name]; if (Math.abs(Math.sin(t)) > .7) [pw, pd] = [pd, pw];
    const nx = Math.floor((2 * half + gap) / (pw + gap)), nz = Math.floor((v0 - v1 + gap) / (pd + gap));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const u = nx === 1 ? 0 : -half + pw / 2 + i * (2 * half - pw) / (nx - 1), v = nz === 1 ? (v0 + v1) / 2 : v0 - pd / 2 - j * (v0 - v1 - pd) / (nz - 1);
      if (each) each(u, v, i, j); else P(name, u, v, t);
    }
  };
  const chairs = (u, v, n, kind, r = .62) => { for (let k = 0; k < n; k++) { const a = Math.PI * 2 * k / n + (seed % 5) * .2, [px, pz] = at(u + Math.sin(a) * r, v + Math.cos(a) * r); kit.prop(kind, px, y + .012, pz, turn + a); } };
  const feature = (kind, col) => B(0, 1.55, -d + .112, w - 2.2, 2.3, .03, col, kind);
  const logo = yy => S(0, yy, -d + .14, Math.min(3, w * .4), .55, wordmark(ja, en, bg, fg, look, serif), 0, {bright: 1.1});

  if (type === 'fashion' || type === 'outdoor') {
    const e = run('rail_coats', [-1, 1], -1.4); feature(type === 'outdoor' ? 'in-plank' : 'in-scratch', type === 'outdoor' ? 0x8a6a4a : 0xd9d2c6); logo(2.3);
    P('till', W * .30, -d + 1.5); kit.prop('torso', ...[at(-W + .95, -.75)].flatMap(([a, b]) => [a, y, b]), turn + .3); kit.prop('torso', ...[at(-W + 1.7, -.95)].flatMap(([a, b]) => [a, y, b]), turn - .2);
    let k = 0; grid('stack_table', W - e - 1.4, -2.0, -d + 3.0, {gap: 1.7, each: (u, v) => P(k++ % 2 ? 'rail' : 'stack_table', u, v, k % 2 ? 0 : 0)});
  } else if (type === 'shoes') {
    const e = run('shoe_wall', [-1, 1], -.7); back('shoe_wall', .5); grid('bench', W - e - 1.5, -2.2, -d + 3.2, {gap: 1.9}); P('till', W - 2.6, -d + 1.6);
  } else if (type === 'bags') {
    const e = run('bag_shelf', [-1, 1], -1.2); feature('in-cloth', 0xb9a790); logo(2.3); P('till', 0, -d + 1.4); grid('stack_table', W - e - 1.4, -2.0, -d + 3.0, {gap: 1.7});
  } else if (type === 'cosmetic') {
    const e = run('wallshelf', [-1, 1], -.8); back('wallshelf', .5); grid('cosmetic', W - e - 1.4, -1.2, -d + 2.2, {gap: 1.5}); P('till', 0, -d + 1.7);
  } else if (type === 'books') {
    const e = run('bookcase', [-1, 1], -.6); back('bookcase', .4); let k = 0;
    grid('booktable', W - e - 1.4, -1.2, -d + 2.6, {gap: 1.5, each: (u, v) => { if (k++ % 3 === 2) { for (const m of [-1, 1]) P('bookcase', u, v + m * .17, m < 0 ? Math.PI : 0); } else P('booktable', u, v); }});
    P('till', -W + 2.2, -1.5, HALF);
  } else if (type === 'goods') {
    const e = run('wallshelf', [-1, 1], -.8); back('wallshelf', .5); let k = 0;
    grid('stack_table', W - e - 1.4, -1.3, -d + 2.4, {gap: 1.5, each: (u, v) => P(['cosmetic', 'stack_table', 'gondola'][k++ % 3], u, v)}); P('till', W - 2.1, -1.4, -HALF);
  } else if (type === 'market' || type === 'gift') {
    const e = run(type === 'market' ? 'chiller' : 'wallshelf', [-1, 1], -1.2); back(type === 'market' ? 'chiller' : 'wallshelf', .7);
    grid('gondola', W - e - 1.4, -3.9, -d + 2.6, {gap: 1.5, turn: d > 9 ? HALF : 0}); P('till', -W * .36, -1.5); if (w > 9) P('till', W * .36, -1.5);
  } else if (type === 'bakery') {
    feature('in-brick', 0xa8714f); logo(2.35); back('wallshelf', .5); P('cakecase', W * .36, -d + 2.1); P('till', W * .36 - 1.95, -d + 2.1); grid('breads', W - 1.5, -2.5, -d + 3.7, {gap: 1.4});
  } else if (type === 'sweets') {
    back('wallshelf', .4); const n = Math.floor((w - 2.2) / 1.84); for (let k = 0; k < n; k++) P(k === n - 1 ? 'till' : 'cakecase', (k - (n - 1) / 2) * 1.92, -1.0); logo(2.6);
  } else if (type === 'cafe') {
    feature('in-plank', 0x8a6544); logo(2.4); P('cakecase', -W * .3, -d + 1.9); P('till', -W * .3 + 1.95, -d + 1.9); back('wallshelf', .8, 1);
    let k = 0; grid('table_round', W - 1.1, -1.0, -d + 3.6, {gap: 1.75, each: (u, v) => { P('table_round', u, v); chairs(u, v, 2, 'chair_oak'); if (k++ % 2 === 0) light('pendant', u, roof, v); }});
    const [a, b] = at(W - .7, .55); kit.prop('cone_sign', a, y, b, turn, {size: SIZE.cone_sign}); S(W - .7, .62, .73, .46, .78, wordmark('本日の珈琲', 'TODAY', 0x232a27, 0xefe8d8, 0), 0);
  } else if (type === 'noodles') {
    const n = Math.floor((w - 1.4) / 3);
    for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 3; P('ramen_counter', u, -d + 2.7); P('kitchen', u, -d + .60); if (k === 0) serve(u, -d + 2.7, 0, .82); for (let q = 0; q < 4; q++) { const [a, b] = at(u - 1.12 + q * .75, -d + 3.35); kit.prop('stool', a, y + .012, b); } light('pendant', u, roof + .1, -d + 2.75); }
    grid('booth', W - .7, -2.4, -d + 4.7, {gap: 1.4, each: (u, v) => { P('booth', u, v); light('pendant', u, roof, v); }});
    const [a, b] = at(0, .10); kit.prop('noren', a, y + .34, b, turn, {tint: bg});
  } else if (type === 'dining') {
    feature('in-plank', 0x7a5a3e); logo(2.4); P('till', W - 2, -1.5, -HALF); let k = 0;
    grid('booth', W - .5, -3.0, -d + .7, {gap: 1.35, each: (u, v) => { P('booth', u, v); if (k++ % 2 === 0) light('pendant', u, roof, v); }});
  } else if (type === 'flowers') {
    back('flowers', .4); run('flowers', [-1, 1], -1.2); P('till', 0, -d + 2.4);
  }
  if (id) kit.describe(id, ja + (en ? '（' + en + '）' : ''), area, ...[at(0, -d / 2)].flatMap(([a, b]) => [a, y + h / 2, b]), side ? d : w, h, side ? w : d,
    '間口' + w.toFixed(1) + 'm、奥行' + d.toFixed(1) + (type === 'sweets' ? 'mの対面カウンターの店。通路から買う。' : 'mの店。通路から中へ入り、什器の間を歩ける。'), '架空の店。買い物や店員との会話はできない。');
}

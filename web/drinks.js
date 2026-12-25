// The drinks of the city's vending machines, their labels, and a can to hold.
/** id, name, price, [ground, band, ink], sold hot in: 'all' | 'cold' months | never, fizz, about, after a sip */
export const DRINKS = [
  ['coffee', '北の深煎り', 150, ['#1d1714', '#c98a3a', '#f6e7cf'], 'all', 0, '炭火の香りの缶コーヒー。源さんの好物。', '苦い。…けど、ちょっと大人になった気がする。'],
  ['corn', 'とうきびポタージュ', 160, ['#f0c23c', '#5c8a34', '#4a2f12'], 'all', 0, '粒が底に残るので、最後によく回す。', '最後のひと粒が、どうしても出てこない。'],
  ['cocoa', 'ゆきどけココア', 160, ['#6a3f2c', '#f3ead9', '#ffffff'], 'cold', 0, '牛乳たっぷり。疲れた日に。', '甘さが、指先まで届く。'],
  ['tea', 'ミルクティー 白樺', 150, ['#e9dcc4', '#8a6a4a', '#5a3a26'], 'cold', 0, 'やさしい甘さの紅茶。', 'ほっとする味。雪の日に合う。'],
  ['corntea', 'とうきび茶', 130, ['#e8e2c8', '#d8a32c', '#4c5a2a'], 'cold', 0, '香ばしくて、すっきり。', '香ばしい。後味がすーっと消えていく。'],
  ['shiruko', '十勝おしるこ', 170, ['#6b1f2c', '#e8c6b0', '#fff2e2'], 'cold', 0, '小豆の粒入り。冬だけのお楽しみ。', '缶のおしるこって、どうしてこんなにおいしいんだろう。'],
  ['guarana', 'ガラナ 2091', 150, ['#8c1c24', '#f2b632', '#ffe9b8'], '', 1, '北海道で昔から親しまれている炭酸。', 'しゅわっと来て、ちょっと薬っぽい。くせになる。'],
  ['haskap', 'ハスカップソーダ', 160, ['#5b3f9a', '#e9a6d0', '#ffffff'], '', 1, '甘酸っぱい紫の果実。', 'すっぱい! …あ、でも好きかも。'],
  ['melon', 'メロンミルク', 160, ['#f29a4a', '#6aa84f', '#ffffff'], '', 0, '赤肉メロンの、とろりとした甘さ。', 'デザートを飲んでるみたい。'],
  ['cider', '羊蹄の湧き水サイダー', 150, ['#2f86c4', '#e8f6ff', '#ffffff'], '', 1, '雪どけの湧き水で仕込んだ。', '山の空気ごと飲んだ感じ。'],
  ['apple', '余市りんご 100', 170, ['#c33a2e', '#f3d67a', '#fff6e0'], '', 0, 'しぼっただけの、りんごジュース。', 'りんご、まるごと一個ぶんの元気。'],
  ['milk', '根釧ミルク', 140, ['#f4f7f8', '#3a78c2', '#1f3c6a'], '', 0, 'びん入り牛乳を、そのまま缶に。', '濃い。これは白いごちそう。']
].map(([id, name, price, paint, hot, fizz, about, after]) => ({id, name, price, paint, hot, fizz: Boolean(fizz), about, after}));
export const isHot = (d, season) => d.hot === 'all' && season !== 2 || d.hot === 'cold' && (season === 0 || season === 3);
export const byId = id => DRINKS.find(d => d.id === id);

/** The printed sheet that goes around the can, three faces wide. */
export function label(d, w = 384, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), [ground, band, ink] = d.paint;
  x.fillStyle = ground; x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff2'); g.addColorStop(.4, '#fff0'); g.addColorStop(1, '#0003'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let k = 0; k < 2; k++) {
    x.save(); x.translate((k + .5) * w / 2, 0); x.beginPath(); x.rect(-w / 4, 0, w / 2, h); x.clip();
    x.fillStyle = band; x.beginPath();
    const s = d.id.length + d.price;
    if (s % 3 === 0) { x.arc(0, h * .62, h * .30, 0, 7); x.fill(); }
    else if (s % 3 === 1) { x.moveTo(-w / 4, h * .74); x.quadraticCurveTo(-w * .08, h * .46, 0, h * .66); x.quadraticCurveTo(w * .1, h * .84, w / 4, h * .60); x.lineTo(w / 4, h); x.lineTo(-w / 4, h); x.fill(); }
    else { x.moveTo(-h * .34, h * .84); x.lineTo(-h * .05, h * .44); x.lineTo(h * .08, h * .58); x.lineTo(h * .17, h * .50); x.lineTo(h * .38, h * .84); x.fill(); }
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    const words = d.name.split(' '), big = words.length > 1 ? words : d.name.length > 5 ? [d.name.slice(0, Math.ceil(d.name.length / 2)), d.name.slice(Math.ceil(d.name.length / 2))] : [d.name];
    big.forEach((t, n) => { let f = h * .17; x.font = `900 ${f}px "Hiragino Sans","Noto Sans JP",sans-serif`; f = Math.min(f, f * w * .43 / x.measureText(t).width); x.font = `900 ${f}px "Hiragino Sans","Noto Sans JP",sans-serif`; x.fillText(t, 0, h * (.24 + n * .19)); });
    x.font = `600 ${h * .06}px sans-serif`; x.globalAlpha = .8; x.fillText('NEO SAPPORO DRINK', 0, h * .09); x.fillText('190g', 0, h * .93);
    x.restore();
  }
  return c;
}
const thumbs = new Map();
export function thumb(d) {
  if (thumbs.has(d.id)) { const old = thumbs.get(d.id), c = document.createElement('canvas'); c.width = old.width; c.height = old.height; c.getContext('2d').drawImage(old, 0, 0); return c; }
  const c = document.createElement('canvas'); c.width = 92; c.height = 128; const x = c.getContext('2d');
  x.beginPath(); x.roundRect(20, 8, 52, 112, 9); x.save(); x.clip(); x.drawImage(label(d), 52, 0, 88, 256, 20, 8, 52, 112);
  const g = x.createLinearGradient(20, 0, 72, 0); g.addColorStop(0, '#0007'); g.addColorStop(.22, '#fff5'); g.addColorStop(.4, '#fff0'); g.addColorStop(1, '#0008'); x.fillStyle = g; x.fillRect(20, 8, 52, 112);
  x.fillStyle = '#c9ced2'; x.fillRect(20, 8, 52, 6); x.fillRect(20, 114, 52, 6); x.restore();
  thumbs.set(d.id, c); return thumb(d);
}

export function createCan(T) {
  const pts = [[0, .001], [.019, 0], [.0232, .003], [.0262, .010], [.0262, .117], [.0245, .124], [.0232, .1262], [.0238, .1285], [.0228, .1290], [.0216, .1262], [0, .1258]].map(p => new T.Vector2(...p));
  const metal = new T.MeshStandardMaterial({color: 0xd4d8dc, metalness: .9, roughness: .3}), wrap = new T.MeshStandardMaterial({metalness: .35, roughness: .34});
  const can = new T.Group(), shell = new T.Mesh(new T.LatheGeometry(pts, 28), metal), print = new T.Mesh(new T.CylinderGeometry(.02635, .02635, .104, 28, 1, true).translate(0, .0635, 0), wrap), ring = new T.Mesh(new T.TorusGeometry(.0065, .0013, 6, 14).rotateX(Math.PI / 2).translate(0, .1272, -.007), metal);
  can.add(shell, print, ring); can.name = 'can'; can.traverse(o => { o.frustumCulled = false; });
  // The avatar is drawn without lamps; a little own light keeps the can in the same picture.
  wrap.emissiveIntensity = .28; metal.emissive.set(0x6a7076); metal.emissiveIntensity = .3;
  let map;
  can.dress = d => { map?.dispose(); map = new T.CanvasTexture(label(d)); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; wrap.map = wrap.emissiveMap = map; wrap.emissive.set(0xffffff); wrap.needsUpdate = true; };
  return can;
}

/** Breath and steam: a handful of soft puffs that leave the picture's alpha alone. */
export function createSteam(T, scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffffff90'); g.addColorStop(.5, '#ffffff38'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(c), puffs = [];
  for (let k = 0; k < 14; k++) {
    const s = new T.Sprite(new T.SpriteMaterial({map, transparent: true, opacity: 0, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor}));
    s.visible = false; s.life = 0; scene.add(s); puffs.push(s);
  }
  let next = 0;
  return {
    puff(x, y, z, {size = .05, rise = .16, life = 1.5, strength = .5, drift = [0, 0]} = {}) { const s = puffs[next++ % puffs.length]; Object.assign(s, {life, span: life, size, rise, strength, drift, visible: true}); s.position.set(x, y, z); },
    update(dt) { for (const s of puffs) if (s.visible) { s.life -= dt; const t = 1 - s.life / s.span; if (t >= 1) { s.visible = false; continue; } s.position.y += s.rise * dt * (1 - t * .5); s.position.x += s.drift[0] * dt; s.position.z += s.drift[1] * dt; s.scale.setScalar(s.size * (1 + t * 3.4)); s.material.opacity = s.strength * Math.sin(Math.PI * Math.min(1, t * 1.25 + .08)) ** 1.2 * (1 - t * .4); } }
  };
}

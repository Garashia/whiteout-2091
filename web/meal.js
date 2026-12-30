// What the hands hold while eating: a boxed lunch with chopsticks, a bowl, a cup, or something in a paper sleeve.
const PI = Math.PI;
const KIND = [[/^eki\.(tea|ice)|^cafe\.(blend|milk)|^sw\.ice/, 'cup'], [/^eki\./, 'box'], [/^(men|don)\./, 'bowl'], [/./, 'wrap']];
export const holds = id => KIND.find(k => k[0].test(id))[1];
const LIDS = {wakkanai: 0xb23a2a, asahikawa: 0x7a4a22, obihiro: 0x4f6a35, kushiro: 0x2f5a6e, nemuro: 0x9c3b30, otaru: 0x2c4a6a, hakodate: 0x8a6a2a, tomakomai: 0xb08a3a, rusutsu: 0x7f9a4a, niseko: 0xc8a050, muroran: 0x5a4a44, toya: 0x3d7a8a};

/** The food seen from above, painted once for each meal. */
function painted(T, id, kind) {
  const c = document.createElement('canvas'), W = c.width = 384, H = c.height = kind === 'box' ? 256 : 384, x = c.getContext('2d'); let seed = 7; for (const s of id) seed = seed * 31 + s.charCodeAt(0) | 0;
  const r = () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 | 0) >>> 0) / 2 ** 32, dot = (px, py, a, b, turn, color) => { x.save(); x.translate(px, py); x.rotate(turn); x.fillStyle = color; x.beginPath(); x.ellipse(0, 0, a, b, 0, 0, 7); x.fill(); x.restore(); };
  const rice = (x0, y0, w, h) => { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.fillStyle = '#ddd6c4'; x.fillRect(x0, y0, w, h); for (let k = 0; k < w * h / 42; k++) dot(x0 + r() * w, y0 + r() * h, 6, 2.7, r() * 6, ['#fffdf6', '#f4efe2', '#ebe4d3'][k % 3]); x.restore(); };
  const strew = (n, x0, y0, w, h, a, b, colors) => { for (let k = 0; k < n; k++) { const px = x0 + r() * w, py = y0 + r() * h, t = r() * 6, s = .7 + r() * .6; dot(px + 2, py + 3, a * s, b * s, t, '#0004'); dot(px, py, a * s, b * s, t, colors[k % colors.length]); dot(px - a * .2 * s, py - b * .3 * s, a * .45 * s, b * .22 * s, t, '#fff5'); } };
  if (kind === 'box') {
    rice(0, 0, 250, H); const top = {wakkanai: ['#e8674a', '#f4b49c', '#fbe3d6'], kushiro: ['#6d8b9c', '#b9ccd2', '#3f5a6a'], nemuro: ['#e2553b', '#f6c7b2', '#f3a27e'], hakodate: ['#e89a54', '#c9762e', '#f1c48c'], tomakomai: ['#e6a08c', '#c96f5e', '#f0c8b4'], otaru: ['#f0913a', '#e65a30', '#f3b75a'], toya: ['#e88a5a', '#d06a3c', '#f3b896']}[id.slice(4)] ?? ['#8a4a22', '#a8602c', '#6a3418'];
    strew(46, 10, 14, 230, H - 28, 25, 9, top); strew(26, 20, 20, 210, H - 40, 5, 4, ['#5f8a3a', '#7aa24a']);
    x.fillStyle = '#241612'; x.fillRect(250, 0, 8, H); x.fillStyle = '#3a2119'; x.fillRect(258, 0, 126, H); x.fillStyle = '#241612'; x.fillRect(258, 122, 126, 8);
    for (let k = 0; k < 3; k++) { x.fillStyle = '#d99a24'; x.fillRect(264 + k * 39, 14, 36, 96); x.fillStyle = '#f7d356'; x.fillRect(267 + k * 39, 17, 30, 90); x.strokeStyle = '#d99a24'; x.lineWidth = 3; x.strokeRect(274 + k * 39, 28, 16, 66); }
    strew(20, 268, 140, 50, 104, 15, 10, ['#4e7a34', '#6b9a44']); strew(7, 334, 146, 36, 40, 11, 11, ['#c23a4a', '#d8596a']); strew(9, 332, 200, 40, 44, 12, 8, ['#e0852e', '#c96a1e']);
  } else {
    x.fillStyle = {'men.miso': '#b8702a', 'men.shio': '#e0c98a', 'men.shoyu': '#7a4218', 'men.curry': '#a8641c'}[id] ?? '#efe6d2'; x.fillRect(0, 0, W, H);
    if (id.startsWith('men') && id !== 'men.curry') { x.lineWidth = 5; for (let k = 0; k < 60; k++) { x.strokeStyle = ['#f0d48a', '#e2bf68', '#d6ad54'][k % 3]; x.beginPath(); const y0 = 70 + r() * 250; x.moveTo(40, y0); for (let q = 1; q < 8; q++) x.lineTo(40 + q * 43, y0 + Math.sin(q * 1.9 + k) * 13); x.stroke(); } } else rice(0, 0, W, H);
    const top = {'don.kaisen': ['#ee5a34', '#f7b24a', '#f9e6d8', '#e8793e'], 'don.omu': ['#f5cc4a', '#f8da70', '#eebc34'], 'men.curry': ['#d8782a', '#4f7a34', '#8a4a22', '#e8b04a']}[id] ?? ['#9a6240', '#c08a64', '#7a4a30', '#5f8a3a'];
    strew(id === 'don.omu' ? 90 : 34, 60, 60, 264, 264, 34, 20, top); if (id === 'don.omu') { x.strokeStyle = '#c2301e'; x.lineWidth = 13; x.lineCap = 'round'; x.beginPath(); for (let q = 0; q < 9; q++) x.lineTo(70 + q * 31, 190 + (q % 2 ? -34 : 34)); x.stroke(); }
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return map;
}

/** left/right: hand bones of the visitor. The avatar is drawn without lamps, so everything here glows a little by itself. */
export function createMeal(T, left, right) {
  const inLeft = new T.Group(), inRight = new T.Group(); left.add(inLeft); right.add(inRight); let used = [];
  const paint = (color, o = {}) => { const m = new T.MeshStandardMaterial({color, roughness: .55, emissive: color, emissiveIntensity: .32, ...o}); used.push(m); return m; };
  const put = (parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.frustumCulled = false; m.layers.enable(1); parent.add(m); used.push(geometry); return m; };
  const lathe = (pts, n = 32) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
  function clear() { for (const g of [inLeft, inRight]) g.clear(); for (const u of used) { u.map?.dispose?.(); u.dispose(); } used = []; }
  function sticks(x, y, z) { const wood = paint(0xb98a52); for (const s of [-1, 1]) put(inRight, new T.CylinderGeometry(.0029, .0015, .205, 8), wood, x + s * .005, y, z + s * .0015, 0, 0, s * .045); }
  return {
    /** Puts the meal in the hands; returns how to make it smaller. */
    take(id) {
      clear(); const kind = holds(id);
      if (kind === 'box' || kind === 'bowl') {
        // The left palm looks up, which turns its bone over: down in the bone's frame is up in the world.
        inLeft.position.set(-.075, -.030, 0); inLeft.rotation.set(PI, 0, 0); const map = painted(T, id, kind), food = paint(0xffffff, {map, emissiveMap: map, roughness: .72, emissiveIntensity: .42});
        if (kind === 'box') {
          const lacquer = paint(LIDS[id.slice(4)] ?? 0x7a2a22, {roughness: .3}), dark = paint(0x2a1712, {roughness: .35}), w = .178, d = .118, h = .036, t = .004;
          put(inLeft, new T.BoxGeometry(w, t, d), lacquer, 0, t / 2, 0); for (const s of [-1, 1]) { put(inLeft, new T.BoxGeometry(w, h, t), lacquer, 0, h / 2, s * (d - t) / 2); put(inLeft, new T.BoxGeometry(t, h, d), lacquer, s * (w - t) / 2, h / 2, 0); put(inLeft, new T.BoxGeometry(w + .001, .003, t + .001), dark, 0, h, s * (d - t) / 2); put(inLeft, new T.BoxGeometry(t + .001, .003, d + .001), dark, s * (w - t) / 2, h, 0); }
          put(inLeft, new T.PlaneGeometry(w - t * 2, d - t * 2, 1, 1).rotateX(-PI / 2), food, 0, h - .007, 0);
        } else {
          put(inLeft, lathe([[0, 0], [.030, 0], [.032, .010], [.052, .020], [.072, .044], [.080, .070], [.0775, .070], [.069, .046], [.050, .024], [0, .020]], 40), paint(id.startsWith('men') ? 0x8f2a1e : 0x24405e, {roughness: .22}), 0, 0, 0);
          put(inLeft, new T.CircleGeometry(.0745, 40).rotateX(-PI / 2), food, 0, .058, 0);
        }
        sticks(.078, -.030, -.012);
      } else if (kind === 'cup') {
        inRight.position.set(0, 0, 0); const ice = /ice/.test(id), body = put(inRight, lathe([[0, 0], [.026, 0], [.036, .084], [.0375, .086], [.034, .086], [.030, .070], [0, .070]]), paint(ice ? 0xf2e6c8 : 0xf4efe6), .074, -.034, .045, -PI / 2);
        body.add(new T.Mesh(new T.CylinderGeometry(.0352, .0312, .034, 32, 1, true).translate(0, .042, 0), paint(ice ? 0xe0a83a : 0x8a5a34))); if (ice) body.add(new T.Mesh(new T.SphereGeometry(.031, 28, 18).scale(1, .82, 1).translate(0, .082, 0), paint(0xfaf0cf)));
        for (const m of body.children) { m.layers.enable(1); m.frustumCulled = false; used.push(m.geometry); }
      } else {
        const crust = {'pan.corn': 0xd99a3c, 'pan.zangi': 0xb5692c, 'pan.azuki': 0x9a5626, 'sw.butter': 0xc99a5a, 'sw.haskap': 0x8f6a9c, 'mk.ikura': 0xa8432a, 'mk.apple': 0xb8282a, 'mk.cheese': 0xeccb6a, 'cafe.cake': 0xf0dba6}[id] ?? 0xc48a4a, long = /zangi|ikura/.test(id);
        put(inRight, new T.SphereGeometry(1, 36, 24), paint(crust, {roughness: .6}), .080, -.040, -.030).scale.set(long ? .021 : .036, .024, long ? .068 : .038);
        put(inRight, new T.CylinderGeometry(.040, .031, .062, 28, 1, true).rotateX(-PI / 2), paint(0xf3ece0, {side: T.DoubleSide, roughness: .9}), .080, -.040, .010).scale.set(long ? .72 : 1, .74, 1);
      }
      return kind;
    },
    /** A restaurant's cutlery; the food itself stands on the table. */
    cutlery(name) {
      clear(); const steel = paint(0xd9dde2, {metalness: .6, roughness: .28}); inRight.position.set(0, 0, 0);
      put(inRight, new T.CylinderGeometry(.0032, .0022, .135, 10), steel, .078, -.045, -.012).scale.z = .5;
      if (name === 'fork') { put(inRight, new T.CylinderGeometry(.0024, .0085, .014, 10), steel, .078, -.118, -.012).scale.z = .22; for (const s of [-1.5, -.5, .5, 1.5]) put(inRight, new T.CylinderGeometry(.0012, .0007, .026, 6), steel, .078 + s * .0050, -.137, -.012); }
      else put(inRight, new T.SphereGeometry(.0125, 18, 12), steel, .078, -.128, -.012).scale.set(1, 1.45, .30);
    },
    away: clear
  };
}

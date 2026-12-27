// Shared construction kit for the walkable set pieces. One function describes a
// place for both passes: without T it only registers floors and hit volumes.
// With T it batches the same parts by material and visibility range.
import {snowSurface} from './snow.js';
import {finishMaterial, foliageMaterial, roomGLSL} from './surfaces.js';
import {reliefMaterial} from './relief.js';
import {loadParts} from './models.js';
import {pieces, LONGEST} from './split.js';

const noop = () => {};
const PI = Math.PI;

export function createKit({T, group, snow, addCol = noop, addSlab = noop, addSlabWithHole = noop, addRamp = noop, addBelt = noop, addPost = noop, note = noop}) {
  const sections = [], geometries = {}, materials = {};
  const uniforms = {kNight: {value: 0}, kWinter: {value: 0}, kTime: {value: 0},
    kSky: {value: T && new T.Color()}, kHorizon: {value: T && new T.Color()}};
  const matrix = T && new T.Matrix4(), v = T && new T.Vector3(), s3 = T && new T.Vector3();
  const q = T && new T.Quaternion(), e = T && new T.Euler(), up = T && new T.Vector3(0, 1, 0);
  let ox = 0, oz = 0, section;

  // Local metres from here on. `near` limits small parts, `far` the outline.
  // `low` and `high` bound the player heights from which small parts are drawn;
  // `rooms` hides interiors seen from further away than that.
  function place(x, z, name, {near = 150, far = 700, low = -1e4, high = 1e4, rooms = 1e9, inside = false, centre = [x, z], glide} = {}) {
    ox = x; oz = z;
    if (!T) return;
    section = {x, z, cx: centre[0], cz: centre[1], name, near, far, low, high, rooms, inside, glide, batches: new Map(), custom: [], models: [], signs: [], hits: []};
    sections.push(section);
  }
  function put(x, y, z, w, h, d, col, kind = 'body', geo = 'box', angle = 0, rx = 0, rz = 0) {
    if (!T) return;
    if (geo === 'box' && !angle && !rx && !rz && (w > LONGEST || d > LONGEST)) { pieces(x, y, z, w, h, d, (a, b, c, ww, hh, dd) => one(a, b, c, ww, hh, dd, col, kind, geo, 0, 0, 0)); return; }
    one(x, y, z, w, h, d, col, kind, geo, angle, rx, rz);
  }
  function one(x, y, z, w, h, d, col, kind, geo, angle, rx, rz) {
    const key = geo + '|' + kind;
    if (!section.batches.has(key)) section.batches.set(key, {geo, kind, matrix: [], colors: []});
    const b = section.batches.get(key);
    if (angle.isQuaternion) q.copy(angle);
    else q.setFromEuler(e.set(rx, angle, rz, 'YXZ'));
    matrix.compose(v.set(x, y, z), q, s3.set(w, h, d));
    b.matrix.push(...matrix.elements); b.colors.push(col);
  }
  const quat = T && new T.Quaternion(), axis = T && new T.Vector3();
  // Straight member between two points. Square by default, round for pipes.
  function beam(a, b, c, x, y, z, r, col, kind = 'detail', geo = 'box', r2 = r) {
    if (!T) return;
    axis.set(x - a, y - b, z - c);
    const len = axis.length();
    if (len < .001) return;
    quat.setFromUnitVectors(up, axis.normalize());
    put((a + x) / 2, (b + y) / 2, (c + z) / 2, r, len, r2, col, kind, geo, quat);
  }
  function hit(x, y, z, w, h, d) {
    addCol(ox + x, oz + z, w, d, y - h / 2, y + h / 2);
    if (T) section?.hits.push([x, y, z, w, h, d]);
  }
  /** Somebody belongs here: a clerk, a guide. `yaw` is the way they face. */
  const post = (x, y, z, yaw, info) => addPost({x: ox + x, y, z: oz + z, yaw, ...info});
  function solid(x, y, z, w, h, d, col, kind, geo) { put(x, y, z, w, h, d, col, kind, geo); hit(x, y, z, w, h, d); }
  function floor(x, y, z, w, d, col, kind = 'inside', thick = .12) {
    put(x, y - thick / 2, z, w, thick, d, col, kind);
    addSlab(ox + x, oz + z, w, d, y);
  }
  // Stair flight along x or z, rising from (lo,y0) to (hi,y1). Treads are
  // drawn, the solver uses the matching incline.
  function stair(along, lo, hi, cross, width, y0, y1, col, {rail = 0x3b444f, kind = 'body', nosing = 0xd8b45a, sides = 3} = {}) {
    const run = Math.abs(hi - lo), n = Math.max(2, Math.round(Math.abs(y1 - y0) / .165)), dir = Math.sign(hi - lo);
    const a = Math.min(lo, hi), b = Math.max(lo, hi), ya = lo < hi ? y0 : y1, yb = lo < hi ? y1 : y0;
    if (along === 'x') addRamp(ox + a, ox + b, oz + cross - width / 2, oz + cross + width / 2, ya, yb, 'x');
    else addRamp(ox + cross - width / 2, ox + cross + width / 2, oz + a, oz + b, ya, yb, 'z');
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n, p = lo + dir * run * t, y = y0 + (y1 - y0) * (k + (y1 > y0 ? 1 : 0)) / n;
      const lip = p - dir * (run / n / 2 - .03) * Math.sign(y1 - y0);
      if (along === 'x') { put(p, y - .16, cross, run / n + .02, .32, width, col, kind); put(lip, y + .006, cross, .05, .014, width - .2, nosing, 'detail'); }
      else { put(cross, y - .16, p, width, .32, run / n + .02, col, kind); put(cross, y + .006, lip, width - .2, .014, .05, nosing, 'detail'); }
    }
    for (const s of [-1, 1]) {
      if (!(sides & (s < 0 ? 1 : 2))) continue;
      const c = cross + s * (width / 2 - .05);
      if (along === 'x') beam(lo, y0 + .95, c, hi, y1 + .95, c, .07, rail);
      else beam(c, y0 + .95, lo, c, y1 + .95, hi, .07, rail);
      for (let k = 0; k <= Math.ceil(run / 1.3); k++) {
        const t = k / Math.ceil(run / 1.3), p = lo + (hi - lo) * t, y = y0 + (y1 - y0) * t;
        if (along === 'x') put(p, y + .47, c, .05, .95, .05, rail, 'detail'); else put(c, y + .47, p, .05, .95, .05, rail, 'detail');
      }
      // Hit volumes follow the slope in short steps.
      const parts = Math.ceil(run / 1.5);
      for (let k = 0; k < parts; k++) {
        const t0 = k / parts, t1 = (k + 1) / parts, p = lo + (hi - lo) * (t0 + t1) / 2;
        const lowY = Math.min(y0 + (y1 - y0) * t0, y0 + (y1 - y0) * t1);
        const c2 = cross + s * (width / 2 + .04);
        if (along === 'x') hit(p, lowY + .55, c2, run / parts, 1.1, .08); else hit(c2, lowY + .55, p, .08, 1.1, run / parts);
      }
    }
  }
  // Post and bar railing with an optional hit volume.
  function railing(x0, y, z0, x1, z1, {h = 1.05, col = 0x3b444f, step = 1.6, bars = 3, block = h, kind = 'detail', cap = col} = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / step));
    for (let k = 0; k <= n; k++) put(x0 + (x1 - x0) * k / n, y + h / 2, z0 + (z1 - z0) * k / n, .06, h, .06, col, kind);
    beam(x0, y + h, z0, x1, y + h, z1, .08, cap, kind);
    for (let k = 1; k <= bars; k++) beam(x0, y + h * k / (bars + 1), z0, x1, y + h * k / (bars + 1), z1, .03, col, 'detail');
    if (block) hit((x0 + x1) / 2, y + block / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + .1, block, Math.abs(z1 - z0) + .1);
  }
  function lamp(x, y, z, h = 3.2, col = 0x2f3843) {
    put(x, y + .2, z, .34, .4, .34, col, 'body', 'eight');
    put(x, y + h / 2, z, .12, h, .12, col, 'body', 'eight');
    put(x, y + h + .22, z, .38, .44, .38, 0xffdca0, 'glow', 'eight');
    put(x, y + h + .5, z, .54, .12, .54, col, 'body', 'eight');
    hit(x, y + 1.1, z, .22, 2.2, .22);
  }
  function bench(x, y, z, angle = 0, w = 2.4) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const at = (a, h, b, ww, hh, dd, col) => put(x + a * c + b * s, y + h, z - a * s + b * c, ww, hh, dd, col, 'detail', 'box', angle);
    for (const a of [-w * .36, w * .36]) at(a, .21, 0, .1, .42, .48, 0x2f3843);
    for (const b of [-.18, 0, .18]) at(0, .44, b, w, .06, .15, 0x93623f);
    for (const h of [.66, .84]) at(0, h, -.27, w, .13, .05, 0x93623f);
    const k = Math.abs(c) > .7;
    hit(x, y + .4, z, k ? w : .6, .8, k ? .6 : w);
  }
  function custom(geometry, col, kind, x = 0, y = 0, z = 0) {
    if (T) section.custom.push({geometry, col, kind, x, y, z});
  }
  // Named groups from a Blender file: PREFIX.GROUP.KIND. Detail and interior
  // groups fade out with distance, the shell carries the silhouette.
  // `list` repeats the set at several places, `only` keeps one group, and `early`
  // is the distance at which the file is fetched (520 m by default, three times that from a tower).
  function model(file, prefix, {x = 0, y = 0, z = 0, turn = 0, inner = 120, early = 520, scale = 1, only, list} = {}) {
    if (T) section.models.push({file, prefix, inner, early, scale, only, spots: list ?? [{x, y, z, turn}]});
  }
  // One article from fittings.glb. Parts named `summer` or `winter` follow the season. `size` adds a hit volume: [width, height, depth].
  const stock = new Map();
  function prop(name, x, y, z, turn = 0, {tint = 0xffffff, scale = 1, size, inside} = {}) {
    if (size) {
      const side = Math.abs(Math.sin(turn)) > .7, [w, h, d] = size;
      hit(x, y + h / 2, z, side ? d : w, h, side ? w : d);
    }
    if (!T) return;
    const key = name + ((inside ?? section.inside) ? '|in' : '|out');
    if (!stock.has(key)) stock.set(key, []);
    matrix.compose(v.set(ox + x, y, oz + z), q.setFromEuler(e.set(0, turn, 0, 'YXZ')), s3.setScalar(scale));
    stock.get(key).push({x: ox + x, y, z: oz + z, matrix: matrix.toArray(), color: new T.Color(tint)});
  }
  // Flat artwork. draw(ctx, w, h) works in pixels; equal keys share one cell.
  function sign(x, y, z, w, h, yaw, draw, {bright = 1, near = 90} = {}) {
    if (T) section.signs.push({x, y, z, w, h, yaw, draw, bright, near});
  }
  const ticks = [];
  const describe = (id, title, area, x, y, z, w, h, d, intent, issue) => note(id, title, area, ox + x, y, oz + z, w, h, d, intent, issue);

  // -- Rendering -----------------------------------------------------------------
  function geometryFor(name) {
    if (geometries[name]) return geometries[name];
    const lathe = (points, n = 24) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n);
    const prism = pts => {
      const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
      return new T.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false}).translate(0, 0, -.5);
    };
    const arch = (inner, solidTop) => {
      // Unit-wide semicircular opening or the spandrel around it.
      const shape = new T.Shape();
      if (solidTop) {
        shape.moveTo(-.5, 0); shape.lineTo(-.5, .56); shape.lineTo(.5, .56); shape.lineTo(.5, 0);
        shape.absarc(0, 0, .5, 0, PI, false);
      } else if (inner) {
        shape.absarc(0, 0, .5, 0, PI, false);
        const cut = new T.Path(); cut.absarc(0, 0, inner, 0, PI, false); shape.holes.push(cut);
        const ring = new T.Shape(); ring.absarc(0, 0, .5, 0, PI, false); ring.absarc(0, 0, inner, PI, 0, true);
        return new T.ExtrudeGeometry(ring, {depth: 1, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -.5);
      } else shape.absarc(0, 0, .5, 0, PI, false);
      return new T.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -.5);
    };
    /** A boat's hull in a unit box, bow towards +x, keel at 0 and rail at 1; `band` is just the rail strake. The inside is open down to a deck. */
    const hull = band => {
      const n = 22, m = 9, pos = [], idx = [], ring = [];
      const beam = t => .5 * (t < .55 ? .80 + .20 * Math.sin(t / .55 * PI / 2) : Math.cos((t - .55) / .45 * PI / 2) ** .72), rail = t => .80 + .20 * t * t * t + .05 * (1 - t) ** 3;
      for (let i = 0; i <= n; i++) {
        const t = i / n, b = Math.max(.004, beam(t)), top = rail(t), x = -.5 + t, line = [];
        const at = (y, z) => { line.push([x + (t > .5 ? (y - .5) * .10 * ((t - .5) * 2) ** 2 : -(y - .5) * .02), y, z]); };
        for (let j = 0; j <= m; j++) { const q = band ? .80 + .20 * j / m : j / m, y = top * q, w = (band ? 1.03 : 1) * (Math.min(1, .30 + .75 * Math.sin(q * PI / 2) ** .8)) * b; at(y, w); }
        const w = line[m][2]; at(top, w - Math.min(w * .6, .045)); at(band ? top * .86 : .60, w - Math.min(w * .6, .05)); if (!band) at(.60, 0);
        ring.push(line);
      }
      const k = ring[0].length, quad = (a, b, c, d, f) => (f ? idx.push(...a, ...b, ...c, ...a, ...c, ...d) : idx.push(...a, ...c, ...b, ...a, ...d, ...c)), mir = ([x, y, z]) => [x, y, -z];
      for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const [a, b, c, d] = [ring[i][j], ring[i + 1][j], ring[i + 1][j + 1], ring[i][j + 1]]; quad(a, b, c, d, true); quad(mir(a), mir(b), mir(c), mir(d), false); }
      if (!band) for (let j = 0; j < k - 1; j++) { const a = ring[0][j], b = ring[0][j + 1]; quad(a, b, mir(b), mir(a), true); }
      pos.push(...idx); let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
      // Round the long sides: average the face normals that meet at a point unless they turn sharply.
      const P = g.attributes.position, N = g.attributes.normal, seen = new Map(), key = i => [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 1e4)).join();
      for (let i = 0; i < P.count; i++) { const q = key(i); if (!seen.has(q)) seen.set(q, []); seen.get(q).push([N.getX(i), N.getY(i), N.getZ(i)]); }
      const out = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const me = [N.getX(i), N.getY(i), N.getZ(i)], sum = [0, 0, 0]; for (const o of seen.get(key(i))) if (o[0] * me[0] + o[1] * me[1] + o[2] * me[2] > .72) for (let q = 0; q < 3; q++) sum[q] += o[q]; const l = Math.hypot(...sum) || 1; out.set(sum.map(v => v / l), i * 3); }
      g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
    };
    const make = {
      hull: () => hull(false),
      strake: () => hull(true),
      box: () => new T.BoxGeometry(),
      round: () => new T.CylinderGeometry(.5, .5, 1, 28),
      pipe: () => new T.CylinderGeometry(.5, .5, 1, 10),
      eight: () => new T.CylinderGeometry(.5, .5, 1, 8).rotateY(PI / 8),
      cone: () => new T.ConeGeometry(.5, 1, 20),
      taper: () => new T.CylinderGeometry(.36, .5, 1, 28),
      ball: () => new T.SphereGeometry(.5, 20, 12),
      hemi: () => new T.SphereGeometry(.5, 28, 9, 0, PI * 2, 0, PI / 2).scale(1, 2, 1),
      // A box with every edge rounded: car bodies, engine housings.
      pillow: () => { const g = new T.SphereGeometry(1, 32, 20), v = g.attributes.position, f = a => Math.sign(a) * Math.abs(a) ** .38; for (let k = 0; k < v.count; k++) { const a = f(v.getX(k)), b = f(v.getY(k)), c = f(v.getZ(k)), r = .5 / Math.max(1, (a ** 8 + b ** 8 + c ** 8) ** .125); v.setXYZ(k, a * r, b * r, c * r); } g.computeVertexNormals(); return g; },
      rock: () => new T.IcosahedronGeometry(.5, 1),
      // A tuft of leaf cards out of the broad-leaved quarter of the foliage picture, lit as one round head.
      card: () => { const pos = [], nor = [], uv = [], col = [], idx = [], v = new T.Vector3(), c = new T.Vector3(), turn = new T.Euler(); for (let k = 0; k < 10; k++) { const a = k * 2.4, y = 1 - (k + .5) / 5, r = Math.sqrt(Math.max(0, 1 - y * y)) * .2; c.set(Math.cos(a) * r, y * .22, Math.sin(a) * r); turn.set(Math.sin(k * 7.1) * .9, a, Math.cos(k * 3.7) * .7); const n = pos.length / 3; for (const [x, z, s, t] of [[-.36, .36, 0, 0], [.36, .36, .5, 0], [.36, -.36, .5, .5], [-.36, -.36, 0, .5]]) { v.set(x, z, 0).applyEuler(turn).add(c); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y, v.z); uv.push(s, t); col.push(1, 1, 1); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2); } const g = new T.BufferGeometry(); for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(list, size)); g.setIndex(idx); return g; },
      ring: () => new T.TorusGeometry(.5, .018, 6, 48).rotateX(PI / 2),
      gable: () => prism([[-.5, 0], [.5, 0], [0, 1]]),
      hip: () => { const g = new T.CylinderGeometry(.18, Math.SQRT1_2, 1, 4).rotateY(PI / 4); g.computeVertexNormals(); return g.toNonIndexed(); },
      pyramid: () => { const g = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(PI / 4).toNonIndexed(); g.computeVertexNormals(); return g; },
      archfill: () => arch(0, false),
      archring: () => arch(.40, false),
      spandrel: () => arch(0, true),
      kettle: () => lathe([[0, 0], [.42, 0], [.5, .06], [.5, .42], [.47, .52], [.36, .66], [.20, .78], [.10, .86], [.075, 1], [0, 1]], 32),
      column: () => lathe([[.62, 0], [.62, .03], [.54, .045], [.5, .06], [.5, .5], [.43, .93], [.47, .945], [.6, .965], [.6, 1], [0, 1]], 18),
      baluster: () => lathe([[.5, 0], [.5, .1], [.24, .16], [.5, .42], [.22, .74], [.45, .86], [.45, 1]], 8),
      vault: () => {
        const g = new T.CylinderGeometry(.5, .5, 1, 24, 1, true, 0, PI).rotateX(PI / 2).rotateZ(PI);
        g.scale(1, 2, 1); return g;
      }
    }[name];
    if (!make) throw Error('Unknown part ' + name);
    return geometries[name] = make();
  }
  const FINISHES = {
    brick: ['brick'], stone: ['tuff'], panel: ['concrete'], paver: ['sett'], plank: ['oak'], slate: ['slate'], copper: ['copper'], scratch: ['scratch'],
    body: ['paint'], detail: ['paint'], sheet: ['paint'], roofside: ['paint'], leaf: ['turf'], summer: ['turf'], snow: ['snow'],
    granite: ['granite', {polish: 1}], board: ['board'], steel: ['hairline', {metal: 1}], mirror: ['paint', {metal: 1, gloss: .12, bump: 0}],
    glass: ['paint', {gloss: .22, bump: 0}], tinted: ['turf', {bump: .4}],
    metal: ['paint', {metal: 1, gloss: .62}], brass: ['paint', {metal: 1, gloss: .42}], enamel: ['paint', {gloss: .5}], cloth: ['turf', {bump: .5}],
    plaster: ['snow', {bump: .25}]
  };
  // Faces that lie in one plane would shimmer, black through white, more so the further off they are.
  // So each kind of thing is given its own depth: a plinth over its wall, trim over that, light over trim.
  const LAYER = {stone: .5, granite: 1, detail: 1.5, dark: 1.5, metal: 1.5, brass: 1.5, steel: 1.5, enamel: 1.5, scratch: 1.5, board: 1.5, mirror: 1.5, glow: 2.5, neon: 2.5, window: 2.5, glass: 2.5};
  // Far from the origin, single floats put "the same plane" a hundredth of a millimetre apart, so the step is generous.
  function layered(m, rank) { if (rank) Object.assign(m, {polygonOffset: true, polygonOffsetFactor: -.2 * rank, polygonOffsetUnits: -6 * rank}); return m; }
  function materialFor(kind, painted = false) {
    const id = kind + (painted ? '+' : '');
    if (materials[id]) return materials[id];
    if (kind.endsWith('leafcard')) return materials[id] = foliageMaterial(T, {inside: kind.startsWith('in-'), tinted: kind.startsWith('green')});
    if (kind.includes('relief')) return materials[id] = reliefMaterial(T, roomGLSL, Number(kind.replace(/\D/g, '')));
    const flat = ['glow', 'neon', 'glass', 'water', 'window', 'pane', 'in-glow', 'in-pane'].includes(kind);
    if (!flat) {
      const inside = kind.startsWith('in'), [name, options = {}] = FINISHES[kind.replace(/^in-|^inside$/, '')] || FINISHES.body;
      const m = finishMaterial(T, name, {...options, vertexColors: painted, inside, grime: inside ? .22 : 1,
        side: kind === 'sheet' || kind === 'roofside' ? T.DoubleSide : undefined});
      return materials[id] = layered(inside || ['leaf', 'summer'].includes(kind) || !snow ? m : snowSurface(m, snow), LAYER[kind.replace(/^in-/, '')]);
    }
    const m = layered(new T.MeshBasicMaterial({vertexColors: painted}), LAYER[kind.replace(/^in-/, '')]);
    if (kind.endsWith('pane')) Object.assign(m, {transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide});
    m.customProgramCacheKey = () => 'kit-' + kind;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      const head = 'uniform float kNight,kWinter,kTime;\nuniform vec3 kSky,kHorizon;\nvarying vec3 kP,kN,kL;\n';
      s.vertexShader = 'varying vec3 kP,kN,kL;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 kw=vec4(transformed,1.); vec3 kn=normal;
        #ifdef USE_INSTANCING
          kw=instanceMatrix*kw; kn=mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
        #endif
        kL=kw.xyz; kP=(modelMatrix*kw).xyz; kN=normalize(kn);`);
      let color = '';
      const reflect = `
          vec3 kd=normalize(kP-cameraPosition),kr=reflect(kd,normalize(kN));
          float kf=pow(1.-clamp(abs(dot(kd,kN)),0.,1.),3.);
          vec3 ksky=mix(mix(kHorizon,kSky,.4),kSky,sqrt(clamp(kr.y*1.5,0.,1.)));
          ksky=mix(ksky,mix(vec3(.15,.19,.25),vec3(.03,.045,.09),kNight),(1.-smoothstep(.10,.16,kr.y))*.62);`;
      if (kind === 'in-glow') color = 'diffuseColor.rgb*=1.75;';
      if (kind === 'in-pane') color = `
          vec3 kd=normalize(kP-cameraPosition); float kf=pow(1.-clamp(abs(dot(kd,normalize(kN))),0.,1.),4.);
          diffuseColor=vec4(mix(vec3(.62,.70,.70),vec3(.86,.83,.77),kf),clamp(.055+kf*.5,0.,.6));`;
      if (kind === 'glow') color = 'diffuseColor.rgb*=mix(.70,2.6,kNight);';
      if (kind === 'neon') color = 'diffuseColor.rgb=mix(mix(vec3(.45,.48,.52),diffuseColor.rgb,.30)*.8,diffuseColor.rgb*2.2,kNight);';
      // A room behind every landmark window: side and back walls, shelves or a picture
      // on them and a lamp, found by following the line of sight. No extra geometry.
      if (kind === 'window') color = reflect + `
          vec3 kt=normalize(cross(vec3(0.,1.,0.),kN)+vec3(1e-5,0.,0.));
          float kx=dot(kP,kt),kc=floor(kx/3.4),kf0=kx-kc*3.4,ka=dot(kd,kt),ki=max(.06,-dot(kd,kN));
          float ks=(ka>0.?3.4-kf0:kf0)/max(abs(ka),.001),kb=4.4/ki,kr1=min(ks,kb);
          vec3 kq=kP+kd*kr1; float ku=kf0+ka*kr1,kv=fract(kq.y/3.9);
          float kh=fract(sin(dot(vec2(kc,floor(kP.y/3.9))+floor(kN.xz*2.+.5)*7.,vec2(12.99,78.2)))*43758.5);
          float kfar=smoothstep(60.,130.,length(kP-cameraPosition));
          vec3 kw=kb<ks?vec3(.92,.86,.74):vec3(.70,.64,.55);
          kw*=mix(.55,1.,smoothstep(.16,.22,kv)); // Wainscot.
          if(kb<ks){
            float kcase=step(.45,kh)*step(abs(ku-1.7),1.05)*step(kv,.62);
            vec2 kg=vec2(ku*15.,kv*11.);
            kw=mix(kw,mix(vec3(.30,.18,.10),vec3(.55,.36,.22)*(.5+fract(sin(dot(floor(kg),vec2(41.3,17.7)))*915.3)),step(.16,fract(kg.y))),kcase);
            float kpic=step(kh,.45)*step(abs(ku-1.7),.62)*step(abs(kv-.52),.13);
            kw=mix(kw,vec3(.34,.40,.36)+.18*sin(ku*4.+kv*9.),kpic);
          }
          vec3 klamp=vec3(kx-kf0+1.7,floor(kP.y/3.9)*3.9+2.75,0.);
          vec3 kr0=vec3(kx,kP.y,0.),krd=vec3(ka,kd.y,ki); vec3 kto=vec3(klamp.xy,2.)-kr0;
          float kmiss=length(kto-krd*max(0.,dot(kto,krd)));
          float kon=step(.28,kh);
          vec3 lit=diffuseColor.rgb*mix(kw*mix(.60,1.,exp(-.11*kr1)),vec3(.72),kfar)*mix(.40,.42+.95*kon,kNight);
          lit+=vec3(1.,.84,.58)*(smoothstep(.17,.13,kmiss)*1.1+.10*exp(-kmiss*2.6))*mix(.25,kon,kNight)*(1.-kfar);
          diffuseColor.rgb=mix(lit,ksky,clamp(mix(.40,.07,kNight)+kf*.45,0.,.9));`;
      if (kind === 'glass') color = reflect + `
          diffuseColor.rgb=mix(diffuseColor.rgb*mix(.42,.36,kNight),ksky,clamp(mix(.58,.22,kNight)+kf*.4,0.,.94));`;
      if (kind === 'pane') color = reflect + `
          diffuseColor.rgb=mix(diffuseColor.rgb,ksky,.62); diffuseColor.a=clamp(.13+kf*.55,0.,.74);`;
      if (kind === 'water') color = `
          vec2 wp=kP.xz; float t=kTime;
          vec2 slope=vec2(cos(wp.x*1.7+t*1.1+sin(wp.y*.7))+.6*cos(wp.x*3.9-wp.y*2.1+t*1.9),cos(wp.y*1.3-t*1.4+sin(wp.x*.8))+.6*sin(wp.y*4.3+wp.x*1.7+t*2.2));
          vec3 wd=normalize(kP-cameraPosition);
          float fade=1./(1.+length(kP-cameraPosition)*.03);
          vec3 wn=normalize(vec3(slope.x*.045*fade,1.,slope.y*.045*fade)),wr=reflect(wd,wn);
          float wf=.04+.96*pow(1.-clamp(-dot(wd,wn),0.,1.),4.);
          vec3 wsky=mix(mix(kHorizon,kSky,.35),kSky,sqrt(clamp(wr.y*1.4,0.,1.)));
          // Embankment, then a broken skyline with lit windows after dark.
          float az=atan(wr.z,wr.x)*8.+(kP.x+kP.z)*.03,sk=.16+.34*fract(sin(floor(az)*91.7)*4375.5);
          float mass=1.-smoothstep(sk,sk+.05,wr.y);
          float win=step(.72,fract(sin(dot(floor(vec2(az*5.,wr.y*26.)),vec2(12.98,78.23)))*4375.8));
          vec3 night=vec3(.018,.03,.06)+win*mix(vec3(.9,.62,.3),vec3(.25,.72,.9),fract(floor(az)*.37))*.55;
          wsky=mix(wsky,mix(vec3(.17,.21,.26),night,kNight),mass*.85);
          vec3 deep=mix(vec3(.035,.10,.115),vec3(.008,.022,.04),kNight);
          vec3 wc=mix(deep,wsky,clamp(wf*1.25+.12,0.,1.));
          float ice=kWinter*smoothstep(.34,.72,.5+.5*sin(wp.x*.31+1.3*sin(wp.y*.19))*sin(wp.y*.27+1.7*sin(wp.x*.13))+diffuseColor.r-.5);
          vec3 frozen=mix(vec3(.70,.79,.86),vec3(.13,.20,.32),kNight)*(.93+.07*sin(wp.x*9.+wp.y*7.));
          diffuseColor.rgb=mix(wc,frozen,ice*.92);`;
      s.fragmentShader = head + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{' + color + '}');
    };
    return materials[id] = m;
  }
  // Signs of one place packed on shelves, about 150 pixels to the metre.
  function lettering(part) {
    if (!part.signs.length) return [];
    const cells = new Map();
    for (const s of part.signs) {
      const wide = Math.max(48, Math.min(760, Math.round(s.w * 150))), high = Math.max(24, Math.round(wide * s.h / s.w));
      const key = (s.draw.key ?? String(s.draw)) + '@' + (s.w / s.h).toFixed(2);
      if (!cells.has(key) || cells.get(key).w < wide) cells.set(key, {draw: s.draw, w: wide, h: high});
      s.cell = key;
    }
    const pages = [], order = [...cells.values()].sort((a, b) => b.h - a.h);
    let page;
    for (const c of order) {
      if (!page || (page.x + c.w + 4 > 2048 && page.y + page.row + c.h + 4 > 2048)) pages.push(page = {x: 0, y: 0, row: 0, cells: []});
      if (page.x + c.w + 4 > 2048) { page.y += page.row; page.x = page.row = 0; }
      c.x = page.x + 2; c.y = page.y + 2; c.page = page; page.x += c.w + 4; page.row = Math.max(page.row, c.h + 4); page.cells.push(c);
    }
    return pages.map(page => {
      const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = Math.min(2048, 2 ** Math.ceil(Math.log2(page.y + page.row)));
      const ctx = canvas.getContext('2d');
      for (const c of page.cells) { ctx.save(); ctx.translate(c.x, c.y); ctx.beginPath(); ctx.rect(0, 0, c.w, c.h); ctx.clip(); c.draw(ctx, c.w, c.h); ctx.restore(); }
      const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const at = [], uv = [], tone = [];
      for (const s of part.signs) {
        const c = cells.get(s.cell);
        if (c.page !== page) continue;
        const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          at.push(s.x + cs * s.w * (a - .5) + sn * .004, s.y + s.h * (b - .5), s.z - sn * s.w * (a - .5) + cs * .004); // Proud of its board.
          uv.push((c.x + .5 + a * (c.w - 1)) / 2048, 1 - (c.y + .5 + (1 - b) * (c.h - 1)) / canvas.height); tone.push(s.bright, s.bright, s.bright);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
      const mesh = new T.Mesh(g, layered(new T.MeshBasicMaterial({map, vertexColors: true}), 4)); mesh.name = 'lettering';
      return mesh;
    });
  }
  /** Shapes of one kind and colour are one draw, not one each: an escalator alone has a dozen. */
  function welded(list) {
    const groups = new Map();
    for (const c of list) {
      const g = c.geometry, plain = Object.values(g.attributes).every(a => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute);
      const key = plain ? [c.kind, c.col, Boolean(g.index), ...Object.keys(g.attributes).sort()].join() : c;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(c);
    }
    return [...groups.values()].map(parts => {
      if (parts.length === 1) return parts[0];
      const geometry = new T.BufferGeometry(), starts = [0];
      for (const c of parts) starts.push(starts.at(-1) + c.geometry.attributes.position.count);
      for (const [name, {itemSize}] of Object.entries(parts[0].geometry.attributes)) {
        const out = new Float32Array(starts.at(-1) * itemSize);
        parts.forEach((c, k) => {
          const from = c.geometry.attributes[name], base = starts[k] * itemSize; out.set(from.array.subarray(0, from.count * itemSize), base);
          if (name === 'position') for (let i = 0; i < from.count; i++) { out[base + i * 3] += c.x; out[base + i * 3 + 1] += c.y; out[base + i * 3 + 2] += c.z; }
        });
        geometry.setAttribute(name, new T.BufferAttribute(out, itemSize));
      }
      if (parts[0].geometry.index) geometry.setIndex(parts.flatMap((c, k) => Array.from(c.geometry.index.array, i => i + starts[k])));
      return {geometry, col: parts[0].col, kind: parts[0].kind, x: 0, y: 0, z: 0};
    });
  }
  const seasonal = {snow: w => w, leaf: w => !w, summer: w => !w, 'green-summer-leafcard': w => !w};
  function finish({sky = [0x5f9fdc, 0xdfeaf2, 0x0b1534, 0x2c4478]} = {}) {
    if (!T) return;
    for (const part of sections) {
      const block = new T.Group();
      block.position.set(part.x, 0, part.z); block.name = part.name; block.visible = false;
      group.add(block); part.block = block;
      for (const b of part.batches.values()) {
        const mesh = new T.InstancedMesh(geometryFor(b.geo), materialFor(b.kind), b.colors.length);
        mesh.instanceMatrix.array.set(b.matrix);
        b.colors.forEach((c, i) => mesh.setColorAt(i, new T.Color(c)));
        mesh.name = b.kind; mesh.computeBoundingSphere();
        if (b.kind.endsWith('pane')) mesh.renderOrder = 2;
        block.add(mesh);
      }
      for (const mesh of lettering(part)) block.add(mesh);
      for (const c of welded(part.custom)) {
        const m = materialFor(c.kind), mesh = new T.InstancedMesh(c.geometry, m, 1);
        mesh.setMatrixAt(0, matrix.makeTranslation(c.x, c.y, c.z));
        mesh.setColorAt(0, new T.Color(c.col)); mesh.name = c.kind; mesh.computeBoundingSphere();
        if (c.kind.endsWith('pane')) mesh.renderOrder = 2;
        block.add(mesh);
      }
      part.fetch = part.models.map(model => ({early: model.early, start: rank => loadParts(model.file, rank).then(parts => {
        for (const [name, source] of parts) {
          const [prefix, group, kind] = name.split('.');
          if (prefix !== model.prefix || model.only && group !== model.only) continue;
          const mesh = new T.InstancedMesh(source.geometry, materialFor(kind, true), model.spots.length);
          model.spots.forEach(({x, y, z, turn}, k) => mesh.setMatrixAt(k, matrix.compose(v.set(x, y, z), q.setFromAxisAngle(up, turn), s3.setScalar(model.scale))));
          mesh.computeBoundingSphere();
          mesh.name = group === 'detail' ? 'detail' : kind; mesh.userData.within = group === 'inside' || model.only ? model.inner : 0;
          if (kind.endsWith('pane')) mesh.renderOrder = 2;
          block.add(mesh);
        }
      }).catch(e => {
        // Without the file, plain masonry stands where the walls stop a visitor.
        console.warn('Missing model ' + model.file, e);
        if (part.inside || !part.hits.length) return;
        const mesh = new T.InstancedMesh(geometryFor('box'), materialFor('brick', false), part.hits.length);
        part.hits.forEach(([x, y, z, w, h, d], k) => { mesh.setMatrixAt(k, matrix.makeScale(w, h, d).setPosition(x, y, z)); mesh.setColorAt(k, new T.Color(0x94503c)); });
        mesh.computeBoundingSphere(); block.add(mesh);
      })}));
      part.batches.clear(); part.custom.length = 0; part.signs.length = 0;
    }
    // Articles are drawn from one instanced set each, refilled as the visitor moves
    // or turns. `shell1` and `shell2` are lighter copies for the middle and far distance.
    const shelves = [];
    const box = [1e9, -1e9, 1e9, -1e9];
    for (const list of stock.values()) for (const p of list) { box[0] = Math.min(box[0], p.x); box[1] = Math.max(box[1], p.x); box[2] = Math.min(box[2], p.z); box[3] = Math.max(box[3], p.z); }
    let fetched = !stock.size;
    const fetchStock = near => loadParts('fittings', near ? 1 : 2).then(parts => {
      for (const [key, list] of stock) {
        const [name, where] = key.split('|'), meshes = [];
        for (const [full, source] of parts) {
          const [prefix, group_, kind] = full.split('.');
          if (prefix !== name) continue;
          const part = group_.replace(/[12]$/, ''), level = Number(group_.slice(part.length));
          const mesh = new T.InstancedMesh(source.geometry, materialFor((where === 'in' ? 'in-' : '') + kind, true), list.length);
          mesh.setColorAt(0, new T.Color(1, 1, 1)); mesh.count = 0; mesh.frustumCulled = true; mesh.name = 'stock'; mesh.userData.noShadow = part !== 'shell';
          if (kind.endsWith('pane')) mesh.renderOrder = 2;
          const last = ['1', '2'].filter(l => parts.has([prefix, part + l, kind].join('.'))).length;
          group.add(mesh); meshes.push({mesh, level, last, reach: {detail: 26, summernear: 10, summer: 46}[part] ?? 90, season: part.replace('near', ''), white: kind !== 'tinted' && !mesh.material.vertexColors});
        }
        shelves.push({list, meshes});
      }
      last = '';
    }).catch(e => console.warn('Missing model fittings', e));
    let last = '';
    const white = new T.Color(1, 1, 1), TURN = Math.PI / 18;
    function restock(x, y, z, light, winter, view) {
      const heading = view ? Math.round(view.yaw / TURN) : 'all';
      const key = [Math.round(x / 3), Math.round(y / 1.5), Math.round(z / 3), light, winter, heading, view && view.half.toFixed(1)].join();
      if (key === last || !shelves.length) return;
      last = key;
      const near = light ? .6 : 1, dx = view && Math.sin(heading * TURN), dz = view && Math.cos(heading * TURN);
      for (const {list, meshes} of shelves) {
        for (const m of meshes) m.n = 0;
        for (const p of list) {
          const dy = Math.max(0, Math.abs(p.y - y) - 1.5) * (y > 60 ? 1 : 5);
          const far = Math.hypot(p.x - x, p.z - z, dy);
          if (far > 90 * near) continue;
          if (view) {
            const a = p.x - view.x, b = p.z - view.z, away = Math.hypot(a, b);
            // Articles reach some 2 m around their origin; the visitor may step 3 m before the next refill.
            if (away > 8 && Math.acos(Math.max(-1, Math.min(1, (a * dx + b * dz) / away))) > view.half + TURN / 2 + Math.asin(5 / away)) continue;
          }
          const level = far < 10 * near ? 0 : far < 30 * near ? 1 : 2;
          for (const m of meshes) {
            if (far > m.reach * near || Math.min(level, m.last) !== m.level || m.season === (winter ? 'summer' : 'winter')) continue;
            m.mesh.instanceMatrix.array.set(p.matrix, m.n * 16); m.mesh.setColorAt(m.n++, m.white ? white : p.color);
          }
        }
        for (const {mesh, n} of meshes) {
          mesh.count = n; mesh.visible = n > 0;
          if (!n) continue;
          for (const [at, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * size); at.needsUpdate = true; }
          mesh.computeBoundingSphere();
        }
      }
    }
    const color = [new T.Color(sky[0]), new T.Color(sky[1]), new T.Color(sky[2]), new T.Color(sky[3])];
    return frame => {
      const {x, y = 0, z, time, night, winter, light} = frame;
      if (!fetched) {
        const away = Math.hypot(Math.max(box[0] - x, 0, x - box[1]), Math.max(box[2] - z, 0, z - box[3]));
        if (away < 130) { fetched = true; fetchStock(away < 45); }
      }
      restock(x, y, z, light, Boolean(winter), frame.view);
      for (const f of ticks) f(frame);
      uniforms.kNight.value = Number(night); uniforms.kWinter.value = Number(winter); uniforms.kTime.value = time;
      uniforms.kSky.value.copy(color[night ? 2 : 0]); uniforms.kHorizon.value.copy(color[night ? 3 : 1]);
      for (const p of sections) {
        // A section may ride along with something: `glide` tells how far it has moved, or null when it is away.
        const slip = p.glide ? p.glide() : 0; if (slip === null) { p.block.visible = false; continue; }
        if (p.glide) p.block.position.x = p.x + slip;
        const dist = Math.hypot(x - p.cx - (p.glide ? slip + group.position.x : 0), z - p.cz);
        p.block.visible = dist < p.far * (light ? .62 : 1);
        if (!p.block.visible) continue;
        if (p.fetch.length) p.fetch = p.fetch.filter(f => dist > f.early * (y > 30 ? 3 : 1) || (f.start(dist < 150 ? 1 : dist < 500 ? 2 : 3), false));
        const level = y >= p.low && y <= p.high;
        for (const m of p.block.children) {
          const rule = seasonal[m.name];
          if (m.name.startsWith('in') || m.name === 'lettering') { m.visible = level && dist < (m.name === 'in-detail' ? p.near : p.rooms) * (light ? .62 : 1); continue; }
          m.visible = (m.name !== 'detail' && m.name !== 'in-detail' || dist < p.near * (light ? .6 : 1)) && (!rule || rule(winter)) && !(m.userData.within && dist > m.userData.within);
        }
      }
    };
  }
  return {place, put, beam, hit, solid, post, floor, stair, railing, lamp, bench, custom, model, prop, sign, describe, finish, tick: f => T && ticks.push(f), materialFor, materials, geometry: geometryFor,
    withParts: (file, f) => T && loadParts(file).then(f).catch(e => console.warn('Missing model ' + file, e)),
    addCol, addSlab, addSlabWithHole, addRamp, addBelt, T, group, at: () => [ox, oz]};
}

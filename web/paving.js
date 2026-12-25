// The array texture of pavings, manhole covers and road lettering, and the
// shader code that lays them (pictures: art/paving.py, plan: paving-plan.js).
import {loadPicture} from './models.js';
import {GUIDE, GUIDES, LAYERS, LETTERS, SIGNS, THEMES, guidePieces} from './paving-plan.js';

const N = 512, NAMES = Object.keys(LAYERS), STONES = NAMES.length;
const RELIEF = STONES, LID = RELIEF + Math.ceil(STONES / 2), LID_RELIEF = LID + 3, MARK = LID_RELIEF + 2, SIGN = MARK + 2, DEPTH = SIGN + 1;
// Average colour of each stone, linear: the street before its pictures arrive.
const MEAN = [[.22, .066, .04], [.024, .027, .034], [.273, .231, .201], [.276, .354, .399], [.303, .329, .348], [.499, .334, .246],
  [.208, .137, .084], [.399, .378, .347], [.266, .214, .148], [.159, .152, .15], [.119, .057, .026]];

/** One texture unit holds everything, since phones only have sixteen. */
export function pavingTexture(T) {
  const plain = new Uint8Array(DEPTH * 4);
  for (let k = 0; k < DEPTH; k++) plain.set(k < STONES ? [...MEAN[k].map(v => Math.sqrt(v) * 255), 190] : k < LID ? [128, 128, 128, 128] : k < LID_RELIEF ? [70, 70, 74, 120] : k < MARK ? [128, 128, 128, 128] : [0, 0, 0, 0], k * 4);
  const make = (data, size) => {
    const t = new T.DataArrayTexture(data, size, size, DEPTH);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  const uniform = {value: make(plain, 1)};
  const sheets = {}, wanted = ['paving', 'paving_n', 'lids', 'lids_n', 'marks'];
  for (const name of wanted) loadPicture(name, image => { sheets[name] = image; if (Object.keys(sheets).length === wanted.length) return assemble(); });

  async function assemble() {
    const data = new Uint8Array(N * N * 4 * DEPTH), canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    const pen = canvas.getContext('2d', {willReadFrequently: true});
    const read = (name, k) => { pen.drawImage(sheets[name], 0, k * N, N, N, 0, 0, N, N); return pen.getImageData(0, 0, N, N).data; };
    const at = k => new Uint8Array(data.buffer, k * N * N * 4, N * N * 4);
    // Roughness travels in the alpha of the colour, two reliefs share a layer.
    const store = (from, relief, k, colour, detail) => {
      const c = read(from, k), r = read(relief, k), out = at(colour + k), n = at(detail + (k >> 1)), o = k % 2 * 2;
      for (let i = 0; i < c.length; i += 4) { out[i] = c[i]; out[i + 1] = c[i + 1]; out[i + 2] = c[i + 2]; out[i + 3] = r[i + 2]; n[i + o] = r[i]; n[i + o + 1] = r[i + 1]; }
    };
    // A breath now and then, so the loading screen keeps moving.
    let since = performance.now();
    const rest = () => performance.now() - since < 30 ? null : new Promise(done => setTimeout(done)).then(() => { since = performance.now(); });
    for (let k = 0; k < STONES; k++) { store('paving', 'paving_n', k, 0, RELIEF); await rest(); }
    for (let k = 0; k < 3; k++) { store('lids', 'lids_n', k, LID, LID_RELIEF); await rest(); }
    for (let k = 0; k < DEPTH - MARK; k++) at(MARK + k).set(read('marks', k));
    const old = uniform.value;
    uniform.value = make(data, N); old.dispose();
  }
  return uniform;
}

export const f = (v, d = 4) => { const s = (+v).toFixed(d); return s.includes('.') ? s : s + '.'; };
const rgb = hex => `vec3(${[16, 8, 0].map(s => f(((hex >> s & 255) / 255) ** 2.2, 3)).join()})`;
const list = (type, name, items) => `const ${type} ${name}[${items.length}] = ${type}[${items.length}](${items.join()});`;
export const glyph = c => LETTERS.indexOf(c);
/** Indices of a word in the lettering sheet. */
const word = text => [...text].map(c => { const k = LETTERS.indexOf(c); if (k < 0) throw Error('Not in the lettering sheet: ' + c); return k; });

/** Slanted views of a picture, read a few times along their long side. Costs a
 * phone a fraction of textureGrad with a filter of its own. Needs `trace`. */
export const tapsGLSL = `
  void footprint(vec2 x, vec2 y, float size, out float n, out float level, out vec2 stride) {
    float a = dot(x, x), b = dot(y, y), long_ = max(a, b), wide = max(min(a, b), 1e-14);
    n = clamp(ceil(sqrt(long_ / wide) - .01), 1., trace ? 6. : 2.); stride = (a > b ? x : y) / n;
    level = .5 * log2(size * size * max(long_ / (n * n), wide));
  }
  vec4 taps(sampler2D s, vec2 u, vec2 x, vec2 y) {
    float n, l; vec2 m; footprint(x, y, float(textureSize(s, 0).x), n, l, m);
    vec4 sum = vec4(0.); for (float i = .5; i < n; i++) sum += textureLod(s, u + m * (i - n * .5), l);
    return sum / n;
  }
  vec4 taps(sampler2DArray s, vec3 u, vec2 x, vec2 y) {
    float n, l; vec2 m; footprint(x, y, float(textureSize(s, 0).x), n, l, m);
    vec4 sum = vec4(0.); for (float i = .5; i < n; i++) sum += textureLod(s, u + vec3(m * (i - n * .5), 0.), l);
    return sum / n;
  }
`;

/** Needs `taps`, `P`, `uWalker`, `uTime`, `uNight`, `hash` and `covered` of the street shader. */
export const pavingGLSL = `
  uniform sampler2DArray tPave;
  uniform float uTime; uniform vec4 uPulse[3]; uniform vec3 uClock;
  vec2 gx, gy;                       // how P.xz changes across one pixel
  ${list('vec2', 'STONE', NAMES.map(n => `vec2(${LAYERS[n].map(v => f(v, 6))})`))}
  ${list('ivec3', 'THEME', Object.values(THEMES).map(t => `ivec3(${t.slice(0, 3)})`))}
  ${list('vec3', 'THEME_LIGHT', Object.values(THEMES).map(t => rgb(t[3])))}
  ${list('vec3', 'GUIDE_LIGHT', GUIDES.map(g => rgb(g.colour)))}
  ${list('int', 'GUIDE_SIGN', GUIDES.map(g => SIGNS[g.sign]))}
  ${list('vec3', 'GUIDE_WAY', GUIDES.map(g => `vec3(${[g.side, g.slot * GUIDE.apart, g.end].map(v => f(v, 3))})`))}
  ${list('vec4', 'BRANCH', guidePieces().map(p => `vec4(${p.slice(0, 4).map(v => f(v, 2))})`))}
  ${list('int', 'BRANCH_OF', guidePieces().map(p => p[4]))}
  ${list('int', 'BUS_ONLY', word('バス専用'))}
  ${list('int', 'HALT', word('止まれ'))}
  ${list('int', 'WALKERS', word('歩行者優先'))}

  // Colour and relief of one place, read together.
  void pair(vec2 u, float colour, float relief, vec2 x, vec2 y, out vec4 c, out vec4 r) {
    float n, l; vec2 m; footprint(x, y, float(textureSize(tPave, 0).x), n, l, m);
    c = r = vec4(0.);
    for (float i = .5; i < n; i++) { vec2 at = u + m * (i - n * .5); c += textureLod(tPave, vec3(at, colour), l); r += textureLod(tPave, vec3(at, relief), l); }
    c /= n; r /= n;
  }
  // One stone at p metres. turned: the pattern runs along z instead of x.
  // relief: tilt along x, tilt against z (as the finishes store it), roughness.
  void pave(int k, vec2 p, bool turned, out vec3 colour, out vec3 relief) {
    vec2 s = 1. / STONE[k], dx = (turned ? gx.yx : gx) * s, dy = (turned ? gy.yx : gy) * s; p = (turned ? p.yx : p) * s;
    vec4 c, r; pair(p, float(k), ${f(RELIEF, 1)} + float(k / 2), dx, dy, c, r);
    vec2 n = k % 2 == 0 ? r.xy : r.zw;
    colour = c.rgb * c.rgb; relief = vec3(turned ? n.yx : n, c.a); relief.y = 1. - relief.y;
  }
  // Ink of letter k at g (0..1, y up). dx, dy: change of g across one pixel.
  float inked(vec4 t, int channel, float d, float gain) {
    float v = channel == 0 ? t.r : channel == 1 ? t.g : t.b, w = clamp(d * gain, .12, .5);
    return smoothstep(.5 - w, .5 + w, v) * smoothstep(.34, .14, d);
  }
  float letter(int k, vec2 g, vec2 dx, vec2 dy) {
    if (g.x < 0. || g.x > 1. || g.y < 0. || g.y > 1.) return 0.;
    int spot = k % 16;
    vec2 uv = (vec2(spot % 4, spot / 4) + clamp(g, .01, .99)) * .25;
    return inked(taps(tPave, vec3(uv, ${f(MARK, 1)} + float(k / 48)), dx * .25, dy * .25), k % 48 / 16, sqrt(length(dx) * length(dy)), 24.);
  }
  float sign_(int k, vec2 g, vec2 dx, vec2 dy) {
    if (g.x < 0. || g.x > 1. || g.y < 0. || g.y > 1.) return 0.;
    int spot = k % 4;
    vec2 uv = (vec2(spot % 2, spot / 2) + clamp(g, .006, .994)) * .5;
    return inked(taps(tPave, vec3(uv, ${f(SIGN, 1)}), dx * .5, dy * .5), k % 12 / 4, sqrt(length(dx) * length(dy)), 40.);
  }
  // Manhole cover k at g (0..1). Its axes in the world: right and up.
  void casting(int k, vec2 g, vec2 dx, vec2 dy, vec2 right, vec2 up, out vec3 colour, out vec3 relief) {
    int page = k / 4, spot = k % 4;
    vec2 uv = (vec2(spot % 2, spot / 2) + clamp(g, .002, .998)) * .5;
    vec4 c, r; pair(uv, ${f(LID, 1)} + float(page), ${f(LID_RELIEF, 1)} + float(page / 2), dx * .5, dy * .5, c, r);
    vec2 n = (page % 2 == 0 ? r.xy : r.zw) * 2. - 1.; n = right * n.x + up * n.y;
    colour = c.rgb * c.rgb; relief = vec3(.5 + .5 * n.x, .5 - .5 * n.y, c.a);
  }
  float segment(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }

  // A snow crystal of radius r: signed distance to its ink. No two ids look alike.
  float crystal(vec2 p, float r, float id) {
    p = abs(p) / r;
    const vec2 fold = vec2(-.5, .8660254), limb = vec2(.5, .8660254);
    float over = dot(p, fold); if (over > 0.) p -= 2. * over * fold;
    p.y = abs(p.y);
    vec4 k = fract(id * vec4(7.13, 13.7, 29.3, 3.77));
    float w = .0085, d = abs(p.y) - w * mix(1.5, .8, p.x);                       // stem
    d = max(d, p.x - .985);
    // Six pairs of limbs in a rhythm of their own; long ones carry twigs.
    float hull = .55 + .45 * k.x;
    for (int i = 0; i < 6; i++) {
      float at = .20 + .125 * float(i), grow = (.5 + .5 * sin(float(i) * (1.3 + 2.2 * k.y) + k.z * 6.28)) * (1. - at * .72) * .42 * hull + .035;
      vec2 q = p - vec2(at, 0.); float s = dot(q, limb), t = abs(dot(q, vec2(-limb.y, limb.x)));
      d = min(d, max(t - w * .85, max(-s, s - grow)));
      if (grow > .15) d = min(d, max(abs(dot(q - limb * grow * .62, vec2(0., 1.))) - w * .7, max(-(q.x - limb.x * grow * .62), q.x - limb.x * grow * .62 - grow * .30)));
    }
    float hex = dot(p, vec2(.8660254, .5));
    d = min(d, abs(hex - .10 - .05 * k.w) - w * 1.2);
    if (k.y > .4) d = min(d, abs(hex - .33 - .08 * k.z) - w * .7);
    if (k.x > .5) d = min(d, hex - .055);
    d = min(d, max(abs(length(p - vec2(.93, 0.)) - .035) - w * .6, 0.) + step(k.w, .4));
    return d * r;
  }
  // Rings that run out from the last footsteps.
  float pulse(vec2 p) {
    float sum = 0.;
    for (int k = 0; k < 3; k++) { float r = distance(p, uPulse[k].xy) - uPulse[k].z * 7.; sum += uPulse[k].w * exp(-r * r * 1.4) / (1. + uPulse[k].z * 1.2); }
    return sum;
  }
  // Lines from the station. Gives the cover of light, its colour and the sign discs.
  float swerve(float z) { vec3 d = abs(z + vec3(564., 324., 44.)); return 2.85 * (1. - smoothstep(13.6, 17.6, min(d.x, min(d.y, d.z)))); }
  vec4 guide(vec2 p, vec2 e, out float metal, out float ink) {
    vec4 best = vec4(0.); metal = ink = 0.;
    float bend = ${f(GUIDE.spine)} + swerve(p.y), side = p.x < 0. ? -1. : 1., off = abs(p.x) - bend;
    if (abs(off) < 1.2 && p.y > ${f(GUIDE.start)}) for (int k = side < 0. ? 0 : 3; k < (side < 0. ? 3 : 6); k++) {
      vec3 way = GUIDE_WAY[k];
      if (p.y > way.z + .07) continue;
      float d = off - way.y * (1. - .28 * swerve(p.y) / 2.85), on = covered(d, e.x, .055);
      metal = max(metal, covered(d, e.x, .10));
      if (on > best.a) best = vec4(GUIDE_LIGHT[k] * (.35 + 1.5 * exp(-6. * fract(p.y / 26. - uTime * .22 + float(k) * .31))), on);
    }
    for (int k = 0; k < ${guidePieces().length}; k++) {
      vec4 s = BRANCH[k]; vec2 lo = min(s.xy, s.zw), hi = max(s.xy, s.zw);
      vec2 q = max(lo - p, p - hi);
      if (max(q.x, q.y) > .2) continue;
      bool ew = hi.x - lo.x > hi.y - lo.y;
      float d = ew ? p.y - s.y : p.x - s.x, w = ew ? e.y : e.x, along = ew ? abs(p.x - s.x) : abs(p.y - s.y), on = covered(d, w, .055) * step(max(q.x, q.y), .055);
      metal = max(metal, covered(d, w, .10) * step(max(q.x, q.y), .1));
      if (on > best.a) best = vec4(GUIDE_LIGHT[BRANCH_OF[k]] * (.35 + 1.5 * exp(-6. * fract(along / 26. - uTime * .22))), on);
    }
    // Every 40 m the lines pass through their signs.
    float row = mod(p.y + 590., 40.);
    if (row < 5.4 && abs(off) < 1.2 && p.y > -592. && swerve(p.y) < .01) for (int k = side < 0. ? 0 : 3; k < (side < 0. ? 3 : 6); k++) {
      vec3 way = GUIDE_WAY[k];
      if (p.y > way.z - 6.) continue;
      vec2 c = vec2(-(p.x - side * (bend + way.y)), row - 1. - 1.5 * float(k % 3));
      float r = length(c), px = max(e.x, e.y), disc = clamp((.62 - r) / px + .5, 0., 1.);
      if (disc <= 0.) continue;
      float icon = sign_(GUIDE_SIGN[k], c / .86 + .5, vec2(-gx.x, gx.y) / .86, vec2(-gy.x, gy.y) / .86), rim = covered(r - .575, px, .03);
      best = mix(best, vec4(GUIDE_LIGHT[k] * mix(.22, 1.5, max(icon, rim)), 1.), disc); ink = max(ink, disc);
    }
    return best;
  }
`;

/** What the light in the ground answers to: footsteps, landings, trams and the clock. */
export function createFootlights({uTime, uPulse, uClock, uTrams}) {
  const rings = uPulse.value;
  let next = 0, walked = 0, falling = 0, lastX = null, lastZ = 0;
  const ring = (x, z, strength) => { rings[next].set(x, z, 0, strength); next = (next + 1) % rings.length; };
  return {
    ring,
    step(dt, {x, y, z, vy}) {
      for (const r of rings) { r.z += dt; r.w = Math.max(0, r.w - dt * .42); }
      const gone = lastX === null ? 0 : Math.hypot(x - lastX, z - lastZ);
      lastX = x; lastZ = z;
      if (falling < -2 && Math.abs(vy) < .05 && Math.abs(y) < .1) ring(x, z, 1.6);
      falling = vy;
      if (gone > 2 || Math.abs(y) > .1) { walked = 0; return; }
      walked += gone;
      if (walked > 2.6) { walked = 0; ring(x, z, .75); }
    },
    draw(time, state, trams) {
      uTime.value = time % 3600;
      const minutes = Date.now() / 60000 + 540, turn = Math.PI * 2;
      uClock.value.set(minutes / 720 % 1 * turn, minutes / 60 % 1 * turn, Math.floor(minutes * 60 % 60) / 60 * turn);
      trams.forEach((car, k) => uTrams.value[k]?.set(car.position.x, car.position.z, 0, 0));
    }
  };
}

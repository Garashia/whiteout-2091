// The street plane: every block with its own paving, every street with its own
// use (paving-plan.js), lit by the same sun and lamps as the buildings. Wet surfaces trace the previous frame, so signs and
// lit windows are mirrored where they really stand.
import {CANAL, PIT} from './ground.js';
import {footprintShader} from './snow.js';
import {tramRailsGLSL} from './tram-loop.js';
import {sunGLSL} from './light.js';
import {finishTextures} from './surfaces.js';
import {picture, traceGLSL} from './trace.js';
import {f, glyph, pavingGLSL, pavingTexture, tapsGLSL} from './paving.js';
import {CROSSING, DIAL, THEME_NAMES} from './paving-plan.js';

export function streetUniforms(T) {
  const out = {...picture, uAmb: {value: new T.Color()}, uSunE: {value: new T.Color()}, uSkyTop: {value: new T.Color()},
    tPave: pavingTexture(T), uTime: {value: 0}, uClock: {value: new T.Vector3()}, uPulse: {value: [0, 1, 2].map(() => new T.Vector4())}, uTrams: {value: [0, 1, 2].map(() => new T.Vector4(1e4, 1e4, 0, 0))}};
  for (const [key, name] of [['Asphalt', 'asphalt'], ['Snow', 'snow'], ['Turf', 'turf']]) {
    const t = finishTextures(T, name);
    out['t' + key] = {value: t.map}; out['n' + key] = {value: t.relief};
  }
  return out;
}

export const streetFragment = holes => `
  uniform sampler2D cityMap, uSnowField;
  uniform sampler2D tAsphalt, nAsphalt, tSnow, nSnow, tTurf;
  uniform float uSnowDepth;
  ${footprintShader}
  uniform vec4 uTrams[3];
  ${tramRailsGLSL}
  ${sunGLSL}
  uniform vec4 uHoles[${holes}];
  uniform vec3 uWalker;
  uniform float uNight, uTreeLed, uCurbSnow, uFogDens;
  uniform float uLitter;
  uniform vec3 uFogCol, uSkyCol, uSkyTop, uParkCol, uAmb, uSunE;
  varying vec3 P;

  float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float soft(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+vec2(1)),f.x),f.y); }
  // Share of a pixel of width w at distance d that lies on a line of half width h.
  float covered(float d, float w, float h){ return clamp((min(d + w * .5, h) - max(d - w * .5, -h)) / w, 0., 1.); }
  vec4 cellInfo(vec2 c){
    vec2 uv = (c + 32.5) / 64.0;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0, 0.0, 0.0, 7.0/255.0);
    return texture2D(cityMap, uv);
  }
  ${traceGLSL}
  ${tapsGLSL}
  ${pavingGLSL}
  // March through last frame's picture. Rays that leave it see the sky.
  vec3 mirror(vec3 from, vec3 d, float rough){
    vec3 sky = mix(uFogCol, mix(uSkyCol, uSkyTop, .7), sqrt(clamp(d.y * 1.4, 0., 1.)));
    sky = mix(sky, mix(vec3(.16,.19,.23), vec3(.018,.026,.05), uNight), (1. - smoothstep(.12, .30, d.y)) * .7);
    vec4 seen = tracePicture(from, d, rough);
    return mix(sky, seen.rgb, seen.a);
  }

  // Everything painted, laid or lit on the ground collects here.
  vec3 albedo, relief, glow; float wetness, heat;
  void lay(vec3 colour, vec3 tilt, float on){ albedo = mix(albedo, colour, on); relief = mix(relief, tilt, on); }
  void paint(vec3 colour, float on, float worn){ albedo = mix(albedo, colour, on * worn); relief = mix(relief, vec3(.5, .5, .62), on * worn * .7); }
  void stones(int k, vec2 p, bool turned, float on){
    if (on < .004) return;
    vec3 c, r; pave(k, p, turned, c, r); lay(c, r, on);
  }
  // Main stone k with share m of stone l laid into it.
  void inlay(int k, int l, vec2 p, bool turned, float m){ if (m < .996) stones(k, p, turned, 1.); stones(l, p, turned, m < .996 ? max(m, 0.) : 1.); }
  float every(float x, float period){ return abs(mod(x + period * .5, period) - period * .5); }
  void tarmac(vec2 p, float macro, float patches, float tone){
    vec3 c = taps(tAsphalt, p / 4., gx / 4., gy / 4.).rgb * mix(1.25, 2.0, macro) * mix(.86, 1.12, patches) * tone;
    lay(c, taps(nAsphalt, p / 4., gx / 4., gy / 4.).xyz, 1.);
  }
  // Character n of "north 3 jo" (row 0) or "west 4 chome" (row 1) of a block; -1 is blank.
  int address(ivec2 at, int row, int n){
    int number = row == 0 ? abs(at.y) : at.x <= 0 ? 1 - at.x : at.x, digits = number > 9 ? 2 : 1;
    if (row == 0 && at.y == 0) return n == 0 ? ${glyph('大')} : n == 1 ? ${glyph('通')} : -1;
    if (n == 0) return row == 0 ? (at.y < 0 ? ${glyph('北')} : ${glyph('南')}) : at.x <= 0 ? ${glyph('西')} : ${glyph('東')};
    if (n <= digits) return digits == 1 ? number : n == 1 ? number / 10 : number % 10;
    n -= digits + 1;
    return row == 0 ? (n == 0 ? ${glyph('条')} : -1) : n == 0 ? ${glyph('丁')} : n == 1 ? ${glyph('目')} : -1;
  }

  void main(){
    for (int i = 0; i < ${holes}; i++) {
      if (P.x > uHoles[i].x && P.x < uHoles[i].z && P.z > uHoles[i].y && P.z < uHoles[i].w) discard;
    }
    vec2 cell = floor(P.xz / 120.0);
    vec4 here = cellInfo(cell);
    float zone = floor(here.a * 255.0 + 0.5);
    vec2 local = P.xz - (cell * 120.0 + 60.0), q = abs(local);
    if (cell.x == ${CANAL.cell.toFixed(1)} && abs(cell.y) < 24.5 && q.x < ${CANAL.half.toFixed(1)} && q.y < ${CANAL.end.toFixed(1)}) discard;
    if (abs(P.x - ${PIT.x.toFixed(1)}) < ${PIT.half.toFixed(1)} && abs(P.z + ${(-PIT.z).toFixed(1)}) < ${PIT.half.toFixed(1)}) discard;
    // a: distance from the axis of the nearest street, b: from the street that crosses it.
    float a = min(60.0 - q.x, 60.0 - q.y), b = max(60.0 - q.x, 60.0 - q.y);
    vec3 V = normalize(P - cameraPosition);
    float far = distance(P, cameraPosition), near = distance(P.xz, uWalker.xz) + abs(uWalker.y) * 3.;
    gx = dFdx(P.xz); gy = dFdy(P.xz);
    vec2 da = vec2(dFdx(a), dFdy(a)), db = vec2(dFdx(b), dFdy(b)), e = abs(gx) + abs(gy) + .002;
    float ea = abs(da.x) + abs(da.y) + .002, eb = abs(db.x) + abs(db.y) + .002;

    // Both neighbours decide whether this strip is a street or a woodland lane.
    bool ns = q.x > q.y;
    vec2 over = ns ? vec2(sign(local.x), 0.) : vec2(0., sign(local.y));
    vec4 there = cellInfo(cell + over);
    float next = floor(there.a * 255. + .5);
    vec2 turn = ns ? vec2(0., sign(local.y)) : vec2(sign(local.x), 0.);
    bool wild = zone == 7. && next == 7.;
    bool deepWild = wild && b < 17. && floor(cellInfo(cell + turn).a * 255. + .5) != 7. ? false : wild;
    int seed = int(here.b * 255. + .5), theme = int(here.r * 255. + .5) & 15;
    vec4 owner = (ns ? local.x > 0. : local.y > 0.) ? there : here;       // the block that names this street
    int code = int(owner.g * 255. + .5), kind = ns ? code & 15 : code >> 4;
    // Traffic keeps left: on this half of the street it either nears the crossing or leaves it.
    bool ahead = (ns ? local.y < 0. : local.y > 0.) == (local.x > 0.);
    vec3 light0 = THEME_LIGHT[theme];

    float patches = soft(P.xz * .11), fine = soft(P.xz * 1.7), macro = soft(P.xz * .023 + 5.);
    vec3 n = vec3(0., 1., 0.);
    float along = ns ? P.z : P.x, vary = hash(cell + 3.7);
    albedo = glow = vec3(0.); relief = vec3(.5, .5, .9); heat = 0.; wetness = .16 + .26 * smoothstep(.45, .8, patches) + .12 * (1. - fine);

    bool parkWalk=P.x>-1210. && P.x<250. && (abs(P.z-34.)<2. || abs(P.z-86.)<2.);
    bool arcadeWalk=P.x>-590. && P.x<230. && abs(P.z-300.)<3.;
    bool kita3=P.x>-525. && P.x< -150. && abs(P.z+300.)<3.;
    bool crossing=parkWalk||arcadeWalk||kita3;
    bool junction = !deepWild && max(a, b) < 12. && (b < 9. || a >= 9. && length(12. - vec2(a, b)) > 3.);
    // Like a, but it follows the kerb round the corner.
    float round_ = max(a, b) < 12. ? 12. - length(12. - vec2(a, b)) : a, er = max(ea, max(a, b) < 12. ? eb : 0.);
    bool avenue = abs(P.x) < 16.5 && P.z > -604. && P.z < 480.;
    if (deepWild) {
      // Campus and forest lane, 5 m of bound gravel between verges.
      float lane = 1. - smoothstep(2.3, 2.9, a + .5 * (fine - .5));
      vec3 turf = taps(tTurf, P.xz / 3., gx / 3., gy / 3.).rgb * mix(.7, 1.15, patches) * uParkCol * 1.6;
      lay(turf, vec3(.5, .5, .9), 1.); stones(8, P.xz, false, lane);
      albedo *= 1. - .22 * lane * (1. - smoothstep(.15, .5, abs(a - .85)));
      wetness = .05;
    } else if (junction) {
      // Every crossing of the city carries a snow crystal of its own.
      vec2 corner = cell + step(0., local), c = P.xz - corner * 120.;
      float id = hash(corner + 17.3), r = length(c), size = 5.4 + 1.5 * hash(corner + 5.1);
      tarmac(P.xz, macro, patches, .86);
      bool scramble = corner == vec2(0., 3.);
      if (scramble) {
        // Susukino: straight over the middle in every direction.
        for (int k = 0; k < 2; k++) {
          float s = k == 0 ? 1. : -1.; vec2 w = vec2(c.x + s * c.y, c.x - s * c.y) * .7071;
          float bars = covered(every(w.x, 1.1), (e.x + e.y) * .7, .27) * clamp((2. - abs(w.y)) / (e.x + e.y) + .5, 0., 1.);
          paint(vec3(.70, .70, .67), bars, .9); heat = max(heat, step(abs(w.y), 2.2) * .8);
          float rim = covered(abs(w.y) - 2.12, (e.x + e.y) * .7, .05);
          glow += (k == 0 ? vec3(1., .10, .42) : vec3(.10, .75, 1.)) * rim * (.5 + .5 * sin(w.x * 1.6 - uTime * 4.));
        }
      } else {
        int base = id < .45 ? 1 : id < .7 ? 7 : id < .86 ? 0 : 2;
        float px = max(e.x, e.y), disc = clamp((size + .55 - r) / px + .5, 0., 1.), d = crystal(c, size, id);
        float ink = clamp((.5 * px - d) / px, 0., 1.) * disc, rim = covered(r - size - .38, px, .10);
        // Old quarters keep their stone blocks round it.
        if (corner.x > 3.5 && corner.x < 7.5 && corner.y > -5.5 && corner.y < -1.5) stones(9, P.xz, false, 1.);
        stones(base, P.xz, false, disc);
        vec3 glass = mix(vec3(.45, .80, 1.), vec3(.75, .62, 1.), hash(corner + 2.9));
        lay(base == 1 ? vec3(.52, .57, .60) : base == 7 ? vec3(.035, .09, .14) : vec3(.60, .58, .53), vec3(.5, .5, .25), max(ink, rim) * .94);
        lay(vec3(.02), vec3(.5, .5, .5), covered(r - size - .55, px, .025) * .8);
        float beat = .55 + .45 * sin(uTime * .9 - r * .8 + id * 40.);
        glow += glass * max(ink, rim * .8) * (.34 + .75 * beat + .9 * smoothstep(14., 3., near) + 1.2 * pulse(P.xz));
        heat = max(heat, disc * .82);
      }
    } else if (a < 9.0) {
      float worn = .62 + .38 * smoothstep(.22, .5, fine * .6 + patches * .5), lane = abs(mod(a, 4.5) - 2.25);
      vec2 g = vec2(-a, ahead ? -b : b), dx = vec2(-da.x, ahead ? -db.x : db.x), dy = vec2(-da.y, ahead ? -db.y : db.y);   // right, forward
      bool open = !crossing && b > 17.;
      vec3 white = vec3(.68, .68, .65);
      if (kind == 4) {
        // Old carriageway: stone blocks, with granite tracks for the wheels of carts.
        stones(9, P.xz, ns, 1.); wetness = .10 + .2 * patches;
        float track = covered(lane - .79, ea, .30);
        stones(7, P.xz, ns, track * .9); albedo *= 1. - .22 * track;
      } else if (kind == 6) {
        // Shared street: the paving of the block runs across, traffic is a guest.
        float weave = abs(mod(b + 40., 14.) - 7.), island = covered(a - 1.1 * weave, ea * 1.6, .32);
        ivec3 across = THEME[int(owner.r * 255. + .5) & 15];
        inlay(across.y == 9 ? 7 : across.y, across.x, P.xz, ns, max(island, covered(every(b, 7.), eb, .22)));
        wetness *= .7;
      } else {
        float tone = kind == 7 ? 1.28 : kind == 2 || kind == 5 ? .80 : 1.;
        tarmac(P.xz, macro, patches, tone);
        // Utility trenches and resurfaced lengths, with a bead of sealant round them.
        vec2 cut = P.xz / vec2(17., 23.) + vec2(0., .5), id = floor(cut), rim = (.5 - abs(fract(cut) - .5)) * vec2(17., 23.);
        float mend = step(kind == 7 ? .52 : .78, hash(id + 3.));
        albedo *= mix(1., .66 + .5 * hash(id), mend * .8);
        albedo = mix(albedo, vec3(.012), mend * covered(min(rim.x, rim.y), max(e.x, e.y), .035) * .8);
      }
      // Darkened wheel paths and an oil line down each lane.
      if (kind != 4 && kind != 6) albedo *= 1. - .16 * (1. - smoothstep(.12, .55, abs(lane - .79))) - .14 * (1. - smoothstep(.0, .5, lane));
      wetness += .14 * smoothstep(8., 9., a);
      float rails = tramLane(P.xz), bed = kind == 1 && abs(rails) < 4.7 && (P.x > -5. && P.x < 365.) && (P.z > -485. && P.z < 365.) ? clamp((4.55 - abs(rails)) / max(ea, eb) + .5, 0., 1.) : 0.;

      if (kind == 2 && open) {
        float bus = covered(a - 6.55, ea, 1.72) * smoothstep(20., 20. + eb, b);
        albedo = mix(albedo, vec3(.21, .062, .040) * mix(.8, 1.25, macro), bus * .82);
        float v = (ahead ? 52. - b : b - 30.) / 3.3, r = mod(v, 1.); int line = int(floor(v));
        if (line >= 0 && line < 4 && abs(a - 6.55) < .8) paint(white, letter(BUS_ONLY[3 - line], vec2((6.55 - a) / 1.6 + .5, r * 1.25 - .125), vec2(dx.x / 1.6, dx.y * .379), vec2(dy.x / 1.6, dy.y * .379)), worn);
      }
      if (kind == 3 && open) {
        float strip = covered(a - 7.45, ea, .82);
        albedo = mix(albedo, vec3(.030, .115, .235) * mix(.85, 1.2, macro), strip * .88);
        float v = mod(b, 24.);
        if (v > 9. && v < 11.) paint(white, sign_(3, vec2((7.45 - a) / 1.3 + .5, (ahead ? 11. - v : v - 9.) / 2.), vec2(dx.x / 1.3, dx.y * .5), vec2(dy.x / 1.3, dy.y * .5)), worn);
        // Arrow feathers between the bicycles.
        float w = mod(ahead ? -b : b, 6.) - 1.2 + abs(a - 7.45) * 1.2;
        if (v < 8. || v > 12.) paint(white, covered(w, eb + ea, .16) * step(abs(a - 7.45), .5), worn * .85);
      }
      if (kind == 5 && open) {
        // Charging lane: coils under glass, their light runs with the traffic.
        float v = mod(b, 7.), x = a - 2.25;
        vec2 box = abs(vec2(x, v - 3.5)) - vec2(.62, 2.1); float d = length(max(box, 0.)) + min(max(box.x, box.y), 0.) - .25;
        float plate = clamp(-d / (ea + eb) + .5, 0., 1.), edge = covered(d + .06, ea + eb * .5, .045);
        lay(vec3(.045, .050, .056), vec3(.5, .5, .4), plate); lay(vec3(.42, .50, .52), vec3(.5, .5, .4), edge);
        float run = fract((ahead ? b : -b) / 42. + uTime * .35), chevron = covered(mod((ahead ? -b : b) + abs(x) * 1.1, 1.75) - .8, ea + eb, .07) * step(abs(x), .5) * plate;
        glow += light0 * (edge * (.10 + 1.3 * exp(-5. * run)) + chevron * (.05 + 1.1 * exp(-5. * run)));
      }
      if (kind == 7 && open) {
        // School route: green edge, a speed in the lane, and a word at the end.
        albedo = mix(albedo, vec3(.045, .17, .085) * mix(.8, 1.2, macro), covered(a - 7.75, ea, .62) * .8);
        float v = ahead ? 21. - b : -1.;
        if (v > 0. && v < 2.9) { float k = (8.1 - a) / 2.4; if (k > 0. && k < 3.) paint(white, letter(HALT[int(k)], vec2(fract(k), v / 2.9), vec2(dx.x / 2.4, dx.y / 2.9), vec2(dy.x / 2.4, dy.y / 2.9)), worn); }
      }
      if (kind == 0 || kind == 3 || kind == 7) {
        // Speed limit in the lane, leaving the crossing.
        float v = ahead ? -1. : (b - 36.) / 3.6, k = (3.55 - a) / 1.35;
        if (v > 0. && v < 1. && k > 0. && k < 2.) paint(vec3(.72, .40, .06), letter(k < 1. ? (kind == 0 ? 5 : 3) : 0, vec2(fract(k), v), vec2(dx.x / 1.35, dx.y / 3.6), vec2(dy.x / 1.35, dy.y / 3.6)), worn);
      }
      if (kind == 6 && open) {
        float v = (ahead ? 56. - b : b - 34.) / 2.9; int line = int(floor(v));
        if (line >= 0 && line < 5 && abs(a - 4.5) < .95) paint(white, letter(WALKERS[4 - line], vec2((4.5 - a) / 1.9 + .5, fract(v) * 1.2 - .1), vec2(dx.x / 1.9, dx.y * .414), vec2(dy.x / 1.9, dy.y * .414)), worn);
      }
      if (open && kind != 4 && kind != 6) {
        if (kind == 2) paint(vec3(.74, .44, .06), covered(a - .16, ea, .065), worn);
        else if (kind != 1 && kind != 7) paint(white, covered(a, ea, .075) * step(mod(b, 10.), 5.5), worn);
        if (kind != 7 && kind != 1) paint(white, covered(a - 4.5, ea, .07) * (ahead && b < 34. ? 1. : step(mod(b, 12.), 5.)), worn);
        paint(white, covered(a - 8.38, ea, .07), worn);
        if (kind != 7 && ahead) for (int k = 0; k < 2; k++) {
          float v = (28. + 24. * float(k) - b) / 5.4; vec2 s = vec2(1. / 1.9, 1. / 5.4);
          if (v < 0. || v > 1.) continue;
          bool inner = a < 4.5; float mid = inner ? (kind == 5 || kind == 1 ? -9. : 2.25) : 6.6;
          if (kind == 3 && !inner) mid = 5.6;
          paint(white, sign_(inner ? (seed % 3 == 0 ? 0 : 2) : 1, vec2((mid - a) * s.x + .5, v), dx * s, dy * s), worn);
        }
      }
      if (bed > 0.) {
        // The tram has its own ground: turf along the park and the canal, setts elsewhere.
        bool lawn = b > 18. && !crossing && (P.x > 340. || P.z > -112. && P.z < 112.);
        if (lawn) lay(taps(tTurf, P.xz / 3., gx / 3., gy / 3.).rgb * mix(.7, 1.1, patches) * uParkCol * 1.6, vec3(.5, .5, .9), bed);
        else { stones(9, P.xz, ns, bed); albedo *= mix(1., .82, bed); }
        lay(vec3(.42, .41, .39), vec3(.5, .5, .7), covered(abs(rails) - 4.55, max(ea, eb), .12));
        wetness = lawn ? .05 : .2;
        float call = 0.; for (int k = 0; k < 3; k++) call += exp(-max(distance(P.xz, uTrams[k].xy) - 8., 0.) / 15.);
        float thread = covered(abs(rails) - 4.72, max(ea, eb), .045);
        glow += mix(vec3(.10, .85, .75), vec3(1., .55, .15), clamp(call, 0., 1.)) * thread * (.16 + 1.6 * clamp(call, 0., 1.) * (.6 + .4 * sin(uTime * 7. + along * .8)));
      }
      // Crossings: bars, a stop line for those who arrive, and two threads of light.
      float bars = covered(every(a, .95), ea, .235) * step(a, 8.4);
      float walk = crossing ? 1. : covered(b - ${f((CROSSING.from + CROSSING.to) / 2)}, eb, ${f((CROSSING.to - CROSSING.from) / 2)});
      if (walk > 0.) {
        paint(white, bars * walk, .72 + .28 * worn); heat = max(heat, walk * .72);
        if (crossing && kind != 4) albedo = mix(albedo, albedo * vec3(1.5, .8, .62), .35);
      }
      if (!crossing && ahead && kind != 6) paint(white, covered(b - ${f(CROSSING.stop + .22)}, eb, .22) * step(a, 8.4) * step(.3, a), worn);
      float rim = crossing ? 0. : covered(abs(b - ${f((CROSSING.from + CROSSING.to) / 2)}) - ${f((CROSSING.to - CROSSING.from) / 2 + .2)}, eb, .05) * step(a, 8.7);
      if (rim > 0.) {
        lay(vec3(.30, .36, .38), vec3(.5, .5, .4), rim); heat = max(heat, rim);
        glow += mix(vec3(.55, .85, 1.), light0, .35) * rim * (.14 + 1.6 * smoothstep(15., 4., near) * (.75 + .25 * sin(a * 2.4 - uTime * 5.)));
      }
      // One iron cover in each half.
      vec2 at = vec2(3.1 + float(seed % 3) * 1.3, 35. + mod(float(seed * 5), 38.)); vec2 m = (g - vec2(-at.x, ahead ? -at.y : at.y)) / .70 + .5;
      if (kind != 1 && !crossing && max(abs(m.x - .5), abs(m.y - .5)) < .52) {
        vec3 c, r; vec2 right = ns ? vec2(sign(local.x), 0.) : vec2(0., sign(local.y)), up = (ns ? vec2(0., sign(local.y)) : vec2(sign(local.x), 0.)) * (ahead ? 1. : -1.);
        float in_ = clamp((.5 - length(m - .5)) / (length(dx) / .7) + .5, 0., 1.);
        casting((seed + (ahead ? 3 : 8)) % 12, m, dx / .7, dy / .7, right, up, c, r); lay(c * mix(vec3(1.), vec3(.55), .3), r, in_); heat = max(heat, in_); wetness = mix(wetness, .24, in_);
      }
    } else if (a < 16.5) {
      // Pavement: a strip of accent stone by the kerb, then the pattern of the block.
      int one = THEME[theme].x, two = THEME[theme].y, style = THEME[theme].z;
      float w = a - 9.95, t = along + vary * 40., m = 0., lamp = 0., stripEdge = covered(round_ - 9.95, er, .012), wide = ns ? e.y : e.x;
      if (style == 0) {
        float d = every(t, 7.2); m = covered(d, wide, .45); lamp = covered(d, wide, .022) * step(10.5, a) * step(a, 15.8);
      } else if (style == 1) {
        // Stones scattered from the kerb inwards, like drifting snow; a few are glass.
        vec2 id = floor(vec2(t / 1.2, a / .6)); float h = hash(id + 9.), in_ = clamp(1. - w / 5.2, 0., 1.);
        m = step(h, in_ * in_ * .62) * smoothstep(80., 40., far) + in_ * in_ * .62 * smoothstep(40., 80., far);
        vec2 f = (fract(vec2(t / 1.2, a / .6)) - .5) * vec2(1.2, .6);
        lamp = step(.972, h) * clamp((.5 - abs(f.x)) / wide + .5, 0., 1.) * clamp((.20 - abs(f.y)) / ea + .5, 0., 1.) * smoothstep(70., 40., far) * (.5 + .5 * sin(uTime * 1.3 + h * 900.));
      } else if (style == 2) {
        float d = every(t, 4.8), c = min(abs(a - 10.6), abs(a - 15.9)); m = max(covered(d, wide, .15), covered(c, ea, .15));
        lamp = covered(d, wide, .07) * covered(c, ea, .07);
      } else if (style == 3) {
        float d = a - 13.2 - 1.5 * sin(t * .19) - .5 * sin(t * .47 + vary * 9.); m = clamp(.5 - d / (ea + wide), 0., 1.); lamp = covered(d, ea + wide * .4, .03);
      } else if (style == 4) {
        float d = every(t, 6.) + abs(a - 13.2) * 1.05 - 2.1; m = clamp(.5 - d / (ea + wide), 0., 1.); lamp = covered(d + .28, ea + wide, .03);
      } else {
        // Circuit: traces that step sideways, with a pulse running along them.
        for (int k = 0; k < 3; k++) {
          float s = t * .5 + float(k) * 3.7, id = floor(s / 4.), u = mod(s, 4.), h0 = floor(hash(vec2(id, float(k))) * 4.), h1 = floor(hash(vec2(id + 1., float(k))) * 4.);
          float y = 11. + float(k) * 1.55 + .3 * mix(h0, h1, clamp((u - 3.) / 1., 0., 1.)), d = covered(a - y, ea + wide * .3, .028);
          lamp = max(lamp, d * (.18 + 1.4 * exp(-7. * fract(t / 24. - uTime * .3 + float(k) * .37)))); m = max(m, covered(a - y, ea + wide * .3, .11));
          float node = length(vec2((u - 2.) * 2., a - y)) - .16; lamp = max(lamp, clamp(.5 - node / (ea + wide), 0., 1.) * .8);
        }
      }
      float border = max(clamp((9.95 - a) / ea + .5, 0., 1.), clamp((a - 16.1) / ea + .5, 0., 1.));
      // The corner itself is laid plain, with a course of accent stone where the pattern starts.
      if (b < 16.8) { m = covered(b - 16.5, eb, .3); lamp = 0.; border = max(clamp((9.95 - round_) / er + .5, 0., 1.), border * step(16.2, b)); }
      m = mix(m, 1., border); lamp *= 1. - border;
      inlay(one, two, P.xz, ns, m);
      albedo *= mix(.88, 1.14, macro) * (1. - .45 * max(stripEdge, covered(a - 16.1, ea, .012)));
      if (theme == 8) albedo *= .72;
      lay(vec3(.36, .44, .48), vec3(.5, .5, .25), lamp * .8);
      glow += light0 * lamp * (style == 1 ? .38 : 1.) * (.30 + 1.5 * smoothstep(8., 1.5, near) + 1.6 * pulse(P.xz));
      wetness = .08 + .12 * smoothstep(.55, .85, patches);
      if (avenue) heat = .92 * smoothstep(9.9, 10.5, a);
      if (round_ < 9.2) {
        // Bed of the kerb stones (web/kerbs.js), and their colour far away.
        albedo = vec3(.40,.39,.37) * (.80 + .3 * hash(floor(vec2(b, a)))) * (1. - .55 * covered(every(b, 1.), eb, .010)); relief = vec3(.5, .5, .75);
      }
      // Tactile paving: bars lead along the street, dots warn at the kerb.
      float lead = covered(a - 10.1, ea, .15) * step(12.6, b), warn = max(covered(a - 9.45, ea, .15) * (crossing ? 1. : covered(b - 12.9, eb, 1.7)), covered(a - 10.1, ea, .3) * max(crossing ? 1. : 0., covered(b - 12.9, eb, .3)));
      if (max(lead, warn) > 0.) {
        vec2 d = fract(vec2(a - 9.3, b) * 16.6667) - .5; float close = smoothstep(.05, .02, max(ea, eb));
        float bump = warn > lead - .01 ? 1. - smoothstep(.22, .36, length(d)) : 1. - smoothstep(.16, .34, abs(fract((a - 9.95) * 13.3333) - .5));
        vec2 tip = warn > lead - .01 ? d : vec2(fract((a - 9.95) * 13.3333) - .5, 0.);
        float on = max(lead, warn), joint = max(covered(every(b, .3), eb, .004), covered(every(a - 9.95, .3), ea, .004));
        lay(vec3(.62, .40, .035) * (.80 + .28 * bump * close) * (.86 + .22 * fine) * (1. - .5 * joint), vec3(.5 + tip * bump * .5 * close, .62), on); heat = max(heat, on * .8);
      }
      // Name of the block at each of its corners, read as you walk in.
      vec2 k = vec2(60. - q.x, 60. - q.y) - 14.85;
      if (zone != 7. && max(abs(k.x), abs(k.y) * 1.9) < 1.45) {
        float s = local.y < 0. ? -1. : 1.; vec2 at = vec2((P.x - cell.x * 120. - 60. - sign(local.x) * 45.15) * s, k.y);
        vec2 box = abs(at) - vec2(1.3, .68); float plate = clamp(-max(box.x, box.y) / max(e.x, e.y) + .5, 0., 1.);
        lay(vec3(.045, .06, .085), vec3(.5, .5, .32), plate);
        vec2 u = vec2((at.x + 1.18) / .47, (at.y + .56) / .56), sx = vec2(gx.x * s / .47, sign(-local.y) * gx.y / .56), sy = vec2(gy.x * s / .47, sign(-local.y) * gy.y / .56);
        if (u.y > 0. && u.y < 2. && u.x > 0.) {
          int c = address(ivec2(cell), u.y > 1. ? 0 : 1, int(u.x));
          if (c >= 0) { float ink = letter(c, fract(u), sx, sy); lay(vec3(.75, .80, .82), vec3(.5, .5, .4), ink); glow += mix(vec3(.6, .9, 1.), light0, .4) * ink * (.35 + .7 * smoothstep(9., 2., near)); }
        }
        heat = max(heat, plate);
      }
      // The cover with a picture, one on every side (lidsOf in paving-plan.js).
      int side = ns ? (local.x < 0. ? 0 : 1) : local.y < 0. ? 2 : 3;
      vec2 at = vec2(a - 11.65, b - 23. - float(seed * (side + 3) % 24));
      if (!ahead && zone != 7. && dot(at, at) < 1.6) {
        float r = length(at), wide_ = length(vec2(length(da), length(db))) * .7, in_ = clamp((.40 - r) / wide_ + .5, 0., 1.), ring = covered(r - .47, wide_, .035);
        heat = max(heat, 1. - smoothstep(.62, 1.1, r + .2 * (fine - .5)));
        vec3 c, tilt; vec2 right = ns ? vec2(sign(local.x), 0.) : vec2(0., sign(local.y)), up = -(ns ? vec2(0., sign(local.y)) : vec2(sign(local.x), 0.));
        casting((seed + side * 5 + int(cell.x) * 3 + int(cell.y) * 7 + 1200) % 12, vec2(-at.x, at.y) / .8 + .5, vec2(-da.x, db.x) / .8, vec2(-da.y, db.y) / .8, right, up, c, tilt);
        lay(vec3(.09), vec3(.5, .5, .6), clamp((.53 - r) / wide_ + .5, 0., 1.)); lay(c, tilt, in_); wetness = mix(wetness, .22, in_);
        glow += c * in_ * .55 + light0 * ring * (.5 + .9 * smoothstep(7., 1.5, near) * (.7 + .3 * sin(uTime * 3.)));
      }
    } else {
      wetness = .10 + .10 * patches;
      bool plaza = zone == 4. && cell.y == -5.;
      if (plaza) {
        // Station square: a crystal forty metres across that answers footsteps.
        vec2 c = P.xz - vec2(sign(P.x) * 43., -560.); float r = length(c), px = max(e.x, e.y), size = 19.;
        float d = crystal(c, size, sign(P.x) * .31 + .47), ink = clamp((.5 * px - d) / px, 0., 1.), inside = clamp((size + .8 - r) / px + .5, 0., 1.);
        float rings = max(covered(r - size - .8, px, .30), max(covered(r - 27., px, .16), covered(r - 34., px, .16)));
        float angle = atan(c.y, c.x), rays = covered(every(angle, .2617994) * r, px, .16) * step(size + .8, r);
        inlay(7, 1, P.xz, false, max(inside, max(rings, rays)));
        lay(vec3(.58, .72, .78), vec3(.5, .5, .2), ink * inside * .92);
        float beat = .5 + .5 * sin(r * .55 - uTime * 1.1), edge = max(covered(r - size - .35, px, .05), covered(r - 27., px, .03) * .7);
        glow += vec3(.45, .85, 1.) * (ink * inside * (.42 + .65 * beat * beat + 1.0 * smoothstep(9., 1., near) + 2.2 * pulse(P.xz)) + edge * (.7 + 1.4 * pulse(P.xz)) + rays * .02);
        heat = max(inside * .92, (rings + rays) * .5); wetness = .10 + .10 * patches;
      } else if (zone == 5.) {
        // Tanukikoji: terrazzo, a round of basalt every few steps and somebody's tracks.
        vec2 c = vec2(mod(P.x, 15.) - 7.5, P.z - 300.); float px = max(e.x, e.y), r = length(c), disc = clamp((2.05 - r) / px + .5, 0., 1.);
        float lines = max(covered(abs(P.z - 300.) - 4.2, e.y, .3), covered(every(P.x, 15.), e.x, .3) * step(abs(P.z - 300.), 4.5));
        inlay(5, 1, P.xz, false, max(disc, lines));
        float icon = sign_(int(mod(floor(P.x / 15.), 2.)) == 0 ? 6 : 10, c.yx * sign(P.x) / 2.7 + .5, gx.yx * sign(P.x) / 2.7, gy.yx * sign(P.x) / 2.7), rim = covered(r - 1.85, px, .05);
        lay(vec3(.72, .60, .34), vec3(.5, .5, .3), max(icon, rim) * disc);
        glow += light0 * max(icon, rim) * disc * (.35 + .8 * smoothstep(8., 1., near));
        // Paw prints wander along the middle.
        float s = P.x / .62, id = floor(s), wander = 1.6 * sin(P.x * .11) + (mod(id, 2.) < .5 ? .16 : -.16); vec2 paw = vec2(P.z - 300. - wander, (fract(s) - .5) * .62) / .34 + .5;
        float print = disc > .5 ? 0. : sign_(4, vec2(paw.x, 1. - paw.y), vec2(gx.y, -gx.x) / .34, vec2(gy.y, -gy.x) / .34);
        lay(vec3(.09, .06, .05), vec3(.5, .5, .4), print * .9);
        glow += light0 * print * 1.5 * smoothstep(5.5, 0., near) * step(fract(uTime * .5 - s * .06), .75);
        heat = 1.; wetness = .05;
      } else if (zone == 1. && cell.y == -3.) {
        // Kita 3-jo: brick, and down the middle the end-grain blocks it was first paved with.
        float y = abs(local.y), wood = clamp((2.3 - y) / e.y + .5, 0., 1.), rim = max(covered(y - 2.45, e.y, .15), covered(y - 12.7, e.y, .3));
        float cross_ = covered(every(P.x, 7.5), e.x, .17) * step(2.3, y) * step(y, 13.);
        inlay(y < 13. ? 0 : 7, 7, P.xz, false, max(rim, cross_)); stones(10, P.xz, true, wood);
        if (y < 13.) albedo *= mix(.9, 1.1, macro);
        float thread = covered(y - 2.45, e.y, .03), stud = covered(every(P.x, 7.5), e.x, .06) * covered(y - 12.7, e.y, .06);
        glow += light0 * (thread * (.35 + 1.1 * exp(-5. * fract(P.x / 60. + uTime * .16))) + stud);
        wetness = y < 13. ? .24 : .12; heat = y < 13. ? .75 : 0.;
        // Lawns round the former government office, with walks to its two doors.
        float yard = cell == vec2(-5., -3.) ? smoothstep(-.05, .10, min(max(q.x - 25., q.y - 38.), q.y - 8.) + .12 * (fine - .5)) : 0.;
        if (yard > 0.) {
          lay(taps(tTurf, P.xz / 3., gx / 3., gy / 3.).rgb * mix(.62, 1.10, macro) * mix(.84, 1.1, patches) * uParkCol * 1.6, vec3(.5, .5, .9), yard);
          wetness *= 1. - yard; heat *= 1. - yard; glow *= 1. - yard;
        }
      } else if (cell == vec2(1., -2.)) {
        // The clock tower's own dial, laid out on the forecourt. It keeps the time of Japan.
        vec2 c = P.xz - vec2(${f(DIAL.x)}, ${f(DIAL.z)}); float r = length(c), px = max(e.x, e.y), size = ${f(DIAL.r)};
        float disc = clamp((size - r) / px + .5, 0., 1.), rim = max(covered(r - size + .35, px, .14), covered(r - size + 2.6, px, .05));
        float angle = atan(c.x, -c.y), hour = every(angle, .5235988) * r, minute = every(angle, .1047198) * r;
        float marks = max(covered(hour, px, .10) * covered(r - size + .95, px, .42), covered(minute, px, .035) * covered(r - size + .72, px, .20));
        inlay(2, 7, P.xz, false, max(disc, covered(every(r, 6.), px, .18) * (1. - disc)));
        vec2 turnTo = vec2(sin(floor(angle / .5235988 + .5) * .5235988), -cos(floor(angle / .5235988 + .5) * .5235988));
        int number = int(mod(floor(angle / .5235988 + .5) + 11.5, 12.)) + 1; vec2 u = (c - turnTo * (size - 1.95)) * vec2(1., -1.) / .85; float text = 0.;
        vec2 ux = gx * vec2(1., -1.) / .85, uy = gy * vec2(1., -1.) / .85;
        if (number < 10) text = letter(number, u + .5, ux, uy);
        else text = max(letter(1, u + vec2(.82, .5), ux, uy), letter(number - 10, u + vec2(.22, .5), ux, uy));
        float hands = 0.;
        for (int k = 0; k < 2; k++) { float s = k == 0 ? uClock.x : uClock.y; vec2 d = vec2(sin(s), -cos(s)); float len = k == 0 ? size * .48 : size * .72, y = dot(c, d); hands = max(hands, covered(dot(c, vec2(-d.y, d.x)), px, k == 0 ? .20 : .13) * step(-.8, y) * step(y, len)); }
        hands = max(hands, clamp((.42 - r) / px + .5, 0., 1.));
        vec2 s = vec2(sin(uClock.z), -cos(uClock.z)); float sweep = covered(dot(c, vec2(-s.y, s.x)), px, .035) * step(0., dot(c, s)) * step(r, size - 1.);
        lay(vec3(.03, .04, .06), vec3(.5, .5, .3), disc * max(max(rim, marks), max(text, hands)));
        glow += light0 * disc * (max(rim * .6, max(marks, text)) * .42 + hands * 1.1) + vec3(1., .25, .15) * sweep * disc; heat = disc * .95;
      } else if (zone == 2. || zone == 7. || zone == 3.) {
        float d = zone == 3. ? q.x - 25.6 : min(q.y - 4.5, q.x - 3.8);
        if (zone == 2.) d = min(d, min(abs(q.y - 26.) - 2., max(abs(q.x - 38.) - 1.9, q.y - 26.)));      // the ring round the lawns
        float path = 1. - smoothstep(-.05, .10, d + (zone == 7. ? .12 * (fine - .5) : 0.));
        if (path < 1.) {
          // Mown in lanes, first up and then down.
          float mown = zone == 2. ? sin(P.x * 1.4 + .6 * sin(P.z * .05)) * smoothstep(1.4, .3, e.x) * .10 : 0.;
          lay(taps(tTurf, P.xz / 3., gx / 3., gy / 3.).rgb * mix(.62, 1.10, macro) * mix(.84, 1.1, patches) * (1. + mown) * uParkCol * 1.6, vec3(.5, .5, .9), 1.);
        }
        if (path > 0.) {
          vec3 old = albedo, tilt = relief;
          if (zone == 7.) stones(8, P.xz, false, 1.);
          else if (zone == 3.) {
            // Riverside: boards by the water, waves of tile behind them.
            float boards = clamp((20.7 - q.x) / e.x + .5, 0., 1.), edge = covered(q.x - 20.85, e.x, .15);
            inlay(3, 6, P.xz, true, boards); stones(7, P.xz, true, max(edge, covered(q.x - 25.4, e.x, .15)));
            float line = covered(q.x - 20.85, e.x, .03); glow += light0 * line * (.3 + 1.3 * exp(-4. * fract(P.z / 40. + uTime * .12))) * path;
            heat = step(q.x, 21.) * .35;
          } else {
            float y = min(min(abs(local.y), abs(local.x) + .7), min(abs(q.y - 26.) + 1.95, abs(q.x - 38.) + 2.05)), bands = max(covered(y - 3.9, max(e.x, e.y), .18), covered(every(P.x + P.z, 7.2), e.x + e.y, .22));
            inlay(7, 2, P.xz, false, max(bands, clamp((1.3 - y) / max(e.x, e.y) + .5, 0., 1.)));
            glow += light0 * covered(every(P.x, 7.2), e.x, .07) * covered(abs(local.y) - 3.9, e.y, .07) * path;
          }
          albedo = mix(old, albedo * mix(.9, 1.1, macro), path); relief = mix(tilt, relief, path);
        }
        wetness *= path; heat *= path;
        if (path < .5) wetness = 0.;
      } else if (zone == 4.) {
        // Under the line and north of the station.
        bool built = abs(cell.x + .5) < 5.;
        if (built) inlay(4, 7, P.xz, false, covered(every(P.x, 9.6), e.x, .3)); else stones(8, P.xz, false, 1.);
        albedo *= built ? 1. : .8;
      } else {
        // Behind the buildings: a car park, a yard for deliveries, a court or a garden.
        int yard = int(here.r * 255. + .5) >> 4; float px = max(e.x, e.y);
        if (yard == 0) {
          tarmac(P.xz, macro, patches, 1.15); wetness = .14;
          float v = mod(local.y + 6., 17.), bay = floor(local.x / 2.5), u = mod(local.x, 2.5); bool upper = v > 11.5, stall = v < 5.5 || upper;
          float lines = max(stall ? covered(every(local.x, 2.5), e.x, .06) : 0., max(covered(v, e.y, .06), covered(v - 17., e.y, .06)));
          paint(vec3(.62), lines, .8);
          float from = upper ? v - 11.9 : 5.1 - v, flip = upper ? -1. : 1.; vec2 c = vec2((u - 1.25) * flip, .0);
          if (from > 0. && from < .55) for (int k = 0; k < 2; k++) { int number = int(mod(bay + 40., 80.)) + 10; vec2 g = vec2(c.x / .36 + (k == 0 ? 1. : 0.), 1. - from / .55); if (g.x > 0. && g.x < 1.) paint(vec3(.62), letter(k == 0 ? number / 10 : number % 10, g, vec2(gx.x * flip / .36, flip * -gx.y / .55), vec2(gy.x * flip / .36, flip * -gy.y / .55)), .8); }
          if (stall && hash(vec2(bay, floor((local.y + 6.) / 17.)) + cell) > .86) { albedo = mix(albedo, vec3(.02, .13, .20), .75); vec2 g = vec2((u - 1.25) * flip / 1.3 + .5, (upper ? 15.6 - v : v - 1.4) / 1.9); }
        } else if (yard == 1) {
          // Concrete in cast fields, stained where lorries stand; hatching before the doors.
          vec2 id = floor(P.xz / 4.5); float joint = max(covered(every(P.x, 4.5), e.x, .012), covered(every(P.z, 4.5), e.y, .012));
          vec3 c = vec3(.30, .30, .29) * (.80 + .30 * hash(id)) * (.80 + .35 * patches) * (.92 + .16 * fine); c *= 1. - .35 * smoothstep(.62, .85, soft(P.xz * .45 + 3.));
          lay(c * (1. - .75 * joint), taps(nAsphalt, P.xz / 4., gx / 4., gy / 4.).xyz * vec3(.5, .5, 1.) + vec3(.25, .25, 0.), 1.);
          vec2 h = vec2(mod(local.x + 30., 24.) - 12., mod(local.y + 14., 40.) - 20.), box = abs(h) - vec2(3., 1.6); float in_ = clamp(-max(box.x, box.y) / px + .5, 0., 1.);
          paint(vec3(.70, .44, .05), in_ * max(covered(every(h.x + h.y, 1.), (e.x + e.y) * .7, .11), covered(max(box.x, box.y) + .08, px, .08)), .85);
        } else if (yard == 2) {
          float d = every(length(local - vec2(vary - .5, .2) * 40.), 5.); inlay(THEME[theme].x, THEME[theme].y, P.xz, false, covered(d, px, .24)); albedo *= .9;
        } else if (yard == 6 && theme == ${THEME_NAMES.indexOf('brewery')}) {
          // Brewery yard: bubbles in the stone rise past the walls to the street.
          float fill = 0., ring = 0., shine = 0.;
          for (int k = 0; k < 2; k++) {
            float grid = k == 0 ? 3.4 : 1.7; vec2 id = floor(P.xz / grid + float(k) * .37), c = (fract(P.xz / grid + float(k) * .37) - .5) * grid;
            float h = hash(id + 31. * float(k)), size = grid * (.12 + .20 * h); c -= (vec2(hash(id + 5.), hash(id + 9.)) - .5) * (grid - 2. * size - .1);
            float r = length(c) - size, on = step(.42, hash(id + 21.));
            fill = max(fill, clamp(.5 - r / px, 0., 1.) * on); float edge = covered(r, px, .035) * on;
            ring = max(ring, edge); shine = max(shine, edge * (.5 + .5 * sin(uTime * 1.2 + h * 40.)));
          }
          inlay(9, 0, P.xz, false, fill); albedo *= mix(.9, 1.12, macro);
          lay(vec3(.72, .55, .25), vec3(.5, .5, .3), ring); glow += light0 * shine * (.55 + .8 * smoothstep(9., 1., near) + pulse(P.xz)); wetness = .12; heat = ring * .9;
        } else if (yard == 6) {
          // Concert hall: a stave of light runs round the house, and its notes light up as they are played.
          vec2 out_ = q - vec2(34., 32.); float d = length(max(out_, 0.)) - 2.2, stave = clamp((3.05 - abs(d - 3.8)) / px + .5, 0., 1.), lines = 0., note = 0.;
          for (int k = 0; k < 5; k++) lines = max(lines, covered(d - 2. - .9 * float(k), px, .028));
          bool top = out_.y > out_.x; float s = top ? local.x * -sign(local.y) : local.y * sign(local.x), id = floor(s / 3.2), h = hash(vec2(id, top ? sign(local.y) : 3. * sign(local.x)));
          if (min(out_.x, out_.y) < -1.5 && h > .18) {
            float rowAt = 2. + .45 * floor(h * 9.); vec2 c = vec2((fract(s / 3.2) - .5) * 3.2, d - rowAt), t = vec2(c.x + .35 * c.y, c.y - .35 * c.x);
            note = clamp(.5 - (length(t / vec2(.50, .36)) - 1.) * .36 / px, 0., 1.);
            note = max(note, covered(c.x - .40, px, .035) * step(0., c.y) * step(c.y, 2.3));
            if (h > .6) note = max(note, covered(c.y - 2.2 + .5 * (c.x - .4), px, .11) * step(.4, c.x) * step(c.x, 1.05));
          }
          inlay(5, 1, P.xz, false, stave);
          lay(vec3(.74, .74, .70), vec3(.5, .5, .3), max(lines, note)); heat = stave * .9; wetness = .12;
          glow += light0 * (lines * .30 + note * (.30 + 1.6 * exp(-4. * fract(uTime * .11 - s / 46.)) + pulse(P.xz)));
        } else if (yard >= 4) {
          // Corner garden: rings run out from the light reeds, with a mosaic before the seats.
          vec2 mid = vec2(yard == 4 ? -29. : 29., yard == 4 ? 20. : -32.), c = local - mid, m = c - vec2(0., 13.); float r = length(c), k = length(m);
          int first = THEME[theme].x, second = THEME[theme].y == 9 ? 7 : THEME[theme].y;
          float rings = max(covered(every(r, 4.4), px, .24), covered(r - 2.5, px, .3)), disc = clamp((3.7 - k) / px + .5, 0., 1.), rim = max(covered(k - 3.4, px, .06), covered(k - 3.05, px, .025));
          inlay(first, second, P.xz, false, rings); stones(1, P.xz, false, disc);
          int picture = seed % 8; picture = picture == 0 ? 5 : picture == 1 ? 7 : picture == 2 ? 8 : picture == 3 ? 9 : picture == 4 ? 10 : picture == 5 ? 6 : picture == 6 ? 11 : 4;
          float ink = sign_(picture, vec2(m.x, -m.y) / 4.5 + .5, vec2(gx.x, -gx.y) / 4.5, vec2(gy.x, -gy.y) / 4.5);
          lay(mix(vec3(.66, .62, .52), light0, .35), vec3(.5, .5, .3), max(ink, rim) * disc);
          glow += light0 * (max(ink, rim) * disc * (.35 + .8 * smoothstep(8., 1., near)) + covered(every(r, 4.4), px, .02) * (.25 + 1.2 * exp(-4. * fract(r / 18. - uTime * .12))) * step(4., r));
          heat = disc; wetness = .12;
        } else {
          vec2 step_ = vec2(mod(P.x, 1.6) - .8, local.y - 6. * sin(P.x * .08)); vec2 box = abs(step_) - vec2(.62, .42);
          stones(8, P.xz, false, 1.); stones(7, P.xz, false, clamp(-max(box.x, box.y) / px + .5, 0., 1.)); wetness = .06;
        }
      }
    }
    // Coloured lines lead from the station to the sights.
    if (P.z > -596. && P.z < 348. && P.x > -394. && P.x < 256. && !deepWild) {
      float metal, disc; vec4 line = guide(P.xz, e, metal, disc);
      if (a < 9. && metal > 0.) { float dash = step(.5, fract((ns ? P.x : P.z) / 1.2)); metal *= dash; line.a *= dash; }
      if (metal + line.a > 0.) {
        lay(vec3(.10, .11, .12), vec3(.5, .5, .4), max(metal, line.a)); lay(min(line.rgb, 1.) * .75, vec3(.5, .5, .3), line.a);
        glow = mix(glow, line.rgb * .95, line.a); heat = max(heat, max(metal, disc));
      }
    }
    if (!deepWild && (a < 9. || junction)) {
      // Gutter in cast lengths, with a grate every fifteen metres.
      float channel = covered(round_ - 8.78, er, .22);
      if (channel > 0.) {
        float c = b - 18.; vec3 iron = vec3(.27, .27, .26) * (.86 + .22 * hash(floor(vec2(along / .6, 3.)))) * (1. - .5 * covered(every(along, .6), ns ? e.y : e.x, .008));
        float grate = b < 17. ? 0. : covered(every(c, 15.), eb, .42);
        iron = mix(iron, mix(vec3(.02), vec3(.13, .135, .14), covered(every(b, .09), eb, .026)), grate);
        lay(iron, vec3(.5, .5, .7), channel); wetness = mix(wetness, .32, channel * .8); glow *= 1. - channel;
      }
    }
    // Rails, on bends inside the crossings as well. Groove and running surface are
    // averaged over the pixel, so the steel stays a steady line far down the road.
    if (a < 9. || junction) {
      float rail = tramRailDistance(P.xz);
      if (rail < .42) {
        if (junction) stones(9, P.zx, false, clamp((.42 - rail) / max(e.x, e.y) + .5, 0., 1.));
        float wide = max(.004, length(P.xz - cameraPosition.xz) * .0004 + min(e.x, e.y)), groove = covered(rail, wide, .093), steel = covered(rail, wide, .046);
        albedo = mix(mix(albedo, vec3(.012), groove), vec3(.42,.43,.45), steel); relief = mix(relief, vec3(.5, .5, .3), groove); glow *= 1. - groove;
        wetness = mix(mix(wetness, .1, groove), .75, steel); heat = max(heat, groove);
      }
    }

    // Hokudai's ginkgo avenue: one straight road, gold with leaves in autumn.
    if (P.z < -1100. && P.z > -1180. && P.x > -1440. && P.x < -480.) {
      vec3 tar = taps(tAsphalt, P.xz / 4., gx / 4., gy / 4.).rgb * mix(1.1, 1.7, macro), nA = taps(nAsphalt, P.xz / 4., gx / 4., gy / 4.).xyz;
      float g = abs(P.z + 1140.), road = 1. - smoothstep(3.45, 3.55, g);
      if (g < 12.) { albedo = mix(texture2D(tTurf, P.xz / 3.).rgb * mix(.7, 1.1, patches) * uParkCol * 1.6, tar, road); relief = mix(vec3(.5,.5,.9), nA, road); wetness = .12 * road; heat = 0.; glow = vec3(0.); }
      stones(0, P.xz, false, road * smoothstep(3.02, 3.06, g));
      float litter = uLitter * smoothstep(17., 5., g) * (.45 + .55 * smoothstep(1., 3.4, g)) * mix(.55, 1.25, patches);
      float leafy = far < 40. ? 0. : litter * .6, shade = .9;
      if (far < 40. && uLitter > .5) for (int k = 0; k < 3; k++) {
        // Three turned, jittered layers, so no grid shows.
        float t = float(k); vec2 lp = mat2(cos(t * 1.1 + .4), sin(t * 1.1 + .4), -sin(t * 1.1 + .4), cos(t * 1.1 + .4)) * P.xz * (6.3 + t * 1.9), lc = floor(lp);
        vec2 lo = fract(lp) - .5 - (vec2(hash(lc + 7. + t), hash(lc + 11. + t)) - .5) * .56; float turnBy = hash(lc + 13.) * 6.28;
        lo = mat2(cos(turnBy), sin(turnBy), -sin(turnBy), cos(turnBy)) * lo;
        float leaf = step(length(lo * vec2(1., 1.2)) + .10 * step(0., lo.y) * step(abs(lo.x), .03), .22) * step(hash(lc + t * 5.), litter * .8);
        if (leaf > .5) { leafy = 1.; shade = .55 + .6 * hash(lc + 3.); }
      }
      albedo = mix(albedo, vec3(.72, .47, .055) * shade, leafy); if (leafy > .5) wetness *= .3;
    }
    if (abs(P.z + 1020.) < 3.0 && P.x > -642. && P.x < -478.) {
      float d = abs(P.z + 1020.), on = 1. - smoothstep(2.9, 3., d);
      stones(8, P.xz, false, on); stones(0, P.xz, false, on * smoothstep(2.60, 2.66, d)); wetness = .1; heat = 0.;
    }
    // 2. Snow ----------------------------------------------------------------------
    float snowy = 0.;
    if (uCurbSnow > 0.5 && uSnowDepth > 0.0) {
      vec2 wind = vec2(P.x + .39*P.z, P.z - .39*P.x);
      vec4 field = texture2D(uSnowField, wind * vec2(.039,.064)) - .5;
      if (trace) field += .52 * (texture2D(uSnowField, P.xz * .227) - .5);
      float drift = field.r + .12*field.a, depth = uSnowDepth, cover = 0., pack = 0., bankSlope = 0.;
      if (deepWild) { cover = 1.; pack = .7 * (1. - smoothstep(1.2, 2.4, a)); }
      else if (junction) {
        // Turning wheels leave arcs.
        float arc = abs(mod(length(12. - vec2(a, b)) + .5 * field.r, 1.9) - .95);
        float tread = 1. - smoothstep(.08, .42, arc);
        cover = depth * clamp(.46 + .28 * depth + 1.35 * drift - .5 * tread, .02, .86); pack = tread; wetness += .3 * tread;
      } else if (a < 9.0) {
        vec2 across = 60.0 - q;
        vec2 lane = 2.25 + 4.5 * step(vec2(4.5), across);
        vec2 grooves = abs(abs(across - lane + .24*field.r) - .79);
        float wheel = min(grooves.x, grooves.y) + .066*field.a;
        float tread = 1.0 - smoothstep(.10,.46,wheel);
        pack = 1.0 - smoothstep(.28,.94,wheel);
        cover = depth * clamp(.40 + .28*depth + 1.35*drift - .30*pack - .50*tread, .02, .86);
        wetness += .34*tread;
      } else if (a < 16.5) {
        float worn = 1.0 - smoothstep(.36,2.55,abs(a - 12.8 + .88*field.r));
        cover = clamp(.26 + .94*depth + 1.42*drift - .62*worn, 0., 1.);
        pack = worn; wetness += .16*worn;
      } else cover = wetness < .06 ? 1. : zone == 1. && abs(local.y) < 13. ? clamp(.3 * depth + 1.2 * drift - .1, 0., .5) : clamp(.78*depth + 1.35*drift, 0., .95);
      if (!deepWild && !junction && a < 17.5 && !crossing) {
        float curb = a < 12.8 ? a - 9.27 : 16.34 - a, face = curb + 1.25*drift;
        float bank = 1.0 - smoothstep(.22, .61 + .97*depth, abs(face));
        if (a < 12.8) bank *= smoothstep(15.2, 17.2, b);
        cover = mix(cover, 1.0, bank); pack *= 1. - bank;
        bankSlope = bank * clamp(face * 1.5, -1., 1.) * (a < 12.8 ? 1. : -1.);
      }
      // Pipes under the paving keep the avenue, crossings, signs and covers clear.
      cover *= 1. - heat; pack = mix(pack, 0., heat); bankSlope *= 1. - heat;
      wetness = max(wetness, .36 * heat);
      cover = smoothstep(.18, .62, cover + .22 * (texture2D(tSnow, P.xz / 1.3).g - .86) * 4.);
      vec3 sn = texture2D(nSnow, P.xz / 6.).xyz * 2. - 1., sf = texture2D(nSnow, P.zx / 1.7).xyz * 2. - 1.;
      vec2 tilt = (sn.xy * .8 + sf.xy * .45) * (1. - .6 * pack) + field.gb * 1.1;
      vec2 kerb = q.x > q.y ? vec2(-sign(local.x), 0.) : vec2(0., -sign(local.y));
      tilt += kerb * bankSlope * .95;
      vec3 white = texture2D(tSnow, P.xz / 6.).rgb * mix(vec3(1.), vec3(.66,.64,.62), pack * .75 + .25 * smoothstep(.4, .8, fine) * step(a, 9.));
      float print = distance(P.xz,uWalker.xz) < (trace ? 16. : 6.) ? pressedSnow(P.xz) * smoothstep(.015,.55,cover) : 0.;
      if (far < 22. && !junction) {
        // Tyre treads in the lanes, other people's boots everywhere else.
        if (a < 9.) print = max(print, .55 * pack * step(.1, cover) * smoothstep(.2, .7, cos((b + abs(mod(a, 2.25) - 1.12) * .7) * 74.)) * smoothstep(20., 7., far));
        else {
          vec2 way = (ns && a < 16.5 ? P.xz : P.zx) * vec2(1. / .42, 1. / .66), id = floor(way); float r = hash(id + 40.);
          vec2 boot = (fract(way) - .5) * vec2(.42, .66) - (vec2(hash(id + 7.), hash(id + 13.)) - .5) * vec2(.16, .24); float tw = (r - .5) * .7; boot = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * boot;
          float sd = min(length((boot - vec2(0., .055)) / vec2(.075, .106)), length((boot + vec2(0., .091)) / vec2(.061, .053)));
          print = max(print, .75 * step(r, a < 16.5 ? .16 + .62 * pack : .13) * (1. - smoothstep(.72, 1.09, sd)) * smoothstep(.1, .5, cover) * smoothstep(21., 9., far));
        }
      }
      white *= 1. - vec3(.44,.36,.26) * print;
      albedo = mix(albedo, white, cover);
      relief = mix(relief, vec3(.5 + tilt * .5, .8 - .25 * pack), cover);
      wetness = mix(wetness, .02, cover); snowy = cover;
    } else wetness *= mix(.30, 1.45, uNight);
    // Polished stone and glass shine in any weather.
    wetness = max(wetness, clamp((.46 - relief.z) * 1.5, 0., .5) * (1. - snowy));
    vec2 slope = (relief.xy * 2. - 1.) * (1. - smoothstep(30., 120., far) * .7);
    n = normalize(vec3(slope.x, 1.1, -slope.y * (snowy > .5 ? -1. : 1.)));

    // 3. Light -----------------------------------------------------------------------
    float sun = sunAt(P + vec3(0., .02, 0.));
    vec2 ray = uSunDir.xz / max(.05, uSunDir.y), rel = uWalker.xz - P.xz;
    float up = clamp(dot(rel, ray) / max(.001, dot(ray, ray)), uWalker.y, uWalker.y + 1.62);
    float body = 1. - smoothstep(.10, .24 + .05 * up, length(rel - ray * up));
    sun *= 1. - body * .85 * step(uWalker.y, 4.) * uSunShade;
    vec3 H = normalize(uSunDir - V);
    vec3 light = uAmb * (.82 + .18 * n.y) + uSunE * max(dot(n, uSunDir), 0.) * sun;
    vec3 gloss = uSunE * sun * pow(max(dot(n, H), 0.), mix(24., 90., wetness)) * mix(.10, .9, wetness) * (1. - snowy * .6);
    if (snowy > .3 && far < 14.) gloss += uSunE * sun * step(.9975, hash(floor(P.xz * 70.) + floor(V.xz * 40.))) * 1.6 * smoothstep(14., 5., far);
    if (uLamps > 0.) for (int k = 0; k < 4; k++) {
      vec4 at = streetLamp(k, P); vec3 to = at.xyz - P; float gap = dot(to, to); vec3 L = to / sqrt(gap);
      vec3 e = lampTone(at.xyz) * at.w * uLamps * lampFall(to, gap) / 3.14159;
      light += e * max(dot(n, L), 0.);
      gloss += e * pow(max(dot(n, normalize(L - V)), 0.), mix(18., 140., wetness)) * wetness * 3.;
    }
    vec3 base = albedo * light + gloss;

    // 4. Wet reflections. Water collects in the low, dark patches first.
    if (wetness > 0.10) {
      float pool = smoothstep(.10, .62, wetness);
      vec3 wn = normalize(mix(n, vec3(0., 1., 0.), .55 + .4 * pool)), d = reflect(V, wn);
      d.y = max(.02, d.y);
      float f = .03 + .97 * pow(1. - clamp(-dot(V, wn), 0., 1.), 5.);
      vec3 seen = mirror(P + vec3(0., .03, 0.), normalize(d), 1. - pool);
      base = mix(base * (1. - .35 * pool), seen, clamp(f * 1.5 + .05, 0., .9) * pool);
    }
    // Light set into the ground: jewellery by day, a guide by night, a glimmer under snow.
    base += glow * mix(.16, 1., uNight) * (1. - .55 * snowy);
    if (zone == 1. && cell.y == -3. && uTreeLed > .2 && a >= 16.5 && abs(local.y) < 14.) {
      base += mix(vec3(.10,.30,.60), vec3(.34,.12,.55), .5 + .5 * sin(P.x * .09)) * smoothstep(2., 12.5, abs(local.y)) * pow(.5 + .5 * cos(P.x * .28), 3.) * .20 * uTreeLed * (.3 + albedo);
    }
    if(abs(P.x)<22. && abs(P.x)>5.){
      vec2 gate = vec2(abs(P.x)-13.1,min(abs(P.z+552.),min(abs(P.z+336.),abs(P.z+32.))));
      float pool=exp(-dot(gate*vec2(.35,.24),gate*vec2(.35,.24)));
      base+=pool*mix(vec3(.02,.05,.07),vec3(.07,.16,.20),uNight)*(.2+albedo);
    }
    vec2 foot = P.xz - uWalker.xz;
    base *= 1.-.72*(1. - smoothstep(.002,.37,dot(foot,foot)))*(1.-smoothstep(.06,1.6,abs(uWalker.y)));
    float fogF = 1.0 - exp(-uFogDens * uFogDens * far * far);
    base = vec3(base.r >= 0. ? min(base.r, 9.) : 0., base.g >= 0. ? min(base.g, 9.) : 0., base.b >= 0. ? min(base.b, 9.) : 0.);
    gl_FragColor = vec4(mix(base, uFogCol, clamp(fogF, 0.0, 1.0)), 1.0);
  }`;

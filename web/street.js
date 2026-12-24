// The street plane: asphalt, granite, turf and snow lit by the same sun and
// lamps as the buildings. Wet surfaces trace the previous frame, so signs and
// lit windows are mirrored where they really stand.
import {CANAL, PIT} from './ground.js';
import {footprintShader} from './snow.js';
import {tramRailsGLSL} from './tram-loop.js';
import {sunGLSL} from './light.js';
import {finishTextures} from './surfaces.js';
import {picture, traceGLSL} from './trace.js';

export function streetUniforms(T) {
  const out = {...picture, uAmb: {value: new T.Color()}, uSunE: {value: new T.Color()}, uSkyTop: {value: new T.Color()}};
  for (const [key, name] of [['Asphalt', 'asphalt'], ['Sett', 'sett'], ['Snow', 'snow'], ['Turf', 'turf']]) {
    const t = finishTextures(T, name);
    out['t' + key] = {value: t.map}; out['n' + key] = {value: t.relief};
  }
  return out;
}

export const streetFragment = holes => `
  uniform sampler2D cityMap, uSnowField;
  uniform sampler2D tAsphalt, nAsphalt, tSett, nSett, tSnow, nSnow, tTurf;
  uniform float uSnowDepth;
  ${footprintShader}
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
  // March through last frame's picture. Rays that leave it see the sky.
  vec3 mirror(vec3 from, vec3 d, float rough){
    vec3 sky = mix(uFogCol, mix(uSkyCol, uSkyTop, .7), sqrt(clamp(d.y * 1.4, 0., 1.)));
    sky = mix(sky, mix(vec3(.16,.19,.23), vec3(.018,.026,.05), uNight), (1. - smoothstep(.12, .30, d.y)) * .7);
    vec4 seen = tracePicture(from, d, rough);
    return mix(sky, seen.rgb, seen.a);
  }

  void main(){
    for (int i = 0; i < ${holes}; i++) {
      if (P.x > uHoles[i].x && P.x < uHoles[i].z && P.z > uHoles[i].y && P.z < uHoles[i].w) discard;
    }
    vec2 cell = floor(P.xz / 120.0);
    float zone = floor(cellInfo(cell).a * 255.0 + 0.5);
    vec2 local = P.xz - (cell * 120.0 + 60.0), q = abs(local);
    if (cell.x == ${CANAL.cell.toFixed(1)} && abs(cell.y) < 24.5 && q.x < ${CANAL.half.toFixed(1)} && q.y < ${CANAL.end.toFixed(1)}) discard;
    if (abs(P.x - ${PIT.x.toFixed(1)}) < ${PIT.half.toFixed(1)} && abs(P.z + ${(-PIT.z).toFixed(1)}) < ${PIT.half.toFixed(1)}) discard;
    float a = min(60.0 - q.x, 60.0 - q.y), b = max(60.0 - q.x, 60.0 - q.y);
    vec3 V = normalize(P - cameraPosition);
    float far = distance(P, cameraPosition);

    // Both neighbours decide whether this strip is a street or a woodland lane.
    vec2 over = q.x > q.y ? vec2(sign(local.x), 0.) : vec2(0., sign(local.y));
    float next = floor(cellInfo(cell + over).a * 255. + .5);
    vec2 turn = q.x > q.y ? vec2(0., sign(local.y)) : vec2(sign(local.x), 0.);
    bool wild = zone == 7. && next == 7.;
    bool deepWild = wild && b < 17. && floor(cellInfo(cell + turn).a * 255. + .5) != 7. ? false : wild;

    float patches = soft(P.xz * .11), fine = soft(P.xz * 1.7), macro = soft(P.xz * .023 + 5.);
    vec3 n = vec3(0., 1., 0.), relief;
    vec3 albedo; float rough = .9, wetness;
    bool exposed = false;
    // 1. Carriageway -------------------------------------------------------------
    vec2 uvA = P.xz / 4.;
    vec3 asphalt = texture2D(tAsphalt, uvA).rgb * mix(1.25, 2.0, macro) * mix(.86, 1.12, patches);
    vec3 nA = texture2D(nAsphalt, uvA).xyz;
    // Utility trenches and resurfaced lengths.
    vec2 cut = floor(P.xz / vec2(17., 23.) + vec2(0., .5));
    asphalt *= mix(1., .68 + .5 * hash(cut), step(.70, hash(cut + 3.)) * .8);
    albedo = asphalt; relief = nA;
    wetness = .16 + .26 * smoothstep(.45, .8, patches) + .12 * (1. - fine);

    bool parkWalk=P.x>-1210. && P.x<230. && (abs(P.z-34.)<2. || abs(P.z-86.)<2.);
    bool arcadeWalk=P.x>-590. && P.x<230. && abs(P.z-300.)<3.;
    bool kita3=P.x>-525. && P.x< -150. && abs(P.z+300.)<3.;
    bool crossing=parkWalk||arcadeWalk||kita3;
    float edge = fwidth(a) + .004, rail = tramRailDistance(P.xz), railWide = max(.004, fwidth(length(P.xz - cameraPosition.xz)) * .5 + min(fwidth(P.x), fwidth(P.z)));
    if (deepWild) {
      // Campus and forest lane, 5 m of gravel between verges.
      float lane = 1. - smoothstep(2.3, 2.9, a + .5 * (fine - .5));
      vec3 turf = texture2D(tTurf, P.xz / 3.).rgb * mix(.7, 1.15, patches) * uParkCol * 1.6;
      albedo = mix(turf, texture2D(tSett, P.xz / 1.9).rgb * vec3(.72,.66,.58), lane);
      relief = nA; wetness = .05;
    } else if (a < 9.0) {
      float wornPaint = .55 + .45 * smoothstep(.22, .5, fine * .6 + patches * .5);
      float centre = crossing || b < 17.5 ? 0. : (1. - smoothstep(.07, .07 + edge, a)) * step(mod(b, 10.), 5.5);
      float laneMark = crossing || b < 17.5 ? 0. : (1. - smoothstep(.06, .06 + edge, abs(a - 4.5))) * step(mod(b, 12.), 5.);
      float zebra = (crossing || (b > 16.8 && b < 21.0)) && a < 8.3 ? 1. - smoothstep(.40, .40 + edge, abs(mod(a, .95) - .47) * 1.75) : 0.;
      float stopLine = !crossing && b > 22.4 && b < 22.85 ? step(a, 8.4) : 0.;
      float mark = max(max(centre, laneMark), max(zebra, stopLine));
      albedo = mix(albedo, vec3(.66, .66, .63), mark * wornPaint);
      exposed = mark > .4;
      // Darkened wheel paths and an oil line down each lane.
      float lane = abs(mod(a, 4.5) - 2.25);
      albedo *= 1. - .16 * (1. - smoothstep(.12, .55, abs(lane - .79))) - .14 * (1. - smoothstep(.0, .5, lane));
      wetness += .14 * smoothstep(8., 9., a);
      if (rail < .42) {
        // Granite-set track bed, then the groove and the running surface. Both are
        // averaged over the pixel, so the steel stays a steady line far down the road.
        albedo = texture2D(tSett, P.zx / 1.2).rgb * .72; relief = texture2D(nSett, P.zx / 1.2).xyz; wetness = .2;
        float groove = covered(rail, railWide, .093), steel = covered(rail, railWide, .046);
        albedo = mix(mix(albedo, vec3(.012), groove), vec3(.42,.43,.45), steel);
        rough = mix(rough, .3, groove); wetness = mix(mix(wetness, .1, groove), .75, steel); if (groove > .5) exposed = true;
      }
    } else if (a < 16.5) {
      vec2 uvS = P.xz / 2.4;
      albedo = texture2D(tSett, uvS).rgb * mix(.88, 1.16, macro); relief = texture2D(nSett, uvS).xyz;
      wetness = .08 + .12 * smoothstep(.55, .85, patches);
      if (a < 9.38) {
        // Granite kerb with joints every metre.
        float joint = smoothstep(.0, .012, abs(fract(b) - .5) - .0);
        albedo = vec3(.40,.39,.37) * (.80 + .3 * hash(floor(vec2(b, a)))) * mix(.45, 1., joint) * mix(.6, 1., smoothstep(9., 9.08, a));
      }
      if ((abs(a - 10.1) < (crossing ? .32 : .15) && b > 16.5) || (crossing && abs(a-9.7)<.32)) {
        vec2 dot2 = fract(vec2(a, q.x > q.y ? P.z : P.x) * 6.67) - .5;
        float bump = 1. - smoothstep(.20, .30, length(dot2));
        albedo = vec3(.60, .40, .045) * (.72 + .30 * bump) * (.8 + .3 * fine); exposed = true; relief = vec3(.5 - dot2 * bump * .5, .9);
      }
    } else {
      bool park = zone == 2. || zone == 7. || zone == 3.;
      vec2 uvS = P.xz / 2.4;
      albedo = texture2D(tSett, uvS).rgb; relief = texture2D(nSett, uvS).xyz; wetness = .10 + .10 * patches;
      if (zone == 1.) {
        wetness = abs(local.y) < 13. ? .55 : .15;
        albedo *= abs(local.y) < 13. ? .55 : .9;
        // Lawns round the former government office, with walks to its two doors.
        float yard = cell == vec2(-5., -3.) ? smoothstep(-.05, .10, min(max(q.x - 25., q.y - 38.), q.y - 8.) + .12 * (fine - .5)) : 0.;
        if (yard > 0.) {
          albedo = mix(albedo, texture2D(tTurf, P.xz / 3.).rgb * mix(.62, 1.10, macro) * mix(.84, 1.1, patches) * uParkCol * 1.6, yard);
          relief = mix(relief, vec3(.5, .5, .9), yard); wetness *= 1. - yard; exposed = false;
        }
      } else if (park) {
        float d = zone == 3. ? min(q.x - 25.6, 200.) : min(q.y - 4.5, q.x - 3.8);
        float path = 1. - smoothstep(-.05, .10, d + .12 * (fine - .5));
        vec3 turf = texture2D(tTurf, P.xz / 3.).rgb * mix(.62, 1.10, macro) * mix(.84, 1.1, patches);
        turf *= uParkCol * 1.6;
        if (path < .5) relief = vec3(.5, .5, .9);
        albedo = mix(turf, albedo, path); wetness *= path;
        exposed = false;
      } else if (zone != 4. && zone != 5.) {
        // Service yards behind the buildings: worn asphalt and concrete.
        albedo = asphalt * mix(1.3, 2.0, step(.5, hash(floor(P.xz / 14.)))); relief = nA; wetness = .14;
      }
    }

    // Hokudai's ginkgo avenue: one straight road, gold with leaves in autumn.
    if (P.z < -1100. && P.z > -1180. && P.x > -1440. && P.x < -480.) {
      float g = abs(P.z + 1140.), road = 1. - smoothstep(3.45, 3.55, g);
      if (g < 12.) { albedo = mix(texture2D(tTurf, P.xz / 3.).rgb * mix(.7, 1.1, patches) * uParkCol * 1.6, asphalt * .92, road); relief = mix(vec3(.5,.5,.9), nA, road); wetness = .12 * road; exposed = false; }
      albedo = mix(albedo, texture2D(tSett, P.xz / 2.4).rgb * 1.1, road * smoothstep(3.22, 3.26, g));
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
      albedo = mix(albedo, texture2D(tSett, P.xz / 2.4).rgb * mix(1.05, .62, step(2.72, d)), on); relief = mix(relief, texture2D(nSett, P.xz / 2.4).xyz, on); wetness = .1;
    }
    // 2. Snow ----------------------------------------------------------------------
    float snowy = 0.;
    if (uCurbSnow > 0.5 && uSnowDepth > 0.0) {
      vec2 wind = vec2(P.x + .39*P.z, P.z - .39*P.x);
      vec4 field = texture2D(uSnowField, wind * vec2(.039,.064)) - .5;
      if (trace) field += .52 * (texture2D(uSnowField, P.xz * .227) - .5);
      float drift = field.r + .12*field.a, depth = uSnowDepth, cover = 0., pack = 0., bankSlope = 0.;
      if (deepWild) { cover = 1.; pack = .7 * (1. - smoothstep(1.2, 2.4, a)); }
      else if (a < 9.0) {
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
      if (!deepWild && a < 17.5 && !crossing) {
        float curb = a < 12.8 ? a - 9.27 : 16.34 - a, face = curb + 1.25*drift;
        float bank = 1.0 - smoothstep(.22, .61 + .97*depth, abs(face));
        if (a < 12.8) bank *= smoothstep(2.3,3.5,abs(b - 19.4));
        cover = mix(cover, 1.0, bank); pack *= 1. - bank;
        bankSlope = bank * clamp(face * 1.5, -1., 1.) * (a < 12.8 ? 1. : -1.);
      }
      if (exposed) cover *= .25;
      cover = smoothstep(.18, .62, cover + .22 * (texture2D(tSnow, P.xz / 1.3).g - .86) * 4.);
      vec3 sn = texture2D(nSnow, P.xz / 6.).xyz * 2. - 1., sf = texture2D(nSnow, P.zx / 1.7).xyz * 2. - 1.;
      vec2 tilt = (sn.xy * .8 + sf.xy * .45) * (1. - .6 * pack) + field.gb * 1.1;
      vec2 kerb = q.x > q.y ? vec2(-sign(local.x), 0.) : vec2(0., -sign(local.y));
      tilt += kerb * bankSlope * .95;
      vec3 white = texture2D(tSnow, P.xz / 6.).rgb * mix(vec3(1.), vec3(.66,.64,.62), pack * .75 + .25 * smoothstep(.4, .8, fine) * step(a, 9.));
      float print = distance(P.xz,uWalker.xz) < (trace ? 16. : 6.) ? pressedSnow(P.xz) * smoothstep(.015,.55,cover) : 0.;
      white *= 1. - vec3(.44,.36,.26) * print;
      albedo = mix(albedo, white, cover);
      relief = mix(relief, vec3(.5 + tilt * .5, .8 - .25 * pack), cover);
      wetness = mix(wetness, .02, cover); snowy = cover;
    } else wetness *= mix(.30, 1.45, uNight);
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
    if (zone == 1. && uTreeLed > .2 && a >= 16.5 && abs(local.y) < 14.) {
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

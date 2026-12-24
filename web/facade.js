// Procedural elevations for every city block. One instanced box carries a wall
// colour and a window pattern. All bays and storeys snap to the real size of the
// building, so corners, parapets and shop bands line up at any height.
import {STYLE} from './map.js';
import {FINISH, finishTextures, finishGLSL, reflectSky} from './surfaces.js';

export const PATTERN = Object.freeze({
  CURTAIN: 0, RIBBON: 1, PUNCHED: 2, FINS: 3, BALCONY: 4, MEGAFRAME: 5, DIAGRID: 6, PLANT: 7
});

const P = PATTERN;
// Wall colours sampled for a snowy northern city: glazed tile, precast panel,
// weathering steel and pale stone. Neon belongs to signs, not to whole walls.
const TILE = [0xb9ab98, 0xc9c2b4, 0x9a7b66, 0x8a6a58, 0xd8d5cc, 0xa7a9a6, 0x7c6f68, 0xb79a80, 0xcfc4ae];
const PANEL = [0xb7bec6, 0x9aa6b2, 0xd3d8dc, 0x6f7a88, 0x86909c, 0xc4c7c4];
const DARK = [0x323b49, 0x3d4350, 0x2c3340, 0x4a4646, 0x38414a];
const METAL = [0x5d6f86, 0x71839a, 0x4b5b72, 0x8594a8];
const TOWN = [0x8d5548, 0x7a4b44, 0x54586b, 0x3c4456, 0xa4836b, 0x6b5f74];

export const PALETTES = Object.freeze({TILE, PANEL, DARK, METAL, TOWN});

const byStyle = {
  [STYLE.CYBER_CYAN]: [[P.RIBBON, PANEL], [P.PUNCHED, TILE], [P.MEGAFRAME, PANEL], [P.RIBBON, TILE], [P.CURTAIN, DARK]],
  [STYLE.CYBER_MAGENTA]: [[P.PUNCHED, TOWN], [P.RIBBON, DARK], [P.MEGAFRAME, TOWN], [P.PUNCHED, TILE]],
  [STYLE.GLASS_CURTAIN]: [[P.CURTAIN, METAL], [P.CURTAIN, DARK], [P.FINS, PANEL], [P.CURTAIN, PANEL]],
  [STYLE.JR_MONOLITH]: [[P.FINS, PANEL], [P.FINS, METAL], [P.FINS, TILE]],
  [STYLE.NEO_ARCOLOGY]: [[P.DIAGRID, DARK], [P.DIAGRID, METAL], [P.CURTAIN, DARK]],
  [STYLE.MEIJI_BRICK]: [[P.PUNCHED, [0x8c3a30]]],
  [STYLE.TAISHO_STONE]: [[P.PUNCHED, [0xcfc6b2]]],
  [STYLE.STATION_TECH]: [[P.PLANT, METAL], [P.PLANT, PANEL]]
};

const frac = v => v - Math.floor(v);
export const seedOf = (x, z, salt = 0) => frac(Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453);

// The same choice drives the shader and the relief geometry in dress.js.
export function skinOf(b) {
  if (b.skin) return b.skin;
  const options = byStyle[b.style] || byStyle[STYLE.CYBER_CYAN];
  const [pattern, palette] = b.pattern !== undefined
    ? [b.pattern, PALETTES[b.palette] || TILE]
    : options[Math.floor(seedOf(b.x, b.z, 1) * options.length)];
  const color = b.wall ?? palette[Math.floor(seedOf(b.x, b.z, 2) * palette.length)];
  // Glazed 45 mm tile on town houses, precast on offices, coated metal on towers.
  const metal = palette === METAL || palette === DARK || pattern === P.PLANT || pattern === P.DIAGRID;
  return b.skin = {pattern, color, finish: metal ? 2 : palette === TILE || palette === TOWN ? 1 : 0};
}

// Storey grid shared by shader and geometry.
export function gridOf(b) {
  const {pattern} = skinOf(b);
  const y0 = b.y0 || 0;
  const shop = y0 < .6 ? (b.h > 11 ? 5.2 : Math.min(3.7, b.h)) : 0;
  const parapet = b.h > 7 ? 1.25 : .5;
  const target = pattern === P.BALCONY ? 3.05 : pattern === P.PUNCHED ? 3.45 : 3.95;
  const floors = Math.max(1, Math.round((b.h - shop - parapet) / target));
  return {shop, parapet, floors, storey: Math.max(.1, (b.h - shop - parapet) / floors)};
}

export function facadeMaterial(T, map, uniforms) {
  const material = reflectSky(new T.MeshStandardMaterial({map, roughness: 1}), .5);
  const [cast, tile, metal] = ['concrete', 'scratch', 'paint'].map(n => finishTextures(T, n));
  material.onBeforeCompile = s => {
    for (const key of ['uNight', 'uLite', 'uSkyTop', 'uSkyHorizon', 'uSun']) s.uniforms[key] = uniforms[key];
    [cast, tile, metal].forEach((t, k) => { s.uniforms['fc' + k] = {value: t.map}; s.uniforms['fr' + k] = {value: t.relief}; });
    s.vertexShader = `
      attribute float variant;
      attribute vec4 skin;
      // Per-building values are not interpolated: rounding would flip floor() between pixels.
      flat varying float vStyle, vBase, vThin;
      flat varying vec4 vSkin;
      flat varying vec3 vONorm, vSeed;
      flat varying vec2 vFaceSize;
      varying vec3 vWPos;
      varying vec2 vFace;
    ` + s.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vStyle = variant;
        vSkin = skin;
        vSeed = instanceMatrix[3].xyz;
        vMapUv = vec2(vMapUv.x + variant * 0.125, vMapUv.y);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 bSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 metric = (position + 0.5) * bSize;
        bool xFace = abs(objectNormal.x) > .5;
        vFace = vec2(xFace ? metric.z : metric.x, metric.y);
        vFaceSize = vec2(xFace ? bSize.z : bSize.x, bSize.y);
        vBase = instanceMatrix[3].y - bSize.y * .5;
        vThin = min(bSize.x, bSize.z);
        vONorm = objectNormal;
        vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`);

    const mean = n => `vec3(${FINISH[n][1].map(v => v.toFixed(4))})`;
    s.fragmentShader = `
      uniform float uNight, uLite;
      uniform vec3 uSkyTop, uSkyHorizon, uSun;
      uniform sampler2D fc0, fc1, fc2, fr0, fr1, fr2;
      ${finishGLSL}
      // Per-building values are not interpolated: rounding would flip floor() between pixels.
      flat varying float vStyle, vBase, vThin;
      flat varying vec4 vSkin;
      flat varying vec3 vONorm, vSeed;
      flat varying vec2 vFaceSize;
      varying vec3 vWPos;
      varying vec2 vFace;

      float fHash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      // A window opening with derivative-based edges.
      float slot(float x, float lo, float hi, float w) {
        return smoothstep(lo - w, lo + w, x) * (1. - smoothstep(hi - w, hi + w, x));
      }
      // Clear opening of one bay, in bay units. Everything outside it is wall.
      float opening(float pattern, bool shop, vec2 f, vec2 p, vec2 w) {
        if (shop) return slot(f.x, .055, .945, w.x) * slot(f.y, .07, .70, w.y);
        if (pattern == 0.) return slot(f.x, .030, .970, w.x) * slot(f.y, .17, .985, w.y);
        if (pattern == 1.) return slot(f.y, .30, .84, w.y);
        if (pattern == 2.) return slot(f.x, .20, .80, w.x) * slot(f.y, .24, .80, w.y);
        if (pattern == 3.) return slot(f.x, .23, .77, w.x) * slot(f.y, .13, .95, w.y);
        if (pattern == 4.) return slot(f.x, .025, .975, w.x) * slot(f.y, .34, .93, w.y);
        if (pattern == 5.) { vec2 g = fract(p * .5); return slot(g.x, .09, .91, w.x * .5) * slot(g.y, .10, .95, w.y * .5); }
        if (pattern == 6.) return slot(f.x, .03, .97, w.x) * slot(f.y, .16, .98, w.y);
        return slot(f.y, .56, .80, w.y) * slot(f.x, .06, .94, w.x);
      }
      // Sashes and transoms standing in the plane of the glass.
      float sash(float pattern, bool shop, vec2 f, vec2 w) {
        if (shop) return 1. - slot(f.x, .492, .508, w.x) - .9 * slot(f.y, .575, .59, w.y);
        if (pattern == 1.) return 1. - slot(f.x, .488, .512, w.x) - slot(f.x, -.02, .010, w.x) - slot(f.x, .990, 1.02, w.x);
        if (pattern == 2.) return 1. - slot(f.x, .488, .512, w.x) - .9 * slot(f.y, .62, .635, w.y);
        if (pattern == 4.) return (slot(f.x, .10, .55, w.x) + slot(f.x, .66, .88, w.x)) * slot(f.y, .34, .84, w.y) * (1. - slot(f.x, .32, .335, w.x));
        if (pattern == 5.) return slot(f.x, .02, .98, w.x) * (1. - slot(f.y, .0, .10, w.y));
        return 1.;
      }
      // Sky and a plausible opposite skyline, so glass reads as glass by day.
      vec3 cityReflection(vec3 R) {
        vec3 sky = mix(mix(uSkyHorizon, uSkyTop, .45), uSkyTop * mix(.86, 1., uNight), sqrt(clamp(R.y * 1.6, 0., 1.)));
        float a = atan(R.z, R.x) * 7. + (vWPos.x + vWPos.z) * .012;
        float block = floor(a);
        float top = .05 + .30 * fHash(vec2(block, floor(vSeed.x)));
        float mass = 1. - smoothstep(top, top + .025, R.y);
        vec3 wall = mix(uSkyTop * .5, vec3(.16, .20, .27), .55) * (.72 + .5 * fHash(vec2(block, 7.)));
        wall *= .86 + .14 * step(.4, fract(R.y * 34.));
        wall = mix(wall, vec3(.028, .042, .085) + vec3(.55, .43, .25) * step(.8, fHash(vec2(floor(a * 6.), floor(R.y * 34.)))) * .35, uNight);
        return mix(sky, wall, mass * .82);
      }
      // One room behind each bay. p is 0..1 on the window plane, dir points in.
      vec3 room(vec2 p, vec3 dir, vec2 size, vec2 id, vec3 lamp, float lit, bool shop) {
        float depth = shop ? 6.5 : 4.8;
        vec3 d = vec3(dir.xy / size, max(dir.z, .02) / depth);
        vec2 wall = (step(0., d.xy) - p) / (sign(d.xy) * max(abs(d.xy), vec2(.0003)));
        float tBack = 1. / d.z;
        float t = min(tBack, min(wall.x, wall.y));
        vec3 h = vec3(p, 0.) + d * t;
        float kind = fHash(id * 1.7 + 3.1);
        float power = mix(.20 + .16 * lit, .035 + 1.06 * lit, uNight);
        vec3 c;
        if (t == wall.y) {
          vec2 g = abs(fract(vec2(h.x * 2., h.z * 2.)) - .5);
          c = d.y > 0. ? vec3(.34, .36, .39) + lamp * step(g.x, .30) * step(g.y, .12) * (1.2 * lit + .1)
                       : (shop ? vec3(.33, .28, .22) : vec3(.15, .16, .19));
        } else if (t == tBack) {
          c = mix(vec3(.38, .38, .39), vec3(.44, .36, .28), kind);
          if (kind > .45) c = mix(c, c * .42, slot(h.x, .36, .64, .02) * step(h.y, .74));
          else c = mix(c, vec3(.75, .80, .84), .55 * slot(h.x, .18, .82, .02) * slot(h.y, .4, .78, .02));
          c += lamp * smoothstep(.55, 1., h.y) * .28 * lit;
        } else c = mix(vec3(.28, .29, .32), vec3(.35, .30, .25), kind) * (.7 + .3 * h.y);
        c *= lamp * power * mix(1.05, .55, h.z);
        // Furniture on an intermediate plane keeps parallax when walking past.
        float tm = .42 / d.z;
        if (tm < t) {
          vec2 m = p + d.xy * tm;
          if (shop) {
            float shelf = step(m.y, .52) * step(.22, abs(fract(m.x * 2.) - .5)) * step(.12, fract(m.y * 6.));
            c = mix(c, lamp * (.12 + .5 * fHash(floor(m * vec2(22., 12.)) + id)) * power, shelf * .9);
          } else if (kind > .3 && m.y < .3 && abs(m.x - .5) < .37) c = vec3(.035, .045, .06) + lamp * .07 * power;
          else if (lit > .4 && kind > .5 && slot(m.y, .3, .45, .01) * slot(m.x, .38, .62, .01) > .5) c = vec3(.30, .52, .62) * power;
        }
        return c;
      }
    ` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 N0 = normalize(vONorm);
      if (abs(N0.y) > .5) {
        // Roof membrane with a coarse seam. Falling snow is added by snowSurface.
        diffuseColor.rgb = mix(vec3(.24, .26, .29), vSkin.rgb, .25) * (.92 + .08 * step(.04, fract(vWPos.x * .33)));
      } else if (vStyle > 4.5 && vStyle < 6.5) {
        // Remaining heritage panels keep their drawn masonry.
        float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
        totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.62, .92, lum) * mix(.05, .42, uNight);
      } else {
        float pattern = floor(vSkin.a + .5);
        vec3 wall = vSkin.rgb;
        float W = vFaceSize.x, H = vFaceSize.y, u = vFace.x, v = vFace.y;
        float seed = fHash(floor(vSeed.xz) + .5);
        bool thin = vThin < 3.5;
        bool plant = pattern > 6.5;

        float shopH = vBase < .6 ? (H > 11. ? 5.2 : min(3.7, H)) : 0.;
        if (H < 5.6) shopH = H;
        if (thin || plant) shopH = 0.;
        float parapet = H > 7. ? 1.25 : .5;
        float storey0 = pattern == 4. ? 3.05 : pattern == 2. ? 3.45 : 3.95;
        float floors = max(1., floor((H - shopH - parapet) / storey0 + .5));
        float fh = max(.1, (H - shopH - parapet) / floors);
        float bay0 = pattern == 0. ? 1.65 : pattern == 1. ? 3.2 : pattern == 2. ? 2.9 : pattern == 3. ? 1.6
                   : pattern == 4. ? 5.8 : pattern == 5. ? 3.9 : pattern == 6. ? 2.2 : 6.4;
        bool shop = v < shopH;
        if (shop) bay0 = 4.6;
        float margin = shop ? .35 : pattern == 0. || pattern == 3. ? .3 : .7;
        float bays = max(1., floor((W - 2. * margin) / bay0 + .5));
        float bw = (W - 2. * margin) / bays;
        float x = (u - margin) / bw;
        float y = shop ? v / shopH : (v - shopH) / fh;
        vec2 id = vec2(floor(x), floor(y));
        vec2 f = fract(vec2(x, y));
        vec2 w = vec2(fwidth(u) / bw, fwidth(v) / (shop ? shopH : fh));
        float blur = smoothstep(.28, .95, max(w.x, w.y));
        w = min(w * .7, vec2(.2));
        bool edge = u < margin || u > W - margin || (!shop && v > H - parapet);

        float cover = .5, neon = 0.;
        vec3 frame = wall;
        vec3 tint = seed < .34 ? vec3(.80, .93, 1.) : seed < .62 ? vec3(.80, .98, .93) : seed < .82 ? vec3(.95, .94, .92) : vec3(1., .90, .78);
        vec3 T0 = abs(N0.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
        vec3 D = normalize(vWPos - cameraPosition);
        vec2 unit = vec2(bw, shop ? shopH : fh);
        float deep = shop ? .42 : pattern == 0. ? .10 : pattern == 1. ? .26 : pattern == 2. ? .24 : pattern == 3. ? .52 : pattern == 4. ? 1.15 : pattern == 5. ? .55 : pattern == 6. ? .22 : .16;
        if (thin) deep = min(deep, .12);
        // Look through the opening at a pane set back in the wall. Where the ray
        // leaves the bay first it meets the jamb, soffit or sill instead.
        float mouth = opening(pattern, shop, f, vec2(x, y), w);
        vec2 shift = vec2(dot(D, T0), D.y) / max(.05, -dot(D, N0)) * deep / unit;
        vec2 fi = f + shift, wide = w * 1.2;
        vec2 span = pattern == 5. && !shop ? vec2(2.) : vec2(1.);
        vec2 bayIn = floor((vec2(x, y) + shift) / span) - floor(vec2(x, y) / span);
        bool same = pattern == 1. && !shop ? bayIn.y == 0. : bayIn == vec2(0.);
        vec2 fr = fract(vec2(x, y) + shift);
        float seen = same ? opening(pattern, shop, fr, vec2(x, y) + shift, wide) : 0.;
        float sunny = dot(uSun, N0), lit0 = 1.;
        if (sunny > .02) {
          vec2 back = shift + vec2(dot(uSun, T0), uSun.y) / sunny * deep / unit;
          vec2 bayUp = floor((vec2(x, y) + back) / span) - floor(vec2(x, y) / span);
          lit0 = (pattern == 1. && !shop ? bayUp.y == 0. : bayUp == vec2(0.)) ? opening(pattern, shop, fract(vec2(x, y) + back), vec2(x, y) + back, wide + .02) : 0.;
        }
        float bars = clamp(sash(pattern, shop, fr, wide), 0., 1.);
        float glass = mouth * seen * bars, reveal = mouth * (1. - seen), sashes = mouth * seen * (1. - bars);
        if (shop) {
          cover = .56;
          float fascia = slot(f.y, .745, .93, w.y) * slot(f.x, .03, .97, w.x);
          float brand = fHash(vec2(floor(id.x * .5), seed * 91.));
          vec3 board = brand < .2 ? vec3(.10, .32, .42) : brand < .38 ? vec3(.52, .13, .16) : brand < .55 ? vec3(.72, .60, .38)
                     : brand < .72 ? vec3(.12, .14, .19) : brand < .86 ? vec3(.17, .36, .27) : vec3(.78, .78, .74);
          frame = mix(mix(wall * .62, vec3(.13, .14, .16), .35), board, fascia);
          neon = fascia * (vStyle < 1.5 ? .75 : .32);
        } else if (pattern == 0.) { cover = .80; frame = mix(wall, vec3(.20, .23, .27), .35); }
        else if (pattern == 1.) cover = .53;
        else if (pattern == 2.) {
          cover = .34;
          frame = mix(wall, wall * 1.22 + .05, slot(f.x, .16, .84, w.x) * slot(f.y, .185, .235, w.y));
        } else if (pattern == 3.) { cover = .46; frame = mix(wall, wall * 1.12, slot(f.x, -.1, .16, w.x)); }
        else if (pattern == 4.) {
          cover = .28;
          frame = mix(wall, mix(wall, vec3(.75, .78, .80), .35), 1. - smoothstep(.34 - w.y, .34 + w.y, f.y));
        } else if (pattern == 5.) cover = .62;
        else if (pattern == 6.) {
          // Expressed bracing, two storeys to a node.
          float mx = u / 11., my = (v - shopH) / 15.8;
          float d1 = abs(fract(mx + my) - .5), d2 = abs(fract(mx - my) - .5);
          float band = max(fwidth(mx) + fwidth(my), .004);
          float strut = 1. - smoothstep(.030, .030 + band, min(d1, d2));
          glass *= 1. - strut; reveal *= 1. - strut; sashes *= 1. - strut;
          cover = .66;
          frame = mix(vec3(.11, .12, .14), wall * 1.08, strut);
        } else {
          float rib = .84 + .16 * smoothstep(.1, .3, abs(fract(v * 1.6) - .5)) * (1. - smoothstep(.15, .6, fwidth(v) * 1.6));
          frame = wall * rib * (1. - .3 * (1. - slot(f.x, .008, .992, w.x)));
          if (seed <= .35 && !thin) { glass = 0.; reveal = 0.; sashes = 0.; }
          cover = .2;
        }
        if (edge) { glass = 0.; reveal = 0.; sashes = 0.; neon = 0.; frame = v > H - parapet ? wall * .92 : wall; cover = 0.; }

        // Real cladding: tile, precast or coated metal at its own scale.
        float finish = fract(vSkin.a) * 4.;
        vec2 cuv = vec2(dot(vWPos, T0), v + vBase);
        vec3 clad, bent;
        if (finish > 1.5) { clad = texture2D(fc2, cuv / 1.6).rgb / ${mean('paint')}; bent = texture2D(fr2, cuv / 1.6).xyz; }
        else if (finish > .5) { clad = texture2D(fc1, cuv / vec2(1.82, 1.68)).rgb / ${mean('scratch')}; clad = mix(vec3(dot(clad, vec3(.33))), clad, .55); bent = texture2D(fr1, cuv / vec2(1.82, 1.68)).xyz; }
        else { clad = texture2D(fc0, cuv / 3.6).rgb / ${mean('concrete')}; bent = texture2D(fr0, cuv / 3.6).xyz; }
        float slow = grainNoise(cuv * .19 + seed * 60.), runs = grainNoise(vec2(cuv.x * 2.3, cuv.y * .07) + seed * 30.);
        clad *= (.86 + .28 * slow) * (1. - .22 * smoothstep(.52, .95, runs));
        frame *= mix(clad, vec3(1.), neon);
        frame = mix(frame, frame * mix(.62, .42, step(fr.y, f.y)), reveal);
        frame = mix(frame, mix(vec3(.16, .17, .18), vec3(.62, .63, .62), step(.62, seed)), sashes);
        bumpAt = (bent.xy * 2. - 1.) * (1. - max(mouth, neon)) * (1. - blur);
        roughAt = mix(clamp(bent.z, .2, 1.), .4, sashes);
        faceT = T0;

        // Panel joints, soot under ledges and a little per-panel variation.
        if (!shop && uLite < .5) {
          vec2 joint = abs(fract(vec2(u / 3.2, (v - shopH) / fh * 1.)) - .5);
          float line = max(smoothstep(.487, .5, joint.x), smoothstep(.482, .5, joint.y)) * (1. - blur);
          frame *= 1. - .16 * line;
          frame *= .95 + .1 * fHash(vec2(floor(u / 3.2), floor(v / fh)) + seed * 40.) * (1. - blur);
        }
        float ground = mix(.70, 1., smoothstep(0., 9., v + vBase));

        vec3 R = reflect(D, N0);
        vec3 refl = cityReflection(R) * tint;
        float fres = pow(1. - clamp(abs(dot(D, N0)), 0., 1.), 3.);

        // Offices light by floor and tenant, homes by room.
        float group = pattern == 4. || pattern == 2. ? 1. : 3. + floor(seed * 4.);
        vec2 tenant = vec2(floor(id.x / group), id.y) + seed * 57.;
        float occupied = pattern == 4. ? .46 : .36 + .26 * seed;
        float on = step(1. - occupied, fHash(tenant));
        on *= .55 + .45 * fHash(id + seed * 31.);
        vec3 warm = vec3(1., .74, .43), cool = vec3(.86, .93, 1.);
        vec3 lamp = mix(cool, warm, pattern == 4. ? .72 + .28 * fHash(tenant + 9.) : step(.45, seed) * .75 + .12);
        if (shop) { on = .72 + .28 * fHash(id + 5.); lamp = mix(warm, cool, .35 * fHash(tenant + 2.)); }
        lamp = mix(mix(vec3(.44, .53, .62), lamp, shop ? .72 : .26), lamp, uNight);
        vec3 inside;
        if (thin) inside = mix(vec3(.26, .33, .40), vec3(.30, .27, .21), uNight);
        else if (uLite > .5 || blur > .85) inside = lamp * mix(.10 + .05 * on, .015 + .46 * on, uNight);
        else inside = room(fr, vec3(dot(D, T0), D.y, max(.02, -dot(D, N0))), unit, id + seed * 77., lamp, on, shop);
        float mirror = mix(shop ? .20 : .56, .10, uNight) + fres * mix(.4, .34, uNight);
        if ((pattern == 0. || pattern == 6.) && !shop) mirror += .16 * (1. - uNight);
        inside *= mix(1., .72 + .5 * lit0 * step(.02, sunny), (1. - uNight) * (1. - blur));
        vec3 pane = mix(inside, refl, clamp(mirror, 0., .92));
        glintAt = pow(max(dot(R, uSun), 0.), 420.) * 5. * glass * mix(lit0, 1., blur) * (1. - uNight);

        glass = mix(glass, cover * (edge ? 0. : 1.), blur);
        vec3 solidColor = frame * ground;
        glassAt = glass;
        diffuseColor.rgb = solidColor * (1. - glass);
        totalEmissiveRadiance += pane * glass * mix(1., 1.5 , uNight);
        // Signs and slender light lines. They fade to paint by day.
        vec3 accent = fHash(vec2(seed, 4.)) > .5 ? vec3(.24, .86, 1.) : vec3(1., .30, .56);
        vec3 lineColor = shop ? frame * 1.9 + .03 : accent;
        totalEmissiveRadiance += lineColor * neon * (1. - glass) * mix(.04, 1.1, uNight) * (1. - .5 * blur);
        // Street light grazes the lowest storeys at night.
        totalEmissiveRadiance += solidColor * (1. - glass) * uNight * mix(vec3(.05, .065, .11), vec3(.14, .12, .10), exp(-(v + vBase) * .16));
      }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat glassAt = 0., glintAt = 0., roughAt = .9; vec2 bumpAt = vec2(0.); vec3 faceT = vec3(1., 0., 0.);')
      .replace('#include <lights_physical_fragment>', `
        roughnessFactor = roughAt; metalnessFactor = 0.;
        if (glassAt < .5 && abs(vONorm.y) < .5) normal = normalize(normal + (viewMatrix * vec4(faceT * bumpAt.x + vec3(0., bumpAt.y, 0.), 0.)).xyz);
        #include <lights_physical_fragment>`)
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(1., .93, .80) * glintAt * citySun;\n#include <opaque_fragment>');
  };
  return material;
}

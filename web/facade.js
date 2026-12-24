// Procedural elevations for every city block. One instanced box carries a wall
// colour and a window pattern. All bays and storeys snap to the real size of the
// building, so corners, parapets and shop bands line up at any height.
import {STYLE} from './map.js';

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
  return b.skin = {pattern, color};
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
  const material = new T.MeshLambertMaterial({map});
  material.onBeforeCompile = s => {
    for (const key of ['uNight', 'uLite', 'uSkyTop', 'uSkyHorizon']) s.uniforms[key] = uniforms[key];
    s.vertexShader = `
      attribute float variant;
      attribute vec4 skin;
      varying float vStyle;
      varying vec4 vSkin;
      varying vec3 vWPos, vONorm, vSeed;
      varying vec2 vFace, vFaceSize;
      varying float vBase, vThin;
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

    s.fragmentShader = `
      uniform float uNight, uLite;
      uniform vec3 uSkyTop, uSkyHorizon;
      varying float vStyle;
      varying vec4 vSkin;
      varying vec3 vWPos, vONorm, vSeed;
      varying vec2 vFace, vFaceSize;
      varying float vBase, vThin;

      float fHash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      // A window opening with derivative-based edges.
      float slot(float x, float lo, float hi, float w) {
        return smoothstep(lo - w, lo + w, x) * (1. - smoothstep(hi - w, hi + w, x));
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

        float glass = 0., cover = .5, neon = 0., recess = 1.;
        vec3 frame = wall;
        vec3 tint = seed < .34 ? vec3(.80, .93, 1.) : seed < .62 ? vec3(.80, .98, .93) : seed < .82 ? vec3(.95, .94, .92) : vec3(1., .90, .78);
        if (shop) {
          // Glazed frontage, piers, stall riser and a lit fascia.
          glass = slot(f.x, .055, .945, w.x) * slot(f.y, .07, .70, w.y);
          glass *= 1. - .85 * slot(f.x, .49, .51, w.x);
          cover = .56;
          float fascia = slot(f.y, .745, .93, w.y) * slot(f.x, .03, .97, w.x);
          float brand = fHash(vec2(floor(id.x * .5), seed * 91.));
          vec3 board = brand < .2 ? vec3(.10, .32, .42) : brand < .38 ? vec3(.52, .13, .16) : brand < .55 ? vec3(.72, .60, .38)
                     : brand < .72 ? vec3(.12, .14, .19) : brand < .86 ? vec3(.17, .36, .27) : vec3(.78, .78, .74);
          frame = mix(mix(wall * .62, vec3(.13, .14, .16), .35), board, fascia);
          neon = fascia * (vStyle < 1.5 ? .75 : .32);
        } else if (pattern == 0.) {
          float mull = slot(f.x, .035, .965, w.x);
          glass = mull * slot(f.y, .17, .985, w.y);
          cover = .80;
          frame = mix(mix(vec3(.16, .20, .25), wall, .35), wall, 1. - mull);
          recess = .3;
        } else if (pattern == 1.) {
          glass = slot(f.y, .30, .84, w.y) * (1. - .8 * slot(f.x, .492, .508, w.x)) * slot(f.x, .012, .988, w.x);
          cover = .53;
        } else if (pattern == 2.) {
          glass = slot(f.x, .20, .80, w.x) * slot(f.y, .24, .80, w.y);
          glass *= 1. - .9 * slot(f.x, .488, .512, w.x);
          cover = .34;
          float sill = slot(f.x, .16, .84, w.x) * slot(f.y, .185, .235, w.y);
          frame = mix(wall, wall * 1.22 + .05, sill);
        } else if (pattern == 3.) {
          glass = slot(f.x, .23, .77, w.x) * slot(f.y, .13, .95, w.y);
          cover = .46;
          frame = mix(wall * .42, wall, 1. - slot(f.x, .23, .77, w.x));
        } else if (pattern == 4.) {
          // Dwellings: recessed sliding doors behind each balcony front.
          float leaf = slot(f.x, .10, .55, w.x) + slot(f.x, .66, .88, w.x);
          glass = leaf * slot(f.y, .34, .83, w.y) * (1. - .8 * slot(f.x, .32, .335, w.x));
          cover = .33;
          float rail = 1. - smoothstep(.30 - w.y, .30 + w.y, f.y);
          frame = mix(wall * mix(.62, .9, f.y), mix(wall, vec3(.75, .78, .80), .4), rail);
        } else if (pattern == 5.) {
          vec2 g = fract(vec2(x * .5, y * .5));
          vec2 gw = w * .5;
          float bigBay = slot(g.x, .09, .91, gw.x) * slot(g.y, .10, .95, gw.y);
          glass = bigBay * slot(f.x, .03, .97, w.x) * (1. - slot(f.y, .0, .12, w.y));
          cover = .62;
          frame = mix(wall, vec3(.15, .18, .22), bigBay);
        } else if (pattern == 6.) {
          float mx = u / 11., my = (v - shopH) / 15.8;
          float d1 = abs(fract(mx + my) - .5), d2 = abs(fract(mx - my) - .5);
          float band = max(fwidth(mx) + fwidth(my), .004);
          float strut = 1. - smoothstep(.045, .045 + band, min(d1, d2));
          glass = (1. - strut) * slot(f.x, .03, .97, w.x) * slot(f.y, .16, .98, w.y);
          cover = .62;
          frame = mix(vec3(.10, .12, .16), wall * 1.08, strut);
          neon = (1. - smoothstep(.006, .006 + band, min(d1, d2))) * .85;
        } else {
          // Plant rooms and transport structures: ribbed cladding, slot windows.
          float rib = .84 + .16 * smoothstep(.1, .3, abs(fract(v * 1.6) - .5)) * (1. - smoothstep(.15, .6, fwidth(v) * 1.6));
          frame = wall * rib * (1. - .3 * (1. - slot(f.x, .008, .992, w.x)));
          glass = seed > .35 || thin ? slot(f.y, .56, .80, w.y) * slot(f.x, .06, .94, w.x) : 0.;
          cover = .2;
        }
        if (edge) { glass = 0.; neon = 0.; frame = v > H - parapet ? wall * .92 : wall; cover = 0.; }

        // Panel joints, soot under ledges and a little per-panel variation.
        if (!shop && uLite < .5) {
          vec2 joint = abs(fract(vec2(u / 3.2, (v - shopH) / fh * 1.)) - .5);
          float line = max(smoothstep(.487, .5, joint.x), smoothstep(.482, .5, joint.y)) * (1. - blur);
          frame *= 1. - .16 * line;
          frame *= .95 + .1 * fHash(vec2(floor(u / 3.2), floor(v / fh)) + seed * 40.) * (1. - blur);
        }
        float ground = mix(.70, 1., smoothstep(0., 9., v + vBase));

        vec3 T0 = abs(N0.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
        vec3 D = normalize(vWPos - cameraPosition);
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
        else inside = room(f, vec3(dot(D, T0), D.y, max(.02, -dot(D, N0))), vec2(bw, shop ? shopH : fh), id + seed * 77., lamp, on, shop);
        // The head of each opening shades the glass below it.
        float shade = 1. - .5 * recess * smoothstep(.62, .84, f.y) * (1. - uNight) * (1. - blur);
        float mirror = mix(shop ? .20 : .56, .10, uNight) + fres * mix(.4, .34, uNight);
        if ((pattern == 0. || pattern == 6.) && !shop) mirror += .16 * (1. - uNight);
        vec3 pane = mix(inside, refl, clamp(mirror, 0., .92)) * shade;

        glass = mix(glass, cover * (edge ? 0. : 1.), blur);
        vec3 solidColor = frame * ground;
        diffuseColor.rgb = mix(solidColor, pane * .10, glass);
        totalEmissiveRadiance += pane * glass * .94;
        // Signs and slender light lines. They fade to paint by day.
        vec3 accent = fHash(vec2(seed, 4.)) > .5 ? vec3(.24, .86, 1.) : vec3(1., .30, .56);
        vec3 lineColor = shop ? frame * 1.9 + .03 : accent;
        if (!shop && pattern == 6.) diffuseColor.rgb = mix(diffuseColor.rgb, accent * .45 + .1, neon * .5 * (1. - blur));
        totalEmissiveRadiance += lineColor * neon * (1. - glass) * mix(.04, .62, uNight) * (1. - .5 * blur);
        // Street light grazes the lowest storeys at night.
        totalEmissiveRadiance += solidColor * (1. - glass) * uNight * mix(vec3(.10, .125, .19), vec3(.34, .29, .24), exp(-(v + vBase) * .16));
      }`);
  };
  return material;
}

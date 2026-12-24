// Shelves of goods drawn as one pane with depth. art/relief.py photographs the
// Blender stock from the front: colour, direction and distance. The shader sends
// the line of sight through that picture, so packets shift against each other and
// hide what stands behind them, at the cost of two triangles per shelf.
import {loadPicture} from './models.js';

const WIDE = 2400, HIGH = 2048, SCALE = 420;     // As in art/relief.py.
const maps = {};

// Until a picture arrives the shelf shows its back panel, evenly lit.
function sheet(T, name, plain, format) {
  if (maps[name]) return maps[name];
  const dot = document.createElement('canvas'); dot.width = dot.height = 1;
  const c = dot.getContext('2d'); c.fillStyle = plain; c.fillRect(0, 0, 1, 1);
  const map = maps[name] = new T.Texture(dot);
  map.flipY = false; map.anisotropy = 8; map.needsUpdate = true;
  // Direction needs two channels and depth one; the rest would only fill memory.
  if (format) map.format = format; else map.colorSpace = T.SRGBColorSpace;
  loadPicture(name, image => { map.dispose(); map.image = image; map.needsUpdate = true; });
  return map;
}

/** Depth marching for a pane whose vertex colour holds the corners of its picture. */
export const reliefGLSL = `
  uniform sampler2D rColour, rFacing, rDepth;
  varying vec3 rP, rN; varying vec2 rUv; varying vec4 rRect; varying float rFlip;
  // Returns the place in the sheet (xy), the depth reached in metres (z) and
  // how much of the hit is a side seen edge-on (w).
  vec4 marchShelf(vec2 uv, vec3 ray, float deep, vec2 dx, vec2 dy) {
    const vec2 sheet = vec2(${WIDE}., ${HIGH}.);
    float footprint = max(length(dx * sheet), length(dy * sheet));
    if (footprint > 7.) return vec4(uv, 0., 0.);
    vec2 run = vec2(ray.x * rFlip, -ray.y) / max(ray.z, .10) * deep * ${SCALE}. / sheet;
    int count = int(mix(34., 10., clamp(ray.z * ray.z, 0., 1.)) * (footprint > 2.5 ? .6 : 1.));
    // Stop where the ray leaves the opening, at the side of the frame.
    vec2 lo = (min(rRect.xy, rRect.zw) - uv) / run, hi = (max(rRect.xy, rRect.zw) - uv) / run;
    vec2 leave = max(lo, hi);
    float limit = min(1., min(abs(run.x) < 1e-6 ? 1. : leave.x, abs(run.y) < 1e-6 ? 1. : leave.y));
    float step_ = limit / float(count), t = 0., before = 0., gap = 0., last = 0.;
    for (int k = 0; k < count; k++) {
      t += step_;
      gap = t - textureGrad(rDepth, uv + run * t, dx, dy).r;
      if (gap >= 0.) break;
      last = gap;
    }
    if (gap < 0.) return vec4(uv + run * limit, limit * deep, 0.);
    float a = t - step_, b = t;
    for (int k = 0; k < 5; k++) {
      float m = (a + b) * .5;
      if (m >= textureGrad(rDepth, uv + run * m, dx, dy).r) b = m; else a = m;
    }
    vec2 at = uv + run * b;
    // Behind the front face of a packet: its side, for which the picture has no texels.
    float side = smoothstep(.010, .035, (b - textureGrad(rDepth, at + sign(run) * 1.5 / sheet, dx, dy).r) * deep);
    return vec4(at, b * deep, side);
  }`;

export function reliefMaterial(T, roomGLSL, centimetres) {
  const m = new T.MeshBasicMaterial();
  m.customProgramCacheKey = () => 'relief-' + centimetres;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {rColour: {value: sheet(T, 'goods', '#b9b4aa')}, rFacing: {value: sheet(T, 'goods-n', '#8080ff', T.RGFormat)}, rDepth: {value: sheet(T, 'goods-d', '#fff', T.RedFormat)}});
    s.vertexShader = `attribute vec4 color;
      varying vec3 rP, rN; varying vec2 rUv; varying vec4 rRect; varying float rFlip;
      ` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 rw = vec4(transformed, 1.); vec3 rn = normal, foot = vec3(0.);
      #ifdef USE_INSTANCING
        rw = instanceMatrix * rw; rn = mat3(instanceMatrix) * rn; foot = instanceMatrix[3].xyz;
      #endif
      rP = (modelMatrix * rw).xyz; rN = mat3(modelMatrix) * rn; rRect = color;
      // Every other shelf is stocked the other way round.
      rFlip = fract(sin(dot(floor(foot.xz * 2. + .5), vec2(12.99, 78.23))) * 43758.5) > .5 ? 1. : -1.;
      rUv = vec2(rFlip > 0. ? uv.x : color.x + color.z - uv.x, uv.y);`);
    s.fragmentShader = roomGLSL + reliefGLSL + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 n = normalize(rN), look = normalize(rP - cameraPosition), side = normalize(cross(vec3(0., 1., 0.), n));
      vec2 dx = dFdx(rUv), dy = dFdy(rUv);
      vec4 seen = marchShelf(rUv, vec3(dot(look, side), look.y, -dot(look, n)), ${(centimetres / 100).toFixed(2)}, dx, dy);
      vec3 facing = vec3(textureGrad(rFacing, seen.xy, dx, dy).xy * 2. - 1., 0.);
      facing.z = sqrt(max(0., 1. - dot(facing.xy, facing.xy)));
      facing.x *= rFlip;
      vec3 bent = normalize(side * facing.x + vec3(0., facing.y, 0.) + n * max(facing.z, .05));
      vec3 c = textureGrad(rColour, seen.xy, dx, dy).rgb;
      // A packet's top catches the lamps, its flank and underside do not. What the
      // picture stretches into depth is the row behind: a seam every 8.5 cm says so.
      float up = -look.y, row = seen.z / .085, soft = clamp(fwidth(row) * 1.5, .02, 1.);
      float seam = smoothstep(.16 + soft, .05, min(fract(row), 1. - fract(row))) * (1. - smoothstep(.3, .9, soft));
      // The cheeks of the frame are one piece.
      seam *= step(.0075, min(abs(seen.x - rRect.x), abs(seen.x - rRect.z)));
      c *= mix(1., (.62 + .30 * smoothstep(0., .5, up)) * (1. - .45 * seam), seen.w);
      vec3 inside = rP + look * seen.z;
      vec3 light = roomGlow(bent, inside) * (1.12 - .55 * seen.z / ${(centimetres / 100).toFixed(2)});
      float gleam = pow(clamp(dot(normalize(vec3(0., .75, 0.) + n * .66), normalize(bent - look)), 0., 1.), 38.);
      diffuseColor.rgb = c * light * 1.5 + gleam * .10 * (1. - seen.w);`);
  };
  return m;
}

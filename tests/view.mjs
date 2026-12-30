// Whatever is in the picture has to be on the lists, however the viewer walks and turns; and the lawn's two rules must agree.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createView} from '../web/view.js';
import {lawnAt} from '../web/grass.js';

const camera = (x, y, z, yaw, pitch, fov, aspect) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = 1 / Math.tan(fov * Math.PI / 360);
  return {matrixWorld: {elements: [cy, 0, -sy, 0, sy * sp, cp, cy * sp, 0, sy * cp, -sp, cy * cp, 0, x, y, z, 1]}, projectionMatrix: {elements: [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, -.2, 0]}};
};
const inPicture = (c, [x, y, z]) => {
  const m = c.matrixWorld.elements, p = c.projectionMatrix.elements, d = [x - m[12], y - m[13], z - m[14]], at = k => d[0] * m[k] + d[1] * m[k + 1] + d[2] * m[k + 2], w = -at(8);
  return w > 0 && Math.abs(at(0) * p[0]) < w && Math.abs(at(4) * p[5]) < w;
};
let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const points = Array.from({length: 1500}, () => [random() * 400 - 200, random() * 30, random() * 400 - 200]), view = createView();
let x = 0, z = 0, yaw = 0, pitch = 0, drawn = 0, shown = 0, renewed = 0, frames = 1500, list = new Set(), stamp = -1;
for (let k = 0; k < frames; k++) {
  if (k % 400 === 399) { x = random() * 300 - 150; yaw = random() * 6; }                                            // a jump
  x += Math.sin(yaw) * .23; z += Math.cos(yaw) * .23; yaw += Math.sin(k / 40) * .06; pitch = Math.sin(k / 70) * .5;
  const c = camera(x, 1.7, z, yaw, pitch, 55, k % 800 < 400 ? .45 : 1.8), now = view.look(c, k % 97 === 0);
  if (now !== stamp) { stamp = now; renewed++; list = new Set(points.filter(p => view.sees(...p, 0))); }
  for (const p of points) if (inPicture(c, p)) { shown++; assert(list.has(p), `frame ${k}: something in the picture is missing`); }
  drawn += list.size;
}
assert(drawn < points.length * frames * .5, 'too much is drawn that nobody sees');
assert(renewed < frames * .7, 'the lists are renewed too often');

// The shader's rule, read as it stands and run here.
const source = readFileSync(new URL('../web/grass.js', import.meta.url), 'utf8').split('float lawn(vec2 p){')[1].split('\n      void main')[0];
for (const part of ['cell == vec2(1., 0.)', 'abs(p.y + 1140.) < 12.', 'abs(p.y + 1020.) < 3.1', 'abs(p.x + 900.) < 27.', 'a < 17.', 'step(3.1, a)', 'cell == vec2(-5., -3.)', 'q.x - 25.2, q.y - 38.2), q.y - 8.2', 'step(26., q.x)', 'step(4.8, q.y) * step(4.1, q.x)'])
  assert(source.includes(part), 'the lawn of the shader has changed, change lawnAt too: ' + part);
const zones = (i, j) => i === 0 ? 7 : i === 2 ? 3 : i === 3 ? 2 : 1;
assert(lawnAt(70, 200, zones, []) && !lawnAt(130, 60, zones, []) && lawnAt(330, 300, zones, []) && !lawnAt(302, 300, zones, []) && lawnAt(440, 330, zones, []) && !lawnAt(560, 300, zones, []));
assert(!lawnAt(70, 200, zones, [{x: 60, y: 190, z: 80, w: 210}]), 'no lawn over a hole');
console.log(`Everything in the picture was on the lists in ${frames} frames; ${Math.round(100 * drawn / points.length / frames)} % of the things drawn, lists renewed in ${Math.round(100 * renewed / frames)} % of the frames.`);

// The visitor: a grown-up traveller of twenty-six, modelled for this game (art/figures.py). Head, hair and dress
// are three pieces on one skeleton; whatever is bought later hangs on the same bones (wardrobe.js).
import {createMoves} from './pose.js';
import {FACES, figureMaterial, figureContour, figurePerson, figureLight, figureTurn, hairPicture, legPlaces, unfold} from './figure.js';
import {loadPicture} from './models.js';

/** Her own colours, and those of the clothes she arrives in. */
export const SELF = Object.freeze({skin: 0xffe4d6, hair: 0x5d3549, mid: 0x935f78, gleam: 0xffdbe4, tips: 0xa58ad6, iris: 0x173a48, iris2: 0x58cfc8, liner: 0x7a3a44, ink: 0x2c1f28, lip: 0x8c3238, white: 0xf6f2ee});
export const USUAL = Object.freeze({top: 0xefe7dd, inner: 0x2f3552, low: 0x33364a, shoe: 0x2c2530, trim: 0x2b2f49, metal: 0xcfb27a, accent: 0x3f7f86});
export const boneName = n => n[0].toLowerCase() + n.slice(1);

/** Seen a little from the side, a drawn person meets one's eye: how far the head follows a viewer `degrees` round it, in radians. */
export function glance(degrees) {
  const step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, r = Math.abs(degrees);
  return Math.sign(degrees) * .42 * step(8, 50, r) * (1 - step(80, 112, r));
}

/** `animate(dt, speed, grounded)` moves the figure, `animate.look(renderer, camera)` prepares it for that eye, `animate.rest()` for any other (a mirror's); `animate.ready` hands over the body. */
export function createAvatar(T, player, load, snow, status) {
  let move = () => {}, see = () => {}, rest = () => {}, arrived;
  const act = {seed: .37}, ready = new Promise(resolve => { arrived = resolve; });
  load('hero').then(({scene}) => {
    const joints = {}, found = {}, root = new T.Group(), person = figurePerson(T), pieces = new Set(), still = new T.Matrix4(), light = figureLight(T), skins = {value: light.skins.value};
    let own = {}, skeleton = null;
    root.name = 'Visitor';
    scene.traverse(o => {
      const name = o.userData.name ?? o.name;
      if (o.isBone) joints[boneName(name)] = o;
      else if (o.isSkinnedMesh) { found[name.split('_').slice(1).join('_')] = o; skeleton ??= o.skeleton; }
      if (o.userData.skull) own = o.userData;
    });
    root.add(joints.hips); person.place = {value: new T.Vector4(...FACES.young)}; person.skull.value.fromArray(own.skull); person.legsAt.value = legPlaces(T, skeleton); joints.headSize = 1; joints.lid = .0232;
    /** One more piece on the same bones. `source` keeps its geometry: every wearer of it shares the points. */
    function fit(source, colours, {folds = null, name = source.name, coarse = null} = {}) {
      const material = figureMaterial(T, {...SELF, ...colours}, {subject: true, person, folds, skins}), geometry = unfold(T, source), mesh = new T.SkinnedMesh(geometry, material), line = new T.SkinnedMesh(geometry, figureContour(T, material, true));
      for (const m of [mesh, line]) { m.frustumCulled = false; m.layers.enable(1); m.bind(skeleton, still); root.add(m); }
      mesh.name = name; line.name = name + ' line';
      mesh.userData.coarse = coarse && unfold(T, coarse);
      const piece = {mesh, line, material, set plain(v) { mesh.geometry = line.geometry = v && mesh.userData.coarse || geometry; }, get visible() { return mesh.visible; }, set visible(v) { mesh.visible = v; line.visible = v && drawn; }};
      pieces.add(piece); return piece;
    }
    let drawn = true;
    const head = fit(found.head, {}, {coarse: found.head_1}), hair = fit(found.hair, {}, {coarse: found.hair_1}), dress = fit(found.dress, USUAL, {coarse: found.dress_1}), hairs = new Set([hair]), hanging = new Set();
    loadPicture('fold-usual', image => { dress.material.userData.folds.value = foldPicture(T, image); });
    const pose = createMoves(T)(joints), eye = new T.Vector3(), at = new T.Vector3(), volume = hairPicture(T); let bare = light.skins.value;
    move = (dt, speed, grounded) => {
      act.yaw = player.rotation.y; pose(act, dt, speed, grounded);
      const g = act.face?.gaze; if (g) person.gaze.value.set(-g[0] * 1.2 + (act.glance ?? 0) * .10, g[1] * 1.2, 0);
      if (light.skins.value !== bare) { if (skins.value === bare) skins.value = light.skins.value; bare = light.skins.value; body.onSkin?.(); }
    };
    see = (renderer, camera) => {
      if (!player.visible) return;
      eye.setFromMatrixPosition(camera.matrixWorld); joints.head.getWorldPosition(at);
      const dx = eye.x - at.x, dz = eye.z - at.z, far = Math.hypot(dx, dz, eye.y - at.y), lines = far < 9;
      if (lines !== drawn) { drawn = lines; for (const p of pieces) p.line.visible = p.mesh.visible && drawn; }
      // Degrees the eye has gone round to her left (+): first round the body, for the glance, then round the head as it stands.
      const e = joints.head.matrixWorld.elements, round = (x, z) => Math.atan2(dx * -z + dz * x, dx * x + dz * z) * 180 / Math.PI, y = player.rotation.y, body = round(-Math.sin(y), -Math.cos(y));
      act.glance = act.act || far > 7 ? 0 : glance(body) * (1 - Math.min(1, (act.v ?? 0) / 4));
      const yaw = round(-e[8], -e[10]), pitch = Math.atan2(eye.y - at.y - .07, Math.hypot(dx, dz)) * 180 / Math.PI;
      figureTurn(person.turn.value, yaw, pitch);
      // Close by, the hair throws its own shadow on the face; further off a painted fringe does.
      // From behind nobody sees the face: it may be plain then, and needs no shadow.
      const turned = Math.abs(yaw) > 122; for (const p of pieces) p.plain = far > 11; if (turned) head.plain = true;
      if (far < 3.4 && !turned) volume(renderer, camera, [...hairs, ...hanging].map(p => p.mesh), joints.head, [head.material]); else rest();
    };
    rest = () => { person.hairView.value.set(0, 0, 0, 0); };
    move(0, 0, true);
    player.clear().add(root);
    player.userData.avatarReady = true;
    const body = {scene: root, joints, skeleton, person, fit, pieces, head, hair, dress, hairs, hanging, skins, bareSkins: () => light.skins.value, marks: own.marks};
    arrived(body);
  }).catch(error => {
    status('hero', 'fallback');
    console.warn('Using the basic player', error);
  });
  return Object.assign((dt, speed, grounded) => move(dt, speed, grounded), {ready, act, look: (renderer, camera) => see(renderer, camera), rest: () => rest()});
}

/** The drawn folds of a garment. */
export function foldPicture(T, image, anisotropy = 4) {
  const t = new T.Texture(image); t.flipY = false; t.anisotropy = anisotropy; t.needsUpdate = true; return t;
}

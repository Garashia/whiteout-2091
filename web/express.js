// The expresses themselves: carriages, noses, doors and seats from art/vehicles.py in the colours
// of web/lines.js. station.js moves them; its plain boxes stand in until the models are here.
import {createCoachwork} from './vehicles.js';
import {CAR_GAP, CAR_LENGTH, TRAIN_FLOOR_Y} from './station.js';

const PITCH = CAR_LENGTH + CAR_GAP, PANEL = .725, SEATS = 36;
const plainLook = cfg => { const c = v => parseInt(v.slice(1), 16), base = c(cfg.bodyColor), glow = c(cfg.glowColor), dark = (base >> 16 & 255) + (base >> 8 & 255) + (base & 255) < 330; return {base, band: dark ? 0xdfe4e8 : 0x26303e, accent: glow, glow, style: base % 7, seat: [0x2f4a68, glow], weave: glow % 7, wood: 0xa98a66, dado: 0x76604c, runner: 0x2c3e54}; };

/** Geometry turned about the upright axis through the middle of the car, so that instances keep their winding. */
function mirrored(T, g) {
  const out = g.clone(); for (const key of ['position', 'normal']) { const a = out.attributes[key]; for (let k = 0; k < a.count; k++) a.setX(k, -a.getX(k)); }
  if (out.index) { const i = out.index.array.slice(); for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } out.setIndex(new T.BufferAttribute(i, 1)); }
  return out;
}
/** Where the 36 pairs of seats stand in a car, and which way they face. */
export const seatPlaces = Array.from({length: SEATS}, (_, k) => { const m = k < SEATS / 2 ? -1 : 1, r = Math.floor((k % (SEATS / 2)) / 2), s = k % 2 ? 1 : -1; return [m * (2.25 + r * 1.06), s]; });

export function createExpress(T, scene, fleet) {
  const work = createCoachwork(T), group = new T.Group(), sets = [], m = new T.Matrix4(), half = new T.Matrix4().makeRotationY(Math.PI), t4 = new T.Matrix4(); group.name = 'Expresses'; scene.add(group);
  let parts = null, left = null;
  const load = () => { load.asked ??= work.parts('express').then(p => { left = p.get('leaf').map(o => ({...o, geometry: mirrored(T, o.geometry)})); parts = p; }).catch(e => { console.warn('Plain trains today', e); }); return load.asked; };

  /** A whole train: `cars` carriages of one look, its two noses, doors on both sides. */
  function build({cars, nose, look, dir = 1}) {
    const g = new T.Group(), end = (cars - 1) * PITCH / 2, at = k => (k - (cars - 1) / 2) * PITCH, all = [];
    const put = (list, options, count, place) => { const set = work.assemble(list, look, {...options, count}); set.children.forEach(o => { for (let k = 0; k < count; k++) o.setMatrixAt(k, place(k)); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); }); g.add(set); all.push(set); return set; };
    const outside = put(parts.get('car'), {only: ['shell']}, cars, k => m.makeTranslation(at(k), 0, 0)), inside = put(parts.get('car'), {only: ['inside', 'detail']}, cars, k => m.makeTranslation(at(k), 0, 0));
    for (const e of [1, -1]) { const n = work.assemble(parts.get(nose), look, {front: nose, tail: e !== dir}); n.position.x = e * end; if (e < 0) n.rotation.y = Math.PI; g.add(n); all.push(n); }
    // Two seats to a pair, turned to the way the train runs.
    const near = new Set(), seats = put(parts.get('seat'), {}, SEATS * 3, () => m.makeTranslation(0, -99, 0)); seats.children.forEach(o => { o.frustumCulled = false; });
    const a = put(parts.get('leaf'), {}, cars * 2, () => m.identity()), b = put(left, {}, cars * 2, () => m.identity()); [a, b].forEach(s => s.children.forEach(o => { o.frustumCulled = false; }));
    // From afar a lit band behind the glass stands in for the saloon.
    const dim = new T.MeshBasicMaterial({color: 0x20242a}), core = new T.InstancedMesh(new T.BoxGeometry(23.9, 1.9, 2.5), dim, cars); for (let k = 0; k < cars; k++) core.setMatrixAt(k, m.makeTranslation(at(k), 1.45, 0)); core.computeBoundingSphere(); g.add(core);
    let shown = '', open = -1;
    return {group: g, look, nose, cars, dir, inside,
      doors(side, amount) {
        const key = side * 10 + amount; if (key === open) return; open = key;
        [[a, 1], [b, -1]].forEach(([set, sx]) => { for (let c = 0; c < cars; c++) for (const turn of [0, 1]) {
          // The leaf as built hangs on the -z side; half a turn takes it across.
          const z = turn ? 1 : -1, slide = z === side ? sx * PANEL * amount : 0; t4.makeTranslation(at(c), 0, 0); if (turn) t4.multiply(half); t4.multiply(m.makeTranslation(slide, 0, 0)); set.children.forEach(o => o.setMatrixAt(c * 2 + turn, t4));
        } set.children.forEach(o => { o.instanceMatrix.needsUpdate = true; }); });
      },
      show(x, reach, light, night) {
        const d = Math.max(0, Math.abs(x) - (cars * PITCH) / 2), close = Math.hypot(d, reach) < (light ? 24 : 46); inside.visible = seats.visible = close; core.visible = !close; dim.color.set(night ? 0xe8c690 : 0x1d2228);
        if (!close) return;
        const c = Math.max(0, Math.min(cars - 1, Math.round(x / PITCH + (cars - 1) / 2))), list = light ? [c] : [c, c - 1, c + 1].filter(q => q >= 0 && q < cars), key = list.join(); if (key === shown) return; shown = key;
        let n = 0; for (const q of list) for (const [sx, s] of seatPlaces) { m.makeRotationY(dir > 0 ? 0 : Math.PI).setPosition(at(q) + sx, 0, s); seats.children.forEach(o => o.setMatrixAt(n, m)); n++; }
        seats.children.forEach(o => { o.count = n; o.instanceMatrix.needsUpdate = true; });
      },
      dispose() { group.remove(g); g.traverse(o => o.dispose?.()); core.geometry.dispose(); dim.dispose(); }
    };
  }

  return {
    work, load, build, get ready() { return Boolean(parts); },
    /** Before each picture. `e`: night, light, sky, horizon, time; `camera` decides what is worth drawing. */
    draw(camera, e) {
      const near = !e.away && Math.hypot(Math.max(0, Math.abs(camera.position.x) - 900), camera.position.z + 762) < 620;
      if (near && e.open) load(); // Not before the city itself is on screen.
      // The plain boxes only stand in: over 500 of them, so never drawn from across town.
      group.visible = Boolean(parts) && near; fleet.group.visible = near;
      if (!parts) return near;
      work.light(e.night, e.time, e.sky, e.horizon);
      fleet.trains.forEach((tr, i) => {
        const look = tr.line?.look ?? (tr.plain ??= plainLook(tr.cfg)); let set = sets[i];
        if (!set || set.look !== look || set.cars !== tr.cfg.cars || set.nose !== tr.cfg.nose) { set?.dispose(); set = sets[i] = build({cars: tr.cfg.cars, nose: tr.cfg.nose, look, dir: tr.dir}); group.add(set.group); }
        tr.group.visible = false; set.group.position.set(tr.x, TRAIN_FLOOR_Y, tr.trackZ); set.group.visible = Math.abs(tr.x - camera.position.x) < 1500;
        set.doors(tr.platSide, tr.doorOpen); set.show(camera.position.x - tr.x, Math.hypot(camera.position.y - TRAIN_FLOOR_Y - 1.4, camera.position.z - tr.trackZ), e.light, e.night);
      });
      return near;
    }
  };
}

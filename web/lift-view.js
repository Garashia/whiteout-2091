// Draws the cars, sliding doors and floor indicators for web/lifts.js.
import {CAB, LIFTS, cars} from './lifts.js';

// Portal and call station at every landing. The wall around it belongs to the building.
export function liftLandings(kit, id) {
  const l = LIFTS.find(l => l.id === id), [ox, oz] = kit.at();
  for (const s of l.stops) kit.prop('lift_frame', l.x - ox + l.s * 1.60, s.y, l.z - oz + l.c * 1.60, l.turn);
}

export function createLifts(kit, ids) {
  const {T, group, prop, tick, at} = kit;
  if (!T) return;
  const [ox, oz] = at();
  for (const id of ids) {
    const car = cars.find(c => c.lift.id === id), l = car.lift;
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
    const screen = new T.MeshBasicMaterial({map, color: new T.Color(1.5, 1.5, 1.5)});
    const cab = new T.Group(); cab.position.set(l.x, 0, l.z); cab.rotation.y = l.turn; group.add(cab);
    const show = new T.Group(); show.position.copy(cab.position); show.rotation.y = l.turn; group.add(show);
    // Hall lantern above each landing, and a display on both car panels.
    const plate = new T.PlaneGeometry(1, 1);
    for (const s of l.stops) {
      const m = new T.Mesh(plate, screen); m.scale.set(.30, .15, 1); m.position.set(0, s.y + 2.485, 1.758); show.add(m);
    }
    for (const side of [-1, 1]) {
      const m = new T.Mesh(plate, screen); m.scale.set(.20, .10, 1); m.position.set(side * 1.11, 1.74, 1.279); m.rotation.y = Math.PI; cab.add(m);
    }
    const leaves = [];
    kit.withParts('fittings', parts => {
      for (const [full, source] of parts) {
        const [name, , kind] = full.split('.');
        if (name === 'lift_cab') { const m = new T.Mesh(source.geometry, kit.materialFor('in-' + kind, true)); m.userData.mobile = true; cab.add(m); }
        if (name === 'lift_leaf') {
          const m = new T.InstancedMesh(source.geometry, kit.materialFor('in-' + kind, true), 2 * l.stops.length + 2);
          for (let k = 0; k < m.count; k++) m.setColorAt(k, new T.Color(1, 1, 1));
          m.frustumCulled = false; m.userData.mobile = true; show.add(m); leaves.push(m);
        }
      }
      shown = '';
    });
    let shown = '', drawn = '';
    const m4 = new T.Matrix4();
    tick(({x, y = 0, z}) => {
      const close = Math.hypot(x - l.x, z - l.z) < 60 && y > l.yBottom - 8 && y < l.yTop + 12;
      cab.visible = show.visible = close;
      if (!close) return;
      cab.position.y = car.y;
      const pose = car.door.toFixed(3) + car.y.toFixed(3);
      if (pose !== shown) {
        shown = pose;
        const ease = car.door * car.door * (3 - 2 * car.door), slide = .41 + ease * .80;
        const set = (k, u, yy, v) => { for (const m of leaves) { m.setMatrixAt(k, m4.makeTranslation(u, yy, v)); m.instanceMatrix.needsUpdate = true; } };
        for (const side of [0, 1]) {
          const s = side ? 1 : -1;
          set(side, s * slide, car.y, 1.375);
          l.stops.forEach((stop, k) => set(2 + k * 2 + side, s * (car.goal === null && car.stop === k ? slide : .41), stop.y, 1.445));
        }
      }
      // Between floors the display counts through the storeys passed.
      const lo = [...l.stops].reverse().find(s => s.y <= car.y + .2) || l.stops[0], hi = l.stops.find(s => s.y > car.y + .2) || lo;
      const storeys = Number.parseInt(hi.tag) - Number.parseInt(lo.tag);
      const tag = car.goal === null ? l.stops[car.stop].tag : storeys > 1 ? Math.round(Number.parseInt(lo.tag) + storeys * (car.y - lo.y) / (hi.y - lo.y)) + 'F' : lo.tag;
      const text = tag + (car.goal === null ? '' : car.heading > 0 ? '▲' : '▼');
      if (text === drawn) return;
      drawn = text;
      const g = canvas.getContext('2d');
      g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ffb347'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = (text.length > 4 ? '700 62px' : '700 86px') + ' system-ui,sans-serif'; g.fillText(text, 128, 68, 240); map.needsUpdate = true;
    });
  }
}
export const cabHeight = CAB.h;

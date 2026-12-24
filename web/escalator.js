// Escalators at true pitch: 30 degrees, 1 m treads, 40 m a minute. The solver
// rides the same incline that is drawn, and carries whoever stands on it.
export const PITCH = Math.tan(Math.PI / 6), FLAT = 1.35, PACE = .66;
export const escalatorRun = rise => rise / PITCH;

// Floor line of the treads: level run-in, eased bend, incline, bend, run-out.
function profile(rise) {
  const run = rise / PITCH, bend = .55, height = s => {
    const soft = (t, k) => t <= -k ? 0 : t >= k ? t : (t + k) ** 2 / (4 * k);
    return PITCH * (soft(s, bend) - soft(s - run, bend));
  };
  return {run, height};
}

/** Skin a cross-section [[across, up]...] along the path. Ends stay open. */
function sweep(T, stations, section, closed = false) {
  const at = [], index = [], n = section.length;
  for (const [s, y, sn, cs] of stations) for (const [a, u] of section) at.push(a, y + u * cs, s - u * sn);
  const edges = closed ? n : n - 1;
  for (let k = 0; k + 1 < stations.length; k++) for (let i = 0; i < edges; i++) {
    const p = k * n + i, q = k * n + (i + 1) % n;
    index.push(p, q, q + n, p, q + n, p + n);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/**
 * `lo` is the foot of the incline and `hi` its head along the axis, `cross` the
 * centre line, `up` whether the belt climbs. Coordinates are local to the kit place.
 */
export function escalator(kit, {along = 'z', lo, cross, dir, y0, y1, up, accent = 0x2c3238}) {
  const {T, put, hit, custom, addRamp, addBelt, addSlab, at, tick} = kit, [ox, oz] = at();
  const rise = y1 - y0, {run, height} = profile(rise), hi = lo + dir * run;
  const X = (s, a) => along === 'z' ? [cross + a, lo + dir * s] : [lo + dir * s, cross + a];
  // Physics: incline, level ends, side guards, and the void below.
  const box = (s0, s1, a0, a1) => { const [x0, z0] = X(s0, a0), [x1, z1] = X(s1, a1); return [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)]; };
  {
    const [x0, x1, z0, z1] = box(0, run, -.82, .82), rising = dir > 0;
    addRamp(ox + x0, ox + x1, oz + z0, oz + z1, rising ? y0 : y1, rising ? y1 : y0, along);
    // Comb plates bridge the floor opening at both ends.
    for (const [s0, s1, y] of [[-FLAT - .2, .02, y0], [run - .02, run + FLAT + .2, y1]]) {
      const [a, b, c, d] = box(s0, s1, -.82, .82); addSlab(ox + (a + b) / 2, oz + (c + d) / 2, b - a, d - c, y);
    }
    const [bx0, bx1, bz0, bz1] = box(-FLAT + .3, run + FLAT - .3, -.8, .8), v = PACE * dir * (up ? 1 : -1);
    addBelt(ox + bx0, ox + bx1, oz + bz0, oz + bz1, y0, y1, along === 'x' ? v : 0, along === 'z' ? v : 0);
  }
  for (const side of [-1, 1]) for (let k = 0, n = Math.ceil((run + 2 * FLAT) / 1.1); k < n; k++) {
    const s0 = -FLAT + (run + 2 * FLAT) * k / n, s1 = -FLAT + (run + 2 * FLAT) * (k + 1) / n;
    const [x, z] = X((s0 + s1) / 2, side * .86), y = y0 + height((s0 + s1) / 2), len = Math.abs(s1 - s0) + .02;
    hit(x, y + .5, z, along === 'z' ? .08 : len, 1.1, along === 'z' ? len : .08);
  }
  // Nobody walks under the first two metres of headroom.
  for (let s = .6; s < run && height(s) < 2.15; s += 1) {
    const [x, z] = X(s + .5, 0), h = Math.max(.1, height(s) - .5);
    if (h > .4) hit(x, y0 + h / 2, z, along === 'z' ? 1.6 : 1, h, along === 'z' ? 1 : 1.6);
  }
  if (!T) return hi;

  const spin = Math.atan2(along === 'x' ? dir : 0, along === 'z' ? dir : 0), [cx, cz] = X(0, 0);
  const stations = [], count = 64;
  for (let k = 0; k <= count; k++) {
    const s = -FLAT + (run + 2 * FLAT) * k / count, slope = (height(s + .02) - height(s - .02)) / .04, len = Math.hypot(1, slope);
    stations.push([s, y0 + height(s), slope / len, 1 / len]);
  }
  const add = (geometry, color, kind) => custom(geometry.rotateY(spin), color, kind, cx, 0, cz);
  for (const m of [-1, 1]) {
    const flip = list => m < 0 ? list : [...list].reverse();
    // Skirt and inner deck in brushed steel, outer cladding, glass, then the grip.
    add(sweep(T, stations, flip([[m * .505, -.16], [m * .505, .10], [m * .56, .17], [m * .60, .185]])), 0xffffff, 'in-steel');
    add(sweep(T, stations, flip([[m * .625, .185], [m * .74, .185], [m * .78, .14], [m * .78, -.62], [m * .66, -.92]])), 0xe9e8e4, 'in-enamel');
    add(sweep(T, stations.slice(3, -3), flip([[m * .607, .18], [m * .607, .90]])), 0xffffff, 'in-pane');
    add(sweep(T, stations.slice(3, -3), [...flip([[m * .619, .90], [m * .619, .18]])]), 0xffffff, 'in-pane');
    add(sweep(T, stations.slice(2, -2), flip([[m * .53, .165], [m * .545, .172]])), 0xfff3dc, 'in-glow');
    // Handrail: an oval band that turns over the newels and disappears into them.
    const ring = Array.from({length: 11}, (_, k) => { const a = 2 * Math.PI * k / 10; return [m * .613 + .040 * Math.cos(a), .935 + .022 * Math.sin(a)]; });
    add(sweep(T, stations.slice(2, -2), ring, false), 0x17191c, 'in-enamel');
    for (const [s, sign] of [[stations[2], -1], [stations.at(-3), 1]]) {
      const loop = Array.from({length: 13}, (_, k) => { const a = Math.PI * k / 12, r = .36; return [s[0] + sign * r * Math.sin(a), s[1] + .575 + r * Math.cos(a), sign * Math.sin(a), Math.cos(a)]; });
      const at3 = [], idx = [];
      for (const [z, y, nz, ny] of loop) for (let k = 0; k < 10; k++) { const a = 2 * Math.PI * k / 10, w = .040 * Math.cos(a), t = .022 * Math.sin(a); at3.push(m * .613 + w, y + ny * t, z + nz * t); }
      for (let k = 0; k < 12; k++) for (let i = 0; i < 10; i++) { const p = k * 10 + i, q = k * 10 + (i + 1) % 10; sign > 0 ? idx.push(p, q, q + 10, p, q + 10, p + 10) : idx.push(q, p, q + 10, q + 10, p, p + 10); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at3, 3)); g.setIndex(idx); g.computeVertexNormals();
      add(g, 0x17191c, 'in-enamel');
      const disc = new T.CircleGeometry(.352, 20, sign > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).rotateY(-Math.PI / 2 );
      for (const face of [-1, 1]) {
        const d = disc.clone(); if (face < 0) d.scale(-1, 1, 1);
        add(d.translate(m * .613 + face * .005, s[1] + .575, s[0]), 0xffffff, 'in-pane');
      }
    }
  }
  add(sweep(T, stations, [[-.66, -.92], [.66, -.92]].reverse()), 0xe3e1db, 'in-enamel');
  // Floor plates with the comb at each end.
  for (const [s, y] of [[-FLAT - .35, y0], [run + FLAT + .35, y1]]) {
    const [x, z] = X(s, 0); put(x, y + .006, z, along === 'z' ? 1.5 : 1.5, .012, along === 'z' ? 1.5 : 1.5, 0xc9cbcc, 'in-steel');
    const [px, pz] = X(s + (s < 0 ? .72 : -.72), 0); put(px, y + .014, pz, along === 'z' ? 1.0 : .07, .012, along === 'z' ? .07 : 1.0, 0xe0b23a, 'in-enamel');
  }
  // Treads travel as instances; only a rider or a neighbour pays for them.
  const pitch = .40, length = run + 2 * FLAT, total = Math.ceil(length / pitch) + 1;
  const parts = [[new T.BoxGeometry(1, .036, .385), 0xd2d4d5, 'in-steel'], [new T.BoxGeometry(1, .20, .02).translate(0, -.105, -.19), 0x9fa3a6, 'in-steel'],
    [new T.BoxGeometry(1, .008, .028).translate(0, .018, -.178), 0xe0b23a, 'in-enamel'], [ribs(T), 0x6e7376, 'in-steel']];
  const meshes = parts.map(([g, color, kind]) => {
    const mesh = new T.InstancedMesh(g, kit.materialFor(kind), total);
    for (let k = 0; k < total; k++) mesh.setColorAt(k, new T.Color(color));
    mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noShadow = true; kit.group.add(mesh);
    return mesh;
  });
  const m4 = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), spin), one = new T.Vector3(1, 1, 1), p = new T.Vector3();
  const [mx, mz] = X(run / 2, 0);
  tick(({x, y = 0, z, time}) => {
    const near = Math.hypot(x - ox - mx, z - oz - mz) < 34 && y > y0 - 6 && y < y1 + 6;
    for (const mesh of meshes) mesh.visible = near;
    if (!near) return;
    const shift = ((time * PACE * (up ? 1 : -1)) % pitch + pitch) % pitch;
    for (let k = 0; k < total; k++) {
      const s = -FLAT - pitch / 2 + k * pitch + shift, [a, b] = X(s, 0), inside = s > -FLAT - .1 && s < run + FLAT + .1;
      m4.compose(p.set(ox + a, y0 + height(s) - .020 - (inside ? 0 : .3), oz + b), q, one);
      for (const mesh of meshes) mesh.setMatrixAt(k, m4);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  });
  return hi;
}
// Cleats across one tread.
function ribs(T) {
  const at = [], index = [];
  for (let k = 0; k < 28; k++) {
    const x = -.49 + k * .98 / 27, w = .008, y = .0185, i = at.length / 3;
    at.push(x - w, y, -.16, x + w, y, -.16, x + w, y, .19, x - w, y, .19);
    index.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

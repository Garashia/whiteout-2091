// Who is around. Walkers find their own way anywhere the visitor could walk, so the
// same few lines fill pavements, arcades, stations and far-away towns. Posts are fixed
// places: a clerk behind a till, somebody waiting for the tram, a named resident.
const TAU = Math.PI * 2, hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const near = a => Math.atan2(Math.sin(a), Math.cos(a));

/** world: {clear(x,y,z,r), floor(x,z,y), road(x,z), blocks(x,y,z,r), figures(x,y,z), limit(x,y,z), posts(x,y,z)} */
export function createCrowd({people, world}) {
  const walkers = [], standing = new Map();
  let turn = 0, tick = 0, seed = 1, mode = '';
  const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };

  const passable = (x, y, z) => !world.road(x, z, y) && world.clear(x, y, z, .34) && !world.blocks(x, y, z, .3);
  /** How far one can walk straight ahead, following steps up and down. */
  function run(x, y, z, yaw, most) {
    const sx = -Math.sin(yaw) * .7, sz = -Math.cos(yaw) * .7;
    let d = 0;
    while (d < most) {
      const u = x + sx, w = z + sz, h = world.floor(u, w, y);
      if (Math.abs(h - y) > .34 || !passable(u, h, w)) break;
      x = u; z = w; y = h; d += .7;
    }
    return d;
  }
  function choose(p) {
    let best = 0, yaw = p.yaw;
    const base = p.heading ?? p.yaw, square = world.square(p.x, p.y, p.z);
    for (let k = 0; k < 8; k++) {
      const a = square ? Math.round(base / (Math.PI / 2)) * Math.PI / 2 + k * Math.PI / 4 : base + k * TAU / 8 + (rnd() - .5) * .5;
      if (square && k % 2) continue;
      const far = run(p.x, p.y, p.z, a, 34), score = far * (1.15 + .85 * Math.cos(a - base)) * (.75 + .5 * rnd());
      if (far > 1.4 && score > best) { best = score; yaw = a; p.left = Math.max(1, far * (square ? 1 : .55 + .4 * rnd()) - .5); }
    }
    if (!best) { p.left = 0; p.rest = 2 + rnd() * 5; return; }
    p.heading = yaw;
  }

  function spawn(state, eye, env, want) {
    if (walkers.length >= want || !people.ready) return;
    const angle = rnd() * TAU, r = (tick < 4 ? 7 : 20) + rnd() * 34, x = state.x + Math.cos(angle) * r, z = state.z + Math.sin(angle) * r;
    const y = world.floor(x, z, state.y + .4);
    if (Math.abs(y - state.y) > 2.2 || !passable(x, y, z)) return;
    // Nobody appears in plain sight, except right after arriving.
    const e = eye.matrixWorld.elements, ahead = -((x - eye.position.x) * e[8] + (z - eye.position.z) * e[10]) / r;
    if (tick >= 4 && r < 40 && ahead > .55) return;
    if (walkers.some(w => Math.hypot(w.x - x, w.z - z) < 4)) return;
    const s = rnd(), list = world.figures(x, y, z, env), p = people.enter({figure: list[Math.floor(s * list.length)], seed: rnd(), x, y, z, yaw: rnd() * TAU});
    if (!p) return;
    p.gait = {child: 1.55, grandma: .72, grandpa: .85, office_man: 1.5}[p.figure] ?? 1.05 + rnd() * .35; p.walker = true; p.left = 0; p.rest = rnd() < .15 ? 3 : 0;
    walkers.push(p);
  }

  function walk(p, dt, state) {
    const dx = state.x - p.x, dz = state.z - p.z, gap = Math.hypot(dx, dz), level = Math.abs(state.y - p.y) < 1.5;
    p.move.look = level && gap < 4.2 && p.talking !== true ? near(Math.atan2(-dx, -dz) - p.yaw) * (Math.abs(near(Math.atan2(-dx, -dz) - p.yaw)) < 1.6) : 0;
    if (p.talking) { p.speed += (0 - p.speed) * Math.min(1, dt * 6); return; }
    if (p.rest > 0) { p.rest -= dt; p.speed += (0 - p.speed) * Math.min(1, dt * 6); if (p.rest <= 0) { p.move.act = undefined; } return; }
    if (p.left <= 0) {
      if (turn > 0) return;
      turn = 1;
      if (rnd() < .12) { p.rest = 4 + rnd() * 9; p.move.act = ['phone', undefined, 'phone', undefined][Math.floor(rnd() * 4)]; return; }
      choose(p); return;
    }
    // Step aside for the visitor, and wait when that is not enough.
    const front = level && gap < 1.5 && (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) > .2;
    const goal = front && gap < .8 ? 0 : p.gait;
    p.speed += (goal - p.speed) * Math.min(1, dt * 4);
    const aim = p.heading + (front ? .7 * Math.sign(near(Math.atan2(-dx, -dz) - p.yaw) < 0 ? 1 : -1) : 0);
    p.yaw += near(aim - p.yaw) * Math.min(1, dt * 5);
    const step = p.speed * dt, x = p.x - Math.sin(p.yaw) * step, z = p.z - Math.cos(p.yaw) * step;
    p.check = (p.check ?? 0) - dt;
    if (p.check <= 0) {
      p.check = .22;
      const u = p.x - Math.sin(p.yaw) * .7, w = p.z - Math.cos(p.yaw) * .7, h = world.floor(u, w, p.y);
      if (Math.abs(h - p.y) > .5 || !passable(u, h, w)) { p.left = 0; return; }
      p.ground = world.floor(x, z, p.y);
    }
    p.x = x; p.z = z; p.left -= step;
    p.y += clampStep((p.ground ?? p.y) - p.y, dt * 2.2);
  }
  const clampStep = (d, most) => Math.max(-most, Math.min(most, d));

  /** Put the right people at their posts: those in reach stay, the rest go home. */
  function man(state, env, reach) {
    const list = world.posts(state.x, state.y, state.z, env).map(q => [Math.hypot(q.x - state.x, q.z - state.z) + Math.abs(q.y - state.y) * 5, q]).filter(q => q[0] < reach + 6).sort((a, b) => a[0] - b[0]).slice(0, env.light ? 7 : 13);
    const ids = new Set(list.map(q => q[1].id));
    for (const [id, p] of standing) {
      if (ids.has(id) && Math.hypot(p.x - state.x, p.z - state.z) < reach + 12) continue;
      if (p.talking) continue;
      people.leave(p); standing.delete(id);
    }
    for (const [, q] of list) {
      if (standing.has(q.id)) continue;
      const p = people.enter({figure: q.figure, seed: q.seed ?? hash(q.id), wear: q.wear, colours: q.colours, x: q.x, y: q.y, z: q.z, yaw: q.yaw});
      if (!p) return;
      p.post = q; p.speed = 0; p.move.act = q.act; p.move.sit = q.sit; if (q.drop) p.move.drop = q.drop;
      standing.set(q.id, p);
    }
  }
  function stand(p, dt, state, time) {
    const q = p.post, dx = state.x - p.x, dz = state.z - p.z, gap = Math.hypot(dx, dz), toward = Math.atan2(-dx, -dz), level = Math.abs(state.y - p.y) < 1.4;
    const looks = level && gap < 5.5, face = p.talking ? toward : q.yaw;
    if (!q.sit) p.yaw += near(face - p.yaw) * Math.min(1, dt * 5);
    const off = near(toward - p.yaw);
    p.move.look = looks && Math.abs(off) < 1.7 ? off : .35 * Math.sin(time * .23 + p.seed * 40);
    // A clerk greets whoever walks up, once per visit.
    if (q.greets && !p.talking) {
      if (level && gap < 2.8) { if (!p.greeted) { p.greeted = time; p.move.act = 'bow'; } else if (time - p.greeted > 2.1) p.move.act = 'clasp'; } else if (gap > 7) { p.greeted = 0; p.move.act = q.act; }
    } else if (!p.talking && q.turns) p.move.act = q.turns[Math.floor(time / 9 + p.seed * 7) % q.turns.length] || undefined;
  }

  return {
    walkers, standing,
    clear() { for (const p of [...walkers.splice(0), ...standing.values()]) people.leave(p); standing.clear(); tick = 0; },
    update(dt, state, eye, env, time) {
      people.open();
      if (!people.ready) return;
      const now = env.key; if (now !== mode) { mode = now; this.clear(); }
      tick += dt; turn = 0;
      const want = env.want, reach = env.light ? 38 : 60;
      for (let k = 0; k < (tick < 4 ? 6 : 2); k++) spawn(state, eye, env, want);
      if ((this.posted = (this.posted ?? 0) - dt) <= 0) { this.posted = .5; man(state, env, reach - 8); }
      for (let k = walkers.length - 1; k >= 0; k--) {
        const p = walkers[k], gap = Math.hypot(p.x - state.x, p.z - state.z) + Math.abs(p.y - state.y) * 4;
        if (!p.talking && (gap > reach + 12 || walkers.length > want && gap > 30)) { people.leave(p); walkers.splice(k, 1); continue; }
        walk(p, dt, state);
      }
      for (const p of standing.values()) stand(p, dt, state, time);
    },
    /** Keep the visitor from walking through people. */
    push(state) {
      for (const p of people.here) {
        if (p.ghost || Math.abs(p.y - state.y) > 1.2) continue;
        const dx = state.x - p.x, dz = state.z - p.z, gap = Math.hypot(dx, dz), room = p.move.sit ? .3 : .46;
        if (gap >= room || gap < 1e-4) continue;
        const x = p.x + dx / gap * room, z = p.z + dz / gap * room;
        if (world.clear(x, state.y, z, .3)) { state.x = x; state.z = z; }
      }
    },
    nearest(state, facing, reach = 1.9) {
      let best = null, score = reach;
      for (const p of people.here) {
        if (p.mute || Math.abs(p.y - state.y) > 1.3) continue;
        const dx = p.x - state.x, dz = p.z - state.z, gap = Math.hypot(dx, dz) - (p.post?.counter ?? 0), off = Math.abs(near(Math.atan2(-dx, -dz) - facing));
        if (gap < score && off < 1.25) { score = gap; best = p; }
      }
      return best;
    }
  };
}
export {hash};

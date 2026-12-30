// Whoever is spoken to shows the face, never the back of the head: from every side, on a phone held
// either way and on a wide screen. Run like tests/scene.mjs, with playwright and three@0.160.0 on NODE_PATH.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const three = resolve(require.resolve('three'), '../..') + '/';
const types = {'.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
const errors = [];
try {
  const page = await browser.newPage({viewport: {width: 390, height: 780}});
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), library = url.hostname === 'cdn.jsdelivr.net', prefix = library ? '/npm/three@0.160.0/' : '/';
    let body;
    try { body = await readFile(resolve(library ? three : root, url.pathname.slice(prefix.length) || 'index.html')); } catch { return route.fulfill({status: 404, body: ''}); }
    if (url.pathname === '/web/city.js') body = body.toString().replace('gameLoop.start();',
      'window.inspectCity={T,update,render,state,player,camera,detail,renderer,teleportTo,bringLife,get life(){return life},look(a){yaw=facing=a},env(t,s){timeIdx=t;seasonIdx=s;applyEnvironment()}};');
    await route.fulfill({body, contentType: types[extname(url.pathname)] || 'text/html', headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto('http://localhost/');
  await page.waitForFunction(() => window.inspectCity && document.body.dataset.models && !document.body.dataset.models.includes('loading'), null, {timeout: 90000});
  await page.evaluate(() => { const t = window.inspectCity; t.bringLife(); t.detail(true); t.env(1, 1); t.teleportTo(0, -661, 0, 0, .08); });
  await page.waitForFunction(() => window.inspectCity.life);
  await page.evaluate(() => {
    const t = window.inspectCity, {T} = t; t.renderer.render = () => {}; // The camera and the poses are what counts, not the picture.
    window.run = async ms => { const end = performance.now() + ms; let last = performance.now(); while (performance.now() < end) { await new Promise(f => setTimeout(f, 30)); const now = performance.now(); for (let left = Math.min(.1, (now - last) / 1000); left > 0; left -= 1 / 60) t.update(Math.min(left, 1 / 60)); last = now; t.render(); } };
    /** Degrees between the camera and straight ahead of the face, and whether the face is clear of the words. */
    window.facing = p => {
      const q = new T.Quaternion(), v = new T.Vector3(), f = new T.Vector3(0, 0, -1); p.root.updateMatrixWorld(true); p.joints.head.getWorldQuaternion(q); p.joints.head.getWorldPosition(v); // the bones stand at the origin, the root carries them
      q.premultiply(p.root.quaternion); v.applyMatrix4(p.root.matrixWorld); f.applyQuaternion(q); v.y += .08;
      const c = t.camera, d = Math.atan2(c.position.x - v.x, c.position.z - v.z) - Math.atan2(f.x, f.z), n = v.clone().project(c), X = (n.x + 1) / 2 * innerWidth, Y = (1 - n.y) / 2 * innerHeight, free = t.life.ui.clear(innerWidth, innerHeight);
      return {off: Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI, seen: p.root.visible && !p.hidden && n.z < 1 && Boolean(free) && X > free.l && X < free.r && Y > free.t && Y < free.b};
    };
  });
  const met = await page.evaluate(async () => {
    const {life, state} = window.inspectCity, near = p => Math.abs(p.y - state.y) < 1;
    for (let k = 0; k < 150; k++) { await run(300); const {here} = life.people; if (k > 8 && here.some(p => p.walker && near(p)) && here.some(p => p.post && !p.post.counter && near(p))) return true; }
    return false;
  });
  assert.ok(met, 'the station hall is empty');
  let talks = 0;
  for (const [width, height] of [[390, 780], [844, 390], [1280, 720]]) {
    await page.setViewportSize({width, height});
    for (const kind of ['walker', 'post', 'seat']) for (const side of [0, 90, 180]) {
      const got = await page.evaluate(async ([kind, side]) => {
        const {life, state, look} = window.inspectCity, {here} = life.people, near = (a, b) => Math.hypot(a.x - state.x, a.z - state.z) - Math.hypot(b.x - state.x, b.z - state.z);
        const p = here.filter(p => Math.abs(p.y - state.y) < 1 && (kind === 'walker' ? p.walker : p.post && !p.post.counter)).sort(near)[0]; if (!p) return null;
        if (p.walker) { p.left = 0; p.rest = 99; p.speed = 0; } if (kind === 'seat') p.move.sit = true; await run(200);
        const a = p.yaw + side * Math.PI / 180; state.x = p.x - Math.sin(a); state.z = p.z - Math.cos(a); look(Math.atan2(-(p.x - state.x), -(p.z - state.z)));
        life.speak(p); await run(1700); const result = facing(p);
        for (let k = 0; k < 60 && life.busy; k++) { const picks = document.querySelectorAll('#life .picks button'), say = document.querySelector('#life .say'); if (picks.length) picks[picks.length - 1].click(); else if (!say.hidden) say.click(); await run(60); }
        if (kind === 'seat') p.move.sit = p.post?.sit; result.left = here.filter(q => q.hidden || q.talking).length; return result;
      }, [kind, side]);
      assert.ok(got, `nobody to talk to: ${kind}`); talks++;
      assert.ok(got.off < 15, `${width}×${height}, ${kind} spoken to from ${side}°: the camera is ${got.off.toFixed(0)}° off the face`);
      assert.ok(got.seen, `${width}×${height}, ${kind} from ${side}°: the face is out of sight`);
      assert.equal(got.left, 0, 'everybody is back in the picture afterwards');
    }
  }
  assert.deepEqual(errors, []);
  console.log(`${talks} talks, and the face was in front of the camera in every one`);
} finally { await browser.close(); }

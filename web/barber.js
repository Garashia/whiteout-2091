// What happens in 理髪店つむじ: take a chair before the glass, try styles and colours on,
// and have the one you like cut. The room itself: barber-shop.js.
import {BARBER} from './barber-plan.js';
import {STYLES} from './hair.js';
import {COSMETICS} from './wardrobe.js';
import {yen} from './purse.js';

const DROP = .33, PI = Math.PI;
// Camera round the seated head: [turn from the face, metres away, height, height looked at] on a wide and a narrow screen.
// On a narrow one the list covers the lower half, so the camera looks lower to lift the face clear of it.
const VIEWS = {
  front: ['正面', [-.34, 1.02, 1.36, 1.28], [-.34, 1.22, 1.34, .90]],
  side: ['よこ', [-1.45, 1.15, 1.40, 1.26], [-1.45, 1.40, 1.40, .90]],
  back: ['うしろ', [PI - 1.0, 1.20, 1.58, 1.27], [PI - 1.0, 1.45, 1.62, .90]]
};

/** A little head with each style, for the list. */
function picture(el, id, behind = false) {
  const canvas = el('canvas', {width: 112, height: 84}), g = canvas.getContext('2d'), cx = 56, cy = 42, r = 17;
  const oval = (x, y, a, b, tilt = 0) => { g.beginPath(); g.ellipse(x, y, a, b, tilt, 0, PI * 2); g.fill(); };
  g.fillStyle = '#f1e8d6'; g.fillRect(0, 0, 112, 84); g.fillStyle = '#2b3558';
  if (id === 'twin') for (const m of [-1, 1]) oval(cx + m * 26, cy + 12, 7, 23, -m * .28);
  if (id === 'pony') oval(cx + 22, cy + 6, 8, 24, -.5);
  if (id === 'buns') for (const m of [-1, 1]) oval(cx + m * 16, cy - 20, 10, 10);
  if (id === 'long') oval(cx, cy + 12, r + 8, 34);
  oval(cx, cy - 2, r + (id === 'short' ? 2 : ['pony', 'twin', 'buns'].includes(id) ? 2 : 6), r + (id === 'short' ? 2 : 5));
  if (id === 'natural' || id === 'blunt') g.fillRect(cx - r - 6, cy - 2, (r + 6) * 2, 20);
  if (!behind) { g.fillStyle = '#f4d3bc'; oval(cx, cy + 4, r - 2, r); }
  g.fillStyle = '#2b3558';
  if (behind) oval(cx, cy + 1, r + 1, r + 2); else if (id === 'blunt') g.fillRect(cx - r + 1, cy - 16, (r - 1) * 2, 11); else oval(cx - 3, cy - 12, r - 2, 8, -.18);
  canvas.style.cssText = 'width:100%;height:auto;border-radius:6px';
  return canvas;
}

export function createBarber(life, host) {
  const {state} = host, {purse, ui, foley, extras, providers} = life, {el} = ui;
  purse.data.cuts ??= [];
  const owner = {name: '店主', role: '理髪店 つむじ'}, wait = life.wait, phone = () => innerWidth < 700;

  function look(view) {
    const [turn, far, high, to] = VIEWS[view][phone() ? 2 : 1], shot = life.frame(state.x, state.y, state.z, host.facing, {turn, far, high, to, fov: 36, tight: true});
    if (!phone()) { // The list covers the right of the screen: keep the head left of it.
      const dx = shot.from[0] - state.x, dz = shot.from[2] - state.z, r = Math.hypot(dx, dz) || 1, o = far * Math.tan(shot.fov * PI / 360) * Math.min(440, innerWidth * .6) / innerHeight;
      shot.to[0] += dz / r * o; shot.to[2] -= dx / r * o;
    }
    return shot;
  }
  /** Scissors behind a closed curtain, then the result. */
  async function work() {
    await ui.fade(true);
    for (const pause of [.28, .16, .34, .14, .15, .42, .18, .16]) { foley.snip(); await wait(pause); }
    await ui.fade(false);
  }

  async function menu() {
    const {data} = purse; let cut = data.cut ?? 'natural', dye = data.make.hair ?? '', view = 'front';
    const show = () => { life.wardrobe.dress(data.wearing, data.extras, cut); life.wardrobe.makeUp({...data.make, hair: dye}); };
    const mine = id => id === 'natural' || data.cuts.includes(id), dyed = key => !key || data.beauty.includes(`hair:${key}`);
    const styles = () => STYLES.map(([id, name, price, about]) => ({id: 'cut:' + id, kind: 'cut', key: id, name, about, sub: '', price, art: picture(el, id),
      owned: (data.cut ?? 'natural') === id ? 'いま' : mine(id) ? '切替' : '', off: !mine(id) && !purse.can(price)}));
    const colours = () => [{id: 'dye:', kind: 'dye', key: '', name: '地の色', sub: '', about: '染める前の色に戻す。', art: '#1b2440', owned: data.make.hair ? '落とす' : 'いま'},
      ...COSMETICS.hair.items.map(([key, name, price, colour, about]) => ({id: 'dye:' + key, kind: 'dye', key, name: name.replace(/^ヘアカラー「(.*)」$/, '$1'), sub: '', about, price, art: '#' + colour.toString(16).padStart(6, '0'),
        owned: data.make.hair === key ? 'いま' : dyed(key) ? '切替' : '', off: !dyed(key) && !purse.can(price)}))];
    const views = () => Object.entries(VIEWS).map(([key, [name]]) => ({id: 'view:' + key, kind: 'view', key, name, sub: '', about: '鏡を向けてもらう。', art: picture(el, cut, key === 'back')}));
    await ui.counter({title: '理髪店 つむじ', sub: '選ぶと、鏡の中で試せます', cols: phone() ? 3 : 4, leave: 'おわる', hint: '気に入ったら「切ってもらう」。向きは「鏡」で変えられます。',
      tabs: [{name: '髪型', items: styles}, {name: '色', items: colours}, {name: '鏡', items: views}],
      preview(it) {
        if (it.kind === 'view') { view = it.key; life.shot = look(view); foley.cloth(); return; }
        if (it.kind === 'cut') { cut = it.key; foley.snip(); } else { dye = it.key; foley.cloth(); }
        show();
      },
      act: it => it.kind === 'view' ? '' : it.kind === 'cut' ? (data.cut ?? 'natural') === it.key ? '' : mine(it.key) ? 'この髪にする' : `切ってもらう ${yen(it.price)}`
        : (data.make.hair ?? '') === it.key ? '' : dyed(it.key) ? (it.key ? 'この色にする' : '色を落とす') : `染めてもらう ${yen(it.price)}`,
      async choose(it) {
        const list = it.kind === 'cut' ? data.cuts : data.beauty, id = it.kind === 'cut' ? it.key : `hair:${it.key}`, free = it.kind === 'cut' ? mine(it.key) : dyed(it.key);
        if (!free) { if (!purse.spend(it.price)) { ui.flash('お金が足りない', '歩くと少しずつたまる'); return true; } list.push(id); foley.coin(); }
        if (it.kind === 'cut') { data.cut = cut = it.key; if (it.key !== 'natural') life.env().note(`理髪店つむじで「${it.name}」にしてもらった。`, 'おしゃれ'); }
        else if (it.key) data.make.hair = dye = it.key; else { delete data.make.hair; dye = ''; }
        purse.save();
        await work(); show(); life.shot = look(view); foley.good(); ui.flash('できあがり', it.name);
        return true;
      }});
    // Whatever was only being tried goes back.
    cut = data.cut ?? 'natural'; dye = data.make.hair ?? ''; show();
  }

  async function visit(chair) {
    const {data} = purse, was = () => `${data.cut ?? 'natural'} ${data.make.hair ?? ''}`, before = was();
    if (!life.wardrobe) { await ui.talk({...owner, lines: ['ごめんね、いま道具を出しているところ。少し待ってて。']}); return; }
    life.sit({x: chair.x, y: .012, z: chair.z, yaw: PI, drop: DROP, out: -.95});
    life.shot = look('front'); await wait(.6);
    await ui.talk({...owner, lines: ['いらっしゃい。今日はどうします?']});
    await menu();
    if (was() !== before) await ui.talk({...owner, lines: ['うん、よく似合ってる。気が変わったら、また寄ってよ。']});
    life.rise(); life.shot = null;
  }

  const near = s => Math.abs(s.y) < .8 ? BARBER.chairs.find(c => Math.hypot(s.x - c.x, s.z - c.z) < 1.5) : null;
  providers.push(s => { const c = !life.seated && near(s); return c ? {label: '理髪台に座る', near: Math.hypot(s.x - c.x, s.z - c.z) * .5, run: () => life.run(() => visit(c))} : null; });
  extras.push({trade: q => q.trade === 'barber' ? () => visit(BARBER.chairs[0]) : null});
  return life.barber = {visit};
}

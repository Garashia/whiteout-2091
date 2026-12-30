// The screen between places: shown on arrival and during a jump across the map
// until what stands nearby has been fetched, built and drawn once. It covers
// the hitches of that work, which would otherwise look like flicker. It is a station's
// name board; the tram on its line is as far along as the loading.
import {progress} from './models.js';

const NAMES = {shibu: '案内役のシブ', street: '街灯と信号', architecture: '駅前の建物', flora: '街路樹', fittings: '店の什器',
  tram: '市電', cars: '自動車', mountains: '西の山並み', heritage: '歴史建築', viaduct: '高架橋', surfaces: '壁と舗装の質感'};
const LIMIT = {first: 25000, jump: 6000}, SKIP = {first: 4000, jump: 1800};

export function createVeil() {
  const $ = id => document.getElementById(id), root = $('veil');
  let kind = root ? 'first' : null, since = performance.now(), frames = 0, calm = 0, painted = 1, shown = 0, over = since, first = null;
  if ($('veilSkip')) $('veilSkip').onclick = () => finish();
  function finish() {
    if (!kind) return;
    const now = performance.now(); if (kind === 'first') first = now;
    kind = null; over = now;
    root.dataset.state = 'gone';
  }
  return {
    get covering() { return kind !== null; },
    /** Milliseconds from opening the page until the city first showed. */
    get first() { return first; },
    /** True shortly after arriving, while the frame rate says nothing about the machine. */
    settling: (now, grace = 2500) => kind !== null || now - over < grace,
    jump(place) {
      if (!root) return;
      if (kind !== 'first') { kind = 'jump'; shown = 0; $('veilPlace').textContent = place; $('veilKana').textContent = ''; $('veilLine').textContent = '移動しています'; }
      since = performance.now(); frames = calm = 0; painted = 2;
      root.dataset.state = kind; $('veilSkip').hidden = true; $('veilBar').style.transform = 'translateX(0)';
    },
    /** Asked before every frame. True leaves the picture behind the cover alone: the
        browser first paints the cover, and later its time goes to the transfers. */
    hold(now) {
      if (!kind) return false;
      if (painted > 0) { painted--; return true; }
      const {total, done, now: name} = progress(), age = now - since;
      shown = Math.max(shown, total ? done / total : 0);
      $('veilBar').style.transform = `translateX(${(shown * 100).toFixed(1)}%)`;
      const line = name ? (NAMES[name.split('/')[0]] ?? '街の模型') + 'を読み込んでいます' : kind === 'first' ? '街を組み立てています' : 'まもなく到着です';
      if ($('veilLine').textContent !== line) $('veilLine').textContent = line;
      $('veilSkip').hidden = age < SKIP[kind];
      if (age > LIMIT[kind]) { finish(); return false; }
      // Two frames ask for everything nearby; the rest waits until it is here.
      return frames >= 2 && done < total;
    },
    /** Called after every drawn frame. */
    drawn(now, frameMs) {
      if (!kind) return;
      frames++;
      calm = frameMs < 120 ? calm + 1 : 0;
      const {total, done} = progress();
      if (frames > 3 && done >= total && (calm > 1 || frames > 6)) finish();
    }
  };
}

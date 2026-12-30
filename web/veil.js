// The screen between places: shown on arrival and during a jump across the map
// until what stands nearby has been fetched, built and drawn once. It covers
// the hitches of that work, which would otherwise look like flicker: a picture of the
// city, where one is going, and something worth knowing while the line fills.
import {progress} from './models.js';

const NAMES = {shibu: '案内役のシブ', street: '街灯と信号', architecture: '駅前の建物', flora: '街路樹', fittings: '店の什器',
  tram: '市電', cars: '自動車', mountains: '西の山並み', heritage: '歴史建築', viaduct: '高架橋', surfaces: '壁と舗装の質感'};
// Which picture goes with which part of town; elsewhere they take turns.
const VIEWS = [[/赤れんが|道庁/, 1], [/すすきの|狸小路|ラーメン|つむじ/, 2], [/駅|ホーム|改札|JR/, 3], [/大通|テレビ塔|創成川/, 4]];
const TIPS = ['自動販売機の飲みものは、その場で飲むことも、ポケットに入れておくこともできます。', '丸北百貨店では、服も化粧品も、買う前に試せます。', '乗車券を買うと、その行き先の特急がホームへ迎えに来ます。', 'お金に困ったら、街の人に「バイトない?」と聞いてみましょう。',
  '絵柄つきのマンホールは、踏むと手に入ります。', '500 m 歩くごとに 200 円もらえます。', '時計台の五つの角の星は、開拓使の印です。', '市電の環状線は、どちら回りに乗ってもひとまわりして戻ってきます。', '夜は、ネオンの色が濡れた路面に映ります。', 'まるい地図を押すと、街じゅうどこへでも行けます。',
  '駅弁は包んでもらって、特急の車内で食べるのがおすすめです。', '理髪店つむじでは、切る前に鏡の中で試せます。', '建物に入ると、服の雪はゆっくり溶けます。', '十二の街の駅スタンプをぜんぶ集めると、いいことがあります。'];
const LIMIT = {first: 25000, jump: 6000}, SKIP = {first: 4000, jump: 1800};

export function createVeil() {
  const $ = id => document.getElementById(id), root = $('veil');
  let kind = root ? 'first' : null, since = performance.now(), frames = 0, calm = 0, painted = 1, shown = 0, over = since, first = null, tip = Math.floor(Math.random() * TIPS.length), art = 0;
  const next = () => { $('veilTip').textContent = TIPS[tip++ % TIPS.length]; };
  if (root) next();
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
      if (kind !== 'first') { kind = 'jump'; shown = 0; $('veilPlace').textContent = place; $('veilKana').textContent = ''; $('veilLine').textContent = '移動しています'; next();
        const box = $('veilArt'), fresh = box.cloneNode(); art = VIEWS.find(v => v[0].test($('veilPlace').textContent))?.[1] ?? art % 4 + 1; fresh.style.backgroundImage = `url(${new URL(`./assets/ui/art-${art}.webp`, import.meta.url).href})`; box.replaceWith(fresh); } // A new picture, drifting from the start.
      since = performance.now(); frames = calm = 0; painted = 2;
      root.dataset.state = kind; $('veilSkip').hidden = true; $('veilBar').style.transform = 'scaleX(0)'; $('veilSum').textContent = '0%';
    },
    /** Asked before every frame. True leaves the picture behind the cover alone: the
        browser first paints the cover, and later its time goes to the transfers. */
    hold(now) {
      if (!kind) return false;
      if (painted > 0) { painted--; return true; }
      const {total, done, now: name} = progress(), age = now - since;
      shown = Math.max(shown, total ? done / total : 0);
      $('veilBar').style.transform = `scaleX(${shown.toFixed(3)})`; $('veilSum').textContent = Math.round(shown * 100) + '%';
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

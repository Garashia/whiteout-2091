// A walk along the picture covers: step on one and it joins the collection.
import {CELL, ZONE, getCell} from './map.js';
import {LIDS, lidsOf} from './paving-plan.js';

const STORE = 'whiteout2091.lids', REACH = .62;

/** The cover under (x, z), or null. */
export function lidAt(x, z) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (getCell(i, j).zone === ZONE.FOREST) return null;
  return lidsOf(i, j).find(l => Math.hypot(l.x - x, l.z - z) < REACH) ?? null;
}

/** found(picture, count) is called once for each new picture. */
export function createLidWalk(found, storage) {
  let bits = 0, on = null;
  try { bits = Number(storage?.getItem(STORE)) & (1 << LIDS.length) - 1; } catch {}
  const count = () => LIDS.reduce((n, _, k) => n + (bits >> k & 1), 0);
  return {
    count,
    step({x, y, z}) {
      const lid = Math.abs(y) < .1 ? lidAt(x, z) : null;
      if (!lid) { on = null; return; }
      if (on === lid.picture) return;
      on = lid.picture;
      if (bits >> on & 1) return;
      bits |= 1 << on;
      try { storage?.setItem(STORE, String(bits)); } catch {}
      found(on, count());
    }
  };
}

/** The card that slides in with the picture just found. */
export function createLidCard(card) {
  const [picture, title, line] = card.children;
  picture.style.backgroundImage = `url(${new URL('./assets/surfaces/lids.webp', import.meta.url).href})`;
  let timer;
  return (k, count) => {
    picture.style.backgroundPosition = `${k % 2 * 100}% ${(k >> 1) * 20}%`;
    title.textContent = LIDS[k];
    line.textContent = count === LIDS.length ? `絵柄マンホール 全${count}種 コンプリート！` : `絵柄マンホール ${count} / ${LIDS.length}`;
    card.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { card.hidden = true; }, 4200);
  };
}

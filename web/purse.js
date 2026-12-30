// What the visitor owns and remembers: money, things, clothes, faces, tickets and notes.
// Kept in this browser only.
const STORE = 'whiteout2091.life', START = 30000;
const fresh = () => ({v: 1, money: START, things: {}, clothes: ['usual'], wearing: 'usual', make: {}, met: {}, notes: [], stamps: {}, flags: {}, drinks: {}, walked: 0, paid: 0, jobs: 0, ticket: null});

export function createPurse(storage) {
  let data = fresh(), later = 0;
  const listeners = new Set();
  try { const old = JSON.parse(storage?.getItem(STORE) ?? 'null'); if (old?.v === 1) { data = {...fresh(), ...old}; const now = id => id === 'uniform' ? 'usual' : id; data.clothes = data.clothes.map(now); data.wearing = now(data.wearing); } } catch {} // 'uniform' is what one arrived in before the figures were made anew.
  function save() {
    listeners.forEach(f => f(data));
    clearTimeout(later);
    later = setTimeout(() => { try { storage?.setItem(STORE, JSON.stringify(data)); } catch {} }, 250);
  }
  return {
    get data() { return data; },
    onChange(f) { listeners.add(f); },
    save,
    can: price => data.money >= price,
    spend(price) { if (data.money < price) return false; data.money -= price; save(); return true; },
    earn(sum) { data.money += sum; save(); },
    add(id, n = 1) { data.things[id] = (data.things[id] ?? 0) + n; if (data.things[id] <= 0) delete data.things[id]; save(); },
    has: id => (data.things[id] ?? 0) > 0,
    flag(id, value = true) { if (data.flags[id] === value) return false; data.flags[id] = value; save(); return true; },
    /** A line in the notebook. The same line is written once. */
    note(text, kind = '街') { if (data.notes.some(n => n[1] === text)) return false; data.notes.push([kind, text]); if (data.notes.length > 240) data.notes.shift(); save(); return true; },
    meet(id) { data.met[id] = (data.met[id] ?? 0) + 1; save(); return data.met[id]; },
    /** Walking earns: 200 yen for every 500 m, so nobody is ever stuck without a fare. */
    walk(metres) {
      data.walked += metres;
      const due = Math.floor(data.walked / 500);
      if (due <= data.paid) return 0;
      const sum = (due - data.paid) * 200; data.paid = due; data.money += sum; save();
      return sum;
    }
  };
}
export const yen = n => '¥' + Math.round(n).toLocaleString('ja-JP');

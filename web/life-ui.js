// Talking, choosing, buying and the notebook. One sheet of plain HTML over the picture.
import {yen} from './purse.js';

const css = `
#life{position:absolute;inset:0;z-index:20;pointer-events:none;font-size:14px;line-height:1.7}
#life[hidden],#life [hidden]{display:none!important}
#life .say{position:absolute;left:50%;bottom:max(26px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,94vw);background:linear-gradient(#0c1a2ef2,#081221f5);border:1px solid #9ff4ff55;border-radius:14px;padding:16px 20px 14px;box-shadow:0 14px 44px #000a;pointer-events:auto;cursor:pointer}
#life .say b{display:inline-block;font-size:13px;color:#a7f5ff;letter-spacing:.06em}
#life .say b small{color:#ffd99a;font-weight:400;margin-left:10px;font-size:11.5px}
#life .say p{margin:5px 0 0;min-height:3.4em;font-size:16px;color:#f4f8fb;white-space:pre-wrap}
#life .say u{position:absolute;right:18px;bottom:10px;text-decoration:none;color:#ffd76e;font-size:12px;animation:lifeNod 1s infinite alternate}
@keyframes lifeNod{to{transform:translateY(3px)}}
#life .picks{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
#life .picks button{flex:1 1 40%;text-align:left;font-size:14px;padding:10px 14px;min-height:44px;background:#17304cf2;border-color:#9ff4ff44}
/* A phone held sideways: the answers in one row, so that the face stays in sight. */
@media(max-height:520px){#life .say{padding-top:8px;padding-bottom:8px}#life .say p{min-height:1.7em;font-size:14px}#life .picks{margin-top:6px;gap:6px}#life .picks button{flex:1 1 27%;font-size:13px;padding:6px 10px;min-height:38px}}
#life .shop{position:absolute;right:max(16px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);width:min(430px,94vw);max-height:min(82vh,760px);display:flex;flex-direction:column;background:linear-gradient(#0c1a2ef5,#081221f8);border:1px solid #9ff4ff55;border-radius:16px;box-shadow:0 14px 44px #000a;pointer-events:auto;overflow:hidden}
#life .shop header{position:static;background:none;border:0;padding:14px 18px 10px;text-shadow:none;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border-bottom:1px solid #9ff4ff22;border-radius:0}
#life .shop h2{margin:0;font-size:17px}#life .shop header small{display:block;color:#a9bccb;font-size:12px}
#life .shop .cash{font:700 15px ui-monospace,monospace;color:#ffe29a;white-space:nowrap}
#life .tabs{flex:none;display:flex;gap:6px;padding:10px 14px 0;overflow-x:auto}#life .tabs button{padding:7px 12px;font-size:12.5px;white-space:nowrap}#life .tabs button[aria-pressed=true]{background:#1d6d80;border-color:#7ef6ff}
#life .goods{display:grid;grid-template-columns:repeat(var(--cols,3),1fr);gap:8px;padding:12px 14px;overflow:auto;flex:1;grid-auto-rows:max-content;min-height:0}
#life .goods button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 6px 9px;min-height:44px;background:#14273ff0;border-color:#9ff4ff26;text-align:center;position:relative}
#life .goods.rows button{flex-direction:row;text-align:left;gap:12px;padding:9px 12px}#life .goods.rows button span{flex:1}
#life .goods button[aria-pressed=true]{border-color:#ffd76e;background:#24405c}
#life .goods button:disabled{opacity:.42}
#life .goods strong{font-size:12.5px;line-height:1.35;font-weight:600}#life .goods small{font-size:11px;color:#a9bccb;line-height:1.4}
#life .goods em{font:700 12px ui-monospace,monospace;color:#ffe29a;font-style:normal}#life .goods em.hot{color:#ff9f86}#life .goods em.cold{color:#8fd8ff}
#life .goods canvas,#life .goods i{width:46px;height:64px;border-radius:6px;display:block;flex:none}#life .goods i{width:38px;height:38px;border-radius:50%;box-shadow:inset 0 0 0 1px #fff4,inset 0 -6px 10px #0004}
#life .goods sup{position:absolute;top:4px;right:6px;font-size:10px;color:#ffd76e}
#life .shop footer{position:static;transform:none;left:auto;border:0;border-top:1px solid #9ff4ff22;border-radius:0;background:none;padding:10px 14px max(12px,env(safe-area-inset-bottom));display:flex;gap:8px;align-items:center;font:inherit;white-space:normal}
#life .shop footer p{flex:1;margin:0;font-size:12.5px;color:#cfe0ea;min-height:2.6em;line-height:1.5}
#life .shop footer button{min-height:44px;padding:9px 16px}#life .shop footer .go{background:#b9762a;border-color:#ffd76e}
#life .toast{position:absolute;left:50%;top:max(84px,12vh);transform:translateX(-50%);background:#0a1626ee;border:1px solid #ffd76e66;border-radius:99px;padding:9px 20px;font-size:13.5px;box-shadow:0 8px 26px #0009;text-align:center;max-width:90vw}
#life .toast b{color:#ffe29a;margin-right:10px}
#life .book{position:absolute;inset:max(16px,4vh) max(12px,calc(50vw - 440px));background:#f1ead9;color:#2c2a26;border-radius:12px;box-shadow:0 20px 60px #000c,inset 0 0 60px #b89b6a55;pointer-events:auto;display:flex;flex-direction:column;overflow:hidden}
#life .book .tabs{padding:14px 16px 0;border-bottom:1px solid #0002}#life .book .tabs button{background:#e2d7bd;color:#3a342a;border-color:#0002;border-radius:9px 9px 0 0;min-height:44px}#life .book .tabs button[aria-pressed=true]{background:#8a3b2c;color:#fff}
#life .book section{padding:16px 22px 30px;overflow:auto;flex:1;font-size:14.5px;background:repeating-linear-gradient(#0000 0 31px,#7d8fa433 31px 32px);line-height:32px}
#life .book h3{margin:0;font-size:16px;line-height:32px;color:#8a3b2c}#life .book p{margin:0}#life .book .sum{font:700 20px ui-monospace,monospace}
#life .stamps{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:12px;padding-top:10px;line-height:1.4}
#life .stamps div{aspect-ratio:1;border:2px dashed #8a3b2c44;border-radius:50%;display:grid;place-items:center;text-align:center;font-size:13px;color:#8a3b2c66}#life .stamps .got{border:3px double #b23a2a;color:#b23a2a;font-weight:700;transform:rotate(var(--r,-6deg));background:#b23a2a10}
#life .fade{position:absolute;inset:0;background:#04070d;opacity:0;transition:opacity .35s}#life .fade.on{opacity:1}
#life .caption{position:absolute;left:50%;top:max(86px,13vh);transform:translateX(-50%);background:#0a1626d9;border-left:3px solid #7ef6ff;border-radius:4px 10px 10px 4px;padding:8px 18px;font-size:14px;max-width:min(620px,92vw)}
#life .caption small{display:block;color:#a7f5ff;font-size:11px;letter-spacing:.08em}
body[data-scene] :is(nav,#pad,#run,#hint,#radarWrap,#enter,#lidCard){display:none!important}
/* The page switches every touch gesture off for the stick and the view; these lists want it back. */
#life .shop,#life .shop *,#life .book,#life .book *{touch-action:pan-y}#life .goods,#life .book section{overscroll-behavior:contain}
#life .guide{position:absolute;display:flex;align-items:center;gap:10px;background:#0a1626e6;border:1px solid #ffd84a66;border-left:3px solid #ffd84a;border-radius:4px 10px 10px 4px;padding:6px 8px 6px 12px;font-size:13px;line-height:1.35;pointer-events:auto}
#life .guide[hidden]{display:none}#life .guide small{display:block;color:#ffd99a;font-size:11.5px}#life .guide button{flex:none;font-size:12.5px;padding:6px 10px;min-height:36px;background:#17304cf2;border-color:#ffd84a88}
#life.guided .caption{top:max(140px,20vh)}body[data-scene] #life .guide{display:none}
@media(max-width:560px){#life .shop{left:8px;right:8px;width:auto;top:auto;bottom:max(8px,env(safe-area-inset-bottom));transform:none;max-height:58vh}#life .goods{--cols:3!important}#life .goods.rows{--cols:1!important}#life .say p{font-size:15px}#life .caption{top:140px}}
@media(prefers-reduced-motion:reduce){#life .say u{animation:none}}
/* A counter with a mirror behind it leaves more of the screen to look into. */
@media(max-width:560px){#life .shop.peek{max-height:46vh}#life .shop.peek header{padding-top:9px;padding-bottom:7px}#life .shop.peek .goods{padding-top:8px;padding-bottom:8px}#life .shop.peek footer{padding-top:7px}}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };

export function createLifeUI({foley, purse}) {
  document.head.append(el('style', {textContent: css}));
  const root = el('div', {id: 'life'}), say = el('div', {className: 'say', hidden: true}), shop = el('div', {className: 'shop', hidden: true}), toast = el('div', {className: 'toast', hidden: true}), book = el('div', {className: 'book', hidden: true}), dark = el('div', {className: 'fade'}), caption = el('div', {className: 'caption', hidden: true});
  say.setAttribute('role', 'dialog'); shop.setAttribute('role', 'dialog'); toast.setAttribute('role', 'status'); caption.setAttribute('role', 'status');
  root.append(dark, caption, say, shop, book, toast); document.body.append(root);
  for (const box of [say, shop, book]) for (const kind of ['pointerdown', 'wheel']) box.addEventListener(kind, e => e.stopPropagation());
  let step = null, close = null, toastTimer, captionTimer;

  /** Lines one after another, then an optional choice. Resolves to the choice's index. */
  function talk({name, role = '', lines, choices}) {
    return new Promise(done => {
      const text = el('p'), more = el('u', {textContent: '▼'}), head = el('b', {textContent: name});
      if (role) head.append(el('small', {textContent: role}));
      say.replaceChildren(head, text, more); say.hidden = !name && !lines.length; if (!name) head.remove();
      let k = 0, shown = 0, timer;
      const finish = r => { clearInterval(timer); say.hidden = true; step = null; done(r); };
      const offer = () => {
        const list = el('div', {className: 'picks'}, ...choices.map((c, n) => el('button', {textContent: `${n + 1}. ${c}`, onclick: e => { e.stopPropagation(); foley.press(); finish(n); }})));
        more.hidden = true; say.append(list);
        step = code => { const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]; if (n && n <= choices.length) list.children[n - 1].click(); if (code === 'Escape') finish(choices.length - 1); };
        list.firstChild?.focus({preventScroll: true});
      };
      const write = () => {
        shown = 0; const line = lines[k]; text.textContent = ''; more.hidden = true; clearInterval(timer);
        timer = setInterval(() => { shown += 1; text.textContent = line.slice(0, shown); if (shown >= line.length) { clearInterval(timer); if (k === lines.length - 1 && choices) offer(); else more.hidden = false; } }, 26);
      };
      const next = () => {
        if (shown < lines[k].length) { shown = lines[k].length; clearInterval(timer); text.textContent = lines[k]; if (k === lines.length - 1 && choices) offer(); else more.hidden = false; return; }
        if (k === lines.length - 1) { if (!choices) finish(0); return; }
        k++; write();
      };
      step = code => { if (['KeyE', 'Enter', 'Space', 'Escape'].includes(code)) next(); };
      say.onclick = () => { if (!say.querySelector('.picks')) next(); };
      if (lines.length) write(); else { say.hidden = false; offer(); }
    });
  }

  /** A counter. items: [{id, name, sub, price, art (canvas or colour), mark, off}]. `choose(item)` may keep it open by returning true. */
  function counter({title, sub = '', tabs, cols = 3, rows = false, leave = 'やめる', hint = '', act, choose, preview, peek = false}) {
    return new Promise(done => {
      shop.classList.toggle('peek', peek);
      const cash = el('span', {className: 'cash'}), grid = el('div', {className: 'goods' + (rows ? ' rows' : '')}), foot = el('p', {textContent: hint}), go = el('button', {className: 'go', hidden: true}), bar = el('div', {className: 'tabs', hidden: tabs.length < 2});
      grid.style.setProperty('--cols', rows ? 1 : cols);
      const money = () => { cash.textContent = yen(purse.data.money); };
      const shut = r => { shop.hidden = true; step = close = null; done(r); };
      let tab = 0, picked = null;
      const fill = () => {
        const page = tabs[tab], items = page.items();
        [...bar.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === tab)));
        grid.replaceChildren(...items.map(it => {
          const price = it.price !== undefined && !it.owned ? el('em', {textContent: yen(it.price), className: it.tone ?? ''}) : it.owned ? el('em', {textContent: it.owned, className: 'cold'}) : null;
          const art = typeof it.art === 'string' ? el('i') : it.art; if (typeof it.art === 'string') art.style.background = it.art;
          const b = el('button', {disabled: Boolean(it.off)}, art, el('span', {}, el('strong', {textContent: it.name}), it.sub ? el('small', {textContent: it.sub}) : null), price, it.mark ? el('sup', {textContent: it.mark}) : null);
          if (it.sub) b.querySelector('strong').style.display = 'block';
          b.setAttribute('aria-pressed', String(picked?.id === it.id));
          b.onclick = () => {
            foley.press();
            if (!act) return pick(it);
            picked = it; preview?.(it); foot.textContent = it.about ?? it.name; go.hidden = false; go.textContent = act(it) ?? ''; go.hidden = !go.textContent;
            [...grid.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
          };
          return b;
        }));
      };
      async function pick(it) { const stay = await choose(it); money(); if (stay) { fill(); if (act && picked) { go.textContent = act(picked) ?? ''; go.hidden = !go.textContent; } } else shut(it.id); }
      go.onclick = () => picked && pick(picked);
      bar.replaceChildren(...tabs.map((t, k) => el('button', {textContent: t.name, onclick: () => { tab = k; picked = null; go.hidden = true; foot.textContent = t.hint ?? hint; fill(); }})));
      const off = el('button', {textContent: leave, onclick: () => shut(null)});
      shop.replaceChildren(el('header', {}, el('div', {}, el('h2', {textContent: title}), el('small', {textContent: sub})), cash), bar, grid, el('footer', {}, foot, go, off));
      shop.hidden = false; money(); fill();
      close = () => shut(null);
      step = code => { if (code === 'Escape') shut(null); if (code === 'Enter' && !go.hidden) go.click(); };
    });
  }

  function flash(title, line = '') {
    toast.replaceChildren(el('b', {textContent: title}), line); toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
  }
  /** An announcement or a passing thought that asks for no answer. */
  function voice(line, who = '', time = 5200) {
    caption.replaceChildren(who ? el('small', {textContent: who}) : '', line); caption.hidden = false;
    clearTimeout(captionTimer); captionTimer = setTimeout(() => { caption.hidden = true; }, time);
  }
  const wait = ms => new Promise(f => setTimeout(f, ms));
  async function fade(on) { dark.classList.toggle('on', on); await wait(380); }

  /** A note that stays while there is somewhere to be, with one way of getting there. */
  const sign = el('div', {className: 'guide', hidden: true}), text = el('div'), go = el('button'); sign.append(text, go); root.append(sign);
  go.addEventListener('pointerdown', e => e.stopPropagation());
  let shownGuide = '';
  function guide(head, line = '', label = '', act = null) {
    const key = head ? [head, line, label, innerWidth, innerHeight, 'scene' in document.body.dataset].join('|') : ''; // The map is away during a scene.
    go.onclick = act; if (key === shownGuide) return; shownGuide = key;
    sign.hidden = !head; root.classList.toggle('guided', Boolean(head)); if (!head) return;
    text.replaceChildren(head, el('small', {textContent: line})); go.textContent = label; go.hidden = !label;
    // Beside the little map, wherever this screen has put it.
    const map = document.getElementById('radarWrap')?.getBoundingClientRect(), left = map?.width ? map.right + 8 : 14;
    Object.assign(sign.style, {left: left + 'px', top: (map?.width ? map.top : 82) + 'px', maxWidth: Math.min(440, innerWidth - left - 8) + 'px'});
  }
  /** pages: [{name, draw(section)}] */
  function openBook(pages) {
    if (!book.hidden) { close?.(); return; }
    foley.page();
    const body = el('section'), bar = el('div', {className: 'tabs'}), shut = () => { book.hidden = true; step = close = null; foley.page(); };
    const show = k => { [...bar.children].forEach((b, n) => b.setAttribute?.('aria-pressed', String(n === k))); body.replaceChildren(); pages[k].draw(body); body.scrollTop = 0; };
    bar.append(...pages.map((p, k) => el('button', {textContent: p.name, onclick: () => { foley.page(); show(k); }})), el('button', {textContent: '閉じる', onclick: shut}));
    bar.lastChild.style.marginLeft = 'auto';
    book.replaceChildren(bar, body); book.hidden = false; show(0); close = shut;
    step = code => { if (code === 'Escape' || code === 'KeyP') shut(); };
  }
  /** The part of a W×H screen that neither a panel nor the title lies over, for the camera. Null with nothing open. */
  function clear(W, H) {
    const box = !shop.hidden ? shop : !say.hidden ? say : null; if (!box) return null;
    const r = box.getBoundingClientRect(), title = document.querySelector('header')?.getBoundingClientRect();
    // Words and sheets across the bottom leave the top; a panel at one side leaves the other.
    const free = box === say || r.width > W * .7 ? {l: 0, r: W, t: W <= 560 && title?.height ? title.bottom : 0, b: r.top} : {l: 0, r: r.left, t: 0, b: H};
    return free.r - free.l > 80 && free.b - free.t > 80 ? free : null;
  }
  return {
    root, el, talk, counter, flash, voice, guide, fade, wait, openBook, clear,
    hush() { caption.hidden = true; },
    get busy() { return !say.hidden || !shop.hidden || !book.hidden; },
    key(code) { step?.(code); }, shut() { close?.(); }
  };
}

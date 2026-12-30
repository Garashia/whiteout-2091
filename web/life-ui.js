// Talking, choosing, buying and the notebook. One sheet of plain HTML over the picture,
// in the materials that web/play.html sets out: card, price tags, tickets, a field book.
import {yen} from './purse.js';

const css = `
#life{position:absolute;inset:0;z-index:20;pointer-events:none;font-size:15px;line-height:1.65}
#life .fade{position:absolute;inset:0;background:#0b0e10;opacity:0;transition:opacity .35s}#life .fade.on{opacity:1}
/* What is said, on a plain card; the speaker's name on a tab at its corner. */
#life .say{position:absolute;left:50%;bottom:var(--low);transform:translateX(-50%);width:min(700px,calc(100vw - 20px));background:var(--paper);border-radius:3px;box-shadow:0 2px 0 #8d979b,0 5px 16px #0008;pointer-events:auto;cursor:pointer}
#life .say>b{display:inline-block;padding:7px 18px 5px 16px;background:var(--blue);color:#fff;font:700 16px/1.3 var(--sign);letter-spacing:.05em;border-radius:3px 0 0 0}
#life .say>b small{margin-left:10px;font:500 12.5px var(--sign);letter-spacing:0;color:#d6e2f8}
#life .say p{margin:0;padding:11px 34px 13px 17px;min-height:4.7em;font-size:17px;line-height:1.7;white-space:pre-wrap}
#life .say u{position:absolute;right:14px;bottom:9px;text-decoration:none;color:var(--red);font-size:14px;line-height:1;animation:lifeNod .9s steps(2,jump-none) infinite}
@keyframes lifeNod{to{transform:translateY(4px)}}
#life .picks{display:grid;grid-template-columns:1fr 1fr;border-top:1.5px solid var(--ink)}
#life .picks button{display:flex;align-items:center;gap:11px;min-height:48px;padding:9px 14px 8px;border:0;border-top:1px solid var(--rule);border-radius:0;background:none;text-align:left;font-size:15px;line-height:1.35}
#life .picks button:nth-child(-n+2){border-top:0}#life .picks button:nth-child(odd):not(:last-child){border-right:1px solid var(--rule)}#life .picks button:last-child:nth-child(odd){grid-column:1/-1}
#life .picks button:hover{background:#0000000f}#life .picks button:active{background:var(--yellow)}#life .picks button:focus-visible{outline-offset:-3px;outline-color:var(--blue)}
#life .picks i{flex:none;width:22px;height:22px;display:grid;place-items:center;border:1.5px solid var(--ink);border-radius:50%;font:700 13px/1 var(--sign);padding-top:1px}
/* A phone held sideways: the answers in one row, so that the face stays in sight. */
@media(max-height:520px){#life .say{width:min(820px,calc(100vw - 20px))}#life .say>b{padding:4px 14px 3px;font-size:14px}#life .say p{padding:6px 30px 7px 14px;min-height:2.4em;font-size:15.5px;line-height:1.55}#life .picks{grid-template-columns:repeat(3,1fr)}#life .picks button{min-height:40px;padding:6px 10px 5px;font-size:14px;border-top:1px solid var(--rule)!important;border-right:1px solid var(--rule)!important}#life .picks button:last-child:nth-child(odd){grid-column:auto}}
/* A counter: the shop's own board, then the shelf with a price card on everything. */
#life .shop{position:absolute;right:var(--right);top:50%;transform:translateY(-50%);width:min(430px,calc(100vw - 20px));max-height:min(84vh,780px);display:flex;flex-direction:column;background:var(--paper);border-radius:3px;box-shadow:0 2px 0 #8d979b,0 6px 18px #0009;pointer-events:auto;overflow:hidden}
#life .shop header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px 10px 16px;background:#1f2325;color:#fff}
#life .shop h2{margin:0;font:700 20px/1.3 var(--sign);letter-spacing:.03em}#life .shop header small{display:block;color:#c9d0d2;font-size:12.5px;line-height:1.4}
#life .shop .cash{flex:none;padding:6px 9px 4px;background:#0c0e0f;border:2px solid #5b6367;font:18px/1.1 var(--dots);color:#ffb03a;white-space:nowrap}
#life .tabs{flex:none;display:flex;overflow-x:auto;scrollbar-width:none}
#life .shop .tabs{border-bottom:1.5px solid var(--ink)}#life .shop .tabs button{flex:1 0 auto;min-height:44px;padding:8px 13px 5px;border:0;border-right:1px solid var(--rule);border-radius:0;background:none;font:700 15px var(--sign);white-space:nowrap}#life .shop .tabs button:last-child{border-right:0}#life .shop .tabs button[aria-pressed=true]{background:var(--ink);color:#fff}
#life .goods{display:grid;grid-template-columns:repeat(var(--cols,3),1fr);gap:9px;padding:11px;overflow:auto;flex:1;grid-auto-rows:max-content;min-height:0;background:#d9dedf}
#life .goods button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 0 0;min-height:44px;border:0;border-radius:2px;background:#fff;box-shadow:0 1px 2px #0005;text-align:center;position:relative;overflow:hidden;line-height:1.35}
#life .goods span{flex:1;padding:0 6px}
#life .goods strong{display:block;font-size:13.5px;font-weight:700;text-wrap:balance}#life .goods small{display:block;font-size:12px;color:var(--soft)}
#life .goods em{align-self:stretch;padding:5px 4px 2px;margin-top:3px;background:var(--yellow);color:#15191c;font:700 17px/1.25 var(--sign);font-style:normal;white-space:nowrap}#life .goods em.hot{color:var(--red)}#life .goods em.cold{color:#174fb0}#life .goods em.own{background:#d5dadc;font-size:13px;line-height:1.65}
#life .goods canvas{width:48px;height:66px;display:block;flex:none}#life .goods i{width:42px;height:42px;border-radius:2px;flex:none;box-shadow:0 0 0 1px #0003}
#life .goods sup{position:absolute;top:0;right:0;padding:2px 6px 1px;background:var(--red);color:#fff;font-size:11.5px;line-height:1.4}
#life .goods button[aria-pressed=true]{outline:3.5px solid var(--blue);outline-offset:-1px}#life .goods button:disabled{opacity:.45}
#life .goods.rows{gap:0;padding:0;background:var(--paper)}#life .goods.rows button{flex-direction:row;gap:13px;padding:9px 12px 9px 15px;background:none;box-shadow:none;border-bottom:1px solid var(--rule);border-radius:0;text-align:left;min-height:56px}#life .goods.rows button:hover{background:#0000000d}#life .goods.rows button:active{background:var(--yellow)}
#life .goods.rows span{padding:0}#life .goods.rows strong{font-size:15px}#life .goods.rows em{align-self:center;margin:0;min-width:70px;padding:5px 9px 2px;text-align:center}#life .goods.rows button[aria-pressed=true]{outline-offset:-4px}#life .goods.rows sup{position:static;order:2}
#life .shop footer{display:flex;gap:8px;align-items:center;padding:10px 12px max(11px,env(safe-area-inset-bottom)) 16px;border-top:1.5px solid var(--ink)}
#life .shop footer p{flex:1;margin:0;font-size:13.5px;font-weight:500;line-height:1.5;min-height:3em;display:flex;align-items:center}
#life .shop footer button{min-height:46px;padding:9px 15px 7px;font:700 16px/1.2 var(--sign);white-space:nowrap}#life .shop footer .go{background:var(--red);border-color:var(--red);color:#fff}
/* Along the top, between the plate and the map: tickets, the station board, till receipts. */
#life .slips{position:absolute;display:flex;flex-direction:column;align-items:center;gap:9px}
#life .toast{max-width:min(330px,100%);padding:11px 20px 19px;background:#fff;color:var(--ink);font-size:14.5px;line-height:1.5;text-align:center;filter:drop-shadow(0 2px 3px #0006);--z:conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) 50%/12px 100%;-webkit-mask:var(--z);mask:var(--z);animation:lifePrint .4s steps(6)}
#life .toast b{display:block;font:700 17px/1.4 var(--sign)}
@keyframes lifePrint{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0)}}
#life .led{max-width:min(620px,100%);padding:9px 15px 8px;background:#0c0e0f;color:#ffa62b;border:4px solid #60696d;font:17px/1.55 var(--dots);box-shadow:0 3px 8px #0007}#life .led small{display:block;color:#7fd36a;font:14px/1.4 var(--dots)}
#life .guide{display:flex;align-items:stretch;max-width:min(430px,100%);background:#d5ead9;color:var(--ink);pointer-events:auto;filter:drop-shadow(0 2px 3px #0006);-webkit-mask:var(--t);mask:var(--t);--t:radial-gradient(circle 6px at 0 50%,#0000 98%,#000) 0 0/51% 100% no-repeat,radial-gradient(circle 6px at 100% 50%,#0000 98%,#000) 100% 0/51% 100% no-repeat}
#life .guide div{padding:9px 13px 7px 16px;font:700 15.5px/1.35 var(--sign)}#life .guide small{display:block;font:500 13px/1.45 var(--sign);color:#2f4a38}
#life .guide button{flex:none;min-width:84px;min-height:44px;padding:8px 16px 6px 12px;border:0;border-left:1.5px dashed #5f7f69;border-radius:0;background:none;font:700 15.5px var(--sign);color:var(--red)}#life .guide button:hover{background:#ffffff70}
/* Other voices and passing thoughts: words over the picture, as in a film. */
#life .words{position:absolute;left:50%;bottom:calc(var(--low) + 26px);transform:translateX(-50%);width:max-content;max-width:min(720px,calc(100vw - 40px));color:#fff;font-size:18px;font-weight:700;line-height:1.6;text-align:center;text-wrap:balance;text-shadow:0 0 2px #000,0 0 3px #000,0 0 5px #000,0 1px 2px #000,0 0 14px #000a}#life .words small{display:block;font-size:14px;color:#ffe27a}
body:not([data-scene]) #life .words{bottom:calc(var(--low) + var(--stick) + 26px)}
#life:has(>.say:not([hidden])) .words{bottom:auto;top:14px}
/* The notebook: a surveyor's field book, green cloth outside, fine blue squares within. */
#life .book{position:absolute;inset:max(14px,3.5vh) max(10px,calc(50vw - 430px));padding:9px;background:#1d4a3b;color:#1d2430;border-radius:5px 9px 9px 5px;box-shadow:inset 14px 0 0 #14382c,0 6px 22px #000a;padding-left:22px;pointer-events:auto;display:flex;flex-direction:column}
#life .book .tabs{gap:3px;padding-right:2px}#life .book .tabs button{flex:0 1 auto;min-height:44px;min-width:0;padding:9px 13px 6px;border:0;border-radius:3px 3px 0 0;font:700 15px var(--sign);background:#bcd7ea;white-space:nowrap}#life .book .tabs button:nth-child(2){background:#f5c6cd}#life .book .tabs button:nth-child(3){background:#f6e08a}#life .book .tabs button:nth-child(4){background:#c4e0ae}#life .book .tabs button:nth-child(5){background:#dccdea}
#life .book .tabs button[aria-pressed=true]{background:#fbfcfb}#life .book .tabs button:last-child{margin-left:auto;background:none;color:#fff}
#life .book section{padding:14px 20px 32px;overflow:auto;flex:1;font-size:15.5px;font-weight:500;line-height:32px;background:#fbfcfb linear-gradient(#a9cbe066 1px,#0000 1px) local 0 0/100% 16px}#life .book section{background-image:linear-gradient(#a9cbe070 1px,#0000 1px),linear-gradient(90deg,#a9cbe070 1px,#0000 1px);background-size:16px 16px;background-attachment:local}
#life .book h3{margin:0;font:700 19px/32px var(--sign);color:#174a8c}#life .book h3:not(:first-child){margin-top:32px}#life .book p{margin:0}#life .book .sum{font:700 28px/48px var(--sign)}
#life .book section button{min-height:44px;line-height:1.3}
#life .stamps{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:14px;padding-top:12px;line-height:1.4}
#life .stamps div{aspect-ratio:1;border:1.5px dashed #9fb1bd;border-radius:50%;display:grid;place-items:center;text-align:center;font-size:13.5px;color:#7a8b96}#life .stamps .got{border:4px double #c22a3c;color:#c22a3c;font:700 15px/1.4 var(--sign);transform:rotate(var(--r,-6deg));background:none;opacity:.9}
body[data-scene] :is(#corner,#menu,#pad,#run,#hint,#enter,#lidCard,#elevation,#plate:not([data-kind=ride]),#life .guide){display:none!important}
/* The page switches every touch gesture off for the stick and the view; these lists want it back. */
#life .shop,#life .shop *,#life .book,#life .book *{touch-action:pan-y}#life .tabs,#life .tabs *{touch-action:pan-x!important}#life .goods,#life .book section{overscroll-behavior:contain}
@media(max-width:560px){#life .shop{left:0;right:0;width:auto;top:auto;bottom:0;transform:none;max-height:58vh;border-radius:0}#life .goods{--cols:3!important}#life .goods.rows{--cols:1!important}#life .say p{font-size:16.5px}#life .words{font-size:17px}#life .led{font-size:16px}#life .guide{flex-direction:column}#life .guide button{border-left:0;border-top:1.5px dashed #5f7f69}#life .book .tabs button{padding:9px 9px 6px;font-size:14px}}
@media(max-height:520px){#life .shop header{padding:7px 12px 5px 14px}#life .shop h2{font-size:17px}#life .shop .tabs button{min-height:38px}#life .shop{max-height:calc(100dvh - 16px)}#life .shop footer{padding-top:6px;padding-bottom:7px}#life .shop footer button{min-height:40px}}
@media(prefers-reduced-motion:reduce){#life .say u,#life .toast{animation:none}}
/* A counter with a mirror behind it leaves more of the screen to look into. */
@media(max-width:560px){#life .shop.peek{max-height:46vh}#life .shop.peek header{padding-top:8px;padding-bottom:6px}#life .shop.peek .goods{padding-top:9px;padding-bottom:9px}#life .shop.peek footer{padding-top:7px}}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };

export function createLifeUI({foley, purse}) {
  document.head.append(el('style', {textContent: css}));
  const root = el('div', {id: 'life'}), say = el('div', {className: 'say', hidden: true}), shop = el('div', {className: 'shop', hidden: true}), toast = el('div', {className: 'toast', hidden: true}), book = el('div', {className: 'book', hidden: true}), dark = el('div', {className: 'fade'}), caption = el('div', {className: 'words', hidden: true}), slips = el('div', {className: 'slips'});
  say.setAttribute('role', 'dialog'); shop.setAttribute('role', 'dialog'); toast.setAttribute('role', 'status'); caption.setAttribute('role', 'status');
  root.append(dark, slips, caption, say, shop, book); slips.append(toast); document.body.append(root);
  // Slips hang between the plate on the left and the map on the right, wherever this screen has put them.
  const plate = document.getElementById('plate'), corner = document.getElementById('corner');
  const hang = () => {
    const a = plate?.getBoundingClientRect(), b = corner?.getBoundingClientRect(), wide = a?.width > innerWidth * .34, l = a?.width && !wide ? a.right + 9 : 12, r = b?.width ? b.left - 9 : innerWidth - 12;
    Object.assign(slips.style, {left: l + 'px', width: r - l + 'px', top: (wide ? a.bottom + 9 : 12) + 'px'});
  };
  const watch = new ResizeObserver(hang); for (const e of [plate, corner, root]) if (e) watch.observe(e);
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
        const list = el('div', {className: 'picks'}, ...choices.map((c, n) => el('button', {onclick: e => { e.stopPropagation(); foley.press(); finish(n); }}, el('i', {textContent: n + 1}), c)));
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
          const price = it.price !== undefined && !it.owned ? el('em', {textContent: yen(it.price), className: it.tone ?? ''}) : it.owned ? el('em', {textContent: it.owned, className: 'own'}) : null;
          const art = typeof it.art === 'string' ? el('i') : it.art; if (typeof it.art === 'string') art.style.background = it.art;
          const b = el('button', {disabled: Boolean(it.off)}, art, el('span', {}, el('strong', {textContent: it.name}), it.sub ? el('small', {textContent: it.sub}) : null), price, it.mark ? el('sup', {textContent: it.mark}) : null);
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
    toast.hidden = true; toast.replaceChildren(el('b', {textContent: title}), line); void toast.offsetWidth; toast.hidden = false; // Every slip is printed anew.
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
  }
  /** An announcement or a passing thought that asks for no answer. */
  function voice(line, who = '', time = 5200) {
    // Loudspeakers write on the station board, people speak in subtitles.
    const board = /放送|案内|アナウンス/.test(who); caption.className = board ? 'led' : 'words'; if (caption.parentNode !== (board ? slips : root)) (board ? slips : root).append(caption);
    caption.replaceChildren(who ? el('small', {textContent: who}) : '', line); caption.hidden = false;
    clearTimeout(captionTimer); captionTimer = setTimeout(() => { caption.hidden = true; }, time);
  }
  const wait = ms => new Promise(f => setTimeout(f, ms));
  async function fade(on) { dark.classList.toggle('on', on); await wait(380); }

  /** A note that stays while there is somewhere to be, with one way of getting there. */
  const sign = el('div', {className: 'guide', hidden: true}), text = el('div'), go = el('button'); sign.append(text, go); slips.prepend(sign);
  go.addEventListener('pointerdown', e => e.stopPropagation());
  let shownGuide = '';
  function guide(head, line = '', label = '', act = null) {
    const key = head ? [head, line, label].join('|') : '';
    go.onclick = act; if (key === shownGuide) return; shownGuide = key;
    sign.hidden = !head; if (!head) return;
    text.replaceChildren(head, el('small', {textContent: line})); go.textContent = label; go.hidden = !label;
  }
  /** pages: [{name, draw(section)}] */
  function openBook(pages) {
    if (!book.hidden) { close?.(); return; }
    foley.page();
    const body = el('section'), bar = el('div', {className: 'tabs'}), shut = () => { book.hidden = true; step = close = null; foley.page(); };
    const show = k => { [...bar.children].forEach((b, n) => b.setAttribute?.('aria-pressed', String(n === k))); body.replaceChildren(); pages[k].draw(body); body.scrollTop = 0; };
    bar.append(...pages.map((p, k) => el('button', {textContent: p.name, onclick: () => { foley.page(); show(k); }})), el('button', {textContent: 'とじる', onclick: shut}));
    book.replaceChildren(bar, body); book.hidden = false; show(0); close = shut;
    step = code => { if (code === 'Escape' || code === 'KeyP') shut(); };
  }
  /** The part of a W×H screen that neither a panel nor the title lies over, for the camera. Null with nothing open. */
  function clear(W, H) {
    const box = !shop.hidden ? shop : !say.hidden ? say : null; if (!box) return null;
    const r = box.getBoundingClientRect(), title = document.getElementById('plate')?.getBoundingClientRect();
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

// Talking, choosing, buying and the notebook: plain HTML over the picture, in the smoked
// glass, warm white and brass that web/play.html sets out. What is said stands on the picture
// itself; what is for sale is shown as it is, photographed (web/goods.js).
import {yen} from './purse.js';
import {STAR, icon, glyphFor} from './icons.js';
import {picture} from './goods.js';

const css = `
#life{position:absolute;inset:0;z-index:21;pointer-events:none;font-size:15px;line-height:1.6;--sheet:min(490px,44vw)}
#life .fade{position:absolute;inset:0;background:#0b0c11;opacity:0;transition:opacity .35s}#life .fade.on{opacity:1}
/* What is said: the name between two tapering lines, the words under it, no box. */
#life .say{position:absolute;inset:auto 0 0;display:flex;flex-direction:column;align-items:center;padding:64px max(24px,env(safe-area-inset-left)) calc(var(--low) + 16px);text-align:center;background:linear-gradient(#0c0e1300,#0c0e138c 38%,#0c0e13e0);text-shadow:0 1px 4px #000c;pointer-events:auto;cursor:pointer;animation:lit .3s}
#life .say>b{display:flex;align-items:center;justify-content:center;gap:16px;font:700 22px/1.3 var(--title);letter-spacing:.1em;color:var(--brass)}
#life .say>b::before,#life .say>b::after{content:"";width:min(120px,17vw);height:1px;background:linear-gradient(270deg,var(--brass),#edd3a000);animation:draw .6s var(--in);transform-origin:100% 50%}#life .say>b::after{background:linear-gradient(90deg,var(--brass),#edd3a000);transform-origin:0 50%}
#life .say>small{font-size:13px;line-height:1.5;color:#d8d3c6}
#life .say p{margin:8px 0 0;width:min(820px,100%);min-height:5.1em;font-size:19px;line-height:1.7;letter-spacing:.02em;white-space:pre-wrap;text-wrap:balance;word-break:auto-phrase}#life .say p span{visibility:hidden}
#life .say u{position:absolute;bottom:calc(var(--low) + 2px);left:50%;translate:-50% 0;font-size:17px;text-decoration:none;animation:lifeNod 1.100s ease-in-out infinite alternate}
@keyframes lifeNod{from{transform:translateY(-4px)}to{transform:translateY(2px) rotate(72deg)}}
#life .picks{position:absolute;right:max(5vw,env(safe-area-inset-right));bottom:calc(100% - 20px);display:flex;flex-direction:column;gap:9px;width:min(390px,38vw)}
#life .picks button{position:relative;display:flex;align-items:center;gap:12px;min-height:50px;padding:6px 22px 6px 7px;border-radius:25px;text-align:left;font-size:16px;line-height:1.35;background:linear-gradient(90deg,#1a1d25f0,#1a1d25d9 60%,#1a1d2599);box-shadow:inset 0 0 0 1px #f6f2e94d,inset 0 0 0 3px #15171f99,inset 0 0 0 4px #f6f2e91a,0 2px 9px #0006;animation:slip .36s var(--in) backwards;animation-delay:calc(var(--n)*55ms);transition:background .15s,color .15s,translate .15s}
#life .picks button .ic{width:36px;height:36px;padding:8px;border-radius:50%;background:#0d0f14;color:var(--brass)}
#life .picks button:is(:hover,:focus-visible){background:linear-gradient(90deg,#fffdf7,#e6dfcf);color:var(--ink);text-shadow:none;translate:-7px 0;outline:0}#life .picks button:active{background:var(--brass);color:var(--ink)}
/* The sheet of a shop, over the whole height at the right; on a phone held upright, from below. */
#life .shop{position:absolute;inset:0 0 0 auto;width:var(--sheet);display:flex;flex-direction:column;padding:var(--top) var(--right) var(--low) 20px;background:url(${new URL('./assets/ui/frost.webp', import.meta.url).href}) 100% 0/330px no-repeat,linear-gradient(168deg,#2a2d38f7,#15171ffa 55%,#101219fc);pointer-events:auto;animation:slip .4s var(--in)}
#life .shop::before{content:"";position:absolute;inset:0 auto 0 0;width:1px;background:linear-gradient(#edd3a000,var(--brass) 22% 78%,#edd3a000);animation:lifeDown .6s var(--in)}
@keyframes lifeDown{from{transform:scaleY(0)}}
#life .shop header{display:flex;align-items:center;gap:11px;min-height:52px;padding-right:2px}#life .shop header>.star{font-size:25px}
#life .shop header div{flex:1;min-width:0}#life .shop h2{margin:0;font:700 22px/1.3 var(--title);letter-spacing:.07em}#life .shop header small{display:block;color:var(--mute);font-size:12.500px;line-height:1.4}
#life .cash{flex:none;display:flex;align-items:center;gap:7px;height:32px;padding:0 13px 0 9px;border-radius:16px;background:#0a0c10b3;box-shadow:inset 0 0 0 1px #edd3a059;font:600 18px/1 var(--num);color:var(--snow)}#life .cash .ic{font-size:17px;color:var(--brass)}
#life .shop .tabs{flex:none;display:flex;gap:4px;margin:7px 0 2px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--rule)}
#life .shop .tabs button{position:relative;flex:1 0 auto;min-height:44px;padding:4px 13px;font-size:15px;color:var(--mute);white-space:nowrap;transition:color .2s}
#life .shop .tabs button::before{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:linear-gradient(90deg,#edd3a000,var(--brass),#edd3a000);transform:scaleX(0);transition:transform .35s var(--in)}
#life .shop .tabs button::after{content:"";position:absolute;left:50%;bottom:-2px;width:6px;height:6px;margin-left:-3px;background:var(--brass);transform:rotate(45deg) scale(0);transition:transform .35s var(--in)}
#life .shop .tabs button[aria-pressed=true]{color:var(--snow);background:linear-gradient(#edd3a000,#edd3a02b)}#life .shop .tabs button[aria-pressed=true]::before{transform:none}#life .shop .tabs button[aria-pressed=true]::after{transform:rotate(45deg)}
#life .goods{display:grid;grid-template-columns:repeat(var(--cols,3),minmax(0,1fr));gap:10px;padding:14px 3px 16px;overflow:auto;flex:1;grid-auto-rows:max-content;min-height:0;scrollbar-width:none}
/* One thing: its picture on a colour that says how dear it is, then the name and the price. */
#life .card{position:relative;display:flex;flex-direction:column;min-height:44px;text-align:center;line-height:1.3;background:#efeae0;color:var(--ink);clip-path:polygon(0 0,calc(100% - 11px) 0,100% 11px,100% 100%,0 100%);transition:filter .15s,transform .12s;--a:#59606f;--b:#a3a9b4;animation:lifeCard .34s var(--in) backwards;animation-delay:calc(min(var(--n),9)*22ms)}
@keyframes lifeCard{from{opacity:0;transform:translateY(12px)}}
#life .t2{--a:#4d6a62;--b:#93b3a2}#life .t3{--a:#45607f;--b:#8fb0cc}#life .t4{--a:#5d517f;--b:#ab9bcb}#life .t5{--a:#815b34;--b:#dcb272}
#life .card .art{position:relative;display:block;width:100%;aspect-ratio:1/.92;overflow:hidden;background:radial-gradient(90% 60% at 50% 104%,#ffffff70,#fff0 70%),linear-gradient(var(--a),var(--b))}
#life .card .art::after{content:"";position:absolute;left:0;right:0;bottom:-9px;height:16px;border-radius:50% 50% 0 0/100% 100% 0 0;background:#efeae0}
#life .art>*{position:absolute;inset:0;margin:auto;width:88%;height:88%;top:-3%;object-fit:contain}#life .art>.pic{filter:drop-shadow(0 4px 4px #0005)}#life .art>.worn{inset:auto 0 0;width:94%;height:auto;margin:0 auto;filter:drop-shadow(0 0 5px #0004)}#life .art>.dot{width:46%;height:auto;aspect-ratio:1;border-radius:50%;box-shadow:inset 0 0 0 2px #fff9,0 3px 8px #0005}#life .art>.ic{width:52%;height:52%;color:#fffc}
#life .card strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:1px 5px 0;min-height:1.3em;font-size:13px;line-break:strict}#life .card small{display:block;padding:0 4px;font-size:11.500px;font-weight:500;color:#5f6069}
#life .card em{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:auto;padding:3px 4px 5px;font:600 16px/1.15 var(--num);font-style:normal;white-space:nowrap}#life .card em .ic{font-size:12px;color:#a67a3c}#life .card em.own{font:700 12px/1.500 var(--text);color:#6d6a62}#life .card.poor em{color:#c23b28}#life .card.poor .art>*{opacity:.75}
#life .card sup{position:absolute;top:0;left:0;z-index:1;padding:2px 11px 2px 7px;font-size:11.500px;line-height:1.5;background:var(--ink);color:var(--brass);clip-path:polygon(0 0,100% 0,calc(100% - 7px) 100%,0 100%)}#life .card sup.now{background:var(--brass);color:var(--ink)}#life .card sup.hot{background:#c9432e;color:#fff}#life .card sup.cold{background:#2f6fa8;color:#fff}
#life .card s{position:absolute;right:5px;top:13px;z-index:1;padding:0 6px;text-decoration:none;font:600 14px/19px var(--num);background:#171920d9;color:var(--snow);border-radius:9px}
#life .card::after{content:"";position:absolute;inset:0;border:2.500px solid var(--brass);clip-path:inherit;opacity:0;transition:opacity .12s}#life .card[aria-pressed=true]::after{opacity:1}
#life .card[aria-pressed=true]{background:#fffaf0;filter:drop-shadow(0 0 7px #edd3a08c)}#life .card[aria-pressed=true] .art>:first-child{animation:lifeHop .5s var(--in)}
@keyframes lifeHop{35%{transform:translateY(-7%) scale(1.080)}}
#life .card:hover{filter:brightness(1.050)}#life .card:active{transform:scale(.96)}
#life .goods.rows{gap:6px}#life .rows .card{flex-direction:row;align-items:center;gap:12px;min-height:66px;padding:7px 12px 7px 9px;text-align:left;color:var(--snow);background:linear-gradient(90deg,#343845e6,#262933b3);clip-path:none}
#life .rows .card .art{flex:none;width:48px;aspect-ratio:1;border-radius:50%;background:#0f1117;box-shadow:inset 0 0 0 1px #edd3a08c,inset 0 0 0 3px #0f1117,inset 0 0 0 4px #edd3a033;display:grid;place-items:center;color:var(--brass);font:600 21px/1 var(--num)}#life .rows .card .art::after{display:none}#life .rows .art>*{position:static;margin:0;width:auto;height:auto}
#life .rows .card>span:not(.art){flex:1;min-width:0}#life .rows .card strong{margin:0;font-size:15.500px}#life .rows .card small{padding:0;color:var(--mute);font-size:12px;line-height:1.45}#life .rows .card em{margin:0;font-size:18px;padding:0}#life .rows .card em .ic{color:var(--brass)}#life .rows .card.poor em{color:#ff9280}
#life .rows .card[aria-pressed=true]{background:linear-gradient(90deg,#5a523f,#33313a);filter:none}
#life .shop footer{flex:none;padding-top:11px;border-top:1px solid var(--rule)}
#life .shop footer p{margin:0 2px 11px;min-height:3.300em;font-size:14px;font-weight:500;line-height:1.6;color:#d9d5ca}#life .shop footer p b{display:block;font:700 16px/1.45 var(--text);color:var(--snow)}
#life .shop footer div{display:flex;gap:10px}#life .shop footer button{flex:1}#life .shop footer .b1{flex:1.700}#life .shop footer .b1:disabled{filter:grayscale(1) brightness(.62);transform:none}
#life .shop:has(.b1[hidden]) footer .b2{flex:1}
/* What has just happened: a dark ribbon that thins out to both sides. */
#life .slips{position:absolute;left:0;right:0;top:15%;display:flex;flex-direction:column;align-items:center;gap:8px}
#life .toast{position:relative;display:flex;align-items:center;gap:13px;min-width:min(430px,94vw);max-width:min(620px,100vw);padding:9px 62px 10px;justify-content:center;background:linear-gradient(90deg,#12141b00,#12141be6 24% 76%,#12141b00);font-size:14px;line-height:1.45;text-align:left;color:#e6e2d7;animation:lifeRibbon .42s var(--in)}
#life .toast.off{animation:lifeAway .3s ease-in forwards}
#life .toast::before{content:"";position:absolute;inset:0;border:solid;border-width:1px 0;border-image:linear-gradient(90deg,#edd3a000,#edd3a0b3 30% 70%,#edd3a000) 1;animation:draw .55s var(--in)}
#life .toast>.star{flex:none;font-size:25px;animation:turn .7s var(--in)}#life .toast .art{position:relative;flex:none;width:52px;height:52px;margin:-6px 0;filter:drop-shadow(0 3px 5px #0009)}#life .toast .art>*{width:100%;height:100%;top:0}
#life .toast b{display:block;font:700 17px/1.4 var(--title);letter-spacing:.06em;color:var(--brass)}
@keyframes lifeRibbon{from{opacity:0;clip-path:inset(0 50%)}to{clip-path:inset(0)}}@keyframes lifeAway{to{opacity:0;transform:translateY(-9px)}}
/* Loudspeakers. */
#life .air{position:relative;display:flex;align-items:center;gap:12px;max-width:min(680px,100vw);padding:9px 54px;font-size:15.500px;line-height:1.5;background:linear-gradient(90deg,#12141b00,#12141bd9 16% 84%,#12141b00);animation:lifeRibbon .42s var(--in)}#life .air .ic{font-size:22px;color:var(--brass)}#life .air small{display:block;font-size:12px;color:var(--brass)}
/* Where one is expected, under the map. */
#life .guide{position:absolute;left:var(--left);top:calc(var(--top) + var(--map) + 13px);width:min(330px,calc(100vw - 24px));padding:9px 30px 10px 15px;background:linear-gradient(90deg,#12141be0,#12141ba6 55%,#12141b00);box-shadow:inset 2px 0 0 var(--brass);text-shadow:0 1px 3px #000b;animation:lifeIn .4s var(--in)}
@keyframes lifeIn{from{opacity:0;transform:translateX(-20px)}}
#life .guide div{display:grid;grid-template-columns:21px 1fr;column-gap:9px;font-size:15px;line-height:1.4}#life .guide .star{font-size:19px;margin-top:1px}#life .guide small{grid-column:2;font-size:13px;font-weight:500;color:#dcd8cc}
#life .guide button{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:5px 0 0 28px;padding:0 17px 0 9px;border-radius:18px;pointer-events:auto;font-size:14px;color:var(--ink);background:linear-gradient(#fffdf7,#e2dbcb);text-shadow:none}#life .guide button .ic{font-size:17px}#life .guide button:active{transform:scale(.95)}
/* Other voices and passing thoughts: words over the picture, as in a film. */
#life .words{position:absolute;left:50%;bottom:calc(var(--low) + 26px);translate:-50% 0;width:max-content;max-width:min(720px,calc(100vw - 40px));font-size:18px;line-height:1.6;text-align:center;text-wrap:balance;text-shadow:0 0 2px #000,0 0 4px #000,0 1px 3px #000,0 0 14px #000c;animation:lit .25s}#life .words small{display:block;font-size:14px;color:var(--brass)}
body:not([data-scene]) #life .words{bottom:calc(var(--low) + var(--stick) + 26px)}
#life:has(>.say:not([hidden])) .words{bottom:auto;top:18px}
/* The notebook is a full page: its chapters down the side, the leaf beside them. */
#life .book{position:absolute;inset:0;display:grid;grid-template:auto minmax(0,1fr)/214px minmax(0,1fr);padding:var(--top) var(--right) 0 var(--left);background:linear-gradient(#0c0e1399,#0c0e13d9);pointer-events:auto;animation:lit .28s}
#life .book header{grid-column:1/-1;display:flex;align-items:center;gap:12px;padding:0 4px 11px 6px}#life .book header .star{font-size:25px}#life .book h2{margin:0;flex:1;font:700 clamp(20px,2.500vw,28px)/1.2 var(--title);letter-spacing:.1em}
#life .book .tabs{display:flex;flex-direction:column;gap:3px;padding-top:9px;animation:lifeIn .4s var(--in)}
#life .book .tabs button{position:relative;display:flex;align-items:center;gap:13px;min-height:54px;padding:0 14px;font-size:16px;color:var(--mute);text-align:left;transition:color .2s}
#life .book .tabs .ic{font-size:25px}#life .book .tabs button::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#edd3a066,#edd3a000);box-shadow:inset 3px 0 0 var(--brass);opacity:0;transform:scaleX(.6);transform-origin:0;transition:opacity .2s,transform .35s var(--in)}
#life .book .tabs button[aria-pressed=true]{color:var(--snow)}#life .book .tabs button[aria-pressed=true]::before{opacity:1;transform:none}#life .book .tabs button:hover{color:var(--snow)}
#life .book section{min-height:0;overflow:auto;overscroll-behavior:contain;margin-left:18px;padding:6px 10px 60px 26px;border-left:1px solid var(--rule);font-size:15px;font-weight:500;line-height:1.75;scrollbar-width:thin;scrollbar-color:#f6f2e947 #0000}#life .book section>*{animation:rise .4s var(--in) backwards;animation-delay:calc(min(var(--n,0),8)*30ms)}
#life .book section h3{display:flex;align-items:center;gap:10px;margin:22px 0 10px;font:700 18px/1.3 var(--title);letter-spacing:.08em}#life .book section h3:first-child{margin-top:4px}#life .book section h3::before{content:"";width:7px;height:7px;transform:rotate(45deg);background:var(--brass)}#life .book section h3::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--rule),#0000)}
#life .book section p{margin:0 0 5px;max-width:46em}
#life .sums{display:flex;flex-wrap:wrap;gap:8px 34px;margin-bottom:4px;font-size:12.500px;color:var(--mute)}#life .sums b{display:block;font:600 27px/1.2 var(--num);color:var(--snow)}#life .sums span:first-child b{color:var(--brass)}
#life .shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}#life .shelf .card strong{margin-bottom:auto}#life .shelf .card small{padding-bottom:5px}#life .shelf .card strong:last-of-type:not(:has(+small)){margin-bottom:7px}
#life .notes{margin:0;padding:0;list-style:none}#life .notes li{display:flex;gap:11px;padding:9px 3px;border-bottom:1px solid #f6f2e91c}#life .notes li::before{content:"";flex:none;width:5px;height:5px;margin-top:11px;transform:rotate(45deg);box-shadow:0 0 0 1px var(--brass)}
#life .bag{display:grid;grid-template-columns:minmax(0,1fr) min(290px,32%);gap:26px;align-items:start}
#life .picked{--a:#59606f;--b:#a3a9b4;position:sticky;top:4px;display:flex;flex-direction:column;background:linear-gradient(#2d303c,#1b1e26);clip-path:var(--cut);animation:lit .3s}#life .picked::after{content:"";position:absolute;inset:0;border:24px solid #0000;border-image:var(--frame) 24;pointer-events:none}
#life .picked .art{position:relative;display:block;aspect-ratio:1/.8;background:radial-gradient(90% 60% at 50% 104%,#ffffff70,#fff0 70%),linear-gradient(var(--a),var(--b))}#life .picked .art>*{width:auto;height:92%;animation:lifeHop .5s var(--in)}
#life .picked p{margin:0;padding:14px 19px 5px;font-size:14px;line-height:1.65;color:#dcd8cc}#life .picked p b{display:block;margin-bottom:5px;font:700 20px/1.35 var(--title);letter-spacing:.05em;color:var(--snow)}#life .picked .b1{margin:10px 19px 20px}#life .picked p:last-child{padding-bottom:22px}
/* Medals for the towns one has been to. */
#life .medals{display:grid;grid-template-columns:repeat(auto-fill,minmax(134px,1fr));gap:16px 10px}#life .medals div{display:grid;justify-items:center;text-align:center;font-size:12px;line-height:1.5;color:var(--mute)}
#life .medals i{position:relative;display:grid;place-items:center;width:98px;height:98px;margin-bottom:7px;border-radius:50%;font:700 23px/1.1 var(--title);letter-spacing:.04em;color:#f6f2e94d;background:radial-gradient(#1d2029,#12141b);box-shadow:inset 0 0 0 1px #f6f2e938,inset 0 0 0 7px #12141b,inset 0 0 0 8px #f6f2e91f}
#life .medals i .star{position:absolute;inset:0;margin:auto;font-size:90px;opacity:.06}#life .medals b{font-size:14px;color:var(--snow)}
#life .medals .got i{color:#4a3314;text-shadow:0 1px 0 #fff2cf;background:radial-gradient(circle at 34% 26%,#fff3d3,#e3bd7c 42%,#b0813f 78%,#8d6330);box-shadow:0 3px 12px #000a,inset 0 0 0 2px #fff0c9,inset 0 0 0 7px #b98d4b,inset 0 0 0 8px #7d5727}#life .medals .got .star{opacity:.3}
/* A chapter that needs a look at oneself leaves the left of the picture free. */
#life .book.stage{background:linear-gradient(90deg,#0c0e13d9,#0c0e1300 230px,#0c0e1300 calc(100% - 640px),#101219f2 calc(100% - 420px))}#life .book.stage section{justify-self:end;margin:0;width:min(470px,46vw);border:0}
body[data-scene] :is(#corner,#menu,#bar,#pad,#run,#hint,#enter,#lidCard,#elevation,#arrive,#plate:not([data-kind=ride]),#life .guide),body[data-page] :is(.guide,.slips),body[data-menu] .guide{display:none!important}
/* The page switches every touch gesture off for the stick and the view; these lists want it back. */
#life .shop,#life .shop *,#life .book,#life .book *{touch-action:pan-y}#life .shop .tabs,#life .shop .tabs *{touch-action:pan-x!important}#life .goods{overscroll-behavior:contain}
@media(min-width:861px) and (pointer:fine){#life .picks button::after{content:attr(data-n);margin-left:auto;padding:0 7px;border-radius:3px;font:600 13px/19px var(--num);background:#f6f2e926;box-shadow:inset 0 0 0 1px #f6f2e940}#life .picks button:hover::after{background:#17192026}}
@media(max-width:860px) and (min-height:521px){
#life .say{padding:44px 20px calc(var(--low) + 20px)}#life .say p{font-size:17px;min-height:6.800em}#life .say>b{font-size:20px}
#life .picks{left:18px;right:18px;width:auto;bottom:calc(100% - 26px)}#life .picks button{min-height:48px}
#life .shop{inset:auto 0 0;width:auto;max-height:62dvh;padding:10px 14px max(12px,env(safe-area-inset-bottom));clip-path:polygon(16px 0,calc(100% - 16px) 0,100% 16px,100% 100%,0 100%,0 16px);animation:rise .4s var(--in)}#life .shop::before{inset:0 0 auto;width:auto;height:1px;background:linear-gradient(90deg,#edd3a000,var(--brass),#edd3a000);animation:draw .6s var(--in)}
#life .shop h2{font-size:19px}#life .goods{gap:8px;padding:10px 1px}#life .shop footer p{min-height:3.200em;font-size:13px;line-height:1.5;margin-bottom:8px}#life .shop footer p b{font-size:15px}
#life .shop.peek{max-height:50dvh}#life .peek .goods:not(.rows){--cols:4!important;gap:6px}#life .peek .card strong{font-size:12px;line-height:1.25}#life .peek header{min-height:42px}#life .peek .cash{height:28px;font-size:16px}#life .peek footer{padding-top:7px}#life .peek footer p{min-height:2.900em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#life .peek footer p b{display:inline;margin-right:.6em;font-size:13.500px;color:var(--brass)}
#life .slips{top:calc(var(--top) + var(--map) + 34px)}body[data-scene] #life .slips{top:14px}#life .toast{padding:8px 34px 9px}#life .air{padding:8px 26px;font-size:14.500px}
#life .guide{top:calc(var(--top) + var(--map) + 11px)}#life:has(.guide:not([hidden])) .slips{top:calc(var(--top) + var(--map) + 128px)}#life .words{font-size:17px}
#life .book{display:flex;flex-direction:column;padding:var(--top) 0 0}#life .book header{padding:0 14px 8px 16px}#life .book .tabs{flex:none;flex-direction:row;gap:0;padding:0 8px;border-bottom:1px solid var(--rule)}#life .book .tabs button{flex:1;flex-direction:column;justify-content:center;gap:2px;min-height:56px;padding:5px 2px;font-size:12px}#life .book .tabs .ic{font-size:23px}#life .book .tabs button::before{background:linear-gradient(0deg,#edd3a059,#edd3a000);box-shadow:inset 0 -2px 0 var(--brass)}
#life .book section{margin:0;border:0;padding:16px 16px 50px;flex:1}#life .shelf{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}#life .shelf .card strong{font-size:12px}#life .shop .tabs button{padding:4px 8px;font-size:14px}#life .medals{grid-template-columns:repeat(3,1fr)}#life .medals i{width:86px;height:86px;font-size:20px}#life .bag{display:block}#life .picked{top:auto;bottom:-50px;flex-direction:row;align-items:center;gap:0;margin:16px -8px 0;box-shadow:0 -12px 26px #0c0e13}#life .picked .art{flex:none;width:92px;align-self:stretch;aspect-ratio:auto;min-height:88px}#life .picked p,#life .picked p:last-child{flex:1;padding:11px 10px 11px 13px;font-size:12.500px;line-height:1.5}#life .picked p b{font-size:16px;margin-bottom:2px}#life .picked .b1{margin:0 14px 0 0;padding-right:17px;min-height:42px;font-size:15px}
#life .book.stage{background:linear-gradient(#0c0e13e0,#0c0e13b3 104px,#0c0e1300 150px)}#life .book.stage section{position:absolute;left:0;right:0;bottom:0;width:auto;height:47dvh;background:linear-gradient(#1c1f28f5,#101219);clip-path:polygon(16px 0,calc(100% - 16px) 0,100% 16px,100% 100%,0 100%,0 16px)}}
@media(max-height:520px){#life{--sheet:min(430px,51vw)}
#life .say{padding:30px 24px calc(var(--low) + 6px)}#life .say>b{font-size:18px}#life .say>small{display:none}#life .say p{margin-top:3px;font-size:16px;min-height:3.400em;line-height:1.6}#life .say u{bottom:2px}
#life .picks{gap:5px;bottom:calc(100% - 14px);width:min(290px,34vw)}#life .picks button{min-height:42px;font-size:14px;padding:3px 13px 3px 4px}#life .picks button .ic{width:31px;height:31px;padding:7px}
#life .shop{padding-top:6px;padding-bottom:9px;padding-left:15px}#life .shop header{min-height:40px}#life .shop h2{font-size:17px}#life .shop header>.star{display:none}#life .shop header small{font-size:11.500px}#life .cash{height:27px;font-size:16px}#life .shop .tabs{margin-top:0}#life .shop .tabs button{min-height:38px;font-size:14px}#life .goods{gap:7px;padding:9px 2px}#life .card strong{font-size:12px}
#life .shop footer{display:flex;align-items:center;gap:10px;padding-top:7px}#life .shop footer p{flex:1;margin:0;min-height:0;font-size:12px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}#life .shop footer p b{font-size:13px;display:inline;margin-right:.5em}#life .shop footer div{flex:none;gap:7px}#life .shop footer button{min-height:40px;font-size:14px;padding:0 15px 0 6px!important}#life .shop footer button:not(:has(svg)){padding:0 15px!important}#life .shop footer .ic{width:26px;height:26px}
#life .slips{top:9%}#life .guide{width:290px;padding:6px 24px 7px 12px;top:calc(var(--top) + var(--map) + 8px)}#life .guide div{font-size:13.500px}#life .guide small{font-size:12px}#life .guide button{min-height:32px;margin-top:3px;font-size:13px}
#life .book{grid-template-columns:74px minmax(0,1fr)}#life .book header{padding-bottom:5px}#life .book .tabs{gap:0;padding-top:0;overflow:auto;scrollbar-width:none}#life .book .tabs button{flex-direction:column;justify-content:center;gap:1px;min-height:52px;padding:0;font-size:11px;text-align:center}#life .book .tabs .ic{font-size:21px}#life .book section{margin-left:8px;padding-left:16px}
#life .book.stage{background:linear-gradient(90deg,#0c0e13d9,#0c0e1300 110px,#0c0e1300 calc(100% - 560px),#101219f5 calc(100% - 420px))}#life .book.stage section{width:min(400px,50vw)}#life .book.stage .shelf{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}#life .bag{gap:16px;grid-template-columns:minmax(0,1fr) 210px}#life .picked .art{aspect-ratio:1/.52}#life .picked p{padding:8px 13px 3px;font-size:12px;line-height:1.5}#life .picked p b{font-size:16px;margin-bottom:2px}#life .picked .b1{margin:5px 13px 13px;min-height:38px;font-size:14px}}
#life:has(>.shop:not([hidden])) .slips{right:var(--sheet)}
@media(max-width:860px) and (min-height:521px){#life:has(>.shop:not([hidden])) .slips{right:0}}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const mark = name => { const t = document.createElement('template'); t.innerHTML = name === 'star' ? STAR : icon(name); return t.content.firstChild; };
/** How dear a thing is, in five colours. */
const tier = price => price === undefined ? 1 : price < 400 ? 1 : price < 900 ? 2 : price < 2600 ? 3 : price < 8000 ? 4 : 5;

/** `page(name)` lays a still of the street under a full page; null takes it away again. */
export function createLifeUI({foley, purse, page = () => {}, stage = () => {}, speaks = () => {}}) {
  document.head.append(el('style', {textContent: css}));
  const root = el('div', {id: 'life'}), say = el('div', {className: 'say', hidden: true}), shop = el('div', {className: 'shop', hidden: true}), toast = el('div', {className: 'toast', hidden: true}), book = el('div', {className: 'book', hidden: true}), dark = el('div', {className: 'fade'}), caption = el('div', {className: 'words', hidden: true}), slips = el('div', {className: 'slips'});
  say.setAttribute('role', 'dialog'); shop.setAttribute('role', 'dialog'); toast.setAttribute('role', 'status'); caption.setAttribute('role', 'status');
  root.append(dark, slips, caption, say, shop, book); slips.append(toast); document.body.append(root);
  for (const box of [say, shop, book]) for (const kind of ['pointerdown', 'wheel']) box.addEventListener(kind, e => e.stopPropagation());
  let step = null, close = null, toastTimer, captionTimer, offers = 0;

  /** The picture of a thing: its photograph, or else the swatch, canvas or glyph that came with it. */
  function art(it) {
    const own = it.art, box = el('span', {className: 'art'});
    const seen = picture(it.pic ?? it.id) ?? (typeof own === 'string' ? el('i', {className: 'dot'}) : own) ?? mark(it.glyph ?? 'buy');
    if (typeof own === 'string' && seen.className === 'dot') seen.style.background = own;
    box.append(seen); return box;
  }
  /** One card on a shelf. Also used by the pages of the notebook. */
  function card(it, n = 0, row = false) {
    const price = it.owned !== undefined ? null : it.price !== undefined ? el('em', {}, mark('coins'), yen(it.price)) : null;
    const tag = it.owned || it.mark, now = /中$|いま|今の/.test(tag ?? '');
    const words = [el('strong', {textContent: it.name}), it.sub ? el('small', {textContent: it.sub}) : null];
    const b = el('button', {className: `card t${tier(it.price)}${it.off ? ' poor' : ''}`}, row && it.badge ? el('span', {className: 'art', textContent: it.badge}) : art(it), ...(row ? [el('span', {}, ...words)] : words), price, tag ? el('sup', {textContent: tag, className: now ? 'now' : it.tone ?? ''}) : null, it.count > 1 ? el('s', {textContent: '×' + it.count}) : null);
    if (it.tone && !tag) b.append(el('sup', {textContent: it.tone === 'hot' ? 'ホット' : 'コールド', className: it.tone}));
    b.style.setProperty('--n', n); b.type = 'button'; return b;
  }

  /** Lines one after another, then an optional choice. Resolves to the choice's index. */
  function talk({name, role = '', lines, choices}) {
    return new Promise(done => {
      const text = el('p'), more = el('u', {}, mark('star'));
      say.replaceChildren(...(name ? [el('b', {textContent: name})] : []), ...(name && role ? [el('small', {textContent: role})] : []), text, more); say.hidden = !name && !lines.length;
      let k = 0, shown = 0, timer; offers = choices?.length ?? 0; // The camera leaves room for the answers from the start.
      const finish = r => { clearInterval(timer); speaks('', ''); say.hidden = true; step = null; done(r); };
      const offer = () => {
        const list = el('div', {className: 'picks'}, ...choices.map((c, n) => { const g = glyphFor(c), b = el('button', {onclick: e => { e.stopPropagation(); foley.press(); finish(n); }}, mark(g === 'hand' ? 'talk' : g), c); b.dataset.n = n + 1; b.style.setProperty('--n', n); return b; }));
        more.hidden = true; say.append(list);
        step = code => { const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]; if (n && n <= choices.length) list.children[n - 1].click(); if (code === 'Escape') finish(choices.length - 1); };
        if (matchMedia('(pointer:fine)').matches) list.firstChild?.focus({preventScroll: true});
      };
      // The words still to come are there already, unseen, so that nothing moves while they are written.
      const put = (line, n) => text.replaceChildren(line.slice(0, n), n < line.length ? el('span', {textContent: line.slice(n)}) : '');
      const whole = () => { clearInterval(timer); shown = lines[k].length; put(lines[k], shown); if (k === lines.length - 1 && choices) offer(); else more.hidden = false; };
      const write = () => {
        shown = 0; more.hidden = true; clearInterval(timer); put(lines[k], 0); speaks(name, lines[k]);
        timer = setInterval(() => { shown += 1; if (shown >= lines[k].length) whole(); else put(lines[k], shown); }, 26);
      };
      const next = () => {
        if (shown < lines[k].length) return whole();
        if (k === lines.length - 1) { if (!choices) finish(0); return; }
        k++; write();
      };
      step = code => { if (['KeyE', 'Enter', 'Space', 'Escape'].includes(code)) next(); };
      say.onclick = () => { if (!say.querySelector('.picks')) next(); };
      if (lines.length) write(); else { say.hidden = false; offer(); }
    });
  }

  /** A counter. items: [{id, name, sub, price, art (canvas or colour), pic, badge, mark, tone, owned, off}]. `choose(item)` may keep it open by returning true. */
  function counter({title, sub = '', tabs, cols = 3, rows = false, leave = 'やめる', hint = '', act, choose, preview, peek = false}) {
    return new Promise(done => {
      shop.classList.toggle('peek', peek); foley.slide?.();
      const cash = el('span', {className: 'cash'}), grid = el('div', {className: 'goods' + (rows ? ' rows' : '')}), foot = el('p', {textContent: hint}), go = el('button', {className: 'b1', hidden: true}), bar = el('div', {className: 'tabs', hidden: tabs.length < 2});
      grid.style.setProperty('--cols', rows ? 1 : cols);
      const money = () => { cash.replaceChildren(mark('coins'), yen(purse.data.money)); };
      const shut = r => { shop.hidden = true; step = close = null; done(r); };
      let tab = 0, picked = null;
      /** What the lit button would do now with what is picked. */
      const offer = () => { const word = act?.(picked) ?? '', short = Boolean(picked.off); go.hidden = !word && !short; go.disabled = short; go.replaceChildren(mark(short ? 'coins' : /買|注文|払|切って|染め/.test(word) ? 'buy' : 'check'), short ? 'お金が足りない' : word); };
      const fill = () => {
        const items = tabs[tab].items();
        [...bar.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === tab)));
        grid.replaceChildren(...items.map((it, n) => {
          const b = card(it, n, rows);
          b.setAttribute('aria-pressed', String(picked?.id === it.id)); if (picked?.id === it.id) picked = it;
          b.onclick = () => {
            foley.press();
            if (!act) return it.off ? undefined : pick(it);
            picked = it; preview?.(it); foot.replaceChildren(el('b', {textContent: it.name}), it.about ?? ''); offer();
            [...grid.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
          };
          return b;
        }));
      };
      async function pick(it) { const stay = await choose(it); money(); if (stay) { const top = grid.scrollTop; fill(); grid.scrollTop = top; if (act && picked) offer(); } else shut(it.id); }
      go.onclick = () => picked && !picked.off && pick(picked);
      bar.replaceChildren(...tabs.map((t, k) => el('button', {textContent: t.name, onclick: () => { tab = k; picked = null; go.hidden = true; foot.textContent = t.hint ?? hint; foley.press(); fill(); grid.scrollTop = 0; }})));
      shop.replaceChildren(el('header', {}, mark('star'), el('div', {}, el('h2', {textContent: title}), el('small', {textContent: sub})), cash), bar, grid, el('footer', {}, foot, el('div', {}, el('button', {className: 'b2', onclick: () => { foley.slide?.(true); shut(null); }}, leave), go)));
      shop.hidden = false; money(); fill();
      close = () => shut(null);
      step = code => { if (code === 'Escape') shut(null); if (code === 'Enter' && !go.hidden) go.click(); };
    });
  }

  /** A line about what has just happened; `pic` shows the thing itself. */
  function flash(title, line = '', pic = '') {
    const seen = pic && picture(pic); toast.hidden = true; toast.classList.remove('off');
    toast.replaceChildren(seen ? el('span', {className: 'art'}, seen) : mark('star'), el('span', {}, el('b', {textContent: title}), line)); void toast.offsetWidth; toast.hidden = false; // Every ribbon is drawn anew.
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.classList.add('off'); toastTimer = setTimeout(() => { toast.hidden = true; }, 290); }, 3300);
  }
  /** An announcement or a passing thought that asks for no answer. */
  function voice(line, who = '', time = 5200) {
    // Loudspeakers are heard from above, people speak in subtitles.
    const air = /放送|案内|アナウンス/.test(who); caption.className = air ? 'air' : 'words'; if (caption.parentNode !== (air ? slips : root)) (air ? slips : root).append(caption);
    const said = [who ? el('small', {textContent: who}) : '', line];
    caption.hidden = true; caption.replaceChildren(...(air ? [mark('speaker'), el('span', {}, ...said)] : said)); void caption.offsetWidth; caption.hidden = false;
    clearTimeout(captionTimer); captionTimer = setTimeout(() => { caption.hidden = true; }, time);
  }
  const wait = ms => new Promise(f => setTimeout(f, ms));
  async function fade(on) { dark.classList.toggle('on', on); await wait(380); }

  /** A note that stays while there is somewhere to be, with one way of getting there. */
  const sign = el('div', {className: 'guide', hidden: true}), text = el('div'), go = el('button'); sign.append(text, go); root.append(sign);
  go.addEventListener('pointerdown', e => e.stopPropagation());
  let shownGuide = '';
  function guide(head, line = '', label = '', act = null) {
    const key = head ? [head, line, label].join('|') : '';
    go.onclick = act; if (key === shownGuide) return; shownGuide = key;
    sign.hidden = !head; if (!head) return;
    text.replaceChildren(mark('star'), el('span', {textContent: head}), el('small', {textContent: line})); go.replaceChildren(mark('pin'), label); go.hidden = !label;
  }
  /** pages: [{name, glyph, draw(section), stage}], opened at the one called `first`. */
  function openBook(pages, first) {
    if (!book.hidden) { close?.(); return; }
    foley.slide?.();
    const body = el('section'), title = el('h2'), bar = el('div', {className: 'tabs'});
    const shut = () => { if (book.hidden) return; book.hidden = true; step = close = null; stage(false); page(null); foley.slide?.(true); };
    const show = k => {
      const p = pages[k]; [...bar.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === k))); title.textContent = p.name;
      book.classList.toggle('stage', Boolean(p.stage)); stage(Boolean(p.stage)); page(p.stage ? 'stage' : 'book');
      body.replaceChildren(); p.draw(body); [...body.children].forEach((c, n) => c.style.setProperty('--n', n)); body.scrollTop = 0;
    };
    bar.append(...pages.map((p, k) => el('button', {onclick: () => { foley.press(); show(k); }}, mark(p.glyph ?? 'note'), p.name)));
    const off = el('button', {className: 'shut', onclick: shut}, mark('close')); off.setAttribute('aria-label', 'とじる');
    book.replaceChildren(el('header', {}, mark('star'), title, off), bar, body); book.hidden = false; show(Math.max(0, pages.findIndex(p => p.name === first))); close = shut;
    step = code => { if (code === 'Escape' || code === 'KeyP') shut(); };
  }
  /** The part of a W×H screen that neither a panel nor the title lies over, for the camera. Null with nothing open. */
  function clear(W, H) {
    const menu = document.getElementById('menu'), staged = !book.hidden && book.classList.contains('stage');
    const box = !shop.hidden ? shop : !say.hidden ? say : staged ? book.lastChild : menu && !menu.hidden ? menu : null; if (!box) return null;
    const r = box.getBoundingClientRect(), tall = W <= 860 && H > 520, title = document.getElementById('plate')?.getBoundingClientRect();
    // Words and sheets across the bottom leave the top; a panel at one side leaves the other. On an upright phone the answers stand above the words.
    const free = box === say ? {l: 0, r: W, t: title?.height && tall ? title.bottom : 0, b: r.top + (tall ? 34 - offers * 57 : 26)}
      : r.width > W * .7 ? {l: 0, r: W, t: staged ? book.children[1].getBoundingClientRect().bottom : tall && title?.height ? title.bottom : 0, b: r.top}
      : {l: staged ? book.children[1].getBoundingClientRect().right : 0, r: r.left + (box === shop ? 0 : 26), t: 0, b: H};
    return free.r - free.l > 80 && free.b - free.t > 80 ? free : null;
  }
  return {
    root, el, mark, card, art, tier, talk, counter, flash, voice, guide, fade, wait, openBook, clear,
    hush() { caption.hidden = true; },
    get telling() { return !toast.hidden; },
    get busy() { return !say.hidden || !shop.hidden || !book.hidden; },
    key(code) { step?.(code); }, shut() { close?.(); }
  };
}

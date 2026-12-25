// The twelve expresses out of Neo Sapporo: where they go, what they are called and how they
// are painted and furnished. Three share each track and take turns.
const L = (id, town, en, track, name, reading, km, minutes, fare, nose, look, words) => Object.freeze({id, town, en, track, name, reading, km, minutes, fare, nose, look, words, dest: town, bodyColor: '#' + look.base.toString(16).padStart(6, '0'), glowColor: '#' + look.glow.toString(16).padStart(6, '0')});
/** What stays the same for a track: carriages, speed in m/s and seconds at the platform. */
export const TRACKS = Object.freeze([{cars: 6, speed: 95, dwell: 11}, {cars: 5, speed: 86, dwell: 10}, {cars: 7, speed: 110, dwell: 12}, {cars: 4, speed: 74, dwell: 9}].map(Object.freeze));
export const LINES = Object.freeze([
  L('kushiro', '釧路', 'KUSHIRO', 0, '霧の幣舞', 'きりのぬさまい', 349, 96, 4900, 'stream', {base: 0xe9ecec, band: 0x3f6470, accent: 0xe58a4a, glow: 0xffa45a, style: 5, seat: [0x35525e, 0xe3a878], weave: 1, wood: 0x9a7a5c, dado: 0x6e5a48, runner: 0x2f4650}, '夕日と霧、湿原の丹頂'),
  L('nemuro', '根室', 'NEMURO', 0, '朝いちばん', 'あさいちばん', 484, 128, 6200, 'wedge', {base: 0xf5f0e4, band: 0x24406a, accent: 0xe8402f, glow: 0xff6a4a, style: 3, seat: [0x27406a, 0xf0c070], weave: 4, wood: 0xb08a5e, dado: 0x7d5a3c, runner: 0x2a3a5c}, '日本でいちばん早い朝日'),
  L('tomakomai', '苫小牧', 'TOMAKOMAI', 0, '樽前シーガル', 'たるまえ シーガル', 71, 24, 1500, 'cyber', {base: 0xf2f4f5, band: 0x1f5f8a, accent: 0xe9b43c, glow: 0x5ad0ff, style: 7, seat: [0x2a5a7c, 0xe9e2cc], weave: 2, wood: 0xc0a47e, dado: 0x8d7a62, runner: 0x24506e}, '港のクレーンと、湖の白鳥'),
  L('otaru', '小樽', 'OTARU', 1, '硝子の運河', 'がらすのうんが', 34, 18, 900, 'stream', {base: 0x24364a, band: 0x8a4a34, accent: 0xe6c98a, glow: 0xffd28a, style: 1, seat: [0x5c2f2a, 0xe0c08a], weave: 0, wood: 0x7a4a30, dado: 0x5a3422, runner: 0x4a2622}, '石造りの倉庫とガス灯'),
  L('niseko', 'ニセコ', 'NISEKO', 1, 'パウダーノヴァ', 'パウダー ノヴァ', 93, 42, 2200, 'wedge', {base: 0xf6f8fa, band: 0x6ab4d8, accent: 0xff5f8a, glow: 0x7ae8ff, style: 3, seat: [0x3f7fa4, 0xf4f6f8], weave: 0, wood: 0xcbb28e, dado: 0xa88a66, runner: 0x35607c}, '羊蹄山と、世界一軽い雪'),
  L('rusutsu', '留寿都', 'RUSUTSU', 1, 'メリーゴーラウンド', 'メリーゴーラウンド', 78, 38, 2000, 'cyber', {base: 0xf7efe2, band: 0xc83f5a, accent: 0xf0b83a, glow: 0xff7ab0, style: 6, seat: [0xa63a50, 0xf5dfa8], weave: 2, wood: 0xc89a62, dado: 0x9a5a48, runner: 0x7a2f40}, '観覧車とジェットコースター'),
  L('wakkanai', '稚内', 'WAKKANAI', 2, '最北の灯', 'さいほくのともしび', 396, 108, 5400, 'wedge', {base: 0x1b2c48, band: 0xe8ecef, accent: 0x5ac8e8, glow: 0x62f0ff, style: 0, seat: [0x23405f, 0xb8d4e0], weave: 4, wood: 0x8a6f55, dado: 0x5a4a3e, runner: 0x1f3550}, '宗谷岬と、利尻富士の影'),
  L('asahikawa', '旭川', 'ASAHIKAWA', 2, 'ペンギンステップ', 'ペンギン ステップ', 137, 46, 2600, 'stream', {base: 0xf4f5f3, band: 0x23262c, accent: 0xf0a02c, glow: 0xffc04a, style: 2, seat: [0x2c3038, 0xf0c46a], weave: 5, wood: 0xb58a58, dado: 0x7c5a3a, runner: 0x33363e}, '木の大駅舎と、ペンギンの散歩'),
  L('obihiro', '帯広', 'OBIHIRO', 2, '十勝スケッチ', 'とかち スケッチ', 220, 68, 3600, 'cyber', {base: 0xefe9d6, band: 0x4f7a45, accent: 0xe4b53c, glow: 0xb8f07a, style: 2, seat: [0x4d6f40, 0xeadfae], weave: 3, wood: 0xc49c66, dado: 0x8c6a42, runner: 0x3f5a36}, '防風林と、花の庭'),
  L('hakodate', '函館', 'HAKODATE', 3, '坂の灯り', 'さかのあかり', 318, 92, 4800, 'stream', {base: 0x3a2230, band: 0xefe3cc, accent: 0xe8b04a, glow: 0xffc46a, style: 1, seat: [0x5a2438, 0xe9c98a], weave: 6, wood: 0x6f4630, dado: 0x4e2f22, runner: 0x451d2c}, '八幡坂と、宝石箱の夜景'),
  L('muroran', '室蘭', 'MURORAN', 3, '工場夜想曲', 'こうじょう やそうきょく', 136, 52, 2500, 'cyber', {base: 0x2b3038, band: 0x59626e, accent: 0xff8a3a, glow: 0xffa13a, style: 4, seat: [0x3a424e, 0xe8904a], weave: 4, wood: 0x6a5a4c, dado: 0x3f3a36, runner: 0x2c323a}, '白鳥の橋と、眠らない工場'),
  L('toya', '洞爺湖', 'TOYA', 3, '湖上の花火', 'こじょうのはなび', 152, 58, 2900, 'wedge', {base: 0xe6eef2, band: 0x2f5f96, accent: 0xe85a8a, glow: 0xff8ad0, style: 5, seat: [0x2f5a88, 0xf0c8d8], weave: 0, wood: 0xa98a68, dado: 0x7a6450, runner: 0x284a70}, '火山のふところの、まるい湖')
]);
export const lineOf = id => LINES.find(l => l.id === id);
export const linesOn = track => LINES.filter(l => l.track === track).sort((a, b) => Number(b.id === 'wakkanai') - Number(a.id === 'wakkanai'));
/** The timetable entry a line puts on its track. */
export const serviceOf = line => ({name: line.name, dest: line.dest, ...TRACKS[line.track], nose: line.nose, bodyColor: line.bodyColor, glowColor: line.glowColor});
/** Lines sharing the track of a train called `name`, or null for a train somebody has edited. */
export const sharing = (track, name) => { const all = linesOn(track); return all.some(l => l.name === name) ? all : null; };

// Written by art/goods_sheet.py: what lies where on the sheets of pictures of everything that
// is sold. A sheet is fetched when the first thing on it is shown.
const SHEETS = {
  drinks: 'can.apple can.cider can.cocoa can.coffee can.corn can.corntea can.guarana can.haskap can.melon can.milk can.shiruko can.tea',
  food: 'cafe.blend cafe.cake cafe.milk don.jin don.kaisen don.omu meal.lunch meal.napo meal.omu meal.parfait meal.pudding meal.soda men.curry men.miso men.shio men.shoyu mk.apple mk.cheese mk.ikura pan.azuki pan.corn pan.zangi sw.butter sw.haskap sw.ice',
  boxes: 'eki.asahikawa eki.hakodate eki.kushiro eki.muroran eki.nemuro eki.niseko eki.obihiro eki.otaru eki.rusutsu eki.tea eki.tomakomai eki.toya eki.wakkanai',
  things: 'badge bk.map bk.photo bk.poem fl.lav fl.lila gd.candle gd.cup gd.pen gf.bear gf.shima gf.snow mitten parcel postcard',
  beauty: 'cheeks:anzu cheeks:momo cheeks:yuki eyes:forest eyes:honey eyes:sea eyes:violet hair:cocoa hair:night hair:rose hair:snow hair:wheat lids:aurora lids:cocoa lids:neon lids:sakura lips:asayake lips:haskap lips:lilac lips:ringo lips:suzuran',
  clothes: 'aran.0 aran.1 aran.2 blazer.0 blazer.1 blazer.2 breeze.0 breeze.1 breeze.2 cardi.0 cardi.1 cardi.2 cyber.0 cyber.1 down.0 down.1 down.2 duffle.0 duffle.1 duffle.2 nekopa.0 nekopa.1 nekopa.2 neon.0 neon.1 neon.2 trench.0 trench.1 trench.2 uniform',
  small: 'beret.0 beret.1 beret.2 phones.0 phones.1 phones.2 scarf.0 scarf.1 scarf.2 specs.0 specs.1 tote.0 tote.1',
  cuts: 'cut:blunt cut:buns cut:long cut:natural cut:pony cut:short cut:twin'
};
const at = new Map();
for (const [kind, ids] of Object.entries(SHEETS)) {
  const list = ids.split(' '), cols = Math.min(8, list.length), rows = Math.ceil(list.length / cols);
  list.forEach((id, k) => at.set(id, [kind, k % cols, Math.floor(k / cols), cols, rows]));
}
/** The picture of a thing as a square element, or null when there is none. */
export function picture(id) {
  const spot = at.get(id); if (!spot) return null;
  const [kind, x, y, cols, rows] = spot, i = document.createElement('i'); i.className = /clothes|small|cuts/.test(kind) ? 'pic worn' : 'pic';
  Object.assign(i.style, {aspectRatio: 1, backgroundImage: `url(${new URL(`./assets/ui/goods-${kind}.webp`, import.meta.url).href})`, backgroundSize: `${cols * 100}% ${rows * 100}%`, backgroundPosition: `${cols > 1 ? x / (cols - 1) * 100 : 0}% ${rows > 1 ? y / (rows - 1) * 100 : 0}%`});
  return i;
}

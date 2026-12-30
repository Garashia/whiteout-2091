// What the barber can cut. The styles themselves are modelled in art/figure/hair.py, one small file each (assets/worn/cut-*.glb).
/** [id, name, price, about] */
export const STYLES = Object.freeze([
  ['natural', 'いつもの髪型', 0, '肩の下までのレイヤー。毛先と内側はライラック。いつでも戻せる。'],
  ['blunt', 'ぱっつんボブ', 2800, '前髪も毛先も、まっすぐそろえる。'],
  ['short', 'ショート', 3200, 'えり足がすっきり。首もとが少し寒い。'],
  ['long', 'ロング', 6800, 'エクステを足して、背中まで届く髪に。'],
  ['pony', 'ポニーテール', 2400, '高い位置でひとつに結ぶ。'],
  ['twin', 'ツインテール', 2600, '左右で結ぶ。歩くと少し得意な気分。'],
  ['buns', 'おだんご', 2600, '左右にまるくまとめる。']
]);

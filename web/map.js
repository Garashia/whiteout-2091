// Sapporo 2091 1:1 Human Life-Size Asymmetric Urban Masterplan
// 1 world unit = 1.0 meter (player eye height = 1.72m).
// Real Sapporo 1-chome pitch: ~109m plot + ~20-36m avenue -> CELL = 120m
// Roadway = 18m (4 lanes, ±9.0m from grid line), Sidewalks = 7.5m on each side (9.0m..16.5m),
// Buildable block plot = 87m x 87m (local -43.5m .. +43.5m around cell center).
import {lineCell} from './viaduct.js';
import {clamp, overlaps} from './engine.js';
import {fillBlock, exposeFronts, entranceOf, payStation} from './infill.js';
import {groundCode} from './paving-plan.js';
import {BARBER} from './barber-plan.js';

export const CELL = 120;
export const ROAD_HALF = 9.0;       // 18.0m 4-lane asphalt carriageway
export const SIDEWALK_OUTER = 16.5; // 7.5m pedestrian sidewalk on each side (9.0m .. 16.5m)
export const PLOT_HALF = 43.5;      // 87.0m x 87.0m buildable block interior
export const HALF_GRID = 24;
export const MAP_SIZE = 64;         // DataTexture index: i + 32, j + 32

export const STYLE = Object.freeze({
  CYBER_CYAN: 0,     // Cyber commercial office/retail tower
  CYBER_MAGENTA: 1,  // Susukino multi-tenant entertainment building
  GLASS_CURTAIN: 2,  // Sleek glass curtain-wall skyscraper
  JR_MONOLITH: 3,    // Vertical-louvered mega-skyscraper
  NEO_ARCOLOGY: 4,   // 2091 futuristic diagonal-braced megastructure
  MEIJI_BRICK: 5,    // Meiji red-brick heritage architecture
  TAISHO_STONE: 6,   // Taisho Neo-Renaissance stone/clapboard architecture
  STATION_TECH: 7    // Superconducting Maglev station & viaduct cladding
});

export const STYLE_NAMES = Object.freeze([
  'サイバー商業ビル',
  '薄野ネオン雑居ビル',
  'ガラスカーテンウォール超高層',
  '縦ルーバー超高層モノリス',
  '2091近未来アーコロジー',
  '明治赤煉瓦建築',
  '大正ネオルネサンス石造建築',
  '超電導駅・軌道構造物'
]);

export const ZONE = Object.freeze({
  STREET: 0,
  AKAPLA: 1,
  ODORI: 2,
  CANAL: 3,
  STATION: 4,
  ARCADE: 5,
  PIT: 6,
  FOREST: 7
});

export const SEASONS = Object.freeze([
  {
    id: 'winter', label: '冬', sub: 'WHITEOUT', tempNight: '−12°C', tempDay: '−6°C',
    foliageA: 0x223d58, foliageB: 0xdff0ff, deciduousA: 0x4b5c78, deciduousB: 0xe6f4ff,
    parkGround: [0.76, 0.85, 0.96], curbSnow: 1.0, mtnSnow: 0.95,
    particleColor: 0xf2fbff, particleDay: 0xffffff, particleSize: 0.085, fallSpeed: 4.2, windSpeed: 2.5
  },
  {
    id: 'spring', label: '春', sub: 'SAKURA / LILAC', tempNight: '+7°C', tempDay: '+14°C',
    foliageA: 0x3b5f48, foliageB: 0x5d7f58, deciduousA: 0xe6b3c1, deciduousB: 0xf1d5da,
    parkGround: [0.37, 0.42, 0.42], curbSnow: 0.0, mtnSnow: 0.58,
    particleColor: 0xffb7d9, particleDay: 0xffcce6, particleSize: 0.095, fallSpeed: 1.8, windSpeed: 2.9
  },
  {
    id: 'summer', label: '夏', sub: 'EMERALD SOLSTICE', tempNight: '+19°C', tempDay: '+26°C',
    foliageA: 0x2d5140, foliageB: 0x456b4a, deciduousA: 0x55763a, deciduousB: 0x6f8c48,
    parkGround: [0.32, 0.38, 0.36], curbSnow: 0.0, mtnSnow: 0.12,
    particleColor: 0x7effd4, particleDay: 0xd8fff0, particleSize: 0.07, fallSpeed: -0.5, windSpeed: 1.0
  },
  {
    id: 'autumn', label: '秋', sub: 'GOLDEN GINKGO', tempNight: '+5°C', tempDay: '+11°C',
    foliageA: 0x2c4f45, foliageB: 0x7a6539, deciduousA: 0xc8963c, deciduousB: 0xb2522f,
    parkGround: [0.47, 0.40, 0.38], curbSnow: 0.0, mtnSnow: 0.45,
    particleColor: 0xffb84a, particleDay: 0xffe07d, particleSize: 0.095, fallSpeed: 2.3, windSpeed: 2.6
  }
]);

// Fog densities scaled for true 1:1 120m blocks so 1.5km vistas down Ekimae-dori & Odori stay crisp
export const TIMES = Object.freeze([
  {
    id: 'night', label: '夜', sub: '23:40',
    sky: 0x091128, fog: 0x152246, fogDensity: 0.0024,
    horizon: 0x274178, sunDir: [0.18, 0.38, -0.91], sunColor: 0xffdfc8,
    ambient: 0.36, sunIntensity: 0.28, emissiveBoost: 1.0, reflectionBoost: 1.0, treeLed: 1.0
  },
  {
    id: 'morning', label: '朝', sub: '06:45',
    sky: 0x8cb9e2, fog: 0xb9cfe0, fogDensity: 0.0015,
    horizon: 0xffe3c4, sunDir: [0.66, 0.54, 0.52], sunColor: 0xffecd0,
    ambient: 0.86, sunIntensity: 0.98, emissiveBoost: 0.26, reflectionBoost: 0.68, treeLed: 0.08
  }
]);

// Curated 1:1 Life-Size Destinations across Sapporo 2091
export const PLACES = Object.freeze([
  {name: 'ネオ札幌超電導駅', label: 'ネオ札幌駅 南口', mark: '駅', sub: '南口広場・歩道チカホ入口', i: 0, j: -5, x: -12.7, y: 0, z: -541.8, yaw: 0.05, pitch: 0.085, tag: '駅・近未来'},
  {id:'akarenga', name: '赤れんが庁舎・北3条広場', label: '赤れんが庁舎', mark: '館', sub: '東門から池の間を抜けて中央階段へ', i: -4, j: -3, x: -395, y: 0, z: -300, yaw: 1.57, pitch: 0.09, tag: '明治建築'},
  {name: '札幌駅前通・量子コア', label: '再開発ピット', mark: '工', sub: '82m再開発メガピット・高層群', i: 1, j: -5, x: 112, y: 0, z: -492, yaw: -0.62, pitch: -0.06, tag: '近未来・ガラス'},
  {id:'odori', name: '大通公園・西2丁目', label: '壁泉', mark: '園', sub: '壁泉から西12丁目のバラ園へ', i: 0, j: 0, x: 76, y: 0, z: 60, yaw: 1.57, pitch: 0.12, tag: '公園・展望'},
  {id:'clock', name: '札幌市時計台・旧演武場', label: '時計台', mark: '館', sub: '西玄関から木階段で2階の演武場へ', i: 1, j: -2, x: 130, y: 0, z: -180, yaw: -1.57, pitch: .32, tag: '明治・ガラス'},
  {name: '創成イースト赤煉瓦工廠', label: '量子ビヤホール', mark: '館', sub: '開拓赤煉瓦の醸造所・56m煙突', i: 5, j: -4, x: 602, y: 0, z: -420, yaw: -1.57, pitch: 0.14, tag: '明治・近未来'},
  {name: '駅北口・北大イチョウ並木', label: '総合博物館前', mark: '学', sub: '大正博物堂・バイオ樹海', i: -4, j: -9, x: -490, y: 0, z: -1020, yaw: 1.57, pitch: 0.08, tag: '大正・並木'},
  {id:'tanuki', name:'狸小路・3丁目', label: '狸小路 3丁目', mark: '商', sub:'駅前通をまたぐ天蓋と7丁目の切妻', i:-1,j:2,x:-82,y:0,z:300,yaw:-1.57,pitch:.12,tag:'商店街'},
  {id:'susukino', name:'すすきの・南4条交差点', label: 'すすきの交差点', mark: '街', sub:'南西角の階段を上り、立体広場へ', i:-1,j:2,x:-13,y:0,z:346,yaw:2.57,pitch:.26,tag:'駅前通'},
  {name: '豊平大正公会堂', label: '大正公会堂', mark: '館', sub: '幅56m双塔ネオルネサンス殿堂', i: -3, j: 5, x: -300, y: 0, z: 608, yaw: 3.14, pitch: 0.12, tag: '大正建築'},
  {name: '創成川サイバー運河', label: '創成川 水辺', mark: '水', sub: '幅36mネオン護岸・4線高架橋', i: 2, j: -1, x: 256, y: 0, z: -60, yaw: 0.14, pitch: 0.09, tag: '運河・高架'},
  {id:'marukita', name:'丸北百貨店 正面玄関', label:'丸北百貨店', mark:'百', sub:'コスメと服。1Fは化粧品、2Fは服と試着室', i:0, j:2, x:56, y:0, z:229, yaw:0, pitch:.16, tag:'百貨店'},
]);

function hash2(i, j, salt = 0) {
  let n = Math.imul(i + 317, 374761393) ^ Math.imul(j - 541, 668265263) ^ Math.imul(salt + 19, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function gridAddress(i, j) {
  if (j===0 && i>=-11 && i<=1) return '大通西'+(2-i)+'丁目';
  if (j===2 && i>=-5 && i<=1) return '狸小路'+(2-i)+'丁目';
  if (i===1 && j===-2) return '北1条西2丁目';
  if (j===3 && (i===-1 || i===0)) return '南4条西'+(3-i)+'丁目';
  const ns = j <= -1 ? `北${Math.abs(j)}条` : j === 0 ? '大通' : `南${j}条`;
  const ew = i <= 0 ? `西${Math.abs(i) + 1}丁目` : `東${i}丁目`;
  return `${ns}${ew}`;
}

export function districtName(i, j) {
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID) return '石狩雪原・外縁';
  if (j >= -7 && j <= -5 && i >= -4 && i <= 3) return 'ネオ札幌超電導駅';
  if (i === 1 && j === -5) return '東一丁目・量子再開発コア';
  if (j === -3 && i >= -5 && i <= -2) return '北3条アカプラ・赤れんが庁舎';
  if (i === 1 && j === -2) return '北1条・札幌市時計台';
  if (i === 2) return '創成川サイバー運河';
  if (i === -11 && j === 0) return '大通西・大正資料館';
  if (j === 0 && i >= -11 && i <= 1) return '大通公園';
  if (i >= 4 && i <= 7 && j >= -5 && j <= -3) return '創成イースト・赤煉瓦工廠';
  if (j <= -8 && i <= -4) return '北大イチョウ並木・植物樹海';
  if (j <= -8) return '札幌駅北口・北辰街区';
  if (i <= -6 && j >= -5 && j <= -2) return '旧道庁西・植物園樹海';
  if (j === 2 && i >= -5 && i <= 1) return '狸小路商店街';
  if (i === -3 && j === 5) return '南5条・大正白石公会堂';
  if (j >= 3 && i >= -4 && i <= 1) return 'すすきの';
  if (i >= 3) return '創成イースト・近未来特区';
  if (i <= -10) return '円山・藻岩山麓樹海';
  return i === -1 || i === 0 ? '札幌駅前通・中央街区' : '北都オフィス街区';
}

const cellCache = new Map();

export function getCell(i, j) {
  const key = i + ':' + j;
  if (cellCache.has(key)) return cellCache.get(key);
  const cell = buildCell(i, j);
  delete cell.addBuilding;
  // The department store stands on the south half of its block (store.js).
  if (i === 0 && j === 1) {
    const taken = (x, z, w, d) => Math.abs(x - 56) < 36 + w / 2 && Math.abs(z - 190) < 32 + d / 2;
    cell.buildings = cell.buildings.filter(b => !taken(b.x, b.z, b.w, b.d));
    cell.colliders = cell.colliders.filter(c => !taken(c.x + c.w / 2, c.y + c.h / 2, c.w, c.h));
    cell.trees = cell.trees.filter(t => !taken(t.x, t.z, 2, 2)); cell.lots = (cell.lots ?? []).filter(l => !taken(l.x, l.z, l.w, l.d));
    cell.landmark = 'department_store'; cell.name = '丸北百貨店';
  }
  exposeFronts(cell);
  // Canopy posts and pay stations are as solid as they look.
  const stand = (x, z, w, d) => cell.colliders.push({x: x - w / 2, y: z - d / 2, w, h: d});
  for (const b of cell.buildings) for (const p of entranceOf(b)?.posts ?? []) stand(p.x, p.z, .2, .2);
  for (const lot of cell.lots ?? []) { const p = payStation(lot); if (p) stand(p.x, p.z + .32, .5, .76); }
  cellCache.set(key, cell);
  return cell;
}

function buildCell(i, j) {
  const cx = i * CELL + CELL * 0.5;
  const cz = j * CELL + CELL * 0.5;
  const r0 = hash2(i, j, 1), r1 = hash2(i, j, 2), r2 = hash2(i, j, 3), r3 = hash2(i, j, 4);
  const area = districtName(i, j);
  const addr = gridAddress(i, j);

  const out = {
    i, j, cx, cz, area, addr,
    zone: ZONE.STREET,
    kind: 'city',
    landmark: null,
    openWorld: false,
    buildings: [],
    colliders: [],
    trees: [],
    debugZoneNote: null
  };

  const addBox = (bx, bz, bw, bd, bh, style, opts = {}) => {
    const y0 = opts.y0 || 0;
    const idx = out.buildings.length;
    const floors = Math.max(1, Math.round(bh / 4.0));
    const b = {
      id: opts.id || `cell.${i}.${j}.bldg.${idx}`,
      title: opts.title || `${addr} ${STYLE_NAMES[style]} #${idx + 1}`,
      area,
      addr,
      x: bx, z: bz, w: bw, d: bd, h: bh, y0, style,
      accent: opts.accent ?? (style === STYLE.GLASS_CURTAIN ? 0x62f4ff : style === STYLE.CYBER_MAGENTA ? 0xff2f8e : style === STYLE.MEIJI_BRICK ? 0xffbe73 : style === STYLE.TAISHO_STONE ? 0x9be7ff : 0x29f2ff),
      roofType: opts.roofType || 'flat',
      sign: opts.sign || false,
      podium: opts.podium || false,
      infill: opts.infill || false,
      front: opts.front,
      pattern: opts.pattern,
      custom: opts.custom,
      palette: opts.palette,
      intent: opts.intent || `${area}（${addr}）の87m街区内に非対称配置した等身大${STYLE_NAMES[style]}（幅${Math.round(bw)}m×奥行${Math.round(bd)}m×高さ${Math.round(bh)}m・約${floors}階建）。歩道幅7.5mを確保しつつスカイラインに高低差を生む設計。`,
      issue: opts.issue || (y0 > 3
        ? `問題点: 地上${Math.round(y0)}mに浮く上層ボリューム／空中構造のため、外周窓はGPUインテリアルマッピングによる擬似室内描画となり直接内部へは入れない。`
        : `問題点: 1:1実寸のボリュームとGPU 3Dインテリアルマッピング客室を持つが、一般オフィス棟のためドア開による屋内進入は主要ランドマークに限定。路面の映り込みは直前の画面から求めるため、画面の外にある建物は映らない。`)
    };
    out.buildings.push(b);
    if (opts.solid !== false && y0 < 2.8) {
      // Custom buildings bring their own hit volumes in 3D (heritage.js).
      // A front is never flat: pipes, sills, fins and plinths stand up to a hand's length before it.
      const lip = opts.custom ? 0 : .16;
      out.colliders.push({x: bx - bw * 0.5 - lip, y: bz - bd * 0.5 - lip, w: bw + 2 * lip, h: bd + 2 * lip, ...(opts.custom && {planOnly: true})});
    }
  };

  out.addBuilding = addBox;

  // Life-size tree scale: s = 1.0 -> ~7.5m tall street tree; s = 1.4 -> ~10.5m park tree
  const addTree = (tx, tz, s = 1.15, deciduous = false, led = false, species) => {
    out.trees.push({x: tx, z: tz, s, deciduous, led, ...(species && {species})});
  };

  // Outer snowy plain / western foothills
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID || (i < -13 && !(j === -7 && lineCell(i))) || (i < -10 && j > 4)) {
    out.zone = ZONE.FOREST;
    out.kind = 'forest';
    out.debugZoneNote = {
      id: `cell.${i}.${j}.forest`,
      title: `${addr} 外縁エゾマツ・白樺樹海`,
      intent: `石狩平野の外縁および藻岩・円山山麓の自然林ベルト（120m四方）。都市グリッドの人工的な幾何学と北海道の原生林の対比を強調。`,
      issue: `問題点: 遠景チャンク境界では軽量化のため樹木のインスタンス密度を間引いており、吹雪以外の晴天朝モードでは林床の地面ディテールがやや平坦に見える。`
    };
    const count = i < -12 ? 18 : 10;
    for (let k = 0; k < count; k++) {
      addTree(
        cx + (hash2(i, j, 10 + k) - 0.5) * 92,
        cz + (hash2(i, j, 30 + k) - 0.5) * 92,
        1.1 + hash2(i, j, 50 + k) * 1.1,
        hash2(i, j, 70 + k) > 0.65,
        false
      );
    }
    return out;
  }

  // 1. Sosei Cyber-Canal (i === 2, 36m-wide sunken canal with wide avenue bridges)
  if (i === 2) {
    out.zone = ZONE.CANAL;
    out.kind = 'canal';
    // Canal water channel: 36m wide (cx±18m), 86m long between North/South avenue bridges
    // Flat map only. The 3D solver walks the modelled banks (canal.js).
    out.colliders.push({x: cx - 18, y: cz - 43, w: 36, h: 86, planOnly: true});
    out.debugZoneNote = {
      id: `cell.${i}.${j}.canal`,
      title: `${addr} 創成川サイバー運河・東西連絡橋`,
      intent: `札幌の東西を分ける創成川緑地を、幅36mで切り下げたネオン護岸の運河に組んだ。両岸の歩廊、階段、橋は立体。`,
      issue: `水面は簡略な反射表現。建物の像は実際の配置と一致しない。`
    };
    if (j === -7) {
      addBox(cx, -762, 120, 66, 2.0, STYLE.STATION_TECH, {
        id: `viaduct.canal_bridge`, custom: true,
        title: `創成川・4線超電導リニア アーチ橋`,
        y0: 14.5, solid: false, accent: 0x3ef5ff,
        intent: `運河の中に橋脚を立てずに渡す支間80mの三連アーチ橋。白い鋼材に沿って夜は青い光の線が灯り、水面に映る。`,
        issue: `支間やアーチの高さは見た目で決めた。構造計算はしていない。`
      });
      return out;
    }
    for (const side of [-1, 1]) {
      for (const tz of [-36, -19, -2, 15, 32]) addTree(cx + side * 36.4, cz + tz, 1.2, true, j >= -4 && j <= 2);
    }
    return out;
  }

  // 2. NEO SAPPORO CENTRAL MAGLEV MEGA-STATION (j === -6 & j === -7, i in -4..3)
  if ((j === -6 || j === -7) && i >= -4 && i <= 3) {
    out.zone = ZONE.STATION;
    out.kind = 'landmark';
    if (i >= -2 && i <= 1) {
      // Hollow 1:1 3-level Neo Sapporo Station + Station Mall + 173m JR Monolith (web/station.js)
      out.openWorld = true;
      if (i === 1 && j === -6) {
        out.landmark = 'jr_monolith';
      } else if (j === -7) {
        out.landmark = 'maglev_platform';
      } else {
        out.landmark = 'station_concourse';
      }
      return out;
    }
    if (i === -3 && j === -6) {
      out.landmark = 'station_west_wing';
      addBox(cx + 2, cz + 4, 80, 72, 42, STYLE.GLASS_CURTAIN, {
        id: 'station.west_daimaru_podium',
        title: '駅西口ガラス百貨店棟（旧大丸系・実寸80m×72m）',
        podium: true, accent: 0x70f3ff,
        intent: `実際の札幌駅南口西側（大丸札幌店スケール：幅80m×奥行72m×高さ42m・9階建）をガラスカーテンウォールで再現。東側の173m JRモノリスとの強い東西非対称を形成。`,
        issue: `問題点: 駅1Fコンコースの西端外壁と近接しているが、百貨店棟内部の吹き抜け売場はインテリアルマッピング表現のみでウォークインは東側STELLAR駅ビル側に集約している。`
      });
      addBox(cx - 12, cz - 8, 44, 42, 54, STYLE.GLASS_CURTAIN, {
        id: 'station.west_office_tower',
        title: '駅西口オフセット高層オフィス棟（96m）',
        y0: 42, roofType: 'helipad', accent: 0x84f7ff,
        intent: `百貨店基壇の北西角にセットバックして載る地上96mのガラスオフィス棟。屋上ドローンヘリポートを備える。`,
        issue: `問題点: 基壇屋上（42m）やヘリポートへ昇る外部エレベーターは未接続。`
      });
      return out;
    }
    if (i === -4 && j === -6) {
      addBox(cx, cz + 4, 72, 68, 56, STYLE.CYBER_CYAN, {
        id: 'station.west_asty_annex',
        title: '西5丁目トランジット商業ビル（56m）',
        roofType: 'stepped', sign: true, accent: 0x3ef5ff,
        intent: `札幌駅西端の商業・バスターミナル複合ビル。北5条通のスカイラインを西へ段階的に下げる役割。`,
        issue: `問題点: 1Fバスターミナルの車両発着アニメーションは未実装で、外観とインテリアルマッピング窓のみの静的表現。`
      });
      return out;
    }
    if (j === -7) {
      out.landmark = 'maglev_platform';
      addBox(cx, -762, 120, 62, 2.0, STYLE.STATION_TECH, {
        id: `viaduct.station_approach.${i}`, custom: true,
        title: `駅構外・4線リニア高架（${addr}）`,
        y0: 14.5, solid: false, accent: 0x3ef5ff,
        intent: `3Fホームへ入る4本の軌道を、1本ずつ独立した桁で支える。桁の間から空が見え、門型の橋脚の下は歩いて抜けられる。`,
        issue: `分岐器はなく、4線は平行のまま駅へ入る。`
      });
      return out;
    }
    if (i === 3 && j === -6) {
      addBox(cx, cz + 4, 76, 70, 88, STYLE.NEO_ARCOLOGY, {
        id: 'station.east_shinkansen_annex',
        title: '創成東リニア指令アネックス棟（88m）',
        roofType: 'slant', sign: true, accent: 0x2cf5ff,
        intent: `実際の北海道新幹線東延伸エリア（創成川東）に対応する近未来運行指令ビル。斜めカット屋根で東側ゲートを強調。`,
        issue: `問題点: 駅ビル2Fからの空中連絡デッキは創成川手前で止まっており、この棟までは地上横断が必要。`
      });
      return out;
    }
  }

  // The line runs on to a depot at either end of the city.
  if (j === -7 && lineCell(i)) {
    const depot = lineCell(i) === 'depot';
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = 'maglev_viaduct';
    addBox(cx, -762, 120, depot ? 77 : 62, depot ? 31 : 2.0, STYLE.STATION_TECH, depot ? {
      id: `viaduct.depot.${i}`, custom: true,
      title: `${i < 0 ? '西' : '東'}の車両基地（${addr}）`,
      accent: 0x3ef5ff,
      intent: `4本の軌道がそのまま入る車両基地。折り返す列車はここへ入って姿を消す。`,
      issue: `中には入れない。`
    } : {
      id: `viaduct.span.${i}`, custom: true,
      title: `超電導リニア 4線高架（${addr}）`,
      y0: 14.5, solid: false, accent: 0x3ef5ff,
      intent: `40m間隔の門型橋脚に、軌道1本ごとの箱桁を載せた高架。推進コイルの側壁、ガラスの防音壁、排水管、橋脚の灯りまで造形した。夜は外側の桁に青い線が灯る。`,
      issue: `部材の寸法は見た目で決めた。構造計算はしていない。`
    });
    return out;
  }

  // 3. Station South Plaza (i in -1..0, j === -5) & North Transit Plaza (i in -2..0, j === -8)
  if ((i === -1 || i === 0) && j === -5) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = i === -1 ? 'south_plaza_west' : 'south_plaza_east';
    out.debugZoneNote = {
      id: `plaza.station_south.${i}`,
      title: `札幌駅南口トランジット広場（${i === -1 ? '西広場' : '東広場'}）`,
      intent: `駅南口正面に広がる実寸87m×87mの歩行者広場。アピア風のガラス採光ドームを配し、車道を避けて駅前通の歩道側にチ・カ・ホ地下街出入口を接続。`,
      issue: `問題点: 実際の南口にあるタクシー乗降ロータリーの車両アニメーションは省略し、歩行者優先のフラットな広場としている。`
    };
    addBox(cx + (i === -1 ? -16 : 16), cz - 10, 22, 16, 5.2, STYLE.GLASS_CURTAIN, {
      id: `station.apia_dome.${i}`,
      title: `南口地下採光ガラスドーム（${i === -1 ? '西' : '東'}・幅22m）`,
      accent: 0x74fbff,
      intent: `旧札幌駅南口アピア「太陽の広場」採光ドームの2091年進化形。地下街への自然光取り込みを象徴するガラス構造物。`,
      issue: `問題点: この採光ドーム自体は外装ガラス表現であり、地下チ・カ・ホへの実際の階段導線は隣接する駅前通の左右歩道パビリオンに集約している。`
    });
    for (const tx of [-32, 0, 32]) addTree(cx + tx, cz + 28, 1.25, true, true);
    return out;
  }
  if (j === -8 && i >= -2 && i <= 0) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = 'north_plaza';
    out.debugZoneNote = {
      id: `plaza.station_north.${i}`,
      title: `札幌駅北口広場（${addr}）`,
      intent: `南口の超高層密集とは対照的に空が大きく開けた北口広場。Google Earth上の札幌駅南北の強い非対称性を再現。`,
      issue: `問題点: 地下駐輪場・北口バスシェルターの細部造形は軽量化のため最小限のガラスキャノピーのみ配置。`
    };
    if (i === -1) {
      addBox(cx, cz - 6, 26, 14, 5.5, STYLE.GLASS_CURTAIN, {
        id: 'station.north_canopy',
        title: '駅北口シャトルガラスシェルター（幅26m）',
        accent: 0x5ff8ff,
        intent: `自動運転シャトル待合用の等身大ガラスキャノピー。`,
        issue: `問題点: シャトルバスの発着運行はまだ実装されておらず静的な待合シェルターとなっている。`
      });
    }
    addTree(cx - 28, cz + 20, 1.2, true, true);
    addTree(cx + 28, cz - 20, 1.2, true, true);
    return out;
  }
  if (i === 1 && j === -8) {
    out.landmark = 'north_glass_spire';
    addBox(cx + 6, cz - 4, 48, 50, 136, STYLE.GLASS_CURTAIN, {
      id: 'landmark.north_exit_glass_tower',
      title: '北8条東ガラススパイア棟（高さ136m）',
      roofType: 'spire', sign: true, accent: 0x53f6ff,
      intent: `札幌駅北口の東側にのみ聳えるスレンダーな136m級ガラスオフィス棟（実在の北8条高層再開発を反映した東西非対称配置）。`,
      issue: `問題点: 3Dインテリアルマッピングによる全階オフィス室内表示対応だが、展望エレベーターはJRモノリス側にのみ実装。`
    });
    addBox(cx - 26, cz + 18, 26, 30, 36, STYLE.NEO_ARCOLOGY, {
      id: 'landmark.north_exit_sub',
      title: '北8条エネルギー変電アネックス（36m）',
      accent: 0xff4992,
      intent: `高層ガラス棟の足元に非対称に寄り添う低層エネルギー施設。`,
      issue: `問題点: 冷却蒸気パーティクル演出は未実装。`
    });
    fillBlock(out, 'downtown', hash2, {maxFloors: 8});
    return out;
  }

  // 4. Image 2 Foreground: East-1 Sunken Quantum Redevelopment Mega-Pit & Twin Cyber-Cranes (i === 1, j === -5)
  if (i === 1 && j === -5) {
    out.zone = ZONE.PIT;
    out.kind = 'pit';
    out.landmark = 'quantum_pit';
    out.colliders.push({x: cx - 40, y: cz - 40, w: 80, h: 80, planOnly: true});
    return out;
  }

  // 5. Image 1: KITA-3 "AKAPLA" MIRROR AVENUE & 1:1 MEIJI RED BRICK GOVERNMENT HALL (j === -3, i in -5..-2)
  if (j === -3 && (i === -2 || i === -3)) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'plaza';
    out.landmark = 'akapla_avenue';
    out.debugZoneNote = {
      id: `plaza.akapla.${i}`,
      title: `札幌市北3条広場「アカプラ」煉瓦と木煉瓦の並木広場（${addr}）`,
      intent: `参考画像1の構図を1:1等身大で再現。幅26mの煉瓦敷きの中央に、この通りの最初の舗装だった木煉瓦の帯を通した。両脇に青・紫LEDの並木とベンチを置き、西正面に旧道庁赤れんが庁舎を望むビスタ軸を形成。`,
      issue: `問題点: 煉瓦の割付と光の線は架空。濡れた路面の映り込みは直前の画面から求めるため、画面の外にある建物は映らない。`
    };
    // Life-size flanking glass atrium office towers (like Mitsui JP Bldg / Akarenga Terrace: 84m wide x 24m deep, leaving 38m open central plaza!)
    addBox(cx, cz - 31, 84, 24, i === -2 ? 88 : 62, STYLE.GLASS_CURTAIN, {
      id: `akapla.north_glass.${i}`,
      title: `北3条ガラスアトリウム棟・北（${i === -2 ? '88m' : '62m'}）`,
      accent: 0x67f4ff,
      intent: `アカプラ北側を縁取るガラスカーテンウォール複合ビル（日本生命札幌ビル／オフィス棟相当）。1〜2Fの暖色吹き抜けロビー光が鏡面広場を照らす。`,
      issue: `問題点: テラス席や屋外カフェ什器は歩道幅確保のため省略している。`
    });
    addBox(cx, cz + 31, 84, 24, i === -2 ? 76 : 52, STYLE.GLASS_CURTAIN, {
      id: `akapla.south_glass.${i}`,
      title: `赤れんがテラス系ガラス棟・南（${i === -2 ? '76m' : '52m'}）`,
      accent: 0xffcb78,
      intent: `参考画像1左手の「赤れんがテラス（札幌三井JPビルディング）」に対応する等身大ガラスビル。暖色アトリウムと上層オフィスの3Dインテリアルマッピング対比を演出。`,
      issue: `問題点: 実際の赤れんがテラスにある2F展望バルコニーへの外部階段は未接続。`
    });
    for (const tx of [-34, -17, 0, 17, 34]) {
      addTree(cx + tx, cz - 14.5, 1.35, true, true);
      addTree(cx + tx, cz + 14.5, 1.35, true, true);
    }
    return out;
  }
  if ((i === -4 || i === -5) && j === -3) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    if (i === -4) {
      out.landmark = 'akarenga_forecourt';
      return out;
    }
    out.landmark = 'akarenga_hall';
    out.openWorld = true;
    addTree(cx + 32, cz - 34, 1.4, false, true);
    addTree(cx + 32, cz + 34, 1.4, false, true);
    for (const m of [-1, 1]) for (const [a, b, s] of [[-31, 13, 1.2], [-34, 27, 1.35], [-12, 41, 1.1], [8, 41.5, 1.25]]) addTree(cx + a, cz + m * b, s, true, false);
    return out;
  }

  // Botanical garden & background dark towers behind Akarenga (i in -10..-6, j in -4..-2)
  if (i <= -6 && i >= -10 && j >= -4 && j <= -2) {
    if (i === -6 && (j === -4 || j === -2)) {
      addBox(cx - 6, cz + (j === -4 ? -6 : 6), 48, 48, j === -4 ? 112 : 84, STYLE.JR_MONOLITH, {
        id: `landmark.akarenga_backdrop.${j}`,
        title: `道庁裏・非対称バックドロップ高層棟（${j === -4 ? '112m' : '84m'}）`,
        roofType: 'stepped', accent: 0x62e8ff,
        intent: `参考画像1で赤れんが庁舎の背後右肩に覗く近代オフィスビル群を再現。明治建築の低い軒線と超高層の対比を強調するため意図的に中心軸からずらして配置。`,
        issue: `問題点: 赤れんが庁舎正面の真正面から見ると一部角度でドーム旗竿と重なるため、北西・南西にオフセットさせている。`
      });
      addTree(cx + 26, cz, 1.3, true, false);
      fillBlock(out, 'residential', hash2, {maxFloors: 9});
      return out;
    }
    out.zone = ZONE.FOREST;
    out.kind = 'forest';
    if (i === -8 && j === -3) {
      out.landmark = 'bio_conservatory';
      addBox(cx, cz, 52, 20, 20, STYLE.GLASS_CURTAIN, {
        custom: true, id: 'landmark.botanical_conservatory',
        title: '北大植物園・電脳バイオ大温室',
        accent: 0x6effb8,
        intent: `曲面ガラスの中央棟と両翼をもつ鉄骨の温室。白い肋材とガラスを一枚ずつ造形し、東西の扉から中の通路を歩ける。極夜用の育成灯と、曲面の縁の光を備える。`,
        issue: `植物は数種の鉢物を大きさ違いで並べたもので、実在の収蔵種ではない。`
      });
    } else {
      out.debugZoneNote = {
        id: `forest.botanical.${i}.${j}`,
        title: `北大植物園・原生保存林（${addr}）`,
        intent: `都心西側に突然現れる広大な緑の空白（Google Earthの札幌駅南西の特徴的な非対称緑地）を実寸再現。`,
        issue: `問題点: 実物の植物園は周囲にフェンスがあり夜間閉園するが、オープンワールド散策性のため全周ウォークスルー可能としている。`
      };
    }
    for (let k = 0; k < 14; k++) {
      const tx = (hash2(i, j, 11 + k) - 0.5) * 80, tz = (hash2(i, j, 29 + k) - 0.5) * 80;
      // Keep the palm house and its path clear.
      if (out.landmark && (Math.abs(tz) < 14 || Math.abs(tx) < 3)) continue;
      addTree(cx + tx, cz + tz, 1.15 + hash2(i, j, 41 + k) * 0.9, k % 2 === 0, false);
    }
    return out;
  }

  // 6. MEIJI HERITAGE #2 — 1:1 SAPPORO CYBER CLOCK HALL (i === 1, j === -2)
  if (i === 1 && j === -2) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = 'clock_tower';
    out.openWorld = true;
    // Surrounding tall office buildings in the same block (just like real Sapporo Clock Tower tucked next to big office buildings on the East/North!)
    addBox(cx + 24, cz, 28, 72, 68, STYLE.GLASS_CURTAIN, {
      id: 'clock_block.east_office',
      title: '時計台隣接ガラスオフィスビル（高さ68m）',
      sign: true, accent: 0x56f6ff,
      intent: `実際の札幌時計台が周囲を高いオフィスビル（札幌MNビル等）に囲まれて佇む独特のスケール対比を同一街区内で忠実に再現。`,
      issue: `問題点: 東側からアプローチするとこのビルが時計台を遮蔽するため、西側・北1条側から見るのが最適アングルとなる。`
    });
    for (const [tx, tz] of [[-32, -28], [-32, 28], [2, -32], [2, 32]]) addTree(cx + tx, cz + tz, 1.25, true, true);
    return out;
  }

  // 7. MEIJI HERITAGE #3 — 1:1 SOSEI EAST RED-BRICK BREWHOUSE & CRYO-FOUNDRY (i in 5..6, j === -4)
  if ((i === 5 || i === 6) && j === -4) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = i === 5 ? 'brewery_west' : 'brewery_east';
    if (i === 5) {
      out.openWorld = true;
    } else {
      addBox(cx - 6, cz, 62, 70, 15, STYLE.MEIJI_BRICK, {
        custom: true, id: 'landmark.brewery_east_warehouse',
        title: '開拓赤煉瓦・第二貯蔵庫群（四連の切妻）',
        accent: 0xffa952,
        intent: `醸造棟の東に並ぶ四連の煉瓦倉庫。塞がれたアーチ窓、片持ちの庇、荷揚げの梁、荷捌きの床を造形した。夜は庇の縁が光る。`,
        issue: `倉庫の中には入れない。`
      });
      addTree(cx + 32, cz - 24, 1.3, false, true);
      addTree(cx + 32, cz + 24, 1.3, true, true);
    }
    return out;
  }

  // 8. HOKUDAI CAMPUS GINKGO AVENUE & TAISHO MUSEUM (Northwest: j <= -8, i <= -4)
  if (j <= -8 && i <= -4) {
    out.zone = ZONE.FOREST;
    if (i === -6 && j === -9) {
      out.kind = 'landmark';
      out.landmark = 'hokudai_hall';
      addBox(cx, cz, 36, 68, 20, STYLE.TAISHO_STONE, {
        custom: true, id: 'landmark.hokudai_museum',
        title: '北大総合博物館・大正ネオゴシック本館',
        accent: 0x8cf6ff,
        intent: `昭和4年の旧理学部本館を下敷きに、スクラッチタイルの外壁、テラコッタの帯、尖頭アーチの窓をBlenderで造形した。窓は壁を抜いて奥まった位置に納めている。正面は芝生の通路側（東）を向く。夜は軒と尖頭アーチの縁が青く灯る。`,
        issue: `館内には入れない。寸法と階数は外観の特徴からの概算で、実測図や写真の計測に基づくものではない。`
      });
      addTree(cx - 34, cz + 30, 1.4, true, true);
      addTree(cx + 34, cz + 30, 1.4, true, true);
      return out;
    }
    if (j === -10 && i >= -12 && i <= -4) {
      out.kind = 'park';
      out.landmark = 'ginkgo_avenue';
      out.debugZoneNote = {
        id: `hokudai.ginkgo.${i}`,
        title: `北大・北13条イチョウ並木（${addr}）`,
        intent: `秋モードで黄金のトンネルとなる北海道大学の名所・北13条イチョウ並木を実寸幅員で再現。`,
        issue: `問題点: 並木下の落ち葉はパーティクル表現のみで地面テクスチャ上の吹き溜まりメッシュは簡略化している。`
      };
      // Two close rows over a 7 m road, running on across the side lanes.
      for (let k = 0; k < 12; k++) for (const side of [-1, 1]) {
        addTree(cx - 55 + k * 10 + hash2(i, k, 90 + side) * .8, cz + side * 7.4, 1.42 + hash2(i, k, 93 + side) * .22, true, false, 'ginkgo');
      }
      for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
        addTree(cx + (hash2(i, k, 96 + side) - .5) * 84, cz + side * (24 + hash2(i, k, 99 + side) * 20), 1.2 + hash2(i, k, 81 + side) * .7, true, false);
      }
      return out;
    }
    if (i === -5 && j === -11) {
      addBox(cx, cz, 52, 52, 72, STYLE.GLASS_CURTAIN, {
        id: 'landmark.hokudai_quantum_dome',
        title: '北大バイオ量子研究タワー（幅52m×高72m）',
        roofType: 'holoRing', accent: 0x6dffb3,
        intent: `歴史ある北大キャンパスの北東端に1棟だけ立つ2091年バイオ量子研究棟。伝統キャンパスと近未来科学の融合を表現。`,
        issue: `問題点: 屋上ホロリングの回転アニメーションは固定メッシュのため静止発光表現となっている。`
      });
      return out;
    }
    out.kind = 'forest';
    out.debugZoneNote = {
      id: `hokudai.campus_green.${i}.${j}`,
      title: `北海道大学・エルムの森キャンパス緑地（${addr}）`,
      intent: `札幌駅北西に広がる広大な大学演習林・芝生広場。駅東側の高密市街地との大きな非対称を生む緑地帯。`,
      issue: `問題点: キャンパス内の小川（サクシュコトニ川）は省略し樹木と芝生で構成している。`
    };
    for (let k = 0; k < 12; k++) {
      addTree(cx + (hash2(i, j, 15 + k) - 0.5) * 82, cz + (hash2(i, j, 35 + k) - 0.5) * 82, 1.15 + hash2(i, j, 55 + k) * 0.9, true, false);
    }
    return out;
  }

  // Odori Nishi 1 through 12, then the archives at the western end.
  if (j === 0 && i >= -11 && i <= 1) {
    out.zone = ZONE.ODORI;
    if (i === 1) {
      out.kind = 'landmark';
      out.landmark = 'tv_tower';
      out.openWorld = true;
      return out;
    }
    if (i === -11) {
      out.kind = 'landmark';
      out.landmark = 'odori_archive';
      addBox(cx - 3, cz, 26, 62, 16, STYLE.TAISHO_STONE, {
        custom: true, id: 'landmark.odori_archive_chateau',
        title: '大通西13丁目・旧札幌控訴院（大正石造資料館）',
        accent: 0xffd18c,
        intent: `大正15年の旧札幌控訴院を下敷きに、軟石の壁、隅石、弓形の破風、半円の車寄せを造形した。大通公園の西端で東を向き、テレビ塔と向かい合う。夜は軒と車寄せの縁が琥珀色に灯る。`,
        issue: `館内には入れない。目隠しの女神の浮き彫りは円形の飾りに置き換えた。`
      });
      addTree(cx + 30, cz - 28, 1.3, true, true);
      addTree(cx + 30, cz + 28, 1.3, true, true);
      return out;
    }
    out.kind = 'park';
    out.landmark = 'odori_promenade';
    for (const tx of [-36, -18, 0, 18, 36]) {
      addTree(cx + tx, cz - 32, 1.35, true, i >= -3);
      addTree(cx + tx, cz + 32, 1.35, true, i >= -3);
    }
    return out;
  }

  // 10. TAISHO HERITAGE #6 — 1:1 GRAND TWIN-TURRET CIVIC HALL (i === -3, j === 5)
  if (i === -3 && j === 5) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = 'taisho_civic_hall';
    out.openWorld = true;
    addTree(cx - 36, cz + 32, 1.35, true, true);
    addTree(cx + 36, cz + 32, 1.35, true, true);
    return out;
  }

  // 11. Curated 1:1 Iconic Towers around Ekimae-dori & Odori (Images 2, 3, 4!)
  if (i === 0 && j === -4) {
    addBox(cx - 10, cz - 8, 52, 54, 148, STYLE.JR_MONOLITH, {
      id: 'landmark.ekimae_east_monolith',
      title: '北4条駅前通・縦ルーバー超高層棟（幅52m×高148m）',
      roofType: 'stepped', sign: true, accent: 0x3bf5ff,
      intent: `参考画像3右手に聳える駅前通東側の巨大縦ルーバー超高層ビルを実寸52m幅・148m高で再現。西側の低〜中層商業ビル群との強い左右非対称を作る主役。`,
      issue: `問題点: 地下チ・カ・ホとの直結連絡口は歩道上の公共出入口パビリオンに統合している。`
    });
    addBox(cx + 26, cz + 16, 28, 44, 46, STYLE.GLASS_CURTAIN, {
      id: 'landmark.ekimae_east_atrium',
      title: '北4条東・低層ガラスアトリウム翼棟（46m）',
      accent: 0xffcf7d,
      intent: `148m超高層の足元南東側に非対称に張り出す暖色ガラス商業アトリウム。`,
      issue: `問題点: 高層棟との間のスリット通路は狭いため衝突判定を一体街区寄りに設定。`
    });
    fillBlock(out, 'downtown', hash2);
    return out;
  }
  if (i === -2 && j === -1) {
    out.landmark = 'broadcast_glass_tower';
    addBox(cx + 6, cz + 8, 56, 52, 98, STYLE.GLASS_CURTAIN, {
      id: 'landmark.odori_north_broadcast_tower',
      title: '大通北・赤白鉄塔付きガラス通信ビル（本体98m＋鉄塔42m）',
      roofType: 'mast', sign: true, accent: 0x56f6ff,
      intent: `参考画像4の右手前（大通公園北側）に写る「緑青色ガラスカーテンウォール＋屋上の赤白格子マイクロ波通信鉄塔」のランドマークビルを実寸再現。`,
      issue: `問題点: 屋上赤白鉄塔の航空障害灯は常時点灯エミッシブ表現で、点滅アニメーションは省略。`
    });
    addBox(cx - 28, cz - 14, 26, 42, 52, STYLE.CYBER_CYAN, {
      id: 'landmark.odori_north_bank',
      title: '大通西3北・電脳銀行ビル（52m）',
      accent: 0x3df5ff,
      intent: `北洋銀行本店ビル周辺の金融街ボリュームを再現する中層オフィス棟。`,
      issue: `問題点: 1F銀行窓口ロビーはインテリアルマッピング描画のみ。`
    });
    fillBlock(out, 'downtown', hash2, {maxFloors: 9});
    return out;
  }
  if (i === -1 && j === 1) {
    out.landmark = 'odori_store';
    addBox(cx, cz - 4, 76, 68, 54, STYLE.GLASS_CURTAIN, {
      id: 'landmark.odori_south_dept_cube',
      title: '大通南・公園に面した百貨店',
      intent: '公園への眺望を確保し、表示を低層のショーウインドーに集約。屋上と中層の広告は設けない。',
      issue: '店舗の営業内容は架空。屋内の売場には入れない。'
    });
    return out;
  }

  // Building footprints and reflection proxies. The detailed street elevations
  // and roofs use the same plot boundaries in south.js.
  if ((j === 2 && i >= -5 && i <= 1) || (j === 3 && (i === -1 || i === 0))) {
    const mass = (title,x0,x1,z0,z1,h,intent,issue,style=STYLE.GLASS_CURTAIN,y0=0) => {
      addBox((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,h,style,{title,intent,issue,y0});
      out.buildings[out.buildings.length-1].south = true;
    };
    if (j === 2) {
      const n = 2-i;
      out.zone = ZONE.ARCADE;
      out.debugZoneNote = {
        id:'arcade.tanukikoji.'+i, title:'狸小路 '+n+'丁目の歩廊',
        intent:'南北の店先を結ぶ歩廊。商店街の七街区をゲームの街路間隔に合わせた。',
        issue:'丁目と実際の番地は一致しない。交差部では車道と市電に注意。'
      };
      // Central arcade axis z=300 with recessed shopfronts at ±8m.
      for (const side of [-1,1]) {
        const heights = [[15,20],[19,24],[27,24],[23,18],[19,16],[16,13],[10,12]][n-1];
        const z0 = side===-1 ? 258 : 308;
        const title = '狸小路 '+n+'丁目・'+(side===-1?'北':'南')+'店列';
        const h = heights[side===-1?0:1], about = '異なる間口の店舗、軒下の陳列窓、上階の作業室をひとつの通りに並べた。', limit = '入れるのは店先まで。店内の奥行きは展示窓のみ。';
        if (i === 1 && side === 1) { // 理髪店つむじ (barber-plan.js) is a room one walks into.
          const door = cx - 42 + BARBER.w, back = BARBER.z + BARBER.deep;
          mass(title,door,cx+42,z0,z0+34,h,about,limit,STYLE.CYBER_CYAN);
          mass(title+'・理髪店の裏',cx-42,door,back,z0+34,h,about,limit,STYLE.CYBER_CYAN);
          mass(title+'・理髪店の上階',cx-42,door,z0,back,h,about,limit,STYLE.CYBER_CYAN,BARBER.high+.4);
        } else mass(title,cx-42,cx+42,z0,z0+34,h,about,limit,STYLE.CYBER_CYAN);
      }
    } else if (i === -1) {
      const issue='貫通通路と屋外階段は通行可能。劇場、宿泊階と地下鉄連絡通路は外観のみ。';
      mass('月寒通・バス待合室西棟',-101,-75,383,424,15,'待合機能と南北の貫通通路を隣接させる。',issue);
      mass('すすきの南西角・店舗棟',-71,-18,394,424,15,'月寒通から裏通りへ歩行者が抜けられるよう西棟と分離。',issue);
      mass('交差点に面した映画館とホテルの基壇',-101,-18,378,424,16,'地上の動線と立体広場を下層に確保し上部に劇場を載せる。',issue,STYLE.STATION_TECH,15);
      mass('交差点南西・宿泊階',-95,-27,390,421,45,'客室階の窓列を通りの壁面から奥へ下げた。',issue,STYLE.GLASS_CURTAIN,31);
      mass('南側路地・路面飲食店',-101,-18,432,462,13,'荷さばき側の通りを挟んで小さな飲食店が連なる。','荷さばき車両と個別店舗の内装は省略。',STYLE.CYBER_MAGENTA);
    } else {
      for (const [title,x0,x1,z0,z1,h] of [
        ['角地の劇場・袖看板棟',18,53,378,412,34],
        ['東路地の音楽ホール',59,102,378,412,22],
        ['駅前通の飲食ビル',18,53,419,461,26],
        ['東裏通りの食堂街',59,102,419,461,14]
      ]) mass(title,x0,x1,z0,z1,h,'大通りに面した建物の間へ南北と東西の路地を通す。',
        '路地を歩けるが店舗と上階の内部には入れない。',STYLE.CYBER_MAGENTA);
    }
    return out;
  }


  // 13. 1:1 PROCEDURAL ASYMMETRIC CITY BLOCKS (87m x 87m buildable plot per 120m cell!)
  const isSusukino = j >= 3 && j <= 8 && i >= -4 && i <= 1;
  const isEkimae = (i === -1 || i === 0) && j >= -4 && j <= 6;
  const isSoseiEast = i >= 3;
  const isCoreNorth = j >= -5 && j <= -1 && i >= -4 && i <= 1;

  // Pocket cyber-plaza block
  if (!isEkimae && ((i * 7 + j * 13 + 400) % 19 === 0)) {
    out.kind = 'park';
    out.zone = ZONE.ODORI;
    const ox = r0 > 0.5 ? 20 : -20, oz = r1 > 0.5 ? -18 : 18;
    const th = Math.round(64 + r2 * 56);
    addBox(cx + ox, cz + oz, 38, 38, th, STYLE.GLASS_CURTAIN, {
      title: `${addr} 公開空地付きガラスタワー（${th}m）`,
      roofType: 'slant', accent: 0x5ff8ff,
      intent: `高密な碁盤の目の中に突如現れる公開空地（ポケットパーク）一体型の斜め屋根ガラスビル。街区全体の圧迫感を抜き非対称な緑陰を提供。`
    });
    out.debugZoneNote = {
      id: `pocket_park.${i}.${j}`,
      title: `${addr} 街区ポケットパーク（公開空地）`,
      intent: `ビル敷地の一部を歩行者に開放した都市オアシス。`,
      issue: `問題点: ベンチ等のストリートファニチャーは省略し植栽のみ配置している。`
    };
    for (let k = 0; k < 7; k++) {
      addTree(cx - ox + (k % 2) * 14 - 7, cz - 26 + k * 9, 1.2, true, true);
    }
    return out;
  }

  if (isSusukino) {
    // A tower on each corner, narrow tenant buildings between them and a pair
    // of crossing back lanes through the block.
    const h1 = 44 + Math.floor(r0 * 52);
    const h2 = 32 + Math.floor(r1 * 42);
    const h3 = 52 + Math.floor(r2 * 64);
    const h4 = 28 + Math.floor(r3 * 36);
    const corner = (sx, sz, w, d, h, style, opts) =>
      addBox(cx + sx * (42.6 - w / 2), cz + sz * (42.6 - d / 2), w, d, h, style, opts);
    corner(-1, -1, 25 + r1 * 6, 23 + r2 * 5, h1, STYLE.CYBER_MAGENTA, {
      title: `${addr} 薄野ネオン歓楽ビル北西棟（${h1}m）`,
      sign: true, roofType: r0 > 0.6 ? 'holoRing' : 'flat', accent: 0xff2e8c,
      intent: `すすきの特有の大型袖看板と多層テナントが入る角地の歓楽ビル。裏手は路地に面する。`,
      issue: `上階のテナントへは入れない。`
    });
    corner(1, -1, 24 + r2 * 6, 22 + r3 * 5, h2, r1 > 0.5 ? STYLE.CYBER_CYAN : STYLE.GLASS_CURTAIN, {
      title: `${addr} 薄野サイバー飲食ビル北東棟（${h2}m）`,
      sign: true, accent: 0x37f6ff,
      intent: `北西棟と高さを変えて並ぶ飲食店・バーの複合ビル。`,
      issue: `上階のテナントへは入れない。`
    });
    corner(-1, 1, 23 + r3 * 7, 22 + r1 * 5, h4, STYLE.CYBER_CYAN, {
      title: `${addr} 薄野レジャー棟南西（${h4}m）`,
      sign: true, accent: 0xffbc3b,
      intent: `南西角の高さを抑え、路面のネオン看板を見せる中低層ビル。`,
      issue: `上階のテナントへは入れない。`
    });
    corner(1, 1, 27 + r0 * 6, 24 + r1 * 5, h3, r2 > 0.45 ? STYLE.NEO_ARCOLOGY : STYLE.CYBER_MAGENTA, {
      title: `${addr} 薄野ホテル塔南東（${h3}m）`,
      sign: true, roofType: 'spire', accent: 0xff2e8c,
      intent: `南東角に突出する高層ホテル。歓楽街の立体的なスカイラインを形づくる。`,
      issue: `客室とロビーは外観のみ。`
    });
    fillBlock(out, 'nightlife', hash2);
    return out;
  }

  if (isSoseiEast) {
    const archetype = Math.floor(r0 * 3);
    const distScale = Math.max(0.5, 1.15 - Math.hypot(i - 4, j + 2) * 0.045);
    if (archetype === 0) {
      const hBase = Math.round((30 + r1 * 22) * distScale);
      const hTop = Math.round((68 + r2 * 86) * distScale);
      addBox(cx, cz, 76, 72, hBase, STYLE.NEO_ARCOLOGY, {
        title: `${addr} 創成イースト・メガアーコロジー基壇（幅76m×高${hBase}m）`,
        podium: true, accent: 0x2ef6ff,
        intent: `創成川東の再開発特区に建つ大規模複合データ・居住基壇。`
      });
      addBox(cx + (r3 > 0.5 ? 14 : -14), cz + (r1 > 0.5 ? -10 : 10), 42, 42, hTop, STYLE.NEO_ARCOLOGY, {
        title: `${addr} アーコロジー偏心ホロリング塔（地上${hBase + hTop}m）`,
        y0: hBase, roofType: 'holoRing', sign: true, accent: 0x3df7ff,
        intent: `基壇の中央ではなく角へ大きく偏心させて載せた近未来タワー。規則グリッド上に強い非対称シルエットを作る。`
      });
    } else if (archetype === 1) {
      const hA = Math.round((78 + r1 * 82) * distScale);
      const hB = Math.round((48 + r2 * 52) * distScale);
      addBox(cx - 20, cz - 4, 36, 66, hA, STYLE.GLASS_CURTAIN, {
        title: `${addr} 創成ツインタワー西ガラス棟（${hA}m）`,
        roofType: 'slant', sign: true, accent: 0x62f8ff,
        intent: `高低差をつけた非対称ツインビルの主塔（幅36m×奥行66m）。`
      });
      addBox(cx + 22, cz + 6, 32, 54, hB, STYLE.NEO_ARCOLOGY, {
        title: `${addr} 創成ツインタワー東ラボ棟（${hB}m）`,
        roofType: 'helipad', accent: 0xff4593,
        intent: `西ガラス棟と対になる近未来研究棟。間に幅6mの南北貫通路を確保。`
      });
      if (hB > 40) {
        addBox(cx + 1, cz, 14, 14, 6.5, STYLE.GLASS_CURTAIN, {
          title: `${addr} 空中連絡スカイブリッジ`,
          y0: Math.round(Math.min(hA, hB) * 0.65), solid: false, accent: 0x62f8ff,
          intent: `非対称な2棟を上空で結ぶ2層分のガラススカイブリッジ。`
        });
      }
    } else {
      const hS = Math.round((68 + r2 * 76) * distScale);
      addBox(cx - 14, cz + 16, 50, 38, 28, STYLE.STATION_TECH, {
        title: `${addr} 量子冷却プラント低層棟（28m）`,
        accent: 0xffb338,
        intent: `産業遺産エリアに隣接する重厚なインフラ設備棟。`
      });
      addBox(cx + 16, cz - 14, 42, 46, hS, STYLE.GLASS_CURTAIN, {
        title: `${addr} 創成テック・スパイア（${hS}m）`,
        roofType: 'spire', sign: true, accent: 0x45f7ff,
        intent: `低層プラントの対角コーナーに聳える次世代ITオフィス塔。`
      });
    }
    fillBlock(out, r2 > .45 ? 'workshop' : 'residential', hash2, {maxFloors: 9});
    return out;
  }

  // Central / West / North Urban Grid: True 1:1 Office & Commercial Buildings
  const centrality = Math.max(0.42, 1.16 - Math.hypot(i * 0.9, (j + 2) * 0.75) * 0.055);
  const pattern = Math.floor(r0 * 4);
  const openCorner = [];

  if (pattern === 0 || isEkimae) {
    const eastSide = i >= 0;
    const mainStyle = r1 > 0.52 ? STYLE.GLASS_CURTAIN : (isCoreNorth ? STYLE.JR_MONOLITH : STYLE.CYBER_CYAN);
    const mainH = Math.round((isEkimae ? (eastSide ? 96 + r2 * 64 : 62 + r2 * 48) : 60 + r2 * 72) * centrality);
    const subH = Math.round((28 + r3 * 34) * centrality);
    const ox = r1 > 0.5 ? -15 : 15;
    const oz = r2 > 0.5 ? -13 : 13;
    addBox(cx + ox, cz + oz, 46, 48, mainH, mainStyle, {
      title: `${addr} ${isEkimae ? '駅前通' : '都心'}メインタワー（幅46m×高${mainH}m）`,
      roofType: r3 > 0.72 ? 'spire' : r3 > 0.4 ? 'stepped' : 'helipad',
      sign: true,
      accent: mainStyle === STYLE.GLASS_CURTAIN ? 0x67f6ff : 0x2df2ff,
      intent: `${isEkimae ? '札幌駅前通の東西非対称スカイライン（東側高層・西側中層基調）を形成する' : '交差点角地に寄せて配置した'}等身大オフィスビル（幅46m×奥行48m×高${mainH}m）。`
    });
    addBox(cx - ox * 1.25, cz - oz * 1.2, 34, 38, subH, r0 > 0.5 ? STYLE.CYBER_CYAN : STYLE.NEO_ARCOLOGY, {
      title: `${addr} 隣接中層商業ビル（幅34m×高${subH}m）`,
      sign: true,
      accent: r0 > 0.5 ? 0xffbe42 : 0xff3d91,
      intent: `主塔の対角側にセットバックして建つ中層テナント棟。街区内にL字の隙間と奥行きを作る。`
    });
    if (r2 > 0.55) addTree(cx - ox * 1.6, cz + oz * 1.7, 1.15, true, isCoreNorth);
  } else if (pattern === 1) {
    const baseH = Math.round((24 + r1 * 16) * centrality);
    const towerH = Math.round((64 + r2 * 78) * centrality);
    addBox(cx - 2, cz + 2, 74, 68, baseH, STYLE.CYBER_CYAN, {
      title: `${addr} 大型商業ポディウム基壇（幅74m×高${baseH}m）`,
      podium: true, sign: true, accent: 0x3ef5ff,
      intent: `百貨店・複合商業施設スケールの大面積基壇（幅74m×奥行68m）。`
    });
    addBox(cx + (r3 > 0.5 ? 13 : -13), cz - 8, 42, 42, towerH, r1 > 0.4 ? STYLE.GLASS_CURTAIN : STYLE.NEO_ARCOLOGY, {
      title: `${addr} 基壇上オフセット高層棟（地上${baseH + towerH}m）`,
      y0: baseH,
      roofType: r2 > 0.6 ? 'slant' : 'holoRing',
      accent: 0x6cfaff,
      intent: `商業基壇の片側に寄せて立ち上がる高層オフィス棟。歩行者目線の商業賑わいと遠景ランドマーク性を両立。`
    });
  } else if (pattern === 2) {
    const hA = Math.round((56 + r1 * 58) * centrality);
    const hB = Math.round((36 + r2 * 40) * centrality);
    const hC = Math.round((26 + r3 * 30) * centrality);
    addBox(cx - 19, cz - 15, 38, 44, hA, STYLE.JR_MONOLITH, {
      title: `${addr} 北西ルーバーオフィス棟（${hA}m）`,
      roofType: 'stepped', sign: true, accent: 0x47f5ff
    });
    addBox(cx + 21, cz - 17, 34, 38, hB, STYLE.GLASS_CURTAIN, {
      title: `${addr} 北東ガラスオフィス棟（${hB}m）`,
      accent: 0x7efaff
    });
    addBox(cx + 6, cz + 23, 62, 30, hC, STYLE.CYBER_MAGENTA, {
      title: `${addr} 南面横長商業スラブ棟（幅62m×高${hC}m）`,
      sign: true, accent: 0xff3d91
    });
  } else {
    const hM = Math.round((70 + r1 * 84) * centrality);
    const side = r2 > 0.5 ? 1 : -1;
    addBox(cx + side * 12, cz - side * 8, 54, 56, hM, r3 > 0.45 ? STYLE.NEO_ARCOLOGY : STYLE.GLASS_CURTAIN, {
      title: `${addr} コーナー広場付き超高層棟（幅54m×高${hM}m）`,
      roofType: r1 > 0.75 ? 'mast' : 'spire',
      sign: true,
      accent: 0x39f7ff,
      intent: `敷地片側に54m四方の大型タワーを寄せ、反対側コーナーに街角緑地を残す非対称街区計画。`
    });
    addTree(cx - side * 28, cz + side * 24, 1.25, true, isCoreNorth);
    addTree(cx - side * 28, cz - side * 8, 1.15, false, false);
    // Leave the corner garden open on both streets.
    const near = -side * 17, far = -side * 43;
    openCorner.push([Math.min(near, far), side > 0 ? 8 : -43, Math.max(near, far), side > 0 ? 43 : -8]);
    out.garden = {x: cx - side * 29, z: cz + side * 26, w: 25, d: 32};
  }

  const outer = Math.abs(i) > 5 || j <= -8 || j >= 7;
  fillBlock(out, outer ? 'residential' : 'downtown', hash2,
    {open: openCorner, maxFloors: isEkimae || isCoreNorth ? 11 : outer ? 12 : 8});
  return out;
}

export function isWalkable(x, z, radius = 0.82) {
  const limit = HALF_GRID * CELL;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  const box = {x: x - radius, y: z - radius, w: radius * 2, h: radius * 2};
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      const cell = getCell(ci + di, cj + dj);
      for (const col of cell.colliders) {
        if (overlaps(box, col)) return false;
      }
    }
  }
  return true;
}

// 64x64 RGBA8 lookup table for the ground shaders: paving, streets, seed, zone (paving-plan.js).
export function buildCityDataTextureBuffer() {
  const data = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  for (let gy = 0; gy < MAP_SIZE; gy++) {
    for (let gx = 0; gx < MAP_SIZE; gx++) {
      const i = gx - 32, j = gy - 32;
      const cell = getCell(i, j);
      const idx = (gy * MAP_SIZE + gx) * 4;
      data.set(groundCode(i, j, cell), idx);
      data[idx + 3] = clamp(cell.zone, 0, 15);
    }
  }
  return data;
}

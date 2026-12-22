// Sapporo 2091 1:1 Human Life-Size Asymmetric Urban Masterplan
// 1 world unit = 1.0 meter (player eye height = 1.72m).
// Real Sapporo 1-chome pitch: ~109m plot + ~20-36m avenue -> CELL = 120m
// Roadway = 18m (4 lanes, ±9.0m from grid line), Sidewalks = 7.5m on each side (9.0m..16.5m),
// Buildable block plot = 87m x 87m (local -43.5m .. +43.5m around cell center).
import {clamp, overlaps} from './engine.js';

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
    foliageA: 0x2e6a56, foliageB: 0x62a87c, deciduousA: 0xf08ab8, deciduousB: 0xf9c6df,
    parkGround: [0.27, 0.48, 0.34], curbSnow: 0.0, mtnSnow: 0.58,
    particleColor: 0xffb7d9, particleDay: 0xffcce6, particleSize: 0.095, fallSpeed: 1.8, windSpeed: 2.9
  },
  {
    id: 'summer', label: '夏', sub: 'EMERALD SOLSTICE', tempNight: '+19°C', tempDay: '+26°C',
    foliageA: 0x1d5b43, foliageB: 0x399b68, deciduousA: 0x288454, deciduousB: 0x5cc476,
    parkGround: [0.20, 0.46, 0.28], curbSnow: 0.0, mtnSnow: 0.12,
    particleColor: 0x7effd4, particleDay: 0xd8fff0, particleSize: 0.07, fallSpeed: -0.5, windSpeed: 1.0
  },
  {
    id: 'autumn', label: '秋', sub: 'GOLDEN GINKGO', tempNight: '+5°C', tempDay: '+11°C',
    foliageA: 0x2c4f45, foliageB: 0x7a6539, deciduousA: 0xe89b25, deciduousB: 0xd9482b,
    parkGround: [0.42, 0.37, 0.24], curbSnow: 0.0, mtnSnow: 0.45,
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
    sky: 0x8cb9e2, fog: 0xa9cde9, fogDensity: 0.0015,
    horizon: 0xffe3c4, sunDir: [0.68, 0.42, -0.60], sunColor: 0xfff3dc,
    ambient: 0.86, sunIntensity: 0.98, emissiveBoost: 0.26, reflectionBoost: 0.68, treeLed: 0.08
  }
]);

// Curated 1:1 Life-Size Destinations across Sapporo 2091
export const PLACES = Object.freeze([
  {name: '札幌中央超電導駅', sub: '南口広場・歩道チカホ入口', i: 0, j: -5, x: -12.7, y: 0, z: -541.8, yaw: 0.05, pitch: 0.085, tag: '駅・近未来'},
  {name: '北3条アカプラ・赤れんが', sub: '実寸61m旧道庁・鏡面並木広場', i: -3, j: -3, x: -395, y: 0, z: -300, yaw: 1.57, pitch: 0.09, tag: '明治建築'},
  {name: '札幌駅前通・量子コア', sub: '82m再開発メガピット・高層群', i: 1, j: -5, x: 112, y: 0, z: -492, yaw: -0.62, pitch: -0.06, tag: '近未来・ガラス'},
  {name: '大通サイバーパーク', sub: '147m電脳テレビ塔・噴水回廊', i: 0, j: 0, x: 76, y: 0, z: 60, yaw: 1.57, pitch: 0.12, tag: '公園・展望'},
  {name: '電脳時計台・北1条', sub: '実寸演武場とガラス摩天楼', i: 1, j: -2, x: 142, y: 0, z: -180, yaw: -1.57, pitch: 0.13, tag: '明治・ガラス'},
  {name: '創成イースト赤煉瓦工廠', sub: '58m開拓麦酒館・54m煙突', i: 5, j: -4, x: 602, y: 0, z: -420, yaw: -1.57, pitch: 0.14, tag: '明治・近未来'},
  {name: '駅北口・北大イチョウ並木', sub: '大正博物堂・バイオ樹海', i: -4, j: -9, x: -490, y: 0, z: -1020, yaw: 1.57, pitch: 0.08, tag: '大正・並木'},
  {name: '狸小路・薄野電脳街', sub: '幅14mアーケード・路地裏不夜城', i: -1, j: 3, x: -14, y: 0, z: 340, yaw: 3.12, pitch: 0.14, tag: '電脳歓楽街'},
  {name: '豊平大正公会堂', sub: '幅56m双塔ネオルネサンス殿堂', i: -3, j: 5, x: -300, y: 0, z: 608, yaw: 3.14, pitch: 0.12, tag: '大正建築'},
  {name: '創成川サイバー運河', sub: '幅36mネオン護岸・4線高架橋', i: 2, j: -1, x: 256, y: 0, z: -60, yaw: 0.14, pitch: 0.09, tag: '運河・高架'}
]);

function hash2(i, j, salt = 0) {
  let n = Math.imul(i + 317, 374761393) ^ Math.imul(j - 541, 668265263) ^ Math.imul(salt + 19, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function gridAddress(i, j) {
  const ns = j <= -1 ? `北${Math.abs(j)}条` : j === 0 ? '大通' : `南${j}条`;
  const ew = i <= 0 ? `西${Math.abs(i) + 1}丁目` : `東${i}丁目`;
  return `${ns}${ew}`;
}

export function districtName(i, j) {
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID) return '石狩雪原・外縁';
  if (j >= -7 && j <= -5 && i >= -4 && i <= 3) return '札幌中央超電導駅';
  if (i === 1 && j === -5) return '東一丁目・量子再開発コア';
  if (j === -3 && i >= -5 && i <= -2) return '北3条アカプラ・赤れんが庁舎';
  if (i === 1 && j === -2) return '北1条・電脳時計台街区';
  if (i === 2) return '創成川サイバー運河';
  if (i === -9 && j === 0) return '大通西・大正資料館';
  if (j === 0 && i >= -9 && i <= 1) return '大通サイバーパーク';
  if (i >= 4 && i <= 7 && j >= -5 && j <= -3) return '創成イースト・赤煉瓦工廠';
  if (j <= -8 && i <= -4) return '北大イチョウ並木・植物樹海';
  if (j <= -8) return '札幌駅北口・北辰街区';
  if (i <= -6 && j >= -5 && j <= -2) return '旧道庁西・植物園樹海';
  if (j === 2 && i >= -4 && i <= 1) return '狸小路電脳アーケード';
  if (i === -3 && j === 5) return '南5条・大正白石公会堂';
  if (j >= 3 && i >= -4 && i <= 1) return '薄野電脳歓楽街';
  if (i >= 3) return '創成イースト・近未来特区';
  if (i <= -10) return '円山・藻岩山麓樹海';
  return i === -1 || i === 0 ? '札幌駅前通・中央街区' : '北都オフィス街区';
}

const cellCache = new Map();

export function getCell(i, j) {
  const key = i + ':' + j;
  if (cellCache.has(key)) return cellCache.get(key);
  const cell = buildCell(i, j);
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
    reflectH: 0,
    reflectStyle: 0,
    reflectW: 28,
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
      intent: opts.intent || `${area}（${addr}）の87m街区内に非対称配置した等身大${STYLE_NAMES[style]}（幅${Math.round(bw)}m×奥行${Math.round(bd)}m×高さ${Math.round(bh)}m・約${floors}階建）。歩道幅7.5mを確保しつつスカイラインに高低差を生む設計。`,
      issue: opts.issue || (y0 > 3
        ? `問題点: 地上${Math.round(y0)}mに浮く上層ボリューム／空中構造のため、外周窓はGPUインテリアルマッピングによる擬似室内描画となり直接内部へは入れない。`
        : `問題点: 1:1実寸のボリュームとGPU 3Dインテリアルマッピング客室を持つが、一般オフィス棟のためドア開による屋内進入は主要ランドマークに限定。また路面反射シェーダーは街区代表1棟AABB近似のため複数棟の境界反射が簡略化される。`)
    };
    out.buildings.push(b);
    if (opts.solid !== false && y0 < 2.8) {
      out.colliders.push({x: bx - bw * 0.5, y: bz - bd * 0.5, w: bw, h: bd});
    }
    if (bh + y0 > out.reflectH) {
      out.reflectH = Math.min(250, bh + y0);
      out.reflectStyle = style;
      out.reflectW = Math.max(bw, bd) * 0.5;
    }
  };

  // Life-size tree scale: s = 1.0 -> ~7.5m tall street tree; s = 1.4 -> ~10.5m park tree
  const addTree = (tx, tz, s = 1.15, deciduous = false, led = false) => {
    out.trees.push({x: tx, z: tz, s, deciduous, led});
  };

  // Outer snowy plain / western foothills
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID || i < -13 || (i < -10 && j > 4)) {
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
    out.colliders.push({x: cx - 18, y: cz - 43, w: 36, h: 86});
    out.debugZoneNote = {
      id: `cell.${i}.${j}.canal`,
      title: `${addr} 創成川サイバー運河・東西連絡橋`,
      intent: `札幌の東西を分ける創成川緑地を幅36mの鏡面運河とネオン護岸に再構成。南北端に幅34mの橋梁デッキを通し、西側の歴史都心と東側の近未来特区を非対称に接続。`,
      issue: `問題点: 水面は平面シェーダー（y=0）上のリップル反射表現のため、実際の掘り込み水位差（約2.5m）は護岸パラペットによる視覚的演出で補っている。`
    };
    if (j === -7) {
      addBox(cx, -762, 120, 56, 2.0, STYLE.STATION_TECH, {
        id: `viaduct.canal_bridge`,
        title: `創成川・4線超電導リニア高架橋`,
        y0: 14.5, solid: false, accent: 0x3ef5ff,
        intent: `創成川運河を跨ぐ地上14.5m・幅56mの4線超電導リニア専用トラス高架橋。水面に高架と走行列車のネオンが映り込むランドマーク。`,
        issue: `問題点: 橋桁下面のトラス細部はボックス簡略化しており、運河下からの見上げ時にボルトや架線柱のディテールは省略されている。`
      });
      return out;
    }
    for (const side of [-24, 24]) {
      for (const tz of [-30, -10, 10, 30]) {
        addTree(cx + side, cz + tz, 1.15, true, j >= -4 && j <= 2);
      }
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
        out.reflectH = 190;
        out.reflectStyle = STYLE.JR_MONOLITH;
        out.reflectW = 42;
      } else if (j === -7) {
        out.landmark = 'maglev_platform';
        out.reflectH = 30;
        out.reflectStyle = STYLE.STATION_TECH;
        out.reflectW = 55;
      } else {
        out.landmark = 'station_concourse';
        out.reflectH = 32;
        out.reflectStyle = STYLE.STATION_TECH;
        out.reflectW = 55;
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
      addBox(cx, -762, 120, 56, 2.0, STYLE.STATION_TECH, {
        id: `viaduct.station_approach.${i}`,
        title: `駅構外4線リニア高架アプローチ（${addr}）`,
        y0: 14.5, solid: false, accent: 0x3ef5ff,
        intent: `ネオ札幌駅3Fホーム（高さ16.5m）へ進入する4線分の超電導ガイドウェイ高架橋。下の南北道路を徒歩で自由に通過可能。`,
        issue: `問題点: 分岐器（ポイント）の可動レール表現は省略しており、4線が平行のまま駅構内へ直結する構造になっている。`
      });
      addBox(cx - 34, -762, 6.5, 42, 14.5, STYLE.STATION_TECH, {
        id: `viaduct.pier_w.${i}`, title: `リニア高架橋脚・西（${addr}）`, accent: 0xff4992,
        intent: `幅56mの4線高架スラブを支える耐震メガ橋脚。`, issue: `問題点: 橋脚周囲の歩道有効幅がやや狭くなるため歩行時に迂回が必要。`
      });
      addBox(cx + 34, -762, 6.5, 42, 14.5, STYLE.STATION_TECH, {
        id: `viaduct.pier_e.${i}`, title: `リニア高架橋脚・東（${addr}）`, accent: 0x3ef5ff,
        intent: `幅56mの4線高架スラブを支える東側メガ橋脚。`, issue: `問題点: 積雪モード時も高架真下の路面が一部冠雪色になる箇所がある。`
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

  // East-West 4-Track Elevated Superconducting Maglev Viaduct extending across city along j === -7
  if (j === -7) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = 'maglev_viaduct';
    addBox(cx, -762, 120, 56, 2.0, STYLE.STATION_TECH, {
      id: `viaduct.span.${i}`,
      title: `超電導4線リニア高架軌道（${addr}）`,
      y0: 14.5, solid: false, accent: 0x3ef5ff,
      intent: `函館・東京方面と稚内・新千歳方面を結ぶ高さ14.5mの連続4線高架軌道。札幌の南北交通を遮断しない立体交差。`,
      issue: `問題点: マップ東西端（±2800m付近）で列車が折り返しループする仕様のため、終点駅までは接続していない。`
    });
    addBox(cx, -762, 7.5, 38, 14.5, STYLE.STATION_TECH, {
      id: `viaduct.center_pier.${i}`,
      title: `リニア高架中央橋脚（${addr}）`,
      accent: 0x3ef5ff,
      intent: `高架スパン中央で4線分の荷重を受けるT字型ピア。`,
      issue: `問題点: 橋脚周辺の排水管・架線ビーム等の細部パーツは軽量化のため省略。`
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
    return out;
  }

  // 4. Image 2 Foreground: East-1 Sunken Quantum Redevelopment Mega-Pit & Twin Cyber-Cranes (i === 1, j === -5)
  if (i === 1 && j === -5) {
    out.zone = ZONE.PIT;
    out.kind = 'pit';
    out.landmark = 'quantum_pit';
    out.colliders.push({x: cx - 40, y: cz - 40, w: 80, h: 80});
    out.reflectH = 52;
    out.reflectStyle = STYLE.NEO_ARCOLOGY;
    out.debugZoneNote = {
      id: 'landmark.quantum_pit',
      title: '東一丁目・量子再開発メガピット＆大型タワークレーン2基（80m四方）',
      intent: `参考画像2（JRタワーから見下ろした旧エスタ／新幹線再開発の巨大掘削現場）を実寸80m×80mの量子炉建設ピットと高さ78m・62mの傾斜タワークレーン2基としてサイバーパンク化。`,
      issue: `問題点: 地面メッシュ（y=0）を切り抜かず黒色遮光スラブと鉄骨梁で掘削深度を表現しているため、真上から覗き込むとピット底の視差が浅く見える角度がある。`
    };
    return out;
  }

  // 5. Image 1: KITA-3 "AKAPLA" MIRROR AVENUE & 1:1 MEIJI RED BRICK GOVERNMENT HALL (j === -3, i in -5..-2)
  if (j === -3 && (i === -2 || i === -3)) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'plaza';
    out.landmark = 'akapla_avenue';
    out.debugZoneNote = {
      id: `plaza.akapla.${i}`,
      title: `札幌市北3条広場「アカプラ」鏡面並木プロムナード（${addr}）`,
      intent: `参考画像1の構図を1:1等身大で再現。中央幅26mの鏡面ウェット石畳プロムナードの両脇に青・紫LEDイルミネーション並木と冬期雪堤を配し、西正面に旧道庁赤れんが庁舎を望むビスタ軸を形成。`,
      issue: `問題点: 鏡面反射は高速なGPU 2DグリッドDDAレイトレースで計算しているため、赤れんが庁舎本体とLED並木柱は美しく反射するが、屋根上の八角ドーム細部形状までは箱型近似となる。`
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
      out.debugZoneNote = {
        id: 'landmark.akarenga_forecourt',
        title: '旧道庁前庭・赤煉瓦正門＆イチョウ庭園（西5丁目）',
        intent: `旧道庁赤れんが庁舎の東正面に広がる実寸前庭と赤煉瓦門柱。アカプラからの一直線の視線（ビスタ）を受け止める緩衝緑地。`,
        issue: `問題点: 実物の前庭左右にある池（蓮池）は冬季凍結・歩行導線シンプル化のため鏡面石畳と植栽に統合している。`
      };
      for (const tz of [-30, -16, 16, 30]) {
        addTree(cx - 18, cz + tz, 1.4, true, true);
        addTree(cx + 18, cz + tz, 1.3, false, true);
      }
      return out;
    }
    // i === -5, j === -3: 1:1 Life-Size Former Hokkaido Gov Office "Red Brick Hall" (61m wide x 36m deep x 33.2m dome, built hollow in interiors.js!)
    out.landmark = 'akarenga_hall';
    out.openWorld = true;
    out.reflectH = 34;
    out.reflectStyle = STYLE.MEIJI_BRICK;
    out.reflectW = 31;
    addTree(cx + 32, cz - 34, 1.4, false, true);
    addTree(cx + 32, cz + 34, 1.4, false, true);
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
      return out;
    }
    out.zone = ZONE.FOREST;
    out.kind = 'forest';
    if (i === -8 && j === -3) {
      out.landmark = 'bio_conservatory';
      addBox(cx, cz, 52, 36, 22, STYLE.GLASS_CURTAIN, {
        id: 'landmark.botanical_conservatory',
        title: '北大植物園・電脳バイオ大温室（幅52m×奥行36m×高22m）',
        accent: 0x6effb8,
        intent: `実在の北大植物園温室を2091年の寒冷地バイオ保存ガラスドームとして等身大再現。`,
        issue: `問題点: 温室内部の熱帯植物表現はガラス越しのインテリアルマッピング発光のみで、屋内進入は未対応。`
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
      addTree(cx + (hash2(i, j, 11 + k) - 0.5) * 80, cz + (hash2(i, j, 29 + k) - 0.5) * 80, 1.15 + hash2(i, j, 41 + k) * 0.9, k % 2 === 0, false);
    }
    return out;
  }

  // 6. MEIJI HERITAGE #2 — 1:1 SAPPORO CYBER CLOCK HALL (i === 1, j === -2)
  if (i === 1 && j === -2) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = 'clock_tower';
    out.openWorld = true;
    out.reflectH = 22;
    out.reflectStyle = STYLE.TAISHO_STONE;
    out.reflectW = 16;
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
      out.reflectH = 54;
      out.reflectStyle = STYLE.MEIJI_BRICK;
      out.reflectW = 30;
    } else {
      addBox(cx - 8, cz, 62, 70, 26, STYLE.MEIJI_BRICK, {
        id: 'landmark.brewery_east_warehouse',
        title: '開拓赤煉瓦・第二貯蔵庫群（幅62m×奥行70m×高26m）',
        accent: 0xffa952,
        intent: `サッポロファクトリー／旧開拓使麦酒醸造所の重厚な明治赤煉瓦倉庫群を創成川イーストに等身大配置。西隣のウォークイン量子ビヤホールと一体街区を形成。`,
        issue: `問題点: 第二貯蔵庫側は外観とアーチ窓の3Dインテリアルマッピングのみで、内部ウォークインは西隣の本館ビヤホールに集約している。`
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
      addBox(cx, cz, 68, 42, 24, STYLE.TAISHO_STONE, {
        id: 'landmark.hokudai_museum',
        title: '北大総合博物館・大正ネオゴシック本館（幅68m×奥行42m×高24m）',
        accent: 0x8cf6ff,
        intent: `北海道大学旧理学部本館（総合博物館）の重厚な大正・昭和初期石造建築を実寸68m幅で再現。北西キャンパスの学術的象徴。`,
        issue: `問題点: アーチ窓のインテリアルマッピング展示室は外から覗けるが、建物内部へのウォークイン導線は未実装。`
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
      for (const tx of [-38, -19, 0, 19, 38]) {
        addTree(cx + tx, cz - 20, 1.55, true, true);
        addTree(cx + tx, cz + 20, 1.55, true, true);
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

  // 9. Image 4: 1:1 ODORI CYBER-PARK, 147.2m TV SPIRE & TAISHO ARCHIVE CHATEAU (j === 0, i in -9..1)
  if (j === 0 && i >= -9 && i <= 1) {
    out.zone = ZONE.ODORI;
    if (i === 1) {
      out.kind = 'landmark';
      out.landmark = 'tv_tower';
      out.openWorld = true;
      out.reflectH = 148;
      out.reflectStyle = STYLE.CYBER_MAGENTA;
      out.reflectW = 16;
      return out;
    }
    if (i === -9) {
      out.kind = 'landmark';
      out.landmark = 'odori_archive';
      addBox(cx - 6, cz, 44, 74, 21, STYLE.TAISHO_STONE, {
        id: 'landmark.odori_archive_chateau',
        title: '大通西13丁目・旧札幌控訴院（大正石造資料館・幅74m×高21m）',
        accent: 0xffd18c,
        intent: `大通公園の西端ビスタを締めくくる実在の大正建築・札幌市資料館（旧札幌控訴院、1926年築）を軟石×赤煉瓦の等身大74m幅で再現。東端の電脳テレビ塔と対をなす歴史軸。`,
        issue: `問題点: 軟石と赤煉瓦のハイブリッド外壁を2ボックス組み合わせで表現しており、正面玄関の半円車寄せ屋根は簡略化している。`
      });
      addBox(cx + 18, cz, 14, 26, 23, STYLE.MEIJI_BRICK, {
        id: 'landmark.odori_archive_portico',
        title: '大通資料館・中央赤煉瓦玄関棟',
        accent: 0xffd18c,
        intent: `大通公園東方向へ正対する赤煉瓦張り出し玄関ポーチ。`,
        issue: `問題点: 館内法廷展示室へのウォークインは未対応。`
      });
      addTree(cx + 30, cz - 28, 1.3, true, true);
      addTree(cx + 30, cz + 28, 1.3, true, true);
      return out;
    }
    out.kind = 'park';
    out.landmark = (i === -1 || i === -4 || i === -7) ? 'odori_fountain' : 'odori_promenade';
    out.debugZoneNote = {
      id: `odori.park.${i}`,
      title: `大通サイバーパーク（大通西${Math.abs(i) + 1}丁目・幅120m緑地帯）`,
      intent: `参考画像4の通り、南北の都心ビル群を幅120m×長さ1.3kmにわたって切り開く札幌最大の都市軸。噴水広場・花壇（冬は雪像基壇）・ハルニレ並木を等身大で配置し、西正面に円山・大倉山・手稲連峰を望む。`,
      issue: `問題点: 夏季の噴水はホロリングと水柱メッシュの静的表現であり、水しぶきシェーダーアニメーションは軽量化のため省略している。`
    };
    if (out.landmark === 'odori_fountain') {
      out.colliders.push({x: cx - 12, y: cz - 12, w: 24, h: 24});
    }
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
    out.reflectH = 36;
    out.reflectStyle = STYLE.TAISHO_STONE;
    out.reflectW = 30;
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
    return out;
  }
  if (i === -1 && j === 1) {
    out.landmark = 'odori_dept_cube';
    addBox(cx, cz - 4, 76, 68, 54, STYLE.CYBER_CYAN, {
      id: 'landmark.odori_south_dept_cube',
      title: '大通南・屋上キューブ看板百貨店（丸井今井／パルコ系・幅76m×高54m）',
      roofType: 'stepped', sign: true, accent: 0xff4590,
      intent: `参考画像4の左手前（大通公園南側）に写る百貨店（丸井今井札幌本店大通館）の特徴的な「屋上広告キューブ塔屋」と大面積商業ファサードを実寸76m幅で再現。`,
      issue: `問題点: 屋上キューブ看板のロゴ文字は抽象ネオンバンド表現にしており、文字テクスチャは貼っていない。`
    });
    return out;
  }

  // 12. 1:1 TANUKIKOJI COVERED CYBER-ARCADE (j === 2, i in -4..1)
  if (j === 2 && i >= -4 && i <= 1) {
    out.zone = ZONE.ARCADE;
    out.debugZoneNote = {
      id: `arcade.tanukikoji.${i}`,
      title: `狸小路電脳アーケード（${addr}・幅16m全天候ガラス天蓋）`,
      intent: `札幌名物の狸小路商店街（1〜6丁目、全長約720m）を実寸幅16m・天井高14mの半透明ヴォールト天蓋アーケードとして再現。大雪でも濡れずに東西移動可能。`,
      issue: `問題点: 天蓋ガラスは不透明メッシュ＋発光リブで表現しているため、アーケード内から真上の空は透けて見えない。`
    };
    const hN = 32 + Math.floor(r0 * 36);
    const hS = 28 + Math.floor(r1 * 44);
    addBox(cx - 14, cz - 26, 48, 28, hN, r2 > 0.5 ? STYLE.CYBER_MAGENTA : STYLE.CYBER_CYAN, {
      title: `${addr} 狸小路北側商業ビルA（${hN}m）`, sign: true, accent: 0xff3b94,
      intent: `狸小路アーケード北面を構成する実寸商業雑居ビル。1F店舗看板と上層テナント窓が密集。`
    });
    addBox(cx + 25, cz - 26, 26, 28, Math.round(hN * 0.76), STYLE.GLASS_CURTAIN, {
      title: `${addr} 狸小路北側ガラス商業棟B`, sign: true, accent: 0x45f8ff,
      intent: `アーケード北東角に非対称に並ぶモダンガラス店舗ビル。`
    });
    addBox(cx + 11, cz + 26, 54, 28, hS, STYLE.CYBER_MAGENTA, {
      title: `${addr} 狸小路南側ネオン商業棟C（${hS}m）`, sign: true, accent: 0xffb83d,
      intent: `狸小路アーケード南面を彩る飲食店・娯楽テナント複合ビル。`
    });
    addBox(cx - 27, cz + 26, 20, 28, Math.round(hS * 1.18), STYLE.NEO_ARCOLOGY, {
      title: `${addr} 狸小路南西カプセルホテル塔`, sign: true, accent: 0x45f8ff,
      intent: `細長いペンシル型近未来カプセルホテル棟を角地に差し込み非対称性を強調。`
    });
    addBox(cx, cz, 120, 22, 3.2, STYLE.GLASS_CURTAIN, {
      id: `arcade.canopy.${i}`,
      title: `${addr} 狸小路アーケード大天蓋（地上14.5m）`,
      y0: 14.5, solid: false, accent: 0x62fbff,
      intent: `街区と交差点を連続して覆う全天候型サイバーアーケード屋根。下を徒歩で自由に通行可能。`,
      issue: `問題点: 交差する南北車道の上も連続天蓋が跨ぐ構造のため、背の高い大型クレーン車等は通過できない高さ設定（14.5m）。`
    });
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
    // 4 life-size multi-tenant Susukino entertainment towers (34-38m wide) separated by walkable 6m neon back-alleys!
    const h1 = 44 + Math.floor(r0 * 52);
    const h2 = 32 + Math.floor(r1 * 42);
    const h3 = 52 + Math.floor(r2 * 64);
    const h4 = 28 + Math.floor(r3 * 36);
    addBox(cx - 21, cz - 20, 36, 34, h1, STYLE.CYBER_MAGENTA, {
      title: `${addr} 薄野ネオン歓楽ビル北西棟（${h1}m）`,
      sign: true, roofType: r0 > 0.6 ? 'holoRing' : 'flat', accent: 0xff2e8c,
      intent: `すすきの特有の大型袖看板と多層テナントが入る等身大歓楽ビル。中央に幅8mの路地裏通路を残して配置。`
    });
    addBox(cx + 22, cz - 21, 34, 32, h2, r1 > 0.5 ? STYLE.CYBER_CYAN : STYLE.GLASS_CURTAIN, {
      title: `${addr} 薄野サイバー飲食ビル北東棟（${h2}m）`,
      sign: true, accent: 0x37f6ff,
      intent: `北西棟と高さを変えて非対称に並ぶ飲食店・バー複合ビル。`
    });
    addBox(cx - 22, cz + 21, 34, 32, h4, STYLE.CYBER_CYAN, {
      title: `${addr} 薄野低層レジャー棟南西（${h4}m）`,
      sign: true, accent: 0xffbc3b,
      intent: `南西角の圧迫感を抑えつつ路面ネオン看板を強調した中低層ビル。`
    });
    addBox(cx + 20, cz + 20, 38, 34, h3, r2 > 0.45 ? STYLE.NEO_ARCOLOGY : STYLE.CYBER_MAGENTA, {
      title: `${addr} 薄野フラッグシップホテル塔南東（${h3}m）`,
      sign: true, roofType: 'spire', accent: 0xff2e8c,
      intent: `街区南東角に突出する高層ホテル＆ナイトクラブ棟。ニッカ看板交差点周辺の猥雑で立体的なスカイラインを形成。`
    });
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
    return out;
  }

  // Central / West / North Urban Grid: True 1:1 Office & Commercial Buildings
  const centrality = Math.max(0.42, 1.16 - Math.hypot(i * 0.9, (j + 2) * 0.75) * 0.055);
  const pattern = Math.floor(r0 * 4);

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
  }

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

// 64x64 RGBA8 lookup table for GPU wet-ground raytracing (reflectW encoded at *2.5 for up to 102m half-width!)
export function buildCityDataTextureBuffer() {
  const data = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  for (let gy = 0; gy < MAP_SIZE; gy++) {
    for (let gx = 0; gx < MAP_SIZE; gx++) {
      const i = gx - 32, j = gy - 32;
      const cell = getCell(i, j);
      const idx = (gy * MAP_SIZE + gx) * 4;
      data[idx] = clamp(Math.round(cell.reflectH), 0, 255);
      data[idx + 1] = clamp(cell.reflectStyle, 0, 7);
      data[idx + 2] = clamp(Math.round(cell.reflectW * 2.5), 0, 255);
      data[idx + 3] = clamp(cell.zone, 0, 15);
    }
  }
  return data;
}

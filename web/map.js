// Sapporo 2091 asymmetric urban masterplan shared across 3D WebGL and Carol 2D views.
// Grid coordinates: i = West(-) to East(+), j = North(-) to South(+). 1 cell = 44m.
import {clamp, overlaps} from './engine.js';

export const CELL = 44;
export const HALF_GRID = 28;
export const MAP_SIZE = 64; // DataTexture index: i + 32, j + 32

// Facade atlas columns (8 distinct architectural materials/styles)
export const STYLE = Object.freeze({
  CYBER_CYAN: 0,     // Cyber commercial tower (cyan/blue neon + vertical signs)
  CYBER_MAGENTA: 1,  // Susukino entertainment slab (magenta/amber dense signs)
  GLASS_CURTAIN: 2,  // Sleek glass curtain-wall office tower (mullions + lit atrium floors)
  JR_MONOLITH: 3,    // Vertical-louvered mega-skyscraper (JR Tower / Station spine style)
  NEO_ARCOLOGY: 4,   // 2091 futuristic megastructure (diagonal bracing + holo-bands + cryo-fins)
  MEIJI_BRICK: 5,    // Meiji red-brick heritage (white stone quoins + arched windows)
  TAISHO_STONE: 6,   // Taisho Neo-Renaissance granite/stone civic architecture
  STATION_TECH: 7    // Maglev station concourse / industrial quantum structure
});

// Ground surface zones for shader reflections & Carol 2D blueprint rendering
export const ZONE = Object.freeze({
  STREET: 0,
  AKAPLA: 1,      // Kita-3 mirror-wet brick promenade & Red Brick Hall courtyard
  ODORI: 2,       // Odori Park green/snow corridor & fountain plazas
  CANAL: 3,       // Sosei River cyber-canal
  STATION: 4,     // Sapporo Central Maglev Station concourse & plazas
  ARCADE: 5,      // Tanukikoji covered cyber-arcade
  PIT: 6,         // East-1 sunken quantum redevelopment mega-pit
  FOREST: 7       // Hokudai Botanical / Campus Ginkgo / Moiwa forest
});

export const SEASONS = Object.freeze([
  {
    id: 'winter', label: '冬', sub: 'WHITEOUT', tempNight: '−12°C', tempDay: '−6°C',
    foliageA: 0x223d58, foliageB: 0xdff0ff, deciduousA: 0x4b5c78, deciduousB: 0xe6f4ff,
    parkGround: [0.76, 0.85, 0.96], curbSnow: 1.0, mtnSnow: 0.95,
    particleColor: 0xf2fbff, particleDay: 0xffffff, particleSize: 0.075, fallSpeed: 3.8, windSpeed: 2.2
  },
  {
    id: 'spring', label: '春', sub: 'SAKURA / LILAC', tempNight: '+7°C', tempDay: '+14°C',
    foliageA: 0x2e6a56, foliageB: 0x62a87c, deciduousA: 0xf08ab8, deciduousB: 0xf9c6df,
    parkGround: [0.27, 0.48, 0.34], curbSnow: 0.0, mtnSnow: 0.58,
    particleColor: 0xffb7d9, particleDay: 0xffcce6, particleSize: 0.085, fallSpeed: 1.6, windSpeed: 2.7
  },
  {
    id: 'summer', label: '夏', sub: 'EMERALD SOLSTICE', tempNight: '+19°C', tempDay: '+26°C',
    foliageA: 0x1d5b43, foliageB: 0x399b68, deciduousA: 0x288454, deciduousB: 0x5cc476,
    parkGround: [0.20, 0.46, 0.28], curbSnow: 0.0, mtnSnow: 0.12,
    particleColor: 0x7effd4, particleDay: 0xd8fff0, particleSize: 0.06, fallSpeed: -0.45, windSpeed: 0.9
  },
  {
    id: 'autumn', label: '秋', sub: 'GOLDEN GINKGO', tempNight: '+5°C', tempDay: '+11°C',
    foliageA: 0x2c4f45, foliageB: 0x7a6539, deciduousA: 0xe89b25, deciduousB: 0xd9482b,
    parkGround: [0.42, 0.37, 0.24], curbSnow: 0.0, mtnSnow: 0.45,
    particleColor: 0xffb84a, particleDay: 0xffe07d, particleSize: 0.085, fallSpeed: 2.1, windSpeed: 2.4
  }
]);

export const TIMES = Object.freeze([
  {
    id: 'night', label: '夜', sub: '23:40',
    sky: 0x091128, fog: 0x162449, fogDensity: 0.0082,
    horizon: 0x274178, sunDir: [0.18, 0.38, -0.91], sunColor: 0xffdfc8,
    ambient: 0.34, sunIntensity: 0.25, emissiveBoost: 1.0, reflectionBoost: 1.0, treeLed: 1.0
  },
  {
    id: 'morning', label: '朝', sub: '06:45',
    sky: 0x8cb9e2, fog: 0xa9cde9, fogDensity: 0.0056,
    horizon: 0xffe3c4, sunDir: [0.68, 0.42, -0.60], sunColor: 0xfff3dc,
    ambient: 0.84, sunIntensity: 0.95, emissiveBoost: 0.28, reflectionBoost: 0.68, treeLed: 0.08
  }
]);

// Curated destinations inspired by Sapporo Station & Central Sapporo landmarks
export const PLACES = Object.freeze([
  {name: '札幌中央超電導駅', sub: '南口広場・JRモノリス', i: 0, j: -5, x: -12, y: 0, z: -206, yaw: 0.08, pitch: 0.19, tag: '駅・近未来'},
  {name: '北3条アカプラ・赤れんが', sub: '旧道庁・鏡面並木広場', i: -2, j: -3, x: -62, y: 0, z: -110, yaw: 1.57, pitch: 0.07, tag: '明治建築'},
  {name: '札幌駅前通・量子コア', sub: '再開発メガピット・高層群', i: 1, j: -4, x: 22, y: 0, z: -176, yaw: -0.45, pitch: -0.14, tag: '近未来・ガラス'},
  {name: '大通サイバーパーク', sub: '電脳テレビ塔・噴水回廊', i: 0, j: 0, x: 18, y: 0, z: 22, yaw: 1.57, pitch: 0.11, tag: '公園・展望'},
  {name: '電脳時計台・北1条', sub: '明治演武場とガラス摩天楼', i: 1, j: -2, x: 42, y: 0, z: -64, yaw: -1.57, pitch: 0.12, tag: '明治・ガラス'},
  {name: '創成イースト赤煉瓦工廠', sub: '開拓麦酒館・プラズマ煙突', i: 5, j: -4, x: 206, y: 0, z: -154, yaw: -1.57, pitch: 0.14, tag: '明治・近未来'},
  {name: '駅北口・北大イチョウ並木', sub: '北辰博物堂・バイオ樹海', i: -3, j: -8, x: -110, y: 0, z: -330, yaw: 0.72, pitch: 0.09, tag: '大正・並木'},
  {name: '狸小路・薄野電脳街', sub: 'ガラス天蓋アーケード・不夜城', i: -1, j: 3, x: -22, y: 0, z: 132, yaw: 3.10, pitch: 0.14, tag: '電脳歓楽街'},
  {name: '豊平大正公会堂', sub: '双塔ネオルネサンス殿堂', i: -3, j: 5, x: -110, y: 0, z: 218, yaw: 3.14, pitch: 0.11, tag: '大正建築'},
  {name: '創成川サイバー運河', sub: 'ネオン護岸・リニア東高架', i: 2, j: -1, x: 96, y: 0, z: -22, yaw: 0.12, pitch: 0.08, tag: '運河・高架'}
]);

function hash2(i, j, salt = 0) {
  let n = Math.imul(i + 317, 374761393) ^ Math.imul(j - 541, 668265263) ^ Math.imul(salt + 19, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function districtName(i, j) {
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID) return '石狩雪原・外縁';
  if (j >= -7 && j <= -5 && i >= -4 && i <= 3) return '札幌中央超電導駅';
  if (i === 2 && j === -5) return '東一丁目・量子再開発コア';
  if (j === -3 && i >= -5 && i <= -2) return '北3条アカプラ・赤れんが庁舎';
  if (i === 1 && j === -2) return '北1条・電脳時計台街区';
  if (i === 2) return '創成川サイバー運河';
  if (j === 0 && i >= -9 && i <= 1) return '大通サイバーパーク';
  if (i === -9 && j === 0) return '大通西・大正資料館';
  if (i >= 4 && i <= 7 && j >= -5 && j <= -3) return '創成イースト・赤煉瓦工廠';
  if (j <= -8 && i <= -4) return '北大イチョウ並木・植物樹海';
  if (j <= -8) return '札幌駅北口・北辰街区';
  if (i <= -7 && j >= -5 && j <= -2) return '旧道庁西・植物園樹海';
  if (j === 2 && i >= -4 && i <= 1) return '狸小路電脳アーケード';
  if (i === -3 && j === 5) return '南5条・大正白石公会堂';
  if (j >= 3 && i >= -4 && i <= 1) return '薄野電脳歓楽街';
  if (i >= 3) return '創成イースト・近未来特区';
  if (i <= -10) return '円山・藻岩山麓樹海';
  return i === -1 || i === 0 ? '札幌駅前通・中央街区' : '北都オフィス街区';
}

// Memoized cell descriptor cache so 3D streaming, collision, shader baking, and Carol 2D radar agree 100%.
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
  const out = {
    i, j, cx, cz,
    zone: ZONE.STREET,
    kind: 'city',        // 'city' | 'landmark' | 'park' | 'canal' | 'plaza' | 'pit' | 'forest'
    landmark: null,
    buildings: [],       // {x, z, w, d, h, y0, style, accent, roofType, glass, cant, spire, bridge}
    colliders: [],       // 2D Carol AABB boxes {x, y, w, h} in world XZ
    trees: [],           // {x, z, s, deciduous, led}
    reflectH: 0,         // Representative height for fast GPU DDA street reflections
    reflectStyle: 0,
    reflectW: 13
  };

  const addBox = (bx, bz, bw, bd, bh, style, opts = {}) => {
    const y0 = opts.y0 || 0;
    const b = {
      x: bx, z: bz, w: bw, d: bd, h: bh, y0, style,
      accent: opts.accent ?? (style === STYLE.GLASS_CURTAIN ? 0x62f4ff : style === STYLE.CYBER_MAGENTA ? 0xff2f8e : style === STYLE.MEIJI_BRICK ? 0xffbe73 : style === STYLE.TAISHO_STONE ? 0x9be7ff : 0x29f2ff),
      roofType: opts.roofType || 'flat', // 'flat' | 'stepped' | 'spire' | 'mast' | 'helipad' | 'slant' | 'holoRing'
      sign: opts.sign || false,
      podium: opts.podium || false
    };
    out.buildings.push(b);
    if (opts.solid !== false && y0 < 2.5) {
      out.colliders.push({x: bx - bw * 0.5, y: bz - bd * 0.5, w: bw, h: bd});
    }
    if (bh + y0 > out.reflectH) {
      out.reflectH = Math.min(180, bh + y0);
      out.reflectStyle = style;
      out.reflectW = Math.max(bw, bd) * 0.5;
    }
  };

  const addTree = (tx, tz, s = 1, deciduous = false, led = false) => {
    out.trees.push({x: tx, z: tz, s, deciduous, led});
  };

  // Outer snowy plain / western foothills
  if (Math.abs(i) > HALF_GRID || Math.abs(j) > HALF_GRID || i < -15 || (i < -11 && j > 4)) {
    out.zone = ZONE.FOREST;
    out.kind = 'forest';
    const count = i < -14 ? 11 : 6;
    for (let k = 0; k < count; k++) {
      const tx = cx + (hash2(i, j, 10 + k) - 0.5) * 32;
      const tz = cz + (hash2(i, j, 30 + k) - 0.5) * 32;
      addTree(tx, tz, 0.7 + hash2(i, j, 50 + k) * 0.95, hash2(i, j, 70 + k) > 0.68, false);
    }
    return out;
  }

  // 1. Sosei Cyber-Canal (i === 2, running North-South with bridges on avenues)
  if (i === 2) {
    out.zone = ZONE.CANAL;
    out.kind = 'canal';
    // Canal water occupies center 20m of cell; cross-bridges remain open at top/bottom road margins
    out.colliders.push({x: cx - 9.5, y: cz - 14.5, w: 19, h: 29});
    if (j === -7) {
      // Continuous 4-track elevated superconducting Maglev bridge spanning over Sosei Canal!
      addBox(cx, -280, 44, 39, 1.3, STYLE.STATION_TECH, {y0: 11.4, solid: false, accent: 0x3ef5ff});
      return out;
    }
    for (const side of [-13.5, 13.5]) {
      addTree(cx + side, cz - 8, 0.75, true, j >= -4 && j <= 2);
      addTree(cx + side, cz + 8, 0.75, true, j >= -4 && j <= 2);
    }
    return out;
  }

  // 2. SAPPORO CENTRAL MAGLEV MEGA-STATION (j === -6 & j === -7, i in -4..3)
  if ((j === -6 || j === -7) && i >= -4 && i <= 3) {
    out.zone = ZONE.STATION;
    out.kind = 'landmark';
    if (i >= -2 && i <= 1) {
      // Unified hollow 3-level Neo Sapporo Station + Station Building Mall + JR Monolith (web/station.js + web/interiors.js)
      out.openWorld = true;
      if (i === 1 && j === -6) {
        out.landmark = 'jr_monolith';
        out.reflectH = 172;
        out.reflectStyle = STYLE.JR_MONOLITH;
        out.reflectW = 15;
      } else if (j === -7) {
        out.landmark = 'maglev_platform';
        out.reflectH = 23;
        out.reflectStyle = STYLE.STATION_TECH;
        out.reflectW = 22;
      } else {
        out.landmark = 'station_concourse';
        out.reflectH = 28;
        out.reflectStyle = STYLE.STATION_TECH;
        out.reflectW = 22;
      }
      return out;
    }
    if (i === -3 && j === -6) {
      // West Wing Daimaru-inspired Glass Curtain Department Podium + Offset Tower
      out.landmark = 'station_west_wing';
      addBox(cx - 1, cz + 2, 31, 26, 30, STYLE.GLASS_CURTAIN, {podium: true, accent: 0x70f3ff});
      addBox(cx - 5, cz - 2, 17, 16, 38, STYLE.GLASS_CURTAIN, {y0: 30, roofType: 'helipad', accent: 0x84f7ff});
      return out;
    }
    if (j === -7) {
      // Continuous 4-track elevated viaduct wings flanking station core
      out.landmark = 'maglev_platform';
      addBox(cx, -280, 44, 39, 1.3, STYLE.STATION_TECH, {y0: 11.4, solid: false, accent: 0x3ef5ff});
      addBox(cx - 14, -280, 4, 24, 11.4, STYLE.STATION_TECH, {accent: 0xff4992});
      addBox(cx + 14, -280, 4, 24, 11.4, STYLE.STATION_TECH, {accent: 0x3ef5ff});
      return out;
    }
    if (i === 3 && j === -6) {
      addBox(cx, cz + 1, 28, 26, 62, STYLE.NEO_ARCOLOGY, {roofType: 'slant', sign: true, accent: 0x2cf5ff});
    }
    return out;
  }

  // East-West 4-Track Elevated Superconducting Maglev Viaduct extending across the whole city along j === -7!
  if (j === -7) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = 'maglev_viaduct';
    addBox(cx, -280, 44, 39, 1.3, STYLE.STATION_TECH, {y0: 11.4, solid: false, accent: 0x3ef5ff});
    addBox(cx, -280, 3.6, 18, 11.4, STYLE.STATION_TECH, {accent: 0x3ef5ff});
    return out;
  }

  // 3. Station South Plaza (i in -1..0, j === -5) & North Transit Plaza (i in -2..0, j === -8)
  if ((i === -1 || i === 0) && j === -5) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = i === -1 ? 'south_plaza_west' : 'south_plaza_east';
    // Apia-style glowing glass skylight domes & transit clock monument, largely walkable!
    addBox(cx + (i === -1 ? -8 : 8), cz - 4, 9, 7, 3.6, STYLE.GLASS_CURTAIN, {accent: 0x74fbff});
    addTree(cx - 13, cz + 10, 0.85, true, true);
    addTree(cx + 13, cz + 10, 0.85, true, true);
    return out;
  }
  if (j === -8 && i >= -2 && i <= 0) {
    out.zone = ZONE.STATION;
    out.kind = 'plaza';
    out.landmark = 'north_plaza';
    if (i === -1) addBox(cx, cz - 2, 10, 6, 4.2, STYLE.GLASS_CURTAIN, {accent: 0x5ff8ff});
    addTree(cx - 12, cz + 8, 0.9, true, true);
    addTree(cx + 12, cz - 8, 0.9, true, true);
    return out;
  }
  // Asymmetric North Exit East High-Rise (i === 1, j === -8)
  if (i === 1 && j === -8) {
    out.landmark = 'north_glass_spire';
    addBox(cx + 3, cz - 2, 21, 22, 118, STYLE.GLASS_CURTAIN, {roofType: 'spire', sign: true, accent: 0x53f6ff});
    addBox(cx - 10, cz + 7, 11, 13, 28, STYLE.NEO_ARCOLOGY, {accent: 0xff4992});
    return out;
  }

  // 4. Image 2 Foreground: East-1 Sunken Quantum Redevelopment Mega-Pit & Cyber-Cranes (i === 1..2, let's place at i === 1, j === -5 right next to South Plaza & JR Monolith!)
  if (i === 1 && j === -5) {
    out.zone = ZONE.PIT;
    out.kind = 'pit';
    out.landmark = 'quantum_pit';
    // Perimeter safety parapet enclosing the sunken reactor/construction pit
    out.colliders.push({x: cx - 15, y: cz - 15, w: 30, h: 30});
    out.reflectH = 38;
    out.reflectStyle = STYLE.NEO_ARCOLOGY;
    return out;
  }

  // 5. Image 1: KITA-3 "AKAPLA" MIRROR AVENUE & MEIJI RED BRICK GOVERNMENT HALL (j === -3, i in -5..-2)
  if (j === -3 && (i === -2 || i === -3)) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'plaza';
    out.landmark = 'akapla_avenue';
    // Sleek glass curtain-wall atrium buildings flanking North & South edges, leaving wide reflective central vista!
    addBox(cx, cz - 15.5, 34, 8.5, i === -2 ? 56 : 42, STYLE.GLASS_CURTAIN, {accent: 0x67f4ff});
    addBox(cx, cz + 15.5, 34, 8.5, i === -2 ? 48 : 36, STYLE.GLASS_CURTAIN, {accent: 0xffcb78});
    // Double rows of LED-illuminated avenue trees along the mirror promenade!
    for (const tx of [-13, -4.5, 4.5, 13]) {
      addTree(cx + tx, cz - 8.2, 1.05, true, true);
      addTree(cx + tx, cz + 8.2, 1.05, true, true);
    }
    return out;
  }
  if ((i === -4 || i === -5) && j === -3) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    if (i === -4) {
      // Forecourt garden & iron/brick gate leading to Red Brick Hall
      out.landmark = 'akarenga_forecourt';
      for (const tz of [-13, -7, 7, 13]) {
        addTree(cx - 8, cz + tz, 1.1, true, true);
        addTree(cx + 8, cz + tz, 1.05, false, true);
      }
      return out;
    }
    // i === -5, j === -3: MEIJI HERITAGE #1 — FORMER HOKKAIDO GOV OFFICE "RED BRICK HALL" (赤れんが庁舎)
    // Hollow walk-in architecture provided by web/interiors.js
    out.landmark = 'akarenga_hall';
    out.openWorld = true;
    out.reflectH = 34; // Includes central copper octagonal dome height for Akapla mirror reflection!
    out.reflectStyle = STYLE.MEIJI_BRICK;
    out.reflectW = 17;
    addTree(cx + 13, cz - 15, 1.1, false, true);
    addTree(cx + 13, cz + 15, 1.1, false, true);
    return out;
  }
  // Botanical garden / former gov west park behind Akarenga (i in -10..-6, j in -4..-2)
  if (i <= -6 && i >= -10 && j >= -4 && j <= -2) {
    if (i === -6 && (j === -4 || j === -2)) {
      // Asymmetric modern dark-glass tower peeking behind Red Brick Hall (just like Image 1!)
      addBox(cx - 3, cz + (j === -4 ? -3 : 3), 21, 21, j === -4 ? 92 : 68, STYLE.JR_MONOLITH, {roofType: 'stepped', accent: 0x62e8ff});
      addTree(cx + 11, cz, 1.0, true, false);
      return out;
    }
    out.zone = ZONE.FOREST;
    out.kind = 'forest';
    if (i === -8 && j === -3) {
      // Cyber Bio-Conservatory Glass Greenhouse inside Botanical Garden
      out.landmark = 'bio_conservatory';
      addBox(cx, cz, 22, 16, 14, STYLE.GLASS_CURTAIN, {accent: 0x6effb8});
    }
    for (let k = 0; k < 8; k++) {
      addTree(cx + (hash2(i, j, 11 + k) - 0.5) * 30, cz + (hash2(i, j, 29 + k) - 0.5) * 30, 0.85 + hash2(i, j, 41 + k) * 0.7, k % 2 === 0, false);
    }
    return out;
  }

  // 6. MEIJI HERITAGE #2 — SAPPORO CYBER CLOCK HALL (電脳時計台) at i === 1, j === -2
  if (i === 1 && j === -2) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = 'clock_tower';
    out.openWorld = true;
    out.reflectH = 26;
    out.reflectStyle = STYLE.TAISHO_STONE;
    out.reflectW = 11;
    for (const [tx, tz] of [[-13, -11], [-13, 12], [11, -11], [12, 12]]) addTree(cx + tx, cz + tz, 0.95, true, true);
    return out;
  }

  // 7. MEIJI HERITAGE #3 — SOSEI EAST RED-BRICK BREWHOUSE & CRYO-FOUNDRY (開拓赤煉瓦麦酒工廠) at i in 5..6, j === -4
  if ((i === 5 || i === 6) && j === -4) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = i === 5 ? 'brewery_west' : 'brewery_east';
    if (i === 5) {
      // Hollow walk-in Quantum Brewhouse & 48m chimney provided by web/interiors.js
      out.openWorld = true;
      out.reflectH = 46;
      out.reflectStyle = STYLE.MEIJI_BRICK;
      out.reflectW = 15;
    } else {
      addBox(cx - 4, cz, 24, 28, 19, STYLE.MEIJI_BRICK, {accent: 0xffa952});
      addTree(cx + 12, cz - 10, 1.0, false, true);
      addTree(cx + 12, cz + 10, 1.0, true, true);
    }
    return out;
  }

  // 8. HOKUDAI CAMPUS GINKGO AVENUE & TAISHO MUSEUM (Northwest: j <= -8, i <= -4)
  if (j <= -8 && i <= -4) {
    out.zone = ZONE.FOREST;
    if (i === -6 && j === -9) {
      // TAISHO HERITAGE #4 — HOKUSHIN NATURAL ARCHIVE HALL (旧理学部風・大正博物堂)
      out.kind = 'landmark';
      out.landmark = 'hokudai_hall';
      addBox(cx, cz, 28, 18, 18, STYLE.TAISHO_STONE, {accent: 0x8cf6ff});
      addTree(cx - 14, cz + 13, 1.1, true, true);
      addTree(cx + 14, cz + 13, 1.1, true, true);
      return out;
    }
    if (j === -10 && i >= -12 && i <= -4) {
      // Famous Hokudai Golden Ginkgo Avenue (北13条イチョウ並木)
      out.kind = 'park';
      out.landmark = 'ginkgo_avenue';
      for (const tx of [-14, -5, 5, 14]) {
        addTree(cx + tx, cz - 10, 1.2, true, true);
        addTree(cx + tx, cz + 10, 1.2, true, true);
      }
      return out;
    }
    if (i === -5 && j === -11) {
      // Hokudai Bio-Quantum Research Dome Tower
      addBox(cx, cz, 22, 22, 54, STYLE.GLASS_CURTAIN, {roofType: 'holoRing', accent: 0x6dffb3});
      return out;
    }
    out.kind = 'forest';
    for (let k = 0; k < 7; k++) {
      addTree(cx + (hash2(i, j, 15 + k) - 0.5) * 30, cz + (hash2(i, j, 35 + k) - 0.5) * 30, 0.8 + hash2(i, j, 55 + k) * 0.7, true, false);
    }
    return out;
  }

  // 9. Image 4: ODORI CYBER-PARK, 2091 TV SPIRE & TAISHO ARCHIVE CHATEAU (j === 0, i in -9..1)
  if (j === 0 && i >= -9 && i <= 1) {
    out.zone = ZONE.ODORI;
    if (i === 1) {
      // 2091 SAPPORO CYBER TV SPIRE + 90m Sky Deck (hollow open-world architecture in interiors.js)
      out.kind = 'landmark';
      out.landmark = 'tv_tower';
      out.openWorld = true;
      out.reflectH = 142;
      out.reflectStyle = STYLE.CYBER_MAGENTA;
      out.reflectW = 10;
      return out;
    }
    if (i === -9) {
      // TAISHO HERITAGE #5 — ODORI WEST STONE ARCHIVE CHATEAU (旧控訴院・大通資料館)
      out.kind = 'landmark';
      out.landmark = 'odori_archive';
      addBox(cx - 3, cz, 19, 32, 16.5, STYLE.TAISHO_STONE, {accent: 0xffd18c});
      addBox(cx + 6, cz, 6, 11, 18.5, STYLE.MEIJI_BRICK, {accent: 0xffd18c});
      addTree(cx + 12, cz - 12, 1.0, true, true);
      addTree(cx + 12, cz + 12, 1.0, true, true);
      return out;
    }
    out.kind = 'park';
    out.landmark = (i === -1 || i === -4 || i === -7) ? 'odori_fountain' : 'odori_promenade';
    if (out.landmark === 'odori_fountain') {
      // Circular fountain basin collider in center
      out.colliders.push({x: cx - 5.5, y: cz - 5.5, w: 11, h: 11});
    }
    for (const tx of [-14, -5, 5, 14]) {
      addTree(cx + tx, cz - 13.5, 1.05, true, i >= -3);
      addTree(cx + tx, cz + 13.5, 1.05, true, i >= -3);
    }
    return out;
  }

  // 10. TAISHO HERITAGE #6 — GRAND TWIN-TURRET CIVIC HALL (豊平大正公会堂) at i === -3, j === 5
  if (i === -3 && j === 5) {
    out.zone = ZONE.AKAPLA;
    out.kind = 'landmark';
    out.landmark = 'taisho_civic_hall';
    out.openWorld = true;
    out.reflectH = 32;
    out.reflectStyle = STYLE.TAISHO_STONE;
    out.reflectW = 16;
    addTree(cx - 15, cz + 14, 1.0, true, true);
    addTree(cx + 15, cz + 14, 1.0, true, true);
    return out;
  }

  // 11. Curated Iconic Towers around Ekimae-dori & Odori (recreating Images 2, 3, 4!)
  if (i === 0 && j === -4) {
    // Image 3 Right / Image 1 Left: Towering Ekimae-dori Louvered Glass Skyscraper + Low Atrium Wing
    addBox(cx - 4, cz - 3, 21, 22, 134, STYLE.JR_MONOLITH, {roofType: 'stepped', sign: true, accent: 0x3bf5ff});
    addBox(cx + 10, cz + 6, 11, 18, 34, STYLE.GLASS_CURTAIN, {accent: 0xffcf7d});
    return out;
  }
  if (i === -2 && j === -1) {
    // Image 4 Right-North of Odori: Glass Curtain Office Tower with Giant Red-and-White Broadcast Lattice Mast!
    out.landmark = 'broadcast_glass_tower';
    addBox(cx + 2, cz + 3, 23, 21, 86, STYLE.GLASS_CURTAIN, {roofType: 'mast', sign: true, accent: 0x56f6ff});
    addBox(cx - 11, cz - 6, 11, 17, 44, STYLE.CYBER_CYAN, {accent: 0x3df5ff});
    return out;
  }
  if (i === -1 && j === 1) {
    // Image 4 Left-South of Odori: Department Store Podium with Iconic Rooftop Billboard Cube (Marui/Parco 2091)
    out.landmark = 'odori_dept_cube';
    addBox(cx, cz - 2, 30, 26, 46, STYLE.CYBER_CYAN, {roofType: 'stepped', sign: true, accent: 0xff4590});
    return out;
  }

  // 12. TANUKIKOJI COVERED CYBER-ARCADE (j === 2, i in -4..1)
  if (j === 2 && i >= -4 && i <= 1) {
    out.zone = ZONE.ARCADE;
    // Asymmetric North & South narrow arcade shop-towers with a walkable translucent cyber-vaulted arcade alley down z = cz!
    const hN = 28 + Math.floor(r0 * 38);
    const hS = 24 + Math.floor(r1 * 46);
    addBox(cx - 5, cz - 10.5, 19, 10, hN, r2 > 0.5 ? STYLE.CYBER_MAGENTA : STYLE.CYBER_CYAN, {sign: true, accent: 0xff3b94});
    addBox(cx + 9, cz - 10.5, 11, 10, hN * 0.72, STYLE.GLASS_CURTAIN, {sign: true, accent: 0x45f8ff});
    addBox(cx + 4, cz + 10.5, 21, 10, hS, STYLE.CYBER_MAGENTA, {sign: true, accent: 0xffb83d});
    addBox(cx - 10, cz + 10.5, 9, 10, hS * 1.18, STYLE.NEO_ARCOLOGY, {sign: true, accent: 0x45f8ff});
    // Translucent vaulted arcade roof spanning over the central East-West pedestrian street (y0 = 10.5m, walkable underneath!)
    addBox(cx, cz, 44, 10.5, 2.4, STYLE.GLASS_CURTAIN, {y0: 10.5, solid: false, accent: 0x62fbff});
    return out;
  }

  // 13. PROCEDURAL ASYMMETRIC CITY BLOCKS (Regular Grid, Strong Architectural & Massing Asymmetry!)
  // Determine district character:
  const isSusukino = j >= 3 && j <= 8 && i >= -4 && i <= 1;
  const isEkimae = (i === -1 || i === 0) && j >= -4 && j <= 6;
  const isSoseiEast = i >= 3;
  const isCoreNorth = j >= -5 && j <= -1 && i >= -4 && i <= 1;

  // Occasional pocket cyber-plaza so the grid breathes asymmetrically
  if (!isEkimae && ((i * 7 + j * 13 + 400) % 19 === 0)) {
    out.kind = 'park';
    out.zone = ZONE.ODORI;
    addBox(cx + (r0 > 0.5 ? 8 : -8), cz + (r1 > 0.5 ? -7 : 7), 13, 13, 48 + r2 * 44, STYLE.GLASS_CURTAIN, {roofType: 'slant', accent: 0x5ff8ff});
    for (let k = 0; k < 5; k++) {
      addTree(cx + (r0 > 0.5 ? -9 : 9) + (k % 2) * 6 - 3, cz - 10 + k * 5, 0.9, true, true);
    }
    return out;
  }

  if (isSusukino) {
    // Susukino: 3 to 4 tightly packed narrow asymmetric neon towers with narrow cyber-alleyways & glowing billboards!
    const h1 = 36 + Math.floor(r0 * 52);
    const h2 = 24 + Math.floor(r1 * 42);
    const h3 = 44 + Math.floor(r2 * 64);
    const h4 = 20 + Math.floor(r3 * 34);
    addBox(cx - 7.5, cz - 7, 14, 13, h1, STYLE.CYBER_MAGENTA, {sign: true, roofType: r0 > 0.6 ? 'holoRing' : 'flat', accent: 0xff2e8c});
    addBox(cx + 8, cz - 7.5, 13, 12, h2, r1 > 0.5 ? STYLE.CYBER_CYAN : STYLE.GLASS_CURTAIN, {sign: true, accent: 0x37f6ff});
    addBox(cx - 8, cz + 7.5, 13, 12, h4, STYLE.CYBER_CYAN, {sign: true, accent: 0xffbc3b});
    addBox(cx + 7, cz + 7, 15, 13, h3, r2 > 0.45 ? STYLE.NEO_ARCOLOGY : STYLE.CYBER_MAGENTA, {sign: true, roofType: 'spire', accent: 0xff2e8c});
    return out;
  }

  if (isSoseiEast) {
    // Sosei East Neo-2091 Special Zone: Bold futuristic arcologies, diagonal-braced megastructures, glass data monoliths!
    const archetype = Math.floor(r0 * 3);
    const distScale = Math.max(0.45, 1.15 - Math.hypot(i - 4, j + 2) * 0.045);
    if (archetype === 0) {
      // Ziggurat Arcology with offset holographic ring spire
      const hBase = Math.round((26 + r1 * 22) * distScale);
      const hTop = Math.round((56 + r2 * 76) * distScale);
      addBox(cx, cz, 29, 27, hBase, STYLE.NEO_ARCOLOGY, {podium: true, accent: 0x2ef6ff});
      addBox(cx + (r3 > 0.5 ? 5 : -5), cz + (r1 > 0.5 ? -4 : 4), 16, 16, hTop, STYLE.NEO_ARCOLOGY, {y0: hBase, roofType: 'holoRing', sign: true, accent: 0x3df7ff});
    } else if (archetype === 1) {
      // Twin unequal glass + cyber monoliths linked by high skybridge!
      const hA = Math.round((68 + r1 * 72) * distScale);
      const hB = Math.round((42 + r2 * 44) * distScale);
      addBox(cx - 7.5, cz - 2, 13, 24, hA, STYLE.GLASS_CURTAIN, {roofType: 'slant', sign: true, accent: 0x62f8ff});
      addBox(cx + 8.5, cz + 3, 12, 19, hB, STYLE.NEO_ARCOLOGY, {roofType: 'helipad', accent: 0xff4593});
      if (hB > 34) addBox(cx + 0.5, cz, 8, 6, 4.5, STYLE.GLASS_CURTAIN, {y0: Math.min(hA, hB) * 0.65, solid: false, accent: 0x62f8ff});
    } else {
      // L-shaped low tech-lab + corner needle spire
      addBox(cx - 5, cz + 6, 19, 14, 24, STYLE.STATION_TECH, {accent: 0xffb338});
      addBox(cx + 6, cz - 5, 16, 18, Math.round((58 + r2 * 64) * distScale), STYLE.GLASS_CURTAIN, {roofType: 'spire', sign: true, accent: 0x45f7ff});
    }
    return out;
  }

  // Central / West / North Urban Grid: Strong East-vs-West & Corner-Offset Asymmetry!
  const centrality = Math.max(0.36, 1.18 - Math.hypot(i * 0.9, (j + 2) * 0.75) * 0.055);
  const pattern = Math.floor(r0 * 4);

  if (pattern === 0 || isEkimae) {
    // High-rise glass or louvered tower pushed toward avenue corner + lower flanking commercial wing
    const eastSide = i >= 0;
    const mainStyle = r1 > 0.52 ? STYLE.GLASS_CURTAIN : (isCoreNorth ? STYLE.JR_MONOLITH : STYLE.CYBER_CYAN);
    const mainH = Math.round((isEkimae ? (eastSide ? 84 + r2 * 58 : 54 + r2 * 44) : 52 + r2 * 66) * centrality);
    const subH = Math.round((24 + r3 * 30) * centrality);
    const ox = r1 > 0.5 ? -5.5 : 5.5;
    const oz = r2 > 0.5 ? -4.5 : 4.5;
    addBox(cx + ox, cz + oz, 17, 18, mainH, mainStyle, {
      roofType: r3 > 0.72 ? 'spire' : r3 > 0.4 ? 'stepped' : 'helipad',
      sign: true,
      accent: mainStyle === STYLE.GLASS_CURTAIN ? 0x67f6ff : 0x2df2ff
    });
    addBox(cx - ox * 1.15, cz - oz * 1.1, 13, 15, subH, r0 > 0.5 ? STYLE.CYBER_CYAN : STYLE.NEO_ARCOLOGY, {
      sign: true,
      accent: r0 > 0.5 ? 0xffbe42 : 0xff3d91
    });
    if (r2 > 0.65) addTree(cx - ox * 1.4, cz + oz * 1.5, 0.85, true, isCoreNorth);
  } else if (pattern === 1) {
    // Futuristic stepped mega-podium with cantilevered glass upper prism
    const baseH = Math.round((20 + r1 * 16) * centrality);
    const towerH = Math.round((54 + r2 * 70) * centrality);
    addBox(cx - 1, cz + 1, 27, 25, baseH, STYLE.CYBER_CYAN, {podium: true, sign: true, accent: 0x3ef5ff});
    addBox(cx + (r3 > 0.5 ? 4.5 : -4.5), cz - 3, 16, 16, towerH, r1 > 0.4 ? STYLE.GLASS_CURTAIN : STYLE.NEO_ARCOLOGY, {
      y0: baseH,
      roofType: r2 > 0.6 ? 'slant' : 'holoRing',
      accent: 0x6cfaff
    });
  } else if (pattern === 2) {
    // Three asymmetric mid-to-high slabs with setback courtyard
    const hA = Math.round((46 + r1 * 52) * centrality);
    const hB = Math.round((30 + r2 * 36) * centrality);
    const hC = Math.round((22 + r3 * 28) * centrality);
    addBox(cx - 7, cz - 5, 14, 17, hA, STYLE.JR_MONOLITH, {roofType: 'stepped', sign: true, accent: 0x47f5ff});
    addBox(cx + 8, cz - 6, 12, 14, hB, STYLE.GLASS_CURTAIN, {accent: 0x7efaff});
    addBox(cx + 3, cz + 8.5, 22, 11, hC, STYLE.CYBER_MAGENTA, {sign: true, accent: 0xff3d91});
  } else {
    // Futuristic Diagonal/Neo-2091 Monolith + corner pocket plaza trees
    const hM = Math.round((60 + r1 * 74) * centrality);
    const side = r2 > 0.5 ? 1 : -1;
    addBox(cx + side * 4, cz - side * 3, 20, 21, hM, r3 > 0.45 ? STYLE.NEO_ARCOLOGY : STYLE.GLASS_CURTAIN, {
      roofType: r1 > 0.75 ? 'mast' : 'spire',
      sign: true,
      accent: 0x39f7ff
    });
    addTree(cx - side * 11, cz + side * 10, 0.9, true, isCoreNorth);
    addTree(cx - side * 11, cz - side * 4, 0.85, false, false);
  }

  return out;
}

// Test whether a circular/box player footprint at (x, z) with radius r is clear of solid structures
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

// Build 64x64 RGBA8 lookup table for GPU wet-ground raytracing & zone coloring
export function buildCityDataTextureBuffer() {
  const data = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  for (let gy = 0; gy < MAP_SIZE; gy++) {
    for (let gx = 0; gx < MAP_SIZE; gx++) {
      const i = gx - 32, j = gy - 32;
      const cell = getCell(i, j);
      const idx = (gy * MAP_SIZE + gx) * 4;
      data[idx] = clamp(Math.round(cell.reflectH), 0, 255);
      data[idx + 1] = clamp(cell.reflectStyle, 0, 7);
      data[idx + 2] = clamp(Math.round(cell.reflectW * 8), 0, 255);
      data[idx + 3] = clamp(cell.zone, 0, 15);
    }
  }
  return data;
}

// Editable Neo Sapporo Station (駅ビル〜コンコース〜2F中二階〜3F 2面4線ホーム〜乗車可能な走る近未来列車)
// Pure zero-dependency ESM so both 3D WebGL (city.js) and Carol 2D (radar.js / game.js / classic.html) share it.
import {clamp} from './engine.js';
import {STYLE} from './map.js';

export const STATION_STORAGE_KEY = 'whiteout2091.station.v1';

export const TRACK_Z = Object.freeze([-262.7, -277.3, -282.7, -297.3]);
export const TRACK_DIR = Object.freeze([1, -1, 1, -1]);
export const PLATFORM_Y = 12.80;
export const MEZZANINE_Y = 6.80;
export const TRAIN_FLOOR_Y = 12.82;
export const CAR_LENGTH = 14.4;
export const CAR_GAP = 0.65;
export const CAR_WIDTH = 3.2;

export const DEFAULT_STATION_CONFIG = Object.freeze({
  stationName: 'NEO SAPPORO CENTRAL',
  stationTitleJa: 'ネオ札幌超電導駅',
  mallName: 'STELLAR 2091',
  notice: '超電導リニア全線平常運転 • ドア開時にそのまま乗車できます',
  accent: '#3ef8ff',
  subAccent: '#ff3f96',
  gateCount: 9,
  shopCount: 4,
  archRibs: 7,
  customProps: [],
  trains: [
    {
      name: '超電導はやぶさ 2091',
      dest: '新函館・東京',
      cars: 6,
      speed: 78,
      dwell: 11,
      nose: 'wedge',
      bodyColor: '#eef7ff',
      glowColor: '#36f8ff'
    },
    {
      name: 'エアポート快特 ZERO',
      dest: '新千歳エアポート',
      cars: 5,
      speed: 66,
      dwell: 10,
      nose: 'stream',
      bodyColor: '#dceeff',
      glowColor: '#4dffb8'
    },
    {
      name: '極光オーロラ超特急',
      dest: '稚内・サハリンゲート',
      cars: 7,
      speed: 92,
      dwell: 12,
      nose: 'wedge',
      bodyColor: '#192848',
      glowColor: '#ff3f96'
    },
    {
      name: 'ニセコ量子ライナー',
      dest: '小樽・倶知安',
      cars: 4,
      speed: 58,
      dwell: 9,
      nose: 'cyber',
      bodyColor: '#232044',
      glowColor: '#ffb83d'
    }
  ]
});

export const STATION_PRESETS = Object.freeze([
  {
    id: 'default',
    label: '標準 2091',
    config: DEFAULT_STATION_CONFIG
  },
  {
    id: 'crimson',
    label: '紅蓮シン・サッポロ',
    config: {
      ...DEFAULT_STATION_CONFIG,
      stationName: 'SHIN-SAPPORO // CRIMSON',
      stationTitleJa: '紅蓮新札幌ターミナル',
      mallName: 'AKATSUKI PLAZA',
      notice: '紅蓮特急シフト稼働中 • 1〜4番線フル開放・撮影推奨',
      accent: '#ff4270',
      subAccent: '#ffb83d',
      gateCount: 11,
      shopCount: 6,
      archRibs: 9,
      trains: [
        {name: '紅蓮エクスプレス', dest: '新東京中央', cars: 8, speed: 98, dwell: 10, nose: 'wedge', bodyColor: '#241421', glowColor: '#ff3355'},
        {name: '琥珀サンダー快特', dest: '新千歳第3滑走港', cars: 6, speed: 74, dwell: 9, nose: 'cyber', bodyColor: '#291c18', glowColor: '#ffb83d'},
        {name: '真紅ノヴァ', dest: '網走オービタル港', cars: 7, speed: 110, dwell: 11, nose: 'stream', bodyColor: '#3a1524', glowColor: '#ff66aa'},
        {name: '白銀リバイアサン', dest: '小樽海港ドーム', cars: 5, speed: 68, dwell: 10, nose: 'cyber', bodyColor: '#e8effa', glowColor: '#ff4270'}
      ]
    }
  },
  {
    id: 'aurora',
    label: 'オーロラ超特急',
    config: {
      ...DEFAULT_STATION_CONFIG,
      stationName: 'AURORA TERMINAL 2091',
      stationTitleJa: '極光北辰ステーション',
      mallName: 'BOREALIS SKY',
      notice: '極光シーズン特別ダイヤ • エメラルド＆バイオレット照明',
      accent: '#4dffbe',
      subAccent: '#b06cff',
      gateCount: 7,
      shopCount: 4,
      archRibs: 8,
      trains: [
        {name: '極光セラフィム', dest: '北極海軌道エレベータ', cars: 8, speed: 88, dwell: 12, nose: 'stream', bodyColor: '#0e2938', glowColor: '#4dffbe'},
        {name: '紫電リニア', dest: '函館ベイエリア', cars: 5, speed: 76, dwell: 10, nose: 'wedge', bodyColor: '#1d183b', glowColor: '#b06cff'},
        {name: '星屑ノクターン', dest: '富良野スターポート', cars: 6, speed: 64, dwell: 14, nose: 'stream', bodyColor: '#11203d', glowColor: '#58d8ff'},
        {name: '氷晶コミューター', dest: '石狩湾新港', cars: 4, speed: 54, dwell: 9, nose: 'cyber', bodyColor: '#dff7ff', glowColor: '#4dffbe'}
      ]
    }
  },
  {
    id: 'hyperpass',
    label: '600km/h 通過テスト',
    config: {
      ...DEFAULT_STATION_CONFIG,
      stationName: 'HYPERPASS TEST BED',
      stationTitleJa: '超電導高速通過試験駅',
      mallName: 'MACH LAB 2091',
      notice: '警告: 1〜4番線を高速列車がノンストップ通過中！安全柵の内側へ',
      accent: '#ffd84a',
      subAccent: '#3ef8ff',
      gateCount: 9,
      shopCount: 3,
      archRibs: 10,
      trains: [
        {name: '実験機 MACH-01', dest: 'ノンストップ通過', cars: 8, speed: 165, dwell: 0, nose: 'wedge', bodyColor: '#f5fbff', glowColor: '#ffd84a'},
        {name: '実験機 MACH-02', dest: 'ノンストップ通過', cars: 6, speed: 150, dwell: 0, nose: 'stream', bodyColor: '#142138', glowColor: '#3ef8ff'},
        {name: '実験機 MACH-03', dest: 'ノンストップ通過', cars: 10, speed: 180, dwell: 0, nose: 'wedge', bodyColor: '#1f1635', glowColor: '#ff3f96'},
        {name: '実験機 MACH-04', dest: 'ノンストップ通過', cars: 5, speed: 140, dwell: 0, nose: 'cyber', bodyColor: '#18363a', glowColor: '#4dffb8'}
      ]
    }
  }
]);

function isHexColor(v) {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function hexToNum(hex, fallback = 0x3ef8ff) {
  return isHexColor(hex) ? parseInt(hex.slice(1), 16) : fallback;
}

function safeStr(v, fallback, maxLen = 64) {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, maxLen) : fallback;
}

export function sanitizeStationConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_STATION_CONFIG;
  const trainsRaw = Array.isArray(src.trains) ? src.trains : [];
  const trains = [0, 1, 2, 3].map(idx => {
    const dt = d.trains[idx];
    const t = trainsRaw[idx] && typeof trainsRaw[idx] === 'object' ? trainsRaw[idx] : {};
    const nose = ['wedge', 'stream', 'cyber'].includes(t.nose) ? t.nose : dt.nose;
    return {
      name: safeStr(t.name, dt.name, 28),
      dest: safeStr(t.dest, dt.dest, 24),
      cars: clamp(Math.round(Number(t.cars) || dt.cars), 2, 10),
      speed: clamp(Number.isFinite(Number(t.speed)) ? Number(t.speed) : dt.speed, 20, 220),
      dwell: clamp(Number.isFinite(Number(t.dwell)) ? Number(t.dwell) : dt.dwell, 0, 30),
      nose,
      bodyColor: isHexColor(t.bodyColor) ? t.bodyColor : dt.bodyColor,
      glowColor: isHexColor(t.glowColor) ? t.glowColor : dt.glowColor
    };
  });

  const propsRaw = Array.isArray(src.customProps) ? src.customProps.slice(0, 48) : [];
  const customProps = propsRaw.map(p => ({
    type: ['kiosk', 'bench', 'holo', 'pillar'].includes(p?.type) ? p.type : 'holo',
    label: safeStr(p?.label, '', 24),
    x: clamp(Number(p?.x) || 0, -42, 78),
    y: clamp(Number(p?.y) || 0.08, -6, 140),
    z: clamp(Number(p?.z) || -242, -296, -228),
    color: isHexColor(p?.color) ? p.color : '#3ef8ff'
  }));

  return {
    stationName: safeStr(src.stationName, d.stationName, 36),
    stationTitleJa: safeStr(src.stationTitleJa, d.stationTitleJa, 24),
    mallName: safeStr(src.mallName, d.mallName, 24),
    notice: safeStr(src.notice, d.notice, 96),
    accent: isHexColor(src.accent) ? src.accent : d.accent,
    subAccent: isHexColor(src.subAccent) ? src.subAccent : d.subAccent,
    gateCount: clamp(Math.round(Number(src.gateCount) || d.gateCount), 5, 13),
    shopCount: clamp(Math.round(Number(src.shopCount) || d.shopCount), 2, 6),
    archRibs: clamp(Math.round(Number(src.archRibs) || d.archRibs), 4, 10),
    customProps,
    trains
  };
}

export function loadStationConfig() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STATION_STORAGE_KEY) : null;
    if (raw) return sanitizeStationConfig(JSON.parse(raw));
  } catch {
    // Ignore storage parse errors
  }
  return sanitizeStationConfig(DEFAULT_STATION_CONFIG);
}

export function saveStationConfig(cfg) {
  const clean = sanitizeStationConfig(cfg);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function resetStationConfig() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(STATION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return sanitizeStationConfig(DEFAULT_STATION_CONFIG);
}

// ---------------------------------------------------------------------------
// 1. MULTI-LEVEL NEO SAPPORO STATION & STATION BUILDING MALL GENERATOR
//    1F Concourse (0.08m) -> 2F Mezzanine & Mall Atrium (6.80m) -> 3F Twin Island Platforms (12.80m)
// ---------------------------------------------------------------------------
export function generateNeoStation(cfg, api) {
  const {addCol, addSlab, addSlabWithHole, addRamp, box, texBox, dome, ring, tree, label, drawSteps} = api;
  const accent = hexToNum(cfg.accent, 0x3ef8ff);
  const subAccent = hexToNum(cfg.subAccent, 0xff3f96);

  // ---- A. 1F Central Concourse (x ∈ [-44, 44], z ∈ [-304, -226], y = 0.08m) ----
  addSlab(0, -265, 88, 78, 0.08);
  box(0, 0.04, -265, 88, 0.08, 78, 0x1a2640);
  // Subtle polished concourse walkway guide strips
  box(-6, 0.09, -242, 0.35, 0.02, 32, accent);
  box(6, 0.09, -242, 0.35, 0.02, 32, accent);
  box(21, 0.09, -242, 46, 0.02, 0.35, subAccent); // Indoor arcade link line to Station Mall!

  // Outer South Glass-Portal Facade (x ∈ [-44, 44], z = -226)
  // Wide open central walk-in plaza doorway x ∈ [-16, 16]
  texBox(-30, 6.4, -226, 28, 12.8, 1.3, STYLE.GLASS_CURTAIN, true);
  texBox(30, 6.4, -226, 28, 12.8, 1.3, STYLE.GLASS_CURTAIN, true);
  texBox(0, 9.8, -226, 32, 6.0, 1.3, STYLE.STATION_TECH, false);
  // Entrance jambs & Neo Star Clock on South Facade!
  box(-16, 3.4, -226, 0.55, 6.8, 1.6, accent);
  box(16, 3.4, -226, 0.55, 6.8, 1.6, accent);
  box(0, 6.75, -226, 33, 0.35, 1.65, accent);
  ring(0, 10.6, -225.0, 2.35, 0xffe07d);
  dome(0, 10.6, -225.4, 2.0, 0.5, 2.0, 0x102242);

  // North Rear Facade (z = -304) with open north transit portal x ∈ [-12, 12]
  texBox(-28, 6.4, -304, 32, 12.8, 1.3, STYLE.STATION_TECH, true);
  texBox(28, 6.4, -304, 32, 12.8, 1.3, STYLE.STATION_TECH, true);
  // West Perimeter Wall (x = -44)
  texBox(-44, 6.4, -265, 1.4, 12.8, 78, STYLE.GLASS_CURTAIN, true);
  // East Side opens seamlessly into Station Mall (z ∈ [-256, -228])! Wall only north of z=-256
  texBox(44, 6.4, -280, 1.4, 12.8, 48, STYLE.STATION_TECH, true);

  // Structural Megacolumns flanking 1F concourse hall
  for (const cx of [-34, -18, 18, 34]) {
    for (const sz of [-235, -249]) {
      box(cx, 3.4, sz, 2.1, 6.8, 2.1, 0x20355a, true);
      box(cx, 2.4, sz, 2.3, 1.2, 2.3, accent);
    }
  }

  // Central Holo-Information Core & Waiting Lounge Benches (z = -241)
  dome(0, 0.9, -241, 2.6, 1.8, 2.6, 0x162848, true);
  ring(0, 2.5, -241, 2.8, accent);
  ring(0, 3.6, -241, 1.9, subAccent);
  label(0, -241, `${cfg.stationTitleJa} 1F`, cfg.accent, -1, 5.5);

  for (const bx of [-10.5, 10.5]) {
    box(bx, 0.45, -238, 4.6, 0.9, 1.3, 0x274066, true);
    box(bx, 0.95, -238, 4.8, 0.12, 1.4, accent);
  }

  // Ticket Vending Machine Banks & Quantum Coin Lockers along West Wing
  box(-38, 1.4, -240, 2.2, 2.8, 12, 0x172b4d, true);
  box(-36.8, 1.5, -240, 0.25, 1.2, 11, accent);
  box(-38, 1.3, -258, 2.2, 2.6, 9, 0x2b243f, true);
  box(-36.8, 1.4, -258, 0.25, 1.1, 8, subAccent);
  label(-36, -240, '自動券売機・ロッカー', cfg.accent, -1, 5.5);

  // Dynamic Walkable IC Ticket Gate Lanes (z = -254, count = cfg.gateCount)
  const gateSpan = Math.min(34, cfg.gateCount * 3.2);
  for (let g = 0; g < cfg.gateCount; g++) {
    const t = cfg.gateCount === 1 ? 0.5 : g / (cfg.gateCount - 1);
    const gx = (t - 0.5) * gateSpan;
    if (Math.abs(gx) < 1.2) continue; // Wide central barrier-free lane
    box(gx, 0.62, -254, 0.72, 1.24, 2.4, 0x1b2e52, true);
    box(gx, 1.28, -254, 0.78, 0.12, 2.5, g % 2 === 0 ? accent : subAccent);
  }
  label(0, -254, `超電導改札 (${cfg.gateCount}レーン)`, cfg.subAccent, -1, 5.5);

  // Dynamic Concourse Shops & Cafes (count = cfg.shopCount)
  const shopCoords = [
    [-31, -234, 9.5, 6.5, STYLE.GLASS_CURTAIN, '北都CAFE'],
    [-31, -251, 9.5, 6.5, STYLE.CYBER_CYAN, '電脳売店'],
    [31, -234, 9.5, 6.5, STYLE.CYBER_MAGENTA, 'お土産2091'],
    [31, -251, 9.5, 6.5, STYLE.GLASS_CURTAIN, '観光案内所'],
    [-31, -271, 9.5, 6.5, STYLE.NEO_ARCOLOGY, '量子コンビニ'],
    [31, -271, 9.5, 6.5, STYLE.CYBER_CYAN, '駅弁ラボ']
  ];
  for (let s = 0; s < Math.min(cfg.shopCount, shopCoords.length); s++) {
    const [sx, sz, sw, sd, st, lb] = shopCoords[s];
    texBox(sx, 2.0, sz, sw, 4.0, sd, st, true);
    box(sx, 4.1, sz, sw + 0.3, 0.25, sd + 0.3, s % 2 === 0 ? accent : subAccent);
    label(sx, sz, lb, '#ffd280', -1, 5.5);
  }

  // Twin Physical 1F -> 2F Escalators (y = 0.08 -> y = 6.80m along z ∈ [-274, -256])
  for (const ex of [-22, 22]) {
    addRamp(ex - 2.1, ex + 2.1, -274, -256, MEZZANINE_Y, 0.08, 'z');
    drawSteps(ex - 2.1, ex + 2.1, -274, -256, MEZZANINE_Y, 0.08, 22, 0x243a61, 0x3b598c);
    box(ex - 2.25, 3.9, -265, 0.26, 1.0, 18.2, accent);
    box(ex + 2.25, 3.9, -265, 0.26, 1.0, 18.2, accent);
    label(ex, -265, '1F⇄2F エスカレータ', cfg.accent, -1, 9);
  }

  // ---- B. Station Building Mall ("STELLAR 2091" & JR Monolith Podium, x ∈ [44, 81], z ∈ [-256, -228]) ----
  {
    const mcx = 66, mcz = -242;
    addSlab(mcx, mcz, 30, 28, 0.08);
    box(mcx, 0.04, mcz, 30, 0.08, 28, 0x1e304e);
    // Open indoor arcade corridor linking Station 1F (x=44) straight into Mall 1F (x=51)!
    addSlab(47.5, mcz, 8, 26, 0.08);
    box(47.5, 0.04, mcz, 8, 0.08, 26, 0x1c2e4a);
    box(47.5, 11.4, mcz, 9, 0.9, 28, 0x182b4a); // Arcade ceiling roof

    // Solid North & East walls of Mall podium, wide open West/South portals
    texBox(mcx, 5.7, mcz - 14, 30, 11.4, 1.4, STYLE.GLASS_CURTAIN, true);
    texBox(mcx + 15, 5.7, mcz, 1.4, 11.4, 28, STYLE.GLASS_CURTAIN, true);
    // South portal wall with 8m open doorway
    texBox(56, 5.7, mcz + 14, 10, 11.4, 1.4, STYLE.GLASS_CURTAIN, true);
    texBox(76, 5.7, mcz + 14, 10, 11.4, 1.4, STYLE.GLASS_CURTAIN, true);
    box(mcx, 5.2, mcz + 14, 10.6, 0.35, 1.6, accent);
    // Boutiques along East/North of 1F Mall
    texBox(76, 2.0, -249, 6.2, 4.0, 9.0, STYLE.CYBER_MAGENTA, true);
    texBox(76, 2.0, -236, 6.2, 4.0, 8.0, STYLE.GLASS_CURTAIN, true);
    label(75, -249, cfg.mallName, '#ffd280', -1, 6.0);

    // Physical 1F -> 2F Mall Escalator (x ∈ [46.8, 50.8], z ∈ [-250, -234] rising northward to 6.80m!)
    addRamp(46.8, 50.8, -250, -234, MEZZANINE_Y, 0.08, 'z');
    drawSteps(46.8, 50.8, -250, -234, MEZZANINE_Y, 0.08, 20, 0x2a3f66, 0x45699e);
    box(46.6, 3.8, -242, 0.24, 1.0, 16.2, subAccent);
    box(51.0, 3.8, -242, 0.24, 1.0, 16.2, subAccent);

    // 2F Stellar Atrium Terrace (y = 6.80m) with central cutout around the Glass Sky-Elevator shaft (66, -242)!
    const mallHoles = [
      {minX: 61, maxX: 71, minZ: -247, maxZ: -237}, // Elevator Atrium Void
      {minX: 46.5, maxX: 51.2, minZ: -249.5, maxZ: -233.5} // Mall Escalator Void
    ];
    addSlabWithHole(51, 81, -256, -228, MEZZANINE_Y, mallHoles);
    // Draw wrapping 2F deck visual strips cleanly around the elevator atrium void
    box(56, MEZZANINE_Y - 0.18, mcz, 10, 0.36, 27, 0x1c3152);
    box(76, MEZZANINE_Y - 0.18, mcz, 10, 0.36, 27, 0x1c3152);
    box(66, MEZZANINE_Y - 0.18, -251.5, 10, 0.36, 9, 0x1c3152);
    box(66, MEZZANINE_Y - 0.18, -232.5, 10, 0.36, 9, 0x1c3152);
    // Glowing Atrium Glass Balustrades around central elevator void
    box(61, MEZZANINE_Y + 0.55, mcz, 0.28, 1.1, 10.4, accent, true);
    box(71, MEZZANINE_Y + 0.55, mcz, 0.28, 1.1, 10.4, accent, true);
    box(66, MEZZANINE_Y + 0.55, -247, 10.4, 1.1, 0.28, accent, true);
    box(66, MEZZANINE_Y + 0.55, -237, 10.4, 1.1, 0.28, accent, true);
    label(66, -233, `${cfg.mallName} 2Fアトリウム`, cfg.accent, 5.5, 10.5);

    // 2F Indoor Transfer Bridge linking Mall 2F (x=51, z=-256..-250) to Station 2F Mezzanine (x=38, z=-276..-266)
    addSlab(44.5, -264, 16, 24, MEZZANINE_Y);
    box(44.5, MEZZANINE_Y - 0.18, -264, 16, 0.36, 24, 0x20355a);
    box(44.5, MEZZANINE_Y + 0.04, -264, 16, 0.06, 0.4, subAccent);
    box(52.4, MEZZANINE_Y + 0.55, -264, 0.28, 1.1, 22, accent, true);

    // 1F -> 38F Glass Elevator Core Shaft Beacon at (66, -242)
    box(mcx, 0.2, mcz, 4.8, 0.4, 4.8, 0x183459);
    ring(mcx, 2.2, mcz, 2.7, accent);
    ring(mcx, 0.35, mcz, 3.0, 0xffd76e);
    label(mcx, mcz, '直通ガラスリフト 1F⇄38F', '#ffd76e', -1, 14);

    // JR 2091 Monolith Tower Shaft (y = 11.4 .. 138.2m) — GPU 3D Interior Mapped!
    texBox(mcx, 74.8, mcz, 22, 126.8, 21, STYLE.JR_MONOLITH, false);
    box(mcx, 11.6, mcz, 31.2, 0.8, 29.2, 0x1b3052);
    box(mcx, 12.1, mcz, 31.6, 0.4, 29.6, accent);
    box(mcx, 80, mcz, 22.6, 0.8, 21.6, subAccent);

    // 38F Panoramic Glass Sky-Lobby (y = 138.2 .. 149.5m)
    const fy = 138.2;
    addSlab(mcx, mcz, 26, 26, fy);
    box(mcx, fy - 0.3, mcz, 27, 0.6, 27, 0x1d3457);
    for (const side of [-1, 1]) {
      box(mcx + side * 12.8, fy + 0.55, mcz, 0.45, 1.1, 26, 0x264873, true);
      box(mcx, fy + 0.55, mcz + side * 12.8, 26, 1.1, 0.45, 0x264873, true);
      box(mcx + side * 12.8, fy + 1.15, mcz, 0.5, 0.14, 26.2, accent);
      box(mcx, fy + 1.15, mcz + side * 12.8, 26.2, 0.14, 0.5, accent);
      for (let m = -10; m <= 10; m += 5) {
        box(mcx + side * 12.8, fy + 5.6, mcz + m, 0.42, 11.2, 0.42, 0x5f8db8);
        box(mcx + m, fy + 5.6, mcz + side * 12.8, 0.42, 11.2, 0.42, 0x5f8db8);
      }
    }
    dome(mcx + 6.5, fy + 0.6, mcz - 5.5, 3.0, 1.2, 3.0, 0x1c385a, true);
    ring(mcx + 6.5, fy + 1.25, mcz - 5.5, 3.2, accent);
    tree(mcx + 6.5, fy + 1.2, mcz - 5.5, 0.9);
    box(mcx - 8, fy + 0.65, mcz + 2, 2.8, 1.3, 10, 0x172d4c, true);
    box(mcx - 8, fy + 1.35, mcz + 2, 3.0, 0.14, 10.2, 0xffcb74);
    ring(mcx, fy + 1.8, mcz, 2.7, accent);
    label(mcx - 8, mcz + 2, 'SKY BAR 2091', '#ffd280', 135, 152);
    label(mcx, mcz - 8, '38F 全面ガラス展望窓', cfg.accent, 135, 152);

    box(mcx, fy + 11.4, mcz, 27, 0.9, 27, 0x1d3457);
    texBox(mcx, fy + 23.8, mcz, 15, 24, 15, STYLE.GLASS_CURTAIN, false);
    box(mcx, fy + 44, mcz, 0.55, 18, 0.55, 0xa8c8ea);
    box(mcx, fy + 53.4, mcz, 1.1, 1.1, 1.1, subAccent);
  }

  // ---- C. 2F Transfer Mezzanine (x ∈ [-38, 38], z ∈ [-296, -266], y = 6.80m) ----
  {
    const mezHoles = [
      {minX: -24.2, maxX: -19.8, minZ: -273.5, maxZ: -265.8}, // West 1F->2F Escalator top void
      {minX: 19.8, maxX: 24.2, minZ: -273.5, maxZ: -265.8}    // East 1F->2F Escalator top void
    ];
    addSlabWithHole(-38, 38, -296, -266, MEZZANINE_Y, mezHoles);
    // Visual deck strips around escalator cutouts
    box(0, MEZZANINE_Y - 0.18, -285, 76, 0.36, 22, 0x1b2c4c);
    box(0, MEZZANINE_Y - 0.18, -270, 39, 0.36, 8, 0x1b2c4c);
    box(-31.2, MEZZANINE_Y - 0.18, -270, 13.6, 0.36, 8, 0x1b2c4c);
    box(31.2, MEZZANINE_Y - 0.18, -270, 13.6, 0.36, 8, 0x1b2c4c);
    box(0, MEZZANINE_Y + 0.55, -266, 39, 1.1, 0.3, accent, true);

    // 2F Ramen Republic / Sky-Cafe Kiosks
    texBox(-30, MEZZANINE_Y + 2.0, -281, 8, 4.0, 9, STYLE.CYBER_MAGENTA, true);
    texBox(30, MEZZANINE_Y + 2.0, -281, 8, 4.0, 9, STYLE.GLASS_CURTAIN, true);
    label(-30, -281, '2F ラーメン共和国2091', '#ffd280', 5.5, 11);
    label(30, -281, '2F スカイカフェ', cfg.accent, 5.5, 11);
    label(0, -279, '2F 乗換コンコース', cfg.accent, 5.5, 11);

    // Twin 2F -> 3F Platform Escalators (axis:'x', rising Eastward x=-18 -> x=-4 from y=6.80 -> 12.80m!)
    for (const [ez, lbl] of [[-270, 'Aホーム(1・2番線)'], [-290, 'Bホーム(3・4番線)']]) {
      addRamp(-18, -4, ez - 2.0, ez + 2.0, MEZZANINE_Y, PLATFORM_Y, 'x');
      // Draw horizontal stepped ramp along X
      for (let s = 0; s < 16; s++) {
        const t = (s + 0.5) / 16;
        const sx = -18 + t * 14;
        const sy = MEZZANINE_Y + t * (PLATFORM_Y - MEZZANINE_Y);
        box(sx, sy - 0.16, ez, 1.0, 0.32, 4.0, s % 2 === 0 ? 0x263c63 : 0x3b598c);
      }
      box(-11, (MEZZANINE_Y + PLATFORM_Y) * 0.5 + 0.55, ez - 2.15, 14.2, 1.0, 0.24, accent);
      box(-11, (MEZZANINE_Y + PLATFORM_Y) * 0.5 + 0.55, ez + 2.15, 14.2, 1.0, 0.24, accent);
      label(-11, ez, `2F⇄3F ${lbl}`, cfg.accent, 6, 15);
    }
  }

  // ---- D. 3F Twin Island Platforms (y = 12.80m) & Vaulted Titanium-Glass Shed ----
  {
    const platSpecs = [
      {name: 'Aホーム (1・2番線)', cz: -270, zMin: -275.2, zMax: -264.8, holeZ: [-272.2, -267.8], color: accent},
      {name: 'Bホーム (3・4番線)', cz: -290, zMin: -295.2, zMax: -284.8, holeZ: [-292.2, -287.8], color: subAccent}
    ];
    for (const pl of platSpecs) {
      // Platform slab with clean escalator landing cutout at x ∈ [-18.5, -4.4]
      addSlabWithHole(-46, 46, pl.zMin, pl.zMax, PLATFORM_Y, [
        {minX: -18.5, maxX: -4.4, minZ: pl.holeZ[0], maxZ: pl.holeZ[1]}
      ]);
      // Draw deck strips cleanly around cutout
      box(-32.25, PLATFORM_Y - 0.22, pl.cz, 27.5, 0.44, 10.4, 0x1e2e4c);
      box(20.8, PLATFORM_Y - 0.22, pl.cz, 50.4, 0.44, 10.4, 0x1e2e4c);
      box(-11.45, PLATFORM_Y - 0.22, pl.zMin + 1.5, 14.1, 0.44, 3.0, 0x1e2e4c);
      box(-11.45, PLATFORM_Y - 0.22, pl.zMax - 1.5, 14.1, 0.44, 3.0, 0x1e2e4c);
      // Yellow tactile warning strips along both platform edges
      box(0, PLATFORM_Y + 0.02, pl.zMin + 0.65, 92, 0.04, 0.35, 0xffd54f);
      box(0, PLATFORM_Y + 0.02, pl.zMax - 0.65, 92, 0.04, 0.35, 0xffd54f);
      // Low platform end safety rails
      box(-46, PLATFORM_Y + 0.55, pl.cz, 0.35, 1.1, 10.4, pl.color, true);
      box(46, PLATFORM_Y + 0.55, pl.cz, 0.35, 1.1, 10.4, pl.color, true);
      // Heated glass waiting lounge pod on East end + benches
      texBox(22, PLATFORM_Y + 1.85, pl.cz, 12, 3.7, 4.6, STYLE.GLASS_CURTAIN, true);
      box(22, PLATFORM_Y + 3.8, pl.cz, 12.4, 0.22, 4.9, pl.color);
      box(34, PLATFORM_Y + 0.45, pl.cz, 4.2, 0.9, 1.4, 0x2b456b, true);
      box(-32, PLATFORM_Y + 0.45, pl.cz, 4.2, 0.9, 1.4, 0x2b456b, true);
      // Glowing Platform Screen Door Top Header Frame (sliding glass doors are animated by NeoTrainFleet!)
      box(0, PLATFORM_Y + 2.5, pl.zMin + 0.14, 91, 0.22, 0.32, pl.color);
      box(0, PLATFORM_Y + 2.5, pl.zMax - 0.14, 91, 0.22, 0.32, pl.color);
      label(0, pl.cz, pl.name, cfg.accent, 11, 22);
    }

    // Track bed guideways for all 4 superconducting tracks across station core
    for (let t = 0; t < 4; t++) {
      box(0, PLATFORM_Y - 1.1, TRACK_Z[t], 94, 0.9, 4.2, 0x16243d);
      box(0, PLATFORM_Y - 0.6, TRACK_Z[t], 94, 0.18, 0.55, t % 2 === 0 ? accent : subAccent);
    }

    // Vaulted Titanium-Glass Train Shed Canopy (y = 22.8m) with editable cfg.archRibs!
    box(0, 22.9, -280, 96, 0.7, 44, 0x162845);
    for (let r = 0; r < cfg.archRibs; r++) {
      const rx = cfg.archRibs === 1 ? 0 : -44 + (r / (cfg.archRibs - 1)) * 88;
      box(rx, 17.8, -301, 0.85, 10.6, 1.1, 0x28436e);
      box(rx, 17.8, -259, 0.85, 10.6, 1.1, 0x28436e);
      box(rx, 22.3, -280, 0.9, 0.85, 43, r % 2 === 0 ? accent : subAccent);
    }
  }

  // ---- E. User-Added Editable Custom Props ----
  for (const p of cfg.customProps) {
    const col = hexToNum(p.color, accent);
    if (p.type === 'kiosk') {
      texBox(p.x, p.y + 1.8, p.z, 4.2, 3.6, 3.6, STYLE.CYBER_CYAN, true);
      box(p.x, p.y + 3.7, p.z, 4.4, 0.25, 3.8, col);
    } else if (p.type === 'bench') {
      box(p.x, p.y + 0.45, p.z, 3.8, 0.9, 1.2, 0x2c4266, true);
      box(p.x, p.y + 0.95, p.z, 4.0, 0.12, 1.3, col);
    } else if (p.type === 'pillar') {
      box(p.x, p.y + 3.0, p.z, 1.6, 6.0, 1.6, 0x1f3459, true);
      box(p.x, p.y + 2.4, p.z, 1.8, 1.2, 1.8, col);
    } else {
      dome(p.x, p.y + 0.8, p.z, 1.2, 1.6, 1.2, 0x172b4d, true);
      ring(p.x, p.y + 2.2, p.z, 1.6, col);
    }
    if (p.label) label(p.x, p.z, p.label, p.color, p.y - 2, p.y + 6);
  }
}

// ---------------------------------------------------------------------------
// 2. LIVE LED DEPARTURE BOARDS & STATION SIGNAGE (CanvasTexture Three.js Meshes)
// ---------------------------------------------------------------------------
export class StationSignBoards {
  constructor(T, scene) {
    this.T = T;
    this.scene = scene;
    this.group = new T.Group();
    scene.add(this.group);

    this.crown = this.makeBoard(24, 3.4, 0, 14.3, -225.2, 0, 1024, 144);
    this.conc1 = this.makeBoard(15, 3.6, 0, 5.4, -248.5, 0, 1024, 248);
    this.mez2 = this.makeBoard(14, 3.2, 0, MEZZANINE_Y + 4.4, -276, 0, 1024, 232);
    this.platA = this.makeBoard(13, 2.8, -1.5, PLATFORM_Y + 4.6, -270, Math.PI * 0.5, 960, 208);
    this.platB = this.makeBoard(13, 2.8, -1.5, PLATFORM_Y + 4.6, -290, Math.PI * 0.5, 960, 208);
    this.lastStamp = '';
  }

  makeBoard(w, h, x, y, z, ry, cw, ch) {
    const T = this.T;
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshBasicMaterial({map: tex, side: T.DoubleSide});
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    this.group.add(mesh);
    return {cv, ctx, tex};
  }

  drawCrown(cfg) {
    const {cv, ctx, tex} = this.crown;
    ctx.fillStyle = '#071228';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(0, 0, cv.width, 8);
    ctx.fillRect(0, cv.height - 8, cv.width, 8);
    ctx.font = '900 58px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cfg.stationName, cv.width * 0.5, cv.height * 0.43);
    ctx.font = '700 30px system-ui,sans-serif';
    ctx.fillStyle = cfg.accent;
    ctx.fillText(`${cfg.stationTitleJa}  •  ${cfg.mallName}`, cv.width * 0.5, cv.height * 0.78);
    tex.needsUpdate = true;
  }

  drawDepartureBoard(board, title, cfg, statuses, trackIndices) {
    const {cv, ctx, tex} = board;
    ctx.fillStyle = '#060f24';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);

    ctx.fillStyle = '#0d2042';
    ctx.fillRect(8, 8, cv.width - 16, 42);
    ctx.font = '800 24px system-ui,sans-serif';
    ctx.fillStyle = cfg.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 22, 30);

    const rowH = Math.floor((cv.height - 90) / trackIndices.length);
    trackIndices.forEach((ti, idx) => {
      const tr = cfg.trains[ti];
      const st = statuses[ti] || {label: '走行中', color: '#8efaff'};
      const y = 62 + idx * rowH;
      ctx.fillStyle = idx % 2 === 0 ? '#0c1833' : '#081229';
      ctx.fillRect(10, y, cv.width - 20, rowH - 4);
      ctx.font = '900 24px monospace';
      ctx.fillStyle = tr.glowColor;
      ctx.fillText(`${ti + 1}番`, 20, y + rowH * 0.48);
      ctx.font = '800 23px system-ui,sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tr.name, 96, y + rowH * 0.48);
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText(`→ ${tr.dest}`, 425, y + rowH * 0.48);
      ctx.textAlign = 'right';
      ctx.fillStyle = st.color;
      ctx.fillText(`${st.label} (${tr.cars}両)`, cv.width - 24, y + rowH * 0.48);
      ctx.textAlign = 'left';
    });

    ctx.fillStyle = '#0a1732';
    ctx.fillRect(8, cv.height - 34, cv.width - 16, 26);
    ctx.font = '600 18px system-ui,sans-serif';
    ctx.fillStyle = '#ffd878';
    ctx.fillText(cfg.notice, 20, cv.height - 21);
    tex.needsUpdate = true;
  }

  update(cfg, statuses, force = false) {
    const stamp = cfg.stationName + cfg.notice + cfg.accent + statuses.map(s => s.label).join('|');
    if (!force && stamp === this.lastStamp) return;
    this.lastStamp = stamp;
    this.drawCrown(cfg);
    this.drawDepartureBoard(this.conc1, `${cfg.stationTitleJa}  •  1F 総合発車標`, cfg, statuses, [0, 1, 2, 3]);
    this.drawDepartureBoard(this.mez2, `2F 乗換ホーム案内  •  ${cfg.mallName}連絡`, cfg, statuses, [0, 1, 2, 3]);
    this.drawDepartureBoard(this.platA, 'Aホーム (1・2番線)', cfg, statuses, [0, 1]);
    this.drawDepartureBoard(this.platB, 'Bホーム (3・4番線)', cfg, statuses, [2, 3]);
  }
}

// ---------------------------------------------------------------------------
// 3. DETAILED SCULPTED, WALKABLE & RIDEABLE 4-TRACK FUTURISTIC TRAINS + SCREEN DOORS
// ---------------------------------------------------------------------------
export class NeoTrainFleet {
  constructor(T, scene, cfg) {
    this.T = T;
    this.scene = scene;
    this.group = new T.Group();
    scene.add(this.group);
    this.trains = [];
    this.psdPanels = []; // Platform screen door sliding panels
    this.status = [];
    this.rebuild(cfg);
  }

  clearGroup() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.trains = [];
    this.psdPanels = [];
  }

  rebuild(cfg) {
    this.clearGroup();
    const T = this.T;
    const cube = new T.BoxGeometry(1, 1, 1);

    cfg.trains.forEach((tr, ti) => {
      const dir = TRACK_DIR[ti];
      const trackZ = TRACK_Z[ti];
      const totalLen = tr.cars * (CAR_LENGTH + CAR_GAP);
      const tGroup = new T.Group();
      const bodyMat = new T.MeshLambertMaterial({color: tr.bodyColor});
      const glowMat = new T.MeshBasicMaterial({color: tr.glowColor});
      const darkMat = new T.MeshLambertMaterial({color: 0x0f1a30});
      const glassMat = new T.MeshBasicMaterial({color: 0x8beeff, transparent: true, opacity: 0.24});
      const seatMat = new T.MeshLambertMaterial({color: 0x263f6b});
      const doorPanels = [];

      // Platform face direction: Track 0 faces -Z (Platform A south edge), Track 1 faces +Z, Track 2 faces -Z, Track 3 faces +Z
      const platSide = (ti === 0 || ti === 2) ? -1 : 1;

      for (let cIdx = 0; cIdx < tr.cars; cIdx++) {
        const ox = (cIdx - (tr.cars - 1) * 0.5) * (CAR_LENGTH + CAR_GAP);
        const carG = new T.Group();
        carG.position.set(ox, TRAIN_FLOOR_Y, 0);

        // Floor slab (walkable interior!) & superconducting under-bogie
        const floor = new T.Mesh(cube, darkMat);
        floor.scale.set(CAR_LENGTH, 0.24, CAR_WIDTH);
        floor.position.set(0, -0.12, 0);
        carG.add(floor);

        const bogie = new T.Mesh(cube, darkMat);
        bogie.scale.set(CAR_LENGTH * 0.72, 0.55, CAR_WIDTH * 0.68);
        bogie.position.set(0, -0.52, 0);
        carG.add(bogie);

        // Roof shell with cryo-fins & glowing ceiling interior strip
        const roof = new T.Mesh(cube, bodyMat);
        roof.scale.set(CAR_LENGTH, 0.28, CAR_WIDTH);
        roof.position.set(0, 3.05, 0);
        const roofStrip = new T.Mesh(cube, glowMat);
        roofStrip.scale.set(CAR_LENGTH - 0.6, 0.08, 0.45);
        roofStrip.position.set(0, 2.88, 0);
        carG.add(roof, roofStrip);

        // Side lower skirts & glowing plasma livery stripe
        for (const side of [-1, 1]) {
          const zWall = side * (CAR_WIDTH * 0.5 - 0.08);
          const skirt = new T.Mesh(cube, bodyMat);
          skirt.scale.set(CAR_LENGTH, 0.92, 0.16);
          skirt.position.set(0, 0.46, zWall);
          const stripe = new T.Mesh(cube, glowMat);
          stripe.scale.set(CAR_LENGTH, 0.22, 0.20);
          stripe.position.set(0, 0.96, zWall + side * 0.03);
          const header = new T.Mesh(cube, bodyMat);
          header.scale.set(CAR_LENGTH, 0.48, 0.16);
          header.position.set(0, 2.68, zWall);
          const win = new T.Mesh(cube, glassMat);
          win.scale.set(CAR_LENGTH - 2.6, 1.38, 0.06);
          win.position.set(0, 1.75, zWall);
          carG.add(skirt, stripe, header, win);

          // Animated sliding boarding doors centered on the car!
          const dLeft = new T.Mesh(cube, darkMat);
          dLeft.scale.set(1.0, 2.25, 0.12);
          dLeft.position.set(-0.52, 1.15, zWall + side * 0.05);
          const dRight = new T.Mesh(cube, darkMat);
          dRight.scale.set(1.0, 2.25, 0.12);
          dRight.position.set(0.52, 1.15, zWall + side * 0.05);
          carG.add(dLeft, dRight);
          doorPanels.push({left: dLeft, right: dRight});
        }

        // Interior Passenger Seat Rows along both window sides (leaving walkable center aisle!)
        for (let sx = -5.2; sx <= 5.2; sx += 2.6) {
          if (Math.abs(sx) < 1.8) continue; // Keep door vestibule clear
          const sL = new T.Mesh(cube, seatMat);
          sL.scale.set(1.1, 0.72, 0.72);
          sL.position.set(sx, 0.36, -1.0);
          const sR = new T.Mesh(cube, seatMat);
          sR.scale.set(1.1, 0.72, 0.72);
          sR.position.set(sx, 0.36, 1.0);
          carG.add(sL, sR);
        }

        // Sculpted Nose Cone on lead & tail cars (`wedge` | `stream` | `cyber`)
        if (cIdx === 0 || cIdx === tr.cars - 1) {
          const endDir = cIdx === tr.cars - 1 ? 1 : -1;
          const noseLen = tr.nose === 'wedge' ? 5.6 : tr.nose === 'stream' ? 4.4 : 2.6;
          const noseGeo = tr.nose === 'wedge'
            ? new T.ConeGeometry(CAR_WIDTH * 0.56, noseLen, 4)
            : tr.nose === 'stream'
              ? new T.ConeGeometry(CAR_WIDTH * 0.54, noseLen, 8)
              : new T.BoxGeometry(noseLen, 2.8, CAR_WIDTH * 0.96);
          const nose = new T.Mesh(noseGeo, bodyMat);
          if (tr.nose !== 'cyber') {
            nose.rotation.z = -endDir * Math.PI * 0.5;
            if (tr.nose === 'wedge') nose.rotation.x = Math.PI * 0.25;
          }
          nose.position.set(endDir * (CAR_LENGTH * 0.5 + noseLen * 0.5 - 0.1), 1.35, 0);
          const headlight = new T.Mesh(cube, glowMat);
          headlight.scale.set(0.35, 0.32, CAR_WIDTH * 0.7);
          headlight.position.set(endDir * (CAR_LENGTH * 0.5 + noseLen - 0.3), 1.25, 0);
          carG.add(nose, headlight);
        }

        tGroup.add(carG);
      }

      // Synchronized Platform Screen Doors positioned along the station platform edge for this track
      const psdZ = trackZ + platSide * 1.98;
      const trackPsd = [];
      for (let cIdx = 0; cIdx < tr.cars; cIdx++) {
        const doorX = (cIdx - (tr.cars - 1) * 0.5) * (CAR_LENGTH + CAR_GAP);
        if (Math.abs(doorX) > 43) continue;
        const pL = new T.Mesh(cube, glassMat);
        pL.scale.set(1.1, 2.2, 0.12);
        pL.position.set(doorX - 0.55, PLATFORM_Y + 1.15, psdZ);
        const pR = new T.Mesh(cube, glassMat);
        pR.scale.set(1.1, 2.2, 0.12);
        pR.position.set(doorX + 0.55, PLATFORM_Y + 1.15, psdZ);
        this.group.add(pL, pR);
        trackPsd.push({left: pL, right: pR});
      }

      tGroup.position.set(0, 0, trackZ);
      this.group.add(tGroup);

      const cycleLen = 960;
      this.trains.push({
        cfg: tr, ti, dir, trackZ, totalLen, group: tGroup, doorPanels,
        psd: trackPsd,
        // Stagger initial phases so station looks lively immediately!
        phase: ti * 13 + (tr.dwell === 0 ? ti * 2.5 : 0),
        x: 0,
        doorOpen: 0,
        speed: 0
      });
    });
    this.status = cfg.trains.map(() => ({label: '運行中', color: '#8efaff'}));
  }

  update(dt, simTime, playerState) {
    let riding = null;
    for (let i = 0; i < this.trains.length; i++) {
      const tr = this.trains[i];
      const c = tr.cfg;
      const prevX = tr.x;

      if (c.dwell <= 0) {
        const loopSpan = 1600;
        const raw = ((simTime * c.speed + i * 380) % loopSpan) - loopSpan * 0.5;
        tr.x = tr.dir * raw;
        tr.doorOpen = 0;
        tr.speed = c.speed;
        this.status[i] = {label: '高速通過', color: '#ffd84a'};
      } else {
        const travelDur = 24;
        const decelDur = 5.5;
        const accelDur = 5.5;
        const period = travelDur + c.dwell;
        const u = (simTime + i * 8.2) % period;
        const edgeDist = 520;

        if (u < decelDur) {
          const p = u / decelDur;
          const ease = 1 - Math.pow(1 - p, 2.2);
          tr.x = -tr.dir * edgeDist * (1 - ease);
          tr.speed = c.speed * (1 - p);
          tr.doorOpen = 0;
          this.status[i] = {label: 'まもなく到着', color: '#ffb84d'};
        } else if (u < decelDur + c.dwell) {
          tr.x = 0;
          tr.speed = 0;
          const dT = u - decelDur;
          if (dT < 1.2) tr.doorOpen = dT / 1.2;
          else if (dT > c.dwell - 1.2) tr.doorOpen = Math.max(0, (c.dwell - dT) / 1.2);
          else tr.doorOpen = 1;
          this.status[i] = {label: '停車中・ドア開', color: '#4dffbe'};
        } else if (u < decelDur + c.dwell + accelDur) {
          const p = (u - decelDur - c.dwell) / accelDur;
          const ease = Math.pow(p, 2.0);
          tr.x = tr.dir * edgeDist * ease;
          tr.speed = c.speed * p;
          tr.doorOpen = 0;
          this.status[i] = {label: '発車', color: '#ff70a6'};
        } else {
          const p = (u - decelDur - c.dwell - accelDur) / Math.max(0.1, travelDur - decelDur - accelDur);
          tr.x = p < 0.5
            ? tr.dir * (edgeDist + p * 760)
            : -tr.dir * (edgeDist + (1 - p) * 760);
          tr.speed = c.speed;
          tr.doorOpen = 0;
          this.status[i] = {label: '走行中', color: '#8efaff'};
        }
      }

      tr.group.position.x = tr.x;

      // Animate train & platform screen sliding doors
      const slide = tr.doorOpen * 0.92;
      for (const dp of tr.doorPanels) {
        dp.left.position.x = -0.52 - slide;
        dp.right.position.x = 0.52 + slide;
      }
      const psdOpen = (Math.abs(tr.x) < 1.6 ? tr.doorOpen : 0) * 0.95;
      const doors = [];
      for (let ci = 0; ci < c.cars; ci++) {
        const dx = (ci - (c.cars - 1) * 0.5) * (CAR_LENGTH + CAR_GAP);
        if (Math.abs(dx) <= 43) doors.push(dx);
      }
      for (let k = 0; k < tr.psd.length; k++) {
        const bx = doors[k];
        if (bx !== undefined) {
          tr.psd[k].left.position.x = bx - 0.55 - psdOpen;
          tr.psd[k].right.position.x = bx + 0.55 + psdOpen;
        }
      }

      // Carry player seamlessly when standing inside a stopped or moving train car!
      const dxTrain = tr.x - prevX;
      if (playerState && !riding && Math.abs(playerState.y - TRAIN_FLOOR_Y) < 1.9) {
        const halfTrain = tr.totalLen * 0.5 - 0.55;
        if (Math.abs(playerState.x - tr.x) < halfTrain && Math.abs(playerState.z - tr.trackZ) < CAR_WIDTH * 0.5 + 0.15) {
          playerState.x += dxTrain;
          playerState.y = TRAIN_FLOOR_Y;
          playerState.vy = 0;
          const canExit = Math.abs(tr.x) < 1.8 && tr.doorOpen > 0.6;
          if (!canExit) {
            playerState.z = clamp(playerState.z, tr.trackZ - (CAR_WIDTH * 0.5 - 0.42), tr.trackZ + (CAR_WIDTH * 0.5 - 0.42));
            playerState.x = clamp(playerState.x, tr.x - halfTrain + 0.3, tr.x + halfTrain - 0.3);
          }
          riding = {
            track: i + 1,
            name: c.name,
            dest: c.dest,
            speedKmh: Math.round(tr.speed * 3.6)
          };
        }
      }
    }
    if (playerState) playerState.ridingTrain = riding;
  }
}

// 1:1 Human Life-Size Editable Neo Sapporo Station & 24.5m Rideable Futuristic Trains
// Concourse width = 236m, Platform length = 236m, Train car = 24.5m x 3.38m x 3.75m,
// JR Monolith height = 173m (spire 196m, 38F Sky-Lobby at y = 152.0m).
import {clamp} from './engine.js';
import {STYLE} from './map.js';

export const STATION_STORAGE_KEY = 'whiteout2091.station.v1';

// 4 tracks centered around viaduct centerline z = -762m (spanning -789.6 .. -734.4 inside 56m viaduct)
export const TRACK_Z = Object.freeze([-734.4, -753.6, -770.4, -789.6]);
export const TRACK_DIR = Object.freeze([1, -1, 1, -1]);
export const PLATFORM_Y = 16.50;
export const MEZZANINE_Y = 9.00;
export const TRAIN_FLOOR_Y = 16.52;
export const CAR_LENGTH = 24.5;
export const CAR_GAP = 0.75;
export const CAR_WIDTH = 3.38;
export const CAR_HEIGHT = 3.75;

export const DEFAULT_STATION_CONFIG = Object.freeze({
  stationName: 'NEO SAPPORO CENTRAL',
  stationTitleJa: 'ネオ札幌超電導駅',
  mallName: 'STELLAR 2091',
  notice: '超電導リニア全線平常運転 • 1両24.5m実寸編成・ドア開時にそのまま乗車可能',
  accent: '#3ef8ff',
  subAccent: '#ff3f96',
  gateCount: 9,
  shopCount: 4,
  archRibs: 8,
  customProps: [],
  trains: [
    {
      name: '超電導はやぶさ 2091',
      dest: '新函館・東京',
      cars: 6,
      speed: 95,
      dwell: 11,
      nose: 'wedge',
      bodyColor: '#eef7ff',
      glowColor: '#36f8ff'
    },
    {
      name: 'エアポート快特 ZERO',
      dest: '新千歳エアポート',
      cars: 5,
      speed: 82,
      dwell: 10,
      nose: 'stream',
      bodyColor: '#dceeff',
      glowColor: '#4dffb8'
    },
    {
      name: '極光オーロラ超特急',
      dest: '稚内・サハリンゲート',
      cars: 7,
      speed: 110,
      dwell: 12,
      nose: 'wedge',
      bodyColor: '#192848',
      glowColor: '#ff3f96'
    },
    {
      name: 'ニセコ量子ライナー',
      dest: '小樽・倶知安',
      cars: 4,
      speed: 74,
      dwell: 9,
      nose: 'cyber',
      bodyColor: '#232044',
      glowColor: '#ffb83d'
    }
  ]
});

export const STATION_PRESETS = Object.freeze([
  {id: 'default', label: '標準 2091', config: DEFAULT_STATION_CONFIG},
  {
    id: 'crimson',
    label: '紅蓮シン・サッポロ',
    config: {
      ...DEFAULT_STATION_CONFIG,
      stationName: 'SHIN-SAPPORO // CRIMSON',
      stationTitleJa: '紅蓮新札幌ターミナル',
      mallName: 'AKATSUKI PLAZA',
      notice: '紅蓮特急シフト稼働中 • 全長236mホーム・1〜4番線フル開放',
      accent: '#ff4270',
      subAccent: '#ffb83d',
      gateCount: 11,
      shopCount: 6,
      archRibs: 9,
      trains: [
        {name: '紅蓮エクスプレス', dest: '新東京中央', cars: 8, speed: 120, dwell: 10, nose: 'wedge', bodyColor: '#241421', glowColor: '#ff3355'},
        {name: '琥珀サンダー快特', dest: '新千歳第3滑走港', cars: 6, speed: 92, dwell: 9, nose: 'cyber', bodyColor: '#291c18', glowColor: '#ffb83d'},
        {name: '真紅ノヴァ', dest: '網走オービタル港', cars: 7, speed: 132, dwell: 11, nose: 'stream', bodyColor: '#3a1524', glowColor: '#ff66aa'},
        {name: '白銀リバイアサン', dest: '小樽海港ドーム', cars: 5, speed: 84, dwell: 10, nose: 'cyber', bodyColor: '#e8effa', glowColor: '#ff4270'}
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
        {name: '極光セラフィム', dest: '北極海軌道エレベータ', cars: 8, speed: 106, dwell: 12, nose: 'stream', bodyColor: '#0e2938', glowColor: '#4dffbe'},
        {name: '紫電リニア', dest: '函館ベイエリア', cars: 5, speed: 90, dwell: 10, nose: 'wedge', bodyColor: '#1d183b', glowColor: '#b06cff'},
        {name: '星屑ノクターン', dest: '富良野スターポート', cars: 6, speed: 78, dwell: 14, nose: 'stream', bodyColor: '#11203d', glowColor: '#58d8ff'},
        {name: '氷晶コミューター', dest: '石狩湾新港', cars: 4, speed: 68, dwell: 9, nose: 'cyber', bodyColor: '#dff7ff', glowColor: '#4dffbe'}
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
      notice: '警告: 1〜4番線を高速列車がノンストップ通過中！ホームドア内側へお下がりください',
      accent: '#ffd84a',
      subAccent: '#3ef8ff',
      gateCount: 9,
      shopCount: 3,
      archRibs: 10,
      trains: [
        {name: '実験機 MACH-01', dest: 'ノンストップ通過', cars: 8, speed: 175, dwell: 0, nose: 'wedge', bodyColor: '#f5fbff', glowColor: '#ffd84a'},
        {name: '実験機 MACH-02', dest: 'ノンストップ通過', cars: 6, speed: 160, dwell: 0, nose: 'stream', bodyColor: '#142138', glowColor: '#3ef8ff'},
        {name: '実験機 MACH-03', dest: 'ノンストップ通過', cars: 9, speed: 190, dwell: 0, nose: 'wedge', bodyColor: '#1f1635', glowColor: '#ff3f96'},
        {name: '実験機 MACH-04', dest: 'ノンストップ通過', cars: 5, speed: 150, dwell: 0, nose: 'cyber', bodyColor: '#18363a', glowColor: '#4dffb8'}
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
      cars: clamp(Math.round(Number(t.cars) || dt.cars), 2, 9),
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
    x: clamp(Number(p?.x) || 0, -110, 210),
    y: clamp(Number(p?.y) || 0.08, -6, 160),
    z: clamp(Number(p?.z) || -660, -800, -618),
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
  } catch {}
  return sanitizeStationConfig(DEFAULT_STATION_CONFIG);
}

export function saveStationConfig(cfg) {
  const clean = sanitizeStationConfig(cfg);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}

export function resetStationConfig() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(STATION_STORAGE_KEY);
  } catch {}
  return sanitizeStationConfig(DEFAULT_STATION_CONFIG);
}

// ---------------------------------------------------------------------------
// 1. 1:1 LIFE-SIZE MULTI-LEVEL NEO SAPPORO STATION & STATION BUILDING MALL
//    1F Concourse (236m x 186m, y=0.08m) -> 2F Mezzanine & Mall (y=9.0m) -> 3F Platforms (236m long, y=16.5m)
// ---------------------------------------------------------------------------
export function generateNeoStation(cfg, api) {
  const {addSlab, addSlabWithHole, addRamp, box, texBox, dome, ring, tree, label, drawSteps, note} = api;
  const accent = hexToNum(cfg.accent, 0x3ef8ff);
  const subAccent = hexToNum(cfg.subAccent, 0xff3f96);
  const area = '札幌中央超電導駅';

  // ---- A. 1F Grand Central Concourse (x ∈ [-118, +118], z ∈ [-804, -618], y = 0.08m, 9.0m ceiling) ----
  addSlab(0, -711, 236, 186, 0.08);
  box(0, 0.04, -711, 236, 0.08, 186, 0x1a2640);
  box(-10, 0.09, -660, 0.45, 0.02, 82, accent);
  box(10, 0.09, -660, 0.45, 0.02, 82, accent);
  box(64, 0.09, -660, 128, 0.02, 0.45, subAccent);

  // South Glass-Curtain Entrance Facade (z = -618) with wide 38m central pedestrian portal
  texBox(-78.5, 9.0, -618, 79, 18.0, 1.8, STYLE.GLASS_CURTAIN, true);
  texBox(78.5, 9.0, -618, 79, 18.0, 1.8, STYLE.GLASS_CURTAIN, true);
  texBox(0, 13.5, -618, 38, 9.0, 1.8, STYLE.STATION_TECH, false);
  box(-19, 4.5, -618, 0.7, 9.0, 2.2, accent);
  box(19, 4.5, -618, 0.7, 9.0, 2.2, accent);
  box(0, 9.0, -618, 39.4, 0.45, 2.3, accent);
  // Iconic Sapporo Station South Wall Star Clock (実寸直径5.2mの大時計モチーフ)
  // The detailed facade carries a vertical 5.2 m clock. The drawing layer
  // supplies a simple clock if the GLB is unavailable.
  note('station.south_facade', `${cfg.stationTitleJa} 南口大ガラスファサード＆星の大時計`, area,
    0, 9, -618, 236, 18, 4,
    `実在のJR札幌駅南口ガラスウォールとシンボルの「星の大時計」を幅236m×高18mの等身大スケールで近未来化。中央幅38mの大開口から段差・ロード画面なしで1Fコンコースへ直結。`,
    `問題点: 星時計は端末の時刻を日本時間に換算して表示。朝・夜の演出切替とは独立している。`);

  // North Rear Transit Facade (z = -804) with 28m open North Exit passage
  texBox(-66, 9.0, -804, 104, 18.0, 1.8, STYLE.STATION_TECH, true);
  texBox(66, 9.0, -804, 104, 18.0, 1.8, STYLE.STATION_TECH, true);
  texBox(-118, 9.0, -711, 1.8, 18.0, 186, STYLE.GLASS_CURTAIN, true);
  // East wall north of Station Mall link (z < -704)
  texBox(118, 9.0, -754, 1.8, 18.0, 100, STYLE.STATION_TECH, true);

  // Structural Megacolumns along 1F Hall (9m floor-to-ceiling)
  for (const cx of [-84, -44, 44, 84]) {
    for (const sz of [-640, -682]) {
      box(cx, 4.5, sz, 2.8, 9.0, 2.8, 0x20355a, true);
      box(cx, 3.0, sz, 3.05, 1.6, 3.05, accent);
    }
  }

  // Central Holo-Information Core & Life-Size Waiting Benches (seat height = 0.45m!)
  dome(0, 1.1, -650, 3.4, 2.2, 3.4, 0x162848, true);
  ring(0, 3.1, -650, 3.8, accent);
  ring(0, 4.4, -650, 2.6, subAccent);
  label(0, -650, `${cfg.stationTitleJa} 1F中央コンコース`, cfg.accent, -1, 7.5);
  note('station.concourse_1f', `1F 中央コンコース・ホロ総合案内所（幅236m×天井高9m）`, area,
    0, 4.5, -660, 120, 9, 84,
    `南北自由通路（西コンコース・東コンコース統合）を実寸天井高9mの大空間として構築。ライブ編集可能なLED総合発車標と連動。`,
    `問題点: 朝のラッシュ時間帯でもNPC乗客群衆は未配置のため大空間が静謐に見える。`);

  for (const bx of [-18, 18]) {
    box(bx, 0.45, -642, 6.4, 0.48, 1.5, 0x274066, true);
    box(bx, 0.72, -642, 6.6, 0.08, 1.6, accent);
  }

  // Life-Size Ticket Vending Machines (height 1.95m) & Quantum Coin Lockers (height 1.90m)
  box(-98, 1.0, -648, 1.8, 2.0, 18, 0x172b4d, true);
  box(-97.0, 1.25, -648, 0.18, 0.95, 16.8, accent);
  box(-98, 0.95, -678, 1.6, 1.9, 16, 0x2b243f, true);
  box(-97.1, 1.05, -678, 0.16, 1.5, 14.8, subAccent);
  label(-94, -648, '自動券売機・量子ロッカー', cfg.accent, -1, 7.5);
  note('station.vending_lockers', `等身大自動券売機群＆量子コインロッカー（高1.95m）`, area,
    -98, 1.0, -662, 4, 2.2, 46,
    `身長1.7mのプレイヤー目線に合わせた高さ1.95mのタッチパネル券売機列と1.9mコインロッカー壁面。`,
    `問題点: 切符購入UIインタラクションは未実装で、改札はタッチレスフリー通過仕様。`);

  // Life-Size Walkable IC Ticket Gates (z = -676, console height 1.02m, aisle width ~1.8m-2.4m)
  const gateSpan = Math.min(54, cfg.gateCount * 4.2);
  for (let g = 0; g < cfg.gateCount; g++) {
    const t = cfg.gateCount === 1 ? 0.5 : g / (cfg.gateCount - 1);
    const gx = (t - 0.5) * gateSpan;
    if (Math.abs(gx) < 1.5) continue;
    box(gx, 0.52, -676, 0.36, 1.04, 2.1, 0x1b2e52, true);
    box(gx, 1.06, -676, 0.42, 0.08, 2.2, g % 2 === 0 ? accent : subAccent);
  }
  label(0, -676, `超電導IC改札 (${cfg.gateCount}基)`, cfg.subAccent, -1, 7.5);
  note('station.ticket_gates', `等身大ウォークスルーIC改札ゲート群（高さ1.06m×奥行2.1m）`, area,
    0, 0.6, -676, gateSpan + 4, 1.5, 4,
    `実際のJR自動改札機と同寸（高さ1.06m・筐体幅36cm・通路幅確保）で設計。駅編集ドロワーから基数を5〜13基にリアルタイム変更可能。`,
    `問題点: フラップ扉の開閉ギミックは省略し、常時ウォークスルー可能な光ゲートとしている。`);

  // Life-Size Concourse Shops & Cafes (height 4.2m)
  const shopCoords = [
    [-68, -638, 18, 12, STYLE.GLASS_CURTAIN, '北都ステーションCAFE'],
    [-68, -672, 18, 12, STYLE.CYBER_CYAN, 'キオスク電脳売店'],
    [68, -638, 18, 12, STYLE.CYBER_MAGENTA, '北海道銘菓2091'],
    [68, -672, 18, 12, STYLE.GLASS_CURTAIN, '広域観光案内サロン'],
    [-68, -714, 18, 12, STYLE.NEO_ARCOLOGY, '改札内スマートコンビニ'],
    [68, -714, 18, 12, STYLE.CYBER_CYAN, '超電導駅弁ラボ']
  ];
  for (let s = 0; s < Math.min(cfg.shopCount, shopCoords.length); s++) {
    const [sx, sz, sw, sd, st, lb] = shopCoords[s];
    texBox(sx, 2.1, sz, sw, 4.2, sd, st, true);
    box(sx, 4.3, sz, sw + 0.5, 0.25, sd + 0.5, s % 2 === 0 ? accent : subAccent);
    label(sx, sz, lb, '#ffd280', -1, 7.5);
    note(`station.shop.${s}`, `駅構内店舗「${lb}」（幅${sw}m×奥行${sd}m×天井高4.2m）`, area,
      sx, 2.1, sz, sw, 4.4, sd,
      `実寸テナント区画（約216㎡）の駅ナカ商業ブース。駅編集UIのスライダーで営業店舗数を増減可能。`,
      `問題点: 店舗ボックス内部への立ち入りや商品購入メニューはまだ無く、外装とインテリアルマッピング表現のみ。`);
  }

  // Twin Life-Size 1F -> 2F Escalators (y = 0.08 -> 9.0m over 28m horizontal run = realistic ~17.7° escalator slope!)
  for (const ex of [-42, 42]) {
    addRamp(ex - 2.6, ex + 2.6, -718, -690, MEZZANINE_Y, 0.08, 'z');
    drawSteps(ex - 2.6, ex + 2.6, -718, -690, MEZZANINE_Y, 0.08, 32, 0x243a61, 0x3b598c);
    box(ex - 2.75, 5.1, -704, 0.28, 1.05, 28.4, accent);
    box(ex + 2.75, 5.1, -704, 0.28, 1.05, 28.4, accent);
    label(ex, -704, '1F⇄2F エスカレータ', cfg.accent, -1, 11);
  }
  note('station.escalators_1f_2f', `1F⇄2F 大型エスカレーター（東西2基・高低差8.9m／水平長28m）`, area,
    0, 4.5, -704, 92, 9.5, 29,
    `実物の駅エスカレーター勾配に近い緩やかなスロープ（高低差8.9m／奥行28m・手すり高1.05m）で1F改札内と2F乗換コンコースをシームレス接続。`,
    `問題点: ステップの自動コンベア移動機能は無く、プレイヤー自身が歩いて昇降する固定ステップ方式。`);

  // ---- B. 1:1 Station Building Mall "STELLAR 2091" & 173m JR Monolith (x ∈ [118, 224], z ∈ [-704, -618]) ----
  {
    const mcx = 180, mcz = -660; // Cell (i=1, j=-6) center = (180, -660)
    // 88m x 86m Mall Podium + Seamless Indoor Arcade connecting from Station Concourse x=118!
    addSlab(171, mcz, 106, 86, 0.08);
    box(171, 0.04, mcz, 106, 0.08, 86, 0x1e304e);
    box(127, 18.0, mcz, 20, 1.2, 86, 0x182b4a); // Link roof

    // Mall outer walls (North z=-703, East x=223, South z=-617 with wide 22m pedestrian entrance!)
    texBox(171, 9.0, -703, 106, 18.0, 1.8, STYLE.GLASS_CURTAIN, true);
    texBox(223, 9.0, mcz, 1.8, 18.0, 86, STYLE.GLASS_CURTAIN, true);
    texBox(143, 9.0, -617, 48, 18.0, 1.8, STYLE.GLASS_CURTAIN, true);
    texBox(207, 9.0, -617, 34, 18.0, 1.8, STYLE.GLASS_CURTAIN, true);
    box(180, 7.5, -617, 26, 0.45, 2.2, accent);

    // 1F Mall Anchor Boutiques
    texBox(208, 2.1, -682, 20, 4.2, 24, STYLE.CYBER_MAGENTA, true);
    texBox(208, 2.1, -638, 20, 4.2, 22, STYLE.GLASS_CURTAIN, true);
    label(208, -682, `${cfg.mallName} 1F`, '#ffd280', -1, 8.0);

    // 1F -> 2F Mall Escalator (x ∈ [126, 132], z ∈ [-682, -654], rising northward to y = 9.0m)
    addRamp(126, 132, -682, -654, MEZZANINE_Y, 0.08, 'z');
    drawSteps(126, 132, -682, -654, MEZZANINE_Y, 0.08, 30, 0x2a3f66, 0x45699e);
    box(125.8, 5.0, -668, 0.28, 1.05, 28.4, subAccent);
    box(132.2, 5.0, -668, 0.28, 1.05, 28.4, subAccent);

    // 2F Stellar Atrium Terrace (y = 9.0m) with central 20m x 20m void overlooking 1F & 38F Glass Lift!
    const mallHoles = [
      {minX: 170, maxX: 190, minZ: -670, maxZ: -650},
      {minX: 125.5, maxX: 132.5, minZ: -682.5, maxZ: -653.5}
    ];
    addSlabWithHole(120, 222, -702, -618, MEZZANINE_Y, mallHoles);
    box(145, MEZZANINE_Y - 0.22, mcz, 50, 0.44, 84, 0x1c3152);
    box(206, MEZZANINE_Y - 0.22, mcz, 32, 0.44, 84, 0x1c3152);
    box(180, MEZZANINE_Y - 0.22, -686, 20, 0.44, 32, 0x1c3152);
    box(180, MEZZANINE_Y - 0.22, -634, 20, 0.44, 32, 0x1c3152);
    // 1.1m safety glass balustrades around 2F atrium void
    box(170, MEZZANINE_Y + 0.55, mcz, 0.3, 1.1, 20.4, accent, true);
    box(190, MEZZANINE_Y + 0.55, mcz, 0.3, 1.1, 20.4, accent, true);
    box(180, MEZZANINE_Y + 0.55, -670, 20.4, 1.1, 0.3, accent, true);
    box(180, MEZZANINE_Y + 0.55, -650, 20.4, 1.1, 0.3, accent, true);
    label(180, -634, `${cfg.mallName} 2F吹き抜けテラス`, cfg.accent, 6, 14);

    // 2F Indoor Transfer Bridge linking Mall 2F (x=120) directly to Station 2F Mezzanine (x=96, z=-736..-716)!
    addSlab(112, -722, 34, 42, MEZZANINE_Y);
    box(112, MEZZANINE_Y - 0.22, -722, 34, 0.44, 42, 0x20355a);
    box(129, MEZZANINE_Y + 0.55, -722, 0.32, 1.1, 40, accent, true);

    // Direct 1F -> 38F Glass Sky-Elevator Beacon at (180, -660)
    box(mcx, 0.2, mcz, 6.4, 0.4, 6.4, 0x183459);
    ring(mcx, 2.5, mcz, 3.4, accent);
    ring(mcx, 0.35, mcz, 3.8, 0xffd76e);
    label(mcx, mcz, '直通ガラスリフト 1F⇄38F(152m)', '#ffd76e', -1, 15);

    // 1:1 JR 2091 Monolith Skyscraper Shaft (54m x 48m, rising from y=18m to y=152m — real JR Tower scale!)
    texBox(mcx, 85.0, mcz, 54, 134.0, 48, STYLE.JR_MONOLITH, false);
    box(176, 18.2, mcz, 98, 0.9, 86, 0x1b3052);
    box(176, 18.8, mcz, 98.6, 0.45, 86.6, accent);
    box(mcx, 88, mcz, 55, 0.9, 49, subAccent);
    note('station.jr_monolith_tower', `JR 2091 セントラル・モノリス＆駅ビル「${cfg.mallName}」（幅54m×本体高173m・尖塔196m）`, area,
      mcx, 86, mcz, 88, 173, 84,
      `実際のJRタワー札幌（地上38階・高さ173m）とステラプレイス基壇を1:1実寸で再現。1F/2Fモールは駅コンコースと屋内直結し、中間オフィス層（18m〜152m）はGPU 3Dインテリアルマッピング描画、最上層38F（地上152m）は直通リフトで歩ける実寸展望室。`,
      `問題点: 18m〜152mの中間オフィス・ホテル階はエレベーター通過のみで途中階下車はできず、1Fと38Fの直通運行となる。`);

    // 38F PANORAMIC GLASS SKY-LOBBY (y = 152.0m .. 164.0m, 52m x 46m walkable 1:1 observation floor!)
    const fy = 152.0;
    addSlab(mcx, mcz, 52, 46, fy);
    box(mcx, fy - 0.35, mcz, 53, 0.7, 47, 0x1d3457);
    for (const side of [-1, 1]) {
      box(mcx + side * 25.8, fy + 0.55, mcz, 0.45, 1.1, 46, 0x264873, true);
      box(mcx, fy + 0.55, mcz + side * 22.8, 52, 1.1, 0.45, 0x264873, true);
      box(mcx + side * 25.8, fy + 1.15, mcz, 0.5, 0.14, 46.4, accent);
      box(mcx, fy + 1.15, mcz + side * 22.8, 52.4, 0.14, 0.5, accent);
      for (let m = -18; m <= 18; m += 9) {
        box(mcx + side * 25.8, fy + 6.0, mcz + m, 0.5, 12.0, 0.5, 0x5f8db8);
        box(mcx + m, fy + 6.0, mcz + side * 22.8, 0.5, 12.0, 0.5, 0x5f8db8);
      }
    }
    dome(mcx + 14, fy + 0.65, mcz - 11, 4.2, 1.3, 4.2, 0x1c385a, true);
    ring(mcx + 14, fy + 1.35, mcz - 11, 4.5, accent);
    tree(mcx + 14, fy + 1.3, mcz - 11, 1.15);
    box(mcx - 16, fy + 0.6, mcz + 4, 3.6, 1.2, 18, 0x172d4c, true);
    box(mcx - 16, fy + 1.24, mcz + 4, 3.8, 0.12, 18.2, 0xffcb74);
    ring(mcx, fy + 2.0, mcz, 3.4, accent);
    label(mcx - 16, mcz + 4, '38F SKY BAR T38', '#ffd280', 148, 168);
    label(mcx, mcz - 16, '地上152m 360°パノラマ展望窓', cfg.accent, 148, 168);
    note('station.jr_skylobby_38f', `JRモノリス 38F展望室「T38-2091」（地上152m・幅52m×奥行46m×天井高12m）`, area,
      mcx, fy + 6, mcz, 52, 12, 46,
      `実物のJRタワー展望室T38（地上160m級）の開放感を等身大52m×46mフロアで再現。北・東西・南の全方向ガラス窓から駅前通・赤れんが庁舎・大通・藻岩〜手稲連峰を一望。`,
      `問題点: 軽量モード（描画距離R=3チャンク）に切り替えると地上152mから見た遠方500m超の街区ビルがカリングされ、山並みと近隣街区中心の眺望になる。`);

    box(mcx, fy + 12.0, mcz, 53, 1.0, 47, 0x1d3457);
    texBox(mcx, fy + 17.5, mcz, 34, 10, 30, STYLE.GLASS_CURTAIN, false);
    box(mcx, fy + 33, mcz, 0.75, 22, 0.75, 0xa8c8ea);
    box(mcx, fy + 44.4, mcz, 1.3, 1.3, 1.3, subAccent);
  }

  // ---- C. 2F Transfer Mezzanine (x ∈ [-96, +96], z ∈ [-794, -716], y = 9.00m) ----
  {
    const mezHoles = [
      {minX: -45.0, maxX: -39.0, minZ: -718.5, maxZ: -715.5},
      {minX: 39.0, maxX: 45.0, minZ: -718.5, maxZ: -715.5}
    ];
    addSlabWithHole(-96, 96, -794, -716, MEZZANINE_Y, mezHoles);
    box(0, MEZZANINE_Y - 0.22, -755, 192, 0.44, 78, 0x1b2c4c);
    box(0, MEZZANINE_Y + 0.55, -716, 76, 1.1, 0.35, accent, true);

    texBox(-72, MEZZANINE_Y + 2.1, -762, 22, 4.2, 18, STYLE.CYBER_MAGENTA, true);
    texBox(72, MEZZANINE_Y + 2.1, -762, 22, 4.2, 18, STYLE.GLASS_CURTAIN, true);
    label(-72, -762, '2F 札幌ラーメン共和国2091', '#ffd280', 7.5, 14);
    label(72, -762, '2F トランジットラウンジ', cfg.accent, 7.5, 14);
    note('station.mezzanine_2f', `2F 乗換コンコース＆ラーメン共和国2091（地上9m・幅192m）`, area,
      0, MEZZANINE_Y + 2, -755, 192, 6, 78,
      `1F中央コンコース・東側駅ビル2Fアトリウム・3Fリニアホームを立体接続する中二階乗換フロア。`,
      `問題点: ラーメン共和国の内部屋台ストリートは外観ファサード表現のみ。`);

    // Twin Life-Size 2F -> 3F Platform Escalators (rising Eastward x=-38 -> x=-12 from y=9.0m -> 16.5m)
    for (const [ez, lbl] of [[-744, 'Aホーム(1・2番線)'], [-780, 'Bホーム(3・4番線)']]) {
      addRamp(-38, -12, ez - 2.4, ez + 2.4, MEZZANINE_Y, PLATFORM_Y, 'x');
      for (let s = 0; s < 26; s++) {
        const t = (s + 0.5) / 26;
        const sx = -38 + t * 26;
        const sy = MEZZANINE_Y + t * (PLATFORM_Y - MEZZANINE_Y);
        box(sx, sy - 0.16, ez, 1.1, 0.32, 4.8, s % 2 === 0 ? 0x263c63 : 0x3b598c);
      }
      box(-25, (MEZZANINE_Y + PLATFORM_Y) * 0.5 + 0.55, ez - 2.55, 26.4, 1.05, 0.28, accent);
      box(-25, (MEZZANINE_Y + PLATFORM_Y) * 0.5 + 0.55, ez + 2.55, 26.4, 1.05, 0.28, accent);
      label(-25, ez, `2F⇄3F ${lbl}`, cfg.accent, 8, 18);
    }
  }

  // ---- D. 1:1 3F Twin Island Platforms (236m long x 14m wide, y = 16.50m) & Vaulted Shed ----
  {
    const platSpecs = [
      {id: 'plat_a', name: 'Aホーム (1・2番線)', cz: -744, zMin: -751.0, zMax: -737.0, holeZ: [-746.6, -741.4], color: accent},
      {id: 'plat_b', name: 'Bホーム (3・4番線)', cz: -780, zMin: -787.0, zMax: -773.0, holeZ: [-782.6, -777.4], color: subAccent}
    ];
    for (const pl of platSpecs) {
      addSlabWithHole(-118, 118, pl.zMin, pl.zMax, PLATFORM_Y, [
        {minX: -38.5, maxX: -12.4, minZ: pl.holeZ[0], maxZ: pl.holeZ[1]}
      ]);
      box(-78.2, PLATFORM_Y - 0.24, pl.cz, 79.6, 0.48, 14.0, 0x1e2e4c);
      box(52.8, PLATFORM_Y - 0.24, pl.cz, 130.4, 0.48, 14.0, 0x1e2e4c);
      box(-25.4, PLATFORM_Y - 0.24, pl.zMin + 2.2, 26.2, 0.48, 4.4, 0x1e2e4c);
      box(-25.4, PLATFORM_Y - 0.24, pl.zMax - 2.2, 26.2, 0.48, 4.4, 0x1e2e4c);
      // Yellow tactile warning blocks along full 236m platform edges
      box(0, PLATFORM_Y + 0.02, pl.zMin + 0.8, 234, 0.04, 0.4, 0xffd54f);
      box(0, PLATFORM_Y + 0.02, pl.zMax - 0.8, 234, 0.04, 0.4, 0xffd54f);
      box(-118, PLATFORM_Y + 0.55, pl.cz, 0.4, 1.1, 14.0, pl.color, true);
      box(118, PLATFORM_Y + 0.55, pl.cz, 0.4, 1.1, 14.0, pl.color, true);

      // Heated Glass Waiting Rooms (寒冷地ホーム待合室・実寸16m×5.6m×高3.4m) & Benches
      texBox(42, PLATFORM_Y + 1.7, pl.cz, 16, 3.4, 5.6, STYLE.GLASS_CURTAIN, true);
      box(42, PLATFORM_Y + 3.5, pl.cz, 16.5, 0.22, 5.9, pl.color);
      box(-58, PLATFORM_Y + 1.7, pl.cz, 14, 3.4, 5.6, STYLE.GLASS_CURTAIN, true);
      box(74, PLATFORM_Y + 0.45, pl.cz, 5.2, 0.48, 1.5, 0x2b456b, true);
      box(-84, PLATFORM_Y + 0.45, pl.cz, 5.2, 0.48, 1.5, 0x2b456b, true);
      // Platform Screen Door Overhead Header Frame (height 2.55m)
      box(0, PLATFORM_Y + 2.55, pl.zMin + 0.16, 232, 0.24, 0.36, pl.color);
      box(0, PLATFORM_Y + 2.55, pl.zMax - 0.16, 232, 0.24, 0.36, pl.color);
      label(0, pl.cz, `${pl.name} (全長236m)`, cfg.accent, 14, 28);
      note(`station.${pl.id}`, `3F ${pl.name}（全長236m×幅14m・地上16.5m）`, area,
        0, PLATFORM_Y + 2, pl.cz, 236, 5, 14,
        `最大9両分の乗降口がホーム内に揃う全長236m×幅14mの等身大島式ホーム。北海道仕様のガラス待合室と可動ホームドア、点字ブロックを完備。`,
        `問題点: 9両編成では先頭部がホーム端から張り出す。停車中に車体とホームの両方の扉が揃って開いた位置から乗降できる。`);
    }

    for (let t = 0; t < 4; t++) {
      box(0, PLATFORM_Y - 1.35, TRACK_Z[t], 240, 1.0, 4.6, 0x16243d);
      box(0, PLATFORM_Y - 0.8, TRACK_Z[t], 240, 0.2, 0.65, t % 2 === 0 ? accent : subAccent);
    }

    // Monumental 240m Vaulted Titanium-Glass Train Shed Canopy (y = 29.0m)
    box(0, 29.2, -762, 242, 0.9, 68, 0x162845);
    for (let r = 0; r < cfg.archRibs; r++) {
      const rx = cfg.archRibs === 1 ? 0 : -114 + (r / (cfg.archRibs - 1)) * 228;
      box(rx, 22.8, -795, 1.2, 13.5, 1.4, 0x28436e);
      box(rx, 22.8, -729, 1.2, 13.5, 1.4, 0x28436e);
      box(rx, 28.5, -762, 1.25, 1.0, 67, r % 2 === 0 ? accent : subAccent);
    }
    note('station.train_shed', `3F ホーム大屋根ヴォールトキャノピー（全長242m×幅68m×高29.2m）`, area,
      0, 28.5, -762, 242, 4, 68,
      `豪雪から4線2面のホームを守る巨大スノーシェルター大屋根。駅編集UIからアーチリブ本数とネオン色をリアルタイム変更可能。`,
      `問題点: 大屋根天井が不透明スラブのため3Fホーム内からは真上の雪空が見えず、東西開口部からの採光が中心となる。`);
  }

  for (let idx = 0; idx < cfg.customProps.length; idx++) {
    const p = cfg.customProps[idx];
    const col = hexToNum(p.color, accent);
    if (p.type === 'kiosk') {
      texBox(p.x, p.y + 2.0, p.z, 5.0, 4.0, 4.2, STYLE.CYBER_CYAN, true);
      box(p.x, p.y + 4.1, p.z, 5.2, 0.25, 4.4, col);
    } else if (p.type === 'bench') {
      box(p.x, p.y + 0.45, p.z, 4.4, 0.48, 1.4, 0x2c4266, true);
      box(p.x, p.y + 0.72, p.z, 4.6, 0.08, 1.5, col);
    } else if (p.type === 'pillar') {
      box(p.x, p.y + 3.5, p.z, 1.8, 7.0, 1.8, 0x1f3459, true);
      box(p.x, p.y + 2.6, p.z, 2.0, 1.4, 2.0, col);
    } else {
      dome(p.x, p.y + 0.9, p.z, 1.4, 1.8, 1.4, 0x172b4d, true);
      ring(p.x, p.y + 2.4, p.z, 1.9, col);
    }
    if (p.label) label(p.x, p.z, p.label, p.color, p.y - 2, p.y + 6);
    note(`station.custom.${idx}`, `ユーザー配置カスタム設備「${p.label || p.type}」`, area,
      p.x, p.y + 1.5, p.z, 4, 3, 4,
      `JSON設計図のcustomPropsで駅構内に追加されたユーザー定義オブジェクト。`,
      `問題点: GUIドラッグ配置ではなくJSON座標指定での配置方式。`);
  }
}

// ---------------------------------------------------------------------------
// 2. LIVE 1:1 LED DEPARTURE BOARDS & STATION SIGNAGE
// ---------------------------------------------------------------------------
export class StationSignBoards {
  constructor(T, scene) {
    this.T = T;
    this.scene = scene;
    this.group = new T.Group();
    scene.add(this.group);

    this.crown = this.makeBoard(38, 4.8, 0, 19.6, -616.8, 0, 1024, 144);
    this.conc1 = this.makeBoard(18, 4.2, 0, 6.8, -672, 0, 1024, 248);
    this.mez2 = this.makeBoard(16, 3.8, 0, MEZZANINE_Y + 5.2, -732, 0, 1024, 232);
    this.platA = this.makeBoard(14, 3.1, -2.0, PLATFORM_Y + 5.4, -744, Math.PI * 0.5, 960, 208);
    this.platB = this.makeBoard(14, 3.1, -2.0, PLATFORM_Y + 5.4, -780, Math.PI * 0.5, 960, 208);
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
// 3. 1:1 LIFE-SIZE RIDEABLE 4-TRACK FUTURISTIC TRAINS (24.5m x 3.38m x 3.75m per car!)
// ---------------------------------------------------------------------------
const DOOR_WIDTH = 1.45;
const DOOR_HEIGHT = 2.22;
const PANEL = DOOR_WIDTH / 2;
const SCREEN_OFFSET = 2.76; // 2.6 m to the platform + 0.16 m to the header
const RIDER_RADIUS = 0.29;
const AISLE_HALF = 0.475;
const CAR_PITCH = CAR_LENGTH + CAR_GAP;

export class NeoTrainFleet {
  constructor(T, scene, cfg) {
    this.T = T;
    this.scene = scene;
    this.group = new T.Group();
    scene.add(this.group);
    this.trains = [];
    this.psdPanels = [];
    this.status = [];
    this.rebuild(cfg);
  }

  clearGroup() {
    // The station editor rebuilds this fleet repeatedly. Share the cube and
    // materials within one fleet, then release each resource exactly once.
    const owned = new Set();
    this.group.traverse?.(node => {
      if (node.isInstancedMesh) node.dispose();
      if (node.geometry) owned.add(node.geometry);
      if (node.material) owned.add(node.material);
    });
    for (const resource of owned) resource.dispose();
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.trains = [];
    this.psdPanels = [];
  }

  rebuild(cfg) {
    this.clearGroup();
    this.config = cfg;
    const T = this.T;
    const cube = new T.BoxGeometry(1, 1, 1);

    cfg.trains.forEach((tr, ti) => {
      const dir = TRACK_DIR[ti];
      const trackZ = TRACK_Z[ti];
      const noseLen = tr.nose === 'wedge' ? 9.2 : tr.nose === 'stream' ? 7.2 : 3.8;
      const totalLen = tr.cars * CAR_PITCH - CAR_GAP + 2 * (noseLen - 0.1);
      const tGroup = new T.Group();
      const bodyMat = new T.MeshLambertMaterial({color: tr.bodyColor});
      const glowMat = new T.MeshBasicMaterial({color: tr.glowColor});
      const darkMat = new T.MeshLambertMaterial({color: 0x0f1a30});
      const glassMat = new T.MeshBasicMaterial({color: 0x8beeff, transparent: true, opacity: 0.24});
      const seatMat = new T.MeshLambertMaterial({color: 0x263f6b});
      const doorPanels = [];

      const platSide = (ti === 0 || ti === 2) ? -1 : 1;

      for (let cIdx = 0; cIdx < tr.cars; cIdx++) {
        const ox = (cIdx - (tr.cars - 1) * 0.5) * (CAR_LENGTH + CAR_GAP);
        const carG = new T.Group();
        carG.position.set(ox, TRAIN_FLOOR_Y, 0);

        const floor = new T.Mesh(cube, darkMat);
        floor.scale.set(CAR_LENGTH, 0.28, CAR_WIDTH);
        floor.position.set(0, -0.14, 0);
        carG.add(floor);

        const bogie = new T.Mesh(cube, darkMat);
        bogie.scale.set(CAR_LENGTH * 0.76, 0.65, CAR_WIDTH * 0.70);
        bogie.position.set(0, -0.60, 0);
        carG.add(bogie);

        // 3.43 m to the ceiling, 3.35 m beneath the strip.
        const roof = new T.Mesh(cube, bodyMat);
        roof.scale.set(CAR_LENGTH, 0.32, CAR_WIDTH);
        roof.position.set(0, CAR_HEIGHT - 0.16, 0);
        const roofStrip = new T.Mesh(cube, glowMat);
        roofStrip.scale.set(CAR_LENGTH - 1.0, 0.08, 0.55);
        roofStrip.position.set(0, CAR_HEIGHT - 0.36, 0);
        carG.add(roof, roofStrip);

        function piece(material, x, y, z, w, h, d) {
          const m = new T.Mesh(cube, material);
          m.position.set(x, y, z);
          m.scale.set(w, h, d);
          carG.add(m);
          return m;
        }

        // Split the sill, waist stripe and glass around the actual doorway.
        // Never open the side facing away from the island platform.
        for (const side of [-1, 1]) {
          const zWall = side * (CAR_WIDTH / 2 - 0.09);
          const entry = side === platSide;
          const width = entry ? (CAR_LENGTH - DOOR_WIDTH) / 2 : CAR_LENGTH;
          const offset = (CAR_LENGTH - width) / 2;
          for (const x of entry ? [-offset, offset] : [0]) {
            piece(bodyMat, x, 0.51, zWall, width, 1.02, 0.18);
            piece(glowMat, x, 1.06, zWall + side * 0.03, width, 0.24, 0.22);
            piece(glassMat, x, 1.96, zWall, width, 1.56, 0.06);
          }
          piece(bodyMat, 0, 3.085, zWall, CAR_LENGTH, 0.69, 0.18);
          if (entry) {
            piece(bodyMat, 0, (DOOR_HEIGHT+2.74)/2, zWall, DOOR_WIDTH, 2.74-DOOR_HEIGHT, 0.18);
            const panelZ = side * (CAR_WIDTH / 2 + 0.101);
            const leaf = sign => piece(darkMat, sign*PANEL/2, DOOR_HEIGHT/2,
                                        panelZ, PANEL, DOOR_HEIGHT, 0.08);
            doorPanels.push({left: leaf(-1), right: leaf(1)});
          }
        }

        // The 0.95 m aisle and central vestibule stay clear. Batch all 32
        // seat bases and backrests for one instanced draw per car.
        const seats = new T.InstancedMesh(cube, seatMat, 32);
        const transform = new T.Object3D();
        seats.count = 0;
        function seat(x,y,z,w,h,d) {
          transform.position.set(x,y,z);
          transform.scale.set(w,h,d);
          transform.updateMatrix();
          seats.setMatrixAt(seats.count++,transform.matrix);
        }
        for (let row=-4; row<=4; row++) {
          if (!row) continue;
          for (const side of [-1, 1]) {
            const sz = side * (AISLE_HALF + 0.51);
            seat(row*2.4, 0.225, sz, 0.95, 0.45, 1.02);
            seat(row*2.4 + Math.sign(row)*0.41, 0.70, sz, 0.13, 0.50, 1.02);
          }
        }
        carG.add(seats);
        // Closed ends bound the walkable interior of each 24.5 m car.
        for (const side of [-1,1])
          piece(bodyMat, side*(CAR_LENGTH/2-0.05), 1.715, 0, 0.10, 3.43, CAR_WIDTH);

        if (cIdx === 0 || cIdx === tr.cars - 1) {
          const endDir = cIdx === tr.cars - 1 ? 1 : -1;
          const noseGeo = tr.nose === 'wedge'
            ? new T.ConeGeometry(CAR_WIDTH * 0.58, noseLen, 4)
            : tr.nose === 'stream'
              ? new T.ConeGeometry(CAR_WIDTH * 0.50, noseLen, 8)
              : new T.BoxGeometry(noseLen, 3.3, CAR_WIDTH * 0.96);
          const nose = new T.Mesh(noseGeo, bodyMat);
          if (tr.nose !== 'cyber') {
            nose.rotation.z = -endDir * Math.PI * 0.5;
            if (tr.nose === 'wedge') nose.rotation.x = Math.PI * 0.25;
          }
          nose.position.set(endDir * (CAR_LENGTH * 0.5 + noseLen * 0.5 - 0.1), 1.55, 0);
          const headlight = new T.Mesh(cube, glowMat);
          headlight.scale.set(0.45, 0.36, CAR_WIDTH * 0.72);
          headlight.position.set(endDir * (CAR_LENGTH * 0.5 + noseLen - 0.35), 1.42, 0);
          carG.add(nose, headlight);
        }

        tGroup.add(carG);
      }

      // Align both screen doors and their fixed glass with the platform header.
      const psdZ = trackZ + platSide * SCREEN_OFFSET;
      const trackPsd = [];
      let edge = -118;
      const screen = (x, width, z, depth) => {
        const pane = new T.Mesh(cube, glassMat);
        pane.scale.set(width, 2.43, depth);
        pane.position.set(x, PLATFORM_Y + 2.43/2, z);
        this.group.add(pane);
        return pane;
      };
      const fixedUntil = end => screen((edge+end)/2, end-edge, psdZ+platSide*0.11, 0.06);
      for (let cIdx=0; cIdx<tr.cars; cIdx++) {
        const doorX = (cIdx - (tr.cars-1)/2)*CAR_PITCH;
        fixedUntil(doorX-PANEL);
        edge = doorX+PANEL;
        const left = screen(doorX-PANEL/2, PANEL, psdZ, 0.12);
        const right = screen(doorX+PANEL/2, PANEL, psdZ, 0.12);
        const bridge = new T.Mesh(cube, darkMat);
        const gap = 2.6 - CAR_WIDTH/2;
        bridge.scale.set(DOOR_WIDTH, 0.08, gap);
        bridge.position.set(doorX, TRAIN_FLOOR_Y-0.04, trackZ+platSide*(CAR_WIDTH/2+gap/2));
        bridge.visible = false;
        this.group.add(bridge);
        trackPsd.push({left, right, bridge, baseX:doorX});
      }
      fixedUntil(118);

      tGroup.position.set(0, 0, trackZ);
      this.group.add(tGroup);

      this.trains.push({
        cfg: tr, ti, dir, trackZ, platSide, totalLen, group: tGroup, doorPanels,
        psd: trackPsd,
        x: 0,
        doorOpen: 0,
        speed: 0
      });
    });
    this.status = cfg.trains.map(() => ({label: '運行中', color: '#8efaff'}));
  }

  update(dt, simTime, playerState) {
    for (let i = 0; i < this.trains.length; i++) {
      const tr = this.trains[i];
      const c = tr.cfg;
      tr.doorOpen = 0;
      tr.speed = c.speed;
      if (c.dwell <= 0) {
        tr.x = tr.dir * (((simTime*c.speed+i*760)%3600)-1800);
        this.status[i] = {label: '高速通過', color: '#ffd84a'};
      } else {
        // Integrate the selected speed so that distance, indication and
        // passenger speed agree. Only the outer loop at ±1710 m wraps.
        const ramp = 6, end = 1710, rampDistance = c.speed*ramp/2;
        const period = c.dwell + 2*ramp + 2*(end-rampDistance)/c.speed;
        const u = (simTime+i*8.6)%period;
        const t = u-ramp;
        if (t < 0 || t >= c.dwell) {
          const arrival = t < 0;
          const seconds = arrival ? -t : t-c.dwell;
          tr.speed = c.speed * Math.min(1, seconds/ramp);
          let distance = seconds < ramp ? seconds*tr.speed/2 : rampDistance+(seconds-ramp)*c.speed;
          if (distance >= end) distance -= 2*end;
          tr.x = tr.dir * (arrival ? -distance : distance);
          this.status[i] = arrival ? {label: 'まもなく到着', color: '#ffb84d'} :
            seconds < ramp ? {label: '発車', color: '#ff70a6'} : {label: '走行中', color: '#8efaff'};
        } else {
          tr.x = tr.speed = 0;
          tr.doorOpen = Math.min(1, t/1.2, (c.dwell-t)/1.2);
          this.status[i] = tr.doorOpen === 1 ? {label: '停車中・ドア開', color: '#4dffbe'} :
            {label: t < c.dwell/2 ? 'ドア開放中' : 'ドア閉鎖中', color: '#ffb84d'};
        }
      }
      tr.group.position.x = tr.x;
      const offset = PANEL*(0.5+tr.doorOpen);
      for (const dp of tr.doorPanels) {
        dp.left.position.x = -offset;
        dp.right.position.x = offset;
      }
      for (const sp of tr.psd) {
        sp.left.position.x = sp.baseX-offset;
        sp.right.position.x = sp.baseX+offset;
        sp.bridge.visible = tr.doorOpen > 0;
      }
      const ride = playerState?.ridingTrain;
      if (ride?.track === i+1) {
        // Preserve the local car position across the loop and station edits.
        const carX = tr.psd[Math.min(ride.carIndex, tr.psd.length-1)].baseX;
        playerState.x += tr.x - ride.trainX + carX - ride.carX;
        ride.carX = carX;
      }
    }
    if (playerState) this.resolveBoarding(playerState);
  }

  // Also called immediately after walking so the camera cannot clip a closed
  // door for one frame. Each rider belongs to one car until disembarking.
  resolveBoarding(p) {
    const ride = p.ridingTrain;
    if (!ride && (Math.abs(p.x) > 118 || p.y < PLATFORM_Y-0.35 || p.y > PLATFORM_Y+2.43)) return;
    for (const tr of this.trains) {
      const track = tr.ti+1;
      if (ride && ride.track !== track) continue;
      const side = tr.platSide;
      const depth = (p.z-tr.trackZ)*side;
      const edge = SCREEN_OFFSET+0.14+RIDER_RADIUS;
      if (!ride && (depth < 0 || depth > edge)) continue;
      const opening = PANEL*tr.doorOpen-RIDER_RADIUS;
      const door = tr.psd.find(d => Math.abs(p.x-d.baseX) <= opening);
      const canBoard = door && tr.speed === 0 && p.y <= PLATFORM_Y+0.24;
      if (!ride && !canBoard) {
        p.z = tr.trackZ + side*edge;
        return;
      }
      if (!ride && depth > SCREEN_OFFSET) return;

      const center = ride ? ride.carX : door.baseX;
      const across = p.x-tr.x-center;
      const inside = CAR_WIDTH/2-0.23-RIDER_RADIUS;
      const leaving = opening >= 0 && tr.speed === 0 && Math.abs(across) <= opening;
      if (ride && (depth >= SCREEN_OFFSET || (!leaving && depth > 2.13))) {
        p.z = tr.trackZ + side*(leaving ? SCREEN_OFFSET+0.01 : edge);
        p.y = PLATFORM_Y;
        p.vy = 0;
        p.ridingTrain = null;
        return;
      }
      const intoAisle = Math.abs(across) > 1.925-RIDER_RADIUS;
      const aisle = AISLE_HALF-RIDER_RADIUS;
      const extent = CAR_LENGTH/2-0.1-RIDER_RADIUS;
      p.x = tr.x+center+clamp(across,-extent,extent);
      p.z = tr.trackZ + side*clamp(depth,intoAisle ? -aisle : -inside,
        intoAisle ? aisle : leaving ? SCREEN_OFFSET : inside);
      p.y = TRAIN_FLOOR_Y;
      p.vy = 0;
      p.ridingTrain = {track, carX:center, trainX:tr.x,
                       carIndex:tr.psd.findIndex(d => d.baseX===center), name:tr.cfg.name, dest:tr.cfg.dest,
                       speedKmh:Math.round(tr.speed*3.6)};
      return;
    }
  }
}

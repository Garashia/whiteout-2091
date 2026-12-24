import {registerLandmarks} from './landmarks.js';
import {terminalPlan} from './terminal.js';
import {passage} from './terminal-concourse.js';
// Sapporo 2091 1:1 Human Life-Size Open-World Landmarks, Sidewalk Chikaho Entrances,
// Lifts, escalators and stairs, Debug Object Notes, and Unified 3D Physics Solver.
import {clamp, overlaps} from './engine.js';
import {CELL, HALF_GRID, STYLE, getCell} from './map.js';
import {groundCut, inCanal} from './ground.js';
import {LIFTS as LIFT_LIST, cabAt, landingAt, liftClear, liftFloor} from './lifts.js';
import {loadStationConfig, generateNeoStation, MEZZANINE_Y, PLATFORM_Y} from './station.js';

// 6 Underground Chikaho Entrances placed 100% ON THE PEDESTRIAN SIDEWALKS (|x| ∈ [10.6m, 15.6m]),
// completely clear of the 18m asphalt carriageway (x ∈ [-9.0m, +9.0m])!
export const CHIKAHO_HOLES = Object.freeze([
  {id: 'station_west', minX: -15.6, minZ: -576, maxX: -10.6, maxZ: -552, dir: 'north', label: '駅南口・西歩道チカホ出入口1'},
  {id: 'station_east', minX:  10.6, minZ: -576, maxX:  15.6, maxZ: -552, dir: 'north', label: '駅南口・東歩道チカホ出入口2'},
  {id: 'akapla_west',  minX: -15.6, minZ: -336, maxX: -10.6, maxZ: -312, dir: 'south', label: '北3条アカプラ・西歩道チカホ出入口3'},
  {id: 'akapla_east',  minX:  10.6, minZ: -336, maxX:  15.6, maxZ: -312, dir: 'south', label: '北3条・東歩道チカホ出入口4'},
  {id: 'odori_west',   minX: -15.6, minZ: -56,  maxX: -10.6, maxZ: -32,  dir: 'north', label: '大通北・西歩道チカホ出入口5'},
  {id: 'odori_east',   minX:  10.6, minZ: -56,  maxX:  15.6, maxZ: -32,  dir: 'north', label: '大通北・東歩道チカホ出入口6'}
]);

export const CHIKAHO_HOLE_RECTS = Object.freeze(
  [...CHIKAHO_HOLES, passage].map(h => [h.minX, h.minZ, h.maxX, h.maxZ])
);

const ALL_PASSAGES = [...CHIKAHO_HOLES,passage];
const CHIKAHO_Y = -6.0;
const CHIKAHO_MIN_X = -16.5, CHIKAHO_MAX_X = 16.5; // 33m-wide underground concourse spanning beneath roadway + both sidewalks!
const CHIKAHO_MIN_Z = -645, CHIKAHO_MAX_Z = 20;    // 665m life-size length from Sapporo Station South to Odori!

export const LIFTS = LIFT_LIST;

export const OPEN_INTERIOR_SPOTS = Object.freeze([
  {id:'station_south',name:'札幌駅・南口交通広場',short:'南口広場',tag:'南口',sub:'大時計・バスのりば',x:0,y:.01,z:-586,yaw:0,pitch:.17},
  {id:'arcade_west',name:'北一条地下街・西通り',short:'地下街 西通り',tag:'B1F 商店街',sub:'中央の連絡路から東通りへ',x:-32,y:-6,z:-219,yaw:.15,pitch:.05},
  {id:'arcade_east',name:'北一条地下街・東通り',short:'地下街 東通り',tag:'B1F 商店街',sub:'回遊できる地下商店街',x:31.1,y:-6,z:-169,yaw:-.42,pitch:.04},
  {id:'tram_station',name:'市電 駅前通北',short:'市電 駅前通北',tag:'環状線',sub:'内回り・外回りの市電を見学',x:7.8,y:0,z:-410,yaw:.615,pitch:.063},
  {id:'station_link',name:'地下歩行空間・札幌駅直結階段',short:'駅 B1F 直結階段',tag:'地下連絡口',sub:'直進して中央改札へ',x:10,y:-6,z:-613,yaw:0,pitch:.16},
  {id:'station_gates',name:'札幌駅・1F 中央改札',short:'駅1F 中央改札',tag:'改札・きっぷ',sub:'東に案内窓口、西に券売機',x:0,y:.08,z:-661,yaw:0,pitch:.133},
  {id:'station_transfer',name:'札幌駅・2F 乗換コンコース',short:'駅2F 乗換',tag:'乗換',sub:'直進して右の階段から3Fホームへ',x:-43,y:9,z:-729,yaw:0,pitch:.05},
  {id:'station_platform_b',name:'札幌駅・3F 3・4番線ホーム',short:'駅3F 3・4',tag:'Bホーム',sub:'3・4番線の列車に乗車',x:0,y:16.52,z:-779,yaw:0,pitch:.05},
  {
    id: 'station_platform',
    name: 'ネオ札幌駅・3F 1・2番線ホーム',
    short: '駅3F リニアホーム',
    tag: '駅3F・236m実寸',
    sub: '24.5m実寸車両へドア開時にそのまま乗車',
    x: 0, y: PLATFORM_Y + 0.02, z: -743, yaw: 0.0, pitch: 0.05
  },
  {
    id: 'station_mall',
    name: '駅ビル1F 吹き抜け広場',
    short: '駅ビル 吹き抜け',
    tag: '駅ビル 1F–4F',
    sub: '4層の店舗街。エスカレーターで上へ',
    x: 180, y: 0.1, z: -624, yaw: 0, pitch: 0.12
  },
  {
    id: 'chikaho',
    name: '地下歩行空間 チ・カ・ホ (B1F)',
    short: 'チ・カ・ホ B1F',
    tag: '地下街 (-6m)',
    sub: '左右歩道上の6箇所の出入口と階段で直結',
    x: 0, y: CHIKAHO_Y, z: -340, yaw: 0.0, pitch: 0.04
  },
  {
    id: 'akarenga_hall',
    name: '赤れんが庁舎・明治大広間',
    short: '赤れんが庁舎 正玄関',
    tag: '明治建築 1F/2F',
    sub: 'アカプラ正面アーチから徒歩入館',
    x: -528, y: 0.08, z: -300, yaw: 1.57, pitch: 0.07
  },
  {
    id: 'jr_skylobby',
    name: '駅ビル 38F 展望室 T38',
    short: '展望室 T38',
    tag: '展望 +152m',
    sub: '四方の窓辺と茶房。1Fへ直通エレベーター',
    x: 180, y: 152.05, z: -653.5, yaw: Math.PI, pitch: 0.02
  },
  {
    id: 'tv_deck',
    name: '大通テレビ塔・90m展望デッキ',
    short: 'テレビ塔 90m',
    tag: '展望 +90.4m',
    sub: '大通公園の軸と西の山並みを一望',
    x: 180, y: 90.38, z: 65, yaw: 1.57, pitch: -0.05
  },
  {
    id: 'brewery_hall',
    name: '開拓赤煉瓦・量子ビヤホール',
    short: '赤煉瓦ビヤホール',
    tag: '明治産業×近未来',
    sub: '幅58m煉瓦大ホール＆巨大銅製醸造釜',
    x: 634, y: 0.08, z: -420, yaw: -1.57, pitch: 0.08
  }
]);

export const CUTAWAY_ZONES = Object.freeze([
  {id: 'station_platform',  name: 'ネオ札幌超電導駅・3Fホーム',     minX: -120, maxX: 120, minZ: -796, maxZ: -728, minY: 14.5, maxY: 30.0, floorY: PLATFORM_Y, accent: 0x3ef8ff},
  {id: 'station_mezzanine', name: 'ネオ札幌駅・2F乗換コンコース',   minX: -98,  maxX: 118.4, minZ: -796, maxZ: -616, minY: 6.8,  maxY: 14.4, floorY: MEZZANINE_Y, accent: 0xff3f96},
  {id: 'station_concourse', name: 'ネオ札幌超電導駅・1Fコンコース', minX: -119, maxX: 120, minZ: -805, maxZ: -617, minY: -0.5, maxY: 6.8,  floorY: 0.08, accent: 0x45f8ff},
  ...[['1F 北の食卓・おみやげ', .08], ['2F ファッション', 4.5], ['3F 本と雑貨・駅連絡口', 9], ['4F レストラン街', 13.5]].map(([name, y], k) => ({
    id: `mall_${k + 1}f`, name: '駅ビル ' + name, tag: k + 1 + 'F', glazed: true, minX: 118.4, maxX: 222.6, minZ: -702.6, maxZ: -617.4, minY: y - .58, maxY: y + 3.84, floorY: y, accent: 0xd9a05a})),
  {id: 'jr_skylobby_38f',   name: '駅ビル 38F 展望室 T38', tag: '38F', glazed: true, minX: 153.5,  maxX: 206.5, minZ: -683.5, maxZ: -636.5, minY: 150.0, maxY: 158.0, floorY: 152.0, accent: 0xd9a05a},
  {id: 'akarenga_hall',     name: '旧道庁・赤れんが庁舎 明治大広間', minX: -559, maxX: -521, minZ: -331, maxZ: -269, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffc675},
  {id: 'clock_tower',       name: '札幌市時計台・旧演武場', minX: 149, maxX: 174, minZ: -190, maxZ: -170, minY: -0.5, maxY: 14.0, floorY: 0.08, accent: 0x56f7ff},
  {id: 'brewery_hall',      name: '開拓赤煉瓦・量子ビヤホール',       minX: 626,  maxX: 674, minZ: -449, maxZ: -391, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffa947},
  {id: 'taisho_hall',       name: '豊平大正公会堂・電脳交響ホール',   minX: -328, maxX: -272, minZ: 638,  maxZ: 682,  minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0x8efaff},
  {id: 'tv_deck_90m',       name: '大通テレビ塔・90m展望デッキ',      minX: 169.5, maxX: 190.5, minZ: 49.5, maxZ: 70.5, minY: 89.0, maxY: 98.0, floorY: 90.38, accent: 0xff4593}
]);

function buildOpenWorld(stationCfg) {
  const blocks = [];
  const trims = [];
  const roofs = [];
  const domes = [];
  const rings = [];
  const trees = [];
  const colliders = [];
  const slabs = [];
  const ramps = [];
  const belts = [];
  const labels = [];
  const debugNotes = []; // Structured design intent & issue annotations for EVERY open-world object!

  const addCol = (x, z, w, d, yMin = 0, yMax = 240) => colliders.push({x, z, w, d, yMin, yMax});
  const addSlab = (cx, cz, w, d, y) => slabs.push({minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y});
  const addSlabWithHole = (minX, maxX, minZ, maxZ, y, holes = []) => slabs.push({minX, maxX, minZ, maxZ, y, holes});
  const addRamp = (minX, maxX, minZ, maxZ, yStart, yEnd, axis = 'z') => ramps.push({minX, maxX, minZ, maxZ, yStart, yEnd, axis});
  // Moving steps: whoever stands on them is carried at `pace` metres a second.
  const addBelt = (minX, maxX, minZ, maxZ, yMin, yMax, vx, vz) => belts.push({minX, maxX, minZ, maxZ, yMin, yMax, vx, vz});
  const box = (x, y, z, w, h, d, col, solid = false, rx = 0, ry = 0, rz = 0) => {
    trims.push({x, y, z, w, h, d, col, rx, ry, rz});
    if (solid) addCol(x, z, w, d, y - h * 0.5, y + h * 0.5);
  };
  const texBox = (x, y, z, w, h, d, style, solid = false) => {
    blocks.push({x, y, z, w, h, d, style});
    if (solid) addCol(x, z, w, d, y - h * 0.5, y + h * 0.5);
  };
  const roof = (x, y, z, w, h, d, col) => roofs.push({x, y, z, w, h, d, col});
  const dome = (x, y, z, w, h, d, col, solid = false) => {
    domes.push({x, y, z, w, h, d, col});
    if (solid) addCol(x, z, w * 1.5, d * 1.5, y - h * 0.5, y + h * 0.5);
  };
  const ring = (x, y, z, r, col) => rings.push({x, y, z, r, col});
  const tree = (x, y, z, s = 1) => trees.push({x, y, z, s});
  const label = (x, z, text, col, yMin = -10, yMax = 240) => labels.push({x, z, yMin, yMax, text, col});
  const note = (id, title, area, x, y, z, w, h, d, intent, issue) => {
    debugNotes.push({id, title, area, x, y, z, w, h, d, intent, issue});
  };

  function wallWithDoor(cx, cz, y0, H, thick, len, axis, style, doorWidth = 6.4, doorHeight = 4.6) {
    const half = len * 0.5, dh = doorWidth * 0.5;
    const segLen = half - dh;
    const lintelH = Math.max(0.5, H - doorHeight);
    if (axis === 'z') {
      if (segLen > 0.2) {
        texBox(cx, y0 + H * 0.5, cz - half + segLen * 0.5, thick, H, segLen, style, true);
        texBox(cx, y0 + H * 0.5, cz + half - segLen * 0.5, thick, H, segLen, style, true);
      }
      texBox(cx, y0 + doorHeight + lintelH * 0.5, cz, thick, lintelH, doorWidth, style, false);
      box(cx, y0 + doorHeight * 0.5, cz - dh, thick + 0.26, doorHeight, 0.36, 0xffd27a);
      box(cx, y0 + doorHeight * 0.5, cz + dh, thick + 0.26, doorHeight, 0.36, 0xffd27a);
      box(cx, y0 + doorHeight, cz, thick + 0.32, 0.36, doorWidth + 0.6, 0x4ef8ff);
    } else {
      if (segLen > 0.2) {
        texBox(cx - half + segLen * 0.5, y0 + H * 0.5, cz, segLen, H, thick, style, true);
        texBox(cx + half - segLen * 0.5, y0 + H * 0.5, cz, segLen, H, thick, style, true);
      }
      texBox(cx, y0 + doorHeight + lintelH * 0.5, cz, doorWidth, lintelH, thick, style, false);
      box(cx - dh, y0 + doorHeight * 0.5, cz, 0.36, doorHeight, thick + 0.26, 0xffd27a);
      box(cx + dh, y0 + doorHeight * 0.5, cz, 0.36, doorHeight, thick + 0.26, 0xffd27a);
      box(cx, y0 + doorHeight, cz, doorWidth + 0.6, 0.36, thick + 0.32, 0x4ef8ff);
    }
  }

  function drawSteps(minX, maxX, minZ, maxZ, yStart, yEnd, count, col, trimCol) {
    const cx = (minX + maxX) * 0.5, w = maxX - minX;
    const dz = (maxZ - minZ) / count;
    for (let s = 0; s < count; s++) {
      const t = (s + 0.5) / count;
      const sy = yStart + (yEnd - yStart) * t;
      const sz = minZ + (s + 0.5) * dz;
      box(cx, sy - 0.16, sz, w, 0.32, Math.abs(dz) + 0.08, s % 2 === 0 ? col : trimCol);
    }
  }

  // -------------------------------------------------------------------------
  // A. 1:1 札幌駅前通地下歩行空間「チ・カ・ホ」(B1F, y = -6.0m, 33m wide x 665m long)
  //    + 6 SIDEWALK ENTRANCE PAVILIONS (100% on East/West sidewalks, zero roadway holes!)
  // -------------------------------------------------------------------------
  {
    const cw = CHIKAHO_MAX_X - CHIKAHO_MIN_X;
    const cd = CHIKAHO_MAX_Z - CHIKAHO_MIN_Z;
    const ccx = (CHIKAHO_MIN_X + CHIKAHO_MAX_X) * 0.5;
    const ccz = (CHIKAHO_MIN_Z + CHIKAHO_MAX_Z) * 0.5;
    const ceilY = -0.42;
    const wallH = ceilY - CHIKAHO_Y; // ~5.58m underground structural height!

    addSlab(ccx, ccz, cw, cd, CHIKAHO_Y);
    box(ccx, CHIKAHO_Y - 0.2, ccz, cw + 1.0, 0.4, cd + 1.0, 0x162440);
    box(-5.5, CHIKAHO_Y + 0.02, ccz, 0.3, 0.04, cd - 6, 0x3cf8ff);
    box(5.5, CHIKAHO_Y + 0.02, ccz, 0.3, 0.04, cd - 6, 0x3cf8ff);

    // Outer retaining walls
    for(const x of [-17,17])for(const [a,b] of [[CHIKAHO_MIN_Z,-290],[-150,CHIKAHO_MAX_Z]]){
      box(x,CHIKAHO_Y+wallH*.5,(a+b)*.5,1,wallH,b-a,0x1b2b4a,true);
    }
    addRamp(passage.minX,passage.maxX,passage.minZ,passage.maxZ,.08,CHIKAHO_Y,'z');
    box(ccx, CHIKAHO_Y + wallH * 0.5, CHIKAHO_MIN_Z - 0.5, cw + 2.0, wallH, 1.0, 0x142442, true);
    box(ccx, CHIKAHO_Y + wallH * 0.5, CHIKAHO_MAX_Z + 0.5, cw + 2.0, wallH, 1.0, 0x142442, true);

    // Central underground ceiling beneath the 18m asphalt roadway (x ∈ [-10.5, +10.5]) — completely continuous!
    box(0,ceilY,-293,21,.34,626,0x0f1a33);
    box(0,ceilY,-613.5,33,.34,15,0x0f1a33);
    box(-4.55,ceilY,-633,23.9,.34,24,0x0f1a33);
    box(14.55,ceilY,-633,3.9,.34,24,0x0f1a33);
    // Sidewalk-zone ceiling segments between the 3 Z-pairs of sidewalk stairwells
    const sideSegs = [[-606, -576], [-552, -336], [-312, -56], [-32, 20]];
    for (const [z0, z1] of sideSegs) {
      box(-13.5, ceilY, (z0 + z1) * 0.5, 6.0, 0.34, z1 - z0, 0x0f1a33);
      box(13.5, ceilY, (z0 + z1) * 0.5, 6.0, 0.34, z1 - z0, 0x0f1a33);
    }

    // Digital media pillars & underground rest/cafe spaces
    for (let pz = -588; pz <= 0; pz += 32) {
      for (const sx of [-8.8, 8.8]) {
        box(sx, CHIKAHO_Y + wallH * 0.5, pz, 1.5, wallH, 1.5, 0x223861, true);
        box(sx, CHIKAHO_Y + 2.5, pz, 1.72, 2.3, 1.72, (Math.round(pz / 32)) % 2 === 0 ? 0x45f8ff : 0xffcb74);
      }
      box(0, ceilY - 0.22, pz, 20, 0.18, 0.6, 0x8efaff);
    }
    label(0, -420, 'チ・カ・ホ カフェラウンジ B1F', '#ffd280', -8, -1.5);
    label(0, -190, '北1条地下メディア広場 B1F', '#62fbff', -8, -1.5);
    note('chikaho.main_concourse', `札幌駅前通地下歩行空間「チ・カ・ホ」B1F本通（全長665m×幅33m×天井高5.5m）`, '札幌駅前通・中央街区',
      0, CHIKAHO_Y + 2.5, ccz, cw, 5.5, cd,
      `札幌駅と大通を結ぶ架空の地下通路。冬の吹雪を避けて札幌駅南口から北3条・大通までシームレスに地下移動でき、デジタルサイネージ柱と憩いの空間を備える。`,
      `北端の東側階段は駅1Fへ直結。大通側の地下鉄は未接続。`);

    for(const side of [-1,1]){
      const name=side<0?'西':'東';
      note('chikaho.arcade.'+(side<0?'west':'east'),'北一条地下街・'+name+'通り','札幌駅前通・地下街',
        side*32,-3.5,-220,31,5,140,'12店舗と3か所の連絡路。内側6店舗は中央の地下歩行空間まで通り抜け可能。',
        '店内を歩いて見学できる。商品の購入や店員との会話には未対応。');
    }
    // 6 Sidewalk Glass Entrance Pavilions (|x| ∈ [10.6m, 15.6m] — strictly on pedestrian sidewalks!)
    // Direction is the direction of descent, matching the classic map.
    for (const h of CHIKAHO_HOLES) {
      const hcx = (h.minX + h.maxX) * 0.5;
      const hw = h.maxX - h.minX;   // 5.0m wide sidewalk pavilion
      const hcz = (h.minZ + h.maxZ) * 0.5;
      const hd = h.maxZ - h.minZ;   // 24.0m stair run (6m drop over 24m = gentle 14° life-size stair slope!)
      const yMinZ = h.dir === 'south' ? 0.0 : CHIKAHO_Y;
      const yMaxZ = h.dir === 'south' ? CHIKAHO_Y : 0.0;
      addRamp(h.minX, h.maxX, h.minZ, h.maxZ, yMinZ, yMaxZ, 'z');
      drawSteps(h.minX, h.maxX, h.minZ, h.maxZ, yMinZ, yMaxZ, 24, 0x2a3c5e, 0x3b537e);

      // Life-size Glass-and-Steel Sidewalk Pavilion Enclosure (3.1m tall above sidewalk!)
      // Side walls (from B1F up to +3.0m pavilion roof!)
      const fallbackStart = trims.length;
      const wallBot = CHIKAHO_Y;
      const pavTop = 3.05;
      const pavH = pavTop - wallBot;
      const pavMidY = (wallBot + pavTop) * 0.5;
      box(h.minX - 0.18, pavMidY, hcz, 0.32, pavH, hd + 0.4, 0x234166, true);
      box(h.maxX + 0.18, pavMidY, hcz, 0.32, pavH, hd + 0.4, 0x234166, true);
      // Pavilion glass roof hood protecting stairs from snow!
      box(hcx, pavTop + 0.12, hcz, hw + 0.8, 0.24, hd + 0.6, 0x183254);
      box(hcx, pavTop + 0.26, hcz, hw + 0.9, 0.10, hd + 0.7, 0x52f8ff);
      // Back wall closing the deep end of the pavilion above street level
      const backZ = h.dir === 'south' ? h.maxZ + 0.18 : h.minZ - 0.18;
      box(hcx, 1.55, backZ, hw + 0.6, 3.1, 0.34, 0x234166, true);
      // Open front entrance portal sign beam at 2.65m height (comfortable 1:1 2.5m+ doorway headroom!)
      const entryZ = h.dir === 'south' ? h.minZ : h.maxZ;
      box(hcx, 2.75, entryZ, hw + 0.8, 0.55, 0.65, 0x0e1e3a);
      box(hcx, 2.52, entryZ, hw + 0.7, 0.14, 0.72, 0x4dfaff);
      // Retain collision, stair geometry and pins when detailed meshes replace the shell.
      for(let k=fallbackStart;k<trims.length;k++)trims[k].portal=h.id;
      label(hcx, entryZ, h.label, '#62fbff', -2, 6);

      note(`chikaho.portal.${h.id}`, `${h.label}（有効幅5.0m×奥行24m・ガラス上屋）`, '札幌駅前通・中央街区',
        hcx, 1.5, hcz, hw + 0.8, 3.2, hd + 0.8,
        `車道（中央18m・4車線）を一切阻害しないよう、駅前通の左右歩道（幅7.5m帯の|x|=10.6〜15.6m）上に設置した実寸ガラス屋根付き地下街出入口。車道から歩道を渡って進入できる半透明の屋根、手すりと24段の緩勾配階段（蹴上25cm）を備える。`,
        `問題点: 屋根の張り出しを含めた幅は約6m。側面では柱と縁石の間隔が狭い。GLBを読めない場合は簡易上屋を表示する。`);
    }
  }

  // -------------------------------------------------------------------------
  // B + C. 1:1 Life-Size Editable Neo Sapporo Station, Mall & 173m JR Monolith
  // -------------------------------------------------------------------------
  generateNeoStation(stationCfg || loadStationConfig(), {
    addCol, addSlab, addSlabWithHole, addRamp, box, texBox, dome, ring, tree, label, drawSteps, note
  });

  // -------------------------------------------------------------------------
  registerLandmarks({addCol,addSlab,addSlabWithHole,addRamp,addBelt,note,label});

  // F. 1:1 創成イースト・開拓赤煉瓦 量子ビヤホール (cx = 650, cz = -420, 48m × 58m × 煙突54m!)
  // -------------------------------------------------------------------------
  {
    const cx = 650, cz = -420, w = 48, d = 58, H = 18.5, th = 1.6;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x332420);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    wallWithDoor(cx - w * 0.5, cz, 0, H, th, d, 'z', STYLE.MEIJI_BRICK, 7.6, 5.4);

    for (const kz of [-15, 0, 15]) {
      dome(cx + 12, 3.4, cz + kz, 3.8, 6.8, 3.8, 0xc86d3b, true);
      dome(cx + 12, 8.2, cz + kz, 2.4, 3.0, 2.4, 0xe0864f);
      ring(cx + 12, 5.8, cz + kz, 4.2, 0x3ef8ff);
      ring(cx + 12, 9.4, cz + kz, 2.8, 0xffa947);
    }
    for (const tz of [-14, 0, 14]) {
      box(cx - 8, 0.42, cz + tz, 10.5, 0.84, 2.6, 0x6b3e26, true);
      box(cx - 8, 0.88, cz + tz, 10.7, 0.10, 2.8, 0xffc875);
    }
    roof(cx, H + 4.4, cz, w + 1.8, 8.8, d + 1.8, 0x3b4459);
    dome(cx + 28, 27, cz - 24, 3.6, 54, 3.6, 0x823028, true);
    for (const ry of [20, 32, 43, 52]) ring(cx + 28, ry, cz - 24, 4.0, 0x3cf8ff);
    label(cx + 10, cz, '明治銅製×量子醸造釜 (58mホール)', '#ffb35c', -1, 18);

    note('landmark.brewery_hall', `創成イースト・開拓赤煉瓦麦酒工廠＆54mプラズマ煙突（幅48m×奥行58m）`, '創成イースト・赤煉瓦工廠',
      cx, 18, cz, w + 14, 54, d + 4,
      `明治期の開拓使麦酒醸造所（サッポロファクトリー赤レンガ館）を実寸大ホール＆高さ54m大煙突で再現。内部には直径7m級の銅製仕込釜3基と超電導冷却リングが並び、西大扉からシームレスに入館可能。`,
      `問題点: サッポロファクトリー特徴の巨大ガラスアトリウム棟との屋内連絡通路は省略し、独立した大煉瓦ホール＋東隣倉庫群の構成としている。`);
  }

  // -------------------------------------------------------------------------
  // G. 1:1 豊平大正公会堂・電脳交響ホール (cx = -300, cz = 660, 56m × 44m × 双塔35m!)
  // -------------------------------------------------------------------------
  {
    const cx = -300, cz = 660, w = 56, d = 44, H = 19.0, th = 1.6;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x2f2f38);
    texBox(cx - w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    wallWithDoor(cx, cz - d * 0.5, 0, H, th, w, 'x', STYLE.TAISHO_STONE, 7.6, 5.4);

    addSlab(cx, cz + 14, 42, 12, 1.3);
    box(cx, 0.65, cz + 14, 42, 1.3, 12, 0x3b2a28);
    addRamp(cx - 5, cx + 5, cz + 5.5, cz + 8.2, 0.08, 1.3, 'z');
    for (let i = -12; i <= 12; i++) {
      const ph = 5.0 + Math.abs(Math.cos(i * 0.28)) * 8.2;
      box(cx + i * 1.4, 1.3 + ph * 0.5, cz + 19.2, 0.85, ph, 0.85, Math.abs(i) % 3 === 0 ? 0x7efaff : 0xe5c17b);
    }
    ring(cx, 9.2, cz + 16.5, 6.4, 0x8efaff);

    for (const rz of [-10, -4, 2]) {
      for (const sx of [-12, 12]) box(cx + sx, 0.48, cz + rz, 14, 0.96, 2.2, 0x7a2239, true);
    }
    roof(cx, H + 4.5, cz, w + 2.0, 9.0, d + 2.0, 0x3e9b82);
    texBox(cx - 22, 16.5, cz - 17, 10, 33, 10, STYLE.TAISHO_STONE, true);
    texBox(cx + 22, 16.5, cz - 17, 10, 33, 10, STYLE.TAISHO_STONE, true);
    dome(cx - 22, 36.2, cz - 17, 5.2, 6.8, 5.2, 0x45ad91);
    dome(cx + 22, 36.2, cz - 17, 5.2, 6.8, 5.2, 0x45ad91);
    label(cx, cz + 14, '量子パイプオルガン大舞台', '#8efaff', -1, 18);

    note('landmark.taisho_civic_hall', `豊平大正公会堂・電脳交響ホール（実寸：幅56m×奥行44m×双塔高39.6m）`, '南5条・大正白石公会堂',
      cx, 18, cz, w + 4, 40, d + 4,
      `豊平館や大正期ネオ・ルネサンス様式公会堂をモチーフにした幅56m・双塔付き大規模音楽堂。北正面の列柱玄関から大ホール客席・高さ14mの量子パイプオルガン舞台まで段差スロープで登壇可能。`,
      `問題点: オルガン演奏の空間オーディオ自動再生は未実装（リフト・UI操作音のみCarol Sound対応）。2Fバルコニー席は装飾表現。`);
  }

  // -------------------------------------------------------------------------
  const terminal = terminalPlan(stationCfg || loadStationConfig(),colliders,addSlab);
  // Put each obstacle in every sector touched by its footprint. Rebuilt
  // with the terminal plan, so edits never retain a stale collision index.
  const sectors = new Map();
  for (const c of colliders) {
    for(let i=Math.floor((c.x-c.w/2)/32); i<=Math.floor((c.x+c.w/2)/32); i++)
      for(let j=Math.floor((c.z-c.d/2)/32); j<=Math.floor((c.z+c.d/2)/32); j++) {
        const key=i*1024+j;
        if (!sectors.has(key)) sectors.set(key,[]);
        sectors.get(key).push(c);
      }
  }
  // Floors and inclines get a coarser index of the same kind.
  const surfaces = new Map();
  for (const [kind, list] of [['slabs', slabs], ['ramps', ramps]]) for (const s of list) {
    for (let i = Math.floor(s.minX / 64); i <= Math.floor(s.maxX / 64); i++)
      for (let j = Math.floor(s.minZ / 64); j <= Math.floor(s.maxZ / 64); j++) {
        const key = i * 1024 + j;
        if (!surfaces.has(key)) surfaces.set(key, {slabs: [], ramps: []});
        surfaces.get(key)[kind].push(s);
      }
  }
  return {sectors, surfaces, terminal, belts, blocks, trims, roofs, domes, rings, trees, colliders, slabs, ramps, labels, debugNotes};
}

let worldCache = null;
export function getOpenWorld() {
  if (!worldCache) worldCache = buildOpenWorld(loadStationConfig());
  return worldCache;
}

export function rebuildOpenWorld(stationCfg) {
  worldCache = buildOpenWorld(stationCfg);
  return worldCache;
}

/** What a visitor can do here: ride (inside a car) or call one at a landing. */
export function findNearbyLift(x, y, z) {
  const inside = cabAt(x, y, z);
  if (inside) return {car: inside, lift: inside.lift, inside: true, stop: inside.stop};
  const at = landingAt(x, y, z);
  return at && {...at, lift: at.car.lift, inside: false};
}

export function queryLocationZone(x, y, z) {
  if(y < -1.8 && Math.abs(x)<=47.5 && z>=-290 && z<=-150)
    return {id:'arcade',name:'北一条地下街',floorTag:'B1F',isUnderground:true,isIndoors:true,minX:-47.5,maxX:47.5,minZ:-290,maxZ:-150};
  if (y < -1.8 && x >= CHIKAHO_MIN_X && x <= CHIKAHO_MAX_X && z >= CHIKAHO_MIN_Z && z <= CHIKAHO_MAX_Z) {
    return {id: 'chikaho', name: '地下歩行空間 チ・カ・ホ', floorTag: 'B1F', isUnderground: true, isIndoors: true, minX: CHIKAHO_MIN_X, maxX: CHIKAHO_MAX_X, minZ: CHIKAHO_MIN_Z, maxZ: CHIKAHO_MAX_Z};
  }
  for (const cz of CUTAWAY_ZONES) {
    if (cz.id==='clock_tower' && x>157.484 && Math.abs(z+180)>6.06) continue;
    if (x >= cz.minX && x <= cz.maxX && z >= cz.minZ && z <= cz.maxZ && y >= cz.minY && y <= cz.maxY) {
      const fTag = cz.tag ? cz.tag : cz.floorY > 60 ? '90m' : cz.floorY > 13 ? '3F' : cz.floorY > 5 ? '2F' : (y > 3.6 && ['akarenga_hall','clock_tower'].includes(cz.id) ? '2F' : '1F');
      return {...cz, floorTag: fTag, isUnderground: false, isIndoors: true};
    }
  }
  return null;
}

export function supportY(x, z, currentY) {
  const ow = getOpenWorld();
  const maxStep = currentY + 0.95;
  let best = -999;

  // Ground plane y = 0 exists everywhere outside the 6 Sidewalk Chikaho openings!
  let inHole = false;
  for (const h of ALL_PASSAGES) {
    if (x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ) {
      inHole = true;
      break;
    }
  }
  if (!inHole && 0 <= maxStep && !groundCut(x, z)) best = Math.max(best, 0);

  const car = liftFloor(x, currentY, z);
  if (car !== null) return car;

  const near = ow.surfaces.get(Math.floor(x / 64) * 1024 + Math.floor(z / 64));
  if (!near) return best > -500 ? best : CHIKAHO_Y;
  for (const s of near.slabs) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && s.y <= maxStep) {
      let cut = false;
      if (s.holes) {
        for (const hl of s.holes) {
          if (x > hl.minX && x < hl.maxX && z > hl.minZ && z < hl.maxZ) {
            cut = true;
            break;
          }
        }
      }
      if (!cut && s.y > best) best = s.y;
    }
  }
  for (const r of near.ramps) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const t = r.axis === 'z'
        ? clamp((z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ), 0, 1)
        : clamp((x - r.minX) / Math.max(0.01, r.maxX - r.minX), 0, 1);
      const ry = r.yStart + (r.yEnd - r.yStart) * t;
      if (ry <= maxStep && ry > best) best = ry;
    }
  }
  return best > -500 ? best : CHIKAHO_Y;
}

export function isClear3D(x, y, z, radius = 0.65) {
  const limit = HALF_GRID * CELL;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  // A lift car and its doorway are narrower than any corridor.
  const shaft = liftClear(x, y, z, radius);
  if (shaft !== null) return shaft;
  const foot = {x: x - radius, y: z - radius, w: radius * 2, h: radius * 2};
  const yLo = y + 0.38, yHi = y + 1.68;

  const ow = getOpenWorld();
  for (let i=Math.floor((x-radius)/32);i<=Math.floor((x+radius)/32);i++)
    for (let j=Math.floor((z-radius)/32);j<=Math.floor((z+radius)/32);j++) {
      const sector=ow.sectors.get(i*1024+j);
      if(!sector) continue;
      for (const c of sector) {
        if (yHi >= c.yMin && yLo <= c.yMax &&
            Math.abs(x-c.x)<c.w*.5+radius && Math.abs(z-c.z)<c.d*.5+radius) return false;
      }
    }

  if (y > -1.0 && y < 140) {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const cell = getCell(ci + di, cj + dj);
        for (const col of cell.colliders) {
          if (y < 70 && !col.planOnly && overlaps(foot, col)) return false;
        }
      }
    }
  }
  return true;
}

export function stepOpenWorldPlayer(state, moveX, moveZ, dt, jumpPressed = false) {
  const cab = cabAt(state.x, state.y, state.z);
  if (cab && cab.goal !== null) {
    // stepLifts() moves the car; the passenger may turn and shuffle inside it.
    if (moveX && isClear3D(state.x + moveX, state.y, state.z)) state.x += moveX;
    if (moveZ && isClear3D(state.x, state.y, state.z + moveZ)) state.z += moveZ;
    state.y = cab.y;
    state.vy = 0;
    state.liftTargetY = cab.lift.stops[cab.goal].y;
    return;
  }
  state.liftTargetY = null;

  if (state.ridingTrain) {
    state.x += moveX;
    state.z += moveZ;
    state.vy = 0;
    return;
  }

  if (moveX !== 0 && isClear3D(state.x + moveX, state.y, state.z)) state.x += moveX;
  if (moveZ !== 0 && isClear3D(state.x, state.y, state.z + moveZ)) state.z += moveZ;

  for (const b of getOpenWorld().belts) {
    if (state.x < b.minX || state.x > b.maxX || state.z < b.minZ || state.z > b.maxZ || state.y < b.yMin - .3 || state.y > b.yMax + .3 || state.vy > .05) continue;
    if (isClear3D(state.x + b.vx * dt, state.y, state.z + b.vz * dt, .3)) { state.x += b.vx * dt; state.z += b.vz * dt; }
    break;
  }
  const floorH = supportY(state.x, state.z, state.y);
  const grounded = Math.abs(state.y - floorH) < 0.2 && state.vy <= 0.05;

  if (jumpPressed && grounded) {
    state.vy = 6.8;
  } else if (grounded) {
    state.y = floorH;
    state.vy = 0;
  } else {
    state.vy -= 18.0 * dt;
    state.y += state.vy * dt;
    const nextFloor = supportY(state.x, state.z, state.y + 0.25);
    if (state.y <= nextFloor && state.vy <= 0) {
      state.y = nextFloor;
      state.vy = 0;
    }
    if (state.vy < 0 && state.y - nextFloor < 0.38 && state.y >= nextFloor) {
      state.y = nextFloor;
      state.vy = 0;
    }
  }

  // Prevent walking up through underground Chikaho ceiling outside the 6 sidewalk stairwells
  if (state.y < -1.0 && state.y > -2.5 && !inCanal(state.x, state.z)) {
    let inHole = false;
    for (const h of ALL_PASSAGES) {
      if (state.x > h.minX && state.x < h.maxX && state.z > h.minZ && state.z < h.maxZ) {
        inHole = true; break;
      }
    }
    if (!inHole) { state.y = -2.5; state.vy = Math.min(0, state.vy); }
  }
}

export function isClearHorizontal(x, y, z, r = 0.4) {
  return isClear3D(x, y, z, r);
}

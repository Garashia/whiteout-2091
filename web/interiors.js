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
import {BARBER} from './barber-plan.js';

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
  {id:'station_south',name:'ネオ札幌駅・南口交通広場',short:'南口広場',tag:'南口',sub:'大時計・バスのりば',x:0,y:.01,z:-586,yaw:0,pitch:.17},
  {id:'arcade_west',name:'北一条地下街・西通り',short:'地下街 西通り',tag:'B1F 商店街',sub:'中央の連絡路から東通りへ',x:-32,y:-6,z:-219,yaw:.15,pitch:.05},
  {id:'arcade_east',name:'北一条地下街・東通り',short:'地下街 東通り',tag:'B1F 商店街',sub:'回遊できる地下商店街',x:31.1,y:-6,z:-169,yaw:-.42,pitch:.04},
  {id:'tram_station',name:'市電 駅前通北',short:'市電 駅前通北',tag:'環状線',sub:'内回り・外回りの市電を見学',x:7.8,y:0,z:-410,yaw:.615,pitch:.063},
  {id:'station_link',name:'地下歩行空間・札幌駅直結階段',short:'駅 B1F 直結階段',tag:'地下連絡口',sub:'直進して中央改札へ',x:10,y:-6,z:-613,yaw:0,pitch:.16},
  {id:'station_gates',name:'ネオ札幌駅・1F 中央改札',short:'駅1F 中央改札',tag:'改札・きっぷ',sub:'東に案内窓口、西に券売機',x:0,y:.08,z:-661,yaw:0,pitch:.133},
  {id:'station_transfer',name:'ネオ札幌駅・2F 乗換コンコース',short:'駅2F 乗換',tag:'乗換',sub:'直進して右の階段から3Fホームへ',x:-43,y:9,z:-729,yaw:0,pitch:.05},
  {id:'station_platform_b',name:'ネオ札幌駅・3F 3・4番線ホーム',short:'駅3F 3・4',tag:'Bホーム',sub:'3・4番線の列車に乗車',x:0,y:16.52,z:-779,yaw:0,pitch:.05},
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
  {id:'marukita_1f',name:'丸北百貨店 1F・化粧品売り場',short:'百貨店 1F 化粧品',tag:'百貨店 1F',sub:'正面のカウンターで色を試して化粧',x:56,y:.092,z:212,yaw:0,pitch:.08},
  {id:'marukita_2f',name:'丸北百貨店 2F・服と試着室',short:'百貨店 2F 服',tag:'百貨店 2F',sub:'服を選んで、試着室の鏡で着替える',x:56,y:5.092,z:213,yaw:0,pitch:.08},
  {id:'barber',name:'理髪店 つむじ・狸小路1丁目',short:'理髪店 つむじ',tag:'理髪店',sub:'理髪台に座って髪型と色を選ぶ',x:142.5,y:.012,z:310.2,yaw:3.14159,pitch:.06},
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
  ...[['1F 化粧品', .08], ['2F 服と試着室', 5.08], ['3F 大食堂', 10.08]].map(([name, y], k) => ({
    id: `store_${k + 1}f`, name: '丸北百貨店 ' + name, tag: k + 1 + 'F', glazed: true, minX: 23.4, maxX: 88.6, minZ: 162.4, maxZ: 217.6, minY: y - .58, maxY: y + 4.3, floorY: y, accent: 0xc9a25a})),
  {id: 'jr_skylobby_38f',   name: '駅ビル 38F 展望室 T38', tag: '38F', glazed: true, minX: 153.5,  maxX: 206.5, minZ: -683.5, maxZ: -636.5, minY: 150.0, maxY: 158.0, floorY: 152.0, accent: 0xd9a05a},
  {id: 'akarenga_hall',     name: '旧道庁・赤れんが庁舎 明治大広間', minX: -559, maxX: -521, minZ: -331, maxZ: -269, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffc675},
  {id: 'clock_tower',       name: '札幌市時計台・旧演武場', minX: 149, maxX: 174, minZ: -190, maxZ: -170, minY: -0.5, maxY: 14.0, floorY: 0.08, accent: 0x56f7ff},
  {id: 'brewery_hall',      name: '開拓赤煉瓦・量子ビヤホール',       minX: 626,  maxX: 674, minZ: -449, maxZ: -391, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffa947},
  {id: 'taisho_hall',       name: '豊平大正公会堂・電脳交響ホール',   minX: -328, maxX: -272, minZ: 638,  maxZ: 682,  minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0x8efaff},
  {id: 'barber_shop',       name: '理髪店 つむじ', tag: '1F', glazed: true, minX: BARBER.x - BARBER.w / 2, maxX: BARBER.x + BARBER.w / 2, minZ: BARBER.z, maxZ: BARBER.z + BARBER.deep, minY: -0.5, maxY: BARBER.high, floorY: 0.012, accent: 0xd9a05a},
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
  const posts = []; // Clerks and guides, placed by the shops themselves.
  const addPost = p => posts.push(p);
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
    addSlab, addSlabWithHole, addRamp, box, texBox, dome, ring, tree, label, drawSteps, note
  });

  // -------------------------------------------------------------------------
  registerLandmarks({addCol,addSlab,addSlabWithHole,addRamp,addBelt,addPost,note,label});

  const terminal = terminalPlan(stationCfg || loadStationConfig(),colliders,addSlab);
  // Put each obstacle in every sector touched by its footprint. Rebuilt
  // with the terminal plan, so edits never retain a stale collision index.
  // Under the low end of a flight there is stone, not a crawl space: closed wherever a head would touch.
  for (const r of ramps) {
    const lo = Math.min(r.yStart, r.yEnd), rise = Math.abs(r.yEnd - r.yStart), z = r.axis === 'z', long = z ? r.maxZ - r.minZ : r.maxX - r.minX, slope = rise / long;
    for (let h = .95; h < 2 && h + .25 <= rise; h += .25) {
      const d = (h + .125) / slope, t = r.yStart < r.yEnd ? d : long - d, w = .25 / slope;
      addCol(z ? (r.minX + r.maxX) / 2 : r.minX + t, z ? r.minZ + t : (r.minZ + r.maxZ) / 2, z ? r.maxX - r.minX : w, z ? w : r.maxZ - r.minZ, lo, lo + h + .3 - slope * .66); // Lower than whoever climbs past it, even at a run.
      colliders.at(-1).under = true;
    }
  }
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
  return {sectors, surfaces, terminal, belts, posts, blocks, trims, roofs, domes, rings, trees, colliders, slabs, ramps, labels, debugNotes};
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

// A town beyond the city brings its own ground, walls and named areas (away.js).
let elsewhere = null;
export const setAway = world => { elsewhere = world; };

export function queryLocationZone(x, y, z) {
  if (elsewhere) return elsewhere.zone(x, y, z);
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

/** How steep the ground is under somebody in a town: rise per metre along x and z. The city itself is level, and a step is not a slope. */
export function slopeAt(x, z, y, out) {
  out[0] = out[1] = 0; if (!elsewhere) return out;
  const r = .3, a = elsewhere.floor(x + r, z, y) - elsewhere.floor(x - r, z, y), b = elsewhere.floor(x, z + r, y) - elsewhere.floor(x, z - r, y);
  if (Math.abs(a) < .5) out[0] = a / r / 2; if (Math.abs(b) < .5) out[1] = b / r / 2; return out;
}
export function supportY(x, z, currentY) {
  if (elsewhere) return elsewhere.floor(x, z, currentY);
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

/** Half the width of a walking body. Vehicles and street furniture use the same figure. */
export const BODY = .43;

export function isClear3D(x, y, z, radius = BODY) {
  if (elsewhere) return elsewhere.clear(x, y, z, Math.min(radius, .4));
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
        // Trunks stop whoever walks, not the narrow feelers of the camera: it may look past a tree.
        if (y < 3 && radius >= .28) for (const t of cell.trees) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (.17 * t.s + radius) ** 2) return false;
      }
    }
  }
  return true;
}

/** The nearest place around (x, z) where a body fits on the same floor, or null. */
function wayOut(x, y, z, free) {
  for (let d = .06; d < 3.4; d += d < .9 ? .06 : .2) for (let k = 0; k < 16; k++) {
    const u = x + Math.sin(k * Math.PI / 8) * d, w = z + Math.cos(k * Math.PI / 8) * d;
    if (free(u, w) && Math.abs(supportY(u, w, y) - y) < .95) return {x: u, z: w, d};
  }
  return null;
}

/** Where a warp to (x, y, z) sets somebody down: there, or beside whatever stands there. */
export function roomAt(x, y, z) {
  const free = (u, w) => isClear3D(u, y, w);
  return free(x, z) ? {x, z} : wayOut(x, y, z, free) ?? {x, z};
}

/** `blocked` adds whatever is not part of the building plan: vehicles, street furniture. */
export function stepOpenWorldPlayer(state, moveX, moveZ, dt, jumpPressed = false, blocked = null) {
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

  const free = (x, z) => isClear3D(x, state.y, z) && !blocked?.(x, state.y, z, BODY);
  if (moveX || moveZ) {
    // A passer-by, a bus, a closing door or a warp can leave somebody too close to a wall, where every
    // step would be refused. Whoever tries to walk there is let out by the shortest way instead.
    const out = free(state.x, state.z) ? null : wayOut(state.x, state.y, state.z, free);
    if (out) {
      const go = Math.min(1, 3 * dt / out.d);
      state.x += (out.x - state.x) * go; state.z += (out.z - state.z) * go;
    } else {
      if (moveX && free(state.x + moveX, state.z)) state.x += moveX;
      if (moveZ && free(state.x, state.z + moveZ)) state.z += moveZ;
    }
  }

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
  if (!elsewhere && state.y < -1.0 && state.y > -2.5 && !inCanal(state.x, state.z)) {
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

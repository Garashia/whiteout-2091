import {terminalPlan} from './terminal.js';
import {passage} from './terminal-concourse.js';
// Sapporo 2091 1:1 Human Life-Size Open-World Landmarks, Sidewalk Chikaho Entrances,
// Physical Sky-Elevators, Escalators/Stairs, Debug Object Notes, and Unified 3D Physics Solver.
import {clamp, overlaps} from './engine.js';
import {CELL, HALF_GRID, STYLE, getCell} from './map.js';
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

export const LIFTS = Object.freeze([
  {
    id: 'jr_lift',
    x: 180, z: -660, r: 3.6,
    yBottom: 0.08, yTop: 152.05,
    name: 'JRモノリス 直通ガラスエレベーター',
    topLabel: '38F 展望ロビー(152m)へ昇る',
    bottomLabel: '1F 地上ロビーへ降りる',
    accent: 0x56f8ff
  },
  {
    id: 'tv_lift',
    x: 180, z: 60, r: 3.6,
    yBottom: 0.08, yTop: 90.45,
    name: '大通テレビ塔 スカイリフト',
    topLabel: '90m 展望デッキへ昇る',
    bottomLabel: '1F 大通広場へ降りる',
    accent: 0xff4593
  }
]);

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
    name: '駅ビル2F アトリウム＆乗換回廊',
    short: '駅ビル2F モール',
    tag: '駅ビル 2F (+9m)',
    sub: '1Fと階段で接続・中央に吹き抜け',
    x: 162, y: MEZZANINE_Y + 0.02, z: -636, yaw: 1.57, pitch: 0.06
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
    short: '赤れんが庁舎 (61m実寸)',
    tag: '明治建築 1F/2F',
    sub: 'アカプラ正面アーチから徒歩入館',
    x: -528, y: 0.08, z: -300, yaw: 1.57, pitch: 0.07
  },
  {
    id: 'jr_skylobby',
    name: 'JRモノリス・38F展望ロビー',
    short: 'JRモノリス 38F',
    tag: '展望 +152m',
    sub: '実寸JRタワー級パノラマ・直通リフト完備',
    x: 180, y: 152.05, z: -655.5, yaw: 0.08, pitch: 0.02
  },
  {
    id: 'tv_deck',
    name: '大通テレビ塔・90m展望デッキ',
    short: 'テレビ塔 90m',
    tag: '展望 +90.4m',
    sub: '全長1.3km大通公園と西山連峰を一望',
    x: 180, y: 90.45, z: 65, yaw: 1.57, pitch: -0.05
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
  {id: 'station_mezzanine', name: 'ネオ札幌駅・2F乗換＆駅ビル',     minX: -98,  maxX: 224, minZ: -796, maxZ: -616, minY: 6.8,  maxY: 14.4, floorY: MEZZANINE_Y, accent: 0xff3f96},
  {id: 'station_concourse', name: 'ネオ札幌超電導駅・1Fコンコース', minX: -119, maxX: 120, minZ: -805, maxZ: -617, minY: -0.5, maxY: 6.8,  floorY: 0.08, accent: 0x45f8ff},
  {id: 'jr_lobby_1f',       name: '駅ビル1F ガラスロビー',          minX: 120,  maxX: 224, minZ: -704, maxZ: -617, minY: -0.5, maxY: 6.8,  floorY: 0.08, accent: 0x67f8ff},
  {id: 'jr_skylobby_38f',   name: 'JRモノリス・38F展望スカイロビー', minX: 153,  maxX: 207, minZ: -684, maxZ: -636, minY: 150.0, maxY: 165.0, floorY: 152.0, accent: 0x67f8ff},
  {id: 'akarenga_hall',     name: '旧道庁・赤れんが庁舎 明治大広間', minX: -559, maxX: -521, minZ: -331, maxZ: -269, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffc675},
  {id: 'clock_tower',       name: '電脳時計台・明治演武ホール',       minX: 149,  maxX: 167, minZ: -195, maxZ: -165, minY: -0.5, maxY: 14.0, floorY: 0.08, accent: 0x56f7ff},
  {id: 'brewery_hall',      name: '開拓赤煉瓦・量子ビヤホール',       minX: 626,  maxX: 674, minZ: -449, maxZ: -391, minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0xffa947},
  {id: 'taisho_hall',       name: '豊平大正公会堂・電脳交響ホール',   minX: -328, maxX: -272, minZ: 638,  maxZ: 682,  minY: -0.5, maxY: 22.0, floorY: 0.08, accent: 0x8efaff},
  {id: 'tv_deck_90m',       name: '大通テレビ塔・90m展望デッキ',      minX: 169.5, maxX: 190.5, minZ: 49.5, maxZ: 70.5, minY: 89.0, maxY: 98.0, floorY: 90.4, accent: 0xff4593}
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
  const labels = [];
  const debugNotes = []; // Structured design intent & issue annotations for EVERY open-world object!

  const addCol = (x, z, w, d, yMin = 0, yMax = 240) => colliders.push({x, z, w, d, yMin, yMax});
  const addSlab = (cx, cz, w, d, y) => slabs.push({minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y});
  const addSlabWithHole = (minX, maxX, minZ, maxZ, y, holes = []) => slabs.push({minX, maxX, minZ, maxZ, y, holes});
  const addRamp = (minX, maxX, minZ, maxZ, yStart, yEnd, axis = 'z') => ramps.push({minX, maxX, minZ, maxZ, yStart, yEnd, axis});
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
  // D. 1:1 旧北海道庁旧本庁舎「赤れんが庁舎」 (cx = -540, cz = -300, 実寸 36m E-W × 61m N-S × ドーム高33.2m!)
  // -------------------------------------------------------------------------
  {
    const cx = -540, cz = -300, w = 36, d = 61, H = 19.5, th = 1.6;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x3b2220);
    // Grand red velvet imperial carpet runner
    box(cx + 3, 0.09, cz, 26, 0.04, 6.8, 0x9e1f2c);
    box(cx + 3, 0.085, cz, 26.6, 0.03, 7.5, 0xe2b96f);

    texBox(cx - w * 0.5, H * 0.5, cz, th, H, d, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    wallWithDoor(cx + w * 0.5, cz, 0, H, th, d, 'z', STYLE.MEIJI_BRICK, 7.2, 5.4);

    // Classical white Corinthian columns & warm chandeliers inside 61m-wide Grand Hall
    for (const tz of [-21, -11, 11, 21]) {
      dome(cx - 7.5, 6.2, cz + tz, 0.9, 12.4, 0.9, 0xeeeae0, true);
      dome(cx + 8.5, 6.2, cz + tz, 0.9, 12.4, 0.9, 0xeeeae0, true);
      dome(cx, 15.6, cz + tz, 1.3, 0.95, 1.3, 0xffd084);
    }

    // Centerpiece: Hokkaido 2091 Holographic Topographic Globe
    dome(cx + 1.5, 0.85, cz, 3.2, 1.7, 3.2, 0x4f2422, true);
    ring(cx + 1.5, 1.85, cz, 3.6, 0x48e5c2);
    ring(cx + 1.5, 3.4, cz, 2.5, 0x62fbff);
    box(cx + 1.5, 2.9, cz, 2.8, 0.3, 2.8, 0x48e5c2, false, 0.25, 0.78, 0.15);
    label(cx + 1.5, cz, '北海道2091ホロ地球儀', '#48e5c2', -1, 16);

    // Walkable Grand Imperial Staircase rising to 2F Mezzanine Gallery (y = 5.2m)
    addSlab(cx - 11.5, cz, 9.6, 52, 5.2);
    box(cx - 11.5, 4.95, cz, 9.6, 0.5, 52, 0x5c3224);
    box(cx - 6.7, 5.85, cz, 0.38, 1.1, 52, 0xe0ba73, true);
    addRamp(cx - 6.7, cx + 6.5, cz + 14.0, cz + 19.2, 5.2, 0.08, 'x');
    drawSteps(cx - 6.7, cx + 6.5, cz + 14.0, cz + 19.2, 5.2, 0.08, 18, 0x9e1f2c, 0x633626);
    label(cx - 11.5, cz - 12, '2F 明治記念回廊 (+5.2m)', '#ffd280', -1, 16);

    // Pitched slate roof, projecting East pediment & Iconic 33.2m Verdigris-Copper Octagonal Dome!
    roof(cx, H + 4.2, cz, w + 1.8, 8.4, d + 1.8, 0x2c374b);
    roof(cx + w * 0.5 + 2.0, H + 2.4, cz, 7.2, 5.8, 15.6, 0x3b8f78);
    dome(cx + 1.5, H + 5.2, cz, 5.4, 6.2, 5.4, 0x7e2f28);
    dome(cx + 1.5, H + 10.4, cz, 4.9, 5.2, 4.9, 0x46b094);
    dome(cx + 1.5, H + 13.8, cz, 2.2, 2.8, 2.2, 0xeae6dc);
    box(cx + 1.5, H + 18.2, cz, 0.28, 6.6, 0.28, 0xffffff);
    box(cx + 2.7, H + 20.6, cz, 2.2, 1.3, 0.14, 0x3df5ff);

    note('landmark.akarenga_hall', `北海道庁旧本庁舎「赤れんが庁舎」（実寸：間口61m×奥行36m×ドーム頂部33.2m）`, '北3条アカプラ・赤れんが庁舎',
      cx, 16.5, cz, w + 4, 34, d + 2,
      `1888年（明治21年）築のアメリカ風ネオ・バロック様式赤煉瓦庁舎を実物寸法（南北幅61m・東西奥行36m・八角緑青ドーム高約33m）で等身大再現。北3条通（アカプラ）の鏡面軸線のアイストップとなり、東正面アーチから1F大広間・赤絨毯階段・2F回廊までシームレスに徒歩入館可能。`,
      `問題点: 屋根裏の八角ドーム木骨トラス内部や地下文書庫までは開放しておらず、外壁の微細なレリーフ装飾はプロシージャル赤煉瓦アトラスで表現している。`);
  }

  // -------------------------------------------------------------------------
  // E. 1:1 電脳時計台・旧札幌農学校演武場 (cx = 158, cz = -180, 実寸 18m × 30m × 鐘楼高21.5m!)
  // -------------------------------------------------------------------------
  {
    const cx = 158, cz = -180, w = 18, d = 30, H = 10.8, th = 1.2;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x3d3832);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    wallWithDoor(cx - w * 0.5, cz, 0, H, th, d, 'z', STYLE.TAISHO_STONE, 5.2, 4.2);

    dome(cx + 2.0, 2.4, cz - 7, 1.9, 4.8, 1.9, 0x263f59, true);
    ring(cx + 2.0, 3.6, cz - 7, 2.4, 0x56f7ff);
    box(cx, 1.1, cz + 7, 7.6, 1.2, 2.0, 0x523928, true);
    box(cx, 2.0, cz + 7, 7.2, 0.25, 1.6, 0xffd285);
    label(cx, cz, '時計台 演武ホール (実寸)', '#56f7ff', -1, 14);

    roof(cx, H + 3.0, cz, w + 1.4, 6.0, d + 1.4, 0x9b2f34);
    texBox(cx - 2.5, H + 5.2, cz - 9.2, 6.4, 10.4, 6.4, STYLE.TAISHO_STONE, false);
    roof(cx - 2.5, H + 12.6, cz - 9.2, 7.2, 4.8, 7.2, 0x9b2f34);
    box(cx - 2.5, H + 7.4, cz - 9.2, 6.8, 2.6, 2.6, 0x62fbff);
    box(cx - 2.5, H + 7.4, cz - 9.2, 2.6, 2.6, 6.8, 0x62fbff);

    note('landmark.clock_tower', `旧札幌農学校演武場「電脳時計台」（実寸：幅18m×奥行30m×鐘楼高21.5m）`, '北1条・電脳時計台街区',
      cx, 11, cz, w + 2, 22, d + 2,
      `1878年（明治11年）築の札幌時計台をほぼ1:1実寸（実物約13.5m×28.5m×高19.8m）で再現。周囲の68m〜130m級ガラスオフィスビル群に囲まれて小さく佇む「札幌らしいリアルなスケール感」を意図的に忠実再現し、西側入口から館内演武ホールへ徒歩入館可能。`,
      `問題点: 等身大で忠実に作った結果、実物の札幌時計台と同様に「周囲の超高層ビルに比べて意外と小さく見つけにくい」という現象まで再現されている（笑）。2F講堂ベンチ階への木造階段は未接続。`);
  }

  // -------------------------------------------------------------------------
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
  // H. 1:1 大通2091電脳テレビ塔 & 90.4m展望スカイデッキ (cx = 180, cz = 60, 実寸高 147.2m!)
  // -------------------------------------------------------------------------
  {
    const cx = 180, cz = 60;
    for (let lv = 0; lv < 7; lv++) {
      const yL = 6.5 + lv * 12;
      const spread = 14.0 - lv * 1.15; // 28m base span tapering realistically to 12m waist!
      const col = lv % 2 === 0 ? 0xe62e49 : 0xd9e8fa;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(cx + sx * spread, yL, cz + sz * spread, 2.2, 12.6, 2.2, col, lv === 0);
      }
      if (lv > 0 && lv < 6) box(cx, yL + 5.5, cz, spread * 2.08, 0.95, spread * 2.08, 0x26395e);
    }
    const dy = 90.4; // Exact real-world Sapporo TV Tower observation deck height (90.38m)!
    addSlab(cx, cz, 20, 20, dy);
    box(cx, dy - 0.4, cz, 20.6, 0.8, 20.6, 0x162445);
    box(cx, dy - 1.4, cz, 21.0, 1.2, 21.0, 0x4efaff);
    box(cx, 82.0, cz, 12.5, 4.6, 12.5, 0xffbe42); // Digital clock section at 65-82m

    for (const side of [-1, 1]) {
      box(cx + side * 9.8, dy + 0.55, cz, 0.38, 1.1, 20, 0x3b638f, true);
      box(cx, dy + 0.55, cz + side * 9.8, 20, 1.1, 0.38, 0x3b638f, true);
      box(cx + side * 9.8, dy + 1.14, cz, 0.44, 0.14, 20.2, 0xff4593);
      box(cx, dy + 1.14, cz + side * 9.8, 20.2, 0.14, 0.44, 0xff4593);
    }
    ring(cx, 0.35, cz, 3.6, 0xff4593);
    ring(cx, 2.5, cz, 3.3, 0xffd76e);
    ring(cx, dy + 2.0, cz, 3.3, 0xff4593);
    box(cx, dy + 6.4, cz, 17.5, 0.9, 17.5, 0x1c2f54);
    for (const sx of [-8.2, 8.2]) for (const sz of [-8.2, 8.2]) {
      box(cx + sx, dy + 3.2, cz + sz, 0.55, 6.4, 0.55, 0x7aa4cc);
    }
    // Upper antenna spire rising cleanly to exact 147.2m summit!
    for (let a = 0; a < 5; a++) {
      box(cx, dy + 11.8 + a * 10.0, cz, 3.4 - a * 0.52, 10.0, 3.4 - a * 0.52, a % 2 === 0 ? 0xee2e45 : 0xf5faff);
    }
    ring(cx, dy + 7.4, cz, 11.2, 0xff3b94);
    label(cx, cz, 'さっぽろ電脳テレビ塔 (147.2m実寸)', '#ff7ab8', -1, 105);

    note('landmark.tv_tower', `大通2091電脳テレビ塔＆地上90.4m展望スカイデッキ（実寸総高147.2m・脚間28m）`, '大通サイバーパーク',
      cx, 73.6, cz, 28, 147.2, 28,
      `実物のさっぽろテレビ塔（総高147.2m・展望台高さ90.38m）を1:1実寸で再現。大通公園東端（西1丁目）に立ち、足元の4本脚広場を自由に通り抜けられるほか、中央スカイリフト（Eキー）で地上90.4m展望デッキへリアルタイム昇降し、西へ1.3km伸びる大通公園と円山・手稲連峰を一望できる。`,
      `問題点: 実物の3Fスカイラウンジ（高さ約23mの中間基壇）は視界抜け優先で省略し、電光時計ボックスの時刻数字は発光カラーブロック表現としている。`);
  }

  const terminal = terminalPlan(stationCfg || loadStationConfig(),colliders,addSlab);
  return {terminal, blocks, trims, roofs, domes, rings, trees, colliders, slabs, ramps, labels, debugNotes};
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

export function findNearbyLift(x, y, z) {
  for (const lift of LIFTS) {
    if (Math.hypot(x - lift.x, z - lift.z) <= lift.r + 3.2) {
      const atTop = Math.abs(y - lift.yTop) < 7;
      const atBottom = Math.abs(y - lift.yBottom) < 7;
      if (atTop || atBottom) return {...lift, atTop, targetY: atTop ? lift.yBottom : lift.yTop};
    }
  }
  return null;
}

export function queryLocationZone(x, y, z) {
  if(y < -1.8 && Math.abs(x)<=47.5 && z>=-290 && z<=-150)
    return {id:'arcade',name:'北一条地下街',floorTag:'B1F',isUnderground:true,isIndoors:true,minX:-47.5,maxX:47.5,minZ:-290,maxZ:-150};
  if (y < -1.8 && x >= CHIKAHO_MIN_X && x <= CHIKAHO_MAX_X && z >= CHIKAHO_MIN_Z && z <= CHIKAHO_MAX_Z) {
    return {id: 'chikaho', name: '地下歩行空間 チ・カ・ホ', floorTag: 'B1F', isUnderground: true, isIndoors: true, minX: CHIKAHO_MIN_X, maxX: CHIKAHO_MAX_X, minZ: CHIKAHO_MIN_Z, maxZ: CHIKAHO_MAX_Z};
  }
  for (const cz of CUTAWAY_ZONES) {
    if (x >= cz.minX && x <= cz.maxX && z >= cz.minZ && z <= cz.maxZ && y >= cz.minY && y <= cz.maxY) {
      const fTag = cz.floorY > 120 ? '38F' : cz.floorY > 60 ? '90m' : cz.floorY > 13 ? '3F' : cz.floorY > 5 ? '2F' : (y > 3.6 && cz.id === 'akarenga_hall' ? '2F' : '1F');
      return {...cz, floorTag: fTag, isUnderground: false, isIndoors: cz.id !== 'tv_deck_90m'};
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
  if (!inHole && 0 <= maxStep) best = Math.max(best, 0);

  for (const s of ow.slabs) {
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
  for (const r of ow.ramps) {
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

function isClear3D(x, y, z, radius = 0.65) {
  const limit = HALF_GRID * CELL;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  const foot = {x: x - radius, y: z - radius, w: radius * 2, h: radius * 2};
  const yLo = y + 0.38, yHi = y + 1.68;

  const ow = getOpenWorld();
  for (const c of ow.colliders) {
    if (yHi < c.yMin || yLo > c.yMax || Math.abs(x-c.x)>c.w*.5+radius || Math.abs(z-c.z)>c.d*.5+radius) continue;
    if (overlaps(foot, {x: c.x - c.w * 0.5, y: c.z - c.d * 0.5, w: c.w, h: c.d})) return false;
  }

  if (y > -1.0 && y < 140) {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const cell = getCell(ci + di, cj + dj);
        for (const col of cell.colliders) {
          if (y < 70 && overlaps(foot, col)) return false;
        }
      }
    }
  }
  return true;
}

export function stepOpenWorldPlayer(state, moveX, moveZ, dt, jumpPressed = false) {
  if (state.liftTargetY !== null && state.liftTargetY !== undefined) {
    const speed = 48;
    const diff = state.liftTargetY - state.y;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
    state.y += step;
    state.vy = 0;
    if (Math.abs(diff) <= speed * dt + 0.05) {
      state.y = state.liftTargetY;
      state.liftTargetY = null;
    }
    return;
  }

  if (state.ridingTrain) {
    state.x += moveX;
    state.z += moveZ;
    state.vy = 0;
    return;
  }

  if (moveX !== 0 && isClear3D(state.x + moveX, state.y, state.z)) state.x += moveX;
  if (moveZ !== 0 && isClear3D(state.x, state.y, state.z + moveZ)) state.z += moveZ;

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
  if (state.y < -1.0 && state.y > -2.5) {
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

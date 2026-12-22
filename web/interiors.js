// Sapporo 2091 Seamless Open-World Architecture, Chikaho Underground Concourse,
// Physical Sky-Elevators, Escalators/Stairs, and Unified 3D Physics Solver.
// All coordinates are real continuous world meters (x, y, z).
import {clamp, overlaps} from './engine.js';
import {CELL, STYLE, getCell} from './map.js';
import {loadStationConfig, generateNeoStation, MEZZANINE_Y, PLATFORM_Y} from './station.js';

// 3 Open-air stairwell portals cut directly through the Ekimae-dori median (x in [-3.2, 3.2])
// Each hole is [minX, minZ, maxX, maxZ] plus descent direction ('south' or 'north').
export const CHIKAHO_HOLES = Object.freeze([
  {id: 'station_south', minX: -3.2, minZ: -202, maxX: 3.2, maxZ: -186, dir: 'south', label: '駅南口チカホ階段'},
  {id: 'kita2_akapla',  minX: -3.2, minZ: -112, maxX: 3.2, maxZ: -96,  dir: 'south', label: '北2条アカプラ階段'},
  {id: 'odori_north',   minX: -3.2, minZ: -14,  maxX: 3.2, maxZ: 2,    dir: 'north', label: '大通北口チカホ階段'}
]);

// Flat vec4 array format [minX, minZ, maxX, maxZ] for the WebGL ground discard shader
export const CHIKAHO_HOLE_RECTS = Object.freeze(
  CHIKAHO_HOLES.map(h => [h.minX, h.minZ, h.maxX, h.maxZ])
);

const CHIKAHO_Y = -5.4;
const CHIKAHO_MIN_X = -10.5, CHIKAHO_MAX_X = 10.5;
const CHIKAHO_MIN_Z = -214, CHIKAHO_MAX_Z = 12;

// Real-time physical glass sky-elevators inside the continuous open world
export const LIFTS = Object.freeze([
  {
    id: 'jr_lift',
    x: 66, z: -242, r: 2.8,
    yBottom: 0.08, yTop: 138.25,
    name: 'JRモノリス 直通ガラスエレベーター',
    topLabel: '38F 展望ロビーへ昇る',
    bottomLabel: '1F 地上ロビーへ降りる',
    accent: 0x56f8ff
  },
  {
    id: 'tv_lift',
    x: 66, z: 22, r: 2.8,
    yBottom: 0.08, yTop: 90.05,
    name: '大通テレビ塔 スカイリフト',
    topLabel: '90m 展望デッキへ昇る',
    bottomLabel: '1F 大通広場へ降りる',
    accent: 0xff4593
  }
]);

// Fast-travel destinations pointing to real coordinates inside the open world
// (no separate room mode — you can immediately walk or ride right back out!)
export const OPEN_INTERIOR_SPOTS = Object.freeze([
  {
    id: 'station_platform',
    name: 'ネオ札幌駅・3F 1・2番線ホーム',
    short: '駅3F リニアホーム',
    tag: '駅3F・乗車可',
    sub: 'ドア開時に近未来列車へそのまま乗車',
    x: 0, y: PLATFORM_Y + 0.02, z: -269, yaw: 0.0, pitch: 0.05
  },
  {
    id: 'station_mall',
    name: '駅ビル2F アトリウム＆乗換回廊',
    short: '駅ビル2F モール',
    tag: '駅ビル 2F',
    sub: '1Fコンコース・3Fホームとエスカレータ直結',
    x: 56, y: MEZZANINE_Y + 0.02, z: -233, yaw: 1.57, pitch: 0.06
  },
  {
    id: 'chikaho',
    name: '地下歩行空間 チ・カ・ホ (B1F)',
    short: 'チ・カ・ホ B1F',
    tag: '地下街 B1F',
    sub: '駅前通の真下・3階段で地上直結',
    x: 0, y: CHIKAHO_Y, z: -135, yaw: 0.0, pitch: 0.04
  },
  {
    id: 'akarenga_hall',
    name: '赤れんが庁舎・明治大広間',
    short: '赤れんが庁舎',
    tag: '明治建築 1F/2F',
    sub: 'アカプラ正面アーチから徒歩入館',
    x: -191, y: 0.08, z: -110, yaw: 1.57, pitch: 0.07
  },
  {
    id: 'jr_skylobby',
    name: 'JRモノリス・38F展望ロビー',
    short: 'JRモノリス 38F',
    tag: '展望 +138m',
    sub: '直通ガラスリフトで1Fロビーへ',
    x: 66, y: 138.25, z: -238.5, yaw: 0.08, pitch: 0.02
  },
  {
    id: 'tv_deck',
    name: '大通テレビ塔・90m展望デッキ',
    short: 'テレビ塔 90m',
    tag: '展望 +90m',
    sub: '大通公園と西山連峰のパノラマ',
    x: 66, y: 90.05, z: 26, yaw: 1.57, pitch: -0.05
  },
  {
    id: 'brewery_hall',
    name: '開拓赤煉瓦・量子ビヤホール',
    short: '赤煉瓦ビヤホール',
    tag: '明治産業×近未来',
    sub: '巨大銅製＆プラズマ醸造釜',
    x: 229, y: 0.08, z: -154, yaw: -1.57, pitch: 0.08
  }
]);

// Bounds for rain/snow exclusion & radar X-ray cutaway detection
export const CUTAWAY_ZONES = Object.freeze([
  {id: 'station_platform',  name: 'ネオ札幌超電導駅・3Fホーム',     minX: -46, maxX: 46, minZ: -301, maxZ: -259, minY: 11.4, maxY: 23.0, floorY: PLATFORM_Y, accent: 0x3ef8ff},
  {id: 'station_mezzanine', name: 'ネオ札幌駅・2F乗換＆駅ビル',     minX: -40, maxX: 81, minZ: -297, maxZ: -228, minY: 5.2, maxY: 11.3, floorY: MEZZANINE_Y, accent: 0xff3f96},
  {id: 'station_concourse', name: 'ネオ札幌超電導駅・1Fコンコース', minX: -45, maxX: 52, minZ: -305, maxZ: -226, minY: -0.5, maxY: 5.2, floorY: 0.08, accent: 0x45f8ff},
  {id: 'jr_lobby_1f',       name: '駅ビル1F ガラスロビー',          minX: 51,  maxX: 81, minZ: -256, maxZ: -228, minY: -0.5, maxY: 5.2, floorY: 0.08, accent: 0x67f8ff},
  {id: 'jr_skylobby_38f',   name: 'JRモノリス・38F展望スカイロビー', minX: 53,  maxX: 79, minZ: -255, maxZ: -229, minY: 137.0, maxY: 150.0, floorY: 138.2, accent: 0x67f8ff},
  {id: 'akarenga_hall',     name: '旧道庁・赤れんが庁舎 明治大広間', minX: -209, maxX: -187, minZ: -127, maxZ: -93, minY: -0.5, maxY: 18.0, floorY: 0.08, accent: 0xffc675},
  {id: 'clock_tower',       name: '電脳時計台・明治演武ホール',       minX: 56,  maxX: 72, minZ: -77,  maxZ: -55,  minY: -0.5, maxY: 12.0, floorY: 0.08, accent: 0x56f7ff},
  {id: 'brewery_hall',      name: '開拓赤煉瓦・量子ビヤホール',       minX: 224, maxX: 248, minZ: -169, maxZ: -139, minY: -0.5, maxY: 16.5, floorY: 0.08, accent: 0xffa947},
  {id: 'taisho_hall',       name: '豊平大正公会堂・電脳交響ホール',   minX: -125, maxX: -95, minZ: 229, maxZ: 255,  minY: -0.5, maxY: 18.5, floorY: 0.08, accent: 0x8efaff},
  {id: 'tv_deck_90m',       name: '大通テレビ塔・90m展望デッキ',      minX: 59.5, maxX: 72.5, minZ: 15.5, maxZ: 28.5, minY: 89.0, maxY: 97.0, floorY: 90.0, accent: 0xff4593}
]);

// Build all static open-world hollow structures, underground Chikaho, stairs, and 3D colliders
function buildOpenWorld(stationCfg) {
  const blocks = [];   // Textured architectural blocks {x, y, z, w, h, d, style}
  const trims = [];    // Colored details/walls/floors/furniture {x, y, z, w, h, d, col, rx, ry, rz}
  const roofs = [];    // Pyramid pitched roofs {x, y, z, w, h, d, col}
  const domes = [];    // Octagonal cylinders/columns/kettles {x, y, z, w, h, d, col}
  const rings = [];    // Glowing holo-rings {x, y, z, r, col}
  const trees = [];    // Indoor planter trees {x, y, z, s}
  const colliders = []; // 3D AABB {x, z, w, d, yMin, yMax} (center x,z; full w,d)
  const slabs = [];     // Walkable horizontal slabs {minX, maxX, minZ, maxZ, y, holes?}
  const ramps = [];     // Walkable sloped ramps {minX, maxX, minZ, maxZ, yStart, yEnd, axis:'z'|'x'}
  const labels = [];    // 2D Carol cutaway annotations {x, z, yMin, yMax, text, col}

  const addCol = (x, z, w, d, yMin = 0, yMax = 200) => colliders.push({x, z, w, d, yMin, yMax});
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
  const label = (x, z, text, col, yMin = -10, yMax = 200) => labels.push({x, z, yMin, yMax, text, col});

  // Helper: 4-wall hollow room shell with an open doorway on one side ('e' | 'w' | 'n' | 's' | 'ew' | 'ns' | 'ws')
  function wallWithDoor(cx, cz, y0, H, thick, len, axis, style, doorWidth = 6.4, doorHeight = 4.6) {
    const half = len * 0.5, dh = doorWidth * 0.5;
    const segLen = half - dh;
    const lintelH = Math.max(0.4, H - doorHeight);
    if (axis === 'z') {
      // Wall extends along Z (East/West face)
      if (segLen > 0.2) {
        texBox(cx, y0 + H * 0.5, cz - half + segLen * 0.5, thick, H, segLen, style, true);
        texBox(cx, y0 + H * 0.5, cz + half - segLen * 0.5, thick, H, segLen, style, true);
      }
      texBox(cx, y0 + doorHeight + lintelH * 0.5, cz, thick, lintelH, doorWidth, style, false);
      // Glowing doorway frame jambs
      box(cx, y0 + doorHeight * 0.5, cz - dh, thick + 0.24, doorHeight, 0.32, 0xffd27a);
      box(cx, y0 + doorHeight * 0.5, cz + dh, thick + 0.24, doorHeight, 0.32, 0xffd27a);
      box(cx, y0 + doorHeight, cz, thick + 0.28, 0.32, doorWidth + 0.5, 0x4ef8ff);
    } else {
      // Wall extends along X (North/South face)
      if (segLen > 0.2) {
        texBox(cx - half + segLen * 0.5, y0 + H * 0.5, cz, segLen, H, thick, style, true);
        texBox(cx + half - segLen * 0.5, y0 + H * 0.5, cz, segLen, H, thick, style, true);
      }
      texBox(cx, y0 + doorHeight + lintelH * 0.5, cz, doorWidth, lintelH, thick, style, false);
      box(cx - dh, y0 + doorHeight * 0.5, cz, 0.32, doorHeight, thick + 0.24, 0xffd27a);
      box(cx + dh, y0 + doorHeight * 0.5, cz, 0.32, doorHeight, thick + 0.24, 0xffd27a);
      box(cx, y0 + doorHeight, cz, doorWidth + 0.5, 0.32, thick + 0.28, 0x4ef8ff);
    }
  }

  // Helper: Draw solid physical stepped staircase geometry matching a ramp collider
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
  // A. 札幌駅前通・地下歩行空間「チ・カ・ホ」(B1F, y = -5.4m) + 3 Stairwell Portals
  // -------------------------------------------------------------------------
  {
    const cw = CHIKAHO_MAX_X - CHIKAHO_MIN_X;
    const cd = CHIKAHO_MAX_Z - CHIKAHO_MIN_Z;
    const ccx = (CHIKAHO_MIN_X + CHIKAHO_MAX_X) * 0.5;
    const ccz = (CHIKAHO_MIN_Z + CHIKAHO_MAX_Z) * 0.5;
    const ceilY = -0.34;
    const wallH = ceilY - CHIKAHO_Y; // ~5.06m

    // Main underground floor slab
    addSlab(ccx, ccz, cw, cd, CHIKAHO_Y);
    box(ccx, CHIKAHO_Y - 0.18, ccz, cw + 0.8, 0.36, cd + 0.8, 0x162440);
    // Glowing directional floor strips running north-south
    box(-4.2, CHIKAHO_Y + 0.02, ccz, 0.25, 0.04, cd - 4, 0x3cf8ff);
    box(4.2, CHIKAHO_Y + 0.02, ccz, 0.25, 0.04, cd - 4, 0x3cf8ff);

    // Underground perimeter walls (East, West, North end, South end)
    box(CHIKAHO_MIN_X - 0.4, CHIKAHO_Y + wallH * 0.5, ccz, 0.8, wallH, cd + 0.8, 0x1b2b4a, true);
    box(CHIKAHO_MAX_X + 0.4, CHIKAHO_Y + wallH * 0.5, ccz, 0.8, wallH, cd + 0.8, 0x1b2b4a, true);
    box(ccx, CHIKAHO_Y + wallH * 0.5, CHIKAHO_MIN_Z - 0.4, cw + 1.6, wallH, 0.8, 0x142442, true);
    box(ccx, CHIKAHO_Y + wallH * 0.5, CHIKAHO_MAX_Z + 0.4, cw + 1.6, wallH, 0.8, 0x142442, true);

    // Side-ceiling strips outside x in [-3.2, 3.2] (never block stairwell openings!)
    box(-6.9, ceilY, ccz, 7.2, 0.28, cd, 0x0f1a33);
    box(6.9, ceilY, ccz, 7.2, 0.28, cd, 0x0f1a33);
    // Digital signage pillars & cafe/book alcoves along Chikaho
    for (let pz = -205; pz <= 5; pz += 18) {
      for (const sx of [-7.2, 7.2]) {
        box(sx, CHIKAHO_Y + wallH * 0.5, pz, 1.3, wallH, 1.3, 0x223861, true);
        box(sx, CHIKAHO_Y + 2.4, pz, 1.5, 2.1, 1.5, (pz / 18) % 2 === 0 ? 0x45f8ff : 0xffcb74);
      }
      // Overhead LED light rib across underground ceiling
      box(0, ceilY - 0.2, pz, cw - 2, 0.16, 0.5, 0x8efaff);
    }
    // Underground Kiosk / Cafe pods in side alcoves
    box(-8.6, CHIKAHO_Y + 1.5, -148, 3.2, 3.0, 12, 0x2c223c, true);
    box(-6.9, CHIKAHO_Y + 2.3, -148, 0.2, 0.9, 10, 0xffbe66);
    box(8.6, CHIKAHO_Y + 1.5, -62, 3.2, 3.0, 14, 0x162f4d, true);
    box(6.9, CHIKAHO_Y + 2.3, -62, 0.2, 0.9, 12, 0x52f7ff);
    label(0, -148, 'チカホCAFE B1F', '#ffd280', -8, -1.5);
    label(0, -62, '地下電脳書房 B1F', '#62fbff', -8, -1.5);
    label(0, -135, '地下歩行空間 チ・カ・ホ', '#8efaff', -8, -1.5);

    // Build 3 Open-Air Stairwell Portals with Glass Balustrades & Physical Ramps!
    for (const h of CHIKAHO_HOLES) {
      const hcx = (h.minX + h.maxX) * 0.5;
      const hw = h.maxX - h.minX;
      const hcz = (h.minZ + h.maxZ) * 0.5;
      const hd = h.maxZ - h.minZ;
      const yMinZ = h.dir === 'south' ? 0.0 : CHIKAHO_Y;
      const yMaxZ = h.dir === 'south' ? CHIKAHO_Y : 0.0;
      addRamp(h.minX, h.maxX, h.minZ, h.maxZ, yMinZ, yMaxZ, 'z');
      drawSteps(h.minX, h.maxX, h.minZ, h.maxZ, yMinZ, yMaxZ, 18, 0x2a3c5e, 0x3b537e);

      // Side stairwell retaining walls from B1F up to street + 1.05m glowing glass balustrade
      const totalH = Math.abs(CHIKAHO_Y) + 1.05;
      const midY = CHIKAHO_Y + totalH * 0.5;
      box(h.minX - 0.18, midY, hcz, 0.36, totalH, hd + 0.3, 0x284369, true);
      box(h.maxX + 0.18, midY, hcz, 0.36, totalH, hd + 0.3, 0x284369, true);
      box(h.minX - 0.18, 1.08, hcz, 0.42, 0.14, hd + 0.3, 0x52f8ff);
      box(h.maxX + 0.18, 1.08, hcz, 0.42, 0.14, hd + 0.3, 0x52f8ff);

      // Back guard rail at the deep end so pedestrians don't fall from street level into the hole
      const backZ = h.dir === 'south' ? h.maxZ + 0.18 : h.minZ - 0.18;
      box(hcx, 0.55, backZ, hw + 0.5, 1.1, 0.36, 0x365985, true);
      box(hcx, 1.12, backZ, hw + 0.6, 0.16, 0.42, 0xff4593);
      // Canopy arch sign at street entrance mouth
      const entryZ = h.dir === 'south' ? h.minZ : h.maxZ;
      box(h.minX, 1.9, entryZ, 0.35, 3.8, 0.35, 0x2a466e);
      box(h.maxX, 1.9, entryZ, 0.35, 3.8, 0.35, 0x2a466e);
      box(hcx, 3.8, entryZ, hw + 0.6, 0.55, 0.8, 0x10203d);
      box(hcx, 3.55, entryZ, hw + 0.4, 0.14, 0.86, 0x4dfaff);
      label(hcx, entryZ, h.label, '#62fbff', -2, 6);
    }

    // Center ceiling segments between stairwell openings
    const segs = [[-214, -202], [-186, -112], [-96, -14], [2, 12]];
    for (const [z0, z1] of segs) {
      box(0, ceilY, (z0 + z1) * 0.5, 6.6, 0.28, z1 - z0, 0x0f1a33);
    }
  }

  // -------------------------------------------------------------------------
  // B + C. Editable Multi-Level Neo Sapporo Station, Station Building Mall & JR Monolith
  // -------------------------------------------------------------------------
  generateNeoStation(stationCfg || loadStationConfig(), {
    addCol, addSlab, addSlabWithHole, addRamp, box, texBox, dome, ring, tree, label, drawSteps
  });

  // -------------------------------------------------------------------------
  // D. 旧道庁・赤れんが庁舎 明治大広間 & 2F回廊 (cx = -198, cz = -110, 22x34m)
  // -------------------------------------------------------------------------
  {
    const cx = -198, cz = -110, w = 22, d = 34, H = 17.5, th = 1.4;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x3b2220);
    // Red velvet carpet runner down central East-West axis from open East archway!
    box(cx + 2, 0.09, cz, 16, 0.04, 5.2, 0x9e1f2c);
    box(cx + 2, 0.085, cz, 16.4, 0.03, 5.8, 0xe2b96f);

    // Solid North, South, West Red-Brick walls + Open East Archway facing Kita-3 Akapla!
    texBox(cx - w * 0.5, H * 0.5, cz, th, H, d, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    wallWithDoor(cx + w * 0.5, cz, 0, H, th, d, 'z', STYLE.MEIJI_BRICK, 6.4, 5.2);

    // Classical white columns & warm chandeliers inside Grand Hall
    for (const tz of [-11, -5.5, 5.5, 11]) {
      dome(cx - 4.5, 5.6, cz + tz, 0.72, 11.2, 0.72, 0xeeeae0, true);
      dome(cx + 5.5, 5.6, cz + tz, 0.72, 11.2, 0.72, 0xeeeae0, true);
      dome(cx, 13.8, cz + tz, 1.0, 0.8, 1.0, 0xffd084);
    }

    // Centerpiece: Hokkaido 2091 Holographic Globe under octagonal dome!
    dome(cx + 1.0, 0.75, cz, 2.5, 1.5, 2.5, 0x4f2422, true);
    ring(cx + 1.0, 1.65, cz, 2.8, 0x48e5c2);
    ring(cx + 1.0, 3.0, cz, 1.9, 0x62fbff);
    box(cx + 1.0, 2.6, cz, 2.1, 0.25, 2.1, 0x48e5c2, false, 0.25, 0.78, 0.15);
    label(cx + 1.0, cz, '北海道2091ホロ地球儀', '#48e5c2', -1, 14);

    // Walkable Grand Staircase rising to 2F Mezzanine Balcony (West side, y = 4.2m)
    addSlab(cx - 7.4, cz, 5.6, 26, 4.2);
    box(cx - 7.4, 4.0, cz, 5.6, 0.4, 26, 0x5c3224);
    box(cx - 4.6, 4.85, cz, 0.35, 1.0, 26, 0xe0ba73, true); // Balcony rail
    // Stairs along South inner wing climbing Westward
    addRamp(cx - 4.6, cx + 3.4, cz + 7.5, cz + 11.2, 4.2, 0.08, 'x');
    drawSteps(cx - 4.6, cx + 3.4, cz + 7.5, cz + 11.2, 4.2, 0.08, 10, 0x9e1f2c, 0x633626);
    label(cx - 7.4, cz - 7, '2F 明治回廊', '#ffd280', -1, 14);

    // Pitched slate roof & Iconic Verdigris-Copper Octagonal Dome!
    roof(cx, H + 3.6, cz, w + 1.2, 7.2, d + 1.2, 0x2c374b);
    roof(cx + w * 0.5 + 1.4, H + 1.8, cz, 5.2, 4.8, 10.6, 0x3b8f78);
    dome(cx + 1.5, H + 5.0, cz, 4.2, 6.0, 4.2, 0x7e2f28);
    dome(cx + 1.5, H + 10.0, cz, 3.8, 4.6, 3.8, 0x46b094);
    dome(cx + 1.5, H + 13.4, cz, 1.7, 2.6, 1.7, 0xeae6dc);
    box(cx + 1.5, H + 17.8, cz, 0.24, 6.4, 0.24, 0xffffff);
    box(cx + 2.4, H + 20.0, cz, 1.8, 1.1, 0.14, 0x3df5ff);
  }

  // -------------------------------------------------------------------------
  // E. 電脳時計台・明治演武ホール (cx = 64, cz = -66, 16x22m)
  // -------------------------------------------------------------------------
  {
    const cx = 64, cz = -66, w = 16, d = 22, H = 11.5, th = 1.2;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x3d3832);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    wallWithDoor(cx - w * 0.5, cz, 0, H, th, d, 'z', STYLE.TAISHO_STONE, 5.4, 4.5);

    // Cyber-pendulum clock core & pioneer holographic displays
    dome(cx + 1.5, 2.2, cz - 4, 1.6, 4.4, 1.6, 0x263f59, true);
    ring(cx + 1.5, 3.2, cz - 4, 2.0, 0x56f7ff);
    box(cx, 1.1, cz + 5, 6.2, 1.2, 1.8, 0x523928, true);
    box(cx, 2.0, cz + 5, 5.8, 0.25, 1.5, 0xffd285);
    label(cx, cz, '時計台 演武ホール', '#56f7ff', -1, 14);

    // Red pitched roof & clock belfry
    roof(cx, H + 3.2, cz, w + 1.2, 6.4, d + 1.2, 0x9b2f34);
    texBox(cx, H + 6.0, cz - 6.8, 6.8, 12, 6.8, STYLE.TAISHO_STONE, false);
    roof(cx, H + 15.2, cz - 6.8, 7.6, 6.8, 7.6, 0x9b2f34);
    box(cx, H + 8.5, cz - 6.8, 7.1, 2.8, 2.8, 0x62fbff);
    box(cx, H + 8.5, cz - 6.8, 2.8, 2.8, 7.1, 0x62fbff);
  }

  // -------------------------------------------------------------------------
  // F. 創成イースト・開拓赤煉瓦 量子ビヤホール (cx = 236, cz = -154, 24x30m)
  // -------------------------------------------------------------------------
  {
    const cx = 236, cz = -154, w = 24, d = 30, H = 16.0, th = 1.4;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x332420);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz - d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.MEIJI_BRICK, true);
    wallWithDoor(cx - w * 0.5, cz, 0, H, th, d, 'z', STYLE.MEIJI_BRICK, 6.8, 5.2);

    // 3 Giant Copper & Cyan-Plasma Brewing Kettles at East Stage!
    for (const kz of [-8, 0, 8]) {
      dome(cx + 6.5, 2.6, cz + kz, 2.4, 5.2, 2.4, 0xc86d3b, true);
      dome(cx + 6.5, 6.2, cz + kz, 1.5, 2.4, 1.5, 0xe0864f);
      ring(cx + 6.5, 4.4, cz + kz, 2.65, 0x3ef8ff);
      ring(cx + 6.5, 7.2, cz + kz, 1.7, 0xffa947);
    }
    // Wooden Beer-Hall Tables
    for (const tz of [-7, 7]) {
      box(cx - 4.0, 0.55, cz + tz, 5.6, 1.1, 3.0, 0x6b3e26, true);
      box(cx - 4.0, 1.15, cz + tz, 5.7, 0.12, 3.1, 0xffc875);
    }
    // Roof trusses & exterior 48m Red-Brick Plasma Chimney!
    roof(cx, H + 3.6, cz, w + 1.2, 7.2, d + 1.2, 0x3b4459);
    dome(cx + 13, 24, cz - 14, 2.8, 48, 2.8, 0x823028, true);
    for (const ry of [18, 28, 38, 46]) ring(cx + 13, ry, cz - 14, 3.1, 0x3cf8ff);
    label(cx + 5, cz, '銅製×量子醸造釜', '#ffb35c', -1, 16);
  }

  // -------------------------------------------------------------------------
  // G. 豊平大正公会堂・電脳交響ホール (cx = -110, cz = 242, 30x26m)
  // -------------------------------------------------------------------------
  {
    const cx = -110, cz = 242, w = 30, d = 26, H = 17.5, th = 1.4;
    addSlab(cx, cz, w, d, 0.08);
    box(cx, 0.04, cz, w, 0.08, d, 0x2f2f38);
    texBox(cx - w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx + w * 0.5, H * 0.5, cz, th, H, d, STYLE.TAISHO_STONE, true);
    texBox(cx, H * 0.5, cz + d * 0.5, w, H, th, STYLE.TAISHO_STONE, true);
    wallWithDoor(cx, cz - d * 0.5, 0, H, th, w, 'x', STYLE.TAISHO_STONE, 6.8, 5.2);

    // Raised Symphony Stage (y = 1.2m) + Walkable Steps + Quantum Pipe-Organ
    addSlab(cx, cz + 8.5, 24, 7.5, 1.2);
    box(cx, 0.6, cz + 8.5, 24, 1.2, 7.5, 0x3b2a28);
    addRamp(cx - 3.5, cx + 3.5, cz + 3.2, cz + 5.0, 0.08, 1.2, 'z');
    for (let i = -8; i <= 8; i++) {
      const ph = 4.2 + Math.abs(Math.cos(i * 0.34)) * 6.4;
      box(cx + i * 1.1, 1.2 + ph * 0.5, cz + 11.4, 0.6, ph, 0.6, Math.abs(i) % 3 === 0 ? 0x7efaff : 0xe5c17b);
    }
    ring(cx, 7.4, cz + 9.8, 4.6, 0x8efaff);

    // Velvet auditorium rows
    for (const rz of [-4.5, 0.0]) {
      for (const sx of [-6.8, 6.8]) box(cx + sx, 0.5, cz + rz, 7.0, 1.0, 1.8, 0x7a2239, true);
    }
    // Twin Taisho Neo-Renaissance Turrets & Roof
    roof(cx, H + 4.0, cz, w + 1.4, 8.0, d + 1.4, 0x3e9b82);
    texBox(cx - 12, 14.5, cz - 9.5, 7.0, 29, 7.0, STYLE.TAISHO_STONE, true);
    texBox(cx + 12, 14.5, cz - 9.5, 7.0, 29, 7.0, STYLE.TAISHO_STONE, true);
    dome(cx - 12, 32, cz - 9.5, 3.8, 6.4, 3.8, 0x45ad91);
    dome(cx + 12, 32, cz - 9.5, 3.8, 6.4, 3.8, 0x45ad91);
    label(cx, cz + 8, '量子パイプオルガン舞台', '#8efaff', -1, 16);
  }

  // -------------------------------------------------------------------------
  // H. 大通2091電脳テレビ塔 & 90m展望スカイデッキ (cx = 66, cz = 22)
  // -------------------------------------------------------------------------
  {
    const cx = 66, cz = 22;
    for (let lv = 0; lv < 7; lv++) {
      const yL = 6.5 + lv * 12;
      const spread = 8.5 - lv * 0.88;
      const col = lv % 2 === 0 ? 0xe62e49 : 0xd9e8fa;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(cx + sx * spread, yL, cz + sz * spread, 1.6, 12.6, 1.6, col, lv === 0);
      }
      if (lv > 0 && lv < 6) box(cx, yL + 5.5, cz, spread * 2.1, 0.85, spread * 2.1, 0x26395e);
    }
    // Walkable 90m Panoramic Observation Deck (13x13m, y = 90.0)
    const dy = 90.0;
    addSlab(cx, cz, 13, 13, dy);
    box(cx, dy - 0.35, cz, 13.4, 0.7, 13.4, 0x162445);
    box(cx, dy - 1.2, cz, 13.6, 1.0, 13.6, 0x4efaff);
    // Glowing 2091 digital time cube below deck
    box(cx, 83.2, cz, 7.8, 3.6, 7.8, 0xffbe42);
    // 1.1m safety rails around deck perimeter
    for (const side of [-1, 1]) {
      box(cx + side * 6.4, dy + 0.55, cz, 0.35, 1.1, 13, 0x3b638f, true);
      box(cx, dy + 0.55, cz + side * 6.4, 13, 1.1, 0.35, 0x3b638f, true);
      box(cx + side * 6.4, dy + 1.14, cz, 0.4, 0.12, 13.2, 0xff4593);
      box(cx, dy + 1.14, cz + side * 6.4, 13.2, 0.12, 0.4, 0xff4593);
    }
    // Sky Lift Beacon on Ground (y=0.08) and Deck (y=90.0)
    ring(cx, 0.35, cz, 2.8, 0xff4593);
    ring(cx, 2.2, cz, 2.6, 0xffd76e);
    ring(cx, dy + 1.8, cz, 2.6, 0xff4593);
    // Overhead deck roof & antenna spire up to 148m
    box(cx, dy + 5.8, cz, 11.2, 0.8, 11.2, 0x1c2f54);
    for (const sx of [-5.2, 5.2]) for (const sz of [-5.2, 5.2]) {
      box(cx + sx, dy + 2.9, cz + sz, 0.45, 5.8, 0.45, 0x7aa4cc);
    }
    for (let a = 0; a < 5; a++) {
      box(cx, dy + 10.6 + a * 9.5, cz, 2.6 - a * 0.38, 9.5, 2.6 - a * 0.38, a % 2 === 0 ? 0xee2e45 : 0xf5faff);
    }
    ring(cx, dy + 6.8, cz, 7.6, 0xff3b94);
    label(cx, cz, 'テレビ塔 90m展望リフト', '#ff7ab8', -1, 100);
  }

  return {blocks, trims, roofs, domes, rings, trees, colliders, slabs, ramps, labels};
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

// Compute nearest physical glass sky-elevator if player is standing near/on it
export function findNearbyLift(x, y, z) {
  for (const lift of LIFTS) {
    if (Math.hypot(x - lift.x, z - lift.z) <= lift.r + 2.6) {
      const atTop = Math.abs(y - lift.yTop) < 6;
      const atBottom = Math.abs(y - lift.yBottom) < 6;
      if (atTop || atBottom) return {...lift, atTop, targetY: atTop ? lift.yBottom : lift.yTop};
    }
  }
  return null;
}

// Find if coordinates sit inside a hollow landmark interior, sky-deck, or Chikaho underground
export function queryLocationZone(x, y, z) {
  if (y < -1.8 && x >= CHIKAHO_MIN_X && x <= CHIKAHO_MAX_X && z >= CHIKAHO_MIN_Z && z <= CHIKAHO_MAX_Z) {
    return {id: 'chikaho', name: '地下歩行空間 チ・カ・ホ', floorTag: 'B1F', isUnderground: true, isIndoors: true, minX: CHIKAHO_MIN_X, maxX: CHIKAHO_MAX_X, minZ: CHIKAHO_MIN_Z, maxZ: CHIKAHO_MAX_Z};
  }
  for (const cz of CUTAWAY_ZONES) {
    if (x >= cz.minX && x <= cz.maxX && z >= cz.minZ && z <= cz.maxZ && y >= cz.minY && y <= cz.maxY) {
      const fTag = cz.floorY > 100 ? '38F' : cz.floorY > 60 ? '90m' : cz.floorY > 11 ? '3F' : cz.floorY > 4 ? '2F' : (y > 3.2 && cz.id === 'akarenga_hall' ? '2F' : '1F');
      return {...cz, floorTag: fTag, isUnderground: false, isIndoors: cz.id !== 'tv_deck_90m'};
    }
  }
  return null;
}

// Compute highest valid walkable floor/ramp/ground height at (x, z) reachable from currentY
export function supportY(x, z, currentY) {
  const ow = getOpenWorld();
  const maxStep = currentY + 0.92;
  let best = -999;

  // Ground plane y = 0 exists everywhere outside the 3 Chikaho stairwell openings!
  let inHole = false;
  for (const h of CHIKAHO_HOLES) {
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

// Test 3D horizontal collision against both regular city block colliders (at ground level)
// and open-world hollow wall / furniture / parapet colliders at height [y+0.38, y+1.68].
function isClear3D(x, y, z, radius = 0.65) {
  const limit = 28 * CELL;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  const foot = {x: x - radius, y: z - radius, w: radius * 2, h: radius * 2};
  const yLo = y + 0.38, yHi = y + 1.68;

  const ow = getOpenWorld();
  for (const c of ow.colliders) {
    if (yHi < c.yMin || yLo > c.yMax) continue;
    if (overlaps(foot, {x: c.x - c.w * 0.5, y: c.z - c.d * 0.5, w: c.w, h: c.d})) return false;
  }

  // Regular exterior buildings & canal occupy y in [0, h]
  if (y > -1.0 && y < 120) {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const cell = getCell(ci + di, cj + dj);
        for (const col of cell.colliders) {
          if (y < 60 && overlaps(foot, col)) return false;
        }
      }
    }
  }
  return true;
}

// Unified seamless open-world movement, stairs/ramps, jumping & glass sky-elevator solver
export function stepOpenWorldPlayer(state, moveX, moveZ, dt, jumpPressed = false) {
  // Active glass elevator vertical ride
  if (state.liftTargetY !== null && state.liftTargetY !== undefined) {
    const speed = 42;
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

  // Horizontal movement with independent X/Z sliding (while riding train, skip exterior wall block inside car)
  if (state.ridingTrain) {
    state.x += moveX;
    state.z += moveZ;
    state.vy = 0;
    return;
  }

  if (moveX !== 0 && isClear3D(state.x + moveX, state.y, state.z)) state.x += moveX;
  if (moveZ !== 0 && isClear3D(state.x, state.y, state.z + moveZ)) state.z += moveZ;

  // Vertical floor/ramp support, gravity & Jump
  const floorH = supportY(state.x, state.z, state.y);
  const grounded = Math.abs(state.y - floorH) < 0.18 && state.vy <= 0.05;

  if (jumpPressed && grounded) {
    state.vy = 6.6;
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
    if (state.vy < 0 && state.y - nextFloor < 0.35 && state.y >= nextFloor) {
      state.y = nextFloor;
      state.vy = 0;
    }
  }

  // Prevent walking up through underground Chikaho ceiling outside stairwell holes
  if (state.y < -1.0 && state.y > -2.3) {
    let inHole = false;
    for (const h of CHIKAHO_HOLES) {
      if (state.x > h.minX && state.x < h.maxX && state.z > h.minZ && state.z < h.maxZ) {
        inHole = true; break;
      }
    }
    if (!inHole) { state.y = -2.3; state.vy = Math.min(0, state.vy); }
  }
}

export function isClearHorizontal(x, y, z, r = 0.4) {
  return isClear3D(x, y, z, r);
}

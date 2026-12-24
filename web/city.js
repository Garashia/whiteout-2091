import {createLandmarks} from './landmarks.js';
import {facadeMaterial, skinOf} from './facade.js';
import {dressBuilding, dressCell, createSigns, createCars, signageLevel, mix as mixHex} from './dress.js';
import {createFlora} from './flora.js';
import {CANAL, PIT, groundCut, inCanal} from './ground.js';
import {underSouthRoof} from './south.js';
import {createTramLoop,tramRailsGLSL} from './tram-loop.js';
import {createTerminal} from './terminal.js';
import {createSnow, snowSurface, footprintShader} from './snow.js';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {clamp, GameLoop, Sound} from './engine.js';
import {
  CELL, MAP_SIZE, STYLE, ZONE, SEASONS, TIMES, PLACES,
  districtName, gridAddress, getCell, isWalkable, buildCityDataTextureBuffer
} from './map.js';
import {
  CHIKAHO_HOLE_RECTS, LIFTS, OPEN_INTERIOR_SPOTS,
  getOpenWorld, rebuildOpenWorld, findNearbyLift, queryLocationZone, stepOpenWorldPlayer, isClearHorizontal
} from './interiors.js';
import {
  loadStationConfig, saveStationConfig, resetStationConfig,
  STATION_PRESETS, StationSignBoards, NeoTrainFleet, PLATFORM_Y
} from './station.js';
import {CityRadar} from './radar.js';
import {patchSunlight, createSunlight, createOcclusion, sunGLSL} from './light.js';
import {createSky} from './sky.js';
import {onModel} from './models.js';
import {installDistrict} from './district.js';
import {DebugInspector} from './debug.js';

export function start() {
  const $ = id => document.getElementById(id);
  const canvas = $('city');
  const renderer = new T.WebGLRenderer({canvas, alpha: false, antialias: false, powerPreference: 'high-performance'});

  patchSunlight(T);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(70, 1, 0.12, 7000);
  const sound = new Sound();
  const snow = createSnow();
  const drawLandmarks = createLandmarks(T,scene,snow);
  const terminal = createTerminal(T,scene,snow);

  let timeIdx = 0;   // 0 = 夜 (Night), 1 = 朝 (Morning)
  let seasonIdx = 0; // 0 = 冬, 1 = 春, 2 = 夏, 3 = 秋
  let quality = 0;   // 0 = 自動, 1 = 軽量, 2 = 高画質
  let light = false;

  scene.background = new T.Color(TIMES[0].sky);
  scene.fog = new T.FogExp2(TIMES[0].fog, TIMES[0].fogDensity);

  const hemiLight = new T.HemisphereLight(0x9fc8ff, 0x1a2648, 0.55);
  const dirLight = new T.DirectionalLight(0xffdfc8, 0.45);
  dirLight.position.set(30, 65, -140);
  scene.add(hemiLight, dirLight);
  const sunlight = createSunlight(T, scene, renderer, dirLight);

  const rnd = n => {
    const a = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return a - Math.floor(a);
  };

  // ---------------------------------------------------------------------------
  // 1. 8-COLUMN ARCHITECTURAL FACADE ATLAS (4096 x 1024)
  //    Provides masonry, signage, neon logos & facade framing around 3D Interior-Mapped windows
  // ---------------------------------------------------------------------------
  const art = document.createElement('canvas');
  art.width = 4096;
  art.height = 1024;
  const c = art.getContext('2d');

  function drawAtlas() {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(i * 512, 0);

      if (i === STYLE.GLASS_CURTAIN) {
        const grd = c.createLinearGradient(0, 0, 512, 1024);
        grd.addColorStop(0, '#1c4468');
        grd.addColorStop(0.5, '#153452');
        grd.addColorStop(1, '#0f253d');
        c.fillStyle = grd;
        c.fillRect(0, 0, 512, 1024);
        for (let row = 0; row < 20; row++) {
          const y = 24 + row * 42;
          c.fillStyle = '#0c1d31';
          c.fillRect(0, y - 5, 512, 6);
          for (let col = 0; col < 16; col++) {
            const v = rnd(col * 19 + row * 31 + 90);
            c.fillStyle = v > 0.72 ? '#aef6ff' : v > 0.46 ? '#ffe0a6' : v > 0.22 ? '#2b6791' : '#173a59';
            c.fillRect(col * 32 + 3, y + 2, 26, 33);
          }
        }
        c.fillStyle = '#112236';
        c.fillRect(0, 868, 512, 156);
        for (let col = 0; col < 8; col++) {
          c.fillStyle = col % 2 === 0 ? '#ffd894' : '#9cf3ff';
          c.fillRect(col * 64 + 6, 886, 52, 128);
          c.fillStyle = '#1a3550';
          c.fillRect(col * 64 + 30, 886, 4, 128);
        }
        c.fillStyle = '#7bf8ff';
        c.fillRect(0, 0, 512, 10);
        c.fillRect(0, 866, 512, 5);
      } else if (i === STYLE.JR_MONOLITH) {
        c.fillStyle = '#26344d';
        c.fillRect(0, 0, 512, 1024);
        for (let col = 0; col < 32; col++) {
          c.fillStyle = col % 2 === 0 ? '#8ea4c2' : '#7389a8';
          c.fillRect(col * 16, 20, 6, 855);
          for (let row = 0; row < 22; row++) {
            const v = rnd(col * 13 + row * 37 + 210);
            c.fillStyle = v > 0.76 ? '#ffe5b0' : v > 0.48 ? '#7fd8ff' : '#162338';
            c.fillRect(col * 16 + 7, 26 + row * 38, 8, 29);
          }
        }
        c.fillStyle = '#192438';
        c.fillRect(0, 290, 512, 26);
        c.fillRect(0, 875, 512, 149);
        c.fillStyle = '#4ef5ff';
        c.fillRect(0, 14, 512, 7);
        c.font = '900 38px sans-serif';
        c.textAlign = 'center';
        c.fillText('JR SAPPORO • 2091', 256, 926);
        for (let x = 16; x < 500; x += 64) {
          c.fillStyle = '#cdeeff';
          c.fillRect(x, 946, 46, 68);
        }
      } else if (i === STYLE.MEIJI_BRICK) {
        c.fillStyle = '#7e2f28';
        c.fillRect(0, 0, 512, 1024);
        for (let y = 0; y < 1024; y += 16) {
          c.fillStyle = y % 32 === 0 ? '#8e382f' : '#6c2620';
          c.fillRect(0, y, 512, 13);
        }
        c.fillStyle = '#dedbd2';
        c.fillRect(0, 0, 512, 24);
        c.fillRect(0, 330, 512, 18);
        c.fillRect(0, 670, 512, 20);
        c.fillRect(0, 960, 512, 64);
        for (let y = 30; y < 950; y += 44) {
          c.fillRect(0, y, 22, 26);
          c.fillRect(490, y, 22, 26);
        }
        for (let row = 0; row < 3; row++) {
          const wy = [96, 415, 742][row];
          const wh = row === 1 ? 185 : 165;
          for (let col = 0; col < 6; col++) {
            const wx = 44 + col * 74;
            c.fillStyle = '#e3dfd6';
            c.beginPath();
            c.arc(wx + 24, wy + 24, 28, Math.PI, 0);
            c.fillRect(wx - 4, wy + 24, 56, wh - 18);
            c.fill();
            c.fillStyle = (row + col) % 5 === 0 ? '#ffbe66' : '#ffd996';
            c.beginPath();
            c.arc(wx + 24, wy + 26, 21, Math.PI, 0);
            c.fillRect(wx + 3, wy + 26, 42, wh - 28);
            c.fill();
            c.fillStyle = '#ebe8df';
            c.fillRect(wx + 22, wy + 6, 4, wh - 8);
            c.fillRect(wx + 3, wy + 72, 42, 4);
            c.fillRect(wx + 3, wy + 120, 42, 4);
          }
        }
      } else if (i === STYLE.TAISHO_STONE) {
        c.fillStyle = '#cfc9bc';
        c.fillRect(0, 0, 512, 1024);
        for (let y = 0; y < 1024; y += 28) {
          c.fillStyle = y % 56 === 0 ? '#dcd7cb' : '#c2bcb0';
          c.fillRect(0, y, 512, 25);
        }
        c.fillStyle = '#3f8f7b';
        c.fillRect(0, 0, 512, 26);
        c.fillRect(0, 320, 512, 12);
        c.fillStyle = '#eae6dc';
        for (let col = 0; col <= 6; col++) c.fillRect(col * 82 + 6, 26, 14, 960);
        for (let row = 0; row < 3; row++) {
          const wy = [88, 390, 710][row];
          for (let col = 0; col < 6; col++) {
            const wx = 26 + col * 82;
            c.fillStyle = '#293c52';
            c.fillRect(wx, wy, 48, 175);
            c.fillStyle = col % 2 === 0 ? '#ffe1a3' : '#9cf4ff';
            c.fillRect(wx + 5, wy + 6, 38, 162);
            c.fillStyle = '#cfd4dc';
            c.fillRect(wx + 22, wy + 6, 4, 162);
            c.fillRect(wx + 5, wy + 82, 38, 4);
          }
        }
      } else if (i === STYLE.NEO_ARCOLOGY) {
        c.fillStyle = '#0e172c';
        c.fillRect(0, 0, 512, 1024);
        for (let row = 0; row < 24; row++) {
          for (let col = 0; col < 16; col++) {
            const v = rnd(col * 41 + row * 17 + 500);
            c.fillStyle = v > 0.78 ? '#3af8ff' : v > 0.62 ? '#ff3c93' : '#1b2c4f';
            c.fillRect(col * 32 + 5, row * 36 + 18, 22, 16);
          }
        }
        c.strokeStyle = '#263a63';
        c.lineWidth = 18;
        c.beginPath();
        c.moveTo(0, 0); c.lineTo(512, 512); c.lineTo(0, 1024);
        c.moveTo(512, 0); c.lineTo(0, 512); c.lineTo(512, 1024);
        c.stroke();
        c.fillStyle = '#2cf8ff';
        c.shadowBlur = 16;
        c.shadowColor = '#2cf8ff';
        c.fillRect(26, 0, 8, 1024);
        c.fillRect(478, 0, 8, 1024);
        c.fillRect(0, 498, 512, 10);
        c.fillRect(0, 12, 512, 10);
        c.font = '900 42px sans-serif';
        c.textAlign = 'center';
        c.fillStyle = '#ff4498';
        c.shadowColor = '#ff4498';
        c.fillText('NEO SAPPORO // 2091', 256, 480);
        c.shadowBlur = 0;
      } else if (i === STYLE.STATION_TECH) {
        c.fillStyle = '#14203b';
        c.fillRect(0, 0, 512, 1024);
        for (let y = 40; y < 860; y += 64) {
          c.fillStyle = '#24375e';
          c.fillRect(0, y, 512, 14);
          c.fillStyle = '#82f3ff';
          c.fillRect(12, y + 20, 488, 28);
          for (let x = 20; x < 500; x += 48) {
            c.fillStyle = '#14203b';
            c.fillRect(x, y + 18, 6, 32);
          }
        }
        c.fillStyle = '#3cf7ff';
        c.shadowBlur = 14;
        c.shadowColor = '#3cf7ff';
        c.fillRect(0, 885, 512, 8);
        c.font = '900 40px sans-serif';
        c.textAlign = 'center';
        c.fillText('札幌中央超電導駅 • MAGLEV', 256, 945);
        c.shadowBlur = 0;
      } else {
        const accent = i === 0 ? '#24f2ff' : '#ff2e88';
        const sub = i === 0 ? '#ffbc3b' : '#42f6ff';
        c.fillStyle = '#0c1229';
        c.fillRect(0, 0, 512, 1024);
        for (let j = 0; j < 16; j++) {
          for (let k = 0; k < 19; k++) {
            const v = rnd(j * 23 + k + i * 330);
            c.fillStyle = v > 0.83 ? ['#ffd28e', '#7ee6ff', '#ff86c8'][(j + i) % 3] : v > 0.52 ? '#2b4473' : '#152040';
            c.fillRect(j * 32 + 4, k * 44 + 12, 24, 25);
          }
        }
        c.fillStyle = '#101830';
        c.fillRect(0, 852, 512, 172);
        c.fillStyle = accent;
        c.shadowBlur = 18;
        c.shadowColor = accent;
        for (let x = 0; x < 512; x += 52) c.fillRect(x + 5, 942, 42, 68);
        c.fillRect(0, 846, 512, 6);
        c.font = '900 44px sans-serif';
        c.textAlign = 'center';
        c.fillText(i === 0 ? 'EKIMAE  •  2091' : '薄 野 電 脳 歓 楽 街', 256, 906);
        c.fillStyle = sub;
        c.shadowColor = sub;
        c.fillRect(34, 340, 96, 470);
        c.fillStyle = '#0e122b';
        c.fillRect(40, 346, 84, 458);
        c.font = '900 68px sans-serif';
        c.fillStyle = '#ffffff';
        [...(i === 0 ? '北都電信' : '極夜不夜')].forEach((ch, n) => c.fillText(ch, 82, 430 + n * 102));
        c.shadowBlur = 0;
        c.fillStyle = accent;
        c.fillRect(474, 0, 6, 840);
        c.fillStyle = '#ccf0ff';
        c.fillRect(0, 0, 512, 10);
      }
      c.restore();
    }
  }
  drawAtlas();

  const tex = new T.CanvasTexture(art);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;

  const cityData = buildCityDataTextureBuffer();
  const cityMapTex = new T.DataTexture(cityData, MAP_SIZE, MAP_SIZE, T.RGBAFormat, T.UnsignedByteType);
  cityMapTex.magFilter = T.NearestFilter;
  cityMapTex.minFilter = T.NearestFilter;
  cityMapTex.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 2. INSTANCED BATCHES WITH REAL-TIME GPU 3D INTERIOR MAPPING SHADER
  // ---------------------------------------------------------------------------
  const cube = new T.BoxGeometry(1, 1, 1);
  const unit = new T.Object3D();
  const tmpColor = new T.Color();

  const shaderUniforms = {
    uNight: {value: 1.0},
    uLite: {value: 0.0},
    uSkyTop: {value: new T.Color(0x091128)},
    uSkyHorizon: {value: new T.Color(0x274178)}
  };

  function batch(geo, mat, count) {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }

  const MAX_BLOCKS = 7000;
  const blockGeo = cube.clone();
  const uv = blockGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.125);
  const variants = new T.InstancedBufferAttribute(new Float32Array(MAX_BLOCKS), 1);
  const skins = new T.InstancedBufferAttribute(new Float32Array(MAX_BLOCKS * 4), 4);
  blockGeo.setAttribute('variant', variants);
  blockGeo.setAttribute('skin', skins);
  const blockMat = facadeMaterial(T, tex, shaderUniforms);
  const blocks = batch(blockGeo, blockMat, MAX_BLOCKS);

  function makeGlowLambert() {
    const m = new T.MeshLambertMaterial({color: 0xffffff});
    m.onBeforeCompile = s => {
      s.uniforms.uNight = shaderUniforms.uNight;
      s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float cMax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
         float cMin = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
         float neon = smoothstep(0.32, 0.65, (cMax - cMin) + max(0.0, cMax - 0.78));
         totalEmissiveRadiance += diffuseColor.rgb * neon * mix(0.35, 1.25, uNight);`
      );
    };
    return m;
  }

  const trim = batch(cube.clone(), makeGlowLambert(), 42000);
  const pyramidGeo = new T.ConeGeometry(0.7071, 1, 4);
  pyramidGeo.rotateY(Math.PI * 0.25);
  const pitchedRoofs = batch(pyramidGeo, makeGlowLambert(), 900);
  const octGeo = new T.CylinderGeometry(0.72, 1.0, 1, 8);
  const domes = batch(octGeo, makeGlowLambert(), 2600);
  const ringGeo = new T.TorusGeometry(1, 0.08, 6, 20);
  ringGeo.rotateX(Math.PI * 0.5);
  const holoRings = batch(ringGeo, new T.MeshBasicMaterial({color: 0xffffff}), 750);

  // Right-angled prism for monopitch roofs: high edge on local -x.
  const wedgeGeo = new T.BufferGeometry();
  {
    const v = [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5],[-.5,.5,-.5],[-.5,.5,.5]];
    const f = [[0,3,5],[0,5,4],[1,4,5],[1,5,2],[3,2,5],[0,4,1]];
    wedgeGeo.setAttribute('position', new T.Float32BufferAttribute(f.flat().flatMap(k => v[k]), 3));
    wedgeGeo.computeVertexNormals();
  }
  const wedges = batch(wedgeGeo, makeGlowLambert(), 260);
  // Building caps and trees point at the sky. The shared city batches also
  // contain interior floors, so mark just the outdoor instances during streaming.
  for (const m of [blocks, trim]) {
    const mask = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count), 1);
    m.geometry.setAttribute('snowExposure',mask);
    snowSurface(m.material,snow,{mixed:true});
  }
  for(const m of [pitchedRoofs,domes,wedges])snowSurface(m.material,snow);
  const flora = createFlora(T,scene,snow);
  const signs = createSigns(T,scene);
  const cars = createCars(T,scene,m=>snowSurface(m,snow));
  let exterior = true;

  function put(m, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) {
    if (m.count >= m.instanceMatrix.count) return;
    unit.position.set(x, y, z);
    unit.rotation.set(rx, ry, rz);
    unit.scale.set(w, h, d);
    unit.updateMatrix();
    m.setMatrixAt(m.count, unit.matrix);
    m.geometry.attributes.snowExposure?.setX(m.count, exterior ? 1 : 0);
    if (col !== undefined) m.setColorAt(m.count, tmpColor.set(col));
    m.count++;
  }

  // ---------------------------------------------------------------------------
  // 3. SKY AND THE WESTERN MOUNTAINS (Moiwa, Maruyama, Teine)
  // ---------------------------------------------------------------------------
  const sky = createSky(T, scene);

  // ---------------------------------------------------------------------------
  // 4. MOVING 2091 MAGLEV BULLET TRAINS & 1:1 ARTICULATED CYBER-STREETCARS
  // ---------------------------------------------------------------------------
  const transitGroup = new T.Group();
  scene.add(transitGroup);

  function makeTrain(cars, w, h, carLen, bodyCol, glowCol) {
    const g = new T.Group();
    g.userData.mobile = true;
    for (let cIdx = 0; cIdx < cars; cIdx++) {
      const ox = (cIdx - (cars - 1) * 0.5) * (carLen + 0.6);
      const body = new T.Mesh(cube, new T.MeshLambertMaterial({color: bodyCol}));
      body.scale.set(carLen, h, w);
      body.position.set(ox, h * 0.5, 0);
      const stripe = new T.Mesh(cube, new T.MeshBasicMaterial({color: glowCol}));
      stripe.scale.set(carLen + 0.1, h * 0.22, w + 0.12);
      stripe.position.set(ox, h * 0.58, 0);
      g.add(body, stripe);
    }
    transitGroup.add(g);
    return g;
  }

  let stationCfg = loadStationConfig();
  rebuildOpenWorld(stationCfg);
  const signBoards = new StationSignBoards(T, scene);
  const trainFleet = new NeoTrainFleet(T, scene, stationCfg);
  signBoards.update(stationCfg, trainFleet.status, true);

  // 1:1 Sapporo Polaris-scale 2-section articulated trams (total length ~14.2m, width 2.55m, height 3.35m)
  const trams = [
    makeTrain(2, 2.55, 3.35, 6.8, 0x182b4d, 0x4bfaff),
    makeTrain(2, 2.55, 3.35, 6.8, 0x2a1c47, 0xff4996),
    makeTrain(2, 2.55, 3.35, 6.8, 0x18383f, 0xffc44d)
  ];
  const tramLoop = createTramLoop(trams);

  // ---------------------------------------------------------------------------
  // 5. STREAMING SEAMLESS 1:1 OPEN-WORLD CITY + HOLLOW LANDMARKS & CHIKAHO B1F
  // ---------------------------------------------------------------------------
  let lastKey = '';

  function putBlock(b, x, y, z, w, h, d) {
    if (blocks.count >= MAX_BLOCKS) return;
    const {pattern, color} = skinOf(b);
    variants.setX(blocks.count, b.style);
    tmpColor.set(color);
    skins.setXYZW(blocks.count, tmpColor.r, tmpColor.g, tmpColor.b, pattern);
    put(blocks, x, y, z, w, h, d);
  }

  function rebuild(ci, cj) {
    const key = [ci, cj, light, seasonIdx, timeIdx, district.detailed].join(':');
    if (lastKey === key) return;
    lastKey = key;
    const openWorld = getOpenWorld();

    const batches = [blocks, trim, pitchedRoofs, domes, holoRings, wedges];
    for (const m of batches) m.count = 0;
    const season = SEASONS[seasonIdx];
    const isWinter = season.id === 'winter';
    const isNight = TIMES[timeIdx].id === 'night';
    const R = light ? 4 : 8;
    const maxDist = (R + 1.8) * CELL;
    const pwx = ci * CELL + CELL * 0.5, pwz = cj * CELL + CELL * 0.5;

    const kit = {
      night: isNight, winter: isWinter, signage: 1,
      trim: (...a) => put(trim, ...a),
      dome: (x, y, z, w, h, d, col) => put(domes, x, y, z, w, h, d, col),
      ring: (x, y, z, r, col) => put(holoRings, x, y, z, r, r, 1, col),
      wedge: (x, y, z, w, h, d, col, turn) => put(wedges, x, y, z, w, h, d, col, 0, turn, 0),
      block: (x, y, z, w, h, d, {style, skin}) => putBlock({style, skin}, x, y, z, w, h, d),
      sign: signs.add,
      car: cars.add
    };
    district.startTrees();
    flora.start(season, seasonIdx, isNight);
    signs.start(isNight);
    cars.start();
    exterior = true;
    // Nearest cells first, so detail never runs out in front of the player.
    const visible = [];
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      const ring = Math.max(Math.abs(i - ci), Math.abs(j - cj));
      if (Math.hypot(i - ci, j - cj) <= R + .5) visible.push([ring, i, j]);
    }
    visible.sort((a, b) => a[0] - b[0]);
    for (const [ring, i, j] of visible) {
      const cell = getCell(i, j);
      const lod = light ? (ring ? ring > 2 ? 2 : 1 : 0) : ring < 2 ? 0 : ring < 5 ? 1 : 2;
      kit.signage = signageLevel(i, j); kit.near = lod === 0;
      for (const b of cell.buildings) {
        if (b.south || b.custom) continue;
        if (district.detailed && b.id.startsWith('station.apia_dome.')) continue;
        putBlock(b, b.x, b.y0 + b.h * 0.5, b.z, b.w, b.h, b.d);
        dressBuilding(b, lod, kit);
      }
      if (lod < 2) dressCell(cell, kit);

      if (cell.landmark === 'akapla_avenue' && isWinter) {
        for (let s = -40; s <= 40; s += 10) {
          const hBank = 1.25 + rnd(i * 17 + s) * 0.75;
          put(domes, cell.cx + s, hBank * 0.45, cell.cz - 14.2, 5.8, hBank, 3.4, 0xeaf6ff);
          put(domes, cell.cx + s, hBank * 0.45, cell.cz + 14.2, 5.8, hBank, 3.4, 0xeaf6ff);
        }
      }
      for (const tr of cell.trees) {
        const distance = Math.hypot(tr.x - pwx, tr.z - pwz);
        // The Blender tree carries its own bulbs; use it closest to the player.
        if (isWinter && tr.led && tr.deciduous && !tr.species && distance < (light ? 135 : 208) && district.addTree(tr)) continue;
        flora.add(tr, light ? distance * 1.8 : distance);
      }
    }

    // Stream seamless open-world hollow landmarks, Chikaho underground, stairs & sky-decks!
    for (const b of openWorld.blocks) {
      if (Math.abs(b.x - pwx) > maxDist + 140 || Math.abs(b.z - pwz) > maxDist + 140) continue;
      exterior = !!b.sky;
      putBlock(b, b.x, b.y, b.z, b.w, b.h, b.d);
    }
    for (const trm of openWorld.trims) {
      if (trm.portal && district.detailed) continue;
      if (Math.abs(trm.x - pwx) > maxDist + 160 || Math.abs(trm.z - pwz) > maxDist + 340) continue;
      exterior = !!trm.sky;
      put(trim, trm.x, trm.y, trm.z, trm.w, trm.h, trm.d, trm.col, trm.rx || 0, trm.ry || 0, trm.rz || 0);
    }
    exterior = false;
    for (const rf of openWorld.roofs) {
      if (Math.abs(rf.x - pwx) > maxDist + 120 || Math.abs(rf.z - pwz) > maxDist + 120) continue;
      put(pitchedRoofs, rf.x, rf.y, rf.z, rf.w, rf.h, rf.d, rf.col);
    }
    for (const dm of openWorld.domes) {
      if (Math.abs(dm.x - pwx) > maxDist + 120 || Math.abs(dm.z - pwz) > maxDist + 120) continue;
      put(domes, dm.x, dm.y, dm.z, dm.w, dm.h, dm.d, dm.col);
    }
    for (const rg of openWorld.rings) {
      if (Math.abs(rg.x - pwx) > maxDist + 120 || Math.abs(rg.z - pwz) > maxDist + 120) continue;
      put(holoRings, rg.x, rg.y, rg.z, rg.r, rg.r, 1, rg.col);
    }
    for (const tr of openWorld.trees) {
      const distance = Math.hypot(tr.x - pwx, tr.z - pwz);
      if (distance < maxDist + 120) flora.add({...tr, s: tr.s * .5, deciduous: true}, distance);
    }

    district.endTrees();
    flora.end();
    signs.end();
    cars.end();
    variants.needsUpdate = skins.needsUpdate = true;
    sunlight.refresh();
    for (const m of batches) {
      m.instanceMatrix.needsUpdate = true;
      const exposure = m.geometry.attributes.snowExposure;
      if (exposure) exposure.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------------------
  // 6. 1:1 ROADWAY (18m) + PEDESTRIAN SIDEWALKS (7.5m×2) + 6 SIDEWALK CHIKAHO CUTOUTS
  // ---------------------------------------------------------------------------
  const holeVecs = CHIKAHO_HOLE_RECTS.map(h => new T.Vector4(h[0], h[1], h[2], h[3]));
  

  const groundUniforms = {
    atlas: {value: tex},
    cityMap: {value: cityMapTex},
    trace: {value: true},
    ...sunlight.uniforms,
    uHoles: {value: holeVecs},
    uWalker: {value: new T.Vector3()},
    uTime: {value: 0},
    uNight: {value: 1.0},
    uRefBoost: {value: 1.0},
    uTreeLed: {value: 1.0},
    uCurbSnow: {value: 1.0},
    uSnowDepth: snow.depth,
    uBoot: snow.trail,
    // Periodic height, slope and grain. Build once so the mobile shader
    // can shade windblown snow with a single mipmapped texture lookup.
    uSnowField: {value: (() => {
      const n = 128, data = new Uint8Array(n * n * 4);
      const height = new Float32Array(n * n);
      const noise = Float32Array.from(height, (_, i) => rnd(i + 7423));
      const at = (x, y) => (x & (n - 1)) + (y & (n - 1)) * n;
      const fade = t => t * t * (3 - 2 * t);
      let weight = 0;
      for (let size = 16; size >= 1; size /= 2) {
        const amplitude = Math.sqrt(size);
        weight += amplitude;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const i = x - x % size, j = y - y % size;
          const u = fade((x - i) / size), v = fade((y - j) / size);
          const a = noise[at(i,j)] * (1-u) + noise[at(i+size,j)] * u;
          const b = noise[at(i,j+size)] * (1-u) + noise[at(i+size,j+size)] * u;
          height[at(x,y)] += (a * (1-v) + b * v) * amplitude;
        }
      }
      const slope = d => 255 * clamp(.5 + d * 1.9 / weight, 0, 1);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = at(x,y);
        data[4*i] = 255 * height[i] / weight;
        data[4*i+1] = slope(height[at(x-1,y)] - height[at(x+1,y)]);
        data[4*i+2] = slope(height[at(x,y-1)] - height[at(x,y+1)]);
        data[4*i+3] = 255 * noise[i];
      }
      const field = new T.DataTexture(data, n, n);
      field.wrapS = field.wrapT = T.RepeatWrapping;
      field.magFilter = T.LinearFilter;
      field.minFilter = T.LinearMipmapLinearFilter;
      field.generateMipmaps = field.needsUpdate = true;
      return field;
    })()},
    uFogCol: {value: new T.Color(TIMES[0].fog)},
    uFogDens: {value: TIMES[0].fogDensity},
    uSkyCol: {value: new T.Color(TIMES[0].horizon)},
    uParkCol: {value: new T.Color(0.76, 0.85, 0.96)}
  };

  const ground = new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.ShaderMaterial({
    uniforms: groundUniforms,
    vertexShader: `varying vec3 P;
      void main(){
        P = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D atlas, cityMap, uSnowField;
      uniform float uSnowDepth;
      ${footprintShader}
      ${tramRailsGLSL}
      ${sunGLSL}
      uniform bool trace;
      uniform vec4 uHoles[${holeVecs.length}];
      uniform vec3 uWalker;
      uniform float uTime, uNight, uRefBoost, uTreeLed, uCurbSnow, uFogDens;
      uniform vec3 uFogCol, uSkyCol, uParkCol;
      varying vec3 P;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 73.1))) * 21713.7); }

      vec4 cellInfo(vec2 c){
        vec2 uv = (c + 32.5) / 64.0;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0, 0.0, 0.0, 7.0/255.0);
        return texture2D(cityMap, uv);
      }

      vec3 bounce(vec3 d){
        vec2 cell = floor(P.xz / 120.0);
        vec2 s = sign(d.xz);
        vec2 inv = s / max(abs(d.xz), vec2(0.0001));
        for (int n = 0; n < 7; n++) {
          vec4 info = cellInfo(cell);
          float h = info.r * 255.0;
          float style = floor(info.g * 255.0 + 0.5);
          float hw = max(12.0, info.b * 255.0 / 2.5);
          vec2 o = cell * 120.0 + 60.0 - P.xz;
          if (h > 1.0) {
            vec2 nearT = o * inv - hw * abs(inv);
            vec2 farT  = o * inv + hw * abs(inv);
            float t = max(nearT.x, nearT.y);
            if (t > 0.0 && t < min(farT.x, farT.y)) {
              float hitY = d.y * t;
              if (hitY < h) {
                vec2 hit = d.xz * t - o;
                float u = nearT.x > nearT.y ? s.x * hit.y : -s.y * hit.x;
                float uy = clamp(hitY / h, 0.02, 0.98);
                if (h > 32.0 && style < 4.5 && uy > 0.17 && uy < 0.88) {
                  uy = 0.17 + fract((uy - 0.17) / 0.71 * floor(h / 26.0)) * 0.71;
                }
                vec3 texC = texture2D(atlas, vec2((style + clamp(0.5 + u / (hw * 2.0), 0.02, 0.98)) * 0.125, uy)).rgb;
                // The thin station wall is not a square office tower. Suppress the
                // repeated cyan bands from its proxy on the plaza and track bed.
                if (style > 6.5) texC = mix(vec3(.015,.033,.06), texC, .14);
                return texC * mix(0.65, 1.32, uNight) * exp(-t * 0.0045);
              }
            }
          }
          vec2 stepT = (o + s * 60.0) * inv;
          if (stepT.x < stepT.y) cell.x += s.x; else cell.y += s.y;
        }
        return uSkyCol * mix(0.75, 0.35, uNight);
      }

      void main(){
        // Cut 6 stairwell holes strictly inside the East & West pedestrian sidewalks (|x| ∈ [10.6m, 15.6m])!
        for (int i = 0; i < ${holeVecs.length}; i++) {
          if (P.x > uHoles[i].x && P.x < uHoles[i].z && P.z > uHoles[i].y && P.z < uHoles[i].w) discard;
        }

        vec2 cell = floor(P.xz / 120.0);
        vec4 info = cellInfo(cell);
        float zone = floor(info.a * 255.0 + 0.5);
        vec2 local = P.xz - (cell * 120.0 + 60.0);
        vec2 q = abs(local);
        // The river cutting and the excavation are modelled below street level.
        if (cell.x == ${CANAL.cell.toFixed(1)} && abs(cell.y) < 24.5 && q.x < ${CANAL.half.toFixed(1)} && q.y < ${CANAL.end.toFixed(1)}) discard;
        if (abs(P.x - ${PIT.x.toFixed(1)}) < ${PIT.half.toFixed(1)} && abs(P.z + ${(-PIT.z).toFixed(1)}) < ${PIT.half.toFixed(1)}) discard;
        float a = min(60.0 - q.x, 60.0 - q.y); // Distance from street centerline (0..60m)
        float b = max(60.0 - q.x, 60.0 - q.y);
        float grain = mix(hash(floor(P.xz * 29.0)),.5, smoothstep(3.,17.,distance(cameraPosition,P)));
        float slush = .5+.25*sin(P.x*4.6+sin(P.z*1.1))+.25*sin(P.z*3.5+cos(P.x*2.6));
        vec3 V = normalize(P - cameraPosition);

        // Default: 18.0m 4-Lane Asphalt Carriageway (a < 9.0m)
        vec3 base = mix(vec3(0.18, 0.21, 0.27), vec3(0.018, 0.028, 0.064), uNight) + grain * 0.018;
        float wetness = 0.34 + 0.12 * grain + .1*slush;
        bool exposed = false;

        // Offset tram islands leave the pedestrian axes unobstructed.
        bool parkWalk=P.x>-1210. && P.x<230. && (abs(P.z-34.)<2. || abs(P.z-86.)<2.);
        bool arcadeWalk=P.x>-590. && P.x<230. && abs(P.z-300.)<3.;
        bool kita3=P.x>-525. && P.x< -150. && abs(P.z+300.)<3.;
        bool crossing=parkWalk||arcadeWalk||kita3;
        if (a < 9.0) {
          // Centerline, 4-lane divider / tram rail bands, and 5m pedestrian zebra crosswalks
          bool centerDash = !crossing && a < 0.16 && mod(b, 10.0) < 5.5 && b > 17.5;
          bool laneLine = !crossing && abs(a - 4.5) < 0.10 && mod(b, 12.0) < 4.5 && b > 17.5;
          bool zebra = (crossing || (b > 16.8 && b < 22.0)) && a < 8.3 && mod(a, 1.5) < 0.78;
          // Keep both grooves under the corresponding tread of the Blender wheelset.
          float rail=tramRailDistance(P.xz);
          if (rail<.093) {
            base = rail<.046?vec3(.24,.27,.34):vec3(.009,.015,.023);
            wetness=.8;
            exposed = true;
          } else if (centerDash || laneLine || zebra) {
            base += vec3(mix(0.44, 0.30, uNight));
            exposed = true;
          }
        } else if (a < 16.5) {
          // 7.5m Pedestrian Sidewalk (9.0m .. 16.5m from street center — hosts all 6 Chikaho entrances!)
          vec2 tile=fract(P.xz*vec2(1.25,.8));
          float tileGrid = 1.-smoothstep(.0,.014,min(tile.x,tile.y));
          vec3 walkPave = mix(vec3(0.48, 0.52, 0.58), vec3(0.034, 0.057, 0.105), uNight) - tileGrid * 0.03 + (grain-.5)*.016;
          base = walkPave;
          wetness = 0.13 + slush*.14;
          // Granite curb stone (9.0..9.38m)
          if (a < 9.38) base = mix(vec3(0.62, 0.65, 0.70), vec3(0.14, 0.18, 0.28), uNight);
          // Yellow tactile paving guide strip (点字誘導ブロック) along sidewalk at a ≈ 10.1m!
          if ((abs(a - 10.1) < (crossing ? .32 : .17) && b > 16.5) || (crossing && abs(a-9.7)<.32)) {
            base = mix(vec3(0.92, 0.74, 0.14), vec3(0.58, 0.44, 0.08), uNight * 0.55) * (.73+.27*step(.32,fract(a*14.)));
            exposed = true;
          }
        } else {
          // 87m × 87m Block Plot Interior (a >= 16.5m)
          if (abs(zone - 1.0) < 0.4) {
            if (abs(local.y) < 13.0) {
              base = mix(vec3(0.14, 0.17, 0.24), vec3(0.012, 0.022, 0.055), uNight);
              wetness = 0.92;
            } else if (uCurbSnow > 0.5 && abs(local.y) < 18.5) {
              base = vec3(0.84, 0.92, 1.0) + grain * 0.08;
              wetness = 0.04;
            } else {
              base = mix(vec3(0.36, 0.31, 0.30), vec3(0.06, 0.07, 0.13), uNight);
              wetness = 0.45;
            }
          } else if (abs(zone - 2.0) < 0.4 || abs(zone - 7.0) < 0.4 || abs(zone - 3.0) < 0.4) {
            bool path = abs(zone - 3.0) < 0.4 ? q.x < 25.6 || q.y < 1.6 : abs(local.y) < 4.5 || abs(local.x) < 3.8;
            base = path ? mix(vec3(0.55, 0.56, 0.60), vec3(0.08, 0.11, 0.20), uNight) : uParkCol * mix(1.0, 0.42, uNight) + grain * 0.05;
            wetness = path ? 0.42 : 0.06;
          } else if (abs(zone - 4.0) < 0.4 || abs(zone - 5.0) < 0.4) {
            float tileG = step(0.92, fract(P.x * 0.4)) + step(0.92, fract(P.z * 0.4));
            base = mix(vec3(0.42, 0.46, 0.54), vec3(0.04, 0.06, 0.13), uNight) + tileG * 0.03;
            wetness = .27 + slush*.14;
          } else {
            base = uCurbSnow > 0.5
              ? mix(vec3(0.78, 0.86, 0.96), vec3(0.36, 0.49, 0.74), uNight) + grain * 0.08
              : mix(vec3(0.44, 0.46, 0.51), vec3(0.07, 0.09, 0.17), uNight) + grain * 0.04;
            wetness = uCurbSnow > 0.5 ? 0.08 : 0.26;
          }
        }

        if (uCurbSnow > 0.5 && uSnowDepth > 0.0) {
          // Fixed world coordinates keep the drifts in place as the ground plane streams.
          vec2 wind = vec2(P.x + .39*P.z, P.z - .39*P.x);
          vec4 field = texture2D(uSnowField, wind * vec2(.039,.064)) - .5;
          if (trace) field += .52 * (texture2D(uSnowField, P.xz * .227) - .5);
          float drift = field.r + .12*field.a;
          float slope = dot(field.gb, vec2(.31,-.62)) + .16*field.a;
          float depth = uSnowDepth;
          float cover = 0.0;
          float shade = .56 + .52*field.r + slope;

          if (a < 9.0) {
            // Two wet wheel paths per lane. Cross both sets through junctions.
            vec2 across = 60.0 - q;
            vec2 lane = 2.25 + 4.5 * step(vec2(4.5), across);
            vec2 grooves = abs(abs(across - lane + .24*field.r) - .79);
            float wheel = min(grooves.x, grooves.y) + .066*field.a;
            float tread = 1.0 - smoothstep(.11,.39,wheel);
            float compaction = 1.0 - smoothstep(.28,.94,wheel);
            cover = depth * clamp(.37 + .28*depth + 1.35*drift - .35*compaction - .43*tread, .025, .82);
            shade -= .32*compaction + .22*(1.-smoothstep(8.,9.,a));
            wetness += .22*tread;
          } else if (a < 16.5) {
            // A thawed, scuffed walking lane with wind-packed snow at its margins.
            float worn = 1.0 - smoothstep(.36,2.55,abs(a - 12.8 + .88*field.r));
            cover = clamp(.23 + .94*depth + 1.42*drift - .65*worn, 0., 1.);
            shade -= .31*worn;
            wetness += .18*worn;
          } else if (wetness < .85) {
            // Leave the canal and the mirror surface of Akapla open.
            cover = wetness < .1 ? 1.0 : clamp(.70*depth + 1.35*drift, 0., .88);
          }

          if (a < 17.5 && wetness < .85 && !crossing) {
            // Asymmetric light and blue lee sides along both ploughed edges.
            float curb = a < 12.8 ? a - 9.27 : 16.34 - a;
            float face = curb + 1.25*drift;
            float bank = 1.0 - smoothstep(.22, .61 + .97*depth, abs(face));
            if (a < 12.8) bank *= smoothstep(2.3,3.5,abs(b - 19.4));
            float sun = q.x > q.y ? -sign(local.x) : sign(local.y);
            cover = mix(cover, 1.0, bank);
            shade += bank * (.1 + face * sun * (a < 12.8 ? 1.45 : -1.45));
          }
          if (!exposed && cover > 0.) {
            vec3 blue = mix(vec3(.40,.56,.76), vec3(.085,.16,.32), uNight);
            vec3 crest = mix(vec3(.98,.98,1.), vec3(.52,.69,.94), uNight);
            vec3 snowCol = mix(blue, crest, clamp(shade,0.,1.)) + (grain-.5)*.064;
            base = mix(base, snowCol, cover);
            wetness = mix(wetness, .055, cover);
            // Evaluate only around the player, never on signs, water or rails.
            if (distance(P.xz,uWalker.xz)<(trace?16.:6.)) {
              base *= 1. - vec3(.67,.59,.45) * pressedSnow(P.xz) * smoothstep(.015,.55,cover);
            }
          }
        }

        // Wet asphalt belongs to thaw and night. A dry morning keeps a faint sheen.
        if (uCurbSnow < .5 && wetness < .85) wetness *= mix(.34, .8, uNight);
        if (trace && wetness > 0.12) {
          vec3 d = reflect(V, vec3(0.0, 1.0, 0.0));
          float rough = wetness > 0.85 ? 0.006 : 0.014;
          d.xz += (slush - .5 + .16*(grain-.5)) * rough;
          d.y = max(0.015, d.y + rough * (.24*grain+.76*slush));
          vec3 refl = bounce(d);

          if (abs(zone - 1.0) < 0.4 && uTreeLed > 0.2 && abs(local.y) < 14.0) {
            float treeWave = pow(0.5 + 0.5 * cos(P.x * 0.28), 3.0);
            float edgeGlow = smoothstep(2.0, 12.5, abs(local.y));
            vec3 ledC = mix(vec3(0.18, 0.56, 1.0), vec3(0.68, 0.24, 1.0), 0.5 + 0.5 * sin(P.x * 0.09));
            refl += ledC * treeWave * edgeGlow * 1.45 * uTreeLed;
          }
          float reflectance = wetness * (.41+.37*pow(1.-abs(V.y),2.));
          base = mix(base, base * 0.4 + refl * uRefBoost, reflectance);
        }

        // Sun and the walker's own shadow, traced against a standing capsule.
        float sun = sunAt(P + vec3(0., .02, 0.));
        vec2 ray = uSunDir.xz / max(.05, uSunDir.y);
        vec2 rel = uWalker.xz - P.xz;
        float up = clamp(dot(rel, ray) / max(.001, dot(ray, ray)), uWalker.y, uWalker.y + 1.62);
        float body = 1. - smoothstep(.10, .24 + .05 * up, length(rel - ray * up));
        sun *= 1. - body * .8 * step(uWalker.y, 4.) * uSunShade;
        base *= mix(mix(vec3(.47,.57,.74), vec3(.70,.77,.90), uNight), vec3(1.), sun);

        // Local light spill from the six glass stair entrances.
        if(abs(P.x)<22. && abs(P.x)>5.){
          vec2 gate = vec2(abs(P.x)-13.1,min(abs(P.z+552.),min(abs(P.z+336.),abs(P.z+32.))));
          float pool=exp(-dot(gate*vec2(.35,.24),gate*vec2(.35,.24)));
          base+=pool*mix(vec3(.043,.112,.147),vec3(.045,.155,.191),uNight)*(.66+.6*grain);
        }
        vec2 foot = P.xz - uWalker.xz;
        float shoe = 1. - smoothstep(.002,.37,dot(foot,foot));
        base *= 1.-.72*shoe*(1.-smoothstep(.06,1.6,abs(uWalker.y)));
        float dist2 = dot(P - cameraPosition, P - cameraPosition);
        float fogF = 1.0 - exp(-uFogDens * uFogDens * dist2);
        gl_FragColor = vec4(mix(base, uFogCol, clamp(fogF, 0.0, 1.0)), 1.0);
      }`
  }));
  ground.rotation.x = -Math.PI * 0.5;
  scene.add(ground);

  const sunOrb = new T.Mesh(new T.SphereGeometry(14, 24, 16), new T.MeshBasicMaterial({color: 0xffdec9, fog: false}));
  scene.add(sunOrb);

  const MAX_FLAKES = 5500;
  const flakes = new Float32Array(MAX_FLAKES * 3);
  for (let i = 0; i < flakes.length; i++) flakes[i] = Math.random() * 48 - 24;
  const flakeImage=document.createElement('canvas');
  flakeImage.width=flakeImage.height=32;
  const brush=flakeImage.getContext('2d'),soft=brush.createRadialGradient(16,16,0,16,16,16);
  soft.addColorStop(0,'#fff');soft.addColorStop(.35,'#ffffffcc');soft.addColorStop(1,'#ffffff00');
  brush.fillStyle=soft;brush.fillRect(0,0,32,32);
  const weatherMat = new T.PointsMaterial({size:.075,map:new T.CanvasTexture(flakeImage),color:0xf2fbff,transparent:true,opacity:.71,depthWrite:false});
  const weather = new T.Points(new T.BufferGeometry(), weatherMat);
  weather.geometry.setAttribute('position', new T.BufferAttribute(flakes, 3));
  weather.frustumCulled = false;
  scene.add(weather);

  const player = new T.Group();
  player.userData.mobile = true;
  scene.add(player);
  function part(w, h, d, px, py, pz, col) {
    const m = new T.Mesh(cube, new T.MeshLambertMaterial({color: col}));
    m.scale.set(w, h, d);
    m.position.set(px, py, pz);
    player.add(m);
    return m;
  }
  part(0.44, 0.78, 0.30, 0, 1.04, 0, 0xfff7e7);
  part(0.38, 0.40, 0.38, 0, 1.62, 0, 0xbfd6f6);
  part(0.46, 0.16, 0.34, 0, 1.41, 0, 0xff2542);
  part(0.48, 0.30, 0.34, 0, 0.82, 0, 0x244277);
  const legs = [-1, 1].map(s => part(0.18, 0.68, 0.22, s * 0.12, 0.34, 0, 0x1d2347));

  const district = installDistrict(T, scene, player, trams, snow);
  const blocked=(x,y,z,r)=>tramLoop.blocks(x,y,z,r)||district.blocks(x,y,z,r);

  const target = new T.WebGLRenderTarget(1, 1);
  const occlusion = createOcclusion(T, target, camera);
  const post = new T.Scene();
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fx = {
    img: {value: target.texture},
    ao: {value: occlusion.texture},
    depth: {value: target.depthTexture},
    px: {value: new T.Vector2()},
    sun: {value: new T.Vector2()},
    lite: {value: false},
    portrait: {value: false},
    night: {value: 1.0}
  };
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: fx,
    vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 v; uniform vec2 px, sun; uniform sampler2D img, ao, depth; uniform bool lite, portrait; uniform float night;
      void main(){
        // Opaque avatar fragments tag the otherwise unused target alpha. This
        // keeps white silk, skin and snow-lit hair out of the neon bloom pass.
        vec4 src = texture2D(img, v);
        vec3 col = src.rgb;
        if (!lite && src.a > .5) {
          // Edge-directed smoothing for railings, window frames and wires.
          vec3 weights = vec3(.299,.587,.114);
          float nw=dot(texture2D(img,v+px*vec2(-1.,-1.)).rgb,weights), ne=dot(texture2D(img,v+px*vec2(1.,-1.)).rgb,weights);
          float sw=dot(texture2D(img,v+px*vec2(-1.,1.)).rgb,weights), se=dot(texture2D(img,v+px*vec2(1.,1.)).rgb,weights);
          float mid=dot(col,weights), low=min(mid,min(min(nw,ne),min(sw,se))), high=max(mid,max(max(nw,ne),max(sw,se)));
          vec2 along=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
          float reduce=max((nw+ne+sw+se)*.03125,.0078);
          along=clamp(along/(min(abs(along.x),abs(along.y))+reduce),-8.,8.)*px;
          vec3 fineA=.5*(texture2D(img,v-along*.1667).rgb+texture2D(img,v+along*.1667).rgb);
          vec3 fineB=.5*fineA+.25*(texture2D(img,v-along*.5).rgb+texture2D(img,v+along*.5).rgb);
          float wide=dot(fineB,weights);
          col=wide<low||wide>high?fineA:fineB;
          // Depth-aware upsample of the half-resolution occlusion.
          float centre=texture2D(depth,v).x, sum=0., total=0.;
          for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
            vec2 o=v+(vec2(float(x),float(y))-.5)*2.*px;
            float w=exp(-abs(texture2D(depth,o).x-centre)/max(1e-7,(1.-centre)*.05));
            sum+=texture2D(ao,o).x*w; total+=w;
          }
          float shade=total>.01?sum/total:1.;
          shade=mix(shade,1.,night*smoothstep(.30,.75,max(col.r,max(col.g,col.b))));
          col*=mix(mix(vec3(.30,.36,.50),vec3(.26,.28,.38),night),vec3(1.),shade);
          vec3 glow = vec3(0.0);
          vec3 blur = vec3(0.);
          float weight = .001;
          float thresh = mix(0.68, 0.43, night);
          for (int i = 1; i <= 12; i++) {
            float a = float(i) * 2.4;
            vec2 p = v + vec2(cos(a), sin(a)) * (1.0 + float(i)) * px;
            vec4 tap = texture2D(img, p);
            glow += max(tap.rgb - thresh, 0.0)*tap.a;
            if (portrait) {
              blur += tap.rgb*tap.a;
              weight += tap.a;
            }
          }
          if (portrait) col = mix(col,blur/weight,.92)*.63;
          col += glow * (portrait ? .035 : mix(0.063, 0.102, night));
          if (sun.x >= 0.0 && sun.x <= 1.0 && sun.y >= 0.0 && sun.y <= 1.0) {
            for (int i = 1; i <= 10; i++) {
              vec3 ray = texture2D(img, mix(v, sun, float(i) * 0.085)).rgb;
              float halo=smoothstep(.83,1.,1.-length(mix(v,sun,float(i)*.085)-sun));
            col += max(ray - 0.68, 0.0) * .018 * halo;
            }
          }
          col.r += 0.045 * night * (texture2D(img, v + (v - 0.5) * 0.006).r - col.r);
        }
        col *= mix(.94,1.14 - 0.62 * dot(v - 0.5, v - 0.5),src.a);
        // Soft shoulder: snow and lamps keep their colour below clipping.
        if (!portrait) col = mix(col, .72 + .28 * (1. - exp(-(col - .72) / .28)), step(.72, col));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`
  })));

  // Portrait mode renders only the avatar at high resolution. An opaque
  // black clear and avatar.js' zero-alpha output give inverse coverage after the
  // multisample resolve. Composite in linear light, keeping partial pixels
  // along eyelashes, fine hair and the silhouette instead of clipping them.
  const portraitPost = new T.Scene();
  const portraitBlack = new T.Color(0);
  const subject = {value: null};
  let portraitBuffer = null;
  portraitPost.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: {subject, backgroundImage: fx.img, px: fx.px},
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D subject, backgroundImage;
      uniform vec2 px;
      void main() {
        vec4 fg = texture2D(subject, v);
        vec3 color = fg.rgb * .94;
        if (fg.a > 0.) {
          // Bilinear taps approximate a separable five-pixel Gaussian on
          // the small background. No halo from sampling the foreground.
          vec3 sum = vec3(0.);
          for (int y=-1; y<=1; ++y) for (int x=-1; x<=1; ++x) {
            vec2 o = vec2(float(x), float(y));
            float weight = (x==0 ? .5 : .25) * (y==0 ? .5 : .25);
            sum += texture2D(backgroundImage,v+1.4*px*o).rgb * weight;
          }
          color += fg.a * sum * (.58 - .58*dot(v-.5,v-.5));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })));

  function drawPortrait() {
    // Layer 1 includes all real scene lights, but no city geometry.
    const sky = scene.background;
    const mask = camera.layers.mask;
    player.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    player.visible = true;
    camera.layers.set(1);
    scene.background = portraitBlack;
    renderer.setRenderTarget(portraitBuffer);
    renderer.render(scene, camera);
    camera.layers.mask = mask;
    scene.background = sky;
    renderer.setRenderTarget(null);
    renderer.render(portraitPost, flat);
  }

  // ---------------------------------------------------------------------------
  // 7. TIME (朝/夜) & SEASON (春/夏/秋/冬) ENVIRONMENT CONTROLLER
  // ---------------------------------------------------------------------------
  function applyEnvironment() {
    const tm = TIMES[timeIdx];
    const sn = SEASONS[seasonIdx];
    const isNight = tm.id === 'night';

    scene.background.setHex(tm.sky);
    scene.fog.color.setHex(tm.fog);
    scene.fog.density = tm.fogDensity;

    shaderUniforms.uNight.value = isNight ? 1.0 : 0.0;
    shaderUniforms.uSkyTop.value.setHex(tm.sky);
    shaderUniforms.uSkyHorizon.value.setHex(tm.horizon);

    hemiLight.color.setHex(isNight ? 0x8bb0ff : 0xd5e8ff);
    hemiLight.groundColor.setHex(isNight ? 0x222c52 : 0x5c6f8a);
    hemiLight.intensity = isNight ? 0.58 : 1.12;

    dirLight.color.setHex(tm.sunColor);
    dirLight.intensity = isNight ? 0.44 : 2.5;
    dirLight.position.set(tm.sunDir[0] * 140, tm.sunDir[1] * 140, tm.sunDir[2] * 140);
    sunlight.set(tm.sunDir, dirLight.color, dirLight.intensity);

    sunOrb.material.color.setHex(tm.sunColor);

    groundUniforms.uNight.value = isNight ? 1.0 : 0.0;
    groundUniforms.uRefBoost.value = tm.reflectionBoost;
    groundUniforms.uTreeLed.value = tm.treeLed;
    groundUniforms.uCurbSnow.value = sn.curbSnow;
    snow.season(sn.id==='winter',isNight);
    groundUniforms.uFogCol.value.setHex(tm.fog);
    groundUniforms.uFogDens.value = tm.fogDensity;
    groundUniforms.uSkyCol.value.setHex(tm.horizon);
    groundUniforms.uParkCol.value.setRGB(sn.parkGround[0], sn.parkGround[1], sn.parkGround[2]);

    sky.set(tm, seasonIdx, isNight, tm.fog);

    weatherMat.color.setHex(isNight ? sn.particleColor : sn.particleDay);
    weatherMat.size = sn.particleSize*.79;
    fx.night.value = isNight ? 1.0 : 0.0;

    if ($('time')) $('time').textContent = (isNight ? '🌙 ' : '☀️ ') + tm.label;
    if ($('season')) $('season').textContent = ['❄️ ', '🌸 ', '🌿 ', '🍁 '][seasonIdx] + sn.label;
    document.body.dataset.time = tm.id;
    document.body.dataset.season = sn.id;
    lastKey = '';
  }
  onModel(() => { lastKey = ''; });

  // ---------------------------------------------------------------------------
  // 8. UNIFIED OPEN-WORLD STATE, GLASS SKY-ELEVATORS, JUMPING & CAROL RADAR
  // ---------------------------------------------------------------------------
  const state = {
    x: PLACES[0].x,
    y: 0,
    z: PLACES[0].z,
    vy: 0,
    liftTargetY: null,
    ridingTrain: null
  };
  let yaw = PLACES[0].yaw, pitch = PLACES[0].pitch;
  let third = true, paused = false, run = false, stick = null, look = null, dx = 0, dy = 0;
  let facing = yaw;
  let portrait = false, orbit = 0, zoom = 0, elevation = 0;
  const angles = [['目線', .048], ['俯瞰', .31], ['仰角', -.31]];
  $('elevation').onclick = () => {
    elevation = (elevation + 1) % angles.length;
    $('elevation').textContent = angles[elevation][0];
  };
  function setPortrait(on) {
    portrait = on && !state.ridingTrain;
    if (portrait) {
      orbit = .39; zoom = camera.aspect < .78 ? .028 : .093; elevation = 0;
      $('elevation').textContent = angles[0][0];
    }
    if (!portrait && portraitBuffer) {
      portraitBuffer.dispose();
      portraitBuffer = subject.value = null;
      resize();
    }
    $('portrait').setAttribute('aria-pressed', String(portrait));
    $('portrait').textContent = portrait ? '戻る' : '人物';
    document.body.toggleAttribute('data-portrait',portrait);
  }
  $('portrait').onclick = () => setPortrait(!portrait);
  let simTime = 0, phase = 0, slow = 0, jumpQueued = false, velX = 0, velZ = 0;
  let activeLift = null;
  const keys = new Set();

  function teleportTo(tx, tz, tyaw, tpitch, ty = 0) {
    state.x = tx;
    state.y = ty;
    state.z = tz;
    state.vy = 0;
    velX = 0;
    velZ = 0;
    state.liftTargetY = null;
    state.ridingTrain = null;
    if (tyaw !== null && tyaw !== undefined) yaw = tyaw;
    facing = yaw;
    setPortrait(false);
    if (tpitch !== null && tpitch !== undefined) pitch = tpitch;
    sound.unlock();
    sound.tone(440, 0.14, 'triangle', 880);
    radar?.ping(state.x, state.z, stationCfg.accent);
    menu(false);
  }

  function triggerLift() {
    if (state.ridingTrain) {
      teleportTo(0, -743, 0.0, 0.05, PLATFORM_Y + 0.02);
      return;
    }
    if (state.liftTargetY !== null || !activeLift) return;
    state.liftTargetY = activeLift.targetY;
    state.x = activeLift.x;
    state.z = activeLift.z;
    state.vy = 0;
    sound.unlock();
    sound.tone(activeLift.atTop ? 580 : 320, 0.35, 'triangle', activeLift.atTop ? 260 : 780);
  }

  const radar = ($('radar') && $('blueprint'))
    ? new CityRadar($('radar'), $('blueprint'), teleportTo)
    : null;
  if (radar) radar.trams=tramLoop.cars;
  radar?.setStationConfig(stationCfg);
  radar?.setLiveTrains(trainFleet.trains);

  const debugInspector = new DebugInspector({
    T,
    scene,
    camera,
    canvas,
    onTeleport: ({x, y, z, yaw: tyaw, pitch: tpitch}) => teleportTo(x, z, tyaw, tpitch, y)
  });
  debugInspector.setDynamicRefs({trainFleet, trams});

  function applyStationConfig(nextCfg) {
    stationCfg = saveStationConfig(nextCfg);
    rebuildOpenWorld(stationCfg);
    trainFleet.rebuild(stationCfg);
    signBoards.update(stationCfg, trainFleet.status, true);
    radar?.setStationConfig(stationCfg);
    radar?.setLiveTrains(trainFleet.trains);
    debugInspector.rebuildCatalog();
    lastKey = '';
    const ci = Math.floor(state.x / CELL), cj = Math.floor(state.z / CELL);
    rebuild(ci, cj);
    syncEditorUI();
  }

  // ---- Live Editable Neo Sapporo Station Drawer (#stationEditor) ----
  let editTrackIdx = 0;
  function syncEditorUI() {
    if (!$('stationEditor')) return;
    const setVal = (id, v) => { const el = $(id); if (el && el !== document.activeElement) el.value = v; };
    setVal('edTitleJa', stationCfg.stationTitleJa);
    setVal('edTitleEn', stationCfg.stationName);
    setVal('edMall', stationCfg.mallName);
    setVal('edNotice', stationCfg.notice);
    setVal('edAccent', stationCfg.accent);
    setVal('edSubAccent', stationCfg.subAccent);
    setVal('edGates', stationCfg.gateCount);
    setVal('edShops', stationCfg.shopCount);
    setVal('edRibs', stationCfg.archRibs);
    const lbls = {edGatesVal: stationCfg.gateCount, edShopsVal: stationCfg.shopCount, edRibsVal: stationCfg.archRibs};
    for (const [k, v] of Object.entries(lbls)) if ($(k)) $(k).textContent = String(v);

    const tr = stationCfg.trains[editTrackIdx];
    if (tr) {
      setVal('trName', tr.name);
      setVal('trDest', tr.dest);
      setVal('trCars', tr.cars);
      setVal('trSpeed', tr.speed);
      setVal('trDwell', tr.dwell);
      setVal('trNose', tr.nose);
      setVal('trBodyCol', tr.bodyColor);
      setVal('trGlowCol', tr.glowColor);
      if ($('trCarsVal')) $('trCarsVal').textContent = String(tr.cars);
      if ($('trSpeedVal')) $('trSpeedVal').textContent = String(Math.round(tr.speed * 3.6)) + ' km/h';
      if ($('trDwellVal')) $('trDwellVal').textContent = tr.dwell === 0 ? '通過' : `${tr.dwell}秒`;
    }
    if ($('edJson') && $('edJson') !== document.activeElement) {
      $('edJson').value = JSON.stringify(stationCfg, null, 2);
    }
    document.querySelectorAll('.tr-tab').forEach((btn, i) => btn.classList.toggle('active', i === editTrackIdx));
  }

  function setupEditor() {
    const drawer = $('stationEditor');
    if (!drawer) return;
    const toggleEd = open => {
      resetInput();
      drawer.hidden = open !== undefined ? !open : !drawer.hidden;
      if (!drawer.hidden) {
        $('atlas').hidden = true;
        if (debugInspector.enabled) debugInspector.setEnabled(false);
        syncEditorUI();
      }
    };
    if ($('editBtn')) $('editBtn').onclick = () => { sound.unlock(); toggleEd(); };
    if ($('edClose')) $('edClose').onclick = () => toggleEd(false);
    // Keep typing inside editor inputs completely isolated from player WASD/hotkeys
    drawer.addEventListener('keydown', e => e.stopPropagation());
    drawer.addEventListener('keyup', e => e.stopPropagation());

    const presetWrap = $('edPresets');
    if (presetWrap) {
      for (const pr of STATION_PRESETS) {
        const b = document.createElement('button');
        b.textContent = pr.label;
        b.onclick = () => {
          sound.unlock(); sound.tone(520, 0.1, 'triangle', 760);
          applyStationConfig(structuredClone(pr.config));
        };
        presetWrap.append(b);
      }
    }

    const bindStation = (id, key, parse = v => v) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const next = structuredClone(stationCfg);
        next[key] = parse(el.value);
        applyStationConfig(next);
      });
    };
    bindStation('edTitleJa', 'stationTitleJa');
    bindStation('edTitleEn', 'stationName');
    bindStation('edMall', 'mallName');
    bindStation('edNotice', 'notice');
    bindStation('edAccent', 'accent');
    bindStation('edSubAccent', 'subAccent');
    bindStation('edGates', 'gateCount', Number);
    bindStation('edShops', 'shopCount', Number);
    bindStation('edRibs', 'archRibs', Number);

    document.querySelectorAll('.tr-tab').forEach((btn, i) => {
      btn.onclick = () => { editTrackIdx = i; syncEditorUI(); };
    });

    const bindTrain = (id, key, parse = v => v) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const next = structuredClone(stationCfg);
        next.trains[editTrackIdx][key] = parse(el.value);
        applyStationConfig(next);
      });
    };
    bindTrain('trName', 'name');
    bindTrain('trDest', 'dest');
    bindTrain('trCars', 'cars', Number);
    bindTrain('trSpeed', 'speed', Number);
    bindTrain('trDwell', 'dwell', Number);
    bindTrain('trNose', 'nose');
    bindTrain('trBodyCol', 'bodyColor');
    bindTrain('trGlowCol', 'glowColor');

    if ($('edApplyJson')) {
      $('edApplyJson').onclick = () => {
        try {
          const parsed = JSON.parse($('edJson').value);
          applyStationConfig(parsed);
          if ($('edMsg')) $('edMsg').textContent = '✓ JSON設計図を反映しました';
        } catch (err) {
          if ($('edMsg')) $('edMsg').textContent = '⚠ JSONエラー: ' + err.message;
        }
      };
    }
    if ($('edReset')) {
      $('edReset').onclick = () => {
        applyStationConfig(resetStationConfig());
        if ($('edMsg')) $('edMsg').textContent = '↺ 初期構成に戻しました';
      };
    }
    if ($('edGoStation')) {
      $('edGoStation').onclick = () => {
        toggleEd(false);
        teleportTo(0, -743, 0.0, 0.05, PLATFORM_Y + 0.02);
      };
    }
    syncEditorUI();
  }
  setupEditor();

  if ($('debugBtn')) {
    $('debugBtn').onclick = () => {
      sound.unlock();
      resetInput();
      const next = !debugInspector.enabled;
      if (next) {
        $('atlas').hidden = true;
        if ($('stationEditor')) $('stationEditor').hidden = true;
      }
      debugInspector.setEnabled(next);
      sound.tone(next ? 620 : 410, 0.09, 'sine', next ? 820 : 340);
    };
  }

  if ($('radarWrap')) $('radarWrap').onclick = () => menu(true);
  if ($('enter')) $('enter').onclick = triggerLift;

  function resize() {
    const budget = light ? 260000 : quality === 2 ? 1650000 : 860000;
    const s = Math.min(1.5, devicePixelRatio, Math.sqrt(budget / Math.max(1, innerWidth * innerHeight)));
    const w = Math.max(2, Math.round(innerWidth * s));
    const h = Math.max(2, Math.round(innerHeight * s));
    if (portraitBuffer) {
      const area = Math.max(1, innerWidth * innerHeight);
      const pixels = light ? 820000 : quality === 2 ? 1450000 : 1100000;
      const scale = Math.min(2, Math.sqrt(pixels / area));
      const output = Math.min(scale, Math.max(1, devicePixelRatio));
      const width = Math.max(2, Math.round(innerWidth * output));
      const height = Math.max(2, Math.round(innerHeight * output));
      renderer.setSize(width, height, false);
      portraitBuffer.setSize(Math.max(2, Math.round(innerWidth * scale)), Math.max(2, Math.round(innerHeight * scale)));
      target.setSize(Math.max(2, Math.round(w * .47)), Math.max(2, Math.round(h * .47)));
    } else {
      renderer.setSize(w, h, false);
      target.setSize(w, h);
    }
    occlusion.resize(target.width, target.height);
    fx.px.value.set(1 / target.width, 1 / target.height);
    camera.aspect = canvas.width / canvas.height;
    camera.updateProjectionMatrix();
  }

  function detail(l) {
    light = l;
    fx.lite.value = l;
    snow.lite.value = l;
    shaderUniforms.uLite.value = l ? 1.0 : 0.0;
    groundUniforms.trace.value = !l;
    weather.geometry.setDrawRange(0, l ? 1500 : MAX_FLAKES);
    resize();
    $('quality').textContent = ['自動' + (l ? '・軽' : ''), '軽量', '高画質'][quality];
    lastKey = '';
  }

  $('quality').onclick = () => {
    sound.unlock();
    quality = (quality + 1) % 3;
    detail(quality === 1);
    sound.tone(520, 0.07, 'sine', 640);
  };

  $('view').onclick = () => {
    sound.unlock();
    setPortrait(false);
    third = !third;
    $('view').textContent = third ? '三人称' : '一人称';
    sound.tone(480, 0.06, 'sine', third ? 600 : 420);
  };

  if ($('time')) {
    $('time').onclick = () => {
      sound.unlock();
      timeIdx = (timeIdx + 1) % TIMES.length;
      applyEnvironment();
      sound.tone(timeIdx === 1 ? 528 : 396, 0.14, 'sine', timeIdx === 1 ? 792 : 264);
    };
  }

  if ($('season')) {
    $('season').onclick = () => {
      sound.unlock();
      seasonIdx = (seasonIdx + 1) % SEASONS.length;
      applyEnvironment();
      const notes = [440, 587, 659, 523];
      sound.tone(notes[seasonIdx], 0.13, 'triangle', notes[seasonIdx] * 1.25);
    };
  }

  addEventListener('resize', resize);
  applyEnvironment();
  detail(false);

  function resetInput() {
    keys.clear();
    run = false;
    jumpQueued = false;
    stick = look = null;
    dx = dy = 0;
    velX = velZ = 0;
    $('pad').firstChild.style.transform = '';
    $('run').classList.remove('active');
  }

  function menu(open) {
    resetInput();
    $('atlas').hidden = !open;
    if(open)$('atlas').scrollTop=0;
    if (open && $('stationEditor')) $('stationEditor').hidden = true;
    if (open && debugInspector.enabled) debugInspector.setEnabled(false);
  }

  $('map').onclick = () => { sound.unlock(); sound.tone(490, 0.08, 'sine', 660); menu(true); };
  $('back').onclick = () => menu(false);
  $('pause').onclick = () => {
    paused = !paused;
    resetInput();
    $('pause').textContent = paused ? '▶' : 'Ⅱ';
  };

  for (const p of PLACES) {
    const b = document.createElement('button');
    b.innerHTML = `<span class="ptag">${p.tag}</span><strong>${p.name}</strong><small>${p.sub}</small>`;
    b.onclick = () => teleportTo(p.x, p.z, p.yaw, p.pitch, p.y || 0);
    $('spots').append(b);
  }

  if ($('interiors')) {
    for (const sp of OPEN_INTERIOR_SPOTS) {
      const b = document.createElement('button');
      b.innerHTML = `<span class="ptag itag">${sp.tag}</span><strong>🏛️ ${sp.short}</strong><small>${sp.sub}</small>`;
      b.onclick = () => teleportTo(sp.x, sp.z, sp.yaw, sp.pitch, sp.y);
      $('interiors').append(b);
    }
  }

  addEventListener('keydown', e => {
    sound.unlock();
    if (e.code === 'KeyM' && !e.repeat) menu($('atlas').hidden);
    if (e.code === 'KeyI' && !e.repeat) $('issuesBtn').click();
    if (e.code === 'KeyB' && !e.repeat) {
      resetInput();
      const next = !debugInspector.enabled;
      if (next) {
        $('atlas').hidden = true;
        if ($('stationEditor')) $('stationEditor').hidden = true;
      }
      debugInspector.setEnabled(next);
      return;
    }
    if (e.code === 'KeyN' && !e.repeat && $('stationEditor')) {
      resetInput();
      $('stationEditor').hidden = !$('stationEditor').hidden;
      if (!$('stationEditor').hidden) {
        $('atlas').hidden = true;
        if (debugInspector.enabled) debugInspector.setEnabled(false);
        syncEditorUI();
      }
    }
    if (e.code === 'KeyC' && !e.repeat) setPortrait(!portrait);
    if (e.code === 'KeyT' && !e.repeat && $('time')) $('time').click();
    if (e.code === 'KeyG' && !e.repeat && $('season')) $('season').click();
    if (e.code === 'Space' && !e.repeat && $('atlas').hidden) { e.preventDefault(); jumpQueued = true; }
    if (e.code === 'KeyE' && !e.repeat && $('atlas').hidden) triggerLift();
    if (e.code === 'Escape') {
      setPortrait(false);
      menu(false);
      if ($('stationEditor')) $('stationEditor').hidden = true;
      if (debugInspector.enabled) debugInspector.setEnabled(false);
    }
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', resetInput);

  if (!navigator.maxTouchPoints) {
    $('hint').textContent = 'WASD 移動　Space ジャンプ　E リフト/降車　C 人物　I 課題　B デバッグ　N 駅編集　T 朝/夜　G 四季　M 都市図';
  }

  $('run').onpointerdown = e => {
    sound.unlock();
    e.target.setPointerCapture(e.pointerId);
    run = true;
    e.target.classList.add('active');
  };
  $('run').onlostpointercapture = () => { run = false; $('run').classList.remove('active'); };

  let pointerStart = null;
  canvas.onpointerdown = e => {
    sound.unlock();
    canvas.setPointerCapture(e.pointerId);
    pointerStart = {id: e.pointerId, x: e.clientX, y: e.clientY};
    if (!portrait && e.clientX < innerWidth * 0.5 && e.pointerType !== 'mouse') stick = e;
    else look = e;
  };
  canvas.onpointermove = e => {
    if (e.pointerId === stick?.pointerId) {
      const u = e.clientX - stick.clientX, v = e.clientY - stick.clientY;
      const s = Math.max(40, Math.hypot(u, v));
      dx = u / s; dy = v / s;
      $('pad').firstChild.style.transform = `translate(${dx * 32}px,${dy * 32}px)`;
    }
    if (e.pointerId === look?.pointerId) {
      if (portrait) {
        orbit -= (e.clientX - look.clientX) * .009;
        zoom = clamp(zoom + (e.clientY-look.clientY)/Math.max(180,innerHeight*.48),0,1);
      } else {
        yaw -= (e.clientX - look.clientX) * 0.005;
        pitch = clamp(pitch - (e.clientY - look.clientY) * 0.004, -1.15, 1.35);
      }
      look = e;
    }
  };
  canvas.onpointerup = e => {
    if ((debugInspector.enabled || debugInspector.walkIssues) && !portrait && pointerStart && pointerStart.id === e.pointerId) {
      if (Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y) < 6) {
        debugInspector.pickAtClientPos(e.clientX, e.clientY);
      }
    }
  };
  canvas.onlostpointercapture = e => {
    if (e.pointerId === stick?.pointerId) { stick = null; dx = dy = 0; $('pad').firstChild.style.transform = ''; }
    if (e.pointerId === look?.pointerId) look = null;
  };

  let thirdZoom = 0.52;
  canvas.addEventListener('wheel', e => {
    if (!$('atlas').hidden || debugInspector.enabled) return;
    e.preventDefault();
    const delta = clamp(e.deltaY * 0.0012, -0.18, 0.18);
    if (portrait) zoom = clamp(zoom + delta, 0, 1);
    else if (third) thirdZoom = clamp(thirdZoom + delta, 0, 1);
  }, {passive: false});

  // ---------------------------------------------------------------------------
  // 9. CAROL ENGINE FIXED-TIMESTEP GAME LOOP
  // ---------------------------------------------------------------------------
  const sunProj = new T.Vector3();
  let lastDraw = performance.now();

  function outdoors(zone) {
    if (underSouthRoof(state.x,state.y,state.z)) return false;
    if (Math.abs(state.x-180)<13 && Math.abs(state.z-60)<13 && state.y<29) return false;
    if (state.ridingTrain || zone?.isIndoors) return false;
    // The riverside walk is open to the sky except beneath the bridges.
    if (state.y < -.5 && inCanal(state.x, state.z)) return groundCut(state.x, state.z);
    if (state.y < -1.5) return false;
    if(state.y>3.65)return true;
    return !CHIKAHO_HOLE_RECTS.some(([x0,z0,x1,z1])=>
      state.x>x0 && state.x<x1 && state.z>z0 && state.z<z1);
  }

  function update(dt) {
    if (paused || document.hidden) return;
    simTime += dt;

    // Keep all 4 futuristic trains & live LED departure boards animating even while atlas/editor is open!
    trainFleet.update(dt, simTime, state);
    signBoards.update(stationCfg, trainFleet.status, false);

    if (!$('atlas').hidden) {
      tramLoop.update(dt,state);
      radar?.update(dt, state.x, state.y, state.z, timeIdx === 1, seasonIdx);
      return;
    }

    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const u = dx + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
    const v = dy + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
    if (portrait && (u || v || state.ridingTrain || jumpQueued)) setPortrait(false);
    const maxSpd = (run || held('ShiftLeft', 'ShiftRight')) ? 19.5 : 6.4;
    const mag = Math.hypot(u, v);
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const targetVx = mag > 0 ? ((u * cs + v * sn) / Math.max(1, mag)) * maxSpd : 0;
    const targetVz = mag > 0 ? ((v * cs - u * sn) / Math.max(1, mag)) * maxSpd : 0;
    const accelRate = mag > 0 ? 22 : 16;
    const blendV = 1 - Math.exp(-accelRate * dt);
    velX += (targetVx - velX) * blendV;
    velZ += (targetVz - velZ) * blendV;
    if (mag === 0 && Math.hypot(velX, velZ) < 0.02) { velX = 0; velZ = 0; }

    const mx = velX * dt;
    const mz = velZ * dt;
    const oldX = state.x, oldZ = state.z;
    const stepX = blocked(oldX+mx,state.y,oldZ) ? 0 : mx;
    const stepZ = blocked(oldX+stepX,state.y,oldZ+mz) ? 0 : mz;
    stepOpenWorldPlayer(state, stepX, stepZ, dt, jumpQueued);
    tramLoop.update(dt,state);
    trainFleet.resolveBoarding(state);
    const speed = Math.hypot(state.x-oldX,state.z-oldZ)/dt;
    if (speed > .02) {
      const turn = Math.atan2(oldX-state.x,oldZ-state.z) - facing;
      facing += Math.atan2(Math.sin(turn),Math.cos(turn)) * (1-Math.exp(-15*dt));
    }
    district.animate(dt,speed,Math.abs(state.vy)<.05);
    if (snow.depth.value) snow.update(dt,outdoors(queryLocationZone(state.x,state.y,state.z)),state,oldX,oldZ);
    jumpQueued = false;

    activeLift = findNearbyLift(state.x, state.y, state.z);
    if ($('enter')) {
      if (state.ridingTrain) {
        $('enter').hidden = false;
        $('enter').textContent = `🚄 乗車中: ${state.ridingTrain.name} (${state.ridingTrain.speedKmh} km/h) • ホームへ戻る [E]`;
      } else if (state.liftTargetY !== null) {
        $('enter').hidden = false;
        $('enter').textContent = `🛗 移動中… ${Math.round(state.y)}m`;
      } else if (activeLift) {
        $('enter').hidden = false;
        $('enter').textContent = `🛗 ${activeLift.atTop ? activeLift.bottomLabel : activeLift.topLabel} [E]`;
      } else {
        $('enter').hidden = true;
      }
    }

    phase += dt * speed * 2.0;
    legs[0].rotation.x = Math.sin(phase) * 0.55;
    legs[1].rotation.x = -legs[0].rotation.x;



    const season = SEASONS[seasonIdx];
    const count3 = weather.geometry.drawRange.count * 3;
    for (let i = 0; i < count3; i += 3) {
      flakes[i] += dt * (season.windSpeed + Math.sin(simTime * 1.4 + i) * 0.55);
      flakes[i + 1] -= dt * (season.fallSpeed + (i % 5) * (season.fallSpeed >= 0 ? 0.45 : -0.12));
      if (flakes[i] > 24) flakes[i] -= 48;
      if (flakes[i] < -24) flakes[i] += 48;
      if (flakes[i + 1] < -24) flakes[i + 1] += 48;
      if (flakes[i + 1] > 24) flakes[i + 1] -= 48;
    }
    weather.geometry.attributes.position.needsUpdate = true;

    radar?.update(dt, state.x, state.y, state.z, timeIdx === 1, seasonIdx);
  }

  function render() {
    const now = performance.now();
    const frameMs = now - lastDraw;
    lastDraw = now;

    if (document.hidden) return;
    if (!$('atlas').hidden) {
      radar?.drawAtlas(state.x, state.y, state.z, yaw, simTime);
      return;
    }
    if (paused) return;

    if (portrait && !portraitBuffer && player.userData.avatarReady) {
      const samples = Math.min(renderer.capabilities.maxSamples, 4);
      portraitBuffer = new T.WebGLRenderTarget(1, 1, {samples});
      subject.value = portraitBuffer.texture;
      player.traverse(o => o.layers.enable(1));
      scene.traverse(o => { if (o.isLight) o.layers.enable(1); });
      resize();
    }
    if (!portrait && !quality && !light) {
      slow = frameMs > 38 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 18) detail(true);
    }

    const ci = Math.floor(state.x / CELL), cj = Math.floor(state.z / CELL);
    rebuild(ci, cj);

    const locZone = queryLocationZone(state.x, state.y, state.z);
    const tm = TIMES[timeIdx];
    const isUnderground = state.y < -1.5 && !inCanal(state.x, state.z);

    // Smooth atmospheric fog adaptation for underground Chikaho & high-altitude sky-decks
    const fogScale = isUnderground ? 0.52 : (state.y > 50 ? 0.62 : 1.0);
    scene.fog.density = tm.fogDensity * fogScale;
    groundUniforms.uFogDens.value = tm.fogDensity * fogScale;
    ground.visible = !isUnderground || state.y > -5.9;
    ground.position.set(state.x, 0, state.z);
    groundUniforms.uTime.value = simTime;

    player.position.set(state.x, state.y, state.z);
    player.rotation.y = facing;
    groundUniforms.uWalker.value.copy(player.position);

    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    // Use the rider's eyes inside a carriage so the camera stays behind the glass.
    const baseBoom = locZone ? (1.65 + 1.65 * thirdZoom) : (1.85 + 2.35 * thirdZoom);
    let dist = third && !state.ridingTrain ? baseBoom : 0;
    const orbitPitch = clamp(pitch - 0.20, -0.78, 0.64);
    const cosPitch = dist > 0 ? Math.cos(orbitPitch) : 1;
    // Sweep along the horizontal boom projection so the camera never clips through walls or storefronts.
    const horizTarget = dist * cosPitch;
    let safeHoriz = horizTarget;
    for (let d = .18; d <= horizTarget + .001; d += .18) {
      const u = state.x + sn * d, v = state.z + cs * d;
      if (!isClearHorizontal(u, state.y, v, .22) || blocked(u, state.y, v, .22)) {
        safeHoriz = Math.max(0, d - .18);
        break;
      }
    }
    if (horizTarget > 1e-4) dist *= safeHoriz / horizTarget;
    player.visible = portrait || dist > 0.95;
    fx.portrait.value = portrait;
    let fov = portrait ? 30 : (dist > 0.95 ? 56 : 70);

    if (dist > 0.95) {
      // True spherical orbit camera around Shibu's upper chest/shoulder focus so pitching up/down always keeps Shibu framed!
      const focusY = state.y + 1.38;
      const camHoriz = dist * Math.cos(orbitPitch);
      const rawCamY = focusY - dist * Math.sin(orbitPitch);
      const camY = Math.max(state.y + 0.28, rawCamY);
      const lookY = focusY + 0.24 * Math.max(0, orbitPitch) + Math.max(0, (state.y + 0.28) - rawCamY) * 0.45;
      camera.position.set(state.x + sn * camHoriz, camY, state.z + cs * camHoriz);
      camera.lookAt(state.x, lookY, state.z);
    } else {
      // True 1:1 human eye height = 1.72m above floor in first-person!
      camera.position.set(state.x + sn * dist, state.y + 1.72, state.z + cs * dist);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    }
    if(portrait){
      const angle=facing+Math.PI+orbit;
      const h=1.655-.74*zoom;
      // Keep the face close on tall phones without cropping the boots when
      // zoomed out. These two framings need different aspect corrections.
      const close=.98*Math.max(1,.46/camera.aspect);
      const far=4.08*Math.max(1,.78/camera.aspect);
      const radius=close+(far-close)*zoom;
      const tx=Math.sin(angle),tz=Math.cos(angle);
      let safe=radius;
      // Check the endpoint as well as the boom. Leave room for the near
      // plane even when the player is standing against a shop window.
      for(let d=.24;d<radius+.12;d+=.12){
        const r=Math.min(d,radius);
        const x=state.x+tx*r,z=state.z+tz*r;
        const y=state.y+Math.max(-.3,h+angles[elevation][1]*r-1.45);
        if(!isClearHorizontal(x,y,z,.14)||blocked(x,y,z,.14)){
          safe=Math.max(.28,r-.12);break;
        }
      }
      if (safe < close) fov=Math.min(75,2*Math.atan(Math.tan(Math.PI/12)*close/safe)*180/Math.PI);
      // Clamp the low camera above ground as we pull back to a full shot.
      const eyeHeight=Math.max(.15,h+angles[elevation][1]*safe);
      camera.position.set(state.x+tx*safe,state.y+eyeHeight,state.z+tz*safe);
      camera.lookAt(state.x,state.y+h,state.z);
    }
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    drawLandmarks(state,simTime,timeIdx,seasonIdx,light);
    terminal.draw(getOpenWorld().terminal,state,light);
    district.draw(state,light,seasonIdx===0,timeIdx===0,simTime);
    camera.updateMatrixWorld();
    sky.update(camera, state, simTime, isUnderground);
    sunlight.update(state, isUnderground || !!locZone?.isIndoors && state.y < 90, light, now / 1000);

    debugInspector.update({x: state.x, y: state.y, z: state.z, yaw}, simTime);

    sunOrb.position.set(
      camera.position.x + tm.sunDir[0] * 1100,
      camera.position.y + tm.sunDir[1] * 1100,
      camera.position.z + tm.sunDir[2] * 1100
    );
    sunProj.copy(sunOrb.position).project(camera);
    fx.sun.value.set(locZone?.isIndoors || sunProj.z > 1 ? -1 : sunProj.x * 0.5 + 0.5, sunProj.y * 0.5 + 0.5);

    // Keep weather falling outside stairwells / windows when underground or indoors
    weather.visible=outdoors(locZone);
    weather.position.copy(camera.position);

    const season = SEASONS[seasonIdx];
    const temp = timeIdx === 1 ? season.tempDay : season.tempNight;
    const crossing = !locZone && Math.abs(state.x)<120 && Math.abs(state.z-360)<=18;
    let zoneLabel = locZone ? locZone.name : crossing ? 'すすきの交差点' : districtName(ci, cj);
    if (state.ridingTrain) zoneLabel = `乗車中: ${state.ridingTrain.name}`;
    else if (locZone?.id === 'station_platform') zoneLabel = `${stationCfg.stationTitleJa} • 3Fホーム`;
    else if (locZone?.id === 'station_concourse') zoneLabel = `${stationCfg.stationTitleJa} • 1F構内`;
    else if (locZone?.id === 'station_mezzanine') zoneLabel = `${stationCfg.stationTitleJa} • 2F/${stationCfg.mallName}`;
    if ($('zone').textContent !== zoneLabel) $('zone').textContent = zoneLabel;

    const altText = state.ridingTrain
      ? `${state.ridingTrain.speedKmh}km/h → ${state.ridingTrain.dest}`
      : (Math.abs(state.y) > 0.6 ? `${state.y > 0 ? '+' : ''}${Math.round(state.y)}m` : (locZone ? locZone.floorTag : '地上'));
    const posLabel = `${crossing ? '南4条通' : gridAddress(ci,cj)}  •  ${altText}  •  ${season.label}/${tm.label}  ${temp}`;
    if ($('pos').textContent !== posLabel) $('pos').textContent = posLabel;

    if (portraitBuffer) {
      drawPortrait();
    } else {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      if (!light) occlusion.render(renderer);
      renderer.setRenderTarget(null);
      renderer.render(post, flat);
    }

    radar?.drawMini(state.x, state.y, state.z, yaw);
  }

  const spotsById=new Map([...OPEN_INTERIOR_SPOTS,...PLACES.filter(p=>p.id)].map(s=>[s.id,s]));
  for(const button of document.querySelectorAll('[data-spot]')){
    const s=spotsById.get(button.dataset.spot);
    if(s)button.onclick=()=>teleportTo(s.x,s.z,s.yaw,s.pitch,s.y);
  }
  // A shareable vantage point can select only a known walkable position.
  // No synthetic clicks or audio activation on a direct page load.
  const query=new URLSearchParams(location.search);
  if(query.get('issues')==='1')debugInspector.setWalkIssues(true);
  const start=spotsById.get(query.get('spot'));
  if(start){
    Object.assign(state,{x:start.x,y:start.y,z:start.z});
    yaw=facing=start.yaw;pitch=start.pitch;
    third=false;
    $('view').textContent='一人称';
  }
  const startView = query.get('camera');
  if (startView === 'portrait' || startView === 'full') {
    setPortrait(true);
    if (startView === 'full') {
      orbit = 0;
      zoom = 1;
    }
  }
  const gameLoop = new GameLoop(update, render, 60);
  gameLoop.start();
}

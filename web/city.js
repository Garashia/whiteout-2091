import {icon, glyphFor} from './icons.js';
import {createLandmarks} from './landmarks.js';
import {facadeMaterial, skinOf} from './facade.js';
import {dressBuilding, dressCell, createSigns, createCars, signageLevel, mix as mixHex} from './dress.js';
import {createFlora} from './flora.js';
import {createGrass} from './grass.js';
import {createLists, createView} from './view.js';
import {groundCut, inCanal} from './ground.js';
import {underSouthRoof} from './south.js';
import {createTramLoop,tramRailsGLSL} from './tram-loop.js';
import {createTerminal} from './terminal.js';
import {createSnow, snowSurface, footprintShader} from './snow.js';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {clamp, Sound} from './engine.js';
import {
  CELL, MAP_SIZE, STYLE, ZONE, SEASONS, TIMES, PLACES,
  districtName, gridAddress, getCell, isWalkable, buildCityDataTextureBuffer
} from './map.js';
import {
  CHIKAHO_HOLE_RECTS, OPEN_INTERIOR_SPOTS,
  getOpenWorld, rebuildOpenWorld, findNearbyLift, queryLocationZone, stepOpenWorldPlayer, isClearHorizontal, roomAt, setAway
} from './interiors.js';
import {LIFE_SPOTS, stopSpots, townSpots} from './warps.js';
import {nextStop, sendCar, stepLifts} from './lifts.js';
import {
  loadStationConfig, saveStationConfig, resetStationConfig,
  STATION_PRESETS, StationSignBoards, NeoTrainFleet, PLATFORM_Y
} from './station.js';
import {CityRadar, markOf} from './radar.js';
import {patchSunlight, createSunlight, createOcclusion, createBloom} from './light.js';
import {streetFragment, streetUniforms} from './street.js';
import {createFootlights} from './paving.js';
import {createLidCard, createLidWalk} from './lids.js';
import {finishMaterial} from './surfaces.js';
import {createSky} from './sky.js';
import {onModel} from './models.js';
import {createVeil} from './veil.js';
import {loadType} from './type.js';
import {sharpSamplers, saneLight, createSteadyPicture, FrameLoop} from './steady.js';
import {installDistrict, stationFixtures} from './district.js';
import {keepStill} from './still.js';
import {DebugInspector} from './debug.js';
import {createMirrors} from './mirror.js';
import {figureWeather} from './figure.js';
import {createExpress} from './express.js';
import {pieces, sheet, steady} from './split.js';

export function start() {
  const $ = id => document.getElementById(id);
  const canvas = $('city');
  for (const b of document.querySelectorAll('[data-icon]')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon) + (b.hasAttribute('data-ghost') ? icon(b.dataset.icon) : ''));
  const renderer = new T.WebGLRenderer({canvas, alpha: false, antialias: false, powerPreference: 'high-performance'});

  sharpSamplers(renderer);
  saneLight(T);
  patchSunlight(T);
  keepStill(T);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(70, 1, 0.2, 7000);
  const sound = new Sound();
  const veil = createVeil();
  loadType();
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
        c.fillText('ネオ札幌超電導駅 • MAGLEV', 256, 945);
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
    uSkyHorizon: {value: new T.Color(0x274178)},
    uSun: sunlight.uniforms.uSunDir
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
    const m = finishMaterial(T, 'paint', {sky: .42});
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + '-trim';
    m.onBeforeCompile = (s, r) => {
      compile(s, r);
      s.uniforms.uNight = shaderUniforms.uNight;
      s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float cMax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
         float cMin = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
         float neon = smoothstep(0.32, 0.65, (cMax - cMin) + max(0.0, cMax - 0.78));
         totalEmissiveRadiance += diffuseColor.rgb * neon * mix(0.18, 1.9, uNight);`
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
  const view = createView(), lists = createLists(T, view);
  const flora = createFlora(T,scene,snow);
  const signs = createSigns(T,scene);
  const cars = createCars(T,scene,m=>snowSurface(m,snow),lists);
  let exterior = true, reflected = false;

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
  let lastKey = '', afar = null;
  /** Leave the city for a place of its own (away.js), or come home with null. */
  function setAfar(world) {
    const mood = afar?.region.mood !== world?.region.mood;
    if (afar && afar !== world) afar.dispose();
    flora.shift(0); afar = world; setAway(world); lastKey = ''; if (mood) applyEnvironment(); sunlight.refresh();
    for (const t of trams) t.visible = !world;
  }
  /** The hour of the day. A town may have a daytime of its own: Kushiro its sunset, Nemuro its sunrise. */
  const hour = () => timeIdx === 1 && afar?.region.mood ? {...TIMES[1], ...afar.region.mood} : TIMES[timeIdx];

  function putBlock(b, x, y, z, w, h, d) {
    if (blocks.count >= MAX_BLOCKS) return;
    const {pattern, color, finish = 0} = skinOf(b);
    variants.setX(blocks.count, b.style);
    tmpColor.set(color);
    skins.setXYZW(blocks.count, tmpColor.r, tmpColor.g, tmpColor.b, pattern + finish * .25);
    put(blocks, x, y, z, w, h, d);
  }

  // Cell borders run down the middle of the streets, where people walk.
  const eastCell = steady(CELL), southCell = steady(CELL);
  function rebuild(ci, cj) {
    const key = [ci, cj, light, seasonIdx, timeIdx, district.detailed].join(':');
    if (lastKey === key) return;
    lastKey = key;
    if (afar) {
      // Out of town only the trees come from here; the place itself was built on arrival.
      for (const m of [blocks, trim, pitchedRoofs, domes, holoRings, wedges]) m.count = 0;
      district.startTrees(); signs.start(false); cars.start(); flora.start(SEASONS[seasonIdx], seasonIdx, timeIdx === 0, light);
      for (const t of afar.trees) { const d = Math.hypot(t.x - state.x, t.z - state.z); if (d < (light ? 420 : 900)) flora.add(t); }
      for (const c of afar.cars) cars.add(c, Math.hypot(c.x - state.x, c.z - state.z) < 150);
      flora.end(); district.endTrees(); signs.end(); cars.end(); sunlight.refresh();
      return;
    }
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
    flora.start(season, seasonIdx, isNight, light);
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

      for (const tr of cell.trees) {
        const distance = Math.hypot(tr.x - pwx, tr.z - pwz);
        // The Blender tree carries its own bulbs; use it closest to the player.
        if (isWinter && tr.led && tr.deciduous && !tr.species && distance < (light ? 135 : 208) && district.addTree(tr)) continue;
        flora.add(tr);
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
      if (trm.rx || trm.ry || trm.rz) put(trim, trm.x, trm.y, trm.z, trm.w, trm.h, trm.d, trm.col, trm.rx || 0, trm.ry || 0, trm.rz || 0);
      else pieces(trm.x, trm.y, trm.z, trm.w, trm.h, trm.d, (x, y, z, w, h, d) => put(trim, x, y, z, w, h, d, trm.col));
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
      if (distance < maxDist + 120) flora.add({...tr, s: tr.s * .5, deciduous: true});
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
    ...streetUniforms(T),
    cityMap: {value: cityMapTex},
    ...sunlight.uniforms,
    uHoles: {value: holeVecs},
    uWalker: {value: new T.Vector3()},
    uNight: {value: 1.0},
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
    uLitter: {value: 0},
    uParkCol: {value: new T.Color(0.76, 0.85, 0.96)}
  };

  const footlights = createFootlights(groundUniforms);
  const ground = new T.Mesh(sheet(T, 1000), new T.ShaderMaterial({
    uniforms: groundUniforms,
    // Paving, ponds and platforms laid on the street always win the depth test.
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    vertexShader: `varying vec3 P;
      void main(){
        P = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: streetFragment(holeVecs.length)
  }));
  ground.rotation.x = -Math.PI * 0.5;
  scene.add(ground);
  const lawn = createGrass(T, scene, groundUniforms, holeVecs.length);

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
  const weatherMat = new T.PointsMaterial({size:.075,map:new T.CanvasTexture(flakeImage),color:0xf2fbff,transparent:true,opacity:.71,depthWrite:false,
    // Flakes dim the alpha channel a little: steady.js must not average them away.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.ConstantAlphaFactor,blendAlpha:.8});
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

  const district = installDistrict(T, scene, player, trams, snow, lists);
  const blocked=(x,y,z,r=.43)=>tramLoop.blocks(x,y,z,r)||district.blocks(x,y,z,r)||(life?.rides?.blocks(x,y,z,r)??false);

  // Two HDR pictures alternate, so wet streets can mirror the previous one.
  const pictures = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, samples: Math.min(4, renderer.capabilities.maxSamples)}));
  for (const p of pictures) p.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  let target = pictures[0];
  const lastView = new T.Matrix4(), back = new T.Matrix4();
  const steadyPicture = createSteadyPicture(T), mirrored = groundUniforms.uPrevVP.value = new T.Matrix4();
  const occlusion = createOcclusion(T, camera);
  const bloom = createBloom(T);
  const post = new T.Scene();
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fx = {
    img: {value: steadyPicture.texture},
    ao: {value: occlusion.texture},
    bloom: {value: bloom.texture},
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
    fragmentShader: `varying vec2 v; uniform vec2 px, sun; uniform sampler2D img, ao, depth, bloom; uniform bool lite, portrait; uniform float night;
      vec3 squeeze(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); }
      vec3 tap(vec2 p){ return squeeze(clamp(texture2D(img,p).rgb,0.,16.)); }
      float glow(vec3 c){ return sqrt(dot(c,vec3(.299,.587,.114))); }
      void main(){
        // Opaque avatar fragments tag the otherwise unused target alpha. This
        // keeps white silk, skin and snow-lit hair out of the neon bloom pass.
        vec4 src = texture2D(img, v);
        vec3 col = src.r < 6e4 && src.g < 6e4 && src.b < 6e4 ? src.rgb : vec3(0.);
        if (src.a > .5) {
          // Edge-directed smoothing for railings, window frames and wires.
          // It works on compressed light: a neon tube is hundreds of times brighter
          // than the wall beside it, and a plain average would keep its steps.
          float nw=glow(tap(v+px*vec2(-1.,-1.))), ne=glow(tap(v+px*vec2(1.,-1.)));
          float sw=glow(tap(v+px*vec2(-1.,1.))), se=glow(tap(v+px*vec2(1.,1.)));
          float mid=glow(squeeze(col)), low=min(mid,min(min(nw,ne),min(sw,se))), high=max(mid,max(max(nw,ne),max(sw,se)));
          // Flat areas have no edge to smooth and skip the other four reads.
          if (high-low > max(.012, high*.05)) {
            vec2 along=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
            float reduce=max((nw+ne+sw+se)*.03125,.0078);
            along=clamp(along/(min(abs(along.x),abs(along.y))+reduce),-8.,8.)*px;
            vec3 fineA=.5*(tap(v-along*.1667)+tap(v+along*.1667));
            vec3 fineB=.5*fineA+.25*(tap(v-along*.5)+tap(v+along*.5));
            float wide=glow(fineB);
            col=wide<low||wide>high?fineA:fineB;
            col/=max(.05,1.-max(col.r,max(col.g,col.b)));
          }
        }
        if (!lite && src.a > .5) {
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
          if (portrait) {
            vec3 blur = vec3(0.); float weight = .001;
            for (int i = 1; i <= 12; i++) {
              float a = float(i) * 2.4;
              vec4 tap = texture2D(img, v + vec2(cos(a), sin(a)) * (1.0 + float(i)) * px);
              blur += min(tap.rgb, vec3(4.))*tap.a; weight += tap.a;
            }
            col = mix(col,blur/weight,.92)*.63;
          }
          col += texture2D(bloom, v).rgb * (portrait ? .03 : mix(.045, .085, night));
          if (sun.x >= 0.0 && sun.x <= 1.0 && sun.y >= 0.0 && sun.y <= 1.0) {
            for (int i = 1; i <= 10; i++) {
              vec3 ray = min(texture2D(img, mix(v, sun, float(i) * 0.085)).rgb, vec3(2.));
              float halo=smoothstep(.83,1.,1.-length(mix(v,sun,float(i)*.085)-sun));
            col += max(ray - 0.68, 0.0) * .018 * halo;
            }
          }
          col.r += 0.045 * night * (texture2D(img, v + (v - 0.5) * 0.006).r - col.r);
        }
        col *= mix(.94,1.14 - 0.62 * dot(v - 0.5, v - 0.5),src.a);
        // Soft shoulder: snow and lamps keep their colour below clipping.
        if (!portrait) {
          col *= mix(.93, 1.12, night);
          col = mix(col, .56 + .44 * (1. - exp(-(col - .56) / .44)), step(.56, col));
          // Slight toe and a cool-to-warm split, as a camera profile would give.
          float grey = dot(col, vec3(.2126,.7152,.0722));
          col = mix(vec3(grey), col, 1.06);
          col = pow(max(col, 0.), vec3(1.07, 1.06, 1.04));
        }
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
    const tm = hour();
    const sn = SEASONS[seasonIdx];
    const isNight = tm.id === 'night';

    scene.background.setHex(tm.sky);
    scene.fog.color.setHex(tm.fog);
    scene.fog.density = tm.fogDensity;

    shaderUniforms.uNight.value = isNight ? 1.0 : 0.0;
    shaderUniforms.uSkyTop.value.setHex(tm.sky);
    shaderUniforms.uSkyHorizon.value.setHex(tm.horizon);

    hemiLight.color.setHex(isNight ? 0x8bb0ff : tm.hemi ?? 0xd5e8ff);
    hemiLight.groundColor.setHex(isNight ? 0x222c52 : 0x5c6f8a);
    hemiLight.intensity = isNight ? 0.58 : 1.12;

    dirLight.color.setHex(tm.sunColor);
    dirLight.intensity = isNight ? 0.34 : 4.2 * (tm.strength ?? 1);
    dirLight.position.set(tm.sunDir[0] * 140, tm.sunDir[1] * 140, tm.sunDir[2] * 140);
    sunlight.set(tm.sunDir, dirLight.color, dirLight.intensity);

    sunOrb.material.color.setHex(tm.sunColor); if (tm.warm) sunOrb.material.color.setRGB(3, 2.2, 1.25);

    groundUniforms.uNight.value = isNight ? 1.0 : 0.0;
    groundUniforms.uTreeLed.value = tm.treeLed;
    groundUniforms.uCurbSnow.value = sn.curbSnow;
    snow.season(sn.id==='winter',isNight);
    groundUniforms.uFogCol.value.setHex(tm.fog);
    groundUniforms.uFogDens.value = tm.fogDensity;
    groundUniforms.uSkyCol.value.setHex(tm.horizon);
    groundUniforms.uLitter.value = +(seasonIdx === 3);
    groundUniforms.uParkCol.value.setRGB(sn.parkGround[0], sn.parkGround[1], sn.parkGround[2]);

    sky.set(tm, seasonIdx, isNight, tm.fog);
    sky.bake(renderer);
    // Outgoing radiance of a white, level surface under sky and sun.
    groundUniforms.uAmb.value.copy(hemiLight.color).multiplyScalar(hemiLight.intensity / Math.PI).add(new T.Color(isNight ? 0x0a1022 : 0x8fa9c6).multiplyScalar(isNight ? .5 : .75));
    groundUniforms.uSunE.value.copy(dirLight.color).multiplyScalar(dirLight.intensity / Math.PI);
    groundUniforms.uSkyTop.value.setHex(isNight ? 0x04070f : 0x4a7fc0);

    weatherMat.color.setHex(isNight ? sn.particleColor : sn.particleDay);
    weatherMat.size = sn.particleSize*.79;
    fx.night.value = isNight ? 1.0 : 0.0;

    if ($('time')) $('time').lastChild.textContent = tm.label;
    if ($('season')) $('season').lastChild.textContent = sn.label;
    stale = 2;
    if ($('sky')) $('sky').textContent = `${sn.label}の${tm.label}　${(isNight ? sn.tempNight : sn.tempDay).replace('°C', '℃')}`;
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
  let stale = 0; // Pictures still owed to a paused screen that was turned round or relit.
  let third = true, paused = false, run = false, stick = null, look = null, dx = 0, dy = 0;
  let facing = yaw;
  let portrait = false, orbit = 0, zoom = 0, elevation = 0;
  const angles = [['目線', .048], ['俯瞰', .31], ['仰角', -.31]];
  $('elevation').onclick = () => {
    elevation = (elevation + 1) % angles.length;
    $('elevation').textContent = angles[elevation][0];
  };
  function setPortrait(on) {
    const was = portrait;
    portrait = on && !state.ridingTrain;
    district.animate.act.mood = portrait ? 'joy' : undefined;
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
    document.body.toggleAttribute('data-portrait',portrait);
    if (portrait !== was) pocket(false);
  }
  $('portrait').onclick = () => setPortrait(!portrait);
  let simTime = 0, phase = 0, slow = 0, quietFrom = 0, thrift = false, jumpQueued = false, velX = 0, velZ = 0;
  let activeLift = null, lastChime = null;
  const showLid = createLidCard($('lidCard')), lidWalk = createLidWalk((picture, count) => {
    showLid(picture, count);
    footlights.ring(state.x, state.z, 2);
    [784, 988, 1319].forEach((hz, k) => setTimeout(() => sound.tone(hz, .4, 'sine', hz), k * 110));
  }, (() => { try { return localStorage; } catch { return null; } })());
  const keys = new Set();

  // People, shops and everything one can do arrive once the street stands.
  const expresses = createExpress(T, scene, trainFleet);
  const mirrors = createMirrors(T, scene, renderer, player);
  let life = null, lifeAsked = false;
  const sunNow = new T.Vector3(0, 1, 0), scenes = {k: 0, last: null, from: new T.Vector3(), quat: new T.Quaternion(), gaze: new T.Matrix4(), a: new T.Vector3(), b: new T.Vector3()};
  // What a chosen view must show, clear of whatever panel is open over the picture.
  const framing = {k: 0, lens: new T.PerspectiveCamera(), at: new T.Vector3(), aim: new T.Vector3(), quat: new T.Quaternion(), fov: 40};
  function frameClear(shot, v, plain, wait) {
    const W = canvas.clientWidth, H = canvas.clientHeight, keep = v.keep, free = shot && keep ? life.ui.clear(W, H) : null;
    framing.k = clamp(framing.k + (free ? wait : -wait) / .25, 0, 1);
    if (free) {
      // `at` may follow somebody who is still sitting down.
      framing.aim.set(...(typeof keep.at === 'function' ? keep.at() : keep.at)); framing.at.lerp(framing.aim, framing.of === shot && !keep.exact ? .12 : 1); framing.of = shot;
      const d = Math.max(.3, scenes.a.distanceTo(framing.at)), fit = Math.max(keep.h * .55 / d * H / (free.b - free.t), keep.w * .55 / d * H / (free.r - free.l));
      framing.fov = clamp(2 * Math.atan(fit) * 180 / Math.PI, plain, Math.max(plain, 74));
      const t = Math.tan(framing.fov * Math.PI / 360), x = (free.l + free.r) / W - 1, y = 1 - (free.t + free.b) / H;
      framing.lens.position.copy(scenes.a); framing.lens.up.copy(camera.up); framing.lens.lookAt(framing.at);
      framing.lens.rotateY(Math.atan(x * t * W / H)); framing.lens.rotateX(-Math.atan(y * t)); framing.quat.copy(framing.lens.quaternion);
    }
    return framing.k * framing.k * (3 - 2 * framing.k);
  }
  function bringLife() {
    lifeAsked = true;
    import('./life.js').then(({createLife}) => {
      const host = {
        T, scene, camera, renderer, state, sound, district, snow, veil, tramLoop, trainFleet, trams, player, fixtures: stationFixtures, sun: sunNow,
        teleport: teleportTo, get facing() { return facing; }, set facing(a) { facing = a; }, get yaw() { return yaw; },
        aim(a, b) { yaw = a; pitch = b; }, turn(a) { yaw += a; facing += a; },
        env: () => ({night: timeIdx === 0, season: seasonIdx, light}),
        stop() { resetInput(); setPortrait(false); },
        cut() { jumps++; steadyPicture.reset(); }, page,
        away: () => afar, setAfar, expresses, slide(d) { afar?.shift(d); flora.shift(d); }, bench: () => runBench()
      };
      host.riding = () => Boolean(life?.rides?.aboard);
      life = createLife(host);
      import('./rides.js').then(({createRides}) => createRides(life, host)).catch(e => console.warn('No buses today', e));
      import('./wardrobe.js').then(({createWardrobe}) => createWardrobe(life, host)).catch(e => console.warn('Shops shut today', e));
      import('./barber.js').then(({createBarber}) => createBarber(life, host)).catch(e => console.warn('The barber is out', e));
      import('./journey.js').then(({createJourney}) => { life.journey = createJourney(life, host); }).catch(e => console.warn('No excursions today', e));
      window.dispatchEvent(new Event('life'));
      district.animate.life = life;
    }).catch(e => console.warn('A quiet city today', e));
  }
  function interact() {
    if (state.ridingTrain || activeLift) triggerLift();
    else life?.action();
  }

  const boom = {key: '', length: 0, outside: false, share: 0};
  let jumps = 0;
  function teleportTo(tx, tz, tyaw, tpitch, ty = 0) {
    jumps++; steadyPicture.reset();
    if (afar && Math.abs(tx - afar.x) > 2000) setAfar(null);
    if (Math.hypot(tx - state.x, tz - state.z) > 40 || Math.abs(ty - state.y) > 12) {
      veil.jump(afar ? afar.region.name : queryLocationZone(tx, ty, tz)?.name ?? districtName(Math.floor(tx / CELL), Math.floor(tz / CELL)));
      sunlight.settle();
    }
    state.x = tx;
    state.y = ty;
    state.z = tz;
    state.vy = 0;
    velX = 0;
    velZ = 0;
    state.liftTargetY = null;
    state.ridingTrain = null;
    life?.leave();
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
    if (!activeLift) return;
    if (activeLift.inside) chooseFloor(nextStop(activeLift.car));
    else callLift();
  }
  // Landing button: brings the car here, or reopens it when it is waiting.
  function callLift() {
    const {car, stop} = activeLift;
    if (car.goal !== null && car.goal !== stop) return;
    sound.unlock();
    sound.tone(660, 0.12, 'sine', 880);
    sendCar(car, stop);
  }
  function chooseFloor(stop) {
    const car = activeLift?.inside && activeLift.car;
    if (!car || car.goal !== null || !car.lift.stops[stop]) return;
    sound.unlock();
    sound.tone(520, 0.10, 'sine', 700);
    sendCar(car, stop);
  }
  // The name of the place beside the map; on arriving in a new one, once across the picture.
  const SIGHTS = /^(akarenga|clock|taisho|tv_|brewery|jr_sky)/, GREAT = /^(mall_|marukita|store)/;
  let plateNow = '', arriving = null, arrived = -1e9;
  const greeted = new Map();
  const parts = name => { const [first, ...rest] = name.split(/・(?=.{3})/); return [first, rest.join('・')].filter(Boolean); };
  function writePlate(name, line, floor, kind, zone) {
    $('plate').dataset.kind = kind;
    $('zone').replaceChildren(...parts(name).map(part => Object.assign(document.createElement('span'), {style: 'display:block', textContent: part})));
    $('pos').textContent = line;
    $('floor').hidden = !floor; $('floor').textContent = floor;
    arriving = kind === 'ride' || kind === 'shop' && !GREAT.test(zone) ? null : {name, line: [line, floor].filter(Boolean).join('　'), at: performance.now()};
  }
  function greet(now) {
    const box = $('arrive');
    if (!box.hidden && (now - arrived > 3700 || life?.busy)) box.hidden = true;
    if (!arriving || now - arriving.at < 700 || now - arrived < 8000) return;
    if (now - (greeted.get(arriving.name) ?? -1e9) < 240000) { arriving = null; return; }
    if (life?.busy || portrait || !$('menu').hidden || life?.ui.telling) return;
    box.firstElementChild.textContent = parts(arriving.name).join(' '); box.lastElementChild.textContent = arriving.line;
    greeted.set(arriving.name, arrived = now); arriving = null; box.hidden = false;
  }
  /** What the button does here, or the words that ask to wait. */
  let prompted = '';
  function prompt(text, waiting = false) {
    const box = $('enter'); if (!box) return;
    if (box.hidden !== !text) box.hidden = !text;
    if (text && prompted !== text) { box.innerHTML = `<i>${icon(waiting ? 'clock' : glyphFor(text))}</i>`; box.append(text); }
    prompted = text;
    if (box.hasAttribute('data-wait') !== waiting) box.toggleAttribute('data-wait', waiting);
  }
  // The operating panel shows only while the visitor stands inside a car.
  let panelKey = '';
  function showFloorPanel() {
    const panel = $('floors');
    if (!panel) return;
    const car = activeLift?.inside ? activeLift.car : null;
    const key = car ? [car.lift.id, car.goal, car.stop].join() : '';
    if (key === panelKey) return;
    panelKey = key;
    panel.hidden = !car;
    if (!car) return;
    panel.replaceChildren(...[...car.lift.stops.entries()].reverse().map(([k, stop]) => {
      const b = document.createElement('button'), tag = document.createElement('b'), label = document.createElement('span');
      tag.textContent = stop.tag; label.textContent = stop.label;
      b.append(tag, label);
      b.dataset.stop = k;
      b.setAttribute('aria-pressed', String(car.goal === k));
      b.classList.toggle('here', car.goal === null && car.stop === k);
      b.disabled = car.goal !== null && car.goal !== k;
      b.onclick = () => chooseFloor(k);
      return b;
    }));
  }

  const radar = ($('radar') && $('blueprint'))
    ? new CityRadar($('radar'), $('blueprint'), (...at) => warpTo(...at))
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
    drawLandmarks.reset();
    signBoards.update(stationCfg, trainFleet.status, true);
    radar?.setStationConfig(stationCfg);
    radar?.setLiveTrains(trainFleet.trains);
    debugInspector.rebuildCatalog();
    lastKey = '';
    const ci = eastCell(state.x - CELL / 2), cj = southCell(state.z - CELL / 2);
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
          if ($('edMsg')) $('edMsg').textContent = '設計図を反映しました';
        } catch (err) {
          if ($('edMsg')) $('edMsg').textContent = 'JSONの書きまちがい: ' + err.message;
        }
      };
    }
    if ($('edReset')) {
      $('edReset').onclick = () => {
        applyStationConfig(resetStationConfig());
        if ($('edMsg')) $('edMsg').textContent = '初めの構成に戻しました';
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
  if ($('enter')) $('enter').onclick = interact;

  function resize() {
    stale = 2;
    const budget = light ? 300000 : quality === 2 ? 1650000 : thrift ? 560000 : 860000;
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
      // Setting the size empties the canvas, even when it stays the same.
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      target.setSize(w, h);
    }
    // Each picture reads the depth of the other one. three.js gives a depth texture its new
    // size only when it is drawn to; read before that, it would come back in the old size,
    // never fit its picture again, and every second frame would stay black.
    const {width, height} = target;
    for (const p of pictures) {
      p.setSize(width, height);
      const {image} = p.depthTexture;
      if (image.width !== width || image.height !== height) { image.width = width; image.height = height; p.depthTexture.dispose(); p.depthTexture.needsUpdate = true; }
    }
    steadyPicture.resize(width, height);
    occlusion.resize(target.width, target.height); bloom.resize(target.width, target.height);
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
    $('quality').lastChild.textContent = ['自動' + (l ? '（軽め）' : ''), '軽い', '高画質'][quality];
    lastKey = '';
  }

  $('quality').onclick = () => {
    sound.unlock();
    quality = (quality + 1) % 3;
    thrift = false; slow = 0;
    detail(quality === 1);
    sound.tone(520, 0.07, 'sine', 640);
  };

  $('view').onclick = () => {
    sound.unlock();
    setPortrait(false);
    third = !third;
    $('view').lastChild.textContent = third ? '三人称' : '一人称';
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

  /** The knob, and the lit arc of the ring towards which it is pushed. */
  function push(x, y) {
    const pad = $('pad'), far = Math.hypot(x, y);
    pad.firstChild.style.transform = far ? `translate(${x * 32}px,${y * 32}px)` : '';
    pad.style.setProperty('--push', far > .2 ? far.toFixed(2) : 0); if (far > .2) pad.style.setProperty('--way', Math.round(Math.atan2(x, -y) * 180 / Math.PI) + 'deg');
  }
  function resetInput() {
    keys.clear();
    run = false;
    jumpQueued = false;
    stick = look = null;
    dx = dy = 0;
    velX = velZ = 0;
    push(0, 0);
    $('run').classList.remove('active');
  }

  /** A full page lies over the last picture of the street, which then need not be drawn. */
  function page(name) {
    if (name && !document.body.dataset.page) {
      const small = $('blur'), wide = 192; stale = Math.max(stale, 1); render();
      small.width = wide; small.height = Math.max(1, Math.round(wide * innerHeight / innerWidth));
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height); // In the same breath, while the picture is still there.
    }
    if (name) document.body.dataset.page = name; else delete document.body.dataset.page;
  }
  function menu(open) {
    resetInput();
    if (open && paused) $('pause').click();
    if (open) pocket(false);
    if (open === $('atlas').hidden) page(open ? 'map' : null);
    $('atlas').hidden = !open;
    if(open){$('atlas').scrollTop=0;atlasPlace();}
    if (open && $('stationEditor')) $('stationEditor').hidden = true;
    if (open && debugInspector.enabled) debugInspector.setEnabled(false);
  }

  const openBook = name => { sound.unlock(); if (portrait) setPortrait(false); pocket(false); life?.openBook(name); };
  for (const b of document.querySelectorAll('[data-page]')) if (b !== document.body) b.onclick = () => openBook(b.dataset.page);
  $('bookQuick').onclick = () => openBook(); $('selfQuick').onclick = () => { sound.unlock(); setPortrait(true); }; $('menuShut').onclick = () => pocket(false);
  $('map').onclick = () => { sound.unlock(); sound.tone(490, 0.08, 'sine', 660); menu(true); };
  $('back').onclick = () => menu(false);
  $('pause').onclick = () => {
    paused = !paused;
    resetInput();
    $('pause').lastChild.textContent = paused ? '中' : 'する';
    pocket(false);
  };
  // One button holds the rest; it also leads back out of a pause and of the look at oneself.
  let pose = null;
  function pocket(open) {
    $('menu').hidden = !open; document.body.toggleAttribute('data-menu', open);
    pose = open ? life?.pose?.() ?? null : null; if (open) purseLine();
    const word = paused ? '再開する' : portrait ? 'もどる' : '', b = $('menuBtn');
    b.setAttribute('aria-expanded', String(open)); b.lastElementChild.textContent = word || 'メニュー';
    b.toggleAttribute('data-word', Boolean(word)); b.firstElementChild.outerHTML = icon(paused ? 'play' : portrait ? 'back' : 'menu');
  }
  function purseLine() {
    const d = life?.purse.data; $('purse').hidden = !d; if (!d) return;
    $('purse').innerHTML = [['おさいふ', '¥' + d.money.toLocaleString('ja-JP'), 'cash'], ['歩いた距離', (d.walked / 1000).toFixed(1) + ' km', ''], ['駅スタンプ', Object.keys(d.stamps).length + ' / 12', '']].map(([a, b, c]) => `<span>${a}<b class="${c}">${b}</b></span>`).join('');
  }
  $('menuBtn').onclick = () => {
    sound.unlock(); resetInput();
    if (!$('menu').hidden) pocket(false);
    else if (paused) $('pause').click();
    else if (portrait) setPortrait(false);
    else { pocket(true); sound.tone(490, .06, 'sine', 560); }
  };
  canvas.addEventListener('pointerdown', () => { if (!$('menu').hidden) pocket(false); });

  // The index of the map: the same mark as on the sheet, the name, a word about it.
  const card = (box, sp, kind, title, go) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="mark${kind}">${sp.mark || markOf(sp.id)}</span><strong>${title}</strong><small>${sp.sub}</small>`;
    b.onclick = go; box.append(b); return b;
  };
  const warpTo = (x, z, yaw, pitch, y = 0) => { const at = roomAt(x, y ?? 0, z); teleportTo(at.x, at.z, yaw, pitch, y ?? 0); };
  const jump = sp => () => warpTo(sp.x, sp.z, sp.yaw, sp.pitch, sp.y || 0);
  for (const p of PLACES) card($('spots'), p, '', p.name, jump(p));
  if ($('lifeSpots')) for (const sp of LIFE_SPOTS) card($('lifeSpots'), sp, ' in', sp.short, jump(sp));
  if ($('stops')) for (const sp of stopSpots()) card($('stops'), sp, '', sp.short, jump(sp));
  /** Out of town the atlas lists, and draws, the town one is in. */
  function atlasPlace() {
    if (!$('away')) return;
    const town = afar?.region.station?.gate ? afar : null;
    $('home').hidden = $('express').hidden = Boolean(town); $('away').hidden = !town;
    $('atlasTitle').textContent = town ? `${town.region.name}の町の地図` : 'ネオ札幌都市図';
    if (!town) { radar?.setTown(null); return; }
    const {sights, shops} = townSpots(town, {...life?.env?.(), night: timeIdx === 0, season: seasonIdx});
    $('townSights').replaceChildren(); $('townShops').replaceChildren();
    card($('townSights'), {mark: '特', sub: '特急でネオ札幌駅へ'}, ' in', '札幌へ帰る', () => { menu(false); life.run(() => life.journey.goHome()); });
    for (const sp of sights) card($('townSights'), sp, '', sp.short, jump(sp));
    for (const sp of shops) card($('townShops'), sp, ' in', sp.short, jump(sp));
    radar?.setTown({world: town, spots: [...sights, ...shops]});
  }

  if ($('interiors')) for (const sp of OPEN_INTERIOR_SPOTS) card($('interiors'), sp, ' in', sp.short, jump(sp));

  addEventListener('keydown', e => {
    sound.unlock();
    if (life?.key(e)) return;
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
    if (e.code === 'KeyE' && !e.repeat && $('atlas').hidden) interact();
    if (/^(Digit|Numpad)[1-9]$/.test(e.code) && !e.repeat && activeLift?.inside) chooseFloor(Number(e.code.at(-1)) - 1);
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

  $('hint').innerHTML = (navigator.maxTouchPoints ? [['左', '歩く'], ['右', '見まわす']] : [['W A S D', '歩く'], ['Shift', '走る'], ['ドラッグ', '見まわす'], ['Space', 'とぶ'], ['E', '話す・使う']]).map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
  setTimeout(() => $('hint').classList.add('read'), 26000);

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
      push(dx, dy);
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
    if (e.pointerId === stick?.pointerId) { stick = null; push(dx = 0, dy = 0); }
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
    if (state.ridingTrain || zone?.isIndoors || life?.rides?.aboard) return false;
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
    signBoards.update(trainFleet.board, trainFleet.status, false);

    if (!$('atlas').hidden) {
      const aboard = life?.rides?.aboard;
      tramLoop.update(dt, aboard ? null : state); life?.rides?.advance(dt, null); if (aboard) life.rides.carry(0, 0, dt);
      radar?.update(dt, state.x, state.y, state.z, timeIdx === 1, seasonIdx);
      return;
    }

    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    let u = dx + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
    let v = dy + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
    const wish = Math.hypot(u, v);
    if (life?.busy || life?.seated) { u = v = 0; jumpQueued = false; }
    if (portrait && (u || v || state.ridingTrain || jumpQueued)) setPortrait(false);
    if (pose && (u || v)) pocket(false);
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
    const oldX = state.x, oldZ = state.z, aboard = life?.rides?.aboard ?? null;
    let speed;
    if (aboard) {
      // On a bus or a tram the vehicle moves first; the visitor walks inside it.
      stepLifts(dt, []); tramLoop.update(dt, null); life.rides.advance(dt, null);
      speed = life.rides.carry(mx, mz, dt);
    } else {
      stepLifts(dt, [state]);
      stepOpenWorldPlayer(state, mx, mz, dt, jumpQueued, blocked);
      tramLoop.update(dt,state); life?.rides?.advance(dt, state);
      trainFleet.resolveBoarding(state);
      speed = Math.hypot(state.x-oldX,state.z-oldZ)/dt;
      if (speed > .02) {
        const turn = Math.atan2(oldX-state.x,oldZ-state.z) - facing;
        facing += Math.atan2(Math.sin(turn),Math.cos(turn)) * (1-Math.exp(-15*dt));
      }
    }
    district.animate(dt,speed,Math.abs(state.vy)<.05);
    if (!aboard) { footlights.step(dt, state); lidWalk.step(state); }
    if (snow.depth.value) snow.update(dt,outdoors(queryLocationZone(state.x,state.y,state.z)),state,oldX,oldZ);
    jumpQueued = false;

    activeLift = findNearbyLift(state.x, state.y, state.z);
    if (state.ridingTrain) prompt('ホームへ戻る');
    else if (activeLift && !activeLift.inside) {
      const {car, stop} = activeLift, here = car.goal === null && car.stop === stop;
      if (here && car.door > .8) prompt('');
      else if (car.goal !== null) prompt(car.goal === stop ? 'まいります　おまちください' : '移動中です　おまちください', true);
      else prompt(here ? '扉を開ける' : `${car.lift.name}を呼ぶ`);
    } else prompt('');
    showFloorPanel();
    if (activeLift?.inside && activeLift.car.chime !== lastChime) {
      if (lastChime !== null) { sound.tone(784, 0.35, 'sine', 784); setTimeout(() => sound.tone(622, 0.5, 'sine', 622), 260); }
      lastChime = activeLift.car.chime;
    } else if (!activeLift?.inside) lastChime = null;

    life?.update(dt, life.seated ? wish : speed);
    if (life?.target && !activeLift && !state.ridingTrain) prompt(life.target.label);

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
    if (document.body.dataset.page === 'book') return;
    if (!$('atlas').hidden) {
      radar?.drawAtlas(state.x, state.y, state.z, yaw, simTime);
      return;
    }
    if (paused && !stale) return;
    if (stale) stale--;

    if (portrait && !portraitBuffer && player.userData.avatarReady) {
      const samples = Math.min(renderer.capabilities.maxSamples, 4);
      portraitBuffer = new T.WebGLRenderTarget(1, 1, {samples});
      subject.value = portraitBuffer.texture;
      player.traverse(o => o.layers.enable(1));
      scene.traverse(o => { if (o.isLight) o.layers.enable(1); });
      resize();
    }
    if (!portrait && !quality && !light) {
      // Loading and the first look at a place are slow on any machine. Only a
      // steady shortfall counts: first fewer pixels, then the plain picture.
      slow = veil.settling(now) || now < quietFrom ? 0 : frameMs > 38 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 50) { slow = 0; if (thrift) detail(true); else { thrift = true; resize(); } }
    }

    const ci = eastCell(state.x - CELL / 2), cj = southCell(state.z - CELL / 2);
    rebuild(ci, cj);

    const locZone = queryLocationZone(state.x, state.y, state.z);
    const tm = hour();
    const isUnderground = !afar && state.y < -1.5 && !inCanal(state.x, state.z);

    // Smooth atmospheric fog adaptation for underground Chikaho & high-altitude sky-decks
    const fogScale = afar ? afar.region.clear ?? .25 : isUnderground ? 0.52 : (state.y > 50 ? 0.62 : 1.0);
    scene.fog.density = tm.fogDensity * fogScale;
    groundUniforms.uFogDens.value = tm.fogDensity * fogScale;
    ground.visible = !afar && (!isUnderground || state.y > -5.9);
    ground.position.set(state.x, 0, state.z);

    player.position.set(state.x, state.y, state.z);
    player.rotation.y = facing;
    groundUniforms.uWalker.value.copy(player.position);
    footlights.draw(simTime, state, trams);

    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    // Use the rider's eyes inside a carriage so the camera stays behind the glass.
    const aboard = life?.rides?.aboard ?? null;
    const baseBoom = aboard ? .95 + .75 * thirdZoom : locZone ? (1.65 + 1.65 * thirdZoom) : (1.85 + 2.35 * thirdZoom);
    let dist = third && !state.ridingTrain ? baseBoom : 0;
    const orbitPitch = clamp(pitch - 0.20, -0.78, 0.64);
    const cosPitch = dist > 0 ? Math.cos(orbitPitch) : 1;
    // Sweep along the horizontal boom projection so the camera never clips through walls or storefronts.
    const horizTarget = dist * cosPitch;
    const open = d => { const u = state.x + sn * d, w = state.z + cs * d; return aboard ? life.rides.inside(u, w) : isClearHorizontal(u, state.y, w, .22) && !blocked(u, state.y, w, .22); };
    let safeHoriz = horizTarget;
    for (let d = .18; d <= horizTarget + .001; d += .18) if (!open(d)) {
      // Find the wall itself: whole steps of the sweep would make the camera hop.
      let near = d - .18, far = d;
      for (let k = 0; k < 5; k++) { const m = (near + far) / 2; if (open(m)) near = m; else far = m; }
      safeHoriz = near;
      break;
    }
    if (horizTarget > 1e-4) dist *= safeHoriz / horizTarget;
    // The boom gives way to a wall at once (the sweep keeps 22 cm clear, of which it may use 15)
    // and glides back out. The step into the visitor's own eyes is a short move with a margin
    // between the two limits, so a wall alongside cannot flip the view.
    const viewKey = `${third}|${!!state.ridingTrain}|${portrait}|${jumps}`, wait = Math.min(.1, frameMs / 1000);
    if (viewKey !== boom.key) { boom.key = viewKey; boom.length = dist; boom.outside = dist > .95; boom.share = +boom.outside; }
    boom.length = Math.min(boom.length, dist + .15);
    boom.length += (dist - boom.length) * (1 - Math.exp(-wait * (dist < boom.length ? 24 : 5)));
    boom.outside = boom.length > (boom.outside ? .72 : 1.2);
    boom.share = clamp(boom.share + (boom.outside ? wait : -wait) / .2, 0, 1);
    const share = boom.share * boom.share * (3 - 2 * boom.share);
    dist = boom.length;
    fx.portrait.value = portrait;
    let fov = portrait ? 30 : 70 - 14 * share;

    // True 1:1 human eye height = 1.72m above floor in first-person!
    camera.position.set(state.x, state.y + (life?.eye ?? 1.72), state.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (share > 0) {
      const eyes = camera.position.clone(), gaze = camera.quaternion.clone();
      // True spherical orbit camera round the visitor's shoulders: looking up or down always keeps the figure in the picture.
      const reach = Math.max(.4, dist), focusY = state.y + 1.38;
      const camHoriz = reach * Math.cos(orbitPitch);
      const rawCamY = focusY - reach * Math.sin(orbitPitch);
      const camY = Math.max(state.y + 0.28, rawCamY);
      const lookY = focusY + 0.24 * Math.max(0, orbitPitch) + Math.max(0, (state.y + 0.28) - rawCamY) * 0.45;
      camera.position.set(state.x + sn * camHoriz, camY, state.z + cs * camHoriz);
      camera.lookAt(state.x, lookY, state.z);
      if (share < 1) { camera.position.lerpVectors(eyes, camera.position, share); camera.quaternion.slerpQuaternions(gaze, camera.quaternion.clone(), share); }
    }
    player.visible = portrait || share > 0 && Math.hypot(camera.position.x - state.x, camera.position.y - state.y - 1.5, camera.position.z - state.z) > .62;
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
    // A chosen view, as in a film: beside the vending machine, across a counter.
    const shot = portrait ? null : life?.shot ?? (aboard || state.ridingTrain ? null : pose);
    if (shot) scenes.last = shot; else if (scenes.last?.leap) scenes.k = 0;
    scenes.k = clamp(scenes.k + (shot ? wait : -wait) / .42, 0, 1);
    if (scenes.k > 0 && scenes.last) {
      const k = scenes.k * scenes.k * (3 - 2 * scenes.k), v = scenes.last;
      v.live?.(wait); scenes.a.set(...v.from); scenes.b.set(...v.to);
      if (!shot || v.cut !== true) { scenes.from.lerpVectors(camera.position, scenes.a, k); } else { scenes.k = 1; scenes.from.copy(scenes.a); }
      scenes.quat.setFromRotationMatrix(scenes.gaze.lookAt(scenes.a, scenes.b, camera.up));
      let lens = v.fov * Math.max(1, .8 / camera.aspect);
      const clear = frameClear(shot, v, lens, wait);
      if (clear > 0) { scenes.quat.slerp(framing.quat, clear); lens += (framing.fov - lens) * clear; }
      camera.quaternion.slerp(scenes.quat, scenes.k === 1 ? 1 : k); camera.position.copy(scenes.from);
      fov += (lens - fov) * (scenes.k === 1 ? 1 : k); player.visible = !v.own;
    } else framing.k = 0;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld();
    sunNow.set(...tm.sunDir).normalize();
    figureWeather(T, {sun: sunNow, night: timeIdx === 0, indoor: Boolean(locZone?.isIndoors || isUnderground || aboard || state.ridingTrain), portrait}, wait);
    life?.draw(wait, light);
    signBoards.group.visible = expresses.draw(camera, {night: timeIdx === 0, light, time: simTime, sky: timeIdx === 0 ? 0x0a1230 : 0x6f9fd0, horizon: timeIdx === 0 ? 0x2a3a66 : 0xdfe8ee, away: Boolean(afar), open: lifeAsked});
    if (afar) afar.draw({x: state.x, y: state.y, z: state.z, time: simTime, night: timeIdx === 0, winter: seasonIdx === 0, season: seasonIdx, light, fog: scene.fog.color, fogDensity: scene.fog.density, sun: sunNow,
      view: {x: camera.position.x, z: camera.position.z, yaw: Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]), half: Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)}}, Math.min(.1, frameMs / 1000));
    drawLandmarks(state,simTime,timeIdx,seasonIdx,light,camera);
    terminal.draw(getOpenWorld().terminal,state,light);
    district.draw(state,light,seasonIdx===0,timeIdx===0,simTime);
    sky.update(camera, state, simTime, isUnderground, Boolean(afar));
    sunlight.update(state, isUnderground || !!locZone?.isIndoors && !locZone.glazed && state.y < 90, light, now / 1000, timeIdx === 0 && !afar);
    // While the sun draws its shadows, or a mirror its picture, whatever stands behind the viewer counts as well.
    view.look(camera, renderer.shadowMap.needsUpdate || reflected);
    flora.draw(view); lists.draw(); lawn(seasonIdx, simTime, !afar && !light && !isUnderground && camera.position.y < 30, view);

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

    const here = [Math.floor(state.x / CELL), Math.floor(state.z / CELL)];
    const crossing = !locZone && Math.abs(state.x)<120 && Math.abs(state.z-360)<=18;
    const height = Math.abs(state.y) > .6 ? `${state.y > 0 ? '+' : ''}${Math.round(state.y)}m` : '', street = crossing ? '南4条通' : gridAddress(...here);
    // [name, small line, storey, kind of plate]
    const sign = afar && locZone?.id === 'express' ? [locZone.name.replace('車内', ''), `${locZone.town}ゆき`, '', 'ride']
      : afar ? [locZone?.name ?? afar.region.name, locZone ? afar.region.name : afar.region.label.replace(`${afar.region.name}・`, ''), '', 'sight']
      : state.ridingTrain ? [state.ridingTrain.name, `${state.ridingTrain.speedKmh} km/h　${state.ridingTrain.dest}ゆき`, '', 'ride']
      : aboard ? [life.rides.label.replace(/^乗車中: /, ''), life.rides.detail, '', 'ride']
      : !locZone ? [crossing ? 'すすきの・交差点' : districtName(...here), street, height, state.y < -2 ? 'under' : 'street']
      : locZone.id === 'station_platform' ? [stationCfg.stationTitleJa, 'ホーム', '3F', 'station']
      : locZone.id === 'station_concourse' ? [stationCfg.stationTitleJa, '構内', '1F', 'station']
      : locZone.id === 'station_mezzanine' ? [stationCfg.stationTitleJa, '乗換コンコース', '2F', 'station']
      : locZone.id.startsWith('mall_') ? [stationCfg.mallName, street, locZone.floorTag, 'shop']
      : [locZone.name, street, locZone.floorTag, locZone.isUnderground ? 'under' : SIGHTS.test(locZone.id) ? 'sight' : 'shop'];
    const written = sign.join('|');
    if (written !== plateNow) { plateNow = written; writePlate(...sign, locZone?.id ?? ''); }
    greet(now);

    if (!portraitBuffer) {
      groundUniforms.uPrev.value = steadyPicture.texture; groundUniforms.uPrevDepth.value = target.depthTexture;
      // Right after a jump or a change of size there is no earlier picture: every ray misses it and sees the sky.
      if (steadyPicture.ready) mirrored.copy(lastView); else mirrored.multiplyScalar(0);
      target = pictures[target === pictures[0] ? 1 : 0];
      fx.depth.value = target.depthTexture;
      back.copy(lastView);
      lastView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
      back.multiply(new T.Matrix4().copy(lastView).invert());
    }
    if (portraitBuffer) {
      fx.img.value = target.texture; steadyPicture.reset(); mirrored.multiplyScalar(0);
      district.animate.look(renderer, camera); life?.people.look(renderer, camera);
      drawPortrait();
    } else {
      district.animate.rest(); reflected = Boolean(mirrors.draw(camera, {light})); district.animate.look(renderer, camera); life?.people.look(renderer, camera);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      steadyPicture.render(renderer, target, back, light); fx.img.value = steadyPicture.texture;
      if (!light) { occlusion.render(renderer, target); bloom.render(renderer, steadyPicture.output, timeIdx === 0); }
      renderer.setRenderTarget(null);
      renderer.render(post, flat);
    }

    if (afar) radar?.drawAway(afar, state.x, state.z, yaw); else radar?.drawMini(state.x, state.y, state.z, yaw);
    veil.drawn(now, frameMs);
    if (!lifeAsked && !veil.covering) bringLife();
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
    $('view').lastChild.textContent='一人称';
  }
  const startView = query.get('camera');
  if (startView === 'portrait' || startView === 'full') {
    setPortrait(true);
    if (startView === 'full') {
      orbit = 0;
      zoom = 1;
    }
  }
  // Timing this machine: from the notebook, or straight away with ?bench in the address.
  let bench = null;
  function runBench(seconds) {
    return import('./bench.js').then(({createBench}) => (bench ??= createBench({
      spots: spotsById, renderer, veil,
      teleport: s => teleportTo(s.x, s.z, s.yaw, s.pitch, s.y),
      look(a) { yaw = facing = a; },
      mode: () => ['自動' + (light ? '→軽量' : thrift ? '→画素を節約' : ''), '軽量', '高画質'][quality],
      prepare() {
        const was = {x: state.x, y: state.y, z: state.z, yaw, pitch};
        life?.ui.shut(); menu(false); setPortrait(false); resetInput(); if (paused) $('pause').click();
        return () => teleportTo(was.x, was.z, was.yaw, was.pitch, was.y);
      }
    })).run(seconds)).catch(e => console.warn('No stopwatch today', e));
  }
  if (query.has('bench')) window.addEventListener('life', () => setTimeout(() => runBench(+query.get('bench') || undefined), 1500), {once: true});
  onModel(() => { quietFrom = performance.now() + 1200; });
  const gameLoop = new FrameLoop(dt => { if (!veil.covering) update(dt); }, () => { if (!veil.hold(performance.now())) render(); });
  gameLoop.start();
}

// Sapporo 2091 3D Debug Mode & All-Areas Object Intent / Issue Inspector
// Inspectable objects include landmarks, station facilities, rideable trains,
// streetcars, sidewalk Chikaho portals, procedural buildings, parks/canals, and horizon peaks.
import {stationFixtures} from './district.js';
import {clamp} from './engine.js';
import {CELL, HALF_GRID, getCell} from './map.js';
import {LIFTS, getOpenWorld} from './interiors.js';
import {TRACK_Z, CAR_WIDTH, CAR_HEIGHT, TRAIN_FLOOR_Y} from './station.js';

export const DEBUG_STORAGE_KEY = 'whiteout2091.debug.v1';

function loadSavedDebugData() {
  try {
    const raw = localStorage.getItem(DEBUG_STORAGE_KEY);
    if (!raw) return {overrides: {}, customPins: []};
    const parsed = JSON.parse(raw);
    return {
      overrides: (parsed && typeof parsed.overrides === 'object' && parsed.overrides) ? parsed.overrides : {},
      customPins: Array.isArray(parsed?.customPins) ? parsed.customPins : []
    };
  } catch (_) {
    return {overrides: {}, customPins: []};
  }
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Ray vs AABB intersection distance (returns t >= 0 or Infinity)
function intersectRayAABB(ox, oy, oz, dx, dy, dz, item) {
  const hw = Math.max(0.6, item.w * 0.5);
  const hh = Math.max(0.6, item.h * 0.5);
  const hd = Math.max(0.6, item.d * 0.5);
  const minX = item.x - hw, maxX = item.x + hw;
  const minY = item.y - hh, maxY = item.y + hh;
  const minZ = item.z - hd, maxZ = item.z + hd;

  const invX = Math.abs(dx) > 1e-7 ? 1 / dx : 1e7;
  const invY = Math.abs(dy) > 1e-7 ? 1 / dy : 1e7;
  const invZ = Math.abs(dz) > 1e-7 ? 1 / dz : 1e7;

  const t1 = (minX - ox) * invX, t2 = (maxX - ox) * invX;
  const t3 = (minY - oy) * invY, t4 = (maxY - oy) * invY;
  const t5 = (minZ - oz) * invZ, t6 = (maxZ - oz) * invZ;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
  if (tmax < 0 || tmin > tmax) return Infinity;
  return tmin >= 0 ? tmin : tmax * 0.25;
}

export class DebugInspector {
  constructor({T, scene, camera, canvas, onTeleport}) {
    this.T = T;
    this.scene = scene;
    this.camera = camera;
    this.canvas = canvas;
    this.onTeleport = onTeleport;

    this.enabled = false;
    this.showPins = true;
    this.showBounds = true;

    this.saved = loadSavedDebugData();
    this.catalog = [];
    this.byId = new Map();
    this.dynamicItems = [];
    this.areas = [];
    this.areaCounts = new Map();
    this.selectedId = null;

    this.trainFleet = null;
    this.trams = null;
    this.playerState = {x: 0, y: 0, z: 0, yaw: 0};

    // 3D wireframe bounding-box + vertical beacon group
    this.highlightGroup = new T.Group();
    this.highlightGroup.visible = false;

    const unitBox = new T.BoxGeometry(1, 1, 1);
    const edges = new T.EdgesGeometry(unitBox);
    this.wireMat = new T.LineBasicMaterial({color: 0x3ef8ff, transparent: true, opacity: 0.95, depthTest: false});
    this.wireMesh = new T.LineSegments(edges, this.wireMat);
    this.wireMesh.renderOrder = 20;

    this.fillMat = new T.MeshBasicMaterial({
      color: 0x3ef8ff,
      transparent: true,
      opacity: 0.10,
      depthWrite: false,
      side: T.DoubleSide
    });
    this.fillMesh = new T.Mesh(unitBox, this.fillMat);
    this.fillMesh.renderOrder = 18;

    const beaconGeo = new T.BufferGeometry().setFromPoints([
      new T.Vector3(0, 0, 0),
      new T.Vector3(0, 1, 0)
    ]);
    this.beaconMat = new T.LineBasicMaterial({color: 0xff4593, transparent: true, opacity: 0.85, depthTest: false});
    this.beaconLine = new T.Line(beaconGeo, this.beaconMat);
    this.beaconLine.renderOrder = 19;

    this.highlightGroup.add(this.fillMesh, this.wireMesh, this.beaconLine);
    this.scene.add(this.highlightGroup);

    this._projVec = new T.Vector3();
    this._rayDir = new T.Vector3();
    this._viewDir = new T.Vector3();
    this.hit = null;
    this.pins = new Map();
    this.walkIssues = false;
    this.expanded = null;

    this._bindDom();
    this.rebuildCatalog();
  }

  setDynamicRefs({trainFleet, trams}) {
    this.trainFleet = trainFleet || null;
    this.trams = trams || null;
  }

  _bindDom() {
    this.issuesEl = document.getElementById('issuesBtn');
    this.issuesEl?.addEventListener('click', () => {
      this.setWalkIssues(!this.walkIssues);
      if (this.enabled) this.setEnabled(false);
    });
    document.getElementById('dbgWalk')?.addEventListener('click', () => {
      this.setWalkIssues(true);
      this.setEnabled(false);
      this.expanded = this.selectedId;
      this.reading = this.selectedId;
    });
    this.btnEl = document.getElementById('debugBtn');
    this.overlayEl = document.getElementById('debugOverlay');
    this.panelEl = document.getElementById('debugPanel');
    this.statsEl = document.getElementById('dbgStats');
    this.areaSelectEl = document.getElementById('dbgAreaSelect');
    this.searchEl = document.getElementById('dbgSearch');
    this.listEl = document.getElementById('dbgList');

    this.selBadgeEl = document.getElementById('dbgSelBadge');
    this.selMetaEl = document.getElementById('dbgSelMeta');
    this.titleInputEl = document.getElementById('dbgTitleInput');
    this.statusSelectEl = document.getElementById('dbgStatusSelect');
    this.intentInputEl = document.getElementById('dbgIntentInput');
    this.issueInputEl = document.getElementById('dbgIssueInput');
    this.toastEl = document.getElementById('dbgToast');

    if (this.panelEl) {
      for (const ev of ['keydown', 'keyup', 'keypress']) {
        this.panelEl.addEventListener(ev, e => e.stopPropagation());
      }
    }

    document.getElementById('dbgCloseBtn')?.addEventListener('click', () => this.setEnabled(false));

    document.getElementById('dbgTogglePins')?.addEventListener('change', e => {
      this.showPins = e.target.checked;
      this._syncOverlay();
    });
    document.getElementById('dbgToggleBounds')?.addEventListener('change', e => {
      this.showBounds = e.target.checked;
      this._syncHighlight();
    });

    document.getElementById('dbgSaveBtn')?.addEventListener('click', () => this.saveCurrentEdit());
    document.getElementById('dbgResetBtn')?.addEventListener('click', () => this.resetCurrentEdit());
    document.getElementById('dbgJumpBtn')?.addEventListener('click', () => this.teleportToSelected());
    document.getElementById('dbgAddPinBtn')?.addEventListener('click', () => this.addCustomPinAtPlayer());
    document.getElementById('dbgExportBtn')?.addEventListener('click', () => this.exportCommentsJson());

    this.areaSelectEl?.addEventListener('change', () => this.renderAuditList());
    this.searchEl?.addEventListener('input', () => this.renderAuditList());

    this.overlayEl?.addEventListener('click', e => {
      const pin = e.target.closest('[data-dbg-id]');
      if (!pin) return;
      e.stopPropagation();
      const id = pin.dataset.dbgId;
      const collapse = this.expanded === id;
      if (!collapse) this.select(id);
      this.expanded = collapse ? null : id;
    });

    this.listEl?.addEventListener('click', e => {
      const jumpBtn = e.target.closest('[data-dbg-jump]');
      if (jumpBtn) {
        e.stopPropagation();
        this.select(jumpBtn.dataset.dbgJump, false);
        this.teleportToSelected();
        return;
      }
      const card = e.target.closest('[data-dbg-card]');
      if (card) {
        this.select(card.dataset.dbgCard, false);
      }
    });
  }

  toggle(force) {
    this.setEnabled(typeof force === 'boolean' ? force : !this.enabled);
  }

  get visiblePins() {
    return this.enabled ? this.showPins : this.walkIssues;
  }

  setWalkIssues(on) {
    this.walkIssues = Boolean(on);
    this.issuesEl?.setAttribute('aria-pressed',String(this.walkIssues));
    if (!on) this.expanded = this.reading = null;
    this._syncOverlay();
  }

  _syncOverlay() {
    if (!this.overlayEl) return;
    this.overlayEl.hidden = !this.visiblePins;
    if (!this.visiblePins) {
      this.overlayEl.replaceChildren();
      this.pins.clear();
    }
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    this.btnEl?.classList.toggle('active', this.enabled);
    if (this.panelEl) this.panelEl.hidden = !this.enabled;
    this._syncOverlay();
    if (this.enabled) {
      if (!this.selectedId || !this.byId.has(this.selectedId)) {
        const nearest = this._findNearestItem(this.playerState.x, this.playerState.y, this.playerState.z);
        if (nearest) this.select(nearest.id, false);
      } else {
        this._populateEditor(this.byId.get(this.selectedId));
      }
      this.renderAuditList();
    }
    this._syncHighlight();
  }

  _applyOverride(item) {
    const ov = this.saved.overrides[item.id];
    if (ov) {
      item.title = ov.title || item.defaultTitle;
      item.intent = ov.intent ?? item.defaultIntent;
      item.issue = ov.issue ?? item.defaultIssue;
      item.status = ov.status || 'edited';
      item.edited = true;
    } else {
      item.title = item.defaultTitle;
      item.intent = item.defaultIntent;
      item.issue = item.defaultIssue;
      item.status = item.defaultStatus;
      item.edited = Boolean(item.isCustom);
    }
    return item;
  }

  _register(raw) {
    if (this.byId.has(raw.id)) return;
    const item = {
      id: raw.id,
      area: raw.area || '札幌駅前通・中央街区',
      category: raw.category || 'building',
      priority: raw.priority ?? 1,
      x: raw.x,
      y: raw.y,
      z: raw.z,
      w: Math.max(0.8, raw.w || 4),
      h: Math.max(0.8, raw.h || 4),
      d: Math.max(0.8, raw.d || 4),
      defaultTitle: raw.title,
      defaultIntent: raw.intent,
      defaultIssue: raw.issue,
      defaultStatus: raw.isCustom && !['issue','ok','documented','edited'].includes(raw.status)
        ? 'issue' : raw.status || 'documented',
      title: raw.title,
      intent: raw.intent,
      issue: raw.issue,
      status: 'documented',
      edited: false,
      isCustom: Boolean(raw.isCustom),
      dynamicKind: raw.dynamicKind || null,
      dynamicIndex: raw.dynamicIndex ?? -1
    };
    this._applyOverride(item);
    this.catalog.push(item);
    this.byId.set(item.id, item);
    if (item.dynamicKind) this.dynamicItems.push(item);
    this.areaCounts.set(item.area, (this.areaCounts.get(item.area) || 0) + 1);
  }

  rebuildCatalog() {
    const prevSelected = this.selectedId;
    this.catalog.length = 0;
    this.byId.clear();
    this.dynamicItems.length = 0;
    this.areaCounts.clear();

    // 1. Open-world architectural facilities, station interior objects, Chikaho & 6 sidewalk portals, heritage landmarks
    const ow = getOpenWorld();
    for (const n of (ow.debugNotes || [])) {
      this._register({
        ...n,
        category: n.id.startsWith('chikaho.') ? 'underground' : n.id.startsWith('station.') ? 'station' : 'landmark',
        priority: 3
      });
    }

    // Use the same pivots and angles as the rendered plaza and its colliders.
    const furniture = {
      Lamp: ['積雪時の路肩表示灯',.52,8.1,4.02,1.78,'赤白の矢羽根で雪に埋もれた車道端を示す。','照明は夜間のみ。軽量設定では発光面だけを描画する。'],
      Vendor: ['ホットドリンク自販機',1.12,1.92,.92,0,'缶の陳列、価格表示、硬貨投入口を備えた冬季仕様。','飲料を購入する操作は未対応。'],
      Shelter: ['南口バス待合所',4.8,3.06,1.86,0,'防風パネル、ベンチ、路線案内と広告を一体化。','時刻表は固定表示。バスの運行は未対応。']
    };
    stationFixtures.forEach(([kind,x,z,angle],index)=>{
      const [title,width,h,depth,offset,intent,issue]=furniture[kind];
      const c=Math.cos(angle),s=Math.sin(angle);
      this._register({
        id:'station.forecourt.'+kind+'.'+index, title:(x<0?'西広場・':'東広場・')+title,
        area:'ネオ札幌超電導駅', category:'facility', priority:2,
        x:x+s*offset, y:h*.5, z:z+c*offset,
        w:Math.abs(c)*width+Math.abs(s)*depth, h, d:Math.abs(c)*depth+Math.abs(s)*width,
        intent,issue
      });
    });

    // 2. Passenger lifts, one note each
    for (const lift of LIFTS) {
      const spanH = lift.yTop - lift.yBottom + 4.0;
      this._register({
        id: `lift.${lift.id}`,
        title: `${lift.name}（${lift.stops.map(s => s.tag).join('・')}）`,
        area: lift.area,
        category: 'facility',
        priority: 3,
        x: lift.x,
        y: (lift.yBottom + lift.yTop) * 0.5,
        z: lift.z,
        w: lift.r * 2.1,
        h: spanH,
        d: lift.r * 2.1,
        intent: `呼びボタンで籠を呼び、扉が開いてから乗り込み、籠の中の操作盤で行き先を選ぶ。停止階は${lift.stops.map(s => s.label).join('、')}。最高速度は秒速${lift.speed}m。`,
        issue: `籠の中では扉が閉まっている間、外へ出られない。他の乗客は乗ってこない。`
      });
    }

    // 3. Cross-city urban street section note (18m roadway + 2 x 7.5m pedestrian sidewalks)
    this._register({
      id: 'infra.ekimae_street_section',
      title: '札幌駅前通 標準道路断面（車道幅18.0m・4車線＋両側歩道7.5m×2＝計33.0m）',
      area: '札幌駅前通・中央街区',
      category: 'infra',
      priority: 3,
      x: 0,
      y: 0.6,
      z: -240,
      w: 33,
      h: 1.4,
      d: 120,
      intent: '実物の札幌駅前通（幅員36m級）に合わせ、中央18mを4車線＋路面電車軌道のアスファルト車道、その外側左右7.5mずつ（|x|=9.0〜16.5m）を点字誘導ブロック付きの歩行者専用歩道として厳密に分離。地下街チ・カ・ホ出入口6箇所はすべてこの歩道帯上に配置。',
      issue: '問題点: 交差点の信号機サイクルによる歩行者・路面電車の赤信号停止制御は省略しており、市電は電停で停車し、カーブで減速する。'
    });

    // 4. Dynamic 4-track futuristic Maglev/Shinkansen trains (real-time positions updated in update())
    const owStationTrains = [0, 1, 2, 3];
    for (const ti of owStationTrains) {
      this._register({
        id: `transit.train.${ti}`,
        title: `ネオ札幌駅 ${ti + 1}番線 超電導リニア実寸編成（1両24.5m×幅3.38m×高3.75m）`,
        area: 'ネオ札幌超電導駅',
        category: 'transit',
        priority: 3,
        dynamicKind: 'train',
        dynamicIndex: ti,
        x: 0,
        y: TRAIN_FLOOR_Y + (CAR_HEIGHT - .925) * .5,
        z: TRACK_Z[ti],
        w: 150,
        h: CAR_HEIGHT + .925,
        d: CAR_WIDTH + .191,
        intent: `北海道新幹線・超電導リニア標準の1両全長24.5m・車体幅3.38mの等身大スケールで4路線をリアルタイム運行。停車時にホームドアと車両ドア（高さ2.22m）が同期スライドし、そのまま車内座席通路へ乗り込んで車窓から札幌都心を眺められる。駅エディタから編成両数・先頭形状・最高速度を書き換え可能。`,
        issue: `停車列車は駅中心から±1,710m、通過列車は±1,800mで反対側へループする。乗車中も車内の相対位置は保持される。`
      });
    }

    // 5. Dynamic Sapporo Streetcars / Cyber-Trams (three cars, inner and outer loop)
    const tramSpecs = [
      {idx:0,title:'札幌市電2091 環状線 内回り 01',area:'環状線',x:3,z:-420},
      {idx:1,title:'札幌市電2091 環状線 外回り 02',area:'環状線',x:-3,z:300},
      {idx:2,title:'札幌市電2091 環状線 内回り 03',area:'環状線',x:180,z:357}
    ];
    for (const ts of tramSpecs) {
      this._register({
        id: `transit.tram.${ts.idx}`,
        title: ts.title,
        area: ts.area,
        category: 'transit',
        priority: 2,
        dynamicKind: 'tram',
        dynamicIndex: ts.idx,
        x: ts.x,
        y: 1.675,
        z: ts.z,
        w: ts.idx === 2 ? 14.2 : 2.55,
        h: 3.35,
        d: ts.idx === 2 ? 2.55 : 14.2,
        intent: '架空の全10電停。内外回りの複線を3編成が走行。曲線でも車体の向きに合わせて接触を判定し、歩行者を車外へ押し出す。',
        issue: '車内は窓越しの視差表現。市電への乗車は未対応。乗車可能な列車は駅3階に発着。'
      });
    }

    // 6. All grid cells across all 18 districts (-HALF_GRID .. +HALF_GRID): every building, park/canal/forest zone, and landmark sub-prop!
    for (let j = -HALF_GRID; j <= HALF_GRID; j++) {
      for (let i = -HALF_GRID; i <= HALF_GRID; i++) {
        const cell = getCell(i, j);

        if (cell.debugZoneNote) {
          const zn = cell.debugZoneNote;
          this._register({
            id: zn.id,
            title: zn.title,
            area: cell.area,
            category: 'zone',
            priority: Math.abs(i) <= 8 && Math.abs(j) <= 9 ? 2 : 1,
            x: cell.cx,
            y: cell.kind === 'pit' ? -4.0 : 1.2,
            z: cell.cz,
            w: 86,
            h: cell.kind === 'pit' ? 12 : 2.8,
            d: 86,
            intent: zn.intent,
            issue: zn.issue
          });
        }

        for (const b of cell.buildings) {
          const isCurated = !b.id.startsWith('cell.');
          this._register({
            id: b.id,
            title: b.title,
            area: b.area || cell.area,
            category: 'building',
            priority: isCurated ? 3 : 1,
            x: b.x,
            y: (b.y0 || 0) + b.h * 0.5,
            z: b.z,
            w: b.w,
            h: b.h,
            d: b.d,
            intent: b.intent,
            issue: b.issue
          });
        }

        // Dedicated sub-objects for special landmark cells rendered in city.js
        if (cell.landmark === 'quantum_pit') {
          this._register({
            id: `sub.${i}.${j}.cyber_cranes`,
            title: '東1丁目 量子再開発メガピット・大型傾斜タワークレーン2基（高さ76m／58m）',
            area: cell.area,
            category: 'facility',
            priority: 3,
            x: cell.cx,
            y: 36,
            z: cell.cz,
            w: 68,
            h: 76,
            d: 68,
            intent: '2020〜30年代の札幌駅前再開発ラッシュの記憶を2091年の量子炉建設ピットへ昇華。斜めにせり出す2基の大型クレーンブームが駅前通の垂直ビル群に斜線のコントラストを与える。',
            issue: '問題点: クレーンのジブ旋回アニメーションは固定角度で表現しており、ワイヤーロープ先端の吊り荷揺れは省略している。'
          });

        }
      }
    }

    // 7. Horizon Western & Southern Mountain Peaks (Moiwa, Maruyama/Okurayama, Teine)
    const horizonPeaks = [
      {
        id: 'horizon.moiwa',
        title: '南西遠景・藻岩山（標高531mモチーフ・都市背景山岳リング）',
        area: '円山・藻岩山麓樹海',
        x: -2450, y: 210, z: 2200, w: 900, h: 420, d: 900,
        intent: '札幌都心の南西に寄り添う藻岩山（標高531m）の稜線を3.4km遠景メッシュとして造形。大通公園やテレビ塔90mデッキ、JRモノリス38Fから西を向いた際に「碁盤の目都市のすぐ背後に雪山が迫る」札幌固有の景観を生む。',
        issue: '問題点: 山頂展望台・ロープウェイ鉄塔の個別メッシュは遠景フォグ帯のため省略し、稜線頂点カラーによる冠雪表現としている。'
      },
      {
        id: 'horizon.maruyama_okurayama',
        title: '真西遠景・円山＆大倉山シャンツェ方向連峰',
        area: '円山・藻岩山麓樹海',
        x: -3320, y: 195, z: -260, w: 850, h: 390, d: 1100,
        intent: '大通公園の東西通景軸（西1丁目〜西13丁目）の真正面アイストップとなる西山稜線。春・夏・秋・冬で冠雪ライン（mtnSnow）がリアルタイムに上下する。',
        issue: '問題点: 大倉山ジャンプ競技場のアプローチ斜面ライトアップは遠景シルエットに統合されており、山麓より外側（約2.9km以遠）へは徒歩移動できない境界としている。'
      },
      {
        id: 'horizon.teine',
        title: '北西遠景・手稲山連峰（標高1,023mモチーフ最高峰シルエット）',
        area: '石狩雪原・外縁',
        x: -2650, y: 290, z: -2100, w: 1100, h: 580, d: 1100,
        intent: '札幌駅3Fホーム西端や北大イチョウ並木から北西方向に聳える手稲山（標高1,023m）の鋭いピークを表現。東側（石狩平野側）を低く抑えることで札幌の東西地形非対称性を忠実に再現。',
        issue: '問題点: 山頂のテレビ送信アンテナ群は3.4km距離のため描画省略している。'
      }
    ];
    for (const hp of horizonPeaks) {
      this._register({...hp, category: 'horizon', priority: 2});
    }

    // 8. User-created custom spatial debug pins
    for (const cp of this.saved.customPins) {
      this._register({...cp, isCustom: true, priority: 3});
    }

    this.areas = Array.from(this.areaCounts.keys()).sort((a, b) => a.localeCompare(b, 'ja'));
    this._rebuildAreaDropdown();
    this._updateStatsText();

    if (prevSelected && this.byId.has(prevSelected)) {
      this.select(prevSelected, false);
    } else if (this.catalog.length > 0 && !this.selectedId) {
      this.selectedId = 'chikaho.portal.station_west';
      if (!this.byId.has(this.selectedId)) this.selectedId = this.catalog[0].id;
    }
    if (this.enabled) {
      if (this.selectedId && this.byId.has(this.selectedId)) {
        this._populateEditor(this.byId.get(this.selectedId));
      }
      this.renderAuditList();
      this._syncHighlight();
    }
  }

  _rebuildAreaDropdown() {
    if (!this.areaSelectEl) return;
    const prev = this.areaSelectEl.value || '__nearby__';
    const editedCount = this.catalog.filter(it => it.edited).length;
    const opts = [
      `<option value="__nearby__">現在地周辺 380m のオブジェクト</option>`,
      `<option value="__featured__">主なランドマーク・駅・地下街・交通（全エリア）</option>`,
      `<option value="__all__">全エリアすべて表示（計 ${this.catalog.length} 件）</option>`,
      `<option value="__edited__">編集済・新規追加コメント（${editedCount} 件）</option>`
    ];
    for (const area of this.areas) {
      opts.push(`<option value="${escapeHtml(area)}">エリア: ${escapeHtml(area)}（${this.areaCounts.get(area)} 件）</option>`);
    }
    this.areaSelectEl.innerHTML = opts.join('');
    if ([...this.areaSelectEl.options].some(o => o.value === prev)) {
      this.areaSelectEl.value = prev;
    }
  }

  _updateStatsText() {
    if (!this.statsEl) return;
    const total = this.catalog.length;
    const edited = this.catalog.filter(it => it.edited).length;
    this.statsEl.textContent = `全 ${this.areas.length} エリア / ${total.toLocaleString()} オブジェクト記載済（編集・追加 ${edited} 件）`;
  }

  _findNearestItem(x, y, z) {
    let best = null, bestScore = Infinity;
    for (const it of this.catalog) {
      const d = Math.hypot(it.x - x, (it.y - y) * 1.4, it.z - z);
      const score = d - it.priority * 18;
      if (score < bestScore) {
        bestScore = score;
        best = it;
      }
    }
    return best;
  }

  select(id, openPanel = false) {
    const item = this.byId.get(id);
    if (!item) return;
    this.selectedId = id;
    this.expanded = id;
    this.reading = this.hit = null;
    if (openPanel && !this.enabled) this.setEnabled(true);
    this._populateEditor(item);
    this._syncHighlight();
    if (this.enabled) {
      for (const el of this.listEl?.querySelectorAll('[data-dbg-card]') || []) {
        el.classList.toggle('active', el.dataset.dbgCard === id);
      }
    }
  }

  _populateEditor(item) {
    if (!item || !this.titleInputEl) return;
    if (this.selBadgeEl) {
      this.selBadgeEl.textContent = `${item.area} • ${item.id}`;
    }
    if (this.selMetaEl) {
      this.selMetaEl.textContent = `マップ上の幅 ${item.w.toFixed(1)}m × 奥行 ${item.d.toFixed(1)}m × 高さ ${item.h.toFixed(1)}m  |  中心座標: (${item.x.toFixed(1)}, ${item.y.toFixed(1)}, ${item.z.toFixed(1)})`;
    }
    this.titleInputEl.value = item.title;
    this.statusSelectEl.value = item.status || 'documented';
    this.intentInputEl.value = item.intent;
    this.issueInputEl.value = item.issue;
  }

  _showToast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      if (this.toastEl) this.toastEl.hidden = true;
    }, 2400);
  }

  _saveChanges(message) {
    try {
      localStorage.setItem(DEBUG_STORAGE_KEY, JSON.stringify(this.saved));
    } catch (_) {
      this._showToast('ブラウザに保存できませんでした。変更を残すには再読み込み前にJSONを出力してください。');
      return;
    }
    this._showToast(message);
  }

  saveCurrentEdit() {
    const item = this.byId.get(this.selectedId);
    if (!item) return;
    const title = this.titleInputEl.value.trim() || item.defaultTitle;
    const intent = this.intentInputEl.value.trim();
    const issue = this.issueInputEl.value.trim();
    const status = this.statusSelectEl.value || 'edited';

    item.title = title;
    item.intent = intent;
    item.issue = issue;
    item.status = status;
    item.edited = true;

    if (item.isCustom) {
      const idx = this.saved.customPins.findIndex(p => p.id === item.id);
      const updated = {
        id: item.id, title, area: item.area, category: 'custom',
        x: item.x, y: item.y, z: item.z, w: item.w, h: item.h, d: item.d,
        intent, issue, status
      };
      if (idx >= 0) this.saved.customPins[idx] = updated;
      else this.saved.customPins.push(updated);
    } else {
      this.saved.overrides[item.id] = {title, intent, issue, status};
    }

    this._rebuildAreaDropdown();
    this._updateStatsText();
    this.renderAuditList();
    this._saveChanges('保存しました');
  }

  resetCurrentEdit() {
    const item = this.byId.get(this.selectedId);
    if (!item) return;
    if (item.isCustom) {
      this.saved.customPins = this.saved.customPins.filter(p => p.id !== item.id);
      this.selectedId = null;
      this.rebuildCatalog();
      this._saveChanges('カスタムピンを削除しました');
      return;
    }
    delete this.saved.overrides[item.id];
    this._applyOverride(item);
    this._populateEditor(item);
    this._rebuildAreaDropdown();
    this._updateStatsText();
    this.renderAuditList();
    this._saveChanges('↺ 初期記載コメントに戻しました');
  }

  addCustomPinAtPlayer() {
    const p = this.playerState;
    const px = +(p.x - Math.sin(p.yaw) * 4.5).toFixed(1);
    const py = +(p.y + 1.6).toFixed(1);
    const pz = +(p.z - Math.cos(p.yaw) * 4.5).toFixed(1);
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
    const cell = getCell(ci, cj);
    const id = `custom.pin.${Date.now().toString(36)}`;
    const pin = {
      id,
      title: `${cell.addr} カスタム検証メモ #${this.saved.customPins.length + 1}`,
      area: cell.area,
      category: 'custom',
      x: px,
      y: py,
      z: pz,
      w: 3.6,
      h: 3.2,
      d: 3.6,
      intent: '意図: 現地ウォークスルー中に追加した空間デザイン確認ポイント。',
      issue: '問題点: ここに気になった点や改善アイデアを記入してください。',
      status: 'issue'
    };
    this.saved.customPins.push(pin);
    this.rebuildCatalog();
    this.select(id, true);
    this.intentInputEl?.focus();
    this._saveChanges('＋ 目の前に新規3Dコメントピンを作成しました');
  }

  teleportToSelected() {
    const item = this.byId.get(this.selectedId);
    if (!item || !this.onTeleport) return;
    if (item.id.startsWith('tanuki.shop.')) {
      return this.onTeleport({x:item.x, y:0, z:300, yaw:item.z<300?0:Math.PI, pitch:.08});
    }
    if (item.id.startsWith('arcade.canopy.') || item.id.startsWith('arcade.tanukikoji.')) {
      return this.onTeleport({x:item.x-24, y:0, z:300, yaw:-Math.PI/2, pitch:.18});
    }
    const dist = clamp(Math.max(item.w, item.d) * 0.62 + 8.0, 8.0, 140.0);
    // Prefer approaching from South (+Z) or towards Ekimae-dori centerline
    const dirX = item.x > 40 ? -0.35 : item.x < -40 ? 0.35 : 0.0;
    const dirZ = item.z < -700 ? 0.94 : 0.94;
    const len = Math.hypot(dirX, dirZ) || 1;
    const tx = item.x + (dirX / len) * dist;
    const tz = item.z + (dirZ / len) * dist;
    const baseY = item.y - item.h * 0.5;
    const ty = baseY < -2.0 ? -6.0 : baseY > 8.0 && item.area === 'ネオ札幌超電導駅' && baseY < 22 ? baseY : 0;
    const yaw = Math.atan2(tx - item.x, tz - item.z);
    const pitch = clamp((item.y - (ty + 1.7)) / Math.max(16, dist * 1.35), -0.35, 0.48);
    this.onTeleport({x: clamp(tx, -2700, 2700), y: ty, z: clamp(tz, -2700, 2700), yaw, pitch});
  }

  exportCommentsJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      scale: '1:1 human life-size (1 unit = 1.0m, block pitch = 120m)',
      totalAreas: this.areas.length,
      totalObjects: this.catalog.length,
      userOverridesCount: Object.keys(this.saved.overrides).length,
      customPinsCount: this.saved.customPins.length,
      objects: this.catalog.map(it => ({
        id: it.id,
        area: it.area,
        title: it.title,
        status: it.status,
        boundsMeters: {x: +it.x.toFixed(1), y: +it.y.toFixed(1), z: +it.z.toFixed(1), w: +it.w.toFixed(1), h: +it.h.toFixed(1), d: +it.d.toFixed(1)},
        intent: it.intent,
        issue: it.issue
      }))
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whiteout-2091-debug-comments.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this._showToast(`JSON出力完了（全 ${this.catalog.length} オブジェクト）`);
  }

  renderAuditList() {
    if (!this.listEl) return;
    const filter = this.areaSelectEl?.value || '__nearby__';
    const q = (this.searchEl?.value || '').trim().toLowerCase();
    const px = this.playerState.x, py = this.playerState.y, pz = this.playerState.z;

    let items = [];
    for (const it of this.catalog) {
      if (filter === '__nearby__') {
        const dist = Math.hypot(it.x - px, it.z - pz);
        if (dist > 380 && it.id !== this.selectedId) continue;
      } else if (filter === '__featured__') {
        if (it.priority < 2 && !it.edited) continue;
      } else if (filter === '__edited__') {
        if (!it.edited) continue;
      } else if (filter !== '__all__') {
        if (it.area !== filter) continue;
      }

      if (q) {
        const hay = `${it.title} ${it.area} ${it.id} ${it.intent} ${it.issue}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      items.push(it);
    }

    items.sort((a, b) => {
      if (a.id === this.selectedId) return -1;
      if (b.id === this.selectedId) return 1;
      if (filter === '__nearby__') {
        const da = Math.hypot(a.x - px, (a.y - py) * 1.3, a.z - pz) - a.priority * 20;
        const db = Math.hypot(b.x - px, (b.y - py) * 1.3, b.z - pz) - b.priority * 20;
        return da - db;
      }
      if (b.priority !== a.priority) return b.priority - a.priority;
      return Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz);
    });

    const totalMatched = items.length;
    const shown = items.slice(0, 90);

    if (shown.length === 0) {
      this.listEl.innerHTML = `<div class="dbg-empty">該当するオブジェクトがありません（検索条件を変更してください）</div>`;
      return;
    }

    const statusLabel = st => st === 'issue' ? '要改善' : st === 'ok' ? '確認済' : st === 'edited' || st === 'custom' ? '編集済' : '記載済';

    const html = shown.map(it => {
      const dist = Math.round(Math.hypot(it.x - px, it.z - pz));
      const active = it.id === this.selectedId ? ' active' : '';
      const stClass = `st-${escapeHtml(it.status || 'documented')}`;
      return `<div class="dbg-card${active}" data-dbg-card="${escapeHtml(it.id)}">
        <div class="dbg-card-top">
          <span class="dbg-area-tag">${escapeHtml(it.area)}</span>
          <span class="dbg-status-pill ${stClass}">${statusLabel(it.status)}</span>
          <span class="dbg-dist">${dist}m</span>
          <button type="button" class="dbg-mini-jump" data-dbg-jump="${escapeHtml(it.id)}">移動</button>
        </div>
        <div class="dbg-card-title">${escapeHtml(it.title)}</div>
        <div class="dbg-card-intent"><b>意図</b>　${escapeHtml(it.intent)}</div>
        <div class="dbg-card-issue"><b>問題点</b>　${escapeHtml(it.issue)}</div>
      </div>`;
    }).join('');

    const moreNote = totalMatched > shown.length
      ? `<div class="dbg-more">他 ${(totalMatched - shown.length).toLocaleString()} 件（エリア絞込またはキーワード検索で全件参照可能）</div>`
      : '';
    this.listEl.innerHTML = html + moreNote;
  }

  // Click-to-inspect raycast in 3D canvas
  pickAtClientPos(clientX, clientY) {
    if (!(this.enabled || this.walkIssues) || !this.canvas) return false;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    this._rayDir.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const ox = this.camera.position.x, oy = this.camera.position.y, oz = this.camera.position.z;
    const dx = this._rayDir.x, dy = this._rayDir.y, dz = this._rayDir.z;

    let best = null, bestScore = Infinity, hitDistance = 0;
    for (const it of this.catalog) {
      if (!this.enabled && !it.issue?.trim()) continue;
      const t = intersectRayAABB(ox, oy, oz, dx, dy, dz, it);
      if (t === Infinity || t > 3800) continue;
      // Slightly prefer compact specific facilities over huge enclosing concourse/zone boxes when both are hit
      const volPenalty = Math.log10(Math.max(10, it.w * it.h * it.d)) * 2.4;
      // Broad zone boxes surround the player. Prefer the object at the tap.
      const inside = Math.abs(ox-it.x)<it.w/2 && Math.abs(oy-it.y)<it.h/2 && Math.abs(oz-it.z)<it.d/2;
      const score = t + volPenalty + (inside ? 95 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = it;
        hitDistance = t;
      }
    }
    if (best) {
      this.select(best.id, false);
      // Keep the clicked face in view if the centre of a large object is off screen.
      this.hit = {x:ox+dx*hitDistance-best.x, y:oy+dy*hitDistance-best.y, z:oz+dz*hitDistance-best.z};
      return true;
    }
    return false;
  }

  _syncDynamicTransforms() {
    for (const it of this.dynamicItems) {
      if (it.dynamicKind === 'train' && this.trainFleet?.trains?.[it.dynamicIndex]) {
        const tr = this.trainFleet.trains[it.dynamicIndex];
        const cfg = this.trainFleet.config?.trains?.[it.dynamicIndex];
        it.x = tr.x;
        it.y = TRAIN_FLOOR_Y + (CAR_HEIGHT - .925) * .5;
        it.z = tr.trackZ + tr.platSide * .0455;
        it.w = tr.totalLen;
        if (cfg && !it.edited) {
          it.title = `ネオ札幌駅 ${it.dynamicIndex + 1}番線「${cfg.name}」(${cfg.cars}両・全長${Math.round(tr.totalLen)}m・${cfg.dest}行)`;
        }
      } else if (it.dynamicKind === 'tram' && this.trams?.[it.dynamicIndex]) {
        const tm = this.trams[it.dynamicIndex];
        const pos = (tm.mesh || tm).position;
        it.x = pos.x;
        it.y = pos.y + 1.675;
        it.z = pos.z;
        const a=(tm.mesh || tm).rotation.y;
        const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
        it.w=c*14.2+s*2.7;
        it.d=s*14.2+c*2.7;
      }
    }
  }

  _syncHighlight() {
    const item = this.enabled && this.showBounds ? this.byId.get(this.selectedId) : null;
    if (!item) {
      this.highlightGroup.visible = false;
      return;
    }
    this.highlightGroup.visible = true;
    this.wireMesh.position.set(item.x, item.y, item.z);
    this.wireMesh.scale.set(item.w + 0.35, item.h + 0.35, item.d + 0.35);
    this.fillMesh.position.set(item.x, item.y, item.z);
    this.fillMesh.scale.set(item.w + 0.25, item.h + 0.25, item.d + 0.25);
    this.beaconLine.position.set(item.x, item.y + item.h * 0.5, item.z);
    this.beaconLine.scale.set(1, Math.max(12, item.h * 0.45 + 14), 1);

    const col = item.status === 'issue' ? 0xff5577 : item.edited ? 0xffcf4a : 0x3ef8ff;
    this.wireMat.color.setHex(col);
    this.fillMat.color.setHex(col);
  }

  update(playerState, timeSec = 0) {
    if (playerState) {
      this.playerState.x = playerState.x;
      this.playerState.y = playerState.y;
      this.playerState.z = playerState.z;
      this.playerState.yaw = playerState.yaw;
    }
    this._syncDynamicTransforms();
    if (!this.enabled && !this.walkIssues) return;

    if (this.highlightGroup.visible) {
      const pulse = 0.08 + Math.sin(timeSec * 4.2) * 0.035;
      this.fillMat.opacity = pulse;
      const selected = this.byId.get(this.selectedId);
      if (selected?.dynamicKind) {
        this._syncHighlight();
        if (this.selMetaEl) {
          this.selMetaEl.textContent = `マップ上の幅 ${selected.w.toFixed(1)}m × 奥行 ${selected.d.toFixed(1)}m × 高さ ${selected.h.toFixed(1)}m  |  現在座標: (${selected.x.toFixed(1)}, ${selected.y.toFixed(1)}, ${selected.z.toFixed(1)})`;
        }
      }
    }

    if (!this.visiblePins || !this.overlayEl || !this.canvas) return;
    this.drawIssues();
  }

  drawIssues() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    // Clear of the street plate and of the map: beside them on a wide screen, below them on a phone.
    const box = id => document.getElementById(id)?.getBoundingClientRect(), plate = box('plate'), post = box('corner'), slim = w < 600;
    const near = !slim && plate?.width ? plate.right+8 : 8;
    const right = this.enabled && this.panelEl ? this.panelEl.getBoundingClientRect().left-8 : !slim && post?.width ? post.left-8 : w-8;
    const top = slim ? Math.max(64, (plate?.bottom || 0)+6, (post?.bottom || 0)+6) : 12;
    const bottom = h-(w<600 && h>490 ? 154 : 49);
    const available = right-near;
    const cam = this.camera.position;
    const chosen = [];
    if (available>=168 && bottom-top>=66) {
      const projected = [];
      const view = this.camera.getWorldDirection(this._viewDir);
      for (const it of this.catalog) {
        const open = this.expanded === it.id;
        const dx=cam.x-it.x, dz=cam.z-it.z;
        const limit = open ? 4000 : it.priority>=3 ? 320 : 165;
        if (dx*dx + dz*dz > limit*limit || (!this.enabled && !it.issue?.trim())) continue;
        // Keep a street-level anchor on the visible face even for tall blocks.
        const fraction = Math.min(1,it.w*.49/Math.max(.01, Math.abs(dx)),it.d*.49/Math.max(.01, Math.abs(dz)));
        const at = Math.min(.85,fraction);
        let ax=it.x+dx*at, az=it.z+dz*at;
        let y=clamp(cam.y+2.5, it.y-it.h*.4,it.y+it.h*.4);
        if (open && this.hit) {
          ax=it.x+this.hit.x;
          y=it.y+this.hit.y;
          az=it.z+this.hit.z;
        } else if (fraction===1 && Math.max(it.w,it.d)>12) {
          // Inside a plaza or under a canopy, label the part ahead of the viewer.
          ax=clamp(cam.x+view.x*21,it.x-it.w*.48,it.x+it.w*.48);
          az=clamp(cam.z+view.z*21,it.z-it.d*.48,it.z+it.d*.48);
        }
        const p=this._projVec.set(ax,y,az).project(this.camera);
        if (!Number.isFinite(p.x+p.y+p.z) || Math.abs(p.z)>1 || Math.abs(p.x)>1 || Math.abs(p.y)>1) continue;
        const x=(1+p.x)*w*.5, sy=(1-p.y)*h*.5;
        if (x>right || sy<top-24 || sy>bottom+60) continue;
        const dist=Math.hypot(cam.x-ax,cam.z-az,cam.y-y);
        if (dist>limit) continue;
        const score=dist+Math.abs(p.x)*38-it.priority*10-(it.edited?42:0)-(it.status==='issue'?24:0);
        projected.push({it,x,sy,dist,open,score:open?-10000:score});
      }
      // The editor also lists distant objects. Keep an explicitly requested
      // comment readable without teleporting the player or pointing at a wall.
      if (!this.enabled && this.reading && this.expanded===this.reading && !projected.some(c=>c.open)) {
        const it=this.byId.get(this.reading);
        if(it)projected.push({it,x:w*.5,sy:top,dist:Math.hypot(cam.x-it.x,cam.z-it.z),
          open:true,detached:true,score:-10000});
      }
      projected.sort((a,b)=>a.score-b.score);
      for (const c of projected) {
        const width=Math.min(available,c.open?334:w<600?194:230);
        const lines = c.open ? (c.it.issue || '').split('\n').reduce((n,s)=>
          n+Math.max(1, Math.ceil(s.length/Math.max(1,Math.floor((width-22)/13)))),0) : 2;
        const height=Math.min(bottom-top,c.open?Math.min(208,61+lines*19):78);
        const left=clamp(c.x-width/2,near,right-width);
        const y=clamp(c.sy-height-14,top,bottom-height);
        if (chosen.some(a=>left<a.left+a.width+6 && left+width+6>a.left &&
              y<a.y+a.height+6 && y+height+6>a.y)) continue;
        chosen.push({...c,width,height,left,y});
        if (chosen.length >= (w<650?2:6)) break;
      }
    }
    // Retain nodes between frames so taps, keyboard focus and long comments
    // survive camera motion, passing vehicles and the regular render loop.
    for(const [id,el] of this.pins) if(!chosen.some(c=>c.it.id===id)){
      el.remove();
      this.pins.delete(id);
    }
    for(const {it,x,sy,dist,open,width,height,left,y,detached} of chosen) {
      let pin=this.pins.get(it.id);
      if(!pin) {
        pin=document.createElement('button');
        pin.type='button';
        pin.dataset.dbgId=it.id;
        pin.innerHTML='<span class="dbg-pin-head"><span></span><b></b><em></em></span><span class="dbg-pin-issue"></span>';
        this.pins.set(it.id,pin);
        this.overlayEl.append(pin);
      }
      const head=pin.firstElementChild;
      const put=(element,value)=>{if(element.textContent!==value)element.textContent=value;};
      put(head.children[0], detached?'画面外':it.status==='ok'?'確認済':it.edited?'編集済':'課題');
      put(head.children[1],it.title);
      put(head.children[2],Math.round(dist)+'m');
      put(pin.lastElementChild,it.issue?.trim()||'課題の記入なし');
      pin.className='dbg-pin'+(open?' selected':'')+(it.edited?' edited':'')+(detached?' detached':'');
      pin.setAttribute('aria-expanded',String(open));
      pin.style.cssText='left:'+left+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px;--tip:'+clamp(x-left,7,width-7)+'px;--stem:'+clamp(sy-y-height,0,36)+'px';
    }
  }
}

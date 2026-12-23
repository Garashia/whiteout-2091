import {TRAM_STOPS, TRAM_CIRCUIT} from './tram-loop.js';
import {passage} from './terminal-concourse.js';
// Carol Canvas 2D Continuous Open-World Urban Blueprint Minimap & Automatic X-Ray Cutaway Radar
import {Camera, Particles, clamp} from './engine.js';
import {CELL, HALF_GRID, STYLE, ZONE, PLACES, getCell, isWalkable} from './map.js';
import {CHIKAHO_HOLES, OPEN_INTERIOR_SPOTS, LIFTS, getOpenWorld, isClearHorizontal, queryLocationZone} from './interiors.js';
import {TRACK_Z, loadStationConfig} from './station.js';

const PX_PER_M_MINI = 0.095;
const WORLD_EXTENT = HALF_GRID * 2 * CELL;
const WORLD_OFFSET = HALF_GRID * CELL;

function styleColor(style, morning) {
  switch (style) {
    case STYLE.MEIJI_BRICK: return morning ? '#d85b38' : '#ff9b4e';
    case STYLE.TAISHO_STONE: return morning ? '#d9c48c' : '#ffe29a';
    case STYLE.GLASS_CURTAIN: return morning ? '#3aa6d8' : '#6cf7ff';
    case STYLE.JR_MONOLITH: return morning ? '#2979b8' : '#3ac8ff';
    case STYLE.NEO_ARCOLOGY: return morning ? '#1f9d9c' : '#2effd5';
    case STYLE.CYBER_MAGENTA: return morning ? '#c93b7b' : '#ff4499';
    case STYLE.STATION_TECH: return morning ? '#486694' : '#89b4ff';
    default: return morning ? '#3d6ea8' : '#4fa8ff';
  }
}

export class CityRadar {
  constructor(miniCanvas, atlasCanvas, onTeleport) {
    this.mini = miniCanvas;
    this.miniCtx = miniCanvas.getContext('2d');
    this.atlas = atlasCanvas;
    this.atlasCtx = atlasCanvas.getContext('2d');
    this.onTeleport = onTeleport;

    const span = WORLD_EXTENT * PX_PER_M_MINI;
    this.bounds = {width: span, height: span};
    this.camera = new Camera(miniCanvas.width, miniCanvas.height);
    this.particles = new Particles();
    this.atlasParticles = new Particles();
    this.hoverPlace = null;
    this.morning = false;
    this.season = 0;
    this.stationCfg = loadStationConfig();
    this.liveTrains = null;

    this.layerNight = this.bakeBlueprint(false);
    this.layerDay = this.bakeBlueprint(true);

    this.bindAtlasInteraction();
  }

  setStationConfig(cfg) {
    this.stationCfg = cfg;
    this.layerNight = this.bakeBlueprint(false);
    this.layerDay = this.bakeBlueprint(true);
  }

  setLiveTrains(trains) {
    this.liveTrains = trains;
  }

  bakeBlueprint(morning) {
    const cv = document.createElement('canvas');
    const S = Math.round(WORLD_EXTENT * PX_PER_M_MINI);
    cv.width = cv.height = S;
    const g = cv.getContext('2d');

    g.fillStyle = morning ? '#d7e5f2' : '#071024';
    g.fillRect(0, 0, S, S);

    const toPx = w => (w + WORLD_OFFSET) * PX_PER_M_MINI;

    for (let j = -HALF_GRID; j < HALF_GRID; j++) {
      for (let i = -HALF_GRID; i < HALF_GRID; i++) {
        const cell = getCell(i, j);
        const x0 = toPx(i * CELL), y0 = toPx(j * CELL), cs = CELL * PX_PER_M_MINI;

        if (cell.zone === ZONE.CANAL) {
          g.fillStyle = morning ? '#56a8dc' : '#12467a';
          g.fillRect(x0 + cs * 0.25, y0, cs * 0.5, cs);
        } else if (cell.zone === ZONE.ODORI || cell.zone === ZONE.FOREST) {
          g.fillStyle = morning ? '#8bc49e' : '#103338';
          g.fillRect(x0 + 1, y0 + 1, cs - 2, cs - 2);
        } else if (cell.zone === ZONE.AKAPLA) {
          g.fillStyle = morning ? '#c9b7b0' : '#251c3a';
          g.fillRect(x0 + 1, y0 + 1, cs - 2, cs - 2);
        } else if (cell.zone === ZONE.STATION) {
          g.fillStyle = morning ? '#bccde0' : '#142447';
          g.fillRect(x0, y0, cs, cs);
        } else if (cell.zone === ZONE.PIT) {
          g.fillStyle = morning ? '#8a725c' : '#2d1c24';
          g.fillRect(x0 + 1.5, y0 + 1.5, cs - 3, cs - 3);
        } else if (cell.zone === ZONE.ARCADE) {
          g.fillStyle = morning ? '#b5d6e6' : '#1c234d';
          g.fillRect(x0, y0 + cs * 0.35, cs, cs * 0.3);
        } else {
          g.fillStyle = morning ? '#c4d4e4' : '#0d1936';
          g.fillRect(x0 + 1.2, y0 + 1.2, cs - 2.4, cs - 2.4);
        }

        for (const b of cell.buildings) {
          const bx = toPx(b.x - b.w * 0.5);
          const bz = toPx(b.z - b.d * 0.5);
          const bw = Math.max(1.5, b.w * PX_PER_M_MINI);
          const bd = Math.max(1.5, b.d * PX_PER_M_MINI);
          g.fillStyle = styleColor(b.style, morning);
          g.globalAlpha = b.y0 > 6 ? 0.45 : clamp(0.55 + b.h / 180, 0.55, 1.0);
          g.fillRect(bx, bz, bw, bd);
          if (b.h > 85) {
            g.strokeStyle = morning ? '#ffffffaa' : '#ffffffcc';
            g.lineWidth = 0.7;
            g.strokeRect(bx, bz, bw, bd);
          }
        }
        g.globalAlpha = 1;
      }
    }

    // Draw real hollow open-world landmark walls & station floors from getOpenWorld()
    const ow = getOpenWorld();
    for (const s of ow.slabs) {
      if (s.y < -1 || s.y > 40) continue;
      g.fillStyle = morning ? '#e2ecf5' : '#17294d';
      g.fillRect(toPx(s.minX), toPx(s.minZ), (s.maxX - s.minX) * PX_PER_M_MINI, (s.maxZ - s.minZ) * PX_PER_M_MINI);
    }
    for (const b of ow.blocks) {
      if (b.y > 30) continue;
      g.fillStyle = styleColor(b.style, morning);
      g.fillRect(toPx(b.x - b.w * 0.5), toPx(b.z - b.d * 0.5), Math.max(1, b.w * PX_PER_M_MINI), Math.max(1, b.d * PX_PER_M_MINI));
    }

    // Draw 4-Track Maglev Rail Corridor lines
    g.strokeStyle = morning ? '#1976d2' : this.stationCfg.accent;
    g.lineWidth = 0.8;
    for (const tz of TRACK_Z) {
      const ry = toPx(tz);
      g.beginPath();
      g.moveTo(0, ry);
      g.lineTo(S, ry);
      g.stroke();
    }

    // Highlight 6 Sidewalk Chikaho underground stairwell portals along Ekimae-dori!
    for (const h of CHIKAHO_HOLES) {
      g.fillStyle = '#00e5ff';
      g.fillRect(toPx(h.minX), toPx(h.minZ), Math.max(2, (h.maxX - h.minX) * PX_PER_M_MINI), Math.max(3, (h.maxZ - h.minZ) * PX_PER_M_MINI));
    }

    return cv;
  }

  bindAtlasInteraction() {
    if (!this.atlas) return;
    const getPos = e => {
      const rect = this.atlas.getBoundingClientRect();
      const ux = (e.clientX - rect.left) / rect.width;
      const uy = (e.clientY - rect.top) / rect.height;
      const minX = -13 * CELL, maxX = 10 * CELL, minZ = -12 * CELL, maxZ = 9 * CELL;
      return {
        wx: minX + ux * (maxX - minX),
        wz: minZ + uy * (maxZ - minZ),
        px: ux * this.atlas.width,
        py: uy * this.atlas.height
      };
    };

    this.atlas.addEventListener('pointermove', e => {
      const {wx, wz} = getPos(e);
      let best = null, bestD = 96;
      for (const p of PLACES) {
        const d = Math.hypot(p.x - wx, p.z - wz);
        if (d < bestD) { best = p; bestD = d; }
      }
      this.hoverPlace = best;
    });

    this.atlas.addEventListener('pointerdown', e => {
      const {wx, wz, px, py} = getPos(e);
      this.atlasParticles.emit(px, py, this.stationCfg.accent, 18);
      if (this.hoverPlace) {
        this.onTeleport(this.hoverPlace.x, this.hoverPlace.z, this.hoverPlace.yaw, this.hoverPlace.pitch, 0);
        return;
      }
      for (let r = 0; r <= 64; r += 6) {
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const tx = wx + Math.cos(ang) * r, tz = wz + Math.sin(ang) * r;
          if (isWalkable(tx, tz, 1.0) && isClearHorizontal(tx,0,tz,.7)) {
            this.onTeleport(tx, tz, null, null, 0);
            return;
          }
        }
      }
    });
  }

  ping(x, z, color = '#62fbff') {
    const px = (x + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.x;
    const py = (z + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.y;
    this.particles.emit(px, py, color, 14);
  }

  update(dt, px, py, pz, morning, seasonIdx) {
    this.morning = morning;
    this.season = seasonIdx;
    const targetX = (px + WORLD_OFFSET) * PX_PER_M_MINI;
    const targetY = (pz + WORLD_OFFSET) * PX_PER_M_MINI;
    const blend = 1 - Math.exp(-10 * dt);
    this.camera.lookAt(
      this.camera.x + (targetX - this.camera.width * 0.5 - this.camera.x) * blend,
      this.camera.y + (targetY - this.camera.height * 0.5 - this.camera.y) * blend,
      this.bounds
    );
    this.particles.update(dt);
    this.atlasParticles.update(dt);
  }

  // Draw crisp zoomed X-Ray cutaway when inside Chikaho B1F, Neo Sapporo Station 1F/2F/3F, or a hollow landmark!
  drawXRayCutaway(g, W, H, zone, px, py, pz, yaw) {
    const isSt = zone.id.startsWith('station') || zone.id === 'jr_lobby_1f';
    const minX = isSt ? -132 : zone.minX - 10;
    const maxX = isSt ? 232 : zone.maxX + 10;
    const minZ = isSt ? -818 : zone.minZ - 10;
    const maxZ = isSt ? -608 : zone.maxZ + 10;
    const scale = Math.min(W / (maxX - minX), H / (maxZ - minZ));
    const cx = W * 0.5, cy = H * 0.5;
    const midX = (minX + maxX) * 0.5, midZ = (minZ + maxZ) * 0.5;
    const toX = wx => cx + (wx - midX) * scale;
    const toY = wz => cy + (wz - midZ) * scale;

    g.fillStyle = this.morning ? '#dce9f5' : '#050d20';
    g.fillRect(0, 0, W, H);

    // Subtle elevation grid
    const ow = getOpenWorld();
    const yLo = py - 3.2, yHi = py + 4.2;

    if (zone.isUnderground) {
      const scU = W / 124;
      const uX = wx => cx + (wx - px) * scU;
      const uY = wz => cy + (wz - pz) * scU;
      const rect = b => g.fillRect(uX(b.minX),uY(b.minZ),(b.maxX-b.minX)*scU,(b.maxZ-b.minZ)*scU);
      g.fillStyle = '#125469';
      for (const slab of ow.slabs) if (slab.y === -6) rect(slab);
      g.fillStyle = '#89bab6';
      for (const c of ow.colliders) {
        if (c.yMin>-3 || c.yMax<-5.8 || Math.abs(c.z-pz)>70+c.d/2) continue;
        g.fillRect(uX(c.x-c.w/2),uY(c.z-c.d/2),Math.max(.8,c.w*scU),Math.max(.8,c.d*scU));
      }
      g.fillStyle = '#ffd76e';
      for (const h of CHIKAHO_HOLES) rect(h);
      rect(passage);
      this.drawPlayerCone(g, cx, cy, yaw, 16);
      g.fillStyle = '#8efaff';
      g.font = 'bold 9px monospace';
      g.fillText(zone.id==='arcade'?'B1F 北一条地下街':'B1F チ・カ・ホ', 6, 13);
      return;
    }

    // Slabs matching current floor elevation
    for (const s of ow.slabs) {
      if (Math.abs(s.y - zone.floorY) > 1.8) continue;
      g.fillStyle = this.morning ? '#eef6fc' : '#13274a';
      g.fillRect(toX(s.minX), toY(s.minZ), (s.maxX - s.minX) * scale, (s.maxZ - s.minZ) * scale);
      g.strokeStyle = this.stationCfg.accent;
      g.lineWidth = 1;
      g.strokeRect(toX(s.minX), toY(s.minZ), (s.maxX - s.minX) * scale, (s.maxZ - s.minZ) * scale);
    }

    // Walls/furniture/escalators near player height
    for (const t of ow.trims) {
      if (t.y + t.h * 0.5 < yLo || t.y - t.h * 0.5 > yHi) continue;
      if (t.x < minX - 10 || t.x > maxX + 10 || t.z < minZ - 10 || t.z > maxZ + 10) continue;
      g.fillStyle = '#' + t.col.toString(16).padStart(6, '0');
      g.fillRect(toX(t.x - t.w * 0.5), toY(t.z - t.d * 0.5), Math.max(1.2, t.w * scale), Math.max(1.2, t.d * scale));
    }

    // Live 4-Track Futuristic Trains on 3F Platforms cutaway!
    if (isSt && this.liveTrains && zone.floorY > 10) {
      for (const tr of this.liveTrains) {
        const half = tr.totalLen * 0.5;
        g.fillStyle = tr.cfg.glowColor;
        g.fillRect(toX(tr.x - half), toY(tr.trackZ - 1.5), half * 2 * scale, Math.max(3, 3.0 * scale));
      }
    }

    this.drawPlayerCone(g, toX(px), toY(pz), yaw, 16);
    g.fillStyle = '#ffd76e';
    g.font = 'bold 9px monospace';
    g.fillText(`${zone.floorTag} X-RAY`, 6, 13);
  }

  drawPlayerCone(g, px, py, yaw, radius) {
    const ang = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    g.save();
    g.fillStyle = 'rgba(98, 251, 255, 0.28)';
    g.beginPath();
    g.moveTo(px, py);
    g.arc(px, py, radius, ang - 0.52, ang + 0.52);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff3879';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(px, py, 3.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  drawTrams(g,x,z,atlas=false) {
    if (!this.trams) return;
    const {west,east,north,south,radius}=TRAM_CIRCUIT;
    const W=x(east)-x(west),H=z(south)-z(north);
    if (x(east)<-6 || z(south)<-6 || x(west)>g.canvas.width+6 || z(north)>g.canvas.height+6) return;
    g.save();
    g.beginPath();
    if(g.roundRect)g.roundRect(x(west),z(north),W,H,x(radius)-x(0));
    else g.rect(x(west),z(north),W,H);
    g.lineWidth=atlas?2:1;
    g.strokeStyle='#ff91bc';g.stroke();
    if(atlas){
      g.fillStyle='#ff91bc';
      for (const stop of TRAM_STOPS) g.fillRect(x(stop.x)-2,z(stop.z)-2,4,4);
    }
    for (const car of this.trams) {
      g.fillStyle=car.dir===1?'#54ffe0':'#ffcc63';
      g.strokeStyle='#12182f';g.lineWidth=1;
      g.beginPath(); g.arc(x(car.x),z(car.z),atlas?3.8:2.3,0,2*Math.PI);
      g.fill(); g.stroke();
    }
    g.restore();
  }

  drawMini(px, py, pz, yaw) {
    const g = this.miniCtx;
    const W = this.mini.width, H = this.mini.height;
    const zone = queryLocationZone(px, py, pz);

    if (zone) {
      this.drawXRayCutaway(g, W, H, zone, px, py, pz, yaw);
      this.particles.draw(g);
      return;
    }

    const src = this.morning ? this.layerDay : this.layerNight;
    g.clearRect(0, 0, W, H);
    g.drawImage(src, this.camera.x, this.camera.y, W, H, 0, 0, W, H);

    this.drawTrams(g,v=>(v+WORLD_OFFSET)*PX_PER_M_MINI-this.camera.x,
      v=>(v+WORLD_OFFSET)*PX_PER_M_MINI-this.camera.y);

    // Live 4-Track Trains moving on exterior mini-radar!
    if (this.liveTrains) {
      for (const tr of this.liveTrains) {
        const half = tr.totalLen * 0.5;
        const tx = (tr.x - half + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.x;
        const ty = (tr.trackZ + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.y;
        const tw = Math.max(6, half * 2 * PX_PER_M_MINI);
        if (ty > -8 && ty < H + 8) {
          g.fillStyle = tr.cfg.glowColor;
          g.fillRect(tx, ty - 1, tw, 2.2);
        }
      }
    }

    // Sky-lift markers
    for (const lf of LIFTS) {
      const lx = (lf.x + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.x;
      const ly = (lf.z + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.y;
      if (lx >= 4 && lx <= W - 4 && ly >= 4 && ly <= H - 4) {
        g.strokeStyle = '#ffd76e';
        g.lineWidth = 1.2;
        g.strokeRect(lx - 3, ly - 3, 6, 6);
      }
    }

    this.drawPlayerCone(g, (px + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.x, (pz + WORLD_OFFSET) * PX_PER_M_MINI - this.camera.y, yaw, 22);
    this.particles.draw(g);
  }

  drawAtlas(px, py, pz, yaw) {
    if (!this.atlas) return;
    const g = this.atlasCtx;
    const W = this.atlas.width, H = this.atlas.height;

    const src = this.morning ? this.layerDay : this.layerNight;
    const minX = -13 * CELL, maxX = 10 * CELL;
    const minZ = -12 * CELL, maxZ = 9 * CELL;
    const sx = (minX + WORLD_OFFSET) * PX_PER_M_MINI;
    const sy = (minZ + WORLD_OFFSET) * PX_PER_M_MINI;
    const sw = (maxX - minX) * PX_PER_M_MINI;
    const sh = (maxZ - minZ) * PX_PER_M_MINI;

    g.clearRect(0, 0, W, H);
    g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);

    const toU = wx => ((wx - minX) / (maxX - minX)) * W;
    const toV = wz => ((wz - minZ) / (maxZ - minZ)) * H;

    this.drawTrams(g,toU,toV,true);

    // Live 4-Track Trains on full city blueprint!
    if (this.liveTrains) {
      for (const tr of this.liveTrains) {
        const half = tr.totalLen * 0.5;
        g.fillStyle = tr.cfg.glowColor;
        g.fillRect(toU(tr.x - half), toV(tr.trackZ) - 1.5, Math.max(8, half * 2 * (W / (maxX - minX))), 3);
      }
    }

    // Highlight Chikaho stairwell openings
    for (const h of CHIKAHO_HOLES) {
      g.fillStyle = '#00e5ff';
      g.fillRect(toU(h.minX) - 2, toV(h.minZ) - 2, 6, 8);
    }

    g.font = 'bold 11px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (const p of PLACES) {
      const ux = toU(p.x), uy = toV(p.z);
      const active = this.hoverPlace === p;
      const heritage = p.tag.includes('明治') || p.tag.includes('大正');
      g.fillStyle = heritage ? '#ffae47' : this.stationCfg.accent;
      g.strokeStyle = this.morning ? '#0c1c38' : '#061028';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(ux, uy, active ? 6.5 : 4.6, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      const label = p.name.replace(/・.*/, '');
      const tw = g.measureText(label).width;
      const lx = clamp(ux + 8, 6, W - tw - 10);
      const ly = clamp(uy + (p.id==='susukino'?11:-9), 12, H - 12);
      g.fillStyle = this.morning ? 'rgba(10,22,48,0.82)' : 'rgba(6,13,34,0.84)';
      g.fillRect(lx - 3, ly - 8, tw + 6, 15);
      g.fillStyle = active ? '#ffffff' : (heritage ? '#ffd28a' : '#9ffbff');
      g.fillText(label, lx, ly);
    }

    for (const sp of OPEN_INTERIOR_SPOTS) {
      const ux = toU(sp.x), uy = toV(sp.z);
      g.strokeStyle = '#ffd76e';
      g.lineWidth = 1.6;
      g.strokeRect(ux - 4, uy - 4, 8, 8);
    }

    this.drawPlayerCone(g, toU(px), toV(pz), yaw, 28);
    this.atlasParticles.draw(g);
  }
}

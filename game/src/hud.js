// HUD controller: circular minimap, full-screen parchment world map, compass ribbon, quest card, toasts & banners
import * as THREE from 'three';
import { HALF_WORLD, LANDMARKS, QUESTS, WATER_LEVEL, WORLD_SIZE } from './config.js';
import {
  buildWorldData,
  getRoadDistance,
  getTerrainColorRGB,
  getTerrainHeight,
  getTerrainNormal,
} from './terrain.js';

export function createHud({
  onStartGame,
  onToggleMute,
  onMapToggle,
  onTouchMove,
  onTouchJump,
  onTouchMount,
}) {
  const wd = buildWorldData();

  // DOM references
  const elCanvas = document.getElementById('game-canvas');
  const elTitle = document.getElementById('title-overlay');
  const elTitleFirstDelivery = document.getElementById('title-first-delivery');
  const elStartBtn = document.getElementById('start-btn');
  const elHud = document.getElementById('hud');
  const elQuestTitle = document.getElementById('quest-title');
  const elQuestDest = document.getElementById('quest-dest');
  const elQuestDist = document.getElementById('quest-dist');
  const elQuestDesc = document.getElementById('quest-desc');
  const elLanternPips = document.getElementById('lantern-pips');
  const elLanternCount = document.getElementById('lantern-count');
  const elCompassTrack = document.getElementById('compass-track');
  const elFireflyCount = document.getElementById('firefly-count');
  const elFireflyPill = document.getElementById('firefly-pill');
  const elStaminaFill = document.getElementById('stamina-fill');
  const elStaminaLabel = document.getElementById('stamina-label');
  const elInteractPrompt = document.getElementById('interact-prompt');
  const elMountHint = document.getElementById('mount-hint');
  const elMuteStatus = document.getElementById('mute-status');
  const elToast = document.getElementById('toast-box');
  const elBanner = document.getElementById('delivery-banner');
  const elBannerTitle = document.getElementById('banner-title');
  const elBannerSub = document.getElementById('banner-sub');
  const elWorldMapOverlay = document.getElementById('world-map-overlay');
  const elWorldMapCanvas = document.getElementById('world-map-canvas');
  const elMapCloseBtn = document.getElementById('map-close-btn');
  const elMinimapCanvas = document.getElementById('minimap-canvas');
  const elFinaleOverlay = document.getElementById('finale-overlay');
  const elFinaleStats = document.getElementById('finale-stats');
  const elFinaleContinue = document.getElementById('finale-continue-btn');
  const elTouchJoystick = document.getElementById('touch-joystick');
  const elTouchKnob = document.getElementById('touch-joystick-knob');
  const elTouchJumpBtn = document.getElementById('touch-jump-btn');
  const elTouchMountBtn = document.getElementById('touch-mount-btn');
  const elTouchMountLabel = document.getElementById('touch-mount-label');
  const elTouchMapBtn = document.getElementById('touch-map-btn');

  let worldMapOpen = false;
  let toastTimer = 0;
  let bannerTimer = 0;

  // Build 5 lantern progress indicators in quest card
  elLanternPips.innerHTML = '';
  const pipEls = [];
  for (let i = 0; i < QUESTS.length; i++) {
    const pip = document.createElement('span');
    pip.className = 'lantern-pip';
    elLanternPips.appendChild(pip);
    pipEls.push(pip);
  }

  // ---- Pre-bake Top-Down Island Terrain Canvas (shared by Minimap & Parchment Map) ----
  const BAKE_SIZE = 512;
  const bakedTerrain = document.createElement('canvas');
  bakedTerrain.width = BAKE_SIZE;
  bakedTerrain.height = BAKE_SIZE;

  function bakeIslandMap() {
    const ctx = bakedTerrain.getContext('2d');
    const img = ctx.createImageData(BAKE_SIZE, BAKE_SIZE);
    const data = img.data;
    const normal = new THREE.Vector3();

    for (let py = 0; py < BAKE_SIZE; py++) {
      const wz = (py / (BAKE_SIZE - 1)) * WORLD_SIZE - HALF_WORLD;
      for (let px = 0; px < BAKE_SIZE; px++) {
        const wx = (px / (BAKE_SIZE - 1)) * WORLD_SIZE - HALF_WORLD;
        const h = getTerrainHeight(wx, wz);
        const idx = (py * BAKE_SIZE + px) * 4;

        if (h < WATER_LEVEL) {
          // Warm stylized sea & river colour with soft shallow shoreline highlight
          const shallow = Math.max(0, Math.min(1, (h + 4.5) / 4.5));
          const r = Math.round(48 + shallow * 52);
          const g = Math.round(112 + shallow * 64);
          const b = Math.round(132 + shallow * 46);
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        } else {
          getTerrainNormal(wx, wz, normal);
          const slope = 1 - normal.y;
          const roadDist = getRoadDistance(wx, wz);
          const [cr, cg, cb] = getTerrainColorRGB(wx, wz, h, slope, roadDist);
          // Subtle NW-SE hillshade relief for cartographic beauty
          const shade = 0.84 + (normal.x * 0.25 - normal.z * 0.25 + normal.y * 0.16);
          data[idx] = Math.min(255, Math.max(0, Math.round(cr * 255 * shade)));
          data[idx + 1] = Math.min(255, Math.max(0, Math.round(cg * 255 * shade)));
          data[idx + 2] = Math.min(255, Math.max(0, Math.round(cb * 255 * shade)));
          data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw crisp shoreline & crisp road overlays onto baked map
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const toPx = (wx, wz) => [
      ((wx + HALF_WORLD) / WORLD_SIZE) * BAKE_SIZE,
      ((wz + HALF_WORLD) / WORLD_SIZE) * BAKE_SIZE,
    ];

    // River overlay highlight
    ctx.beginPath();
    wd.riverPoints.forEach(([rx, rz], i) => {
      const [x, y] = toPx(rx, rz);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(84, 168, 178, 0.72)';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Dirt road network outline + pale centre track
    for (const pts of Object.values(wd.sampledRoads)) {
      ctx.beginPath();
      pts.forEach(([rx, rz], i) => {
        const [x, y] = toPx(rx, rz);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(130, 92, 54, 0.82)';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(235, 206, 158, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }
  bakeIslandMap();

  // Draw small recognizable landmark icon on either minimap or parchment map
  function drawLandmarkIcon(ctx, lm, x, y, scale = 1, activeDest = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (activeDest) {
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 212, 92, 0.34)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffe384';
      ctx.stroke();
    }

    // Dark badge circle
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#2d211b';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = lm.color;
    ctx.stroke();

    // Inner symbol glyph
    ctx.fillStyle = lm.color;
    ctx.strokeStyle = lm.color;
    ctx.lineWidth = 1.4;
    if (lm.icon === 'village') {
      ctx.beginPath();
      ctx.moveTo(-3.5, 0.5);
      ctx.lineTo(0, -3.5);
      ctx.lineTo(3.5, 0.5);
      ctx.lineTo(3.5, 3.5);
      ctx.lineTo(-3.5, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (lm.icon === 'bridge') {
      ctx.beginPath();
      ctx.arc(0, 2.5, 3.5, Math.PI, 0);
      ctx.stroke();
    } else if (lm.icon === 'windmill') {
      ctx.beginPath();
      ctx.moveTo(-3.5, -3.5);
      ctx.lineTo(3.5, 3.5);
      ctx.moveTo(3.5, -3.5);
      ctx.lineTo(-3.5, 3.5);
      ctx.stroke();
    } else if (lm.icon === 'lighthouse') {
      ctx.beginPath();
      ctx.moveTo(-2, 3.5);
      ctx.lineTo(-1, -3.5);
      ctx.lineTo(1, -3.5);
      ctx.lineTo(2, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (lm.icon === 'shrine') {
      ctx.fillRect(-3.8, -2.8, 7.6, 1.3);
      ctx.fillRect(-2.4, -2.0, 1.2, 5.2);
      ctx.fillRect(1.2, -2.0, 1.2, 5.2);
    } else if (lm.icon === 'farm') {
      ctx.fillRect(-3.5, 1.2, 7, 1.3);
      ctx.fillRect(-3.5, -1.5, 7, 1.3);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayerArrow(ctx, x, y, yaw, size = 8) {
    ctx.save();
    ctx.translate(x, y);
    // In world coords: yaw=0 faces +Z (down on north-up map), yaw=PI/2 faces +X (right)
    ctx.rotate(-yaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.15);
    ctx.lineTo(size * 0.78, size * 0.85);
    ctx.lineTo(0, size * 0.35);
    ctx.lineTo(-size * 0.78, size * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#fff5d6';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#3a2216';
    ctx.stroke();
    ctx.restore();
  }

  // Preferred minimap label anchor offsets that naturally fan outward from the central valley
  const MINIMAP_LABEL_PREFS = {
    village: [-8, 17],
    bridge: [-4, -12],
    farm: [8, 17],
    windmill: [10, 16],
    shrine: [0, 17],
    lighthouse: [-14, 16],
    harbour: [0, -12],
  };

  function rectOverlapArea(a, b) {
    const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    if (ox <= 0) return 0;
    const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
    return oy > 0 ? ox * oy : 0;
  }

  function circleOverflowPenalty(box, half, safeR) {
    const corners = [
      [box.x1, box.y1],
      [box.x2, box.y1],
      [box.x1, box.y2],
      [box.x2, box.y2],
    ];
    let penalty = 0;
    for (let i = 0; i < corners.length; i++) {
      const dist = Math.hypot(corners[i][0] - half, corners[i][1] - half);
      if (dist > safeR) penalty += dist - safeR;
    }
    return penalty;
  }

  // Deterministic collision-free label placement inside the circular minimap rim
  function placeMinimapLabels(ctx, visibleLandmarks, occupiedBoxes, routePointsPx, half, size) {
    const safeR = half - 8;
    const placements = [];

    // Place active destination first, then landmarks nearest the rim (most constrained)
    const ordered = [...visibleLandmarks].sort((a, b) => {
      if (a.isDest !== b.isDest) return a.isDest ? -1 : 1;
      return b.distFromCenter - a.distFromCenter;
    });

    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      const { lm, lx, ly, isDest } = item;
      const lw = ctx.measureText(lm.shortName).width;
      const halfBoxW = lw * 0.5 + 3;
      const pref = MINIMAP_LABEL_PREFS[lm.id] || [0, 17];

      // Vector nudging label gently inward toward minimap center for rim-adjacent landmarks
      const toCenterX = half - lx;
      const toCenterY = half - ly;
      const toCenterLen = Math.hypot(toCenterX, toCenterY) || 1;
      const inwardX = (toCenterX / toCenterLen) * 19;
      const inwardY = (toCenterY / toCenterLen) * 17;

      const candidateOffsets = [
        pref,
        [0, 17],
        [0, -12],
        [lw * 0.5 + 11, 4],
        [-(lw * 0.5 + 11), 4],
        [-lw * 0.36, 17],
        [lw * 0.36, 17],
        [-lw * 0.36, -12],
        [lw * 0.36, -12],
        [inwardX, inwardY + 4],
        [0, 25],
        [0, -21],
      ];

      let best = null;
      for (let c = 0; c < candidateOffsets.length; c++) {
        const rawX = lx + candidateOffsets[c][0];
        const rawY = ly + candidateOffsets[c][1];

        // Clamp baseline vertically inside circle, then horizontally inside the chord width
        const cy = Math.max(half - safeR + 12, Math.min(half + safeR - 4, rawY));
        const maxYDist = Math.max(Math.abs(cy - 11 - half), Math.abs(cy + 3 - half));
        const chordHalf = Math.sqrt(Math.max(0, safeR * safeR - maxYDist * maxYDist));
        let cx = rawX;
        if (chordHalf > halfBoxW) {
          cx = Math.max(half - chordHalf + halfBoxW, Math.min(half + chordHalf - halfBoxW, rawX));
        } else {
          cx = half;
        }

        const box = { x1: cx - halfBoxW, y1: cy - 11, x2: cx + halfBoxW, y2: cy + 3 };
        let overlapSum = 0;
        for (let b = 0; b < occupiedBoxes.length; b++) {
          overlapSum += rectOverlapArea(box, occupiedBoxes[b]);
        }

        const rimOverflow = circleOverflowPenalty(box, half, safeR);

        // Mild penalty for sitting on top of the active golden quest line
        let routeHits = 0;
        for (let r = 0; r < routePointsPx.length; r++) {
          const rx = routePointsPx[r][0];
          const ry = routePointsPx[r][1];
          if (rx >= box.x1 && rx <= box.x2 && ry >= box.y1 && ry <= box.y2) {
            routeHits++;
          }
        }

        const anchorDist = Math.hypot(cx - lx, (cy - 4) - ly);
        const score = overlapSum * 120 + rimOverflow * 240 + routeHits * 7 + anchorDist * 0.22 + c * 1.1;
        if (!best || score < best.score) {
          best = { lm, lx, ly, cx, cy, isDest, box, score };
        }
      }

      if (best) {
        occupiedBoxes.push({
          x1: best.box.x1 - 2,
          y1: best.box.y1 - 2,
          x2: best.box.x2 + 2,
          y2: best.box.y2 + 2,
        });
        placements.push(best);
      }
    }
    return placements;
  }

  function drawMinimap(playerState, questState, time) {
    const ctx = elMinimapCanvas.getContext('2d');
    const size = elMinimapCanvas.width;
    const half = size * 0.5;
    // Show ~650 world units across the circular minimap so active routes & destination stay comfortably inside
    const viewWorldRadius = 325;
    const pxPerWorld = half / viewWorldRadius;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Ocean fill behind baked terrain edges
    ctx.fillStyle = '#307084';
    ctx.fillRect(0, 0, size, size);

    // Draw baked terrain centered on player (north-up)
    const toMini = (wx, wz) => [
      half + (wx - playerState.pos.x) * pxPerWorld,
      half + (wz - playerState.pos.z) * pxPerWorld,
    ];
    const [originX, originY] = toMini(-HALF_WORLD, -HALF_WORLD);
    const drawW = WORLD_SIZE * pxPerWorld;
    ctx.drawImage(bakedTerrain, originX, originY, drawW, drawW);

    // Layer 1: Golden quest route line with soft outer glow & high-contrast border
    const routePointsPx = [];
    if (questState.activeRoute.length > 1 && !questState.finished) {
      ctx.save();
      ctx.beginPath();
      questState.activeRoute.forEach(([rx, rz], i) => {
        const [mx, my] = toMini(rx, rz);
        routePointsPx.push([mx, my]);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 206, 72, 0.42)';
      ctx.lineWidth = 11.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 22, 9, 0.9)';
      ctx.lineWidth = 7.0;
      ctx.stroke();
      ctx.strokeStyle = '#ffdc64';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -time * 14;
      ctx.strokeStyle = '#fff8dc';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Layer 2: Double-ring pulsing destination halo (drawn under icons & labels)
      const [dx, dy] = toMini(questState.destination.x, questState.destination.z);
      const pulsePhase = 0.5 + 0.5 * Math.sin(time * 4.0);
      const outerR = 12.5 + pulsePhase * 5.2;
      ctx.beginPath();
      ctx.arc(dx, dy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 214, 90, ${(0.24 - pulsePhase * 0.08).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 234, 136, ${(0.92 - pulsePhase * 0.25).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dx, dy, 9.4, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff5c8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Seed occupied bounding boxes: player arrow, bezel badges, horse dot & all visible landmark icons
    const occupiedBoxes = [
      { x1: half - 13, y1: half - 13, x2: half + 13, y2: half + 13 }, // Center player arrow
      { x1: half - 18, y1: 0, x2: half + 18, y2: 18 },               // Top 'N' rim badge
      { x1: half - 46, y1: size - 19, x2: half + 46, y2: size },     // Bottom 'M · World Map' badge
    ];

    // Layer 3: All visible landmark icons
    const visibleLandmarks = [];
    for (const lm of LANDMARKS) {
      const [lx, ly] = toMini(lm.x, lm.z);
      const distFromCenter = Math.hypot(lx - half, ly - half);
      if (distFromCenter > half - 10) continue;
      const isDest = !questState.finished && questState.destination.id === lm.id;
      drawLandmarkIcon(ctx, lm, lx, ly, isDest ? 1.05 : 0.94, isDest);
      const pad = isDest ? 10 : 8.5;
      occupiedBoxes.push({ x1: lx - pad, y1: ly - pad, x2: lx + pad, y2: ly + pad });
      visibleLandmarks.push({ lm, lx, ly, isDest, distFromCenter });
    }

    // Horse waiting dot (when dismounted)
    if (!playerState.mounted) {
      const [hx, hy] = toMini(playerState.horsePos.x, playerState.horsePos.z);
      if (Math.hypot(hx - half, hy - half) < half - 8) {
        ctx.beginPath();
        ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = '#d98a4a';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#fff5dc';
        ctx.stroke();
        occupiedBoxes.push({ x1: hx - 7, y1: hy - 7, x2: hx + 7, y2: hy + 7 });
      }
    }

    // Layer 4: Player directional arrow at center with subtle halo so heading reads instantly
    ctx.beginPath();
    ctx.arc(half, half, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(34, 20, 12, 0.28)';
    ctx.fill();
    drawPlayerArrow(ctx, half, half, playerState.yaw, 8.4);

    // Layer 5: Collision-avoided, rim-clamped landmark labels drawn crisp & unobstructed on top
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const placedLabels = placeMinimapLabels(ctx, visibleLandmarks, occupiedBoxes, routePointsPx, half, size);
    for (let i = 0; i < placedLabels.length; i++) {
      const pl = placedLabels[i];
      ctx.lineWidth = 3.8;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(24, 15, 10, 0.94)';
      ctx.strokeText(pl.lm.shortName, pl.cx, pl.cy);
      ctx.fillStyle = pl.isDest ? '#ffe688' : '#fff6e2';
      ctx.fillText(pl.lm.shortName, pl.cx, pl.cy);
    }

    ctx.restore();
  }

  function drawWorldMap(playerState, questState, time) {
    const canvas = elWorldMapCanvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(640, Math.round(rect.width * dpr));
    const targetH = Math.max(420, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Warm parchment ocean backdrop with subtle nautical rings
    const bgGrad = ctx.createRadialGradient(W * 0.54, H * 0.5, 40, W * 0.54, H * 0.5, Math.max(W, H) * 0.65);
    bgGrad.addColorStop(0, '#5a8f9a');
    bgGrad.addColorStop(0.55, '#417684');
    bgGrad.addColorStop(1, '#2b5564');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle cartography grid & latitude rings
    ctx.strokeStyle = 'rgba(246, 224, 182, 0.14)';
    ctx.lineWidth = 1 * dpr;
    const gridStep = 64 * dpr;
    for (let x = gridStep; x < W; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = gridStep; y < H; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Fit full island prominently inside canvas (shifted slightly right so top-left quest card never crowds labels)
    const pad = 28 * dpr;
    const mapSize = Math.min(W - pad * 2, H - pad * 2) * 1.22;
    const offsetX = W * 0.54 - mapSize * 0.5;
    const offsetY = H * 0.51 - mapSize * 0.5;

    // Soft parchment vignette around island frame
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.drawImage(bakedTerrain, offsetX, offsetY, mapSize, mapSize);
    ctx.restore();

    // Warm parchment paper tint wash over terrain for cohesive illustrated atlas look
    ctx.save();
    ctx.fillStyle = 'rgba(236, 204, 148, 0.14)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    const toMap = (wx, wz) => [
      offsetX + ((wx + HALF_WORLD) / WORLD_SIZE) * mapSize,
      offsetY + ((wz + HALF_WORLD) / WORLD_SIZE) * mapSize,
    ];

    // Water region labels in italic serif
    ctx.save();
    ctx.font = `italic ${Math.round(13 * dpr)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(248, 232, 198, 0.62)';
    ctx.textAlign = 'center';
    const [lx1, ly1] = toMap(-260, -280);
    ctx.fillText('Northern Sea', lx1, ly1);
    const [lx2, ly2] = toMap(260, 210);
    ctx.fillText('Golden Bay', lx2, ly2);
    const [lx3, ly3] = toMap(-14, 112);
    ctx.fillText('Mirror Lake', lx3, ly3);
    ctx.restore();

    // Active quest golden route line (with soft outer aura for clear cartographic contrast)
    if (questState.activeRoute.length > 1 && !questState.finished) {
      ctx.save();
      ctx.beginPath();
      questState.activeRoute.forEach(([rx, rz], i) => {
        const [mx, my] = toMap(rx, rz);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 210, 76, 0.36)';
      ctx.lineWidth = 13.0 * dpr;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(48, 25, 10, 0.88)';
      ctx.lineWidth = 8.0 * dpr;
      ctx.stroke();
      ctx.strokeStyle = '#ffdc66';
      ctx.lineWidth = 4.6 * dpr;
      ctx.stroke();
      ctx.setLineDash([8 * dpr, 7 * dpr]);
      ctx.lineDashOffset = -time * 18 * dpr;
      ctx.strokeStyle = '#fff9de';
      ctx.lineWidth = 2.1 * dpr;
      ctx.stroke();
      ctx.restore();

      // Double-ring pulsing destination halo
      const [dx, dy] = toMap(questState.destination.x, questState.destination.z);
      const pr = (16 + Math.sin(time * 4) * 4.2) * dpr;
      ctx.beginPath();
      ctx.arc(dx, dy, pr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 214, 90, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#ffe894';
      ctx.lineWidth = 2.8 * dpr;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dx, dy, 11.5 * dpr, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff7d4';
      ctx.lineWidth = 1.6 * dpr;
      ctx.stroke();
    }

    // All 7 landmarks with crisp icons first, then collision-free clamped parchment nameplates
    const labelOffsets = {
      village: [-12, 26],
      bridge: [0, -22],
      farm: [14, 26],
      windmill: [30, 22],
      shrine: [0, -24],
      lighthouse: [-18, -24],
      harbour: [-12, 26],
    };
    const [px, py] = toMap(playerState.pos.x, playerState.pos.z);

    // Reserve UI badge zones, landmark icon boxes & player marker so world map labels never collide
    const worldOccupied = [
      { x1: 0, y1: 0, x2: Math.min(W * 0.34, 330 * dpr), y2: 195 * dpr }, // Top-left quest card overlay area
      { x1: W * 0.5 - 125 * dpr, y1: 0, x2: W * 0.5 + 125 * dpr, y2: 52 * dpr }, // Map header badge
      { x1: W - 115 * dpr, y1: H - 115 * dpr, x2: W, y2: H }, // Bottom-right compass rose
      { x1: 0, y1: H - 54 * dpr, x2: 330 * dpr, y2: H }, // Bottom-left legend bar
      { x1: px - 16 * dpr, y1: py - 16 * dpr, x2: px + 16 * dpr, y2: py + 16 * dpr }, // Player arrow
    ];

    const worldLmItems = [];
    for (const lm of LANDMARKS) {
      const [mx, my] = toMap(lm.x, lm.z);
      const isDest = !questState.finished && questState.destination.id === lm.id;
      drawLandmarkIcon(ctx, lm, mx, my, (isDest ? 1.45 : 1.35) * dpr, isDest);
      worldOccupied.push({ x1: mx - 13 * dpr, y1: my - 13 * dpr, x2: mx + 13 * dpr, y2: my + 13 * dpr });
      worldLmItems.push({ lm, mx, my, isDest });
    }

    // Horse waiting marker
    if (!playerState.mounted) {
      const [hx, hy] = toMap(playerState.horsePos.x, playerState.horsePos.z);
      ctx.beginPath();
      ctx.arc(hx, hy, 6.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#cf7d3e';
      ctx.fill();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = '#fff5dc';
      ctx.stroke();
    }

    // Player marker with crisp luminous ring & directional courier arrow
    ctx.beginPath();
    ctx.arc(px, py, 14.5 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 240, 185, 0.34)';
    ctx.fill();
    ctx.lineWidth = 1.8 * dpr;
    ctx.strokeStyle = 'rgba(255, 248, 214, 0.88)';
    ctx.stroke();
    drawPlayerArrow(ctx, px, py, playerState.yaw, 11.8 * dpr);

    // Place parchment nameplates with collision avoidance & canvas-edge clamping
    ctx.font = `700 ${Math.round(13.5 * dpr)}px Georgia, serif`;
    ctx.textAlign = 'center';
    const margin = 12 * dpr;
    const boxH = 22 * dpr;
    const sortedWorldLms = [...worldLmItems].sort((a, b) => (a.isDest === b.isDest ? 0 : a.isDest ? -1 : 1));
    for (const item of sortedWorldLms) {
      const { lm, mx, my, isDest } = item;
      const textW = ctx.measureText(lm.name).width + 14 * dpr;
      const pref = labelOffsets[lm.id] || [0, 24];
      const candidates = [
        pref,
        [0, 26],
        [0, -24],
        [textW / (2 * dpr) + 16, 4],
        [-(textW / (2 * dpr) + 16), 4],
        [-20, 26],
        [20, 26],
        [-20, -24],
        [20, -24],
      ];

      let best = null;
      for (let c = 0; c < candidates.length; c++) {
        const tx = Math.max(
          margin + textW * 0.5,
          Math.min(W - margin - textW * 0.5, mx + candidates[c][0] * dpr)
        );
        const ty = Math.max(
          margin + boxH * 0.8,
          Math.min(H - margin - boxH * 0.4, my + candidates[c][1] * dpr)
        );
        const box = {
          x1: tx - textW * 0.5,
          y1: ty - boxH * 0.72,
          x2: tx + textW * 0.5,
          y2: ty + boxH * 0.28,
        };
        let overlap = 0;
        for (let b = 0; b < worldOccupied.length; b++) {
          overlap += rectOverlapArea(box, worldOccupied[b]);
        }
        const score = overlap * 10 + c * 4;
        if (!best || score < best.score) {
          best = { tx, ty, box, score };
        }
      }

      worldOccupied.push({
        x1: best.box.x1 - 4 * dpr,
        y1: best.box.y1 - 4 * dpr,
        x2: best.box.x2 + 4 * dpr,
        y2: best.box.y2 + 4 * dpr,
      });

      ctx.fillStyle = isDest ? 'rgba(66, 38, 16, 0.94)' : 'rgba(42, 30, 22, 0.88)';
      ctx.strokeStyle = isDest ? '#ffd866' : 'rgba(235, 204, 152, 0.7)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.roundRect(best.box.x1, best.box.y1, textW, boxH, 6 * dpr);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDest ? '#ffe894' : '#fdf1d6';
      ctx.fillText(lm.name, best.tx, best.ty + 1 * dpr);
    }

    // Decorative Compass Rose in bottom-right corner
    const crX = W - 64 * dpr;
    const crY = H - 64 * dpr;
    const crR = 30 * dpr;
    ctx.save();
    ctx.translate(crX, crY);
    ctx.beginPath();
    ctx.arc(0, 0, crR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(38, 26, 20, 0.68)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 206, 146, 0.75)';
    ctx.lineWidth = 1.6 * dpr;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -crR * 0.8);
      ctx.lineTo(5 * dpr, 0);
      ctx.lineTo(0, -4 * dpr);
      ctx.closePath();
      ctx.fillStyle = i === 0 ? '#ffd866' : '#e6cfa3';
      ctx.fill();
      ctx.restore();
    }
    ctx.font = `700 ${Math.round(12 * dpr)}px Georgia, serif`;
    ctx.fillStyle = '#ffe594';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -crR - 6 * dpr);
    ctx.restore();
  }

  // ---- Top-Centre Compass Ribbon ----
  const COMPASS_POINTS = [
    { deg: 0, label: 'N', major: true },
    { deg: 45, label: 'NE', major: false },
    { deg: 90, label: 'E', major: true },
    { deg: 135, label: 'SE', major: false },
    { deg: 180, label: 'S', major: true },
    { deg: 225, label: 'SW', major: false },
    { deg: 270, label: 'W', major: true },
    { deg: 315, label: 'NW', major: false },
  ];

  // Pre-create reusable compass DOM ticks
  const compassCardinals = COMPASS_POINTS.map((cp) => {
    const el = document.createElement('span');
    el.className = cp.major ? 'compass-tick major' : 'compass-tick';
    el.textContent = cp.label;
    elCompassTrack.appendChild(el);
    return { ...cp, el };
  });

  const compassLandmarks = LANDMARKS.map((lm) => {
    const el = document.createElement('span');
    el.className = 'compass-lm';
    el.textContent = lm.shortName;
    elCompassTrack.appendChild(el);
    return { lm, el };
  });

  const compassDestEl = document.createElement('span');
  compassDestEl.className = 'compass-dest';
  compassDestEl.innerHTML = '&#9670;';
  elCompassTrack.appendChild(compassDestEl);

  function wrapDeg(d) {
    let r = ((d + 180) % 360 + 360) % 360 - 180;
    return r;
  }

  function updateCompass(playerState, questState) {
    // Camera forward heading in degrees clockwise from North (-Z):
    // forward = (-sin(camYaw), -cos(camYaw)) => bearing = atan2(-sin(camYaw), cos(camYaw)) = -camYaw
    const headingDeg = (-playerState.camYaw * 180) / Math.PI;
    const halfSpan = 85; // degrees visible to left and right of center
    const trackW = elCompassTrack.clientWidth || 380;
    const minLabelGapPx = 72;

    const placeItem = (el, worldBearingDeg, minFade = 0) => {
      const diff = wrapDeg(worldBearingDeg - headingDeg);
      if (Math.abs(diff) > halfSpan) {
        el.style.opacity = '0';
        return null;
      }
      const pct = 50 + (diff / halfSpan) * 50;
      el.style.left = `${pct.toFixed(1)}%`;
      const fade = Math.max(minFade, Math.min(1, (halfSpan - Math.abs(diff)) / 18));
      el.style.opacity = fade.toFixed(2);
      return (pct / 100) * trackW;
    };

    for (const c of compassCardinals) {
      placeItem(c.el, c.deg);
    }

    // Place destination diamond marker (clamped softly near edges if slightly off-ribbon)
    const placedXs = [];
    let destId = null;
    if (!questState.finished) {
      destId = questState.destination.id;
      const dx = questState.destination.x - playerState.pos.x;
      const dz = questState.destination.z - playerState.pos.z;
      const destBearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const destDiff = Math.max(-halfSpan + 5, Math.min(halfSpan - 5, wrapDeg(destBearing - headingDeg)));
      const destPct = 50 + (destDiff / halfSpan) * 50;
      compassDestEl.style.left = `${destPct.toFixed(1)}%`;
      compassDestEl.style.opacity = '1';
    } else {
      compassDestEl.style.opacity = '0';
    }

    // Build landmark candidates: destination always shown first, then remaining sorted by distance with >= 72px spacing
    const candidates = compassLandmarks.map((item) => {
      const dx = item.lm.x - playerState.pos.x;
      const dz = item.lm.z - playerState.pos.z;
      const dist = Math.hypot(dx, dz);
      const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const diff = wrapDeg(bearing - headingDeg);
      const isDest = destId !== null && destId === item.lm.id;
      item.el.classList.toggle('is-dest', isDest);
      return { item, dist, bearing, diff, isDest };
    });

    candidates.sort((a, b) => {
      if (a.isDest !== b.isDest) return a.isDest ? -1 : 1;
      return a.dist - b.dist;
    });

    for (const c of candidates) {
      if (c.isDest) {
        const clampedDiff = Math.max(-halfSpan + 8, Math.min(halfSpan - 8, c.diff));
        const pct = 50 + (clampedDiff / halfSpan) * 50;
        const px = (pct / 100) * trackW;
        c.item.el.style.left = `${pct.toFixed(1)}%`;
        c.item.el.style.opacity = '1';
        placedXs.push(px);
        continue;
      }
      if (Math.abs(c.diff) > halfSpan - 9) {
        c.item.el.style.opacity = '0';
        continue;
      }
      const pct = 50 + (c.diff / halfSpan) * 50;
      const px = (pct / 100) * trackW;
      const collides = placedXs.some((otherX) => Math.abs(px - otherX) < minLabelGapPx);
      if (collides) {
        c.item.el.style.opacity = '0';
      } else {
        c.item.el.style.left = `${pct.toFixed(1)}%`;
        const fade = Math.min(1, (halfSpan - 6 - Math.abs(c.diff)) / 16);
        c.item.el.style.opacity = fade.toFixed(2);
        placedXs.push(px);
      }
    }
  }

  function showToast(text, duration = 3.2) {
    elToast.textContent = text;
    elToast.classList.add('visible');
    toastTimer = duration;
  }

  function showBanner(title, subtitle, duration = 4.0) {
    elBannerTitle.textContent = title;
    elBannerSub.textContent = subtitle;
    elBanner.classList.add('visible');
    bannerTimer = duration;
  }

  function pulseFireflyCounter() {
    elFireflyPill.classList.remove('pulse');
    void elFireflyPill.offsetWidth;
    elFireflyPill.classList.add('pulse');
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function showFinale({ elapsedTime, fireflies, totalFireflies, viewpoints, totalViewpoints }) {
    elFinaleStats.innerHTML = `
      <div class="stat-row"><span>Journey Time</span><strong>${formatTime(elapsedTime)}</strong></div>
      <div class="stat-row"><span>Fireflies Gathered</span><strong>${fireflies} / ${totalFireflies}</strong></div>
      <div class="stat-row"><span>Viewpoints Found</span><strong>${viewpoints} / ${totalViewpoints}</strong></div>
    `;
    elFinaleOverlay.classList.add('visible');
  }

  // ---- Touch Device Detection, Virtual Joystick & Touch Action Buttons ----
  let joyPointerId = null;

  function activateTouchUi() {
    if (!document.body.classList.contains('shot-mode')) {
      document.body.classList.add('touch-active');
    }
  }
  window.addEventListener('touchstart', activateTouchUi, { passive: true, once: true });

  function resetTouchJoystick() {
    joyPointerId = null;
    if (elTouchJoystick) {
      elTouchJoystick.classList.remove('active', 'sprinting');
    }
    if (elTouchKnob) {
      elTouchKnob.style.transform = 'translate(-50%, -50%)';
    }
    onTouchMove?.(0, 0);
  }

  function updateTouchJoystick(clientX, clientY) {
    if (!elTouchJoystick || !elTouchKnob) return;
    const rect = elTouchJoystick.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const knobRadius = (elTouchKnob.offsetWidth || 48) * 0.5;
    const maxRadius = Math.max(16, rect.width * 0.5 - knobRadius - 3);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    elTouchKnob.style.transform = `translate(-50%, -50%) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    const nx = dx / maxRadius;
    const ny = -dy / maxRadius;
    const mag = Math.hypot(nx, ny);
    elTouchJoystick.classList.toggle('sprinting', mag >= 0.9);
    onTouchMove?.(nx, ny);
  }

  if (elTouchJoystick) {
    elTouchJoystick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === 'touch') activateTouchUi();
      if (joyPointerId !== null) return;
      joyPointerId = e.pointerId;
      try {
        elTouchJoystick.setPointerCapture?.(e.pointerId);
      } catch {}
      elTouchJoystick.classList.add('active');
      updateTouchJoystick(e.clientX, e.clientY);
    });

    window.addEventListener('pointermove', (e) => {
      if (joyPointerId === null || e.pointerId !== joyPointerId) return;
      updateTouchJoystick(e.clientX, e.clientY);
    });

    const handleJoyEnd = (e) => {
      if (joyPointerId !== null && e.pointerId === joyPointerId) {
        resetTouchJoystick();
      }
    };
    window.addEventListener('pointerup', handleJoyEnd);
    window.addEventListener('pointercancel', handleJoyEnd);
    window.addEventListener('blur', resetTouchJoystick);
  }

  function bindTouchAction(btn, onPress) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === 'touch') activateTouchUi();
      btn.classList.add('pressed');
      try {
        btn.setPointerCapture?.(e.pointerId);
      } catch {}
      onPress();
    });
    const clearPressed = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', clearPressed);
    btn.addEventListener('pointercancel', clearPressed);
    btn.addEventListener('lostpointercapture', clearPressed);
  }

  bindTouchAction(elTouchJumpBtn, () => onTouchJump?.());
  bindTouchAction(elTouchMountBtn, () => onTouchMount?.());
  bindTouchAction(elTouchMapBtn, () => {
    if (elHud.classList.contains('visible')) toggleWorldMap();
  });

  function setTitleFirstDelivery(playerState, questState) {
    if (!elTitleFirstDelivery || !playerState || !questState || questState.finished) return;
    const dist = Math.round(
      Math.hypot(playerState.pos.x - questState.destination.x, playerState.pos.z - questState.destination.z)
    );
    elTitleFirstDelivery.textContent = `First delivery: ${questState.destination.name} · ${dist}m`;
    if (elQuestDist) elQuestDist.textContent = `${dist} m`;
  }

  function setWorldMapOpen(open) {
    worldMapOpen = open;
    if (open) {
      resetTouchJoystick();
      elTouchMapBtn?.classList.remove('pressed');
    }
    elWorldMapOverlay.classList.toggle('visible', open);
    elWorldMapOverlay.style.display = open ? 'flex' : 'none';
    document.body.classList.toggle('map-open', open);
    if (elCanvas) {
      elCanvas.style.filter = open ? 'blur(2.5px) brightness(0.92)' : 'none';
    }
    onMapToggle?.(open);
  }

  function toggleWorldMap() {
    setWorldMapOpen(!worldMapOpen);
    return worldMapOpen;
  }

  function hideTitleOverlay() {
    elTitle.classList.add('hidden');
    elTitle.style.display = 'none';
    elHud.classList.add('visible');
    if (elCanvas && !worldMapOpen) {
      elCanvas.style.filter = 'none';
    }
  }

  function setMuteDisplay(muted) {
    elMuteStatus.textContent = muted ? 'Sound: Off (N)' : 'Sound: On (N)';
  }

  elStartBtn.addEventListener('click', () => {
    elStartBtn.blur();
    hideTitleOverlay();
    onStartGame?.();
  });

  elMapCloseBtn.addEventListener('click', () => {
    elMapCloseBtn.blur();
    setWorldMapOpen(false);
  });
  elFinaleContinue.addEventListener('click', () => {
    elFinaleContinue.blur();
    elFinaleOverlay.classList.remove('visible');
  });

  function update(dt, time, playerState, questState, interactionState = null) {
    // Quest card info
    elLanternCount.textContent = `${questState.completedCount}/${QUESTS.length}`;
    for (let i = 0; i < pipEls.length; i++) {
      pipEls[i].classList.toggle('lit', i < questState.completedCount);
      pipEls[i].classList.toggle('active', !questState.finished && i === questState.questIndex);
    }

    if (questState.finished) {
      elQuestTitle.textContent = 'Festival Complete';
      elQuestDest.textContent = 'Lantern Vale — Free Roam';
      elQuestDist.textContent = '5/5 Lit';
      elQuestDesc.textContent = 'Fireworks glow over Lantern Village. Explore the valley at leisure.';
    } else {
      const q = QUESTS[questState.questIndex];
      const dist = Math.round(Math.hypot(playerState.pos.x - questState.destination.x, playerState.pos.z - questState.destination.z));
      elQuestTitle.textContent = q.title;
      elQuestDest.textContent = questState.destination.name;
      elQuestDist.textContent = `${dist} m`;
      elQuestDesc.textContent = q.task;
    }

    // Firefly counter & stamina (with infinite golden stamina indicator at 40/40)
    elFireflyCount.textContent = `${questState.firefliesCollected} / ${questState.totalFireflies}`;
    elStaminaFill.style.width = `${Math.round(playerState.stamina * 100)}%`;
    elStaminaFill.classList.toggle('infinite', !!playerState.infiniteStamina);
    if (elStaminaLabel) {
      elStaminaLabel.textContent = playerState.infiniteStamina ? 'Stamina ∞' : 'Stamina';
    }

    // Contextual high-priority interaction prompt (Deliver > Talk to NPC)
    const canDeliver = !!interactionState?.canDeliver;
    const nearNpc = interactionState?.nearNpc || null;
    if (elInteractPrompt) {
      if (canDeliver) {
        elInteractPrompt.textContent = 'Press F to deliver the lantern';
        elInteractPrompt.classList.add('visible');
      } else if (nearNpc) {
        elInteractPrompt.textContent = 'Press F to talk';
        elInteractPrompt.classList.add('visible');
      } else {
        elInteractPrompt.classList.remove('visible');
      }
    }

    // Contextual mount/dismount badge
    if (playerState.mounted) {
      elMountHint.textContent = 'Riding Horse · Shift Gallop · F Dismount';
      elMountHint.classList.add('visible');
    } else if (playerState.nearHorse) {
      elMountHint.textContent = 'Press F to mount your horse';
      elMountHint.classList.add('visible');
    } else {
      elMountHint.classList.remove('visible');
    }

    // Touch action button reuses unified F-key interaction priority: Deliver > Talk > Mount/Dismount
    if (elTouchMountBtn && elTouchMountLabel) {
      const nextLabel = canDeliver
        ? 'Deliver'
        : nearNpc
          ? 'Talk'
          : playerState.mounted
            ? 'Dismount'
            : 'Mount';
      if (elTouchMountLabel.textContent !== nextLabel) {
        elTouchMountLabel.textContent = nextLabel;
      }
      const hasPriorityAction = canDeliver || !!nearNpc;
      elTouchMountBtn.classList.toggle('is-mounted', !hasPriorityAction && playerState.mounted);
      elTouchMountBtn.classList.toggle('can-mount', hasPriorityAction || (!playerState.mounted && playerState.nearHorse));
      elTouchMountBtn.classList.toggle('is-far', !hasPriorityAction && !playerState.mounted && !playerState.nearHorse);
    }

    // Toasts & banners decay
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) elToast.classList.remove('visible');
    }
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) elBanner.classList.remove('visible');
    }

    updateCompass(playerState, questState);
    drawMinimap(playerState, questState, time);
    if (worldMapOpen) {
      drawWorldMap(playerState, questState, time);
    }
  }

  return {
    hideTitleOverlay,
    setTitleFirstDelivery,
    setWorldMapOpen,
    toggleWorldMap,
    isWorldMapOpen: () => worldMapOpen,
    showToast,
    showBanner,
    pulseFireflyCounter,
    showFinale,
    setMuteDisplay,
    update,
    drawWorldMap,
  };
}

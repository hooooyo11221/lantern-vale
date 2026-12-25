// HUD controller: quest card, time-of-day clock, horse-race split timer, compass, circular minimap, parchment world map & touch UI
import * as THREE from 'three';
import { HALF_WORLD, LANDMARKS, QUESTS, WATER_LEVEL, WORLD_SIZE } from './config.js';
import { buildWorldData, getRoadDistance, getTerrainColorRGB, getTerrainHeight, getTerrainNormal } from './terrain.js';

function drawCircle(ctx, x, y, r, fill, stroke = null, lw = 1.6) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function rectOverlapArea(a, b) {
  const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  if (ox <= 0) return 0;
  const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return oy > 0 ? ox * oy : 0;
}

function wrapDeg(d) {
  return ((d + 180) % 360 + 360) % 360 - 180;
}

function bearingArrow(relDeg) {
  const dirs = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  return dirs[Math.round((((relDeg % 360) + 360) % 360) / 45) % 8];
}

export function createHud({ onStartGame, onToggleMute, onMapToggle, onTouchMove, onTouchJump, onTouchMount }) {
  const wd = buildWorldData();
  const $ = (id) => document.getElementById(id);
  const elCanvas = $('game-canvas'), elTitle = $('title-overlay'), elTitleFirstDelivery = $('title-first-delivery');
  const elStartBtn = $('start-btn'), elHud = $('hud'), elQuestTitle = $('quest-title'), elQuestDest = $('quest-dest');
  const elQuestDist = $('quest-dist'), elQuestDesc = $('quest-desc'), elLanternPips = $('lantern-pips');
  const elLanternCount = $('lantern-count'), elCompassTrack = $('compass-track'), elFireflyCount = $('firefly-count');
  const elFireflyPill = $('firefly-pill'), elTimeIcon = $('time-icon'), elTimePhase = $('time-phase');
  const elTimeClock = $('time-clock'), elRaceHud = $('race-hud'), elRaceGate = $('race-gate');
  const elRaceTime = $('race-time'), elRaceDir = $('race-dir'), elStaminaFill = $('stamina-fill');
  const elStaminaLabel = $('stamina-label'), elInteractPrompt = $('interact-prompt'), elMountHint = $('mount-hint');
  const elMuteStatus = $('mute-status'), elToast = $('toast-box'), elBanner = $('delivery-banner');
  const elBannerTitle = $('banner-title'), elBannerSub = $('banner-sub'), elWorldMapOverlay = $('world-map-overlay');
  const elWorldMapCanvas = $('world-map-canvas'), elMapCloseBtn = $('map-close-btn'), elMinimapCanvas = $('minimap-canvas');
  const elFinaleOverlay = $('finale-overlay'), elFinaleStats = $('finale-stats'), elFinaleContinue = $('finale-continue-btn');
  const elTouchJoystick = $('touch-joystick'), elTouchKnob = $('touch-joystick-knob'), elTouchJumpBtn = $('touch-jump-btn');
  const elTouchMountBtn = $('touch-mount-btn'), elTouchMountLabel = $('touch-mount-label'), elTouchMapBtn = $('touch-map-btn');

  let worldMapOpen = false, toastTimer = 0, bannerTimer = 0, joyPointerId = null;
  elLanternPips.innerHTML = '';
  const pipEls = QUESTS.map(() => {
    const pip = document.createElement('span');
    pip.className = 'lantern-pip';
    elLanternPips.appendChild(pip);
    return pip;
  });

  // ---- Core HUD Feedback, Clock, Race Timer & Prompt Updates ----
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
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }
  function showFinale({ elapsedTime, fireflies, totalFireflies, viewpoints, totalViewpoints }) {
    elFinaleStats.innerHTML = `
      <div class="stat-row"><span>Journey Time</span><strong>${formatTime(elapsedTime)}</strong></div>
      <div class="stat-row"><span>Fireflies Gathered</span><strong>${fireflies} / ${totalFireflies}</strong></div>
      <div class="stat-row"><span>Viewpoints Found</span><strong>${viewpoints} / ${totalViewpoints}</strong></div>`;
    elFinaleOverlay.classList.add('visible');
  }
  function setMuteDisplay(muted) {
    elMuteStatus.textContent = muted ? 'Sound: Off (N)' : 'Sound: On (N)';
  }
  function setTimeOfDay(label = 'Dusk', iconKind = 'dusk', clockText = '18:30') {
    if (elTimePhase && elTimePhase.textContent !== label) elTimePhase.textContent = label;
    if (elTimeClock && elTimeClock.textContent !== clockText) elTimeClock.textContent = clockText;
    if (elTimeIcon) {
      const cls = `time-icon ${iconKind}`;
      if (elTimeIcon.className !== cls) elTimeIcon.className = cls;
    }
  }
  function setTitleFirstDelivery(playerState, questState) {
    if (!elTitleFirstDelivery || !playerState || !questState || questState.finished) return;
    const dist = Math.round(Math.hypot(playerState.pos.x - questState.destination.x, playerState.pos.z - questState.destination.z));
    elTitleFirstDelivery.textContent = `First delivery: ${questState.destination.name} · ${dist}m`;
    if (elQuestDist) elQuestDist.textContent = `${dist} m`;
  }
  function hideTitleOverlay() {
    elTitle.classList.add('hidden');
    elTitle.style.display = 'none';
    elHud.classList.add('visible');
    if (elCanvas && !worldMapOpen) elCanvas.style.filter = 'none';
  }
  function resetTouchJoystick() {
    joyPointerId = null;
    elTouchJoystick?.classList.remove('active', 'sprinting');
    if (elTouchKnob) elTouchKnob.style.transform = 'translate(-50%, -50%)';
    onTouchMove?.(0, 0);
  }
  function setWorldMapOpen(open) {
    worldMapOpen = open;
    if (open) { resetTouchJoystick(); elTouchMapBtn?.classList.remove('pressed'); }
    elWorldMapOverlay.classList.toggle('visible', open);
    elWorldMapOverlay.style.display = open ? 'flex' : 'none';
    document.body.classList.toggle('map-open', open);
    if (elCanvas) elCanvas.style.filter = open ? 'blur(2.5px) brightness(0.92)' : 'none';
    onMapToggle?.(open);
  }
  function toggleWorldMap() { setWorldMapOpen(!worldMapOpen); return worldMapOpen; }

  elStartBtn.addEventListener('click', () => { elStartBtn.blur(); hideTitleOverlay(); onStartGame?.(); });
  elMapCloseBtn.addEventListener('click', () => { elMapCloseBtn.blur(); setWorldMapOpen(false); });
  elFinaleContinue.addEventListener('click', () => { elFinaleContinue.blur(); elFinaleOverlay.classList.remove('visible'); });

  // ---- Top-Centre Compass Ribbon ----
  const compassCardinals = [
    [0, 'N', 1], [45, 'NE', 0], [90, 'E', 1], [135, 'SE', 0],
    [180, 'S', 1], [225, 'SW', 0], [270, 'W', 1], [315, 'NW', 0],
  ].map(([deg, label, major]) => {
    const el = document.createElement('span');
    el.className = major ? 'compass-tick major' : 'compass-tick';
    el.textContent = label;
    elCompassTrack.appendChild(el);
    return { deg, el };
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

  function updateCompass(playerState, questState) {
    const headingDeg = (-playerState.camYaw * 180) / Math.PI;
    const halfSpan = 85, trackW = elCompassTrack.clientWidth || 380;
    for (const c of compassCardinals) {
      const diff = wrapDeg(c.deg - headingDeg);
      if (Math.abs(diff) > halfSpan) { c.el.style.opacity = '0'; continue; }
      c.el.style.left = `${(50 + (diff / halfSpan) * 50).toFixed(1)}%`;
      c.el.style.opacity = Math.min(1, (halfSpan - Math.abs(diff)) / 18).toFixed(2);
    }
    let destId = null;
    if (!questState.finished) {
      destId = questState.destination.id;
      const destBearing = (Math.atan2(questState.destination.x - playerState.pos.x, -(questState.destination.z - playerState.pos.z)) * 180) / Math.PI;
      const clamped = Math.max(-halfSpan + 5, Math.min(halfSpan - 5, wrapDeg(destBearing - headingDeg)));
      compassDestEl.style.left = `${(50 + (clamped / halfSpan) * 50).toFixed(1)}%`;
      compassDestEl.style.opacity = '1';
    } else compassDestEl.style.opacity = '0';

    const placedXs = [];
    const items = compassLandmarks.map((item) => {
      const dx = item.lm.x - playerState.pos.x, dz = item.lm.z - playerState.pos.z;
      const diff = wrapDeg((Math.atan2(dx, -dz) * 180) / Math.PI - headingDeg);
      const isDest = destId !== null && destId === item.lm.id;
      item.el.classList.toggle('is-dest', isDest);
      return { item, dist: Math.hypot(dx, dz), diff, isDest };
    }).sort((a, b) => (a.isDest !== b.isDest ? (a.isDest ? -1 : 1) : a.dist - b.dist));

    for (const c of items) {
      if (c.isDest) {
        const pct = 50 + (Math.max(-halfSpan + 8, Math.min(halfSpan - 8, c.diff)) / halfSpan) * 50;
        c.item.el.style.left = `${pct.toFixed(1)}%`;
        c.item.el.style.opacity = '1';
        placedXs.push((pct / 100) * trackW);
        continue;
      }
      if (Math.abs(c.diff) > halfSpan - 9) { c.item.el.style.opacity = '0'; continue; }
      const pct = 50 + (c.diff / halfSpan) * 50, px = (pct / 100) * trackW;
      if (placedXs.some((ox) => Math.abs(px - ox) < 72)) { c.item.el.style.opacity = '0'; continue; }
      c.item.el.style.left = `${pct.toFixed(1)}%`;
      c.item.el.style.opacity = Math.min(1, (halfSpan - 6 - Math.abs(c.diff)) / 16).toFixed(2);
      placedXs.push(px);
    }
  }

  // ---- Main Per-Frame HUD Update ----
  function update(dt, time, playerState, questState, interactionState = null) {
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
    elFireflyCount.textContent = `${questState.firefliesCollected} / ${questState.totalFireflies}`;
    elStaminaFill.style.width = `${Math.round(playerState.stamina * 100)}%`;
    elStaminaFill.classList.toggle('infinite', !!playerState.infiniteStamina);
    if (elStaminaLabel) elStaminaLabel.textContent = playerState.infiniteStamina ? 'Stamina ∞' : 'Stamina';

    const canDeliver = !!interactionState?.canDeliver;
    const customPrompt = interactionState?.customPrompt || null;
    const customTouchLabel = interactionState?.customTouchLabel || null;
    const nearNpc = interactionState?.nearNpc || null;
    const raceHud = interactionState?.raceHud || null;

    if (elInteractPrompt) {
      const promptText = canDeliver ? 'Press F to deliver the lantern' : customPrompt || (nearNpc ? 'Press F to talk' : null);
      if (promptText) { elInteractPrompt.textContent = promptText; elInteractPrompt.classList.add('visible'); }
      else elInteractPrompt.classList.remove('visible');
    }
    if (elRaceHud) {
      if (raceHud?.active) {
        const headingDeg = (-playerState.camYaw * 180) / Math.PI;
        const relDeg = wrapDeg(raceHud.nextBearingDeg - headingDeg);
        elRaceGate.textContent = `Race · Gate ${raceHud.gateIndex}/${raceHud.totalGates}`;
        elRaceTime.textContent = `${raceHud.elapsed.toFixed(1)}s`;
        elRaceDir.textContent = `${raceHud.gateName} · ${raceHud.nextDist}m ${bearingArrow(relDeg)}`;
        elRaceHud.classList.add('visible');
      } else elRaceHud.classList.remove('visible');
    }
    if (playerState.mounted) {
      elMountHint.textContent = 'Riding Horse · Shift Gallop · F Dismount';
      elMountHint.classList.add('visible');
    } else if (playerState.nearHorse) {
      elMountHint.textContent = 'Press F to mount your horse';
      elMountHint.classList.add('visible');
    } else elMountHint.classList.remove('visible');

    if (elTouchMountBtn && elTouchMountLabel) {
      const nextLabel = canDeliver ? 'Deliver' : customTouchLabel || (nearNpc ? 'Talk' : playerState.mounted ? 'Dismount' : 'Mount');
      if (elTouchMountLabel.textContent !== nextLabel) elTouchMountLabel.textContent = nextLabel;
      const hasPriority = canDeliver || !!customTouchLabel || !!nearNpc;
      elTouchMountBtn.classList.toggle('is-mounted', !hasPriority && playerState.mounted);
      elTouchMountBtn.classList.toggle('can-mount', hasPriority || (!playerState.mounted && playerState.nearHorse));
      elTouchMountBtn.classList.toggle('is-far', !hasPriority && !playerState.mounted && !playerState.nearHorse);
    }
    if (toastTimer > 0 && (toastTimer -= dt) <= 0) elToast.classList.remove('visible');
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) elBanner.classList.remove('visible');
    updateCompass(playerState, questState);
    drawMinimap(playerState, questState, time, raceHud);
    if (worldMapOpen) drawWorldMap(playerState, questState, time);
  }

  // ---- Pre-baked Island Terrain & Shared Map Drawing Helpers ----
  const BAKE_SIZE = 512;
  const bakedTerrain = document.createElement('canvas');
  bakedTerrain.width = bakedTerrain.height = BAKE_SIZE;
  (function bakeIslandMap() {
    const ctx = bakedTerrain.getContext('2d'), img = ctx.createImageData(BAKE_SIZE, BAKE_SIZE), data = img.data;
    const normal = new THREE.Vector3();
    for (let py = 0; py < BAKE_SIZE; py++) {
      const wz = (py / (BAKE_SIZE - 1)) * WORLD_SIZE - HALF_WORLD;
      for (let px = 0; px < BAKE_SIZE; px++) {
        const wx = (px / (BAKE_SIZE - 1)) * WORLD_SIZE - HALF_WORLD;
        const h = getTerrainHeight(wx, wz), idx = (py * BAKE_SIZE + px) * 4;
        if (h < WATER_LEVEL) {
          const sh = Math.max(0, Math.min(1, (h + 4.5) / 4.5));
          data[idx] = Math.round(48 + sh * 52); data[idx + 1] = Math.round(112 + sh * 64); data[idx + 2] = Math.round(132 + sh * 46);
        } else {
          getTerrainNormal(wx, wz, normal);
          const [cr, cg, cb] = getTerrainColorRGB(wx, wz, h, 1 - normal.y, getRoadDistance(wx, wz));
          const sh = 0.84 + (normal.x * 0.25 - normal.z * 0.25 + normal.y * 0.16);
          data[idx] = Math.min(255, Math.max(0, Math.round(cr * 255 * sh)));
          data[idx + 1] = Math.min(255, Math.max(0, Math.round(cg * 255 * sh)));
          data[idx + 2] = Math.min(255, Math.max(0, Math.round(cb * 255 * sh)));
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const toPx = (wx, wz) => [((wx + HALF_WORLD) / WORLD_SIZE) * BAKE_SIZE, ((wz + HALF_WORLD) / WORLD_SIZE) * BAKE_SIZE];
    const strokePath = (pts, style, width) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => { const [px, py] = toPx(x, z); i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); });
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke();
    };
    strokePath(wd.riverPoints, 'rgba(84, 168, 178, 0.72)', 6.5);
    for (const pts of Object.values(wd.sampledRoads)) {
      strokePath(pts, 'rgba(130, 92, 54, 0.82)', 4.2);
      strokePath(pts, 'rgba(235, 206, 158, 0.88)', 1.6);
    }
    ctx.restore();
  })();

  function drawLandmarkIcon(ctx, lm, x, y, scale = 1, activeDest = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (activeDest) drawCircle(ctx, 0, 0, 11, 'rgba(255, 212, 92, 0.34)', '#ffe384', 2);
    drawCircle(ctx, 0, 0, 6.5, '#2d211b', lm.color, 1.6);
    ctx.fillStyle = ctx.strokeStyle = lm.color;
    ctx.lineWidth = 1.4;
    if (lm.icon === 'village') {
      ctx.beginPath(); ctx.moveTo(-3.5, 0.5); ctx.lineTo(0, -3.5); ctx.lineTo(3.5, 0.5); ctx.lineTo(3.5, 3.5); ctx.lineTo(-3.5, 3.5); ctx.closePath(); ctx.fill();
    } else if (lm.icon === 'bridge') {
      ctx.beginPath(); ctx.arc(0, 2.5, 3.5, Math.PI, 0); ctx.stroke();
    } else if (lm.icon === 'windmill') {
      ctx.beginPath(); ctx.moveTo(-3.5, -3.5); ctx.lineTo(3.5, 3.5); ctx.moveTo(3.5, -3.5); ctx.lineTo(-3.5, 3.5); ctx.stroke();
    } else if (lm.icon === 'lighthouse') {
      ctx.beginPath(); ctx.moveTo(-2, 3.5); ctx.lineTo(-1, -3.5); ctx.lineTo(1, -3.5); ctx.lineTo(2, 3.5); ctx.closePath(); ctx.fill();
    } else if (lm.icon === 'shrine') {
      ctx.fillRect(-3.8, -2.8, 7.6, 1.3); ctx.fillRect(-2.4, -2, 1.2, 5.2); ctx.fillRect(1.2, -2, 1.2, 5.2);
    } else if (lm.icon === 'farm') {
      ctx.fillRect(-3.5, 1.2, 7, 1.3); ctx.fillRect(-3.5, -1.5, 7, 1.3);
    } else drawCircle(ctx, 0, 0, 2.6, lm.color);
    ctx.restore();
  }

  function drawPlayerArrow(ctx, x, y, yaw, size = 8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-yaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.15); ctx.lineTo(size * 0.78, size * 0.85); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.78, size * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#fff5d6'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#3a2216'; ctx.stroke();
    ctx.restore();
  }

  function drawGoldenRouteAndDest(ctx, points, destPx, time, scale = 1, collectOut = null) {
    ctx.save();
    ctx.beginPath();
    points.forEach(([mx, my], i) => { if (collectOut) collectOut.push([mx, my]); i === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my); });
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [style, w, dash] of [
      ['rgba(255, 208, 74, 0.38)', 11.8 * scale, null],
      ['rgba(44, 23, 9, 0.9)', 7.2 * scale, null],
      ['#ffdc65', 4.3 * scale, null],
      ['#fff9de', 1.8 * scale, [6 * scale, 6 * scale]],
    ]) {
      ctx.setLineDash(dash || []);
      if (dash) ctx.lineDashOffset = -time * 15 * scale;
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.stroke();
    }
    ctx.restore();
    const [dx, dy] = destPx, pulse = 0.5 + 0.5 * Math.sin(time * 4.0);
    drawCircle(ctx, dx, dy, (13.0 + pulse * 5.0) * scale, `rgba(255, 214, 90, ${(0.24 - pulse * 0.06).toFixed(2)})`, '#ffe894', 2.6 * scale);
    drawCircle(ctx, dx, dy, 9.8 * scale, null, '#fff6cc', 1.5 * scale);
  }

  const MINIMAP_PREFS = { village: [-8, 17], bridge: [-4, -12], farm: [8, 17], windmill: [10, 16], shrine: [0, 17], lighthouse: [-14, 16], harbour: [0, -12] };
  const WORLD_PREFS = { village: [-12, 26], bridge: [0, -22], farm: [14, 26], windmill: [30, 22], shrine: [0, -24], lighthouse: [-18, -24], harbour: [-12, 26] };

  function pickBestBox(candidates, occupied, evalFn) {
    let best = null;
    for (let c = 0; c < candidates.length; c++) {
      const res = evalFn(candidates[c], c);
      let overlap = 0;
      for (let b = 0; b < occupied.length; b++) overlap += rectOverlapArea(res.box, occupied[b]);
      const score = res.baseScore + overlap * res.overlapWeight;
      if (!best || score < best.score) best = { ...res, score };
    }
    return best;
  }

  function drawMinimap(playerState, questState, time, raceHud = null) {
    const ctx = elMinimapCanvas.getContext('2d'), size = elMinimapCanvas.width, half = size * 0.5, pxPerWorld = half / 325;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath(); ctx.arc(half, half, half - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#307084'; ctx.fillRect(0, 0, size, size);
    const toMini = (wx, wz) => [half + (wx - playerState.pos.x) * pxPerWorld, half + (wz - playerState.pos.z) * pxPerWorld];
    const [ox, oy] = toMini(-HALF_WORLD, -HALF_WORLD);
    ctx.drawImage(bakedTerrain, ox, oy, WORLD_SIZE * pxPerWorld, WORLD_SIZE * pxPerWorld);

    const routePts = [];
    if (questState.activeRoute.length > 1 && !questState.finished) {
      drawGoldenRouteAndDest(ctx, questState.activeRoute.map(([rx, rz]) => toMini(rx, rz)), toMini(questState.destination.x, questState.destination.z), time, 1.0, routePts);
    }
    if (raceHud?.active) {
      const [rx, ry] = toMini(raceHud.nextX, raceHud.nextZ);
      drawCircle(ctx, rx, ry, 7.5 + Math.sin(time * 6) * 1.8, 'rgba(126, 242, 223, 0.35)', '#7ef2df', 2.2);
    }

    const occupied = [
      { x1: half - 13, y1: half - 13, x2: half + 13, y2: half + 13 },
      { x1: half - 18, y1: 0, x2: half + 18, y2: 18 },
      { x1: half - 46, y1: size - 19, x2: half + 46, y2: size },
    ];
    const visibleLms = [];
    for (const lm of LANDMARKS) {
      const [lx, ly] = toMini(lm.x, lm.z), d = Math.hypot(lx - half, ly - half);
      if (d > half - 10) continue;
      const isDest = !questState.finished && questState.destination.id === lm.id;
      drawLandmarkIcon(ctx, lm, lx, ly, isDest ? 1.05 : 0.94, isDest);
      const pad = isDest ? 10 : 8.5;
      occupied.push({ x1: lx - pad, y1: ly - pad, x2: lx + pad, y2: ly + pad });
      visibleLms.push({ lm, lx, ly, isDest, d });
    }
    if (!playerState.mounted) {
      const [hx, hy] = toMini(playerState.horsePos.x, playerState.horsePos.z);
      if (Math.hypot(hx - half, hy - half) < half - 8) {
        drawCircle(ctx, hx, hy, 4.8, '#d98a4a', '#fff5dc', 1.6);
        occupied.push({ x1: hx - 7, y1: hy - 7, x2: hx + 7, y2: hy + 7 });
      }
    }
    drawCircle(ctx, half, half, 11, 'rgba(34, 20, 12, 0.28)');
    drawPlayerArrow(ctx, half, half, playerState.yaw, 8.4);

    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const safeR = half - 8;
    visibleLms.sort((a, b) => (a.isDest !== b.isDest ? (a.isDest ? -1 : 1) : b.d - a.d));
    for (const { lm, lx, ly, isDest } of visibleLms) {
      const lw = ctx.measureText(lm.shortName).width, hw = lw * 0.5 + 3;
      const toC = Math.hypot(half - lx, half - ly) || 1;
      const cands = [MINIMAP_PREFS[lm.id] || [0, 17], [0, 17], [0, -12], [hw + 8, 4], [-(hw + 8), 4], [-lw * 0.36, 17], [lw * 0.36, 17], [-lw * 0.36, -12], [lw * 0.36, -12], [((half - lx) / toC) * 19, ((half - ly) / toC) * 17 + 4]];
      const best = pickBestBox(cands, occupied, ([ox2, oy2], c) => {
        const cy = Math.max(half - safeR + 12, Math.min(half + safeR - 4, ly + oy2));
        const chord = Math.sqrt(Math.max(0, safeR * safeR - Math.pow(Math.max(Math.abs(cy - 11 - half), Math.abs(cy + 3 - half)), 2)));
        const cx = chord > hw ? Math.max(half - chord + hw, Math.min(half + chord - hw, lx + ox2)) : half;
        const box = { x1: cx - hw, y1: cy - 11, x2: cx + hw, y2: cy + 3 };
        let rim = 0, hits = 0;
        for (const [qx, qy] of [[box.x1, box.y1], [box.x2, box.y1], [box.x1, box.y2], [box.x2, box.y2]]) { const dd = Math.hypot(qx - half, qy - half); if (dd > safeR) rim += dd - safeR; }
        for (const [rx, ry] of routePts) if (rx >= box.x1 && rx <= box.x2 && ry >= box.y1 && ry <= box.y2) hits++;
        return { cx, cy, box, overlapWeight: 120, baseScore: rim * 240 + hits * 7 + Math.hypot(cx - lx, cy - 4 - ly) * 0.22 + c * 1.1 };
      });
      if (best) {
        occupied.push({ x1: best.box.x1 - 2, y1: best.box.y1 - 2, x2: best.box.x2 + 2, y2: best.box.y2 + 2 });
        ctx.lineWidth = 3.8; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(24, 15, 10, 0.94)';
        ctx.strokeText(lm.shortName, best.cx, best.cy);
        ctx.fillStyle = isDest ? '#ffe688' : '#fff6e2';
        ctx.fillText(lm.shortName, best.cx, best.cy);
      }
    }
    ctx.restore();
  }

  function drawWorldMap(playerState, questState, time) {
    const canvas = elWorldMapCanvas, rect = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(640, Math.round(rect.width * dpr)), H = Math.max(420, Math.round(rect.height * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const bgGrad = ctx.createRadialGradient(W * 0.54, H * 0.5, 40, W * 0.54, H * 0.5, Math.max(W, H) * 0.65);
    bgGrad.addColorStop(0, '#5a8f9a'); bgGrad.addColorStop(0.55, '#417684'); bgGrad.addColorStop(1, '#2b5564');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(246, 224, 182, 0.14)'; ctx.lineWidth = dpr;
    for (let x = 64 * dpr; x < W; x += 64 * dpr) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 64 * dpr; y < H; y += 64 * dpr) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const mapSize = Math.min(W - 56 * dpr, H - 56 * dpr) * 1.22, offsetX = W * 0.54 - mapSize * 0.5, offsetY = H * 0.51 - mapSize * 0.5;
    ctx.save(); ctx.globalAlpha = 0.96; ctx.drawImage(bakedTerrain, offsetX, offsetY, mapSize, mapSize); ctx.restore();
    ctx.fillStyle = 'rgba(236, 204, 148, 0.14)'; ctx.fillRect(0, 0, W, H);
    const toMap = (wx, wz) => [offsetX + ((wx + HALF_WORLD) / WORLD_SIZE) * mapSize, offsetY + ((wz + HALF_WORLD) / WORLD_SIZE) * mapSize];

    ctx.save();
    ctx.font = `italic ${Math.round(13 * dpr)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(248, 232, 198, 0.62)'; ctx.textAlign = 'center';
    for (const [label, wx, wz] of [['Northern Sea', -260, -280], ['Golden Bay', 260, 210], ['Mirror Lake', -14, 112]]) {
      const [lx, ly] = toMap(wx, wz);
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();

    if (questState.activeRoute.length > 1 && !questState.finished) {
      drawGoldenRouteAndDest(ctx, questState.activeRoute.map(([rx, rz]) => toMap(rx, rz)), toMap(questState.destination.x, questState.destination.z), time, 1.12 * dpr);
    }
    const [px, py] = toMap(playerState.pos.x, playerState.pos.z);
    const occupied = [
      { x1: 0, y1: 0, x2: Math.min(W * 0.34, 330 * dpr), y2: 195 * dpr },
      { x1: W * 0.5 - 125 * dpr, y1: 0, x2: W * 0.5 + 125 * dpr, y2: 52 * dpr },
      { x1: W - 115 * dpr, y1: H - 115 * dpr, x2: W, y2: H },
      { x1: 0, y1: H - 54 * dpr, x2: 330 * dpr, y2: H },
      { x1: px - 16 * dpr, y1: py - 16 * dpr, x2: px + 16 * dpr, y2: py + 16 * dpr },
    ];
    const lmItems = LANDMARKS.map((lm) => {
      const [mx, my] = toMap(lm.x, lm.z), isDest = !questState.finished && questState.destination.id === lm.id;
      drawLandmarkIcon(ctx, lm, mx, my, (isDest ? 1.45 : 1.35) * dpr, isDest);
      occupied.push({ x1: mx - 13 * dpr, y1: my - 13 * dpr, x2: mx + 13 * dpr, y2: my + 13 * dpr });
      return { lm, mx, my, isDest };
    }).sort((a, b) => (a.isDest === b.isDest ? 0 : a.isDest ? -1 : 1));

    if (!playerState.mounted) {
      const [hx, hy] = toMap(playerState.horsePos.x, playerState.horsePos.z);
      drawCircle(ctx, hx, hy, 6.5 * dpr, '#cf7d3e', '#fff5dc', 2 * dpr);
    }
    drawCircle(ctx, px, py, 14.5 * dpr, 'rgba(255, 240, 185, 0.34)', 'rgba(255, 248, 214, 0.88)', 1.8 * dpr);
    drawPlayerArrow(ctx, px, py, playerState.yaw, 11.8 * dpr);

    ctx.font = `700 ${Math.round(13.5 * dpr)}px Georgia, serif`;
    ctx.textAlign = 'center';
    const margin = 12 * dpr, boxH = 22 * dpr;
    for (const { lm, mx, my, isDest } of lmItems) {
      const textW = ctx.measureText(lm.name).width + 14 * dpr;
      const cands = [WORLD_PREFS[lm.id] || [0, 24], [0, 26], [0, -24], [textW / (2 * dpr) + 16, 4], [-(textW / (2 * dpr) + 16), 4], [-20, 26], [20, 26], [-20, -24], [20, -24]];
      const best = pickBestBox(cands, occupied, ([ox, oy], c) => {
        const tx = Math.max(margin + textW * 0.5, Math.min(W - margin - textW * 0.5, mx + ox * dpr));
        const ty = Math.max(margin + boxH * 0.8, Math.min(H - margin - boxH * 0.4, my + oy * dpr));
        return { tx, ty, box: { x1: tx - textW * 0.5, y1: ty - boxH * 0.72, x2: tx + textW * 0.5, y2: ty + boxH * 0.28 }, overlapWeight: 10, baseScore: c * 4 };
      });
      occupied.push({ x1: best.box.x1 - 4 * dpr, y1: best.box.y1 - 4 * dpr, x2: best.box.x2 + 4 * dpr, y2: best.box.y2 + 4 * dpr });
      ctx.fillStyle = isDest ? 'rgba(66, 38, 16, 0.94)' : 'rgba(42, 30, 22, 0.88)';
      ctx.strokeStyle = isDest ? '#ffd866' : 'rgba(235, 204, 152, 0.7)'; ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.roundRect(best.box.x1, best.box.y1, textW, boxH, 6 * dpr); ctx.fill(); ctx.stroke();
      ctx.fillStyle = isDest ? '#ffe894' : '#fdf1d6';
      ctx.fillText(lm.name, best.tx, best.ty + dpr);
    }

    // Compass rose
    const crR = 30 * dpr;
    ctx.save();
    ctx.translate(W - 64 * dpr, H - 64 * dpr);
    drawCircle(ctx, 0, 0, crR, 'rgba(38, 26, 20, 0.68)', 'rgba(240, 206, 146, 0.75)', 1.6 * dpr);
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath(); ctx.moveTo(0, -crR * 0.8); ctx.lineTo(5 * dpr, 0); ctx.lineTo(0, -4 * dpr); ctx.closePath();
      ctx.fillStyle = i === 0 ? '#ffd866' : '#e6cfa3'; ctx.fill();
      ctx.restore();
    }
    ctx.font = `700 ${Math.round(12 * dpr)}px Georgia, serif`; ctx.fillStyle = '#ffe594'; ctx.textAlign = 'center';
    ctx.fillText('N', 0, -crR - 6 * dpr);
    ctx.restore();
  }

  // ---- Touch Device Controls ----
  const activateTouchUi = () => { if (!document.body.classList.contains('shot-mode')) document.body.classList.add('touch-active'); };
  window.addEventListener('touchstart', activateTouchUi, { passive: true, once: true });
  function updateTouchJoystick(clientX, clientY) {
    if (!elTouchJoystick || !elTouchKnob) return;
    const rect = elTouchJoystick.getBoundingClientRect(), maxR = Math.max(16, rect.width * 0.5 - (elTouchKnob.offsetWidth || 48) * 0.5 - 3);
    let dx = clientX - (rect.left + rect.width * 0.5), dy = clientY - (rect.top + rect.height * 0.5);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    elTouchKnob.style.transform = `translate(-50%, -50%) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    const nx = dx / maxR, ny = -dy / maxR;
    elTouchJoystick.classList.toggle('sprinting', Math.hypot(nx, ny) >= 0.9);
    onTouchMove?.(nx, ny);
  }
  if (elTouchJoystick) {
    elTouchJoystick.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.pointerType === 'touch') activateTouchUi();
      if (joyPointerId !== null) return;
      joyPointerId = e.pointerId;
      try { elTouchJoystick.setPointerCapture?.(e.pointerId); } catch {}
      elTouchJoystick.classList.add('active');
      updateTouchJoystick(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => { if (joyPointerId !== null && e.pointerId === joyPointerId) updateTouchJoystick(e.clientX, e.clientY); });
    const endJoy = (e) => { if (joyPointerId !== null && e.pointerId === joyPointerId) resetTouchJoystick(); };
    window.addEventListener('pointerup', endJoy);
    window.addEventListener('pointercancel', endJoy);
    window.addEventListener('blur', resetTouchJoystick);
  }
  function bindTouchAction(btn, onPress) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.pointerType === 'touch') activateTouchUi();
      btn.classList.add('pressed');
      try { btn.setPointerCapture?.(e.pointerId); } catch {}
      onPress();
    });
    const clear = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', clear); btn.addEventListener('pointercancel', clear); btn.addEventListener('lostpointercapture', clear);
  }
  bindTouchAction(elTouchJumpBtn, () => onTouchJump?.());
  bindTouchAction(elTouchMountBtn, () => onTouchMount?.());
  bindTouchAction(elTouchMapBtn, () => { if (elHud.classList.contains('visible')) toggleWorldMap(); });

  return {
    hideTitleOverlay, setTitleFirstDelivery, setWorldMapOpen, toggleWorldMap,
    isWorldMapOpen: () => worldMapOpen, showToast, showBanner, pulseFireflyCounter,
    showFinale, setMuteDisplay, setTimeOfDay, update, drawWorldMap,
  };
}

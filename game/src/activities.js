// Valley activities & living world: Mountain Shrine 4-lantern puzzle, Valley Horse Race & 10-minute Day/Night cycle
import * as THREE from 'three';
import { LANDMARK_BY_ID, PALETTE } from './config.js';
import { getTerrainHeight, getWalkableHeight } from './terrain.js';
import { createGlowTexture } from './glow.js';

const RACE_BEST_KEY = 'lantern-vale-race-best-v1';

function addMesh(parent, geo, mat, pos, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.cast) m.castShadow = true;
  parent.add(m);
  return m;
}
function addGlowSprite(parent, map, color, pos, scale, opacity) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sp.position.set(pos[0], pos[1], pos[2]);
  sp.scale.set(scale, scale, 1);
  parent.add(sp);
  return sp;
}
function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, flatShading: true, roughness: opts.r ?? 0.85, metalness: opts.m ?? 0.05,
    emissive: opts.e ?? 0, emissiveIntensity: opts.ei ?? 0, side: opts.ds ? THREE.DoubleSide : THREE.FrontSide,
  });
}

// ---- 1. Mountain Shrine 4-Lantern Sequence Puzzle ----
export function createShrinePuzzle({ scene, hud, audio, onSolved }) {
  const shrine = LANDMARK_BY_ID.shrine;
  const baseY = getTerrainHeight(shrine.x, shrine.z);
  const group = new THREE.Group();
  group.name = 'shrinePuzzle';
  const glowTex = createGlowTexture();
  const matStone = flatMat(PALETTE.stoneWarm, { r: 0.92 });
  const matStoneDk = flatMat(PALETTE.stoneDark, { r: 0.94 });
  const matGold = flatMat(PALETTE.goldAccent, { r: 0.35, m: 0.45 });

  // 4 carved stone lanterns in courtyard; solution order = shortest (0) to tallest (3)
  const LANTERN_SPECS = [
    { order: 0, lx: 5.8, lz: 4.5, pedH: 1.55, color: 0x6ce8cf, label: 'Jade Brazier (1st)' },
    { order: 1, lx: -8.2, lz: 12.2, pedH: 2.25, color: 0xff8b6b, label: 'Coral Brazier (2nd)' },
    { order: 2, lx: 8.2, lz: 12.2, pedH: 2.95, color: 0xffb84c, label: 'Amber Brazier (3rd)' },
    { order: 3, lx: -5.8, lz: 4.5, pedH: 3.65, color: 0xffe478, label: 'Suncrest Brazier (4th)' },
  ];

  const lanterns = LANTERN_SPECS.map((spec, idx) => {
    const wx = shrine.x + spec.lx, wz = shrine.z + spec.lz;
    const root = new THREE.Group();
    root.position.set(wx, baseY + 1.4, wz);
    addMesh(root, new THREE.CylinderGeometry(0.68, 0.88, 0.48, 6), matStoneDk, [0, 0.24, 0], { cast: true });
    addMesh(root, new THREE.CylinderGeometry(0.36, 0.5, spec.pedH, 6), matStone, [0, 0.48 + spec.pedH * 0.5, 0], { cast: true });
    const collarMat = flatMat(spec.color, { e: spec.color, ei: 0.35, r: 0.5 });
    for (let r = 0; r <= spec.order; r++) {
      addMesh(root, new THREE.TorusGeometry(0.46, 0.055, 5, 12), r === 0 ? collarMat : matGold, [0, 0.8 + r * 0.28, 0], { rot: [Math.PI * 0.5, 0, 0] });
    }
    const fireY = 0.48 + spec.pedH + 0.52;
    const bulbMat = flatMat(0x62606b, { e: spec.color, ei: 0.1, r: 0.3 });
    const fireBox = addMesh(root, new THREE.OctahedronGeometry(0.56, 0), bulbMat, [0, fireY, 0]);
    addMesh(root, new THREE.ConeGeometry(1.18, 0.82, 6), matStoneDk, [0, fireY + 0.82, 0], { cast: true });
    const halo = addGlowSprite(root, glowTex, spec.color, [0, fireY, 0], 2.4, 0);
    const ring = addMesh(
      root,
      new THREE.TorusGeometry(1.15, 0.06, 6, 20).rotateX(Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
      [0, 0.14, 0]
    );
    group.add(root);
    return { idx, order: spec.order, wx, wz, fireY: baseY + 1.4 + fireY, color: spec.color, label: spec.label, root, bulbMat, fireBox, halo, ring, lit: false, pulse: 0, failFlash: 0 };
  });

  // Shrine Clue Stele (replays the sequence demo anytime)
  const stelePos = { x: shrine.x, z: shrine.z + 4.2 };
  const stele = new THREE.Group();
  stele.position.set(stelePos.x, baseY + 1.45, stelePos.z);
  addMesh(stele, new THREE.BoxGeometry(1.5, 0.42, 0.9), matStoneDk, [0, 0.21, 0]);
  addMesh(stele, new THREE.BoxGeometry(1.15, 2.1, 0.42), matStone, [0, 1.45, 0], { cast: true });
  const stCrest = addMesh(stele, new THREE.OctahedronGeometry(0.32, 0), flatMat(0xfff0b2, { e: 0xffc84c, ei: 1.8 }), [0, 2.75, 0]);
  addGlowSprite(stele, glowTex, 0xffd266, [0, 2.75, 0], 1.8, 0.42);
  group.add(stele);

  // Floating spirit wisp demonstrating the order
  const wispGroup = new THREE.Group();
  wispGroup.visible = false;
  const wispCore = addMesh(wispGroup, new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xfff8cc }));
  addGlowSprite(wispGroup, glowTex, 0xffdc72, [0, 0, 0], 2.2, 0.82);
  group.add(wispGroup);

  // Solved reward: swirling golden spirit firefly wave + radiant light column
  const spiritWave = new THREE.Group();
  spiritWave.visible = false;
  const spiritOrbGeo = new THREE.SphereGeometry(0.16, 7, 5);
  const spiritOrbMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  const spiritSpriteMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd258, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
  const spiritFireflies = [];
  for (let i = 0; i < 24; i++) {
    const fg = new THREE.Group();
    fg.add(new THREE.Mesh(spiritOrbGeo, spiritOrbMat));
    const sp = new THREE.Sprite(spiritSpriteMat);
    sp.scale.set(1.35, 1.35, 1);
    fg.add(sp);
    spiritWave.add(fg);
    spiritFireflies.push({ group: fg, angle: (i / 24) * Math.PI * 2, radius: 5.5 + (i % 5) * 2.1, height: baseY + 2.8 + (i % 6) * 1.45, speed: 0.45 + (i % 4) * 0.14, phase: i * 0.85 });
  }
  const rewardBeam = addMesh(
    spiritWave,
    new THREE.CylinderGeometry(1.6, 3.6, 46, 12, 1, true).translate(0, 23, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    [shrine.x, baseY + 1.5, shrine.z + 2.0]
  );
  group.add(spiritWave);
  const shrineLight = new THREE.PointLight(0xffc95c, 0, 30, 1.45);
  shrineLight.position.set(shrine.x, baseY + 5.6, shrine.z + 8.5);
  group.add(shrineLight);
  scene.add(group);

  const state = { solved: false, nextOrder: 0, autoDemoShown: false, demoActive: false, demoTimer: 0, lastDemoStep: -1 };
  const INTERACT_RADIUS = 4.6;

  function syncShrineLight() {
    shrineLight.intensity = state.solved ? 3.4 : state.nextOrder * 0.72;
  }

  function applyLanternVisual(l, lit) {
    l.lit = lit;
    l.bulbMat.color.setHex(lit ? 0xfff6cf : 0x62606b);
    l.bulbMat.emissive.setHex(state.solved ? 0xffd25a : l.color);
    l.bulbMat.emissiveIntensity = lit ? (state.solved ? 2.8 : 2.35) : 0.12;
    l.halo.material.color.setHex(state.solved ? 0xffd25a : l.color);
    l.halo.material.opacity = lit ? (state.solved ? 0.82 : 0.65) : 0;
    l.ring.material.opacity = lit ? 0.72 : 0.25;
  }

  function startShrineDemo(announce = true) {
    state.demoActive = true;
    state.demoTimer = 0;
    state.lastDemoStep = -1;
    wispGroup.visible = true;
    if (announce) {
      hud?.showToast(state.solved
        ? 'The shrine spirit replays the sacred lantern song...'
        : 'Shrine Riddle: Light the 4 stone lanterns from shortest to tallest — watch the spirit wisp!', 5.2);
    }
  }

  function lightShrineLantern(index) {
    const l = lanterns[index];
    if (!l || state.solved || l.lit) return false;
    if (l.order === state.nextOrder) {
      applyLanternVisual(l, true);
      l.pulse = 1.0;
      state.nextOrder++;
      audio?.playShrineTone?.(l.order);
      if (state.nextOrder >= lanterns.length) {
        state.solved = true;
        state.demoActive = false;
        wispGroup.visible = false;
        spiritWave.visible = true;
        for (const item of lanterns) applyLanternVisual(item, true);
        syncShrineLight();
        audio?.playShrineSolved?.();
        hud?.showBanner('The Shrine Lanterns Sing!', 'Golden spirits dance around Mountain Shrine', 5.2);
        onSolved?.();
      } else {
        syncShrineLight();
        hud?.showToast(`${l.label} lit! (${state.nextOrder}/4)`, 2.4);
      }
      return true;
    }
    state.nextOrder = 0;
    for (const item of lanterns) { applyLanternVisual(item, false); item.failFlash = 1.0; }
    syncShrineLight();
    audio?.playShrineFail?.();
    hud?.showToast('The flames fade — light them from shortest to tallest! Watch the wisp...', 3.8);
    startShrineDemo(false);
    return true;
  }

  function getInteractState(playerPos) {
    if (!playerPos) return null;
    if (!state.solved) {
      let best = null;
      for (const l of lanterns) {
        if (l.lit) continue;
        const dist = Math.hypot(playerPos.x - l.wx, playerPos.z - l.wz);
        if (dist < INTERACT_RADIUS && (!best || dist < best.dist)) best = { kind: 'lantern', index: l.idx, dist, prompt: 'Press F to light the shrine lantern' };
      }
      if (best) return best;
    }
    const steleDist = Math.hypot(playerPos.x - stelePos.x, playerPos.z - stelePos.z);
    if (steleDist < 4.4) {
      return { kind: 'stele', dist: steleDist, prompt: state.solved ? 'Press F to replay the shrine lantern song' : 'Press F to watch the shrine lantern order' };
    }
    return null;
  }

  function tryInteract(playerPos) {
    const t = getInteractState(playerPos);
    if (!t) return false;
    return t.kind === 'lantern' ? lightShrineLantern(t.index) : (startShrineDemo(true), true);
  }

  function setPresetSolved() {
    state.solved = true;
    state.nextOrder = lanterns.length;
    state.demoActive = false;
    wispGroup.visible = false;
    spiritWave.visible = true;
    for (const l of lanterns) applyLanternVisual(l, true);
    syncShrineLight();
  }

  function restoreSaveData(save = {}) {
    state.solved = !!save.shrinePuzzleSolved;
    state.nextOrder = state.solved ? lanterns.length : 0;
    state.demoActive = false;
    wispGroup.visible = false;
    spiritWave.visible = state.solved;
    for (const l of lanterns) applyLanternVisual(l, state.solved);
    syncShrineLight();
  }

  function update(dt, time, playerPos, gameplayActive = true) {
    stCrest.rotation.y = time * 1.4;
    stCrest.position.y = 2.75 + Math.sin(time * 2.5) * 0.14;
    if (gameplayActive && playerPos && !state.solved && !state.autoDemoShown && Math.hypot(playerPos.x - shrine.x, playerPos.z - (shrine.z + 8)) < 22) {
      state.autoDemoShown = true;
      startShrineDemo(true);
    }
    if (state.demoActive) {
      state.demoTimer += dt;
      const step = Math.floor(state.demoTimer / 1.15), frac = (state.demoTimer % 1.15) / 1.15;
      if (step >= lanterns.length) {
        state.demoActive = false;
        wispGroup.visible = false;
      } else {
        const cur = lanterns[step];
        const prev = step === 0 ? { wx: stelePos.x, wz: stelePos.z, fireY: baseY + 4.2 } : lanterns[step - 1];
        const t = Math.min(1, frac * 1.45);
        wispGroup.position.set(THREE.MathUtils.lerp(prev.wx, cur.wx, t), THREE.MathUtils.lerp(prev.fireY, cur.fireY + 1.1, t) + Math.sin(frac * Math.PI) * 1.8, THREE.MathUtils.lerp(prev.wz, cur.wz, t));
        wispCore.rotation.y = time * 4;
        if (step !== state.lastDemoStep && frac > 0.35) {
          state.lastDemoStep = step;
          cur.pulse = 1.0;
          audio?.playShrineTone?.(cur.order);
        }
      }
    }
    for (const l of lanterns) {
      l.fireBox.rotation.y = time * (l.lit ? 1.6 : 0.35) + l.idx;
      if (l.pulse > 0) l.pulse = Math.max(0, l.pulse - dt * 1.3);
      if (l.failFlash > 0) l.failFlash = Math.max(0, l.failFlash - dt * 2.2);
      l.bulbMat.emissive.setHex(l.failFlash > 0 ? 0xff382e : (state.solved ? 0xffd25a : l.color));
      l.bulbMat.emissiveIntensity = l.failFlash > 0 ? 2.4 * l.failFlash : (l.lit ? (state.solved ? 2.7 : 2.3) : 0.12) + l.pulse * 1.8;
      l.halo.material.opacity = l.lit ? (state.solved ? 0.78 : 0.62) : l.pulse * 0.72;
      const hs = (l.lit ? 2.6 : 1.9) + l.pulse * 1.1 + Math.sin(time * 3.4 + l.idx) * 0.18;
      l.halo.scale.set(hs, hs, 1);
    }
    if (spiritWave.visible) {
      for (const sf of spiritFireflies) {
        const a = sf.angle + time * sf.speed;
        sf.group.position.set(shrine.x + Math.cos(a) * sf.radius, sf.height + Math.sin(time * 2.2 + sf.phase) * 0.9, shrine.z + 2 + Math.sin(a) * sf.radius);
      }
      rewardBeam.rotation.y = time * 0.35;
      rewardBeam.material.opacity = 0.11 + Math.sin(time * 2.4) * 0.04;
    }
  }
  return { group, state, lightShrineLantern, startShrineDemo, getInteractState, tryInteract, setPresetSolved, getSaveData: () => ({ shrinePuzzleSolved: state.solved }), restoreSaveData, update };
}

// ---- 2. Valley Horse Race (Start Arch + 8 Glowing Checkpoint Gates + Best Time) ----
export function createHorseRace({ scene, hud, audio }) {
  const group = new THREE.Group();
  group.name = 'horseRace';
  const glowTex = createGlowTexture();
  const START_POS = { x: -54, z: 18 };
  const CHECKPOINTS = [
    { x: 5, z: -15, name: 'Stone Bridge' }, { x: 55, z: -5, name: 'Riverside Bend' },
    { x: 95, z: 22, name: 'Meadow Pasture' }, { x: 144, z: 36, name: 'East Pasture' },
    { x: 155, z: -14, name: 'Windmill Ridge' }, { x: 122, z: -24, name: 'Valley Ridge' },
    { x: 34, z: -23, name: 'East Bridgehead' }, { x: -54, z: 18, name: 'Village Finish Arch' },
  ];

  const matWood = flatMat(PALETTE.timberDark, { r: 0.9 });
  const matPlank = flatMat(0xc8a16b);
  const matCrimson = flatMat(0xd64a34, { r: 0.72, ds: 1 });
  const matGold = flatMat(0xf4c454, { r: 0.4, m: 0.35, ds: 1 });
  const matBulb = flatMat(0xfff2c0, { e: 0xffc048, ei: 1.9 });

  const startGate = new THREE.Group();
  startGate.position.set(START_POS.x, getWalkableHeight(START_POS.x, START_POS.z), START_POS.z);
  startGate.rotation.y = Math.atan2(CHECKPOINTS[0].x - START_POS.x, CHECKPOINTS[0].z - START_POS.z);
  for (const sx of [-4.8, 4.8]) {
    addMesh(startGate, new THREE.CylinderGeometry(0.24, 0.3, 6.4, 6), matWood, [sx, 3.1, 0], { cast: true });
    addMesh(startGate, new THREE.OctahedronGeometry(0.36, 0), matGold, [sx, 6.55, 0]);
    addMesh(startGate, new THREE.BoxGeometry(0.08, 1.35, 1.6), sx < 0 ? matCrimson : matGold, [sx, 5.2, 0.85]);
  }
  addMesh(startGate, new THREE.BoxGeometry(10.4, 0.38, 0.38), matWood, [0, 5.95, 0], { cast: true });
  for (let p = -3; p <= 3; p++) addMesh(startGate, new THREE.ConeGeometry(0.42, 0.9, 3), p % 2 === 0 ? matCrimson : matGold, [p * 1.15, 5.35, 0], { rot: [Math.PI, 0, 0] });
  addMesh(startGate, new THREE.OctahedronGeometry(0.34, 0), matBulb, [0, 5.2, 0]);
  addMesh(startGate, new THREE.CylinderGeometry(0.1, 0.12, 2.3, 5), matWood, [6.1, 1.15, -0.4]);
  addMesh(startGate, new THREE.BoxGeometry(1.5, 0.82, 0.14), matPlank, [6.1, 1.95, -0.4]);
  addMesh(startGate, new THREE.OctahedronGeometry(0.24, 0), matGold, [6.1, 1.95, -0.5]);
  group.add(startGate);

  const gateNodes = CHECKPOINTS.map((cp, i) => {
    const prev = i === 0 ? START_POS : CHECKPOINTS[i - 1];
    const isFinish = i === CHECKPOINTS.length - 1;
    const g = new THREE.Group();
    g.position.set(cp.x, getWalkableHeight(cp.x, cp.z), cp.z);
    g.rotation.y = Math.atan2(cp.x - prev.x, cp.z - prev.z);
    g.visible = false;
    const ringMat = new THREE.MeshBasicMaterial({ color: isFinish ? 0x7ef2df : 0xffdc66, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = addMesh(g, new THREE.TorusGeometry(4.4, 0.22, 8, 28, Math.PI), ringMat, [0, 0.2, 0]);
    const beam = addMesh(
      g,
      new THREE.CylinderGeometry(0.6, 1.8, 38, 10, 1, true).translate(0, 19, 0),
      new THREE.MeshBasicMaterial({ color: isFinish ? 0x7ef2df : 0xffd258, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    const flags = [];
    for (const sx of [-4.5, 4.5]) {
      addMesh(g, new THREE.CylinderGeometry(0.11, 0.14, 5.2, 5), matWood, [sx, 2.6, 0]);
      flags.push(addMesh(g, new THREE.PlaneGeometry(1.5, 1.05), isFinish ? matGold : matCrimson, [sx + (sx < 0 ? -0.72 : 0.72), 4.55, 0]));
      addGlowSprite(g, glowTex, 0xffd866, [sx, 5.3, 0], 2.0, 0.62);
    }
    group.add(g);
    return { ...cp, group: g, ring, ringMat, beam, flags };
  });
  scene.add(group);

  let bestTime = null;
  try { const v = parseFloat(localStorage.getItem(RACE_BEST_KEY)); if (Number.isFinite(v) && v > 0) bestTime = v; } catch {}
  const state = { active: false, gateIndex: 0, totalGates: CHECKPOINTS.length, elapsed: 0, bestTime, dismountWarned: false };

  function syncGateVisibility() {
    for (let i = 0; i < gateNodes.length; i++) {
      const gn = gateNodes[i];
      const isCur = state.active && i === state.gateIndex;
      gn.group.visible = state.active && (isCur || i === state.gateIndex + 1);
      gn.ringMat.opacity = isCur ? 0.9 : 0.34;
      gn.beam.visible = isCur;
    }
  }

  function startRace(playerState) {
    if (!playerState?.mounted) {
      hud?.showToast('Mount your horse first (press F near your horse) to start the race!', 3.2);
      return false;
    }
    state.active = true;
    state.gateIndex = 0;
    state.elapsed = 0;
    state.dismountWarned = false;
    syncGateVisibility();
    audio?.playRaceStart?.();
    hud?.showToast('Valley Horse Race started! Gallop through all 8 glowing checkpoint gates!', 3.6);
    return true;
  }

  function updateRaceCheckpoints(dt, time, playerState) {
    if (!state.active) return;
    state.elapsed += dt;
    for (let i = 0; i < gateNodes.length; i++) {
      const gn = gateNodes[i];
      if (!gn.group.visible) continue;
      const pulse = 1 + Math.sin(time * 4.5 + i) * (i === state.gateIndex ? 0.05 : 0.02);
      gn.ring.scale.set(pulse, pulse, 1);
      for (const fl of gn.flags) fl.rotation.y = Math.sin(time * 6.0 + i) * 0.22;
    }
    if (!playerState) return;
    if (!playerState.mounted) {
      if (!state.dismountWarned) { state.dismountWarned = true; hud?.showToast('Remount your horse to pass the race checkpoints!', 3.0); }
      return;
    }
    state.dismountWarned = false;
    const cur = gateNodes[state.gateIndex];
    if (Math.hypot(playerState.pos.x - cur.x, playerState.pos.z - cur.z) < 8.8) {
      state.gateIndex++;
      if (state.gateIndex >= gateNodes.length) {
        state.active = false;
        syncGateVisibility();
        const finalTime = state.elapsed;
        const isRecord = state.bestTime === null || finalTime < state.bestTime;
        if (isRecord) {
          state.bestTime = finalTime;
          try { localStorage.setItem(RACE_BEST_KEY, finalTime.toFixed(2)); } catch {}
        }
        audio?.playRaceFinish?.();
        hud?.showBanner(
          isRecord ? `New Race Record! ${finalTime.toFixed(1)}s` : `Valley Race Complete! ${finalTime.toFixed(1)}s`,
          `Best time: ${state.bestTime.toFixed(1)}s · Ride back to the Village Arch to race again`, 5.6
        );
      } else {
        syncGateVisibility();
        audio?.playRaceCheckpoint?.(state.gateIndex);
        hud?.showToast(`Gate ${state.gateIndex}/${state.totalGates} cleared! Next: ${gateNodes[state.gateIndex].name}`, 2.0);
      }
    }
  }

  function getInteractState(playerState) {
    if (!playerState || state.active) return null;
    const dist = Math.hypot(playerState.pos.x - START_POS.x, playerState.pos.z - START_POS.z);
    if (dist >= 9.2) return null;
    if (!playerState.mounted) return { kind: 'raceNeedMount', dist, prompt: 'Mount your horse first to start the Horse Race' };
    const best = state.bestTime !== null ? ` (Best: ${state.bestTime.toFixed(1)}s)` : '';
    return { kind: 'raceStart', dist, prompt: `Press F to start Valley Horse Race${best}` };
  }

  function tryInteract(playerState) {
    const info = getInteractState(playerState);
    if (!info) return false;
    if (info.kind === 'raceStart') return startRace(playerState);
    if (info.kind === 'raceNeedMount' && !playerState.nearHorse) {
      hud?.showToast('Mount your horse first to start the Horse Race!', 3.0);
      return true;
    }
    return false;
  }

  function getHudState(playerState) {
    if (!state.active || !playerState) return null;
    const cur = gateNodes[state.gateIndex], dx = cur.x - playerState.pos.x, dz = cur.z - playerState.pos.z;
    return { active: true, gateIndex: state.gateIndex + 1, totalGates: state.totalGates, gateName: cur.name, elapsed: state.elapsed, bestTime: state.bestTime, nextDist: Math.round(Math.hypot(dx, dz)), nextX: cur.x, nextZ: cur.z, nextBearingDeg: (Math.atan2(dx, -dz) * 180) / Math.PI };
  }

  function setPresetRace(gateIdx = 1, elapsedSec = 11.4) {
    state.active = true;
    state.gateIndex = gateIdx;
    state.elapsed = elapsedSec;
    syncGateVisibility();
  }

  return {
    group, state, START_POS, CHECKPOINTS, startRace, updateRaceCheckpoints, getInteractState, tryInteract, getHudState, setPresetRace,
    getSaveData: () => ({ raceBestTime: state.bestTime }),
    restoreSaveData: (save = {}) => { if (Number.isFinite(save.raceBestTime) && save.raceBestTime > 0) state.bestTime = state.bestTime === null ? save.raceBestTime : Math.min(state.bestTime, save.raceBestTime); },
  };
}

// ---- 3. Dynamic 10-Minute Day/Night Cycle (Extended Golden Dusk -> Night -> Dawn -> Day -> Dusk) ----
export function createDayNightCycle({ sky, water, landmarks, quests, hud, applyDayNightLights }) {
  const CYCLE_DURATION = 600;
  let phase = 0.0;
  // Columns: [t, elev, az, night, zenith, upper, lower, horiz, sunCol, fog, bg, cloud, cloudOp, dist, sunLight, sunInt, hemiSky, hemiGnd, hemiInt, rim, rimInt, exp]
  const FRAMES = [
    [0.00, 15.5, 1.18, 0.00, 0x36527a, 0x9b798c, 0xe09b7c, 0xf2b57e, 0xffc978, 0xe6a676, 0xf4a15d, 0xffffff, 0.74, 0x9e828e, 0xffd18c, 2.25, 0xffd8b2, 0x72594a, 0.92, 0xf0ad84, 0.48, 1.04],
    [0.18, 11.5, 1.28, 0.00, 0x304870, 0x8e6c84, 0xd88c72, 0xeea46e, 0xffb968, 0xdc976b, 0xeb9256, 0xfae8d8, 0.71, 0x8d7280, 0xffc076, 2.05, 0xf2c6a6, 0x675046, 0.86, 0xe89e78, 0.45, 1.01],
    [0.28,  3.5, 1.40, 0.25, 0x26345c, 0x725274, 0xc46b5c, 0xe68452, 0xff9a52, 0xc2775d, 0xd97d54, 0xe8b498, 0.62, 0x6e5468, 0xff9d58, 1.55, 0xd9a192, 0x523d3c, 0.74, 0xd68568, 0.40, 0.96],
    [0.36, -8.0, 1.55, 1.00, 0x2b3c68, 0x405487, 0x5b6799, 0x7678a5, 0x9bb8f5, 0x2b2f5e, 0x161b38, 0x3a4268, 0.36, 0x23284a, 0x9bb8f5, 0.98, 0x566ea8, 0x382c3a, 0.66, 0x6b84c4, 0.36, 0.98],
    [0.52, -8.0, 2.05, 1.00, 0x2b3c68, 0x405487, 0x5b6799, 0x7678a5, 0x9bb8f5, 0x2b2f5e, 0x161b38, 0x3a4268, 0.36, 0x23284a, 0x9bb8f5, 0.98, 0x566ea8, 0x382c3a, 0.66, 0x6b84c4, 0.36, 0.98],
    [0.61,  6.5,-1.15, 0.18, 0x3a5d90, 0x9584a8, 0xe3a898, 0xf8c89c, 0xffd59c, 0xe4b8a0, 0xf4c39a, 0xffe8d6, 0.68, 0x8d8296, 0xffcba0, 1.85, 0xe8d0cc, 0x685a58, 0.86, 0xe8b8a0, 0.44, 1.02],
    [0.72, 34.0,-0.55, 0.00, 0x2c6eb5, 0x5d9fd6, 0x9ecae8, 0xd9e8ec, 0xfff1c4, 0xc2d8e0, 0xcbe2e8, 0xffffff, 0.82, 0x7e99ad, 0xfff0d4, 2.45, 0xd8ecff, 0x6e735c, 1.05, 0xd4e2f0, 0.42, 1.05],
    [0.84, 24.0, 0.68, 0.00, 0x3262a0, 0x7399c4, 0xc6c0b8, 0xf0cfa2, 0xffe2a4, 0xdcc4a6, 0xe8caa2, 0xfff8ec, 0.78, 0x8e8d96, 0xffe4b4, 2.38, 0xffe8cc, 0x746652, 0.98, 0xe8c49c, 0.46, 1.05],
    [0.90, 17.5, 1.06, 0.00, 0x355884, 0x8f829a, 0xdba58a, 0xf2bd8a, 0xffd284, 0xe4ae82, 0xf0ae6e, 0xfffcf5, 0.75, 0x988490, 0xffd796, 2.30, 0xffdeb8, 0x735d4c, 0.94, 0xedb38a, 0.47, 1.04],
    [1.00, 15.5, 1.18, 0.00, 0x36527a, 0x9b798c, 0xe09b7c, 0xf2b57e, 0xffc978, 0xe6a676, 0xf4a15d, 0xffffff, 0.74, 0x9e828e, 0xffd18c, 2.25, 0xffd8b2, 0x72594a, 0.92, 0xf0ad84, 0.48, 1.04],
  ];
  const KEYS = ['t', 'elev', 'az', 'night', 'zenith', 'upper', 'lower', 'horiz', 'sunCol', 'fog', 'bg', 'cloud', 'cloudOp', 'dist', 'sunLight', 'sunInt', 'hemiSky', 'hemiGnd', 'hemiInt', 'rim', 'rimInt', 'exp'];
  const COLOR_IDX = new Set([4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 19]);
  const cA = new THREE.Color(), cB = new THREE.Color();
  const CLOCK_STOPS = [[0.00, 18.5], [0.32, 20.5], [0.56, 29.0], [0.66, 31.5], [0.88, 41.0], [1.00, 42.5]];

  function getPeriodInfo(p = phase) {
    const ph = ((p % 1) + 1) % 1;
    let hr = 18.5;
    for (let i = 0; i < CLOCK_STOPS.length - 1; i++) {
      const [p0, h0] = CLOCK_STOPS[i], [p1, h1] = CLOCK_STOPS[i + 1];
      if (ph >= p0 && ph <= p1) { hr = h0 + ((ph - p0) / (p1 - p0)) * (h1 - h0); break; }
    }
    const mins = Math.floor((hr % 24) * 60);
    const clock = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    if (ph < 0.32 || ph >= 0.88) return { id: 'dusk', label: 'Dusk', icon: 'dusk', clock };
    if (ph < 0.56) return { id: 'night', label: 'Night', icon: 'moon', clock };
    if (ph < 0.66) return { id: 'dawn', label: 'Dawn', icon: 'dawn', clock };
    return { id: 'day', label: 'Day', icon: 'sun', clock };
  }

  function sampleFrame(p) {
    const ph = ((p % 1) + 1) % 1;
    let a = FRAMES[0], b = FRAMES[1];
    for (let i = 0; i < FRAMES.length - 1; i++) {
      if (ph >= FRAMES[i][0] && ph <= FRAMES[i + 1][0]) { a = FRAMES[i]; b = FRAMES[i + 1]; break; }
    }
    const u = (ph - a[0]) / Math.max(1e-5, b[0] - a[0]), s = u * u * (3 - 2 * u);
    const out = {};
    for (let k = 1; k < KEYS.length; k++) {
      out[KEYS[k]] = COLOR_IDX.has(k) ? cA.setHex(a[k]).lerp(cB.setHex(b[k]), s).getHex() : a[k] + (b[k] - a[k]) * s;
    }
    return out;
  }

  function applyPhase() {
    const f = sampleFrame(phase), period = getPeriodInfo(phase);
    const lightDir = sky.applyAtmosphereFrame(f);
    applyDayNightLights(lightDir, f);
    water.setSunDir(lightDir);
    water.setNightMix(f.night);
    quests.setNightVisibility?.(f.night);
    landmarks.setVillagerSchedule(period.id, f.night);
    hud?.setTimeOfDay?.(period.label, period.icon, period.clock);
  }

  function updateDayNightCycle(dt, { isShot = false, isStarted = false, isFestivalFinished = false } = {}) {
    if (isShot) return;
    if (isFestivalFinished) { hud?.setTimeOfDay?.('Festival Night', 'moon', '21:00'); return; }
    if (!isStarted) { hud?.setTimeOfDay?.('Dusk', 'dusk', '18:30'); return; }
    phase = (phase + dt / CYCLE_DURATION) % 1;
    applyPhase();
  }

  return { getPhase: () => phase, setPhase: (p) => { phase = ((p % 1) + 1) % 1; applyPhase(); }, getPeriodInfo, updateDayNightCycle };
}

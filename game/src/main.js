// Lantern Vale — entry point: Three.js setup, lighting, world assembly, game loop, input wiring, save/restore & readiness flag
// ============================================================================================================================
// MODULE MAP (all 19 game/ source files — filename | exports | responsibility)
// - index.html           | DOM markup + importmap                     | Canvas, title card, HUD, clock, race timer, parchment map & touch controls
// - src/main.js          | initLanternValeGame (entry)                | Renderer, lights, world assembly, F-priority input, save/load & main loop
// - src/config.js        | WORLD_SIZE,HALF_WORLD,WATER_LEVEL,WORLD_SEED,BOUND_RADIUS,PALETTE,BRIDGE_SPEC,LANDMARKS,LANDMARK_BY_ID,RIVER_CONTROL_POINTS,ROAD_SEGMENTS,QUESTS,VIEWPOINTS | Core island constants, palette, roads & quests
// - src/audio.js         | createAudioEngine                          | Procedural WebAudio wind, birds, pentatonic music, footsteps, shrine/race & festival SFX
// - src/player.js        | createPlayerController                     | Third-person foot & horse movement, stamina, collisions, jumps & dynamic camera
// - src/random.js        | createRng,clamp,lerp,smoothstep,hash2D,valueNoise2D,fbm2D,ridgedNoise2D,sampleCatmullRom,pointToSegmentDistSq | Deterministic PRNG, noise & splines
// - src/terrain.js       | buildWorldData,getQuestRoutePoints,getRiverInfo,getRoadDistance,getTerrainHeight,getTerrainNormal,getBridgeDeckHeight,getWalkableHeight,getTerrainColorRGB,createTerrainMesh | Analytic island heightfield, roads, river & bridge math
// - src/quests.js        | createQuestSystem                          | 5-lantern delivery chain, tapered sky beacon, 40 fireflies, 5 viewpoints & fireworks
// - src/glow.js          | createGlowTexture                          | Shared procedural radial glow canvas texture for lanterns, beacons & fireflies
// - src/activities.js    | createShrinePuzzle,createHorseRace,createDayNightCycle | Mountain Shrine 4-lantern puzzle, 8-gate Valley Horse Race & 10-min Day/Night cycle
// - src/hud.js           | createHud                                  | Circular minimap, parchment world map, compass, time clock, race HUD, toasts & touch UI
// - src/characters.js    | createFlatMaterial,shadeHexColor,normalizeAngleDelta,attachHumanoidFace,createHumanoidRig,createCourierModel | Shared humanoid rig & Lantern Courier model/animation
// - src/horse.js         | createHorseModel                           | Articulated rideable chestnut horse with gallop/idle gait, dust pool & golden aura
// - src/nature.js        | createNature                               | Instanced pine/round forests, boulders, grass tufts, shrubs, fences, signposts & road lamps
// - src/scenery.js       | createWaterAndRiver,createSkyAndAtmosphere | Animated ocean/surf shader, river, waterfall, day/night sky dome, clouds, stars & birds
// - src/landmarks.js     | VILLAGER_DIALOGUE_LINES,createLandmarks    | Data-driven builders (buildHouse/buildStall/buildLanternPost) for 7 landmarks & wildlife
// - src/villagers.js     | VILLAGER_DIALOGUE_LINES,VILLAGER_PRESETS,createVillagerModel,animateVillager,createVillageCrowd | 8 villager outfits, walk animation, dialogue & day/night home schedule
// - src/shots.js         | parseQueryOptions,applyShotPreset          | Deterministic capture presets ?shot=1..10 (fixed lighting, no day/night drift)
// - src/style.css        | CSS stylesheet                             | Golden-hour translucent HUD panels, compass, clock, race pill, map frame & touch layout
// ============================================================================================================================
import * as THREE from 'three';
import { LANDMARK_BY_ID, PALETTE } from './config.js';
import { createAudioEngine } from './audio.js';
import { createPlayerController } from './player.js';
import { createQuestSystem } from './quests.js';
import { createShrinePuzzle, createHorseRace, createDayNightCycle } from './activities.js';
import { createHud } from './hud.js';
import { createCourierModel } from './characters.js';
import { buildWorldData, createTerrainMesh, getWalkableHeight } from './terrain.js';
import { createHorseModel } from './horse.js';
import { createNature } from './nature.js';
import { createWaterAndRiver, createSkyAndAtmosphere } from './scenery.js';
import { createLandmarks } from './landmarks.js';
import { applyShotPreset, parseQueryOptions } from './shots.js';

function initLanternValeGame() {
  const canvas = document.getElementById('game-canvas');
  const { shot } = parseQueryOptions();
  // ---- Renderer ----
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // ---- Scene & Lighting ----
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.skyHorizon);
  scene.fog = new THREE.FogExp2(PALETTE.fogColor, 0.00142);
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 2200);
  const hemiLight = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 0.96);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(PALETTE.sunColor, 2.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 420;
  const shadowSpan = 88;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  sunLight.shadow.bias = -0.00055;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);
  const rimFill = new THREE.DirectionalLight(0xf0ad84, 0.48);
  rimFill.position.set(-135, 52, 62);
  scene.add(rimFill);
  const currentSunDir = new THREE.Vector3(0.88, 0.27, -0.39).normalize();

  function setSunLightFromDir(dir, elevDeg = 15.5, isNight = false) {
    currentSunDir.copy(dir).normalize();
    const night = isNight || elevDeg < 0;
    if (night) {
      sunLight.color.setHex(0x9bb8f5);
      sunLight.intensity = 0.98;
      hemiLight.color.setHex(0x566ea8);
      hemiLight.groundColor.setHex(0x382c3a);
      hemiLight.intensity = 0.66;
      rimFill.color.setHex(0x6b84c4);
      rimFill.intensity = 0.36;
      renderer.toneMappingExposure = 0.98;
    } else {
      const lowT = THREE.MathUtils.clamp((15.5 - elevDeg) / 10, 0, 1);
      sunLight.color.setHex(PALETTE.sunColor).lerp(new THREE.Color(0xffa05c), lowT);
      sunLight.intensity = THREE.MathUtils.lerp(2.25, 1.85, lowT);
      hemiLight.color.setHex(PALETTE.hemiSky);
      hemiLight.groundColor.setHex(PALETTE.hemiGround);
      hemiLight.intensity = THREE.MathUtils.lerp(0.92, 0.72, lowT);
      rimFill.color.setHex(0xf0ad84);
      rimFill.intensity = 0.48;
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.04, 0.94, lowT);
    }
    water?.setSunDir(currentSunDir);
    water?.setNightMode(night);
  }
  function applyDayNightLights(dir, f) {
    currentSunDir.copy(dir).normalize();
    sunLight.color.setHex(f.sunLight);
    sunLight.intensity = f.sunInt;
    hemiLight.color.setHex(f.hemiSky);
    hemiLight.groundColor.setHex(f.hemiGnd);
    hemiLight.intensity = f.hemiInt;
    rimFill.color.setHex(f.rim);
    rimFill.intensity = f.rimInt;
    renderer.toneMappingExposure = f.exp;
  }

  // ---- World Assembly ----
  buildWorldData();
  scene.add(createTerrainMesh());
  const water = createWaterAndRiver();
  scene.add(water.group);
  const sky = createSkyAndAtmosphere(scene);
  setSunLightFromDir(sky.sunDir, 15.5);
  const nature = createNature(scene);
  const landmarks = createLandmarks(scene);

  // ---- Solid-world colliders from landmark buildings (indices 0,2..6) + instanced trees ----
  function collectBuildingColliders(root) {
    root.updateMatrixWorld(true);
    const out = [];
    const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
    root.children.forEach((child, index) => {
      if (index === 1 || index >= 7) return;
      child.traverse((obj) => {
        if (!obj.isMesh) return;
        box.setFromObject(obj);
        box.getSize(size);
        box.getCenter(center);
        const r = Math.max(size.x, size.z) / 2;
        if (size.y < 2.4 || r < 0.8 || r > 7.5) return;
        if (box.min.y > getWalkableHeight(center.x, center.z) + 2.2) return;
        if (out.some((c) => Math.hypot(c.x - center.x, c.z - center.z) < Math.max(c.r, r) * 0.7)) return;
        out.push({ x: center.x, z: center.z, r: r * 0.92, top: box.max.y });
      });
    });
    return out;
  }
  const worldColliders = [...collectBuildingColliders(landmarks.group), ...(nature.treeColliders || [])];

  const courier = createCourierModel();
  scene.add(courier.root);
  const horse = createHorseModel(scene);
  scene.add(horse.root);

  // ---- Audio, HUD, Quests, Activities & Player ----
  const audio = createAudioEngine();
  let gameStarted = false, paused = false, restartArmedUntil = 0, lastSaveAt = 0;
  let hud = null, player = null, quests = null, shrinePuzzle = null, horseRace = null, dayNight = null;
  const SAVE_KEY = 'lantern-vale-save-v1';
  const NPC_TALK_RADIUS = 5.5;

  function setNightAtmosphere(enabled) {
    const isNight = !!enabled;
    const lightDir = sky.setNightMode(isNight);
    setSunLightFromDir(lightDir, isNight ? -10 : 15.5, isNight);
    landmarks.setNightMode(isNight);
    landmarks.setFestivalGatherMode(isNight);
    quests?.setNightVisibility?.(isNight ? 1.0 : 0.0);
    hud?.setTimeOfDay?.(isNight ? 'Festival Night' : 'Dusk', isNight ? 'moon' : 'dusk', isNight ? '21:00' : '18:30');
  }

  function saveGame() {
    if (!player || !quests || shot !== null) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        version: 3,
        ...quests.getSaveData(),
        ...shrinePuzzle.getSaveData(),
        ...horseRace.getSaveData(),
        dayNightPhase: dayNight.getPhase(),
        x: player.state.pos.x,
        z: player.state.pos.z,
        yaw: player.state.yaw,
        camYaw: player.state.camYaw,
        horseX: player.state.horsePos.x,
        horseZ: player.state.horsePos.z,
        horseYaw: player.state.horseYaw,
        mounted: player.state.mounted,
      }));
    } catch { /* storage unavailable: session-only */ }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const save = JSON.parse(raw);
      if (!Number.isFinite(save.x) || !Number.isFinite(save.z)) return false;
      quests.restoreSaveData(save);
      shrinePuzzle.restoreSaveData(save);
      horseRace.restoreSaveData(save);
      if (quests.state.finished) setNightAtmosphere(true);
      else if (Number.isFinite(save.dayNightPhase)) dayNight.setPhase(save.dayNightPhase);
      const y = getWalkableHeight(save.x, save.z);
      player.state.pos.set(save.x, y, save.z);
      const horseX = Number.isFinite(save.horseX) ? save.horseX : save.x + 4;
      const horseZ = Number.isFinite(save.horseZ) ? save.horseZ : save.z + 3;
      player.state.horsePos.set(horseX, getWalkableHeight(horseX, horseZ), horseZ);
      player.state.yaw = save.yaw || 0;
      player.state.horseYaw = Number.isFinite(save.horseYaw) ? save.horseYaw : player.state.yaw;
      player.state.mounted = !!save.mounted;
      if (Number.isFinite(save.camYaw)) {
        player.state.camYaw = save.camYaw;
        player.state.targetCamYaw = save.camYaw;
      }
      player.state.camCurrentPos.set(save.x, y + 8, save.z + 14);
      player.state.camLookPos.set(save.x, y + 2.3, save.z);
      return true;
    } catch { return false; }
  }

  // F-key priority: Delivery > Shrine Puzzle / Horse Race / NPC Dialogue > Mount / Dismount Horse
  function handleInteract() {
    if (!gameStarted || !player || !quests || hud?.isWorldMapOpen()) return false;
    if (quests.tryDeliver(player.state.pos)) { saveGame(); return true; }
    if (shrinePuzzle?.tryInteract(player.state.pos)) { saveGame(); return true; }
    if (horseRace?.tryInteract(player.state)) return true;
    const npc = landmarks.findNearestTalkableNpc(player.state.pos, NPC_TALK_RADIUS);
    if (npc) {
      hud.showToast(`${npc.speaker}: "${npc.line}"`, 5.4);
      audio.playNpcGreet?.();
      return true;
    }
    return player.tryToggleMount();
  }

  hud = createHud({
    onStartGame: () => {
      if (gameStarted) return;
      gameStarted = true;
      audio.start();
      player.setInputEnabled(true);
      const restored = loadGame();
      hud.showToast(restored
        ? 'Save loaded — welcome back to Lantern Vale! (P pause, R restart)'
        : 'Follow the golden road to Meadow Farm — press F to mount, race, solve shrines, talk, or deliver!', 5.2);
    },
    onToggleMute: () => hud.setMuteDisplay(audio.toggleMute()),
    onMapToggle: (open) => { if (!shot && gameStarted) player?.setInputEnabled(!open); },
    onTouchMove: (x, y) => player?.setTouchMove(x, y),
    onTouchJump: () => { if (gameStarted && !hud.isWorldMapOpen()) player?.tryJump(); },
    onTouchMount: () => { if (gameStarted && !hud.isWorldMapOpen()) handleInteract(); },
  });
  quests = createQuestSystem({
    scene, hud, audio,
    onFestivalComplete: () => setNightAtmosphere(true),
    onFireflyReward: () => {
      player?.setInfiniteStamina(true);
      courier.setGoldenLantern(true);
      horse.setGoldenAura(true);
    },
  });
  shrinePuzzle = createShrinePuzzle({ scene, hud, audio, onSolved: () => saveGame() });
  horseRace = createHorseRace({ scene, hud, audio });
  dayNight = createDayNightCycle({ sky, water, landmarks, quests, hud, applyDayNightLights });
  player = createPlayerController({
    courier, horse, domElement: canvas,
    onToast: (msg, dur) => hud.showToast(msg, dur),
    onInteract: handleInteract,
    audio, colliders: worldColliders,
  });
  hud.setTitleFirstDelivery(player.state, quests.state);

  const wakeAudio = () => { if (gameStarted) audio.start(); };
  window.addEventListener('pointerdown', wakeAudio);
  window.addEventListener('keydown', wakeAudio);
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const keyLower = (e.key || '').toLowerCase();
    if (e.code === 'KeyN' || keyLower === 'n') {
      const muted = audio.toggleMute();
      hud.setMuteDisplay(muted);
      if (gameStarted || shot) hud.showToast(muted ? 'Sound muted (press N to unmute)' : 'Sound enabled', 2.0);
      return;
    }
    if (!gameStarted && !shot) return;
    if (gameStarted && shot === null && (e.code === 'KeyP' || keyLower === 'p')) {
      paused = !paused;
      if (paused) saveGame();
      hud.showToast(paused ? 'Paused — press P to resume' : 'Resumed', 2.2);
      return;
    }
    if (gameStarted && shot === null && (e.code === 'KeyR' || keyLower === 'r')) {
      if (performance.now() < restartArmedUntil) {
        try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
        location.reload();
      } else {
        restartArmedUntil = performance.now() + 3000;
        hud.showToast('Press R again within 3s to restart and clear save', 3.0);
      }
      return;
    }
    if (e.code === 'KeyM' || keyLower === 'm') {
      e.preventDefault();
      hud.toggleWorldMap();
    } else if (e.code === 'Escape' && hud.isWorldMapOpen()) {
      hud.setWorldMapOpen(false);
    }
  });

  // ---- Deterministic Capture Preset Mode (?shot=1..10, fixed lighting — never cycled) ----
  if (shot !== null) {
    gameStarted = true;
    document.body.classList.add('shot-mode', `shot-${shot}`);
    applyShotPreset(shot, {
      player, horse, quests, hud, sky,
      setSunLightFromDir, setNightAtmosphere, landmarks, shrinePuzzle, horseRace,
    });
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    if (hud.isWorldMapOpen()) hud.drawWorldMap(player.state, quests.state, clockTime);
  });

  function updateShadowCamera(focusPos) {
    const snap = 2.0;
    const fx = Math.round(focusPos.x / snap) * snap;
    const fy = Math.round(focusPos.y / snap) * snap;
    const fz = Math.round(focusPos.z / snap) * snap;
    sunLight.target.position.set(fx, fy, fz);
    sunLight.position.set(fx + currentSunDir.x * 180, fy + currentSunDir.y * 180, fz + currentSunDir.z * 180);
    sunLight.target.updateMatrixWorld();
  }

  // ---- Main Animation Loop ----
  let lastNow = performance.now(), clockTime = 1.6, renderedFrames = 0;
  const villageCenter = new THREE.Vector3(LANDMARK_BY_ID.village.x + 25, 16, LANDMARK_BY_ID.village.z - 25);

  function animate(now) {
    requestAnimationFrame(animate);
    if (paused) { lastNow = now; renderer.render(scene, camera); return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    clockTime += dt;

    dayNight.updateDayNightCycle(dt, { isShot: shot !== null, isStarted: gameStarted, isFestivalFinished: quests.state.finished });
    water.update(clockTime, scene.fog);
    nature.update(clockTime);
    landmarks.update(clockTime, dt, gameStarted ? player.state.pos : null);
    sky.update(clockTime, dt, player.state.pos);
    shrinePuzzle.update(dt, clockTime, gameStarted ? player.state.pos : null, gameStarted && shot === null);

    if (shot !== null) {
      player.update(dt, clockTime, camera, true);
      quests.update(dt, clockTime, player.state.pos, false);
      hud.update(dt, clockTime, player.state, quests.state, { raceHud: horseRace.getHudState(player.state) });
      updateShadowCamera(player.state.pos);
    } else if (!gameStarted) {
      const angle = clockTime * 0.11 + 2.35, orbitR = 135;
      camera.position.set(villageCenter.x + Math.cos(angle) * orbitR, 52 + Math.sin(clockTime * 0.25) * 6, villageCenter.z + Math.sin(angle) * orbitR);
      camera.lookAt(villageCenter.x - 10, 14, villageCenter.z - 15);
      quests.update(dt, clockTime, null, false);
      updateShadowCamera(villageCenter);
    } else {
      player.update(dt, clockTime, camera, false);
      quests.update(dt, clockTime, player.state.pos, true);
      horseRace.updateRaceCheckpoints(dt, clockTime, player.state);
      const shrineTarget = quests.state.inDeliveryRange ? null : shrinePuzzle.getInteractState(player.state.pos);
      const raceTarget = (quests.state.inDeliveryRange || shrineTarget) ? null : horseRace.getInteractState(player.state);
      const customPrompt = shrineTarget?.prompt || raceTarget?.prompt || null;
      const customTouchLabel = shrineTarget
        ? (shrineTarget.kind === 'lantern' ? 'Light' : 'Watch')
        : (raceTarget?.kind === 'raceStart' ? 'Race' : null);
      const nearNpc = (quests.state.inDeliveryRange || shrineTarget || raceTarget)
        ? null
        : landmarks.findNearestTalkableNpc(player.state.pos, NPC_TALK_RADIUS);
      hud.update(dt, clockTime, player.state, quests.state, {
        canDeliver: quests.state.inDeliveryRange,
        customPrompt,
        customTouchLabel,
        nearNpc,
        raceHud: horseRace.getHudState(player.state),
      });
      audio.update(dt);
      if (now - lastSaveAt > 5000) { lastSaveAt = now; saveGame(); }
      updateShadowCamera(player.state.pos);
    }
    renderer.render(scene, camera);
    renderedFrames++;
    if (renderedFrames === 4 && !window.__gameReady) window.__gameReady = true;
  }
  requestAnimationFrame(animate);
}
initLanternValeGame();

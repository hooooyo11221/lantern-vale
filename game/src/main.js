// Lantern Vale — entry point: Three.js setup, lighting, world assembly, game loop, input wiring, and readiness flag
import * as THREE from 'three';
import { LANDMARK_BY_ID, PALETTE } from './config.js';
import {
  buildWorldData,
  createSkyAndAtmosphere,
  createTerrainMesh,
  createWaterAndRiver,
} from './terrain.js';
import { createNature } from './nature.js';
import { createLandmarks } from './landmarks.js';
import { createCourierModel, createHorseModel } from './characters.js';
import { createAudioEngine } from './audio.js';
import { createHud } from './hud.js';
import { createQuestSystem } from './quests.js';
import { createPlayerController } from './player.js';
import { applyShotPreset, parseQueryOptions } from './shots.js';

function initLanternValeGame() {
  const canvas = document.getElementById('game-canvas');
  const { shot } = parseQueryOptions();

  // ---- Renderer ----
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ---- Scene & Golden-Hour Atmosphere ----
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.skyHorizon);
  scene.fog = new THREE.FogExp2(PALETTE.fogColor, 0.00142);

  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 2200);

  // ---- Lights (one tight shadow-casting sun + warm hemisphere + soft fill) ----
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
      // Cool silver moonlight keeping characters and buildings clearly readable while lanterns & fireworks pop warm gold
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

  // ---- World Assembly ----
  buildWorldData();
  const terrainMesh = createTerrainMesh();
  scene.add(terrainMesh);

  const water = createWaterAndRiver();
  scene.add(water.group);

  const sky = createSkyAndAtmosphere(scene);
  setSunLightFromDir(sky.sunDir, 15.5);

  const nature = createNature(scene);
  const landmarks = createLandmarks(scene);

  function setNightAtmosphere(enabled) {
    const isNight = !!enabled;
    const lightDir = sky.setNightMode(isNight);
    setSunLightFromDir(lightDir, isNight ? -10 : 15.5, isNight);
    landmarks.setNightMode(isNight);
    landmarks.setFestivalGatherMode(isNight);
  }

  const courier = createCourierModel();
  scene.add(courier.root);

  const horse = createHorseModel(scene);
  scene.add(horse.root);

  // ---- Audio, HUD, Quests, Player ----
  const audio = createAudioEngine();

  let gameStarted = false;
  let hud = null;
  let player = null;
  let quests = null;
  const NPC_TALK_RADIUS = 5.5;

  // Unified F-key / touch action priority: 1. Deliver lantern > 2. Talk to villager NPC > 3. Mount/Dismount horse
  function handleInteract() {
    if (!gameStarted || !player || !quests || hud?.isWorldMapOpen()) return false;
    if (quests.tryDeliver(player.state.pos)) return true;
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
      hud.showToast('Follow the golden road to Meadow Farm — press F to mount, talk, or deliver!', 5.0);
    },
    onToggleMute: () => {
      const m = audio.toggleMute();
      hud.setMuteDisplay(m);
    },
    onMapToggle: (open) => {
      if (!shot && gameStarted) player?.setInputEnabled(!open);
    },
    onTouchMove: (x, y) => {
      player?.setTouchMove(x, y);
    },
    onTouchJump: () => {
      if (gameStarted && !hud.isWorldMapOpen()) player?.tryJump();
    },
    onTouchMount: () => {
      if (gameStarted && !hud.isWorldMapOpen()) handleInteract();
    },
  });

  quests = createQuestSystem({
    scene,
    hud,
    audio,
    onFestivalComplete: () => {
      // Transition valley smoothly into starry night for the 5/5 Lantern Festival celebration
      setNightAtmosphere(true);
    },
    onFireflyReward: () => {
      // 40/40 fireflies reward: infinite stamina + golden courier lantern + radiant golden horse aura
      player?.setInfiniteStamina(true);
      courier.setGoldenLantern(true);
      horse.setGoldenAura(true);
    },
  });

  player = createPlayerController({
    courier,
    horse,
    domElement: canvas,
    onToast: (msg, dur) => hud.showToast(msg, dur),
    onInteract: handleInteract,
    audio,
  });
  hud.setTitleFirstDelivery(player.state, quests.state);

  // Start WebAudio cleanly on first user interaction once started
  const wakeAudio = () => {
    if (gameStarted) audio.start();
  };
  window.addEventListener('pointerdown', wakeAudio);
  window.addEventListener('keydown', wakeAudio);

  // Global hotkeys: M toggles world map, Esc closes map, N mutes/unmutes sound
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const keyLower = (e.key || '').toLowerCase();
    if (e.code === 'KeyN' || keyLower === 'n') {
      const muted = audio.toggleMute();
      hud.setMuteDisplay(muted);
      if (gameStarted || shot) {
        hud.showToast(muted ? 'Sound muted (press N to unmute)' : 'Sound enabled', 2.0);
      }
      return;
    }
    if (!gameStarted && !shot) return;
    if (e.code === 'KeyM' || keyLower === 'm') {
      e.preventDefault();
      hud.toggleWorldMap();
    } else if (e.code === 'Escape' && hud.isWorldMapOpen()) {
      hud.setWorldMapOpen(false);
    }
  });

  // ---- Screenshot Preset Mode (?shot=1..4) ----
  if (shot !== null) {
    gameStarted = true;
    document.body.classList.add('shot-mode');
    applyShotPreset(shot, {
      player,
      horse,
      quests,
      hud,
      sky,
      setSunLightFromDir,
      setNightAtmosphere,
      landmarks,
    });
  }

  // ---- Window Resize ----
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    if (hud.isWorldMapOpen()) {
      hud.drawWorldMap(player.state, quests.state, clockTime);
    }
  });

  // ---- Keep directional shadow frustum tightly centered around the player ----
  function updateShadowCamera(focusPos) {
    // Snap to coarse grid to avoid shadow edge shimmer while moving
    const snap = 2.0;
    const fx = Math.round(focusPos.x / snap) * snap;
    const fy = Math.round(focusPos.y / snap) * snap;
    const fz = Math.round(focusPos.z / snap) * snap;
    sunLight.target.position.set(fx, fy, fz);
    sunLight.position.set(
      fx + currentSunDir.x * 180,
      fy + currentSunDir.y * 180,
      fz + currentSunDir.z * 180
    );
    sunLight.target.updateMatrixWorld();
  }

  // ---- Main Animation Loop ----
  let lastNow = performance.now();
  let clockTime = 1.6;
  let renderedFrames = 0;
  const villageCenter = new THREE.Vector3(LANDMARK_BY_ID.village.x + 25, 16, LANDMARK_BY_ID.village.z - 25);

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    clockTime += dt;

    // Gentle living world animations run in all states (title, play, and shot presets)
    water.update(clockTime, scene.fog);
    nature.update(clockTime);
    landmarks.update(clockTime, dt, gameStarted ? player.state.pos : null);
    sky.update(clockTime, dt, player.state.pos);

    if (shot !== null) {
      // Hold composed screenshot framing while keeping subtle life & animations active
      player.update(dt, clockTime, camera, true);
      quests.update(dt, clockTime, player.state.pos, false);
      hud.update(dt, clockTime, player.state, quests.state, null);
      updateShadowCamera(player.state.pos);
    } else if (!gameStarted) {
      // Title screen: serene slow orbit overlooking Lantern Village & river valley
      const angle = clockTime * 0.11 + 2.35;
      const orbitR = 135;
      camera.position.set(
        villageCenter.x + Math.cos(angle) * orbitR,
        52 + Math.sin(clockTime * 0.25) * 6,
        villageCenter.z + Math.sin(angle) * orbitR
      );
      camera.lookAt(villageCenter.x - 10, 14, villageCenter.z - 15);
      quests.update(dt, clockTime, null, false);
      updateShadowCamera(villageCenter);
    } else {
      // Active gameplay
      player.update(dt, clockTime, camera, false);
      quests.update(dt, clockTime, player.state.pos, true);
      const nearNpc = quests.state.inDeliveryRange
        ? null
        : landmarks.findNearestTalkableNpc(player.state.pos, NPC_TALK_RADIUS);
      hud.update(dt, clockTime, player.state, quests.state, {
        canDeliver: quests.state.inDeliveryRange,
        nearNpc,
      });
      audio.update(dt);
      updateShadowCamera(player.state.pos);
    }

    renderer.render(scene, camera);

    renderedFrames++;
    if (renderedFrames === 4 && !window.__gameReady) {
      window.__gameReady = true;
    }
  }

  requestAnimationFrame(animate);
}

initLanternValeGame();

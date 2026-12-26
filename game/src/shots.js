// Deterministic capture presets for ?shot=1..10 (fixed time-of-day lighting; gracefully ignores ?seed=)
import { BRIDGE_SPEC, LANDMARK_BY_ID } from './config.js';
import { getTerrainHeight, getWalkableHeight } from './terrain.js';

function bridgeLocalToWorld(lx, lz) {
  const rotY = -BRIDGE_SPEC.angle;
  return [
    BRIDGE_SPEC.x + lx * Math.cos(rotY) + lz * Math.sin(rotY),
    BRIDGE_SPEC.z - lx * Math.sin(rotY) + lz * Math.cos(rotY),
  ];
}

export function parseQueryOptions() {
  const params = new URLSearchParams(window.location.search);
  const rawShot = params.get('shot');
  // Accept seed parameter gracefully while keeping world generation deterministic
  const seed = params.get('seed');
  const shotNum = rawShot ? parseInt(rawShot, 10) : null;
  const shot = shotNum >= 1 && shotNum <= 10 ? shotNum : null;
  return { shot, seed };
}

function buildPresets() {
  const [brPx, brPz] = bridgeLocalToWorld(-5.5, -1.0);
  const [brCx, brCz] = bridgeLocalToWorld(-10.5, 11.5);
  const sh = LANDMARK_BY_ID.shrine;
  return {
    // 1: Overlook vista across Lantern Village, Stone Bridge & Lighthouse
    1: {
      sun: 15.5, quest: [0, 7], beamYaw: -2.2,
      pose: { x: -165.5, z: 104.0, yaw: 2.15, horseX: -154.0, horseZ: 109.2, horseYaw: 0.62 },
      cam: (py) => [[-174.5, Math.max(py + 4.4, getTerrainHeight(-174.5, 113.5) + 2.8), 113.5], [78, 14, -18]],
    },
    // 2: Gallop along Northeast Coast Road toward Lighthouse
    2: {
      sun: 14.0, quest: [3, 19], beamYaw: -2.45, gallopTurn: 0.25,
      pose: { x: 194.8, z: -147.2, yaw: 1.02, mounted: true, speed: 28 },
      cam: (py) => [[188.5, Math.max(py + 2.0, getTerrainHeight(188.5, -158.6) + 1.6), -158.6], [216, 18.0, -142]],
    },
    // 3: Stone Bridge looking NNE toward Mountain Shrine
    3: {
      sun: 7.6, quest: [2, 14],
      pose: { x: brPx, z: brPz, yaw: 2.92, horseX: -24, horseZ: -4, horseYaw: 1.25 },
      cam: () => [[brCx, 10.6, brCz], [24, 15.5, -145]],
    },
    // 4: Full-screen parchment world map (2-world-map.jpg)
    4: {
      sun: 15.0, quest: [4, 27], worldMap: true,
      pose: { x: 112, z: -24, yaw: -1.65, mounted: true, speed: 0 },
      cam: (py) => [[126, py + 7, -14], [-50, 14, 15]],
    },
    // 5: Village square daytime close-up
    5: {
      sun: 13.5, quest: [0, 7],
      pose: { x: -101, z: 55, yaw: 2.5, horseX: -118, horseZ: 70, horseYaw: 2.2 },
      cam: (py) => [[-109, py + 3.4, 60], [-87, py + 1.6, 38]],
    },
    // 6: Festival Finale Night — self-consistent 5/5 lanterns, 40/40 fireflies, 5/5 viewpoints, 12:28 & Stamina ∞ (4-festival-finale.jpg)
    6: {
      night: true, fireworks: true,
      quest: [5, 40, { viewpointsCount: 5, elapsedTime: 748, grantReward: true }],
      banner: ['Festival of Lanterns Lit!', 'All five valley beacons shine tonight'],
      pose: { x: -97.2, z: 49.0, yaw: 2.65, horseX: -82.0, horseZ: 45.2, horseYaw: -1.65 },
      cam: (py) => [[-102.6, py + 2.7, 61.6], [-91.5, py + 6.9, 28.0]],
    },
    // 7: Meadow Farm & grazing sheep close-up
    7: {
      sun: 14.5, quest: [1, 12],
      pose: { x: 80, z: 84, yaw: 0.6, horseX: 71, horseZ: 88, horseYaw: 0.9 },
      cam: (py) => [[68, py + 5.5, 98], [102, py + 2, 62]],
    },
    // 8: Mountain Shrine Puzzle Night Close-Up — 4 lit braziers, glowing shrine courtyard, swirling spirits & foreground courier (3-shrine-puzzle.jpg)
    8: {
      night: true, shrineSolved: true,
      clock: ['Night', 'moon', '22:15'],
      quest: [3, 18],
      banner: ['The Shrine Lanterns Sing!', 'All four sacred braziers resonate above Lantern Vale'],
      pose: { x: sh.x - 1.6, z: sh.z + 21.4, yaw: 2.75, horseX: sh.x - 10.5, horseZ: sh.z + 20.2, horseYaw: 1.9 },
      cam: (py) => [[sh.x + 1.8, py + 1.8, sh.z + 28.8], [sh.x - 0.1, py + 5.9, sh.z + 4.5]],
    },
    // 9: Valley Horse Race Cover — low 3/4 hero framing bursting through glowing checkpoint ring (1-horse-race.jpg)
    9: {
      sun: 14.5, clock: ['Dusk', 'dusk', '18:30'],
      quest: [1, 14], race: [1, 11.4], gallopTurn: 0.15,
      pose: { x: 53.2, z: -5.4, yaw: 1.32, mounted: true, speed: 28, stamina: 0.72 },
      cam: (py) => [[46.2, Math.max(py + 1.55, getTerrainHeight(46.2, -1.6) + 1.45), -1.6], [57.2, py + 2.72, -5.5]],
    },
    // 10: Night Village — closed market stalls, glowing cottage windows & villagers walking home
    10: {
      nightVillage: true, clock: ['Night', 'moon', '23:15'],
      quest: [1, 16],
      pose: { x: -99.0, z: 54.0, yaw: 2.35, horseX: -84.0, horseZ: 56.5, horseYaw: -2.1 },
      cam: (py) => [[-107.5, py + 3.6, 61.5], [-90.0, py + 3.0, 36.0]],
    },
  };
}

export function applyShotPreset(
  shotNum,
  { player, horse, quests, hud, sky, setSunLightFromDir, setNightAtmosphere, landmarks, shrinePuzzle, horseRace }
) {
  hud.hideTitleOverlay();
  player.setInputEnabled(false);
  setNightAtmosphere?.(false);

  const preset = buildPresets()[shotNum];
  if (!preset) return { freezeDust: false };

  if (preset.night) {
    setNightAtmosphere(true);
  } else if (preset.nightVillage) {
    const moonDir = sky.setNightMode(true);
    setSunLightFromDir(moonDir, -10, true);
    landmarks.setNightVillagePreset();
    quests.setNightVisibility(1.0);
  } else {
    const sunDir = sky.setSunElevation(preset.sun);
    setSunLightFromDir(sunDir, preset.sun);
  }

  if (preset.clock) hud.setTimeOfDay(...preset.clock);
  if (preset.quest) quests.setPresetState(...preset.quest);
  if (preset.fireworks) quests.seedFestivalFireworks();
  if (preset.shrineSolved) shrinePuzzle?.setPresetSolved();
  if (preset.race) horseRace?.setPresetRace(...preset.race);
  if (preset.banner) hud.showBanner(preset.banner[0], preset.banner[1], 60.0);

  const py = getWalkableHeight(preset.pose.x, preset.pose.z);
  const [camPos, camTarget] = preset.cam(py);
  player.setPose({ mounted: false, speed: 0, ...preset.pose, camPos, camTarget });

  if (preset.beamYaw !== undefined) landmarks.beamRig.rotation.y = preset.beamYaw;
  if (preset.worldMap) hud.setWorldMapOpen(true);

  if (preset.gallopTurn !== undefined) {
    horse.setGallopPhase(4.45);
    horse.updateAnimation(0.016, 2.4, { speed: 28, maxSpeed: 29, turnRate: preset.gallopTurn, freezeDust: true });
    horse.seedGallopDustTrail();
    return { freezeDust: true };
  }
  return { freezeDust: false };
}

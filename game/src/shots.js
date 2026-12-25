// Composed screenshot presets for ?shot=1..10 (gracefully ignoring ?seed=; fixed time-of-day)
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
  // Accept seed parameter gracefully while keeping the island deterministic
  const seed = params.get('seed');
  const shotNum = rawShot ? parseInt(rawShot, 10) : null;
  const shot = shotNum >= 1 && shotNum <= 10 ? shotNum : null;
  return { shot, seed };
}

export function applyShotPreset(
  shotNum,
  { player, horse, quests, hud, sky, setSunLightFromDir, setNightAtmosphere, landmarks, shrinePuzzle, horseRace }
) {
  hud.hideTitleOverlay();
  player.setInputEnabled(false);
  setNightAtmosphere?.(false);

  if (shotNum === 1) {
    // Cover vista: hillside road above Lantern Village looking across valley toward village, bridge, lighthouse & beacon
    const sunDir = sky.setSunElevation(15.5);
    setSunLightFromDir(sunDir, 15.5);
    quests.setPresetState(0, 7); // Leg 1: Village -> Meadow Farm (beacon & golden route clearly inside frame)

    const px = -165.5;
    const pz = 104.0;
    const py = getWalkableHeight(px, pz);
    const camX = -174.5;
    const camZ = 113.5;
    const camY = Math.max(py + 4.4, getTerrainHeight(camX, camZ) + 2.8);

    player.setPose({
      x: px,
      z: pz,
      yaw: 2.15,
      mounted: false,
      speed: 0,
      horseX: -154.0,
      horseZ: 109.2,
      horseYaw: 0.62,
      camPos: [camX, camY, camZ],
      camTarget: [78, 14, -18],
    });
    // Angle lighthouse beam gently across the sea horizon
    landmarks.beamRig.rotation.y = -2.2;
    return { freezeDust: false };
  }

  if (shotNum === 2) {
    // Riding horse at gallop along Northeast Coast Road toward Lighthouse: low 3/4 rear-side hero framing, extended stride, hoof dust, sparkling sunset sea & coastal surf left, clear of trees
    const sunDir = sky.setSunElevation(14.0);
    setSunLightFromDir(sunDir, 14.0);
    quests.setPresetState(3, 19); // Leg 4: Shrine -> Lighthouse

    const px = 194.8;
    const pz = -147.2;
    const py = getWalkableHeight(px, pz);
    const camX = 188.5;
    const camZ = -158.6;
    const camY = Math.max(py + 2.0, getTerrainHeight(camX, camZ) + 1.6);

    player.setPose({
      x: px,
      z: pz,
      yaw: 1.02, // Facing ESE along coast road toward Lighthouse (255, -110)
      mounted: true,
      speed: 28,
      camPos: [camX, camY, camZ],
      camTarget: [216, 18.0, -142],
    });
    // Lock gallop animation to peak extended airborne stride and seed warm hoof dust puffs
    horse.setGallopPhase(4.45);
    horse.updateAnimation(0.016, 2.4, { speed: 28, maxSpeed: 29, turnRate: 0.25, freezeDust: true });
    horse.seedGallopDustTrail();
    landmarks.beamRig.rotation.y = -2.45;
    return { freezeDust: true };
  }

  if (shotNum === 3) {
    // Stone Bridge at lower sunset angle looking NNE toward Mountain Shrine & beacon, clear of foreground lamp posts
    const sunDir = sky.setSunElevation(7.6);
    setSunLightFromDir(sunDir, 7.6);
    quests.setPresetState(2, 14); // Leg 3: Windmill -> Mountain Shrine

    const [px, pz] = bridgeLocalToWorld(-5.5, -1.0);
    const [camX, camZ] = bridgeLocalToWorld(-10.5, 11.5);
    const camY = 10.6;

    player.setPose({
      x: px,
      z: pz,
      yaw: 2.92, // Standing on the stone bridge looking NNE toward Mountain Shrine (35, -195)
      mounted: false,
      speed: 0,
      horseX: -24,
      horseZ: -4,
      horseYaw: 1.25,
      camPos: [camX, camY, camZ],
      camTarget: [24, 15.5, -145],
    });
    return { freezeDust: false };
  }

  if (shotNum === 4) {
    // Full-screen parchment world map open over blurred golden-hour island with quest card visible
    const sunDir = sky.setSunElevation(15.0);
    setSunLightFromDir(sunDir, 15.0);
    quests.setPresetState(4, 27); // Leg 5: Lighthouse -> Village (golden route spans whole island!)

    const px = 112;
    const pz = -24;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: -1.65,
      mounted: true,
      speed: 0,
      camPos: [px + 14, py + 7, pz + 10],
      camTarget: [-50, 14, 15],
    });
    hud.setWorldMapOpen(true);
    return { freezeDust: false };
  }

  if (shotNum === 5) {
    // Village square close-up: strolling NPC villagers, market stalls, lantern strings & clock tower
    const sunDir = sky.setSunElevation(13.5);
    setSunLightFromDir(sunDir, 13.5);
    quests.setPresetState(0, 7);

    const px = -101;
    const pz = 55;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 2.5,
      mounted: false,
      speed: 0,
      horseX: -118,
      horseZ: 70,
      horseYaw: 2.2,
      camPos: [-109, py + 3.4, 60],
      camTarget: [-87, py + 1.6, 38],
    });
    return { freezeDust: false };
  }

  if (shotNum === 6) {
    // Finale Night: all five lanterns delivered, indigo night sky with moon, stars & vivid fireworks, low close square framing with courier & 4+ villagers facing the glowing monument
    setNightAtmosphere(true);
    quests.setPresetState(5, 27); // finished -> fireworks in quest update
    quests.seedFestivalFireworks();
    hud.showBanner('Festival of Lanterns Lit!', 'All five valley beacons shine tonight', 60.0);

    const px = -97.2;
    const pz = 49.0;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 2.65, // Facing NNE toward central Lantern Monument & festival fireworks
      mounted: false,
      speed: 0,
      horseX: -82.0,
      horseZ: 45.2,
      horseYaw: -1.65, // Waiting cleanly at far right square edge, clear of stalls
      camPos: [-102.6, py + 2.7, 61.6],
      camTarget: [-91.5, py + 6.9, 28.0],
    });
    return { freezeDust: false };
  }

  if (shotNum === 7) {
    // Meadow Farm close-up: grazing sheep in foreground, barn & windmill behind
    const sunDir = sky.setSunElevation(14.5);
    setSunLightFromDir(sunDir, 14.5);
    quests.setPresetState(1, 12); // Leg 2: Farm -> Windmill

    const px = 80;
    const pz = 84;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 0.6,
      mounted: false,
      speed: 0,
      horseX: 71,
      horseZ: 88,
      horseYaw: 0.9,
      camPos: [68, py + 5.5, 98],
      camTarget: [102, py + 2, 62],
    });
    return { freezeDust: false };
  }

  if (shotNum === 8) {
    // Mountain Shrine Puzzle at night: 4 lit stone lanterns, swirling golden spirit fireflies & radiant shrine gate
    setNightAtmosphere(true);
    hud.setTimeOfDay('Night', 'moon', '22:15');
    quests.setPresetState(3, 18);
    shrinePuzzle?.setPresetSolved();
    hud.showBanner('The Shrine Lanterns Sing!', 'All four sacred braziers resonate above Lantern Vale', 60.0);

    const sh = LANDMARK_BY_ID.shrine;
    const px = sh.x - 2.6;
    const pz = sh.z + 17.5;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 2.95,
      mounted: false,
      speed: 0,
      horseX: sh.x - 11.2,
      horseZ: sh.z + 18.2,
      horseYaw: 1.9,
      camPos: [sh.x + 1.8, py + 5.4, sh.z + 28.5],
      camTarget: [sh.x, py + 6.4, sh.z + 2.0],
    });
    return { freezeDust: false };
  }

  if (shotNum === 9) {
    // Valley Horse Race: galloping on horseback through a glowing checkpoint gate with twin flags & race HUD timer
    const sunDir = sky.setSunElevation(14.5);
    setSunLightFromDir(sunDir, 14.5);
    hud.setTimeOfDay('Dusk', 'dusk', '18:30');
    quests.setPresetState(1, 14);
    horseRace?.setPresetRace(1, 11.4);

    const px = 51.2;
    const pz = -6.4;
    const py = getWalkableHeight(px, pz);
    const camX = 42.2;
    const camZ = -11.4;
    const camY = Math.max(py + 2.6, getTerrainHeight(camX, camZ) + 2.0);
    player.setPose({
      x: px,
      z: pz,
      yaw: 1.25,
      mounted: true,
      speed: 28,
      camPos: [camX, camY, camZ],
      camTarget: [62, py + 2.5, -1.5],
    });
    horse.setGallopPhase(4.45);
    horse.updateAnimation(0.016, 2.4, { speed: 28, maxSpeed: 29, turnRate: 0.15, freezeDust: true });
    horse.seedGallopDustTrail();
    return { freezeDust: true };
  }

  if (shotNum === 10) {
    // Night Village: closed market stalls, warm glowing cottage windows & villagers walking home to lit porches
    const moonDir = sky.setNightMode(true);
    setSunLightFromDir(moonDir, -10, true);
    landmarks.setNightVillagePreset();
    quests.setPresetState(1, 16);
    quests.setNightVisibility(1.0);
    hud.setTimeOfDay('Night', 'moon', '23:15');

    const px = -99.0;
    const pz = 54.0;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 2.35,
      mounted: false,
      speed: 0,
      horseX: -84.0,
      horseZ: 56.5,
      horseYaw: -2.1,
      camPos: [-107.5, py + 3.6, 61.5],
      camTarget: [-90.0, py + 3.0, 36.0],
    });
    return { freezeDust: false };
  }

  return { freezeDust: false };
}

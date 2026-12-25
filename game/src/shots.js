// Composed screenshot presets for ?shot=1..7 (gracefully ignoring ?seed=)
import { BRIDGE_SPEC } from './config.js';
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
  const shot = shotNum >= 1 && shotNum <= 7 ? shotNum : null;
  return { shot, seed };
}

export function applyShotPreset(shotNum, { player, horse, quests, hud, sky, setSunLightFromDir, landmarks }) {
  hud.hideTitleOverlay();
  player.setInputEnabled(false);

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
    // Riding horse at gallop along Northeast Coast Road toward Lighthouse: full horse & rider in lower center, full lighthouse roof in frame, sea left, pines right
    const sunDir = sky.setSunElevation(14.0);
    setSunLightFromDir(sunDir, 14.0);
    quests.setPresetState(3, 19); // Leg 4: Shrine -> Lighthouse

    const px = 184;
    const pz = -154;
    const py = getWalkableHeight(px, pz);
    const camX = 165;
    const camZ = -164;
    const camY = Math.max(py + 4.2, getTerrainHeight(camX, camZ) + 2.2);

    player.setPose({
      x: px,
      z: pz,
      yaw: 1.02, // Facing ESE directly along coast road toward Lighthouse (255, -110)
      mounted: true,
      speed: 26,
      camPos: [camX, camY, camZ],
      camTarget: [250, 18.5, -126],
    });
    // Advance gallop animation to a dynamic extended stride and seed warm hoof dust puffs
    horse.updateAnimation(0.18, 2.4, { speed: 26, maxSpeed: 28, turnRate: 0.35, freezeDust: true });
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
    // Finale: all five lanterns delivered, festival banner, fireworks & lively humanoid villagers in Lantern Village square
    const sunDir = sky.setSunElevation(9.0);
    setSunLightFromDir(sunDir, 9.0);
    quests.setPresetState(5, 27); // finished -> fireworks in quest update
    quests.seedFestivalFireworks();
    hud.showBanner('Festival of Lanterns Lit!', 'All five valley beacons shine tonight', 60.0);

    const px = -93.2;
    const pz = 49.8;
    const py = getWalkableHeight(px, pz);
    player.setPose({
      x: px,
      z: pz,
      yaw: 1.95,
      mounted: false,
      speed: 0,
      horseX: -87.4,
      horseZ: 54.8,
      horseYaw: -1.05,
      camPos: [-108.2, py + 4.1, 63.8],
      camTarget: [-89.2, py + 5.9, 35.5],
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

  return { freezeDust: false };
}

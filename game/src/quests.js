// Quest chain state, slender tapered golden beacon, delivery rings, 40 fireflies, hidden viewpoints & festival fireworks
import * as THREE from 'three';
import { LANDMARK_BY_ID, PALETTE, QUESTS, VIEWPOINTS } from './config.js';
import { createRng } from './random.js';
import { buildWorldData, getQuestRoutePoints, getWalkableHeight } from './terrain.js';
import { createGlowTexture } from './glow.js';
function createBeaconBeamMaterial({
  colorHex = PALETTE.beaconGold,
  height = 145,
  maxOpacity = 0.2,
  powerFade = 1.85,
  fresnelPower = 1.7,
  shimmerAmp = 0.08,
}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uHeight: { value: height },
      uMaxOpacity: { value: maxOpacity },
      uPowerFade: { value: powerFade },
      uFresnelPower: { value: fresnelPower },
      uShimmerAmp: { value: shimmerAmp },
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uHeight;
      varying float vHeightNorm;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vHeightNorm = clamp(position.y / uHeight, 0.0, 1.0);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uMaxOpacity;
      uniform float uPowerFade;
      uniform float uFresnelPower;
      uniform float uShimmerAmp;
      uniform float uTime;
      varying float vHeightNorm;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float baseFade = smoothstep(0.0, 0.038, vHeightNorm);
        float skyFade = pow(clamp(1.0 - vHeightNorm, 0.0, 1.0), uPowerFade) * smoothstep(1.0, 0.76, vHeightNorm);
        float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), uFresnelPower);
        float shimmer = 1.0 + sin(vHeightNorm * 14.0 - uTime * 2.2) * uShimmerAmp;
        float alpha = clamp(baseFade * skyFade * edgeFade * uMaxOpacity * shimmer, 0.0, 1.0);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
function createDestinationBeacon(glowTex) {
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'destinationBeacon';
  const outerHeight = 148;
  const outerBeamGeo = new THREE.CylinderGeometry(1.05, 1.85, outerHeight, 16, 1, true);
  outerBeamGeo.translate(0, outerHeight * 0.5, 0);
  const outerBeamMat = createBeaconBeamMaterial({
    colorHex: 0xffbe4a,
    height: outerHeight,
    maxOpacity: 0.19,
    powerFade: 1.65,
    fresnelPower: 1.7,
    shimmerAmp: 0.08,
  });
  beaconGroup.add(new THREE.Mesh(outerBeamGeo, outerBeamMat));
  const midHeight = 138;
  const midBeamGeo = new THREE.CylinderGeometry(0.56, 1.0, midHeight, 14, 1, true);
  midBeamGeo.translate(0, midHeight * 0.5, 0);
  const midBeamMat = createBeaconBeamMaterial({
    colorHex: 0xffd770,
    height: midHeight,
    maxOpacity: 0.2,
    powerFade: 1.85,
    fresnelPower: 1.85,
    shimmerAmp: 0.1,
  });
  beaconGroup.add(new THREE.Mesh(midBeamGeo, midBeamMat));
  const innerHeight = 124;
  const innerBeamGeo = new THREE.CylinderGeometry(0.22, 0.42, innerHeight, 10, 1, true);
  innerBeamGeo.translate(0, innerHeight * 0.5, 0);
  const innerBeamMat = createBeaconBeamMaterial({
    colorHex: 0xfff0b8,
    height: innerHeight,
    maxOpacity: 0.25,
    powerFade: 2.05,
    fresnelPower: 1.45,
    shimmerAmp: 0.12,
  });
  beaconGroup.add(new THREE.Mesh(innerBeamGeo, innerBeamMat));
  const ringGeo = new THREE.TorusGeometry(5.6, 0.28, 8, 32);
  ringGeo.rotateX(Math.PI * 0.5);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe27a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const deliveryRing = new THREE.Mesh(ringGeo, ringMat);
  deliveryRing.position.y = 0.52;
  beaconGroup.add(deliveryRing);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.8, 0.16, 8, 24).rotateX(Math.PI * 0.5),
    ringMat
  );
  innerRing.position.y = 0.68;
  beaconGroup.add(innerRing);
  const groundPool = new THREE.Mesh(
    new THREE.CircleGeometry(5.8, 24).rotateX(-Math.PI * 0.5),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffcb5c,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  groundPool.position.y = 0.24;
  beaconGroup.add(groundPool);
  const markerLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.88, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfff4c2,
      emissive: 0xffc448,
      emissiveIntensity: 2.4,
      flatShading: true,
    })
  );
  markerLantern.position.y = 3.2;
  beaconGroup.add(markerLantern);
  const beaconHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffcf64,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beaconHalo.position.y = 3.2;
  beaconHalo.scale.set(4.6, 4.6, 1);
  beaconGroup.add(beaconHalo);
  return {
    beaconGroup,
    beamMaterials: [outerBeamMat, midBeamMat, innerBeamMat],
    deliveryRing,
    innerRing,
    markerLantern,
    beaconHalo,
  };
}
function createDeliveredLanternMarkers(glowTex) {
  const matIron = new THREE.MeshStandardMaterial({ color: 0x353138, flatShading: true, roughness: 0.7, metalness: 0.4 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf2c256, flatShading: true, roughness: 0.4, metalness: 0.45 });
  const matBulb = new THREE.MeshStandardMaterial({
    color: 0xfff2c2,
    emissive: 0xffc64c,
    emissiveIntensity: 1.9,
    flatShading: true,
    roughness: 0.25,
  });
  const markers = [];
  for (let i = 0; i < QUESTS.length; i++) {
    const q = QUESTS[i];
    const lm = LANDMARK_BY_ID[q.toId];
    const dx = lm.x + (lm.deliveryOffset?.[0] ?? 0);
    const dz = lm.z + (lm.deliveryOffset?.[1] ?? 0);
    const dy = getWalkableHeight(dx, dz);
    const marker = new THREE.Group();
    marker.position.set(dx, dy, dz);
    marker.visible = false;
    if (q.toId === 'village') {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffd268,
          transparent: true,
          opacity: 0.46,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 3.35;
      halo.scale.set(4.4, 4.4, 1);
      marker.add(halo);
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.5, 6), matIron);
      base.position.y = 0.25;
      marker.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.7, 6), matIron);
      pole.position.y = 1.65;
      pole.castShadow = true;
      marker.add(pole);
      const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.26, 6), matGold);
      cradle.position.y = 3.05;
      marker.add(cradle);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), matBulb);
      bulb.position.y = 3.55;
      marker.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.36, 6), matIron);
      cap.position.y = 4.02;
      marker.add(cap);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffcf64,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 3.55;
      halo.scale.set(2.4, 2.4, 1);
      marker.add(halo);
    }
    markers.push(marker);
  }
  return markers;
}
export function createQuestSystem({ scene, hud, audio, onFestivalComplete, onFireflyReward }) {
  const rng = createRng(99301);
  const wd = buildWorldData();
  const group = new THREE.Group();
  group.name = 'questSystem';
  const glowTex = createGlowTexture();
  const DELIVERY_RADIUS = 11.0;
  const state = {
    questIndex: 0,
    completedCount: 0,
    finished: false,
    inDeliveryRange: false,
    fireflyRewardGranted: false,
    elapsedTime: 0,
    firefliesCollected: 0,
    totalFireflies: 40,
    discoveredViewpoints: new Set(),
    activeRoute: [],
    destination: { x: 0, y: 0, z: 0, name: '' },
  };
  // ---- 1. Slender Tapered Destination Beacon & Delivered Landmark Lanterns ----
  const beacon = createDestinationBeacon(glowTex);
  group.add(beacon.beaconGroup);
  const deliveredMarkers = createDeliveredLanternMarkers(glowTex);
  for (const m of deliveredMarkers) group.add(m);
  // ---- 2. 40 Collectible Glowing Fireflies Along Routes, Bridge & Viewpoints ----
  const fireflySpots = [];
  const guaranteedSpots = [
    [-4, -22], [3, -29], [11, -24], [-10, -16], [16, -20],
    [-162, 102], [-138, 80], // Hillside approach
    [-62, 23], [-36, 7],     // Village -> Bridge
    [48, -10], [72, 20],     // Bridge -> Farm
    [125, 50], [150, 26],    // Farm -> Windmill
    [136, -52], [96, -102], [62, -148], // Windmill -> Shrine
    [90, -193], [142, -176], [192, -148], [228, -126], // Coast road
    [226, -60], [194, -26], [108, -26], // Return route
    [-98, 104], [-84, 162], [-44, 214], // Harbour road & pier
    [-46, 94], [-64, -162],  // Mirror Lake & Whispering Falls
  ];
  for (const [fx, fz] of guaranteedSpots) {
    fireflySpots.push([fx, fz]);
  }
  const segKeys = Object.keys(wd.sampledRoads);
  while (fireflySpots.length < 40) {
    const key = segKeys[Math.floor(rng() * segKeys.length)];
    const pts = wd.sampledRoads[key];
    const p = pts[Math.floor(rng() * pts.length)];
    const x = p[0] + (rng() - 0.5) * 14;
    const z = p[1] + (rng() - 0.5) * 14;
    let tooClose = false;
    for (const [ex, ez] of fireflySpots) {
      if (Math.hypot(x - ex, z - ez) < 16) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose && getWalkableHeight(x, z) > 1.2) {
      fireflySpots.push([x, z]);
    }
  }
  const ffOrbGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const ffOrbMat = new THREE.MeshBasicMaterial({ color: 0xffec92 });
  const ffSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd96e,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = fireflySpots.map(([fx, fz], i) => {
    const fy = Math.max(getWalkableHeight(fx, fz), 1.6) + 1.55;
    const ffGroup = new THREE.Group();
    ffGroup.position.set(fx, fy, fz);
    const orb = new THREE.Mesh(ffOrbGeo, ffOrbMat);
    ffGroup.add(orb);
    const halo = new THREE.Sprite(ffSpriteMat);
    halo.scale.set(0.9, 0.9, 1);
    ffGroup.add(halo);
    group.add(ffGroup);
    return {
      group: ffGroup,
      baseX: fx,
      baseY: fy,
      baseZ: fz,
      phase: i * 0.77,
      collected: false,
    };
  });
  // ---- 3. Sparkle / Lantern Burst Particle Pool (Deliveries, Pickups & Fireworks) ----
  const burstParticles = [];
  const pGeo = new THREE.OctahedronGeometry(0.46, 0);
  for (let i = 0; i < 240; i++) {
    const m = new THREE.Mesh(
      pGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffdf78,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.visible = false;
    group.add(m);
    burstParticles.push({
      mesh: m,
      vel: new THREE.Vector3(),
      gravity: -8,
      life: 0,
      maxLife: 1.2,
    });
  }
  let burstCursor = 0;
  const fireworkFlashPool = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffdf78,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.visible = false;
    group.add(sp);
    fireworkFlashPool.push({ sprite: sp, life: 0, maxLife: 1.4, baseScale: 10 });
  }
  let flashCursor = 0;
  function spawnFireworkFlash(origin, colorHex, scale = 12, life = 1.6, opacity = 0.85) {
    const f = fireworkFlashPool[flashCursor];
    flashCursor = (flashCursor + 1) % fireworkFlashPool.length;
    f.sprite.visible = true;
    f.sprite.position.copy(origin);
    f.sprite.material.color.setHex(colorHex);
    f.sprite.material.opacity = opacity;
    f.baseScale = scale;
    f.sprite.scale.set(scale, scale, 1);
    f.life = life;
    f.maxLife = life;
  }
  function spawnSparkleBurst(origin, count, colorHex, speed = 10, gravity = -7, maxLife = 1.4, size = 1.0) {
    for (let i = 0; i < count; i++) {
      const p = burstParticles[burstCursor];
      burstCursor = (burstCursor + 1) % burstParticles.length;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.mesh.visible = true;
      p.mesh.position.copy(origin);
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = 1;
      p.mesh.scale.setScalar(size * (0.65 + Math.random() * 0.7));
      p.vel.set(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd * 0.8 + 4.5, Math.sin(phi) * Math.sin(theta) * spd);
      p.gravity = gravity;
      p.life = maxLife * (0.75 + Math.random() * 0.5);
      p.maxLife = p.life;
    }
  }
  let fireworkTimer = 0;
  const fireworkColors = [0xffd25a, 0xff7052, 0x7be0d6, 0xffa6d8, 0xfff3b0];
  function syncDeliveredMarkers() {
    for (let i = 0; i < deliveredMarkers.length; i++) {
      deliveredMarkers[i].visible = i < state.completedCount;
    }
  }
  function activateQuest(index) {
    state.questIndex = index;
    syncDeliveredMarkers();
    if (index >= QUESTS.length) {
      state.finished = true;
      beacon.beaconGroup.visible = false;
      state.activeRoute = [];
      return;
    }
    state.finished = false;
    const quest = QUESTS[index];
    const lm = LANDMARK_BY_ID[quest.toId];
    const dx = lm.x + (lm.deliveryOffset?.[0] ?? 0);
    const dz = lm.z + (lm.deliveryOffset?.[1] ?? 0);
    const dy = getWalkableHeight(dx, dz);
    state.destination = { x: dx, y: dy, z: dz, name: lm.name, id: lm.id };
    state.activeRoute = getQuestRoutePoints(quest);
    beacon.beaconGroup.visible = true;
    beacon.beaconGroup.position.set(dx, dy, dz);
  }
  activateQuest(0);
  function setPresetState(questIndex, firefliesCount = 8, opts = {}) {
    state.completedCount = questIndex;
    activateQuest(questIndex);
    const targetCount = Math.min(Math.max(firefliesCount | 0, 0), fireflies.length);
    const startIdx = Math.min(10, fireflies.length - targetCount);
    state.firefliesCollected = 0;
    for (let i = 0; i < fireflies.length; i++) {
      const collect = i >= startIdx && i < startIdx + targetCount;
      fireflies[i].collected = collect;
      fireflies[i].group.visible = !collect;
      if (collect) state.firefliesCollected++;
    }
    const vpCount = Math.min(Math.max((opts.viewpointsCount ?? 0) | 0, 0), VIEWPOINTS.length);
    state.discoveredViewpoints = new Set(VIEWPOINTS.slice(0, vpCount).map((vp) => vp.id));
    state.elapsedTime = Number.isFinite(opts.elapsedTime) && opts.elapsedTime > 0 ? opts.elapsedTime : 0;
    state.fireflyRewardGranted = false;
    if (opts.grantReward || state.firefliesCollected >= state.totalFireflies) {
      state.fireflyRewardGranted = true;
      onFireflyReward?.();
    }
  }
  function getSaveData() {
    return {
      questIndex: state.completedCount,
      fireflyIds: fireflies.flatMap((f, i) => (f.collected ? [i] : [])),
      fireflies: state.firefliesCollected,
      fireflyRewardGranted: state.fireflyRewardGranted,
      viewpointIds: [...state.discoveredViewpoints],
      elapsedTime: state.elapsedTime,
    };
  }
  function restoreSaveData(save = {}) {
    const questIndex = Math.min(Math.max(save.questIndex | 0, 0), QUESTS.length);
    state.completedCount = questIndex;
    activateQuest(questIndex);
    const savedIds = Array.isArray(save.fireflyIds)
      ? save.fireflyIds.filter((id) => Number.isInteger(id) && id >= 0 && id < fireflies.length)
      : null;
    // Legacy saves stored only a count: restore that many from index 0 so 40/40 stays 40/40.
    const collected = new Set(savedIds ?? Array.from(
      { length: Math.min(Math.max(save.fireflies | 0, 0), fireflies.length) },
      (_, i) => i
    ));
    state.firefliesCollected = 0;
    for (let i = 0; i < fireflies.length; i++) {
      fireflies[i].collected = collected.has(i);
      fireflies[i].group.visible = !fireflies[i].collected;
      if (fireflies[i].collected) state.firefliesCollected++;
    }
    const validViewpoints = new Set(VIEWPOINTS.map((vp) => vp.id));
    state.discoveredViewpoints = new Set(
      (Array.isArray(save.viewpointIds) ? save.viewpointIds : []).filter((id) => validViewpoints.has(id))
    );
    state.elapsedTime = Number.isFinite(save.elapsedTime) && save.elapsedTime > 0 ? save.elapsedTime : 0;
    state.fireflyRewardGranted = false;
    if (save.fireflyRewardGranted || state.firefliesCollected >= state.totalFireflies) {
      state.fireflyRewardGranted = true;
      onFireflyReward?.();
    }
    return state;
  }
  function grantFireflyReward(playerPos) {
    if (state.fireflyRewardGranted) return;
    state.fireflyRewardGranted = true;
    onFireflyReward?.();
    if (playerPos) {
      const origin = new THREE.Vector3(playerPos.x, playerPos.y + 2.0, playerPos.z);
      spawnSparkleBurst(origin, 42, 0xffe066, 12.0, -3.5, 1.8, 1.3);
      spawnSparkleBurst(origin, 18, 0xfff6c2, 6.5, 1.8, 2.2, 0.95);
    }
    audio?.playDeliveryChime(true);
    hud?.showBanner(
      'All 40 Fireflies Gathered!',
      'Reward Unlocked: Golden Lantern, Radiant Steed & Infinite Stamina!',
      6.0
    );
  }
  function tryDeliver(playerPos) {
    if (state.finished || !playerPos || !beacon.beaconGroup.visible) return false;
    const dist = Math.hypot(playerPos.x - state.destination.x, playerPos.z - state.destination.z);
    if (dist >= DELIVERY_RADIUS) return false;
    const deliveredQuest = QUESTS[state.questIndex];
    state.completedCount = state.questIndex + 1;
    state.inDeliveryRange = false;
    const burstPos = new THREE.Vector3(state.destination.x, state.destination.y + 2.5, state.destination.z);
    spawnSparkleBurst(burstPos, 38, 0xffd564, 13.5, -4.5, 1.8, 1.35);
    spawnSparkleBurst(burstPos, 16, 0xfff2b0, 6.0, 1.8, 2.2, 0.9);
    audio?.playDeliveryChime(state.completedCount === QUESTS.length);
    if (state.completedCount >= QUESTS.length) {
      activateQuest(QUESTS.length);
      onFestivalComplete?.();
      seedFestivalFireworks();
      hud?.showBanner('Festival of Lanterns Lit!', 'All five valley beacons shine tonight', 5.4);
      hud?.showFinale({
        elapsedTime: state.elapsedTime,
        fireflies: state.firefliesCollected,
        totalFireflies: state.totalFireflies,
        viewpoints: state.discoveredViewpoints.size,
        totalViewpoints: VIEWPOINTS.length,
      });
    } else {
      const nextQuest = QUESTS[state.questIndex + 1];
      const nextLm = LANDMARK_BY_ID[nextQuest.toId];
      hud?.showBanner(
        `${deliveredQuest.title} Delivered! (${state.completedCount}/${QUESTS.length})`,
        `${deliveredQuest.deliveredNote} · Next: ${nextLm.name}`,
        4.2
      );
      activateQuest(state.questIndex + 1);
    }
    return true;
  }
  function seedFestivalFireworks() {
    const vLm = LANDMARK_BY_ID.village;
    const bursts = [
      { ox: 22, oy: 31, oz: -26, color: 0xffd85a, coreColor: 0xfff5c0, radius: 6.4, count: 36, flash: 16.0 },
      { ox: 30, oy: 26, oz: -22, color: 0xff7456, coreColor: 0xffcf9e, radius: 5.2, count: 30, flash: 13.5 },
      { ox: -14, oy: 33, oz: -28, color: 0x6ef0e2, coreColor: 0xd6fffb, radius: 5.6, count: 32, flash: 14.0 },
      { ox: 11, oy: 27, oz: -32, color: 0xff9cd4, coreColor: 0xffe4f5, radius: 4.8, count: 28, flash: 12.5 },
    ];
    for (let b = 0; b < bursts.length; b++) {
      const cfg = bursts[b];
      const cx = vLm.x + cfg.ox;
      const cy = cfg.oy;
      const cz = vLm.z + cfg.oz;
      spawnFireworkFlash(new THREE.Vector3(cx, cy, cz), cfg.color, cfg.flash, 1.9, 0.85);
      for (let i = 0; i < cfg.count; i++) {
        const p = burstParticles[burstCursor];
        burstCursor = (burstCursor + 1) % burstParticles.length;
        const ring = i < Math.floor(cfg.count * 0.45) ? 0.52 : 1.0;
        const theta = (i / cfg.count) * Math.PI * 2 + b * 0.45;
        const phi = ((i * 7 + 3) % cfg.count) / cfg.count * Math.PI;
        const r = cfg.radius * ring * (0.72 + ((i * 11) % 7) / 22);
        const dx = Math.sin(phi) * Math.cos(theta);
        const dy = Math.cos(phi);
        const dz = Math.sin(phi) * Math.sin(theta);
        p.mesh.visible = true;
        p.mesh.position.set(cx + dx * r, cy + dy * r, cz + dz * r);
        p.mesh.material.color.setHex(ring < 0.7 ? cfg.coreColor : cfg.color);
        p.mesh.material.opacity = 0.98;
        p.mesh.scale.setScalar((ring < 0.7 ? 1.15 : 0.95) + (i % 3) * 0.22);
        p.vel.set(dx * 3.2, dy * 2.8 + 0.6, dz * 3.2);
        p.gravity = -2.4;
        p.life = 1.85;
        p.maxLife = 1.95;
      }
    }
    fireworkTimer = 1.15;
  }
  function update(dt, time, playerPos, gameplayActive = true) {
    if (gameplayActive && !state.finished) {
      state.elapsedTime += dt;
    }
    if (beacon.beaconGroup.visible) {
      const pulse = 1 + Math.sin(time * 3.0) * 0.08;
      beacon.deliveryRing.scale.set(pulse, pulse, 1);
      beacon.innerRing.rotation.z = time * 0.9;
      beacon.markerLantern.position.y = 3.2 + Math.sin(time * 2.4) * 0.45;
      beacon.markerLantern.rotation.y = time * 1.4;
      for (let i = 0; i < beacon.beamMaterials.length; i++) {
        beacon.beamMaterials[i].uniforms.uTime.value = time;
      }
      const hs = 4.5 + Math.sin(time * 3.2) * 0.45;
      beacon.beaconHalo.scale.set(hs, hs, 1);
      if (gameplayActive && playerPos) {
        const dist = Math.hypot(playerPos.x - state.destination.x, playerPos.z - state.destination.z);
        state.inDeliveryRange = dist < DELIVERY_RADIUS;
      } else {
        state.inDeliveryRange = false;
      }
    } else {
      state.inDeliveryRange = false;
    }
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      if (f.collected) continue;
      let tx = f.baseX + Math.sin(time * 1.6 + f.phase) * 0.8;
      let ty = f.baseY + Math.sin(time * 2.4 + f.phase) * 0.55;
      let tz = f.baseZ + Math.cos(time * 1.4 + f.phase) * 0.8;
      if (gameplayActive && playerPos) {
        const d = Math.hypot(playerPos.x - tx, playerPos.z - tz);
        if (d < 7.2 && d > 0.1 && Math.abs(playerPos.y - ty) < 5.0) {
          const pull = Math.max(0, 1 - d / 7.2) * 0.55;
          tx = THREE.MathUtils.lerp(tx, playerPos.x, pull);
          ty = THREE.MathUtils.lerp(ty, playerPos.y + 1.6, pull);
          tz = THREE.MathUtils.lerp(tz, playerPos.z, pull);
        }
        f.group.position.set(tx, ty, tz);
        f.group.rotation.y = time * 2.1 + f.phase;
        if (d < 4.6 && Math.abs(playerPos.y - ty) < 4.8) {
          f.collected = true;
          f.group.visible = false;
          state.firefliesCollected++;
          spawnSparkleBurst(f.group.position.clone(), 12, 0xfff199, 6.8, -2.6, 0.9, 0.72);
          spawnSparkleBurst(f.group.position.clone(), 6, 0xffb84d, 4.2, 1.4, 1.1, 0.55);
          audio?.playPickup();
          hud?.pulseFireflyCounter();
          const n = state.firefliesCollected;
          if (n === 1) {
            hud?.showToast('Firefly gathered! (1/40) — Follow golden glows along roads and shores', 3.6);
          } else if (n === 10 || n === 20 || n === 30) {
            hud?.showToast(`Golden Trail Milestone: ${n} / ${state.totalFireflies} fireflies gathered!`, 3.6);
          } else if (n >= state.totalFireflies) {
            grantFireflyReward(playerPos);
          }
        }
      } else {
        f.group.position.set(tx, ty, tz);
        f.group.rotation.y = time * 2.1 + f.phase;
      }
    }
    if (gameplayActive && playerPos) {
      for (let i = 0; i < VIEWPOINTS.length; i++) {
        const vp = VIEWPOINTS[i];
        if (state.discoveredViewpoints.has(vp.id)) continue;
        if (Math.hypot(playerPos.x - vp.x, playerPos.z - vp.z) < vp.radius) {
          state.discoveredViewpoints.add(vp.id);
          const count = state.discoveredViewpoints.size;
          const suffix = count === VIEWPOINTS.length ? ' · All scenic viewpoints found!' : '';
          hud?.showToast(`Viewpoint (${count}/${VIEWPOINTS.length}): ${vp.name} — ${vp.subtitle}${suffix}`, 4.6);
          spawnSparkleBurst(
            new THREE.Vector3(playerPos.x, playerPos.y + 3.0, playerPos.z),
            18,
            0xffe694,
            8.5,
            1.2,
            1.4,
            0.85
          );
          if (audio?.playViewpointChime) audio.playViewpointChime();
          else audio?.playPickup();
        }
      }
    }
    if (state.finished) {
      fireworkTimer -= dt;
      if (fireworkTimer <= 0) {
        fireworkTimer = 0.72 + Math.random() * 0.7;
        const vLm = LANDMARK_BY_ID.village;
        const fx = vLm.x + (Math.random() - 0.5) * 65;
        const fz = vLm.z + (Math.random() - 0.5) * 65;
        const fy = 36 + Math.random() * 24;
        const col = fireworkColors[Math.floor(Math.random() * fireworkColors.length)];
        const burstOrigin = new THREE.Vector3(fx, fy, fz);
        spawnFireworkFlash(burstOrigin, col, 13.5, 1.35, 0.78);
        spawnSparkleBurst(burstOrigin, 32, col, 18, -6.0, 1.95, 1.55);
        audio?.playFirework();
      }
    }
    for (let i = 0; i < fireworkFlashPool.length; i++) {
      const f = fireworkFlashPool[i];
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.sprite.visible = false;
        continue;
      }
      const frac = f.life / f.maxLife;
      const sc = f.baseScale * (0.75 + (1 - frac) * 0.55);
      f.sprite.scale.set(sc, sc, 1);
      f.sprite.material.opacity = Math.max(0, frac * 0.85);
    }
    for (let i = 0; i < burstParticles.length; i++) {
      const p = burstParticles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }
  }
  function setNightVisibility(nightFactor = 0) {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    ffSpriteMat.opacity = THREE.MathUtils.lerp(0.5, 0.94, nf);
    ffOrbMat.color.setHex(0xffec92).lerp(new THREE.Color(0xfff9c4), nf * 0.65);
    const sc = THREE.MathUtils.lerp(0.9, 1.55, nf);
    for (let i = 0; i < fireflies.length; i++) {
      const halo = fireflies[i].group.children[1];
      if (halo) halo.scale.set(sc, sc, 1);
    }
  }
  scene.add(group);
  return {
    state,
    group,
    activateQuest,
    tryDeliver,
    grantFireflyReward,
    getSaveData,
    restoreSaveData,
    setPresetState,
    seedFestivalFireworks,
    setNightVisibility,
    update,
  };
}

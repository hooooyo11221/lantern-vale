// Quest chain state, destination beacon pillar, delivery ring, 40 fireflies, hidden viewpoints, and festival fireworks
import * as THREE from 'three';
import { LANDMARK_BY_ID, PALETTE, QUESTS, VIEWPOINTS } from './config.js';
import { createRng } from './random.js';
import { buildWorldData, getQuestRoutePoints, getWalkableHeight } from './terrain.js';
import { createGlowTexture } from './nature.js';

export function createQuestSystem({ scene, hud, audio }) {
  const rng = createRng(99301);
  const wd = buildWorldData();
  const group = new THREE.Group();
  group.name = 'questSystem';

  const glowTex = createGlowTexture();

  const state = {
    questIndex: 0,
    completedCount: 0,
    finished: false,
    elapsedTime: 0,
    firefliesCollected: 0,
    totalFireflies: 40,
    discoveredViewpoints: new Set(),
    activeRoute: [],
    destination: { x: 0, y: 0, z: 0, name: '' },
  };

  // ---- 1. Tall Destination Beacon Pillar & Pulsing Ground Delivery Ring ----
  const beaconGroup = new THREE.Group();
  const outerBeamGeo = new THREE.CylinderGeometry(2.6, 4.4, 180, 12, 1, true);
  outerBeamGeo.translate(0, 90, 0);
  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: PALETTE.beaconGold,
    transparent: true,
    opacity: 0.17,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerBeam = new THREE.Mesh(outerBeamGeo, outerBeamMat);
  beaconGroup.add(outerBeam);

  const innerBeamGeo = new THREE.CylinderGeometry(0.85, 1.4, 175, 8, 1, true);
  innerBeamGeo.translate(0, 87.5, 0);
  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffeeb0,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerBeam = new THREE.Mesh(innerBeamGeo, innerBeamMat);
  beaconGroup.add(innerBeam);

  // Ground pulsing delivery ring + floating glowing lantern marker
  const ringGeo = new THREE.TorusGeometry(5.6, 0.28, 8, 28);
  ringGeo.rotateX(Math.PI * 0.5);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe078,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const deliveryRing = new THREE.Mesh(ringGeo, ringMat);
  deliveryRing.position.y = 0.55;
  beaconGroup.add(deliveryRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.16, 8, 24).rotateX(Math.PI * 0.5), ringMat);
  innerRing.position.y = 0.7;
  beaconGroup.add(innerRing);

  const markerLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.9, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfff4c2,
      emissive: 0xffc64d,
      emissiveIntensity: 2.5,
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
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beaconHalo.position.y = 3.2;
  beaconHalo.scale.set(4.6, 4.6, 1);
  beaconGroup.add(beaconHalo);

  group.add(beaconGroup);

  // ---- 2. 40 Collectible Glowing Fireflies Along Routes, Bridge & Viewpoints ----
  const fireflySpots = [];
  // Signature cluster drifting gracefully around Stone Bridge arches & river banks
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
  // Fill remaining spots deterministically along sampled road segments up to 40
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

  const ffOrbGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const ffOrbMat = new THREE.MeshBasicMaterial({ color: 0xffea8a });
  const ffSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd96e,
    transparent: true,
    opacity: 0.46,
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
    halo.scale.set(0.85, 0.85, 1);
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
  const pGeo = new THREE.OctahedronGeometry(0.42, 0);
  for (let i = 0; i < 160; i++) {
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

  function spawnBurst(origin, count, colorHex, speed = 10, gravity = -7, maxLife = 1.4, size = 1.0) {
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

  function activateQuest(index) {
    state.questIndex = index;
    if (index >= QUESTS.length) {
      state.finished = true;
      beaconGroup.visible = false;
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
    beaconGroup.visible = true;
    beaconGroup.position.set(dx, dy, dz);
  }

  activateQuest(0);

  function setPresetState(questIndex, firefliesCount = 8) {
    state.completedCount = questIndex;
    activateQuest(questIndex);
    // Mark first few distant fireflies as collected without removing bridge fireflies (indices 0..4)
    state.firefliesCollected = 0;
    for (let i = 0; i < fireflies.length; i++) {
      const collect = i >= 10 && i < 10 + firefliesCount;
      fireflies[i].collected = collect;
      fireflies[i].group.visible = !collect;
      if (collect) state.firefliesCollected++;
    }
  }

  function update(dt, time, playerPos, gameplayActive = true) {
    if (gameplayActive && !state.finished) {
      state.elapsedTime += dt;
    }

    // Animate destination beacon & ring
    if (beaconGroup.visible) {
      const pulse = 1 + Math.sin(time * 3.0) * 0.08;
      deliveryRing.scale.set(pulse, pulse, 1);
      innerRing.rotation.z = time * 0.9;
      markerLantern.position.y = 3.2 + Math.sin(time * 2.4) * 0.45;
      markerLantern.rotation.y = time * 1.4;
      outerBeamMat.opacity = 0.22 + Math.sin(time * 2.2) * 0.03;
      beaconHalo.scale.set(4.5 + Math.sin(time * 3.2) * 0.45, 4.5 + Math.sin(time * 3.2) * 0.45, 1);

      // Check delivery arrival
      if (gameplayActive && playerPos) {
        const dist = Math.hypot(playerPos.x - state.destination.x, playerPos.z - state.destination.z);
        if (dist < 7.8) {
          const deliveredQuest = QUESTS[state.questIndex];
          state.completedCount = state.questIndex + 1;
          spawnBurst(new THREE.Vector3(state.destination.x, state.destination.y + 2.5, state.destination.z), 42, 0xffd564, 14, -4, 1.8, 1.4);
          audio?.playDeliveryChime(state.completedCount === QUESTS.length);

          if (state.completedCount >= QUESTS.length) {
            activateQuest(QUESTS.length);
            hud?.showBanner('Festival of Lanterns Lit!', 'All five valley beacons shine tonight', 5.0);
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
              `${deliveredQuest.title} Delivered!`,
              `Next destination: ${nextLm.name}`,
              3.8
            );
            activateQuest(state.questIndex + 1);
          }
        }
      }
    }

    // Animate and collect glowing fireflies
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      if (f.collected) continue;
      f.group.position.set(
        f.baseX + Math.sin(time * 1.6 + f.phase) * 0.8,
        f.baseY + Math.sin(time * 2.4 + f.phase) * 0.55,
        f.baseZ + Math.cos(time * 1.4 + f.phase) * 0.8
      );
      f.group.rotation.y = time * 2.1 + f.phase;

      if (gameplayActive && playerPos) {
        const d = Math.hypot(playerPos.x - f.group.position.x, playerPos.z - f.group.position.z);
        if (d < 4.5 && Math.abs(playerPos.y - f.group.position.y) < 4.5) {
          f.collected = true;
          f.group.visible = false;
          state.firefliesCollected++;
          spawnBurst(f.group.position.clone(), 14, 0xfff199, 7, -3, 0.9, 0.75);
          audio?.playPickup();
          hud?.pulseFireflyCounter();
        }
      }
    }

    // Check hidden viewpoints for scenic discovery toasts
    if (gameplayActive && playerPos) {
      for (let i = 0; i < VIEWPOINTS.length; i++) {
        const vp = VIEWPOINTS[i];
        if (state.discoveredViewpoints.has(vp.id)) continue;
        if (Math.hypot(playerPos.x - vp.x, playerPos.z - vp.z) < vp.radius) {
          state.discoveredViewpoints.add(vp.id);
          hud?.showToast(`Viewpoint Discovered: ${vp.name} — ${vp.subtitle}`, 4.2);
          audio?.playPickup();
        }
      }
    }

    // Finale fireworks bursting over Lantern Village!
    if (state.finished) {
      fireworkTimer -= dt;
      if (fireworkTimer <= 0) {
        fireworkTimer = 0.75 + Math.random() * 0.75;
        const vLm = LANDMARK_BY_ID.village;
        const fx = vLm.x + (Math.random() - 0.5) * 65;
        const fz = vLm.z + (Math.random() - 0.5) * 65;
        const fy = 42 + Math.random() * 26;
        const col = fireworkColors[Math.floor(Math.random() * fireworkColors.length)];
        spawnBurst(new THREE.Vector3(fx, fy, fz), 28, col, 18, -6.5, 1.9, 1.5);
        audio?.playFirework();
      }
    }

    // Update burst particles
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

  scene.add(group);
  return { state, group, activateQuest, setPresetState, update };
}

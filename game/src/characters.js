// Low-poly Lantern Courier and Rideable Horse models with procedural animation & gallop dust
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { createGlowTexture } from './nature.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

export function createCourierModel() {
  const root = new THREE.Group();
  root.name = 'courier';

  // Inner body pivot for lean, squash-and-stretch, and breathing
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const matTunic = flatMat(0x397f91);      // Deep teal-blue courier coat
  const matTrim = flatMat(0xe8b854);       // Golden trim
  const matPants = flatMat(0x4a3b32);
  const matBoot = flatMat(0x2f231d);
  const matSkin = flatMat(0xf2c8a0);
  const matHat = flatMat(0x68452e);
  const matScarf = flatMat(0xd94e36);      // Warm vermilion scarf that pops in screenshots!
  const matPack = flatMat(0x734a2e);
  const matLantern = flatMat(0xfff1be, { emissive: PALETTE.lanternGlow, emissiveIntensity: 1.6, roughness: 0.25 });

  // Torso / tunic
  const torso = new THREE.Group();
  torso.position.y = 1.05;
  bodyRoot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.96, 7), matTunic);
  chest.position.y = 0.45;
  chest.castShadow = true;
  torso.add(chest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.41, 0.14, 7), matTrim);
  belt.position.y = 0.2;
  torso.add(belt);

  // Head + Courier Brimmed Hat
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.05;
  torso.add(headGroup);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.31, 0), matSkin);
  head.position.y = 0.24;
  head.castShadow = true;
  headGroup.add(head);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.08, 8), matHat);
  hatBrim.position.y = 0.46;
  hatBrim.rotation.x = -0.08;
  hatBrim.castShadow = true;
  headGroup.add(hatBrim);

  const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.48, 7), matHat);
  hatCrown.position.set(0, 0.72, -0.02);
  hatCrown.rotation.x = -0.1;
  hatCrown.castShadow = true;
  headGroup.add(hatCrown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.1, 7), matScarf);
  hatBand.position.y = 0.52;
  headGroup.add(hatBand);

  // Collar + 3-segment fluttering scarf trailing behind
  const scarfCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.18, 7), matScarf);
  scarfCollar.position.y = 0.95;
  torso.add(scarfCollar);

  const scarfSegments = [];
  let scarfParent = torso;
  for (let i = 0; i < 3; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) segPivot.position.set(0.08, 0.92, -0.32);
    else segPivot.position.set(0, -0.02, -0.34);
    const segMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.03, 0.07, 0.36), matScarf);
    segMesh.position.z = -0.18;
    segMesh.castShadow = true;
    segPivot.add(segMesh);
    scarfParent.add(segPivot);
    scarfSegments.push(segPivot);
    scarfParent = segPivot;
  }

  // Courier Backpack + Hanging Glowing Festival Lantern!
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.34), matPack);
  pack.position.set(0, 0.56, -0.38);
  pack.castShadow = true;
  torso.add(pack);

  const packRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 5), matBoot);
  packRod.position.set(-0.22, 0.96, -0.44);
  packRod.rotation.x = -0.35;
  torso.add(packRod);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.22, 1.32, -0.62);
  torso.add(lanternPivot);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 5), matBoot);
  lanternCap.position.y = -0.16;
  lanternPivot.add(lanternCap);

  const lanternCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matLantern);
  lanternCore.position.y = -0.38;
  lanternPivot.add(lanternCore);

  const glowTex = createGlowTexture();
  const lanternHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffcc62,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  lanternHalo.position.y = -0.38;
  lanternHalo.scale.set(0.95, 0.95, 1);
  lanternPivot.add(lanternHalo);

  // Local warm point light radiating onto courier, horse, and nearby ground
  const lanternLight = new THREE.PointLight(0xffbe55, 2.1, 12, 1.6);
  lanternLight.position.set(0, -0.38, 0);
  lanternPivot.add(lanternLight);

  // Articulated arms
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 0.84, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.68, 5), matTunic);
    arm.position.y = -0.32;
    arm.castShadow = true;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), matSkin);
    hand.position.y = -0.68;
    pivot.add(hand);
    torso.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Articulated legs
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 1.05, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.72, 5), matPants);
    leg.position.y = -0.36;
    leg.castShadow = true;
    pivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.32), matBoot);
    boot.position.set(0, -0.84, 0.05);
    boot.castShadow = true;
    pivot.add(boot);
    bodyRoot.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let walkPhase = 0;

  function updateAnimation(dt, time, state) {
    const { speed = 0, maxSpeed = 12, mounted = false, grounded = true, turnRate = 0, squash = 1 } = state;
    const speedNorm = Math.min(1.5, speed / Math.max(1, maxSpeed));

    if (mounted) {
      // Seated riding posture
      leftLeg.rotation.set(0.55, 0, -0.45);
      rightLeg.rotation.set(0.55, 0, 0.45);
      leftArm.rotation.set(-0.65, 0, 0.12);
      rightArm.rotation.set(-0.65, 0, -0.12);
      torso.position.y = 1.02 + Math.sin(time * 10 * Math.max(0.2, speedNorm)) * 0.04 * speedNorm;
      torso.rotation.x = 0.16 * speedNorm;
      torso.rotation.z = THREE.MathUtils.clamp(-turnRate * 0.12, -0.25, 0.25);
    } else if (!grounded) {
      // Mid-air leap pose
      leftLeg.rotation.set(0.55, 0, 0);
      rightLeg.rotation.set(-0.45, 0, 0);
      leftArm.rotation.set(-0.85, 0, -0.28);
      rightArm.rotation.set(-0.55, 0, 0.28);
      torso.rotation.x = 0.12;
      torso.rotation.z = 0;
    } else if (speed > 0.35) {
      // Crisp walk / sprint cycle
      walkPhase += dt * (6.2 + speedNorm * 6.8);
      const swing = Math.sin(walkPhase) * (0.55 + speedNorm * 0.42);
      leftLeg.rotation.set(swing, 0, 0);
      rightLeg.rotation.set(-swing, 0, 0);
      leftArm.rotation.set(-swing * 0.85, 0, -0.08);
      rightArm.rotation.set(swing * 0.85, 0, 0.08);
      torso.position.y = 1.05 + Math.abs(Math.cos(walkPhase)) * 0.11 * speedNorm;
      torso.rotation.x = 0.14 * speedNorm;
      torso.rotation.z = THREE.MathUtils.clamp(-turnRate * 0.14, -0.28, 0.28);
    } else {
      // Gentle idle breathing
      const breath = Math.sin(time * 2.2);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      leftArm.rotation.set(breath * 0.05, 0, -0.08);
      rightArm.rotation.set(-breath * 0.05, 0, 0.08);
      torso.position.y = 1.05 + breath * 0.03;
      torso.rotation.x = 0;
      torso.rotation.z = 0;
    }

    // Landing squash-and-stretch
    const inv = 1 / Math.sqrt(Math.max(0.6, squash));
    bodyRoot.scale.set(inv, squash, inv);

    // Scarf flutter reacts to movement speed + golden-hour breeze
    const windAmp = 0.18 + speedNorm * 0.34;
    const windFreq = 4.2 + speedNorm * 7.5;
    for (let i = 0; i < scarfSegments.length; i++) {
      const seg = scarfSegments[i];
      const baseLift = i === 0 ? -0.45 + speedNorm * 0.48 : 0.06 * speedNorm;
      seg.rotation.x = baseLift + Math.sin(time * windFreq - i * 1.1) * windAmp;
      seg.rotation.y = Math.cos(time * (windFreq * 0.7) - i * 0.9) * (windAmp * 0.7) - turnRate * 0.15;
    }

    // Hanging backpack lantern gentle pendulum swing & warm glow pulse
    lanternPivot.rotation.x = -0.18 * speedNorm + Math.sin(time * 4.5) * (0.08 + speedNorm * 0.16);
    lanternPivot.rotation.z = Math.cos(time * 3.8) * (0.06 + speedNorm * 0.12) - turnRate * 0.14;
    const haloScale = 0.92 + Math.sin(time * 5.0) * 0.08;
    lanternHalo.scale.set(haloScale, haloScale, 1);
  }

  return { root, bodyRoot, lanternLight, updateAnimation };
}

export function createHorseModel(scene) {
  const root = new THREE.Group();
  root.name = 'horse';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matCoat = flatMat(0xb66a3b);       // Rich warm chestnut coat
  const matCoatDark = flatMat(0x522e1d);   // Mane, hooves, tail
  const matBlaze = flatMat(0xf2e4cc);      // Cream forehead blaze
  const matSaddle = flatMat(0x5c3621);     // Leather saddle
  const matBlanket = flatMat(0xc94934);    // Red-gold saddle cloth
  const matBrass = flatMat(0xe8b954, { metalness: 0.4, roughness: 0.4 });

  // Muscular low-poly torso
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 2.45), matCoat);
  barrel.position.set(0, 1.82, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), matCoat);
  chest.position.set(0, 1.85, 1.05);
  chest.scale.set(0.92, 0.95, 0.95);
  chest.castShadow = true;
  bodyPivot.add(chest);

  const croup = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), matCoat);
  croup.position.set(0, 1.84, -1.05);
  croup.scale.set(0.9, 0.92, 0.95);
  croup.castShadow = true;
  bodyPivot.add(croup);

  // Saddle blanket & leather saddle
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.56, 1.18), matBlanket);
  blanket.position.set(0, 2.15, -0.05);
  bodyPivot.add(blanket);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.95), matSaddle);
  saddle.position.set(0, 2.46, -0.05);
  saddle.castShadow = true;
  bodyPivot.add(saddle);

  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.22), matBrass);
  pommel.position.set(0, 2.6, 0.35);
  bodyPivot.add(pommel);

  // Mount anchor where the courier sits while riding
  const riderAnchor = new THREE.Group();
  riderAnchor.position.set(0, 2.15, -0.05);
  bodyPivot.add(riderAnchor);

  // Neck + Head + Ears + Mane
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 2.15, 1.12);
  bodyPivot.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.35, 0.68), matCoat);
  neck.position.set(0, 0.58, 0.28);
  neck.rotation.x = 0.45;
  neck.castShadow = true;
  neckPivot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.34), matCoatDark);
  mane.position.set(0, 0.68, -0.02);
  mane.rotation.x = 0.45;
  neckPivot.add(mane);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 1.12), matCoat);
  head.position.set(0, 1.16, 0.86);
  head.rotation.x = 0.34;
  head.castShadow = true;
  neckPivot.add(head);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.88), matBlaze);
  blaze.position.set(0, 1.38, 0.94);
  blaze.rotation.x = 0.34;
  neckPivot.add(blaze);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 4), matCoat);
    ear.position.set(side * 0.2, 1.56, 0.54);
    ear.rotation.z = -side * 0.15;
    neckPivot.add(ear);
  }

  // Flowing articulated tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 2.1, -1.36);
  bodyPivot.add(tailPivot);
  const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.25, 5), matCoatDark);
  tailUpper.position.set(0, -0.52, -0.18);
  tailUpper.rotation.x = 0.36;
  tailPivot.add(tailUpper);

  // 4 Articulated Legs with hooves
  function makeHorseLeg(x, z) {
    const hip = new THREE.Group();
    hip.position.set(x, 1.52, z);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.84, 0.32), matCoat);
    upper.position.y = -0.4;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.78;
    hip.add(knee);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), matCoat);
    lower.position.y = -0.32;
    lower.castShadow = true;
    knee.add(lower);

    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.28), matCoatDark);
    hoof.position.y = -0.68;
    knee.add(hoof);

    bodyPivot.add(hip);
    return { hip, knee };
  }
  const legs = {
    fl: makeHorseLeg(-0.42, 0.92),
    fr: makeHorseLeg(0.42, 0.92),
    bl: makeHorseLeg(-0.42, -0.92),
    br: makeHorseLeg(0.42, -0.92),
  };

  // Reusable gallop dust puff pool in world space
  const dustPool = [];
  const dustGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const dustMat = new THREE.MeshStandardMaterial({
    color: 0xe6caa0,
    transparent: true,
    opacity: 0.62,
    flatShading: true,
    roughness: 1.0,
    depthWrite: false,
  });
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat.clone());
    m.visible = false;
    scene.add(m);
    dustPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.75 });
  }
  let dustCursor = 0;
  let dustTimer = 0;

  function spawnDust(worldPos, backDir, spread = 0.7) {
    const p = dustPool[dustCursor];
    dustCursor = (dustCursor + 1) % dustPool.length;
    p.life = p.maxLife;
    p.mesh.visible = true;
    p.mesh.position.set(
      worldPos.x + (Math.random() - 0.5) * spread,
      worldPos.y + 0.35,
      worldPos.z + (Math.random() - 0.5) * spread
    );
    p.vel.set(
      backDir.x * (2.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.4,
      1.4 + Math.random() * 1.2,
      backDir.z * (2.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.4
    );
    p.mesh.scale.setScalar(0.55 + Math.random() * 0.45);
  }

  // Deterministic dust bursts for composed gallop screenshots (Shot 2)
  function seedGallopDustTrail() {
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    const back = forward.clone().negate();
    for (let i = 0; i < 12; i++) {
      const p = dustPool[i];
      const frac = i / 12;
      p.life = (1 - frac * 0.72) * p.maxLife;
      p.mesh.visible = true;
      const sideOff = (i % 2 === 0 ? 0.55 : -0.55) * (0.6 + frac);
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      p.mesh.position.copy(root.position)
        .addScaledVector(back, 1.5 + frac * 11.5)
        .addScaledVector(right, sideOff);
      p.mesh.position.y += 0.45 + frac * 1.8;
      p.vel.set(back.x * 1.2, 0.8, back.z * 1.2);
      const sc = 0.75 + frac * 1.35;
      p.mesh.scale.setScalar(sc);
      p.mesh.material.opacity = (1 - frac * 0.75) * 0.58;
    }
  }

  let gallopPhase = 0;

  function updateAnimation(dt, time, state) {
    const { speed = 0, maxSpeed = 24, turnRate = 0, freezeDust = false } = state;
    const speedNorm = Math.min(1.4, speed / Math.max(1, maxSpeed));

    if (speed > 0.6) {
      gallopPhase += dt * (6.0 + speedNorm * 8.5);
      // Four-beat gallop phase offsets for dynamic stride
      const setLeg = (leg, phaseOff) => {
        const ph = gallopPhase + phaseOff;
        const swing = Math.sin(ph) * (0.45 + speedNorm * 0.55);
        leg.hip.rotation.x = swing;
        leg.knee.rotation.x = Math.max(0, -Math.cos(ph)) * (0.55 + speedNorm * 0.55);
      };
      setLeg(legs.fl, 0.0);
      setLeg(legs.fr, 0.75);
      setLeg(legs.bl, Math.PI + 0.25);
      setLeg(legs.br, Math.PI + 0.95);

      bodyPivot.position.y = Math.abs(Math.sin(gallopPhase)) * 0.28 * speedNorm;
      bodyPivot.rotation.x = Math.cos(gallopPhase) * 0.11 * speedNorm;
      bodyPivot.rotation.z = THREE.MathUtils.clamp(-turnRate * 0.16, -0.28, 0.28);
      neckPivot.rotation.x = 0.22 * speedNorm + Math.sin(gallopPhase - 0.5) * 0.14 * speedNorm;
      tailPivot.rotation.x = 0.48 * speedNorm + Math.sin(gallopPhase * 1.2) * 0.22;

      // Spawn hoof dust while galloping
      if (!freezeDust && speed > 8.5) {
        dustTimer += dt * (4 + speedNorm * 9);
        if (dustTimer >= 1) {
          dustTimer = 0;
          const back = new THREE.Vector3(0, 0, -1).applyQuaternion(root.quaternion);
          const pos = root.position.clone().addScaledVector(back, 1.1);
          spawnDust(pos, back);
        }
      }
    } else {
      // Relaxed grazing / idle sway
      for (const leg of Object.values(legs)) {
        leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, 0, dt * 6);
        leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, 0, dt * 6);
      }
      bodyPivot.position.y = Math.sin(time * 1.8) * 0.03;
      bodyPivot.rotation.x = 0;
      bodyPivot.rotation.z = 0;
      neckPivot.rotation.x = 0.12 + Math.sin(time * 1.1) * 0.14;
      tailPivot.rotation.x = 0.08 + Math.sin(time * 2.4) * 0.1;
      tailPivot.rotation.z = Math.sin(time * 1.9) * 0.16;
    }

    // Update world-space dust puffs
    if (!freezeDust) {
      for (let i = 0; i < dustPool.length; i++) {
        const p = dustPool[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.96);
        const t = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(0.65 + t * 1.45);
        p.mesh.material.opacity = (1 - t) * 0.56;
      }
    }
  }

  return { root, bodyPivot, riderAnchor, updateAnimation, seedGallopDustTrail };
}

// Rideable horse model: mane, saddle, hooves, gallop/idle animation & golden firefly aura
import * as THREE from 'three';
import { createGlowTexture } from './glow.js';
import { createFlatMaterial } from './characters.js';

export function createHorseModel(scene) {
  const root = new THREE.Group();
  root.name = 'horse';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matCoat = createFlatMaterial(0xc0703e);       // Warm sunlit chestnut coat
  const matCoatLight = createFlatMaterial(0xd28550);  // Subtle highlight accents
  const matMuzzle = createFlatMaterial(0x7c482d);     // Soft darker muzzle
  const matCoatDark = createFlatMaterial(0x462618);   // Mane, hooves, tail
  const matSock = createFlatMaterial(0xf2e3cb);       // Cream lower ankle socks
  const matBlaze = createFlatMaterial(0xf6ead4);      // Cream forehead blaze
  const matSaddle = createFlatMaterial(0x5b3520);     // Leather saddle & bridle
  const matLeatherDark = createFlatMaterial(0x3f2416);
  const matBlanket = createFlatMaterial(0xd14c36);    // Crimson festival saddle cloth
  const matGoldTrim = createFlatMaterial(0xf0c256, { metalness: 0.32, roughness: 0.48 });
  const matBrass = createFlatMaterial(0xebc058, { metalness: 0.45, roughness: 0.38 });
  const matEye = createFlatMaterial(0x1c1411, { roughness: 0.25 });
  const matGlint = createFlatMaterial(0xfff5de, { roughness: 0.2, emissive: 0xffe4b8, emissiveIntensity: 0.25 });

  // Muscular low-poly torso with rounded chest, barrel & croup
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.1, 2.42), matCoat);
  barrel.position.set(0, 1.82, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.73, 0), matCoat);
  chest.position.set(0, 1.86, 1.05);
  chest.scale.set(0.92, 0.96, 0.98);
  chest.castShadow = true;
  bodyPivot.add(chest);

  const croup = new THREE.Mesh(new THREE.DodecahedronGeometry(0.71, 0), matCoat);
  croup.position.set(0, 1.85, -1.05);
  croup.scale.set(0.91, 0.93, 0.96);
  croup.castShadow = true;
  bodyPivot.add(croup);

  // Gold-bordered saddle blanket, leather saddle, cantle, pommel, girth strap, stirrups & saddlebag
  const blanketTrim = new THREE.Mesh(new THREE.BoxGeometry(1.27, 0.62, 1.26), matGoldTrim);
  blanketTrim.position.set(0, 2.13, -0.05);
  bodyPivot.add(blanketTrim);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.52, 1.14), matBlanket);
  blanket.position.set(0, 2.16, -0.05);
  bodyPivot.add(blanket);

  const girthStrap = new THREE.Mesh(new THREE.BoxGeometry(1.23, 1.16, 0.16), matLeatherDark);
  girthStrap.position.set(0, 1.82, 0.12);
  bodyPivot.add(girthStrap);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.96), matSaddle);
  saddle.position.set(0, 2.46, -0.05);
  saddle.castShadow = true;
  bodyPivot.add(saddle);

  const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.2), matSaddle);
  cantle.position.set(0, 2.6, -0.46);
  cantle.rotation.x = -0.24;
  bodyPivot.add(cantle);

  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.28, 0.22), matBrass);
  pommel.position.set(0, 2.6, 0.36);
  bodyPivot.add(pommel);

  // Rolled saddlebag bedroll strapped behind cantle
  const saddleRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.88, 7), matSock);
  saddleRoll.rotation.z = Math.PI * 0.5;
  saddleRoll.position.set(0, 2.52, -0.66);
  saddleRoll.castShadow = true;
  bodyPivot.add(saddleRoll);

  // Hanging stirrup leathers & brass stirrup irons on both flanks
  for (const side of [-1, 1]) {
    const stirrupLeather = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.08), matLeatherDark);
    stirrupLeather.position.set(side * 0.64, 2.02, 0.06);
    bodyPivot.add(stirrupLeather);

    const stirrupIron = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 5, 8), matBrass);
    stirrupIron.position.set(side * 0.65, 1.62, 0.06);
    stirrupIron.rotation.y = Math.PI * 0.5;
    bodyPivot.add(stirrupIron);
  }

  // Mount anchor where the courier sits while riding
  const riderAnchor = new THREE.Group();
  riderAnchor.position.set(0, 2.15, -0.05);
  bodyPivot.add(riderAnchor);

  // Neck + Layered Tufted Mane + Sculpted Head + Eyes + Bridle + Ears
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 2.15, 1.12);
  bodyPivot.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.36, 0.68), matCoat);
  neck.position.set(0, 0.58, 0.28);
  neck.rotation.x = 0.45;
  neck.castShadow = true;
  neckPivot.add(neck);

  // Layered low-poly tufted mane following the neck crest
  for (let m = 0; m < 5; m++) {
    const t = m / 4;
    const tuft = new THREE.Mesh(
      new THREE.BoxGeometry(0.2 + (m % 2) * 0.04, 0.34, 0.36 - t * 0.06),
      matCoatDark
    );
    tuft.position.set(0, 0.22 + t * 1.05, -0.22 + t * 0.44);
    tuft.rotation.x = 0.48 + (m % 2 === 0 ? 0.08 : -0.06);
    tuft.castShadow = true;
    neckPivot.add(tuft);
  }

  // Cute dark forelock tuft falling between the ears
  const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 5), matCoatDark);
  forelock.position.set(0, 1.48, 0.72);
  forelock.rotation.x = 0.85;
  neckPivot.add(forelock);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.92), matCoat);
  head.position.set(0, 1.19, 0.79);
  head.rotation.x = 0.36;
  head.castShadow = true;
  neckPivot.add(head);

  // Tapered darker muzzle & nostrils
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.38), matMuzzle);
  muzzle.position.set(0, 0.99, 1.32);
  muzzle.rotation.x = 0.36;
  muzzle.castShadow = true;
  neckPivot.add(muzzle);

  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.05), matEye);
    nostril.position.set(side * 0.11, 0.99, 1.5);
    neckPivot.add(nostril);
  }

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.84), matBlaze);
  blaze.position.set(0, 1.37, 0.91);
  blaze.rotation.x = 0.36;
  neckPivot.add(blaze);

  // Glossy eyes with specular glint dots + leather bridle straps & brass bit rings
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.105, 0.11), matEye);
    eye.position.set(side * 0.27, 1.24, 0.84);
    neckPivot.add(eye);

    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.032), matGlint);
    glint.position.set(side * 0.295, 1.265, 0.865);
    neckPivot.add(glint);

    const cheekStrap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.72), matLeatherDark);
    cheekStrap.position.set(side * 0.265, 1.11, 0.96);
    cheekStrap.rotation.x = 0.36;
    neckPivot.add(cheekStrap);

    const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 5, 8), matBrass);
    bitRing.position.set(side * 0.24, 0.92, 1.24);
    bitRing.rotation.y = Math.PI * 0.5;
    neckPivot.add(bitRing);

    // Reins sweeping gracefully back along the neck toward the rider's hands
    const rein = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 1.28), matLeatherDark);
    rein.position.set(side * 0.3, 0.82, 0.64);
    rein.rotation.set(0.14, side * 0.08, 0);
    neckPivot.add(rein);
  }

  // Bridle browband & noseband
  const noseband = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.45, 0.075), matLeatherDark);
  noseband.position.set(0, 1.05, 1.18);
  noseband.rotation.x = 0.36;
  neckPivot.add(noseband);

  const browband = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.075, 0.075), matGoldTrim);
  browband.position.set(0, 1.4, 0.66);
  neckPivot.add(browband);

  const ears = [];
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.2, 1.54, 0.54);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.38, 4), matCoat);
    ear.position.y = 0.14;
    ear.rotation.z = -side * 0.14;
    earGroup.add(ear);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 4), matCoatLight);
    innerEar.position.set(0, 0.12, 0.055);
    innerEar.rotation.z = -side * 0.14;
    earGroup.add(innerEar);
    neckPivot.add(earGroup);
    ears.push(earGroup);
  }

  // Flowing 2-segment articulated tail (upper plume + secondary whipping tip)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 2.1, -1.36);
  bodyPivot.add(tailPivot);

  const tailUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 0.78, 6), matCoatDark);
  tailUpper.position.set(0, -0.34, -0.14);
  tailUpper.rotation.x = 0.36;
  tailUpper.castShadow = true;
  tailPivot.add(tailUpper);

  const tailTipPivot = new THREE.Group();
  tailTipPivot.position.set(0, -0.68, -0.28);
  tailPivot.add(tailTipPivot);

  const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.82, 6), matCoatDark);
  tailLower.position.set(0, -0.38, -0.08);
  tailLower.rotation.x = Math.PI + 0.16;
  tailLower.castShadow = true;
  tailTipPivot.add(tailLower);

  // 4 Articulated Legs with cream socks & tapered hexagonal hooves
  function makeHorseLeg(x, z, hasSock = false) {
    const hip = new THREE.Group();
    hip.position.set(x, 1.52, z);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.84, 0.33), matCoat);
    upper.position.y = -0.4;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.78;
    hip.add(knee);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.24), matCoat);
    lower.position.y = -0.23;
    lower.castShadow = true;
    knee.add(lower);

    const fetlock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.13, 0.22, 6),
      hasSock ? matSock : matMuzzle
    );
    fetlock.position.y = -0.54;
    knee.add(fetlock);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.168, 0.22, 6), matCoatDark);
    hoof.position.set(0, -0.7, 0.03);
    hoof.rotation.x = 0.1;
    hoof.castShadow = true;
    knee.add(hoof);

    bodyPivot.add(hip);
    return { hip, knee };
  }
  const legs = {
    fl: makeHorseLeg(-0.42, 0.92, true),
    fr: makeHorseLeg(0.42, 0.92, false),
    bl: makeHorseLeg(-0.42, -0.92, false),
    br: makeHorseLeg(0.42, -0.92, true),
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

  // Golden firefly completion aura (soft radial halo + 8 orbiting golden sparkles; unlocked at 40/40 fireflies)
  const goldenAuraGroup = new THREE.Group();
  goldenAuraGroup.visible = false;
  const horseGlowTex = createGlowTexture('rgba(255, 248, 200, 0.95)', 'rgba(255, 208, 72, 0.44)');
  const goldenHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: horseGlowTex,
      color: 0xffdc64,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  goldenHaloSprite.position.set(0, 1.95, 0.05);
  goldenHaloSprite.scale.set(4.4, 3.6, 1);
  goldenAuraGroup.add(goldenHaloSprite);

  const goldenMotes = [];
  const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffe97d,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const mote = new THREE.Mesh(moteGeo, moteMat);
    goldenAuraGroup.add(mote);
    goldenMotes.push({
      mesh: mote,
      angle: (i / 8) * Math.PI * 2,
      rx: 1.05 + (i % 3) * 0.22,
      rz: 1.65 + (i % 2) * 0.35,
      baseY: 1.45 + (i % 4) * 0.32,
      speed: 1.45 + (i % 3) * 0.35,
    });
  }
  bodyPivot.add(goldenAuraGroup);

  let goldenAuraEnabled = false;
  function setGoldenAura(enabled) {
    goldenAuraEnabled = !!enabled;
    goldenAuraGroup.visible = goldenAuraEnabled;
    if (goldenAuraEnabled) {
      matCoat.emissive.setHex(0xffb428);
      matCoat.emissiveIntensity = 0.34;
      matCoatLight.emissive.setHex(0xffc948);
      matCoatLight.emissiveIntensity = 0.38;
      matGoldTrim.emissive.setHex(0xffd44c);
      matGoldTrim.emissiveIntensity = 0.92;
    } else {
      matCoat.emissive.setHex(0x000000);
      matCoat.emissiveIntensity = 0;
      matCoatLight.emissive.setHex(0x000000);
      matCoatLight.emissiveIntensity = 0;
      matGoldTrim.emissive.setHex(0x000000);
      matGoldTrim.emissiveIntensity = 0;
    }
  }

  // Deterministic dust bursts for composed gallop screenshots (Shot 2)
  function seedGallopDustTrail() {
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    const back = forward.clone().negate();
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    for (let i = 0; i < 16; i++) {
      const p = dustPool[i];
      const frac = i / 15;
      p.life = (1 - frac * 0.65) * p.maxLife;
      p.mesh.visible = true;
      const sideOff = (i % 2 === 0 ? 0.58 : -0.58) * (0.55 + frac * 1.05);
      p.mesh.position.copy(root.position)
        .addScaledVector(back, 1.3 + frac * 9.5)
        .addScaledVector(right, sideOff);
      p.mesh.position.y += 0.38 + frac * 1.45 + (i % 3) * 0.14;
      p.vel.set(back.x * 1.2, 0.8, back.z * 1.2);
      const sc = 0.78 + frac * 1.25;
      p.mesh.scale.setScalar(sc);
      p.mesh.material.opacity = (1 - frac * 0.68) * 0.68;
    }
  }

  let gallopPhase = 0;
  let lockedGallopPhase = null;

  function setGallopPhase(phase) {
    gallopPhase = phase;
    lockedGallopPhase = phase;
  }

  function updateAnimation(dt, time, state) {
    const { speed = 0, maxSpeed = 24, turnRate = 0, freezeDust = false } = state;
    const speedNorm = Math.min(1.4, speed / Math.max(1, maxSpeed));

    if (speed > 0.6) {
      if (freezeDust && lockedGallopPhase !== null) {
        // Hold composed extended mid-air gallop stride reliably across any screenshot frame cadence
        gallopPhase = lockedGallopPhase;
      } else {
        gallopPhase += dt * (6.0 + speedNorm * 8.5);
      }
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
      tailTipPivot.rotation.x = 0.32 * speedNorm + Math.sin(gallopPhase * 1.2 - 0.9) * 0.26;
      tailTipPivot.rotation.z = Math.cos(gallopPhase * 0.9) * 0.16 - turnRate * 0.12;
      ears[0].rotation.x = -0.18 * speedNorm;
      ears[1].rotation.x = -0.18 * speedNorm;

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
      // Relaxed grazing / idle sway & occasional ear flick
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
      tailTipPivot.rotation.x = Math.sin(time * 2.4 - 0.8) * 0.12;
      tailTipPivot.rotation.z = Math.sin(time * 1.9 - 0.7) * 0.22;
      const earFlick = Math.pow(Math.max(0, Math.sin(time * 0.9)), 12);
      ears[0].rotation.x = earFlick * 0.24;
      ears[1].rotation.x = Math.pow(Math.max(0, Math.sin(time * 0.9 + 1.8)), 12) * 0.24;
    }

    // Animate golden firefly aura sparkles when unlocked
    if (goldenAuraEnabled) {
      const hs = 4.2 + Math.sin(time * 3.4) * 0.35;
      goldenHaloSprite.scale.set(hs, hs * 0.82, 1);
      for (let i = 0; i < goldenMotes.length; i++) {
        const gm = goldenMotes[i];
        const a = gm.angle + time * gm.speed;
        gm.mesh.position.set(
          Math.cos(a) * gm.rx,
          gm.baseY + Math.sin(time * 2.6 + gm.angle) * 0.28,
          Math.sin(a) * gm.rz
        );
        gm.mesh.rotation.y = time * 3.0 + gm.angle;
      }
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

  return {
    root,
    bodyPivot,
    riderAnchor,
    setGallopPhase,
    setGoldenAura,
    updateAnimation,
    seedGallopDustTrail,
  };
}

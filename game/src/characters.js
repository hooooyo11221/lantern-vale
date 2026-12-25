// Low-poly Lantern Courier, Villager NPCs (shared humanoid rig), and Rideable Horse models with procedural animation
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { createGlowTexture } from './nature.js';

function createFlatMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function shadeHexColor(hex, lightnessDelta = -0.08, satDelta = 0.02) {
  return new THREE.Color(hex).offsetHSL(0, satDelta, lightnessDelta).getHex();
}

function normalizeAngleDelta(angle) {
  let diff = (angle + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

// Shared low-poly stylized face: neck, eyes with highlights, brows, shaded nose, cheeks, smile, ears & hair
function attachHumanoidFace(headGroup, { skinColor, hairColor = 0x4b3322, browColor = null, showBackHair = false }) {
  const matSkin = createFlatMaterial(skinColor);
  const matSkinShade = createFlatMaterial(shadeHexColor(skinColor, -0.075, 0.04));
  const matEye = createFlatMaterial(0x211815, { roughness: 0.34 });
  const matGlint = createFlatMaterial(0xfff5e0, { roughness: 0.25, emissive: 0xffe8bf, emissiveIntensity: 0.3 });
  const matBrow = createFlatMaterial(browColor ?? hairColor ?? 0x463022);
  const matCheek = createFlatMaterial(0xe3947a, { roughness: 0.88 });
  const matMouth = createFlatMaterial(0x8e4f3f, { roughness: 0.86 });

  // Neck connecting collar to head cleanly
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.138, 0.17, 6), matSkinShade);
  neck.position.y = 0.05;
  headGroup.add(neck);

  // Subtle oval low-poly head
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.31, 0), matSkin);
  head.position.y = 0.24;
  head.scale.set(0.96, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Ears on left & right sides
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.085), matSkinShade);
    ear.position.set(side * 0.285, 0.235, -0.01);
    headGroup.add(ear);
  }

  // Expressive dark eyes + tiny warm highlight glint + brows + warm cheeks
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.078, 0.055), matEye);
    eye.position.set(side * 0.105, 0.265, 0.258);
    headGroup.add(eye);

    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.02), matGlint);
    glint.position.set(side * 0.116, 0.285, 0.282);
    headGroup.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.028, 0.045), matBrow);
    brow.position.set(side * 0.108, 0.335, 0.262);
    brow.rotation.z = -side * 0.06;
    headGroup.add(brow);

    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.04, 0.04), matCheek);
    cheek.position.set(side * 0.165, 0.188, 0.228);
    cheek.rotation.y = side * 0.34;
    headGroup.add(cheek);
  }

  // Warm-shaded faceted nose bridge & gentle smile
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.092, 0.082), matSkinShade);
  nose.position.set(0, 0.215, 0.278);
  nose.rotation.x = -0.18;
  headGroup.add(nose);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.024, 0.04), matMouth);
  mouth.position.set(0, 0.138, 0.258);
  headGroup.add(mouth);

  // Back hair & temple side-locks for characters wearing brimmed/peaked hats
  if (showBackHair && hairColor !== null) {
    const matHair = createFlatMaterial(hairColor);
    const backHair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), matHair);
    backHair.position.set(0, 0.24, -0.17);
    backHair.scale.set(1.12, 0.92, 0.86);
    headGroup.add(backHair);

    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.17, 0.13), matHair);
      sideLock.position.set(side * 0.25, 0.285, 0.05);
      headGroup.add(sideLock);
    }
  }
}

// Shared articulated humanoid rig used by both the Lantern Courier and all village NPCs
export function createHumanoidRig({
  name = 'humanoid',
  tunicColor = 0x397f91,
  sleeveColor = null,
  cuffColor = null,
  beltColor = 0xe8b854,
  pantsColor = 0x4a3b32,
  bootColor = 0x2f231d,
  bootCuffColor = null,
  skinColor = 0xf2c8a0,
  hairColor = 0x4b3322,
  browColor = null,
  showBackHair = false,
  chestTopRadius = 0.32,
  chestBottomRadius = 0.46,
  beltTopRadius = 0.39,
  beltBottomRadius = 0.41,
  scale = 1.0,
} = {}) {
  const root = new THREE.Group();
  root.name = name;

  // Inner body pivot for lean, squash-and-stretch, height variation, and breathing
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(scale);
  root.add(bodyRoot);

  const matTunic = createFlatMaterial(tunicColor);
  const matTunicTrim = createFlatMaterial(shadeHexColor(tunicColor, -0.07));
  const matSleeve = sleeveColor !== null ? createFlatMaterial(sleeveColor) : matTunic;
  const matCuff = createFlatMaterial(cuffColor ?? beltColor);
  const matBelt = createFlatMaterial(beltColor);
  const matPants = createFlatMaterial(pantsColor);
  const matBoot = createFlatMaterial(bootColor);
  const matBootCuff = createFlatMaterial(bootCuffColor ?? shadeHexColor(bootColor, 0.12));
  const matSole = createFlatMaterial(shadeHexColor(bootColor, -0.06));
  const matSkin = createFlatMaterial(skinColor);

  // Tapered torso / tunic (7-sided cylinder, never a cone) + hem skirt + waist belt
  const torso = new THREE.Group();
  torso.position.y = 1.05;
  bodyRoot.add(torso);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(chestTopRadius, chestBottomRadius, 0.96, 7),
    matTunic
  );
  chest.position.y = 0.45;
  chest.castShadow = true;
  torso.add(chest);

  const tunicHem = new THREE.Mesh(
    new THREE.CylinderGeometry(chestBottomRadius * 0.96, chestBottomRadius * 1.07, 0.16, 7),
    matTunicTrim
  );
  tunicHem.position.y = -0.03;
  torso.add(tunicHem);

  const collarRim = new THREE.Mesh(
    new THREE.CylinderGeometry(chestTopRadius * 0.96, chestTopRadius * 1.06, 0.1, 7),
    matTunicTrim
  );
  collarRim.position.y = 0.94;
  torso.add(collarRim);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(beltTopRadius, beltBottomRadius, 0.14, 7),
    matBelt
  );
  belt.position.y = 0.2;
  torso.add(belt);

  // Head pivot with expressive low-poly face
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.05;
  torso.add(headGroup);
  attachHumanoidFace(headGroup, { skinColor, hairColor, browColor, showBackHair });

  // Articulated arms with shoulder caps, wrist cuffs, palms & forward-angled thumbs
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 0.84, 0);

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.135, 0), matSleeve);
    shoulder.position.y = -0.02;
    pivot.add(shoulder);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.092, 0.56, 6), matSleeve);
    arm.position.y = -0.3;
    arm.castShadow = true;
    pivot.add(arm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.102, 0.085, 6), matCuff);
    cuff.position.y = -0.57;
    pivot.add(cuff);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.145, 0.125), matSkin);
    palm.position.set(0, -0.665, 0.015);
    pivot.add(palm);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.078, 0.065), matSkin);
    thumb.position.set(-side * 0.055, -0.645, 0.065);
    thumb.rotation.x = 0.25;
    pivot.add(thumb);

    torso.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Articulated legs with cuffed directional boots (tapered forward toes & soles)
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 1.05, 0);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.114, 0.58, 6), matPants);
    leg.position.y = -0.29;
    leg.castShadow = true;
    pivot.add(leg);

    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.128, 0.09, 6), matBootCuff);
    bootCuff.position.y = -0.58;
    pivot.add(bootCuff);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.112, 0.26, 6), matBoot);
    bootShaft.position.y = -0.73;
    bootShaft.castShadow = true;
    pivot.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.155, 0.25), matBoot);
    bootFoot.position.set(0, -0.9, 0.03);
    bootFoot.castShadow = true;
    pivot.add(bootFoot);

    const bootToe = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.115, 0.16), matBoot);
    bootToe.position.set(0, -0.92, 0.185);
    bootToe.castShadow = true;
    pivot.add(bootToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.38), matSole);
    sole.position.set(0, -0.99, 0.085);
    pivot.add(sole);

    bodyRoot.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    bodyRoot,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    baseScale: scale,
    materials: { matTunic, matSleeve, matCuff, matBelt, matPants, matBoot, matBootCuff, matSkin },
  };
}

export function createCourierModel() {
  const rig = createHumanoidRig({
    name: 'courier',
    tunicColor: 0x397f91,    // Deep teal-blue courier coat
    cuffColor: 0xe8b854,     // Golden wrist cuffs
    beltColor: 0xe8b854,     // Golden waist trim
    pantsColor: 0x4d3d33,
    bootColor: 0x35261d,
    bootCuffColor: 0x62432e, // Folded warm-leather boot cuffs
    skinColor: 0xf2c8a0,
    hairColor: 0x4b3120,
    showBackHair: true,
    scale: 1.0,
  });
  const { root, bodyRoot, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg } = rig;
  const { matBoot } = rig.materials;

  const matHat = createFlatMaterial(0x6b472f);
  const matScarf = createFlatMaterial(0xd94e36); // Warm vermilion scarf that pops in screenshots!
  const matPack = createFlatMaterial(0x7a4f31);
  const matPackFlap = createFlatMaterial(0x5e3b24);
  const matBedroll = createFlatMaterial(0xebd29e);
  const matBrass = createFlatMaterial(0xeec058, { metalness: 0.38, roughness: 0.42 });
  const matLantern = createFlatMaterial(0xfff1be, { emissive: PALETTE.lanternGlow, emissiveIntensity: 1.6, roughness: 0.25 });

  // Front coat belt buckle & brass coat buttons
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.09), matBrass);
  buckle.position.set(0, 0.2, 0.41);
  torso.add(buckle);

  for (const by of [0.44, 0.64]) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), matBrass);
    btn.position.set(0, by, 0.37);
    torso.add(btn);
  }

  // Courier Brimmed Hat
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

  // Courier Backpack with flap, brass clasp, leather shoulder straps, rolled map scroll & glowing lantern
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.34), matPack);
  pack.position.set(0, 0.56, -0.38);
  pack.castShadow = true;
  torso.add(pack);

  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.36), matPackFlap);
  packFlap.position.set(0, 0.78, -0.39);
  torso.add(packFlap);

  const packClasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), matBrass);
  packClasp.position.set(0, 0.66, -0.57);
  torso.add(packClasp);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 7), matBedroll);
  bedroll.rotation.z = Math.PI * 0.5;
  bedroll.position.set(0, 0.97, -0.38);
  bedroll.castShadow = true;
  torso.add(bedroll);

  for (const sx of [-0.21, 0.21]) {
    const rollStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.06, 7), matPackFlap);
    rollStrap.rotation.z = Math.PI * 0.5;
    rollStrap.position.set(sx, 0.97, -0.38);
    torso.add(rollStrap);

    const shoulderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.52), matPackFlap);
    shoulderStrap.position.set(sx, 0.66, -0.04);
    torso.add(shoulderStrap);
  }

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

  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.07, 5), matBoot);
  lanternBase.position.y = -0.58;
  lanternPivot.add(lanternBase);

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

  let goldenLantern = false;
  function setGoldenLantern(enabled) {
    goldenLantern = !!enabled;
    if (goldenLantern) {
      matLantern.color.setHex(0xfff9c4);
      matLantern.emissive.setHex(0xffd700);
      matLantern.emissiveIntensity = 3.2;
      lanternHalo.material.color.setHex(0xffe45e);
      lanternHalo.material.opacity = 0.78;
      lanternLight.color.setHex(0xffd447);
      lanternLight.intensity = 3.8;
      lanternLight.distance = 18;
    } else {
      matLantern.color.setHex(0xfff1be);
      matLantern.emissive.setHex(PALETTE.lanternGlow);
      matLantern.emissiveIntensity = 1.6;
      lanternHalo.material.color.setHex(0xffcc62);
      lanternHalo.material.opacity = 0.42;
      lanternLight.color.setHex(0xffbe55);
      lanternLight.intensity = 2.1;
      lanternLight.distance = 12;
    }
  }

  let walkPhase = 0;

  function updateAnimation(dt, time, state) {
    const { speed = 0, maxSpeed = 12, mounted = false, grounded = true, turnRate = 0, squash = 1 } = state;
    const speedNorm = Math.min(1.5, speed / Math.max(1, maxSpeed));

    if (mounted) {
      // Seated riding posture holding the reins
      leftLeg.rotation.set(0.55, 0, -0.45);
      rightLeg.rotation.set(0.55, 0, 0.45);
      leftArm.rotation.set(-0.65, 0, 0.12);
      rightArm.rotation.set(-0.65, 0, -0.12);
      torso.position.y = 1.02 + Math.sin(time * 10 * Math.max(0.2, speedNorm)) * 0.04 * speedNorm;
      torso.rotation.set(0.16 * speedNorm, 0, THREE.MathUtils.clamp(-turnRate * 0.12, -0.25, 0.25));
      headGroup.rotation.set(
        -0.06 * speedNorm,
        THREE.MathUtils.clamp(turnRate * 0.11, -0.26, 0.26),
        0
      );
    } else if (!grounded) {
      // Mid-air leap pose
      leftLeg.rotation.set(0.55, 0, 0);
      rightLeg.rotation.set(-0.45, 0, 0);
      leftArm.rotation.set(-0.85, 0, -0.28);
      rightArm.rotation.set(-0.55, 0, 0.28);
      torso.rotation.set(0.12, 0, 0);
      headGroup.rotation.set(-0.08, 0, 0);
    } else if (speed > 0.35) {
      // Crisp walk / sprint cycle with opposite-phase limbs & subtle shoulder counter-twist
      walkPhase += dt * (6.2 + speedNorm * 6.8);
      const swing = Math.sin(walkPhase) * (0.55 + speedNorm * 0.42);
      leftLeg.rotation.set(swing, 0, 0);
      rightLeg.rotation.set(-swing, 0, 0);
      leftArm.rotation.set(-swing * 0.85, 0, -0.08);
      rightArm.rotation.set(swing * 0.85, 0, 0.08);
      torso.position.y = 1.05 + Math.abs(Math.cos(walkPhase)) * 0.11 * speedNorm;
      torso.rotation.set(
        0.14 * speedNorm,
        Math.sin(walkPhase) * 0.07 * speedNorm,
        THREE.MathUtils.clamp(-turnRate * 0.14, -0.28, 0.28)
      );
      headGroup.rotation.set(
        Math.sin(walkPhase * 2) * 0.025 * speedNorm,
        THREE.MathUtils.clamp(turnRate * 0.12, -0.26, 0.26),
        0
      );
    } else {
      // Gentle idle breathing & scenic look-around
      const breath = Math.sin(time * 2.2);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      leftArm.rotation.set(breath * 0.05, 0, -0.08);
      rightArm.rotation.set(-breath * 0.05, 0, 0.08);
      torso.position.y = 1.05 + breath * 0.03;
      torso.rotation.set(0, 0, 0);
      headGroup.rotation.set(
        Math.sin(time * 1.1) * 0.04,
        Math.sin(time * 0.65) * 0.16,
        0
      );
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
    const baseHalo = goldenLantern ? 1.55 : 0.92;
    const haloScale = baseHalo + Math.sin(time * 5.0) * (goldenLantern ? 0.16 : 0.08);
    lanternHalo.scale.set(haloScale, haloScale, 1);
  }

  return { root, bodyRoot, lanternLight, setGoldenLantern, updateAnimation };
}

// Eight distinct Lantern Vale villager personas with clear 4-color layering (tunic / pants / apron-layer / hat)
export const VILLAGER_PRESETS = [
  {
    role: 'stallkeeper',
    tunicColor: 0xc95238,    // Warm terracotta shirt
    sleeveColor: 0xebd9be,   // Rolled cream linen sleeves
    cuffColor: 0x7a482c,
    beltColor: 0x623c24,
    pantsColor: 0x364657,    // Deep slate-indigo trousers
    bootColor: 0x32231b,
    skinColor: 0xf2c8a0,
    hairColor: 0x4e3526,
    headwear: 'merchantCap',
    hatColor: 0x5c3c28,
    accentColor: 0xf4e6cc,   // Cream market apron
    torsoLayer: 'apron',
    handProp: 'basket',
    propHand: 'left',
    basketKind: 'fruit',
    scale: 0.98,
  },
  {
    role: 'lanternBearer',
    tunicColor: 0x357a8e,    // Dusk slate-teal coat (matches courier saturation)
    cuffColor: 0xeba434,
    beltColor: 0xe8b64e,
    pantsColor: 0x544532,    // Warm olive-earth trousers
    bootColor: 0x2f221a,
    skinColor: 0xebb98e,
    hairColor: 0x473021,
    headwear: 'strawHat',
    hatColor: 0xe8c066,      // Sunlit woven straw hat
    bandColor: 0xd24b36,
    scarfColor: 0xeba434,    // Golden festival scarf
    accentColor: 0xf2e2c2,   // Cream waist apron trim
    torsoLayer: 'halfApron',
    handProp: 'handLantern',
    propHand: 'right',
    scale: 1.0,
  },
  {
    role: 'elder',
    tunicColor: 0x854363,    // Rich plum-wine coat
    cuffColor: 0xe8cca0,
    beltColor: 0xe4b554,
    pantsColor: 0x3a434e,    // Charcoal-slate trousers
    bootColor: 0x2d221c,
    skinColor: 0xf0c79e,
    hairColor: 0xded4c6,     // Silver-cream elder hair
    browColor: 0xbcb1a4,
    headwear: 'knitCap',
    hatColor: 0x3c5c4a,      // Deep forest knit cap
    accentColor: 0xe8cca0,   // Warm woven shoulder shawl
    torsoLayer: 'shawl',
    handProp: 'walkingStick',
    propHand: 'right',
    scale: 0.96,
  },
  {
    role: 'weaver',
    tunicColor: 0xdc9332,    // Sunlit ochre tunic
    cuffColor: 0xcc4936,
    beltColor: 0x6b4128,
    pantsColor: 0x334d5c,    // Deep river-teal trousers
    bootColor: 0x32241c,
    skinColor: 0xe5b284,
    hairColor: 0x452d1f,
    headwear: 'headscarf',
    hatColor: 0xcc4936,      // Vermilion festival kerchief
    accentColor: 0xf5ead4,   // Crisp cream apron
    torsoLayer: 'apron',
    handProp: 'basket',
    propHand: 'right',
    basketKind: 'flowers',
    scale: 0.95,
  },
  {
    role: 'baker',
    tunicColor: 0xf0e1c4,    // Warm cream linen shirt
    cuffColor: 0xb84636,
    beltColor: 0xe8b854,
    pantsColor: 0x5c3f2e,    // Warm chestnut trousers
    bootColor: 0x33241c,
    skinColor: 0xf4cfa8,
    hairColor: 0x5e3c24,
    headwear: 'headscarf',
    hatColor: 0x4c7c52,      // Sage-meadow headscarf
    accentColor: 0xb84636,   // Berry-rust baker apron
    torsoLayer: 'apron',
    handProp: 'basket',
    propHand: 'left',
    basketKind: 'fruit',
    scale: 0.96,
  },
  {
    role: 'harvester',
    tunicColor: 0x578442,    // Lush meadow-olive tunic
    sleeveColor: 0x6a9652,
    cuffColor: 0xe8d5b0,
    beltColor: 0x623d25,
    pantsColor: 0x663e2c,    // Rich rust-earth trousers
    bootColor: 0x30221a,
    skinColor: 0xeab98c,
    hairColor: 0x4d3320,
    headwear: 'strawHat',
    hatColor: 0xeac46a,
    bandColor: 0x356e7a,
    accentColor: 0xe8d5b0,   // Harvest linen apron
    torsoLayer: 'halfApron',
    backProp: 'backBasket',
    scale: 0.99,
  },
  {
    role: 'fisher',
    tunicColor: 0x3b6e8c,    // Harbour blue-teal jacket
    cuffColor: 0xe6b54c,
    beltColor: 0x5e3c25,
    pantsColor: 0x7a5c38,    // Warm ochre-tan trousers
    bootColor: 0x2b221d,
    skinColor: 0xdea97e,
    hairColor: 0x3f2b1e,
    headwear: 'brimmedHat',
    hatColor: 0x4a3a30,
    bandColor: 0xe6b54c,
    scarfColor: 0xe0593e,    // Coral-vermilion scarf
    handProp: 'handLantern',
    propHand: 'left',
    scale: 1.0,
  },
  {
    role: 'artisan',
    tunicColor: 0xc45e32,    // Warm burnt-sienna tunic
    cuffColor: 0xefe1c6,
    beltColor: 0xe3b454,
    pantsColor: 0x344354,    // Deep navy-slate trousers
    bootColor: 0x2f221a,
    skinColor: 0xf1c69c,
    hairColor: 0x5a3e28,
    headwear: 'knitCap',
    hatColor: 0x39686e,      // Teal wool cap
    accentColor: 0x634028,   // Warm leather artisan vest
    torsoLayer: 'vest',
    backProp: 'satchel',
    scale: 0.97,
  },
];

// Build a full low-poly villager sharing the courier's humanoid skeleton, proportions, and flatShading style
export function createVillagerModel(presetOrIndex = 0, sharedGlowTex = null) {
  const cfg =
    typeof presetOrIndex === 'number'
      ? VILLAGER_PRESETS[presetOrIndex % VILLAGER_PRESETS.length]
      : { ...VILLAGER_PRESETS[0], ...presetOrIndex };

  const rig = createHumanoidRig({
    name: `villager_${cfg.role || 'townsfolk'}`,
    tunicColor: cfg.tunicColor,
    sleeveColor: cfg.sleeveColor ?? null,
    cuffColor: cfg.cuffColor ?? cfg.beltColor,
    beltColor: cfg.beltColor,
    pantsColor: cfg.pantsColor,
    bootColor: cfg.bootColor,
    skinColor: cfg.skinColor,
    hairColor: cfg.hairColor ?? 0x4c3324,
    browColor: cfg.browColor ?? null,
    showBackHair: cfg.headwear !== 'headscarf',
    beltTopRadius: 0.425,
    beltBottomRadius: 0.445,
    scale: cfg.scale ?? 0.97,
  });

  const { root, bodyRoot, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg } = rig;
  const matBrass = createFlatMaterial(0xe8b954, { metalness: 0.35, roughness: 0.45 });
  const matWood = createFlatMaterial(0x5d3d26, { roughness: 0.9 });
  const matWicker = createFlatMaterial(0xc89656, { roughness: 0.9 });

  // Belt buckle for crisp waist silhouette
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.09), matBrass);
  buckle.position.set(0, 0.2, 0.43);
  torso.add(buckle);

  // ---- Headwear (Straw hat, Brimmed hat, Merchant cap, Knit cap, or Draped headscarf) ----
  const matHat = createFlatMaterial(cfg.hatColor ?? 0x5c3e29);
  if (cfg.headwear === 'strawHat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.07, 9), matHat);
    brim.position.y = 0.45;
    brim.rotation.x = -0.06;
    brim.castShadow = true;
    headGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.36, 0.28, 8), matHat);
    crown.position.set(0, 0.59, -0.01);
    crown.rotation.x = -0.05;
    crown.castShadow = true;
    headGroup.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.37, 0.09, 8),
      createFlatMaterial(cfg.bandColor ?? 0xc84c38)
    );
    band.position.y = 0.5;
    headGroup.add(band);
  } else if (cfg.headwear === 'brimmedHat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.07, 8), matHat);
    brim.position.y = 0.45;
    brim.rotation.set(-0.07, 0, 0.06);
    brim.castShadow = true;
    headGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 0.36, 7), matHat);
    crown.position.set(0, 0.63, -0.01);
    crown.rotation.set(-0.07, 0, 0.05);
    crown.castShadow = true;
    headGroup.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.09, 7),
      createFlatMaterial(cfg.bandColor ?? 0xd85c42)
    );
    band.position.y = 0.51;
    headGroup.add(band);
  } else if (cfg.headwear === 'merchantCap') {
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.32, 0.2, 8), matHat);
    capTop.position.set(0, 0.49, -0.02);
    capTop.rotation.x = -0.12;
    capTop.castShadow = true;
    headGroup.add(capTop);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.22), matHat);
    visor.position.set(0, 0.42, 0.29);
    visor.rotation.x = 0.14;
    headGroup.add(visor);
  } else if (cfg.headwear === 'knitCap') {
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.14, 8), matHat);
    cuff.position.set(0, 0.44, -0.01);
    cuff.rotation.x = -0.08;
    cuff.castShadow = true;
    headGroup.add(cuff);

    const dome = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), matHat);
    dome.position.set(0, 0.57, -0.04);
    dome.scale.set(1.0, 0.9, 1.06);
    dome.castShadow = true;
    headGroup.add(dome);

    const pom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), createFlatMaterial(cfg.accentColor ?? 0xe8c796));
    pom.position.set(0, 0.81, -0.09);
    headGroup.add(pom);
  } else if (cfg.headwear === 'headscarf') {
    // Soft hair bangs peeking beneath front of headscarf
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.12), createFlatMaterial(cfg.hairColor ?? 0x4c3324));
    bangs.position.set(0, 0.39, 0.21);
    headGroup.add(bangs);

    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.355, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62),
      matHat
    );
    hood.position.set(0, 0.27, -0.03);
    hood.rotation.x = -0.24;
    hood.castShadow = true;
    headGroup.add(hood);

    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.39, 0.34, 7), matHat);
    drape.position.set(0, 0.16, -0.08);
    drape.castShadow = true;
    headGroup.add(drape);

    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.08), matHat);
      tail.position.set(side * 0.09, 0.02, -0.34);
      tail.rotation.set(0.28, 0, side * 0.24);
      headGroup.add(tail);
    }
  }

  // ---- Torso Clothing Layers (Full Apron, Half Apron, Shawl, or Artisan Vest) ----
  const matAccent = createFlatMaterial(cfg.accentColor ?? 0xf2e4cc);
  if (cfg.torsoLayer === 'apron') {
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.08), matAccent);
    bib.position.set(0, 0.56, 0.36);
    bib.rotation.x = -0.14;
    bib.castShadow = true;
    torso.add(bib);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.1), matAccent);
    skirt.position.set(0, 0.05, 0.43);
    skirt.rotation.x = -0.12;
    skirt.castShadow = true;
    torso.add(skirt);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), matAccent);
    tie.position.set(0, 0.2, -0.43);
    torso.add(tie);
  } else if (cfg.torsoLayer === 'halfApron') {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.1), matAccent);
    skirt.position.set(0, 0.04, 0.43);
    skirt.rotation.x = -0.1;
    skirt.castShadow = true;
    torso.add(skirt);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), createFlatMaterial(shadeHexColor(cfg.accentColor ?? 0xf2e4cc, -0.07)));
    pocket.position.set(0, 0.03, 0.48);
    torso.add(pocket);
  } else if (cfg.torsoLayer === 'shawl') {
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 0.38, 7), matAccent);
    mantle.position.y = 0.77;
    mantle.castShadow = true;
    torso.add(mantle);

    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), matBrass);
    clasp.position.set(0, 0.8, 0.42);
    torso.add(clasp);
  } else if (cfg.torsoLayer === 'vest') {
    const vestBody = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.435, 0.64, 7), matAccent);
    vestBody.position.y = 0.56;
    vestBody.castShadow = true;
    torso.add(vestBody);

    // Undershirt front placket peeking cleanly through open vest front
    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.62, 0.09),
      createFlatMaterial(0xefe1c6)
    );
    placket.position.set(0, 0.56, 0.37);
    placket.rotation.x = -0.13;
    torso.add(placket);
  }

  // Optional fluttering festival neck scarf (2 segments)
  const scarfSegments = [];
  if (cfg.scarfColor) {
    const matScarf = createFlatMaterial(cfg.scarfColor);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.17, 7), matScarf);
    collar.position.y = 0.94;
    torso.add(collar);

    let parent = torso;
    for (let i = 0; i < 2; i++) {
      const segPivot = new THREE.Group();
      if (i === 0) segPivot.position.set(0.09, 0.9, -0.32);
      else segPivot.position.set(0, -0.02, -0.3);
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22 - i * 0.03, 0.065, 0.32), matScarf);
      segMesh.position.z = -0.16;
      segMesh.castShadow = true;
      segPivot.add(segMesh);
      parent.add(segPivot);
      scarfSegments.push(segPivot);
      parent = segPivot;
    }
  }

  // ---- Back / Hip Props (Wicker Back Basket or Side Satchel) ----
  if (cfg.backProp === 'backBasket') {
    const creel = new THREE.Group();
    creel.position.set(0, 0.56, -0.48);
    creel.rotation.x = -0.08;
    const basketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.23, 0.68, 7), matWicker);
    basketMesh.castShadow = true;
    creel.add(basketMesh);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.08, 7), matWood);
    rim.position.y = 0.32;
    creel.add(rim);
    // Golden harvest sheaves / produce poking above the basket rim
    const matGrain = createFlatMaterial(0xe6be5a);
    const matProduce = createFlatMaterial(0xd96838);
    for (let k = 0; k < 3; k++) {
      const tuft = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.14, 0),
        k === 1 ? matProduce : matGrain
      );
      tuft.position.set((k - 1) * 0.14, 0.42 + (k === 1 ? 0.04 : 0), (k % 2) * 0.06);
      creel.add(tuft);
    }
    torso.add(creel);

    for (const sx of [-0.23, 0.23]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.42), matWood);
      strap.position.set(sx, 0.66, -0.17);
      torso.add(strap);
    }
  } else if (cfg.backProp === 'satchel') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.36), createFlatMaterial(0x6e4326));
    bag.position.set(0.45, 0.18, -0.06);
    bag.rotation.z = -0.1;
    bag.castShadow = true;
    torso.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.38), matBrass);
    flap.position.set(0.46, 0.3, -0.06);
    torso.add(flap);
  }

  // ---- Handheld Props (Glowing Festival Lantern, Woven Basket, or Walking Staff) ----
  // Strictly zero PointLights for performance; lanterns use emissive bulbs + subtle shared glow sprite.
  let lanternPivot = null;
  let lanternHalo = null;
  let basketPivot = null;
  const propArm = cfg.propHand === 'left' ? leftArm : rightArm;
  const propSide = cfg.propHand === 'left' ? -1 : 1;

  if (cfg.handProp === 'handLantern') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 5), matWood);
    rod.rotation.x = Math.PI * 0.5;
    rod.position.set(0, -0.68, 0.18);
    propArm.add(rod);

    lanternPivot = new THREE.Group();
    lanternPivot.position.set(0, -0.68, 0.38);
    propArm.add(lanternPivot);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.17, 5), createFlatMaterial(0x2f2520));
    cap.position.y = -0.14;
    lanternPivot.add(cap);

    const bulb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.21, 0),
      createFlatMaterial(0xfff1be, { emissive: PALETTE.lanternGlow, emissiveIntensity: 1.55, roughness: 0.25 })
    );
    bulb.position.y = -0.33;
    lanternPivot.add(bulb);

    const tex = sharedGlowTex || createGlowTexture();
    lanternHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color: 0xffcc62,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lanternHalo.position.y = -0.33;
    lanternHalo.scale.set(0.85, 0.85, 1);
    lanternPivot.add(lanternHalo);
  } else if (cfg.handProp === 'basket') {
    basketPivot = new THREE.Group();
    basketPivot.position.set(propSide * 0.08, -0.68, 0.08);
    propArm.add(basketPivot);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.19, 0.32, 7), matWicker);
    body.position.y = -0.22;
    body.castShadow = true;
    basketPivot.add(body);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 5, 10, Math.PI), matWood);
    handle.position.y = -0.05;
    basketPivot.add(handle);

    const itemColors =
      cfg.basketKind === 'flowers'
        ? [0xffcf59, 0xf27d52, 0xfff0c2, 0xe89568]
        : [0xd94e36, 0xf0b543, 0x7da348, 0xe87b3c];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const item = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), createFlatMaterial(itemColors[k]));
      item.position.set(Math.cos(a) * 0.11, -0.04 + (k % 2) * 0.04, Math.sin(a) * 0.11);
      basketPivot.add(item);
    }
  } else if (cfg.handProp === 'walkingStick') {
    const stick = new THREE.Group();
    stick.position.set(propSide * 0.04, -0.68, 0.06);
    stick.rotation.x = 0.14;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 1.82, 5), matWood);
    shaft.position.y = -0.22;
    shaft.castShadow = true;
    stick.add(shaft);
    const knob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), matBrass);
    knob.position.y = 0.7;
    stick.add(knob);
    propArm.add(stick);
  }

  return {
    root,
    bodyRoot,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfSegments,
    lanternPivot,
    lanternHalo,
    basketPivot,
    handProp: cfg.handProp || null,
    propHand: cfg.propHand || 'right',
    role: cfg.role || 'townsfolk',
    walkPhase: 0,
    lookBlend: 0,
  };
}

// Procedural walk-cycle & expressive idle animation for villager NPCs (with periodic glance toward nearby player)
export function animateVillager(villager, dt, time, state = {}) {
  const {
    speed = 0,
    maxSpeed = 2.6,
    phase = 0,
    mode = 'walk',
    walkPhaseOverride = null,
    lookTargetPos = null,
  } = state;

  const {
    root,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfSegments,
    lanternPivot,
    lanternHalo,
    basketPivot,
    handProp,
    propHand,
  } = villager;

  const isWalking = mode === 'walk' && speed > 0.15;
  const speedNorm = isWalking ? Math.min(1.25, speed / Math.max(0.5, maxSpeed)) : 0;

  // Compute occasional friendly head glance toward nearby courier/player
  let targetLookYaw = 0;
  let targetLookPitch = 0;
  let wantsGlance = false;
  if (lookTargetPos) {
    const dx = lookTargetPos.x - root.position.x;
    const dz = lookTargetPos.z - root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.2 && dist < 19) {
      const worldBearing = Math.atan2(dx, dz);
      const relYaw = normalizeAngleDelta(worldBearing - root.rotation.y);
      const glanceWave = Math.sin(time * 0.52 + phase * 1.3);
      if (Math.abs(relYaw) < 1.9 && glanceWave > -0.15) {
        wantsGlance = true;
        targetLookYaw = THREE.MathUtils.clamp(relYaw, -0.68, 0.68);
        targetLookPitch = THREE.MathUtils.clamp(((lookTargetPos.y + 1.5) - (root.position.y + 1.8)) / Math.max(4, dist), -0.18, 0.16);
      }
    }
  }
  const blendStep = Math.min(1, dt * 3.2);
  villager.lookBlend = THREE.MathUtils.lerp(villager.lookBlend || 0, wantsGlance ? 1 : 0, blendStep);

  if (isWalking) {
    if (walkPhaseOverride !== null) {
      villager.walkPhase = walkPhaseOverride;
    } else {
      villager.walkPhase += dt * (5.4 + speedNorm * 4.4);
    }
    const ph = villager.walkPhase;
    const swing = Math.sin(ph) * (0.5 + speedNorm * 0.34);

    // Opposite-phase striding legs & swinging arms
    leftLeg.rotation.set(swing, 0, 0);
    rightLeg.rotation.set(-swing, 0, 0);

    let leftArmX = -swing * 0.86;
    let rightArmX = swing * 0.86;
    let leftArmZ = -0.11;
    let rightArmZ = 0.11;

    // Adapt prop-carrying arm so lanterns, baskets, and staffs stay naturally posed
    if (handProp === 'handLantern') {
      if (propHand === 'left') {
        leftArmX = -0.52 + swing * 0.18;
        leftArmZ = -0.16;
      } else {
        rightArmX = -0.52 - swing * 0.18;
        rightArmZ = 0.16;
      }
    } else if (handProp === 'basket') {
      if (propHand === 'left') {
        leftArmX = -0.26 - swing * 0.24;
        leftArmZ = -0.18;
      } else {
        rightArmX = -0.26 + swing * 0.24;
        rightArmZ = 0.18;
      }
    } else if (handProp === 'walkingStick') {
      rightArmX = -0.24 + swing * 0.46;
      rightArmZ = 0.13;
    }

    leftArm.rotation.set(leftArmX, 0, leftArmZ);
    rightArm.rotation.set(rightArmX, 0, rightArmZ);

    // Natural stride bounce, slight forward lean, shoulder counter-twist & gentle weight roll
    torso.position.y = 1.05 + Math.abs(Math.cos(ph)) * 0.088 * speedNorm;
    torso.scale.set(1, 1, 1);
    torso.rotation.set(
      0.095 * speedNorm,
      Math.sin(ph) * 0.082 * speedNorm,
      Math.sin(ph) * 0.042 * speedNorm
    );

    const idleYaw = Math.sin(time * 0.9 + phase) * 0.2;
    const idlePitch = Math.sin(time * 2.1 + phase) * 0.045;
    headGroup.rotation.set(
      THREE.MathUtils.lerp(idlePitch, -targetLookPitch, villager.lookBlend * 0.65),
      THREE.MathUtils.lerp(idleYaw, targetLookYaw, villager.lookBlend * 0.72),
      -Math.sin(ph) * 0.025 * speedNorm
    );
  } else {
    // Expressive idle: rhythmic chest breathing, relaxed stance, gestures & occasional glance at courier
    const breath = Math.sin(time * 2.1 + phase);
    const gesture = Math.sin(time * 1.35 + phase * 1.7);

    leftLeg.rotation.set(0.07, 0, -0.03);
    rightLeg.rotation.set(-0.07, 0, 0.03);

    let leftArmX = breath * 0.06 - Math.max(0, gesture) * 0.22;
    let rightArmX = -breath * 0.06 - Math.max(0, -gesture) * 0.22;
    let leftArmZ = -0.12 - breath * 0.015;
    let rightArmZ = 0.12 + breath * 0.015;

    if (handProp === 'handLantern') {
      if (propHand === 'left') {
        leftArmX = -0.56 + breath * 0.05;
        leftArmZ = -0.16;
      } else {
        rightArmX = -0.56 + breath * 0.05;
        rightArmZ = 0.16;
      }
    } else if (handProp === 'basket') {
      if (propHand === 'left') {
        leftArmX = -0.3 + breath * 0.04;
        leftArmZ = -0.18;
      } else {
        rightArmX = -0.3 + breath * 0.04;
        rightArmZ = 0.18;
      }
    } else if (handProp === 'walkingStick') {
      rightArmX = -0.28 + breath * 0.03;
      rightArmZ = 0.14;
    }

    leftArm.rotation.set(leftArmX, 0, leftArmZ);
    rightArm.rotation.set(rightArmX, 0, rightArmZ);

    torso.position.y = 1.05 + breath * 0.036;
    torso.scale.set(1 + breath * 0.012, 1 + breath * 0.016, 1 + breath * 0.012);
    torso.rotation.set(breath * 0.02, Math.sin(time * 0.7 + phase) * 0.08, 0);

    // Friendly ambient head scan blended smoothly with glances toward nearby player
    const scanYaw = Math.sin(time * 0.85 + phase) * 0.34;
    const scanPitch = Math.sin(time * 1.5 + phase) * 0.065;
    headGroup.rotation.set(
      THREE.MathUtils.lerp(scanPitch, -targetLookPitch, villager.lookBlend * 0.85),
      THREE.MathUtils.lerp(scanYaw, targetLookYaw, villager.lookBlend * 0.88),
      Math.cos(time * 1.1 + phase) * 0.035
    );
  }

  // Keep handheld basket upright and handheld lantern swaying gently under gravity
  const activeArm = propHand === 'left' ? leftArm : rightArm;
  if (lanternPivot) {
    lanternPivot.rotation.x = -activeArm.rotation.x + Math.sin(time * 3.8 + phase) * (0.08 + speedNorm * 0.12);
    lanternPivot.rotation.z = -activeArm.rotation.z + Math.cos(time * 3.2 + phase) * (0.06 + speedNorm * 0.09);
    if (lanternHalo) {
      const hs = 0.82 + Math.sin(time * 4.6 + phase) * 0.08;
      lanternHalo.scale.set(hs, hs, 1);
    }
  }
  if (basketPivot) {
    basketPivot.rotation.x = -activeArm.rotation.x * 0.85;
    basketPivot.rotation.z = -activeArm.rotation.z * 0.85;
  }

  // Gentle breeze flutter on villager scarves
  if (scarfSegments.length > 0) {
    const windAmp = 0.16 + speedNorm * 0.22;
    const windFreq = 3.8 + speedNorm * 5.0;
    for (let i = 0; i < scarfSegments.length; i++) {
      const seg = scarfSegments[i];
      const baseLift = i === 0 ? -0.4 + speedNorm * 0.32 : 0.05 * speedNorm;
      seg.rotation.x = baseLift + Math.sin(time * windFreq - i * 1.1 + phase) * windAmp;
      seg.rotation.y = Math.cos(time * (windFreq * 0.72) - i * 0.8 + phase) * (windAmp * 0.65);
    }
  }
}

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

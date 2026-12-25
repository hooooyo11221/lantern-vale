// Low-poly Lantern Courier model on the shared humanoid rig, with procedural walk/run/mount animation
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { createGlowTexture } from './glow.js';
export function createFlatMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}
export function shadeHexColor(hex, lightnessDelta = -0.08, satDelta = 0.02) {
  return new THREE.Color(hex).offsetHSL(0, satDelta, lightnessDelta).getHex();
}
export function normalizeAngleDelta(angle) {
  let diff = (angle + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}
export function attachHumanoidFace(headGroup, { skinColor, hairColor = 0x4b3322, browColor = null, showBackHair = false }) {
  const matSkin = createFlatMaterial(skinColor);
  const matSkinShade = createFlatMaterial(shadeHexColor(skinColor, -0.075, 0.04));
  const matEye = createFlatMaterial(0x211815, { roughness: 0.34 });
  const matGlint = createFlatMaterial(0xfff5e0, { roughness: 0.25, emissive: 0xffe8bf, emissiveIntensity: 0.3 });
  const matBrow = createFlatMaterial(browColor ?? hairColor ?? 0x463022);
  const matCheek = createFlatMaterial(0xe3947a, { roughness: 0.88 });
  const matMouth = createFlatMaterial(0x8e4f3f, { roughness: 0.86 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.138, 0.17, 6), matSkinShade);
  neck.position.y = 0.05;
  headGroup.add(neck);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.31, 0), matSkin);
  head.position.y = 0.24;
  head.scale.set(0.96, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.085), matSkinShade);
    ear.position.set(side * 0.285, 0.235, -0.01);
    headGroup.add(ear);
  }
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
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.092, 0.082), matSkinShade);
  nose.position.set(0, 0.215, 0.278);
  nose.rotation.x = -0.18;
  headGroup.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.024, 0.04), matMouth);
  mouth.position.set(0, 0.138, 0.258);
  headGroup.add(mouth);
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
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.05;
  torso.add(headGroup);
  attachHumanoidFace(headGroup, { skinColor, hairColor, browColor, showBackHair });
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
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.09), matBrass);
  buckle.position.set(0, 0.2, 0.41);
  torso.add(buckle);
  for (const by of [0.44, 0.64]) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), matBrass);
    btn.position.set(0, by, 0.37);
    torso.add(btn);
  }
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
      leftLeg.rotation.set(0.55, 0, 0);
      rightLeg.rotation.set(-0.45, 0, 0);
      leftArm.rotation.set(-0.85, 0, -0.28);
      rightArm.rotation.set(-0.55, 0, 0.28);
      torso.rotation.set(0.12, 0, 0);
      headGroup.rotation.set(-0.08, 0, 0);
    } else if (speed > 0.35) {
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
    const inv = 1 / Math.sqrt(Math.max(0.6, squash));
    bodyRoot.scale.set(inv, squash, inv);
    const windAmp = 0.18 + speedNorm * 0.34;
    const windFreq = 4.2 + speedNorm * 7.5;
    for (let i = 0; i < scarfSegments.length; i++) {
      const seg = scarfSegments[i];
      const baseLift = i === 0 ? -0.45 + speedNorm * 0.48 : 0.06 * speedNorm;
      seg.rotation.x = baseLift + Math.sin(time * windFreq - i * 1.1) * windAmp;
      seg.rotation.y = Math.cos(time * (windFreq * 0.7) - i * 0.9) * (windAmp * 0.7) - turnRate * 0.15;
    }
    lanternPivot.rotation.x = -0.18 * speedNorm + Math.sin(time * 4.5) * (0.08 + speedNorm * 0.16);
    lanternPivot.rotation.z = Math.cos(time * 3.8) * (0.06 + speedNorm * 0.12) - turnRate * 0.14;
    const baseHalo = goldenLantern ? 1.55 : 0.92;
    const haloScale = baseHalo + Math.sin(time * 5.0) * (goldenLantern ? 0.16 : 0.08);
    lanternHalo.scale.set(haloScale, haloScale, 1);
  }
  return { root, bodyRoot, lanternLight, setGoldenLantern, updateAnimation };
}

// Villager NPC models, dialogue lines, crowd spawning, patrol/festival/day-night home schedule & walk animation
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { createGlowTexture } from './glow.js';
import { getTerrainHeight } from './terrain.js';
import { createFlatMaterial, shadeHexColor, normalizeAngleDelta, createHumanoidRig } from './characters.js';

export const VILLAGER_DIALOGUE_LINES = {
  stallkeeper: {
    speaker: 'Lantern Keeper Mara',
    line: 'Your lantern glows so warmly! Climb to Suncrest Overlook west of the square for the finest valley view.',
  },
  baker: {
    speaker: 'Baker Thomas',
    line: 'What a radiant festival lantern! Whispering Falls to the north and Harbour Pier to the south are well worth exploring.',
  },
};

export const VILLAGER_PRESETS = [
  { role: 'stallkeeper', tunicColor: 0xc95238, sleeveColor: 0xebd9be, cuffColor: 0x7a482c, beltColor: 0x623c24, pantsColor: 0x364657, bootColor: 0x32231b, skinColor: 0xf2c8a0, hairColor: 0x4e3526, headwear: 'merchantCap', hatColor: 0x5c3c28, accentColor: 0xf4e6cc, torsoLayer: 'apron', handProp: 'basket', propHand: 'left', basketKind: 'fruit', scale: 0.98 },
  { role: 'lanternBearer', tunicColor: 0x357a8e, cuffColor: 0xeba434, beltColor: 0xe8b64e, pantsColor: 0x544532, bootColor: 0x2f221a, skinColor: 0xebb98e, hairColor: 0x473021, headwear: 'strawHat', hatColor: 0xe8c066, bandColor: 0xd24b36, scarfColor: 0xeba434, accentColor: 0xf2e2c2, torsoLayer: 'halfApron', handProp: 'handLantern', propHand: 'right', scale: 1.0 },
  { role: 'elder', tunicColor: 0x854363, cuffColor: 0xe8cca0, beltColor: 0xe4b554, pantsColor: 0x3a434e, bootColor: 0x2d221c, skinColor: 0xf0c79e, hairColor: 0xded4c6, browColor: 0xbcb1a4, headwear: 'knitCap', hatColor: 0x3c5c4a, accentColor: 0xe8cca0, torsoLayer: 'shawl', handProp: 'walkingStick', propHand: 'right', scale: 0.96 },
  { role: 'weaver', tunicColor: 0xdc9332, cuffColor: 0xcc4936, beltColor: 0x6b4128, pantsColor: 0x334d5c, bootColor: 0x32241c, skinColor: 0xe5b284, hairColor: 0x452d1f, headwear: 'headscarf', hatColor: 0xcc4936, accentColor: 0xf5ead4, torsoLayer: 'apron', handProp: 'basket', propHand: 'right', basketKind: 'flowers', scale: 0.95 },
  { role: 'baker', tunicColor: 0xf0e1c4, cuffColor: 0xb84636, beltColor: 0xe8b854, pantsColor: 0x5c3f2e, bootColor: 0x33241c, skinColor: 0xf4cfa8, hairColor: 0x5e3c24, headwear: 'headscarf', hatColor: 0x4c7c52, accentColor: 0xb84636, torsoLayer: 'apron', handProp: 'basket', propHand: 'left', basketKind: 'fruit', scale: 0.96 },
  { role: 'harvester', tunicColor: 0x578442, sleeveColor: 0x6a9652, cuffColor: 0xe8d5b0, beltColor: 0x623d25, pantsColor: 0x663e2c, bootColor: 0x30221a, skinColor: 0xeab98c, hairColor: 0x4d3320, headwear: 'strawHat', hatColor: 0xeac46a, bandColor: 0x356e7a, accentColor: 0xe8d5b0, torsoLayer: 'halfApron', backProp: 'backBasket', scale: 0.99 },
  { role: 'fisher', tunicColor: 0x3b6e8c, cuffColor: 0xe6b54c, beltColor: 0x5e3c25, pantsColor: 0x7a5c38, bootColor: 0x2b221d, skinColor: 0xdea97e, hairColor: 0x3f2b1e, headwear: 'brimmedHat', hatColor: 0x4a3a30, bandColor: 0xe6b54c, scarfColor: 0xe0593e, handProp: 'handLantern', propHand: 'left', scale: 1.0 },
  { role: 'artisan', tunicColor: 0xc45e32, cuffColor: 0xefe1c6, beltColor: 0xe3b454, pantsColor: 0x344354, bootColor: 0x2f221a, skinColor: 0xf1c69c, hairColor: 0x5a3e28, headwear: 'knitCap', hatColor: 0x39686e, accentColor: 0x634028, torsoLayer: 'vest', backProp: 'satchel', scale: 0.97 },
];

// ---- Villager Model Builder ----
export function createVillagerModel(presetOrIndex = 0, sharedGlowTex = null) {
  const cfg = typeof presetOrIndex === 'number'
    ? VILLAGER_PRESETS[presetOrIndex % VILLAGER_PRESETS.length]
    : { ...VILLAGER_PRESETS[0], ...presetOrIndex };
  const rig = createHumanoidRig({
    name: `villager_${cfg.role || 'townsfolk'}`,
    tunicColor: cfg.tunicColor, sleeveColor: cfg.sleeveColor ?? null, cuffColor: cfg.cuffColor ?? cfg.beltColor,
    beltColor: cfg.beltColor, pantsColor: cfg.pantsColor, bootColor: cfg.bootColor, skinColor: cfg.skinColor,
    hairColor: cfg.hairColor ?? 0x4c3324, browColor: cfg.browColor ?? null, showBackHair: cfg.headwear !== 'headscarf',
    beltTopRadius: 0.425, beltBottomRadius: 0.445, scale: cfg.scale ?? 0.97,
  });
  const { root, bodyRoot, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg } = rig;
  const matBrass = createFlatMaterial(0xe8b954, { metalness: 0.35, roughness: 0.45 });
  const matWood = createFlatMaterial(0x5d3d26, { roughness: 0.9 });
  const matWicker = createFlatMaterial(0xc89656, { roughness: 0.9 });
  const add = (p, geo, mat, pos, rot, cast = false) => {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (cast) m.castShadow = true;
    p.add(m);
    return m;
  };
  add(torso, new THREE.BoxGeometry(0.15, 0.14, 0.09), matBrass, [0, 0.2, 0.43]);

  // Headwear
  const matHat = createFlatMaterial(cfg.hatColor ?? 0x5c3e29);
  if (cfg.headwear === 'strawHat') {
    add(headGroup, new THREE.CylinderGeometry(0.64, 0.68, 0.07, 9), matHat, [0, 0.45, 0], [-0.06, 0, 0], true);
    add(headGroup, new THREE.CylinderGeometry(0.29, 0.36, 0.28, 8), matHat, [0, 0.59, -0.01], [-0.05, 0, 0], true);
    add(headGroup, new THREE.CylinderGeometry(0.35, 0.37, 0.09, 8), createFlatMaterial(cfg.bandColor ?? 0xc84c38), [0, 0.5, 0]);
  } else if (cfg.headwear === 'brimmedHat') {
    add(headGroup, new THREE.CylinderGeometry(0.54, 0.58, 0.07, 8), matHat, [0, 0.45, 0], [-0.07, 0, 0.06], true);
    add(headGroup, new THREE.CylinderGeometry(0.25, 0.35, 0.36, 7), matHat, [0, 0.63, -0.01], [-0.07, 0, 0.05], true);
    add(headGroup, new THREE.CylinderGeometry(0.34, 0.36, 0.09, 7), createFlatMaterial(cfg.bandColor ?? 0xd85c42), [0, 0.51, 0]);
  } else if (cfg.headwear === 'merchantCap') {
    add(headGroup, new THREE.CylinderGeometry(0.39, 0.32, 0.2, 8), matHat, [0, 0.49, -0.02], [-0.12, 0, 0], true);
    add(headGroup, new THREE.BoxGeometry(0.36, 0.06, 0.22), matHat, [0, 0.42, 0.29], [0.14, 0, 0]);
  } else if (cfg.headwear === 'knitCap') {
    add(headGroup, new THREE.CylinderGeometry(0.34, 0.35, 0.14, 8), matHat, [0, 0.44, -0.01], [-0.08, 0, 0], true);
    const dome = add(headGroup, new THREE.DodecahedronGeometry(0.3, 0), matHat, [0, 0.57, -0.04], null, true);
    dome.scale.set(1.0, 0.9, 1.06);
    add(headGroup, new THREE.DodecahedronGeometry(0.1, 0), createFlatMaterial(cfg.accentColor ?? 0xe8c796), [0, 0.81, -0.09]);
  } else if (cfg.headwear === 'headscarf') {
    add(headGroup, new THREE.BoxGeometry(0.36, 0.08, 0.12), createFlatMaterial(cfg.hairColor ?? 0x4c3324), [0, 0.39, 0.21]);
    add(headGroup, new THREE.SphereGeometry(0.355, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), matHat, [0, 0.27, -0.03], [-0.24, 0, 0], true);
    add(headGroup, new THREE.CylinderGeometry(0.33, 0.39, 0.34, 7), matHat, [0, 0.16, -0.08], null, true);
    for (const side of [-1, 1]) add(headGroup, new THREE.BoxGeometry(0.12, 0.28, 0.08), matHat, [side * 0.09, 0.02, -0.34], [0.28, 0, side * 0.24]);
  }

  // Torso Clothing Layers
  const matAccent = createFlatMaterial(cfg.accentColor ?? 0xf2e4cc);
  if (cfg.torsoLayer === 'apron') {
    add(torso, new THREE.BoxGeometry(0.42, 0.44, 0.08), matAccent, [0, 0.56, 0.36], [-0.14, 0, 0], true);
    add(torso, new THREE.BoxGeometry(0.56, 0.54, 0.1), matAccent, [0, 0.05, 0.43], [-0.12, 0, 0], true);
    add(torso, new THREE.BoxGeometry(0.24, 0.12, 0.14), matAccent, [0, 0.2, -0.43]);
  } else if (cfg.torsoLayer === 'halfApron') {
    add(torso, new THREE.BoxGeometry(0.54, 0.46, 0.1), matAccent, [0, 0.04, 0.43], [-0.1, 0, 0], true);
    add(torso, new THREE.BoxGeometry(0.24, 0.16, 0.06), createFlatMaterial(shadeHexColor(cfg.accentColor ?? 0xf2e4cc, -0.07)), [0, 0.03, 0.48]);
  } else if (cfg.torsoLayer === 'shawl') {
    add(torso, new THREE.CylinderGeometry(0.35, 0.55, 0.38, 7), matAccent, [0, 0.77, 0], null, true);
    add(torso, new THREE.OctahedronGeometry(0.09, 0), matBrass, [0, 0.8, 0.42]);
  } else if (cfg.torsoLayer === 'vest') {
    add(torso, new THREE.CylinderGeometry(0.345, 0.435, 0.64, 7), matAccent, [0, 0.56, 0], null, true);
    add(torso, new THREE.BoxGeometry(0.16, 0.62, 0.09), createFlatMaterial(0xefe1c6), [0, 0.56, 0.37], [-0.13, 0, 0]);
  }

  // Optional Scarf
  const scarfSegments = [];
  if (cfg.scarfColor) {
    const matScarf = createFlatMaterial(cfg.scarfColor);
    add(torso, new THREE.CylinderGeometry(0.34, 0.37, 0.17, 7), matScarf, [0, 0.94, 0]);
    let parent = torso;
    for (let i = 0; i < 2; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.set(i === 0 ? 0.09 : 0, i === 0 ? 0.9 : -0.02, i === 0 ? -0.32 : -0.3);
      add(segPivot, new THREE.BoxGeometry(0.22 - i * 0.03, 0.065, 0.32), matScarf, [0, 0, -0.16], null, true);
      parent.add(segPivot);
      scarfSegments.push(segPivot);
      parent = segPivot;
    }
  }

  // Back & Hip Props
  if (cfg.backProp === 'backBasket') {
    const creel = new THREE.Group();
    creel.position.set(0, 0.56, -0.48);
    creel.rotation.x = -0.08;
    add(creel, new THREE.CylinderGeometry(0.33, 0.23, 0.68, 7), matWicker, null, null, true);
    add(creel, new THREE.CylinderGeometry(0.35, 0.34, 0.08, 7), matWood, [0, 0.32, 0]);
    const matGrain = createFlatMaterial(0xe6be5a), matProduce = createFlatMaterial(0xd96838);
    for (let k = 0; k < 3; k++) add(creel, new THREE.DodecahedronGeometry(0.14, 0), k === 1 ? matProduce : matGrain, [(k - 1) * 0.14, 0.42 + (k === 1 ? 0.04 : 0), (k % 2) * 0.06]);
    torso.add(creel);
    for (const sx of [-0.23, 0.23]) add(torso, new THREE.BoxGeometry(0.07, 0.56, 0.42), matWood, [sx, 0.66, -0.17]);
  } else if (cfg.backProp === 'satchel') {
    add(torso, new THREE.BoxGeometry(0.24, 0.36, 0.36), createFlatMaterial(0x6e4326), [0.45, 0.18, -0.06], [0, 0, -0.1], true);
    add(torso, new THREE.BoxGeometry(0.26, 0.12, 0.38), matBrass, [0.46, 0.3, -0.06]);
  }

  // Handheld Props
  let lanternPivot = null, lanternHalo = null, basketPivot = null;
  const propArm = cfg.propHand === 'left' ? leftArm : rightArm;
  const propSide = cfg.propHand === 'left' ? -1 : 1;
  if (cfg.handProp === 'handLantern') {
    add(propArm, new THREE.CylinderGeometry(0.03, 0.03, 0.44, 5), matWood, [0, -0.68, 0.18], [Math.PI * 0.5, 0, 0]);
    lanternPivot = new THREE.Group();
    lanternPivot.position.set(0, -0.68, 0.38);
    propArm.add(lanternPivot);
    add(lanternPivot, new THREE.ConeGeometry(0.22, 0.17, 5), createFlatMaterial(0x2f2520), [0, -0.14, 0]);
    add(lanternPivot, new THREE.OctahedronGeometry(0.21, 0), createFlatMaterial(0xfff1be, { emissive: PALETTE.lanternGlow, emissiveIntensity: 1.55, roughness: 0.25 }), [0, -0.33, 0]);
    lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sharedGlowTex || createGlowTexture(), color: 0xffcc62, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }));
    lanternHalo.position.y = -0.33;
    lanternHalo.scale.set(0.85, 0.85, 1);
    lanternPivot.add(lanternHalo);
  } else if (cfg.handProp === 'basket') {
    basketPivot = new THREE.Group();
    basketPivot.position.set(propSide * 0.08, -0.68, 0.08);
    propArm.add(basketPivot);
    add(basketPivot, new THREE.CylinderGeometry(0.27, 0.19, 0.32, 7), matWicker, [0, -0.22, 0], null, true);
    add(basketPivot, new THREE.TorusGeometry(0.2, 0.032, 5, 10, Math.PI), matWood, [0, -0.05, 0]);
    const itemColors = cfg.basketKind === 'flowers' ? [0xffcf59, 0xf27d52, 0xfff0c2, 0xe89568] : [0xd94e36, 0xf0b543, 0x7da348, 0xe87b3c];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      add(basketPivot, new THREE.DodecahedronGeometry(0.095, 0), createFlatMaterial(itemColors[k]), [Math.cos(a) * 0.11, -0.04 + (k % 2) * 0.04, Math.sin(a) * 0.11]);
    }
  } else if (cfg.handProp === 'walkingStick') {
    const stick = new THREE.Group();
    stick.position.set(propSide * 0.04, -0.68, 0.06);
    stick.rotation.x = 0.14;
    add(stick, new THREE.CylinderGeometry(0.042, 0.035, 1.82, 5), matWood, [0, -0.22, 0], null, true);
    add(stick, new THREE.DodecahedronGeometry(0.085, 0), matBrass, [0, 0.7, 0]);
    propArm.add(stick);
  }

  return {
    root, bodyRoot, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg,
    scarfSegments, lanternPivot, lanternHalo, basketPivot,
    handProp: cfg.handProp || null, propHand: cfg.propHand || 'right', role: cfg.role || 'townsfolk',
    walkPhase: 0, lookBlend: 0,
  };
}

// ---- Villager Walk-Cycle & Idle Animation ----
export function animateVillager(villager, dt, time, state = {}) {
  const { speed = 0, maxSpeed = 2.6, phase = 0, mode = 'walk', walkPhaseOverride = null, lookTargetPos = null } = state;
  const { root, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, scarfSegments, lanternPivot, lanternHalo, basketPivot, handProp, propHand } = villager;
  const isWalking = mode === 'walk' && speed > 0.15;
  const speedNorm = isWalking ? Math.min(1.25, speed / Math.max(0.5, maxSpeed)) : 0;

  let targetLookYaw = 0, targetLookPitch = 0, wantsGlance = false;
  if (lookTargetPos) {
    const dx = lookTargetPos.x - root.position.x, dz = lookTargetPos.z - root.position.z, dist = Math.hypot(dx, dz);
    if (dist > 1.2 && dist < 19) {
      const relYaw = normalizeAngleDelta(Math.atan2(dx, dz) - root.rotation.y);
      if (Math.abs(relYaw) < 1.9 && Math.sin(time * 0.52 + phase * 1.3) > -0.15) {
        wantsGlance = true;
        targetLookYaw = THREE.MathUtils.clamp(relYaw, -0.68, 0.68);
        targetLookPitch = THREE.MathUtils.clamp(((lookTargetPos.y + 1.5) - (root.position.y + 1.8)) / Math.max(4, dist), -0.18, 0.16);
      }
    }
  }
  villager.lookBlend = THREE.MathUtils.lerp(villager.lookBlend || 0, wantsGlance ? 1 : 0, Math.min(1, dt * 3.2));

  if (isWalking) {
    villager.walkPhase = walkPhaseOverride !== null ? walkPhaseOverride : villager.walkPhase + dt * (5.4 + speedNorm * 4.4);
    const ph = villager.walkPhase, swing = Math.sin(ph) * (0.5 + speedNorm * 0.34);
    leftLeg.rotation.set(swing, 0, 0);
    rightLeg.rotation.set(-swing, 0, 0);
    let lx = -swing * 0.86, rx = swing * 0.86, lz = -0.11, rz = 0.11;
    if (handProp === 'handLantern') {
      if (propHand === 'left') { lx = -0.52 + swing * 0.18; lz = -0.16; } else { rx = -0.52 - swing * 0.18; rz = 0.16; }
    } else if (handProp === 'basket') {
      if (propHand === 'left') { lx = -0.26 - swing * 0.24; lz = -0.18; } else { rx = -0.26 + swing * 0.24; rz = 0.18; }
    } else if (handProp === 'walkingStick') { rx = -0.24 + swing * 0.46; rz = 0.13; }
    leftArm.rotation.set(lx, 0, lz);
    rightArm.rotation.set(rx, 0, rz);
    torso.position.y = 1.05 + Math.abs(Math.cos(ph)) * 0.088 * speedNorm;
    torso.scale.set(1, 1, 1);
    torso.rotation.set(0.095 * speedNorm, Math.sin(ph) * 0.082 * speedNorm, Math.sin(ph) * 0.042 * speedNorm);
    headGroup.rotation.set(
      THREE.MathUtils.lerp(Math.sin(time * 2.1 + phase) * 0.045, -targetLookPitch, villager.lookBlend * 0.65),
      THREE.MathUtils.lerp(Math.sin(time * 0.9 + phase) * 0.2, targetLookYaw, villager.lookBlend * 0.72),
      -Math.sin(ph) * 0.025 * speedNorm
    );
  } else {
    const breath = Math.sin(time * 2.1 + phase), gesture = Math.sin(time * 1.35 + phase * 1.7);
    leftLeg.rotation.set(0.07, 0, -0.03);
    rightLeg.rotation.set(-0.07, 0, 0.03);
    let lx = breath * 0.06 - Math.max(0, gesture) * 0.22, rx = -breath * 0.06 - Math.max(0, -gesture) * 0.22;
    let lz = -0.12 - breath * 0.015, rz = 0.12 + breath * 0.015;
    if (handProp === 'handLantern') {
      if (propHand === 'left') { lx = -0.56 + breath * 0.05; lz = -0.16; } else { rx = -0.56 + breath * 0.05; rz = 0.16; }
    } else if (handProp === 'basket') {
      if (propHand === 'left') { lx = -0.3 + breath * 0.04; lz = -0.18; } else { rx = -0.3 + breath * 0.04; rz = 0.18; }
    } else if (handProp === 'walkingStick') { rx = -0.28 + breath * 0.03; rz = 0.14; }
    leftArm.rotation.set(lx, 0, lz);
    rightArm.rotation.set(rx, 0, rz);
    torso.position.y = 1.05 + breath * 0.036;
    torso.scale.set(1 + breath * 0.012, 1 + breath * 0.016, 1 + breath * 0.012);
    torso.rotation.set(breath * 0.02, Math.sin(time * 0.7 + phase) * 0.08, 0);
    headGroup.rotation.set(
      THREE.MathUtils.lerp(Math.sin(time * 1.5 + phase) * 0.065, -targetLookPitch, villager.lookBlend * 0.85),
      THREE.MathUtils.lerp(Math.sin(time * 0.85 + phase) * 0.34, targetLookYaw, villager.lookBlend * 0.88),
      Math.cos(time * 1.1 + phase) * 0.035
    );
  }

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
  if (scarfSegments.length > 0) {
    const windAmp = 0.16 + speedNorm * 0.22, windFreq = 3.8 + speedNorm * 5.0;
    for (let i = 0; i < scarfSegments.length; i++) {
      const seg = scarfSegments[i];
      seg.rotation.x = (i === 0 ? -0.4 + speedNorm * 0.32 : 0.05 * speedNorm) + Math.sin(time * windFreq - i * 1.1 + phase) * windAmp;
      seg.rotation.y = Math.cos(time * (windFreq * 0.72) - i * 0.8 + phase) * (windAmp * 0.65);
    }
  }
}

// ---- Village Crowd Manager & Day/Night Villager Schedule ----
export function createVillageCrowd(parentGroup, { vx, vy, vz, houseLayout, glowTex }) {
  const villagerPlans = [
    [0, 'idle', vx - 6.6, vz + 6.8, 0, 0, 0, 0.12, 0.4, true, null],
    [1, 'walk', vx - 3.2, vz + 7.4, 1.9, 4.23, 0.62, 0, 1.15, false, null],
    [2, 'walk', vx - 7.2, vz + 1.2, 1.9, 4.4, 0.52, 0, 2.35, true, null],
    [3, 'walk', vx + 3.8, vz - 0.4, 1.8, 3.22, -0.66, 0, 0.85, true, null],
    [4, 'idle', vx + 8.2, vz + 5.8, 0, 0, 0, -0.78, 2.1, true, null],
    [5, 'walk', vx - 0.5, vz - 6.6, 2.5, 4.1, 0.58, 0, 3.9, true, [vx - 19, vz + 21]],
    [6, 'walk', vx + 8.2, vz - 3.5, 2.0, 3.1, -0.6, 0, 5.0, false, null],
    [7, 'walk', vx - 10.5, vz - 4.0, 2.2, 1.4, 0.55, 0, 4.3, true, [vx + 17, vz + 17]],
  ];
  const festivalSpots = [[-100.6, 48.2], [-92.8, 48.8], [-90.0, 46.2], [-98.8, 44.2], [-87.4, 48.0]];
  let festivalGatherMode = false, schedulePhase = 'dusk', scheduleActive = false, nightPresetFrozen = false;

  const npcs = villagerPlans.map(([preset, mode, cx, cz, radius, baseAngle, speed, facingYaw, phase, goesIndoors, daySpot], idx) => {
    const model = createVillagerModel(preset, glowTex);
    model.walkPhase = phase;
    const [hx, hz, hrot, , hd] = houseLayout[idx];
    const dDist = hd * 0.5 + (goesIndoors ? 1.15 : 2.35);
    model.root.position.set(cx, getTerrainHeight(cx, cz), cz);
    parentGroup.add(model.root);
    return {
      model, role: model.role, dialogue: VILLAGER_DIALOGUE_LINES[model.role] || null,
      festivalSpot: festivalSpots[idx] || null,
      homeSpot: { x: hx + Math.sin(hrot) * dDist, z: hz + Math.cos(hrot) * dDist, yaw: hrot },
      daySpot, goesIndoors, mode, cx, cz, radius, baseAngle, speed, facingYaw, phase,
    };
  });

  function setFestivalGatherMode(enabled) {
    festivalGatherMode = !!enabled;
    nightPresetFrozen = false;
    if (festivalGatherMode) {
      for (const n of npcs) n.model.root.visible = true;
    }
  }
  function setVillagerSchedule(phaseName) {
    scheduleActive = true;
    schedulePhase = phaseName;
    nightPresetFrozen = false;
  }
  function setNightVillagePreset() {
    festivalGatherMode = false;
    scheduleActive = true;
    schedulePhase = 'night';
    nightPresetFrozen = true;
    const poses = [
      [0, -108.5, 33.8, -0.95, 1], [1, -106.0, 45.2, -1.45, 1], [2, -105.5, 54.0, -2.05, 1],
      [3, -84.0, 54.5, 1.55, 1], [4, 0, 0, 0, -1], [5, 0, 0, 0, -1], [6, -77.5, 36.8, 1.25, 0], [7, 0, 0, 0, -1],
    ];
    for (const [idx, x, z, yaw, st] of poses) {
      const n = npcs[idx];
      n.model.root.visible = st >= 0;
      if (st >= 0) {
        n.model.root.position.set(x, getTerrainHeight(x, z), z);
        n.model.root.rotation.y = yaw;
        animateVillager(n.model, 0.016, 2.2, { mode: st ? 'walk' : 'idle', speed: st ? 2.1 : 0, maxSpeed: 2.2, phase: n.phase, walkPhaseOverride: st ? 1.1 + idx * 0.9 : null });
      }
    }
  }
  function findNearestTalkableNpc(playerPos, maxDist = 5.5) {
    if (!playerPos) return null;
    let best = null;
    for (const n of npcs) {
      if (!n.dialogue || !n.model.root.visible) continue;
      const pos = n.model.root.position;
      const dist = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
      if (dist <= maxDist && (!best || dist < best.dist)) best = { id: n.role, speaker: n.dialogue.speaker, line: n.dialogue.line, dist };
    }
    return best;
  }
  const walkToTarget = (n, tx, tz, dt, time, playerPos, stopDist = 0.85) => {
    const pos = n.model.root.position, dx = tx - pos.x, dz = tz - pos.z, dist = Math.hypot(dx, dz);
    if (dist > stopDist) {
      const step = Math.min(dist, 2.6 * dt);
      pos.x += (dx / dist) * step;
      pos.z += (dz / dist) * step;
      pos.y = getTerrainHeight(pos.x, pos.z);
      n.model.root.rotation.y = Math.atan2(dx, dz);
      animateVillager(n.model, dt, time, { mode: 'walk', speed: 2.4, maxSpeed: 2.4, phase: n.phase, lookTargetPos: playerPos });
      return false;
    }
    return true;
  };
  function update(time, dt, playerPos = null) {
    if (nightPresetFrozen) return;
    for (const n of npcs) {
      if (festivalGatherMode && n.festivalSpot) {
        n.model.root.visible = true;
        const [fxSpot, fzSpot] = n.festivalSpot;
        n.model.root.position.set(fxSpot, getTerrainHeight(fxSpot, fzSpot), fzSpot);
        n.model.root.rotation.y = Math.atan2(vx - fxSpot, vz - 3.5 - fzSpot) + Math.sin(time * 0.65 + n.phase) * 0.08;
        animateVillager(n.model, dt, time, { mode: 'idle', speed: 0, phase: n.phase, lookTargetPos: new THREE.Vector3(vx + 6, vy + 12, vz - 24) });
      } else if (scheduleActive && schedulePhase === 'night') {
        if (walkToTarget(n, n.homeSpot.x, n.homeSpot.z, dt, time, playerPos, 1.0)) {
          if (n.goesIndoors) n.model.root.visible = false;
          else {
            n.model.root.visible = true;
            n.model.root.rotation.y = n.homeSpot.yaw + Math.sin(time * 0.45 + n.phase) * 0.16;
            animateVillager(n.model, dt, time, { mode: 'idle', speed: 0, phase: n.phase, lookTargetPos: playerPos });
          }
        } else n.model.root.visible = true;
      } else {
        n.model.root.visible = true;
        const [ax, az] = (scheduleActive && schedulePhase === 'day' && n.daySpot) ? n.daySpot : [n.cx, n.cz];
        const angle = n.baseAngle + n.speed * time;
        const gx = n.mode === 'walk' && n.radius > 0 ? ax + Math.cos(angle) * n.radius : ax;
        const gz = n.mode === 'walk' && n.radius > 0 ? az + Math.sin(angle) * n.radius : az;
        if (scheduleActive && Math.hypot(n.model.root.position.x - gx, n.model.root.position.z - gz) > 2.2) {
          walkToTarget(n, gx, gz, dt, time, playerPos, 0.9);
        } else if (n.mode === 'walk' && n.radius > 0) {
          n.model.root.position.set(gx, getTerrainHeight(gx, gz), gz);
          n.model.root.rotation.y = Math.atan2(-Math.sin(angle) * n.speed, Math.cos(angle) * n.speed);
          animateVillager(n.model, dt, time, { mode: 'walk', speed: Math.abs(n.speed) * n.radius, maxSpeed: 2.2, phase: n.phase, lookTargetPos: playerPos });
        } else {
          n.model.root.position.set(gx, getTerrainHeight(gx, gz), gz);
          n.model.root.rotation.y = n.facingYaw + Math.sin(time * 0.55 + n.phase) * 0.14;
          animateVillager(n.model, dt, time, { mode: 'idle', speed: 0, phase: n.phase, lookTargetPos: playerPos });
        }
      }
    }
  }
  return { npcs, setFestivalGatherMode, setVillagerSchedule, setNightVillagePreset, findNearestTalkableNpc, update };
}

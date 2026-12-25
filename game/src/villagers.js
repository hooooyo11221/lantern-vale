// Villager NPC models on the shared humanoid rig: presets, hats, aprons, baskets, lanterns & patrol animation
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { createGlowTexture } from './glow.js';
import { createFlatMaterial, shadeHexColor, normalizeAngleDelta, createHumanoidRig } from './characters.js';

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

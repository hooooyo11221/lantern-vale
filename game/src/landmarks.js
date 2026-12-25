// All seven landmarks plus animated details, chimney smoke, NPC villagers, and wildlife
import * as THREE from 'three';
import { BRIDGE_SPEC, LANDMARK_BY_ID, PALETTE, WATER_LEVEL } from './config.js';
import { createRng } from './random.js';
import { getBridgeDeckHeight, getTerrainHeight } from './terrain.js';
import { createGlowTexture } from './nature.js';
import { animateVillager, createVillagerModel } from './characters.js';

// One-line villager dialogue lines for Lantern Village square (praising the lantern + hinting at scenic viewpoints)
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

function createStandardMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.86,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? true,
    side: opts.side ?? THREE.FrontSide,
  });
}

export function createLandmarks(scene) {
  const rng = createRng(77123);
  const group = new THREE.Group();
  group.name = 'landmarks';
  const glowTex = createGlowTexture();
  const animated = [];

  // Shared materials
  const matWallCream = createStandardMaterial(PALETTE.wallCream);
  const matWallWarm = createStandardMaterial(PALETTE.wallWarm);
  const matTimber = createStandardMaterial(PALETTE.timberDark, { roughness: 0.9 });
  const matTimberLight = createStandardMaterial(0x9a6d45, { roughness: 0.88 });
  const matStone = createStandardMaterial(PALETTE.stoneWarm, { roughness: 0.92 });
  const matStoneDark = createStandardMaterial(PALETTE.stoneDark, { roughness: 0.94 });
  const matRoofRed = createStandardMaterial(PALETTE.roofTerracotta, { roughness: 0.8 });
  const matRoofSlate = createStandardMaterial(PALETTE.roofSlate, { roughness: 0.82 });
  const matRoofOchre = createStandardMaterial(PALETTE.roofOchre, { roughness: 0.82 });
  const matWindowGlow = createStandardMaterial(0xffe69c, { emissive: 0xffb842, emissiveIntensity: 1.55, roughness: 0.25 });
  const matGold = createStandardMaterial(PALETTE.goldAccent, { roughness: 0.38, metalness: 0.45 });
  const matShrineRed = createStandardMaterial(PALETTE.shrineRed, { roughness: 0.65 });
  const matShrineDark = createStandardMaterial(PALETTE.shrineDark, { roughness: 0.78 });
  const matBarnRed = createStandardMaterial(PALETTE.barnRed, { roughness: 0.8 });
  const matWhite = createStandardMaterial(0xf5ede0, { roughness: 0.82 });
  const matIron = createStandardMaterial(0x323038, { roughness: 0.65, metalness: 0.45 });
  const matLanternBulb = createStandardMaterial(0xffe9a4, { emissive: 0xffba42, emissiveIntensity: 1.55, roughness: 0.25 });
  // Soft warm translucent hearth smoke (avoids dark grey polygonal silhouettes against the sunset sky)
  const matSmoke = createStandardMaterial(0xf9eadb, {
    emissive: 0xe3bd9d,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    roughness: 1.0,
  });
  const matLeafBox = createStandardMaterial(0x528044, { roughness: 0.9 });
  const matFlowerWarm = createStandardMaterial(0xf28d4b, { roughness: 0.75 });
  const matFlowerGold = createStandardMaterial(0xffd25a, { roughness: 0.75 });
  const matTerraPot = createStandardMaterial(0xb9623b, { roughness: 0.82 });

  // Reusable architectural helper: glowing mullioned 4-pane window with timber frame & optional flower box
  function addMullionedWindow(parent, x, y, z, rotY, w = 1.2, h = 1.3, hasFlowerBox = false) {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.14), matTimber);
    winGroup.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), matWindowGlow);
    winGroup.add(glass);

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, h + 0.04, 0.22), matTimber);
    winGroup.add(vBar);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, 0.22), matTimber);
    winGroup.add(hBar);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.14, 0.3), matStoneDark);
    sill.position.set(0, -h * 0.5 - 0.11, 0.08);
    winGroup.add(sill);

    if (hasFlowerBox) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.24, 0.28), matTimberLight);
      box.position.set(0, -h * 0.5 - 0.22, 0.18);
      winGroup.add(box);
      const foliage = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.22), matLeafBox);
      foliage.position.set(0, -h * 0.5 - 0.07, 0.18);
      winGroup.add(foliage);
      for (let b = -1; b <= 1; b++) {
        const bloom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.09, 0),
          b === 0 ? matFlowerGold : matFlowerWarm
        );
        bloom.position.set(b * (w * 0.28), -h * 0.5 + 0.03, 0.22);
        winGroup.add(bloom);
      }
    }
    parent.add(winGroup);
  }

  const lanternGlowSprites = [];
  function addLanternGlow(parent, x, y, z, scale = 1.7, opacity = 0.34) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc960,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    parent.add(sp);
    lanternGlowSprites.push({ sp, baseScale: scale, baseOpacity: opacity });
    return sp;
  }

  // =========================================================================
  // 1. LANTERN VILLAGE (-95, 45)
  // =========================================================================
  const villageGroup = new THREE.Group();
  villageGroup.name = 'lanternVillage';
  const vx = LANDMARK_BY_ID.village.x;
  const vz = LANDMARK_BY_ID.village.z;
  const vy = getTerrainHeight(vx, vz);

  const roofMats = [matRoofRed, matRoofSlate, matRoofOchre];
  const smokeParticles = [];

  function buildCottage(x, z, rotY, w, d, h, roofMat, hasChimney = true, signKind = null) {
    const c = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    c.position.set(x, gy, z);
    c.rotation.y = rotY;

    // Deep stone plinth so buildings sit flush even on slopes
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 2.4, d + 0.5), matStoneDark);
    plinth.position.y = -0.6;
    plinth.receiveShadow = true;
    c.add(plinth);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rng() > 0.45 ? matWallCream : matWallWarm);
    wall.position.y = h * 0.5 + 0.4;
    wall.castShadow = true;
    wall.receiveShadow = true;
    c.add(wall);

    // Half-timbered corner beams & horizontal mid-fascia band
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, h + 0.1, 0.32), matTimber);
        beam.position.set(sx * (w * 0.5 + 0.02), h * 0.5 + 0.4, sz * (d * 0.5 + 0.02));
        c.add(beam);
      }
    }
    const eaveFascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.46, 0.24, d + 0.46), matTimber);
    eaveFascia.position.y = h + 0.42;
    c.add(eaveFascia);

    // Pitched roof with subtle ridge crest
    const roofH = Math.min(w, d) * 0.56 + 1.0;
    const roofGeo = new THREE.ConeGeometry(Math.hypot(w, d) * 0.56, roofH, 4);
    roofGeo.rotateY(Math.PI * 0.25);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + 0.4 + roofH * 0.5 - 0.15;
    roof.scale.set(w / Math.min(w, d) * 0.88, 1, d / Math.min(w, d) * 0.88);
    roof.castShadow = true;
    roof.receiveShadow = true;
    c.add(roof);

    // Framed doorway, stone step, brass handle & small timber porch canopy
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.65), matStone);
    doorStep.position.set(0, 0.48, d * 0.5 + 0.25);
    c.add(doorStep);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.48, 0.16), matTimber);
    doorFrame.position.set(0, 1.64, d * 0.5 + 0.04);
    c.add(doorFrame);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.26, 0.2), matTimberLight);
    door.position.set(0, 1.56, d * 0.5 + 0.06);
    c.add(door);

    const knob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), matGold);
    knob.position.set(0.42, 1.52, d * 0.5 + 0.2);
    c.add(knob);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.95), roofMat);
    canopy.position.set(0, 2.98, d * 0.5 + 0.42);
    canopy.rotation.x = 0.24;
    canopy.castShadow = true;
    c.add(canopy);

    // Warm 4-pane mullioned windows with flower boxes on front facade
    addMullionedWindow(c, -w * 0.28, h * 0.63, d * 0.5 + 0.04, 0, 1.15, 1.22, true);
    addMullionedWindow(c, w * 0.28, h * 0.63, d * 0.5 + 0.04, 0, 1.15, 1.22, true);
    addMullionedWindow(c, 0, h * 0.63, -d * 0.5 - 0.04, 0, 1.12, 1.18, false);
    addMullionedWindow(c, w * 0.5 + 0.04, h * 0.63, 0, Math.PI * 0.5, 1.12, 1.18, false);
    addMullionedWindow(c, -w * 0.5 - 0.04, h * 0.63, 0, Math.PI * 0.5, 1.12, 1.18, false);

    // Warm porch lantern with iron bracket beside door
    const porchArm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.08), matIron);
    porchArm.position.set(1.05, 2.95, d * 0.5 + 0.22);
    porchArm.rotation.y = Math.PI * 0.5;
    c.add(porchArm);
    const porchCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 5), matIron);
    porchCap.position.set(1.05, 2.86, d * 0.5 + 0.36);
    c.add(porchCap);
    const porchBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matLanternBulb);
    porchBulb.position.set(1.05, 2.62, d * 0.5 + 0.36);
    c.add(porchBulb);

    // Optional hanging geometric wooden shop sign (pure low-poly shapes, no text textures)
    if (signKind) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.05), matIron);
      bracket.position.set(-1.35, 3.15, d * 0.5 + 0.52);
      c.add(bracket);
      const board = new THREE.Mesh(
        signKind === 'shield' ? new THREE.CylinderGeometry(0.36, 0.24, 0.1, 6) : new THREE.BoxGeometry(0.7, 0.54, 0.09),
        matTimberLight
      );
      if (signKind === 'shield') board.rotation.x = Math.PI * 0.5;
      board.position.set(-1.35, 2.75, d * 0.5 + 0.82);
      c.add(board);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), matGold);
      emblem.position.set(-1.35, 2.75, d * 0.5 + 0.88);
      c.add(emblem);
    }

    if (hasChimney) {
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.95), matStone);
      chim.position.set(w * 0.25, h + roofH * 0.62, -d * 0.18);
      chim.castShadow = true;
      c.add(chim);

      const chimCrown = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 1.18), matStoneDark);
      chimCrown.position.set(w * 0.25, h + roofH * 0.62 + 1.32, -d * 0.18);
      c.add(chimCrown);

      // Soft warm hearth smoke wisps rising gently from chimney top
      const topWorld = new THREE.Vector3(w * 0.25, h + roofH * 0.62 + 1.5, -d * 0.18);
      topWorld.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      topWorld.add(c.position);
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), matSmoke);
        villageGroup.add(puff);
        smokeParticles.push({
          mesh: puff,
          origin: topWorld.clone(),
          offset: s * 0.25 + rng() * 0.1,
          speed: 0.14 + rng() * 0.04,
        });
      }
    }

    villageGroup.add(c);
  }

  // Twelve cottages framing the village streets & market square
  const houseLayout = [
    [-116, 26, 0.55, 8.2, 6.4, 4.6, 0, true, 'shield'],
    [-124, 42, 1.35, 7.6, 6.0, 4.2, 1, true, null],
    [-118, 60, 2.15, 8.8, 6.8, 4.8, 2, true, 'plaque'],
    [-100, 74, 2.95, 8.0, 6.2, 4.4, 0, false, null],
    [-78, 72, -2.55, 7.8, 6.5, 4.5, 1, true, null],
    [-66, 56, -1.75, 8.4, 6.4, 4.6, 0, true, 'shield'],
    [-68, 34, -1.10, 7.4, 5.8, 4.1, 2, false, 'plaque'],
    [-76, 17, -0.45, 8.6, 6.6, 5.0, 0, true, null],
    [-114, 12, 0.35, 7.5, 6.0, 4.3, 1, false, null],
    [-132, 54, 1.15, 7.2, 5.6, 4.0, 2, true, null],
    [-86, 86, 3.05, 7.8, 6.0, 4.2, 0, false, null],
    [-60, 42, -1.45, 7.4, 5.8, 4.3, 1, true, null],
  ];
  for (const [hx, hz, rot, w, d, h, rm, chim, signKind] of houseLayout) {
    buildCottage(hx, hz, rot, w, d, h, roofMats[rm], chim, signKind);
  }

  // Village Clock Tower on the north edge of the square (tiered stonework, pilasters, mullioned lancet & detailed dials)
  const tower = new THREE.Group();
  const tx = vx - 2;
  const tz = vz - 22;
  tower.position.set(tx, getTerrainHeight(tx, tz), tz);

  const tPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.0, 7.6), matStoneDark);
  tPlinth.position.y = 0.6;
  tPlinth.receiveShadow = true;
  tower.add(tPlinth);

  const tBase = new THREE.Mesh(new THREE.BoxGeometry(6.6, 14.5, 6.6), matStone);
  tBase.position.y = 7.0;
  tBase.castShadow = true;
  tBase.receiveShadow = true;
  tower.add(tBase);

  // Corner stone quoins / pilasters & decorative horizontal stone string-courses
  for (const cx of [-3.25, 3.25]) {
    for (const cz of [-3.25, 3.25]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.55, 14.2, 0.55), matStoneDark);
      pilaster.position.set(cx, 7.1, cz);
      tower.add(pilaster);
    }
  }
  for (const cy of [6.4, 13.8]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(7.15, 0.55, 7.15), matStoneDark);
    band.position.y = cy;
    tower.add(band);
  }

  // Arched front tower doorway + warm mullioned lancet window facing village square (+Z)
  const tDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.6, 0.3), matStoneDark);
  tDoorFrame.position.set(0, 2.2, 3.28);
  tower.add(tDoorFrame);
  const tDoor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.1, 0.36), matTimber);
  tDoor.position.set(0, 2.0, 3.3);
  tower.add(tDoor);
  addMullionedWindow(tower, 0, 9.8, 3.32, 0, 1.15, 2.25, false);

  const tUpper = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.5, 5.6), matWallCream);
  tUpper.position.y = 16.5;
  tUpper.castShadow = true;
  tower.add(tUpper);

  const belfryCornice = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.45, 6.5), matTimber);
  belfryCornice.position.y = 19.35;
  tower.add(belfryCornice);

  // Glowing clock faces on all 4 sides with bronze bezels, cardinal ticks & minute/hour hands
  const faceGeo = new THREE.CylinderGeometry(1.75, 1.75, 0.24, 14);
  faceGeo.rotateX(Math.PI * 0.5);
  const bezelGeo = new THREE.TorusGeometry(1.82, 0.14, 6, 16);
  const handGeo = new THREE.BoxGeometry(0.14, 1.18, 0.24);
  const hourHandGeo = new THREE.BoxGeometry(0.18, 0.78, 0.22);
  const clockHands = [];
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group();
    side.position.y = 16.7;
    side.rotation.y = (i * Math.PI) / 2;
    const dial = new THREE.Mesh(faceGeo, matWindowGlow);
    dial.position.z = 2.85;
    side.add(dial);
    const bezel = new THREE.Mesh(bezelGeo, matIron);
    bezel.position.z = 2.94;
    side.add(bezel);
    for (let t = 0; t < 4; t++) {
      const a = (t * Math.PI) / 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), matIron);
      tick.position.set(Math.sin(a) * 1.44, Math.cos(a) * 1.44, 2.98);
      tick.rotation.z = -a;
      side.add(tick);
    }
    const hourHand = new THREE.Mesh(hourHandGeo, matIron);
    hourHand.position.set(0.24, 0.22, 3.0);
    hourHand.rotation.z = -0.85;
    side.add(hourHand);
    const hand = new THREE.Mesh(handGeo, matIron);
    hand.position.set(0, 0.35, 3.03);
    side.add(hand);
    clockHands.push(hand);
    tower.add(side);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.6, 7.8, 4), matRoofSlate);
  spire.position.y = 23.0;
  spire.rotation.y = Math.PI * 0.25;
  spire.castShadow = true;
  tower.add(spire);

  const spireFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), matLanternBulb);
  spireFinial.position.y = 27.3;
  tower.add(spireFinial);
  addLanternGlow(tower, 0, 27.3, 0, 2.8, 0.36);
  villageGroup.add(tower);

  // Market square central stone pedestal crowned by a warm Festival Lantern Brazier Monument
  const monument = new THREE.Group();
  monument.position.set(vx, vy, vz);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 1.15, 8), matStone);
  ped.position.y = 0.58;
  ped.receiveShadow = true;
  ped.castShadow = true;
  monument.add(ped);
  const pedRim = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.85, 0.22, 8), matStoneDark);
  pedRim.position.y = 1.18;
  monument.add(pedRim);
  const monCol = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.55, 8), matStone);
  monCol.position.y = 1.98;
  monCol.castShadow = true;
  monument.add(monCol);
  const monBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.52, 0.38, 8), matGold);
  monBowl.position.y = 2.86;
  monument.add(monBowl);
  const monBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), matLanternBulb);
  monBulb.position.y = 3.38;
  monument.add(monBulb);
  const monRoof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.56, 8), matIron);
  monRoof.position.y = 4.02;
  monument.add(monRoof);
  const monFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), matGold);
  monFinial.position.y = 4.4;
  monument.add(monFinial);
  addLanternGlow(monument, 0, 3.38, 0, 2.6, 0.38);

  // Warm festival square PointLight centered on the Lantern Monument (activated during night festival finale)
  const villageFestivalLight = new THREE.PointLight(0xffb952, 0, 48, 1.35);
  villageFestivalLight.position.set(0, 4.6, 0);
  monument.add(villageFestivalLight);

  // Four low flower planters hugging the square pedestal
  for (let p = 0; p < 4; p++) {
    const a = (p * Math.PI) / 2 + Math.PI * 0.25;
    const px = Math.cos(a) * 2.05;
    const pz = Math.sin(a) * 2.05;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.42, 6), matTerraPot);
    pot.position.set(px, 1.48, pz);
    monument.add(pot);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), matLeafBox);
    bush.position.set(px, 1.78, pz);
    monument.add(bush);
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), p % 2 === 0 ? matFlowerGold : matFlowerWarm);
    fl.position.set(px, 2.02, pz);
    monument.add(fl);
  }
  villageGroup.add(monument);

  // Market stalls with striped awning trim, wooden wares, fruit baskets, jars & hanging stall lanterns
  const stallColors = [0xc94a38, 0xe0a136, 0x3b7a8a];
  const stallSpots = [
    [vx - 11, vz + 8, 0.5],
    [vx + 11, vz + 9, -0.5],
    [vx + 12, vz - 7, -2.2],
  ];
  const matWicker = createStandardMaterial(0xc89656, { roughness: 0.9 });
  const matFruitRed = createStandardMaterial(0xd84c35);
  const matFruitGold = createStandardMaterial(0xf0bc48);
  const matClothBolt = createStandardMaterial(0x4a8294);
  for (let i = 0; i < stallSpots.length; i++) {
    const [sx, sz, sr] = stallSpots[i];
    const st = new THREE.Group();
    st.position.set(sx, getTerrainHeight(sx, sz), sz);
    st.rotation.y = sr;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.18, 1.8), matTimber);
    counter.position.y = 0.59;
    counter.castShadow = true;
    counter.receiveShadow = true;
    st.add(counter);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.14, 1.98), matTimberLight);
    counterTop.position.y = 1.22;
    st.add(counterTop);
    for (const px of [-1.9, 1.9]) {
      for (const pz of [-0.72, 0.72]) {
        const postH = pz < 0 ? 3.1 : 2.68;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, postH, 0.18), matTimber);
        p.position.set(px, postH * 0.5, pz);
        p.castShadow = true;
        st.add(p);
      }
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.2, 2.55), createStandardMaterial(stallColors[i]));
    awning.position.set(0, 2.9, 0.08);
    awning.rotation.x = 0.2;
    awning.castShadow = true;
    st.add(awning);
    const valance = new THREE.Mesh(new THREE.BoxGeometry(4.66, 0.28, 0.1), matWallCream);
    valance.position.set(0, 2.54, 1.32);
    st.add(valance);

    // Goods arranged atop the market counter (fruit crates, terracotta pots, bread & cloth)
    for (let k = -1; k <= 1; k++) {
      const crate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.34, 7), matWicker);
      crate.position.set(k * 1.18, 1.44, 0.12);
      st.add(crate);
      const goodsMat = k === -1 ? matFruitRed : k === 0 ? matFruitGold : (i === 1 ? matClothBolt : matTerraPot);
      for (let g = 0; g < 3; g++) {
        const item = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), goodsMat);
        item.position.set(k * 1.18 + (g - 1) * 0.18, 1.66 + (g === 1 ? 0.08 : 0), 0.12 + (g % 2) * 0.12);
        st.add(item);
      }
    }
    // Small hanging warm lantern under front awning corner
    const stBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matLanternBulb);
    stBulb.position.set(1.65, 2.28, 1.05);
    st.add(stBulb);
    addLanternGlow(st, 1.65, 2.28, 1.05, 1.1, 0.3);

    villageGroup.add(st);
  }

  // Hanging festival lantern strings with slender support poles, elevated catenary ropes & capped lanterns
  const festStrings = [
    [[vx - 12, vy + 7.4, vz - 9], [vx + 12, vy + 7.4, vz - 9]],
    [[vx - 13, vy + 7.3, vz + 10], [vx + 13, vy + 7.3, vz + 10]],
  ];
  for (const [p1, p2] of festStrings) {
    // End timber support poles grounding each string visually
    for (const anchor of [p1, p2]) {
      const ay = getTerrainHeight(anchor[0], anchor[2]);
      const poleH = Math.max(2, anchor[1] - ay + 0.3);
      const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, poleH, 5), matTimber);
      fPole.position.set(anchor[0], ay + poleH * 0.5, anchor[2]);
      villageGroup.add(fPole);
    }

    const stringPts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const lx = p1[0] + (p2[0] - p1[0]) * t;
      const lz = p1[2] + (p2[2] - p1[2]) * t;
      const sag = Math.sin(t * Math.PI) * 0.75;
      const ly = p1[1] - sag;
      stringPts.push(new THREE.Vector3(lx, ly, lz));

      if (k >= 1 && k <= 5) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 5), matIron);
        cap.position.set(lx, ly + 0.06, lz);
        villageGroup.add(cap);
        const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.33, 0), matLanternBulb);
        lantern.position.set(lx, ly - 0.24, lz);
        villageGroup.add(lantern);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.1, 5), matIron);
        base.position.set(lx, ly - 0.56, lz);
        villageGroup.add(base);
        addLanternGlow(villageGroup, lx, ly - 0.24, lz, 1.45, 0.36);
      }
    }
    // Slender warm timber-toned catenary cord segments connecting the strung lanterns
    for (let k = 0; k < stringPts.length - 1; k++) {
      const a = stringPts[k];
      const b = stringPts[k + 1];
      const dist = a.distanceTo(b);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dist, 4), matTimber);
      cord.position.copy(a).add(b).multiplyScalar(0.5);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      villageGroup.add(cord);
    }
  }
  group.add(villageGroup);

  // =========================================================================
  // 2. STONE BRIDGE (5, -15)
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'stoneBridge';
  bridgeGroup.position.set(BRIDGE_SPEC.x, 0, BRIDGE_SPEC.z);
  bridgeGroup.rotation.y = -BRIDGE_SPEC.angle;

  const halfL = BRIDGE_SPEC.length * 0.5;
  const halfW = BRIDGE_SPEC.width * 0.5;
  const deckSegs = 18;
  const segLen = BRIDGE_SPEC.length / deckSegs;

  // Arched stone deck planks + side parapets matching getBridgeDeckHeight exactly
  for (let i = 0; i < deckSegs; i++) {
    const x0 = -halfL + i * segLen;
    const x1 = x0 + segLen;
    const xm = (x0 + x1) * 0.5;
    const u0 = x0 / halfL;
    const u1 = x1 / halfL;
    const um = xm / halfL;
    const y0 = BRIDGE_SPEC.baseY + Math.pow(Math.cos(u0 * Math.PI * 0.5), 2) * BRIDGE_SPEC.archLift;
    const y1 = BRIDGE_SPEC.baseY + Math.pow(Math.cos(u1 * Math.PI * 0.5), 2) * BRIDGE_SPEC.archLift;
    const ym = BRIDGE_SPEC.baseY + Math.pow(Math.cos(um * Math.PI * 0.5), 2) * BRIDGE_SPEC.archLift;
    const slopeAngle = Math.atan2(y1 - y0, segLen);
    const slabLen = Math.hypot(segLen, y1 - y0) + 0.12;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 1.05, BRIDGE_SPEC.width), matStone);
    slab.position.set(xm, ym - 0.52, 0);
    slab.rotation.z = slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    bridgeGroup.add(slab);

    // Side stone parapets
    for (const sz of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 1.15, 0.72), matStoneDark);
      wall.position.set(xm, ym + 0.42, sz * (halfW - 0.36));
      wall.rotation.z = slopeAngle;
      wall.castShadow = true;
      wall.receiveShadow = true;
      bridgeGroup.add(wall);
    }
  }

  // Three sturdy arched stone piers anchored into the river bed
  for (const px of [-16, 0, 16]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.2, BRIDGE_SPEC.width + 1.2), matStoneDark);
    pier.position.set(px, 1.0, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridgeGroup.add(pier);

    // Triangular cutwaters facing upstream/downstream
    for (const sz of [-1, 1]) {
      const cut = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.6, 3), matStone);
      cut.position.set(px, 0.8, sz * (halfW + 0.85));
      cut.rotation.y = sz > 0 ? 0 : Math.PI;
      bridgeGroup.add(cut);
    }
  }

  // 6 glowing wrought-iron lamp posts mounted along the bridge parapets
  const bridgeLamps = [];
  for (const lx of [-17, 0, 17]) {
    const u = lx / halfL;
    const ly = BRIDGE_SPEC.baseY + Math.pow(Math.cos(u * Math.PI * 0.5), 2) * BRIDGE_SPEC.archLift;
    for (const sz of [-1, 1]) {
      const post = new THREE.Group();
      post.position.set(lx, ly + 0.95, sz * (halfW - 0.36));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 3.6, 5), matIron);
      pole.position.y = 1.8;
      pole.castShadow = true;
      post.add(pole);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 5), matIron);
      cap.position.y = 3.9;
      post.add(cap);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), matLanternBulb);
      bulb.position.y = 3.45;
      post.add(bulb);
      const sp = addLanternGlow(post, 0, 3.45, 0, 1.7, 0.34);
      bridgeLamps.push({ sp, phase: lx * 0.3 + sz });
      bridgeGroup.add(post);
    }
  }
  group.add(bridgeGroup);

  // =========================================================================
  // 3. MEADOW FARM (95, 58)
  // =========================================================================
  const farmGroup = new THREE.Group();
  farmGroup.name = 'meadowFarm';
  const fx = LANDMARK_BY_ID.farm.x;
  const fz = LANDMARK_BY_ID.farm.z;
  const fy = getTerrainHeight(fx, fz);

  // Striped low-poly crop fields hugging the flat farm plateau + wheat tufts & harvest pumpkins
  const stripColors = [0xe4b54d, 0x966c47, 0x80a045, 0xedc660, 0x8e6643, 0x71933f];
  const matPumpkin = createStandardMaterial(0xe3722b, { roughness: 0.78 });
  const matWheat = createStandardMaterial(0xf0c95e, { roughness: 0.92 });
  for (let row = 0; row < 10; row++) {
    const rz = fz - 18 + row * 4.1;
    const stripY = getTerrainHeight(fx + 10, rz);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.36, 3.1),
      createStandardMaterial(stripColors[row % stripColors.length], { roughness: 0.95 })
    );
    strip.position.set(fx + 10, stripY + 0.08, rz);
    strip.receiveShadow = true;
    farmGroup.add(strip);

    // Deterministic harvest clusters on alternating crop strips (zero rng consumption)
    if (row % 3 === 0) {
      for (let c = -2; c <= 2; c++) {
        const sheaf = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.72, 6), matWheat);
        sheaf.position.set(fx + 10 + c * 5.2, stripY + 0.56, rz + (c % 2) * 0.45);
        sheaf.castShadow = true;
        farmGroup.add(sheaf);
      }
    } else if (row % 3 === 1) {
      for (let c = -2; c <= 2; c += 2) {
        const pumpkin = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), matPumpkin);
        pumpkin.scale.set(1.15, 0.8, 1.15);
        pumpkin.position.set(fx + 10 + c * 4.8 + 1.2, stripY + 0.5, rz);
        pumpkin.castShadow = true;
        farmGroup.add(pumpkin);
      }
    }
  }

  // Red wooden barn + white corner trim, X-braced doors, mullioned loft window, cupola & banded silo
  const barn = new THREE.Group();
  const bx = fx - 14;
  const bz = fz - 10;
  barn.position.set(bx, getTerrainHeight(bx, bz), bz);
  barn.rotation.y = 0.28;

  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(11.5, 7.0, 15.5), matBarnRed);
  barnBody.position.y = 3.5;
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  barn.add(barnBody);

  // White corner trim boards & horizontal roof eave fascia
  for (const sx of [-5.76, 5.76]) {
    for (const sz of [-7.76, 7.76]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 7.05, 0.38), matWhite);
      trim.position.set(sx, 3.52, sz);
      barn.add(trim);
    }
  }

  const barnRoofLower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 8.8, 4.4, 4), matRoofSlate);
  barnRoofLower.scale.set(0.95, 1, 1.35);
  barnRoofLower.rotation.y = Math.PI * 0.25;
  barnRoofLower.position.y = 9.0;
  barnRoofLower.castShadow = true;
  barn.add(barnRoofLower);

  // Classic rooftop slatted cupola vent
  const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.1), matWhite);
  cupolaBase.position.y = 11.15;
  cupolaBase.castShadow = true;
  barn.add(cupolaBase);
  const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.45, 4), matRoofSlate);
  cupolaRoof.rotation.y = Math.PI * 0.25;
  cupolaRoof.position.y = 12.6;
  barn.add(cupolaRoof);

  // White cross-braced double barn doors + mullioned glowing hayloft window
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.7, 0.26), matWhite);
  doorFrame.position.set(0, 2.35, 7.82);
  barn.add(doorFrame);
  const doorInner = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.15, 0.32), matBarnRed);
  doorInner.position.set(0, 2.32, 7.84);
  barn.add(doorInner);
  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.2, 0.36), matWhite);
  doorSeam.position.set(0, 2.32, 7.86);
  barn.add(doorSeam);
  for (const side of [-1, 1]) {
    for (const ang of [0.68, -0.68]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.95, 0.08), matWhite);
      brace.position.set(side * 1.0, 2.32, 8.02);
      brace.rotation.z = ang;
      barn.add(brace);
    }
  }
  addMullionedWindow(barn, 0, 5.72, 7.82, 0, 1.9, 1.55, false);

  // Side glowing barn windows
  for (const sz of [-3.5, 3.2]) {
    addMullionedWindow(barn, 5.78, 3.6, sz, Math.PI * 0.5, 1.3, 1.2, false);
  }

  // Banded cream grain silo beside the barn
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 12.2, 10), matWallCream);
  silo.position.set(7.8, 6.1, -3.5);
  silo.castShadow = true;
  barn.add(silo);
  for (const hy of [3.2, 6.6, 10.0]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.77, 0.09, 5, 16), matIron);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.set(7.8, hy, -3.5);
    barn.add(hoop);
  }
  const siloDome = new THREE.Mesh(new THREE.SphereGeometry(2.75, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), matRoofRed);
  siloDome.position.set(7.8, 12.2, -3.5);
  siloDome.castShadow = true;
  barn.add(siloDome);
  farmGroup.add(barn);
  group.add(farmGroup);

  // =========================================================================
  // 4. WINDMILL HILL (170, -10)
  // =========================================================================
  const windmillGroup = new THREE.Group();
  windmillGroup.name = 'windmillHill';
  const wx = LANDMARK_BY_ID.windmill.x;
  const wz = LANDMARK_BY_ID.windmill.z;
  const wy = getTerrainHeight(wx, wz);
  windmillGroup.position.set(wx, wy, wz);
  windmillGroup.rotation.y = -0.65; // Face sails out toward the valley & Shot 1

  const wmPlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.8, 5.2, 8), matStone);
  wmPlinth.position.y = 2.2;
  wmPlinth.castShadow = true;
  wmPlinth.receiveShadow = true;
  windmillGroup.add(wmPlinth);

  const wmDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 0.45), matTimber);
  wmDoor.position.set(0, 1.5, 6.2);
  windmillGroup.add(wmDoor);

  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.5, 13.0, 8), matWallCream);
  wmTower.position.y = 11.2;
  wmTower.castShadow = true;
  wmTower.receiveShadow = true;
  windmillGroup.add(wmTower);

  const wmDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.5, 8), matTimber);
  wmDeck.position.y = 4.9;
  windmillGroup.add(wmDeck);

  // Timber gallery railing encircling windmill deck
  const wmRailRing = new THREE.Mesh(new THREE.TorusGeometry(6.15, 0.11, 5, 16), matTimber);
  wmRailRing.rotation.x = Math.PI * 0.5;
  wmRailRing.position.y = 6.05;
  windmillGroup.add(wmRailRing);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), matTimber);
    post.position.set(Math.sin(a) * 6.15, 5.55, Math.cos(a) * 6.15);
    windmillGroup.add(post);
  }

  const wmCap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.4, 8), matRoofRed);
  wmCap.position.y = 20.1;
  wmCap.castShadow = true;
  windmillGroup.add(wmCap);

  // Warm mullioned windows on tower
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    addMullionedWindow(windmillGroup, Math.sin(a) * 4.58, 10.5, Math.cos(a) * 4.58, a, 1.05, 1.4, false);
  }

  // Rotating 4-blade canvas sails with wooden lattice crossbars
  const sailHub = new THREE.Group();
  sailHub.position.set(0, 17.5, 4.15);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 8), matTimber);
  hubCap.rotation.x = Math.PI * 0.5;
  sailHub.add(hubCap);

  const matCanvas = createStandardMaterial(0xf7ead0, { roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 11.5, 0.25), matTimber);
    spar.position.y = 5.75;
    spar.castShadow = true;
    blade.add(spar);

    const cloth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.8, 0.08), matCanvas);
    cloth.position.set(1.55, 7.1, 0.08);
    cloth.rotation.y = 0.16;
    cloth.castShadow = true;
    blade.add(cloth);

    for (const cy of [3.2, 6.0, 8.8, 11.3]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.16, 0.16), matTimber);
      slat.position.set(1.55, cy, 0.14);
      blade.add(slat);
    }
    sailHub.add(blade);
  }
  windmillGroup.add(sailHub);
  group.add(windmillGroup);

  // =========================================================================
  // 5. LIGHTHOUSE POINT (255, -110)
  // =========================================================================
  const lhGroup = new THREE.Group();
  lhGroup.name = 'lighthousePoint';
  const lhx = LANDMARK_BY_ID.lighthouse.x;
  const lhz = LANDMARK_BY_ID.lighthouse.z;
  const lhy = getTerrainHeight(lhx, lhz);
  lhGroup.position.set(lhx, lhy, lhz);

  // Rocky masonry base + alternating red/white octagonal tower bands (32u tall!)
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 4.0, 8), matStoneDark);
  lhBase.position.y = 1.6;
  lhBase.castShadow = true;
  lhBase.receiveShadow = true;
  lhGroup.add(lhBase);

  // Arched stone entry doorway facing the coastal approach road (-X / -Z)
  const lhDoor = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.8, 0.6), matTimber);
  lhDoor.position.set(-4.1, 2.0, -3.6);
  lhDoor.rotation.y = -2.3;
  lhGroup.add(lhDoor);

  const bandHeights = [5.2, 5.0, 4.8, 4.6, 4.4];
  let curY = 3.6;
  let curR = 5.0;
  for (let i = 0; i < bandHeights.length; i++) {
    const bh = bandHeights[i];
    const nextR = curR - 0.36;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(nextR, curR, bh, 8),
      i % 2 === 0 ? matWhite : matShrineRed
    );
    band.position.y = curY + bh * 0.5;
    band.castShadow = true;
    band.receiveShadow = true;
    lhGroup.add(band);

    // Framed circular portholes on white bands facing the coastal approach
    if (i === 1 || i === 3) {
      const portAngle = -2.25;
      const midR = (curR + nextR) * 0.5 + 0.04;
      const portGroup = new THREE.Group();
      portGroup.position.set(Math.sin(portAngle) * midR, curY + bh * 0.5, Math.cos(portAngle) * midR);
      portGroup.rotation.y = portAngle;
      const pFrame = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 6, 12), matIron);
      portGroup.add(pFrame);
      const pGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 10).rotateX(Math.PI * 0.5), matWindowGlow);
      portGroup.add(pGlass);
      lhGroup.add(portGroup);
    }
    curY += bh;
    curR = nextR;
  }

  // Iron gallery balcony with handrail posts & ring + mullioned glowing lantern room
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(curR + 1.15, curR + 0.8, 0.65, 8), matIron);
  gallery.position.y = curY + 0.3;
  lhGroup.add(gallery);

  const galleryRail = new THREE.Mesh(new THREE.TorusGeometry(curR + 1.0, 0.09, 5, 16), matIron);
  galleryRail.rotation.x = Math.PI * 0.5;
  galleryRail.position.y = curY + 1.45;
  lhGroup.add(galleryRail);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 5), matIron);
    post.position.set(Math.sin(a) * (curR + 1.0), curY + 1.0, Math.cos(a) * (curR + 1.0));
    lhGroup.add(post);
  }

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(curR - 0.1, curR - 0.1, 3.6, 8), matLanternBulb);
  lanternGlass.position.y = curY + 2.4;
  lhGroup.add(lanternGlass);
  // Dark iron vertical lantern-room mullions framing the golden beacon glass
  for (let m = 0; m < 4; m++) {
    const a = (m / 4) * Math.PI * 2 + 0.4;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.7, 0.16), matIron);
    mullion.position.set(Math.sin(a) * (curR - 0.05), curY + 2.4, Math.cos(a) * (curR - 0.05));
    lhGroup.add(mullion);
  }
  addLanternGlow(lhGroup, 0, curY + 2.4, 0, 5.2, 0.40);

  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(curR + 0.7, 3.8, 8), matShrineRed);
  lhRoof.position.y = curY + 6.0;
  lhRoof.castShadow = true;
  lhGroup.add(lhRoof);

  const lhSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.9, 6), matGold);
  lhSpire.position.y = curY + 8.6;
  lhGroup.add(lhSpire);
  const lhFinialBall = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), matGold);
  lhFinialBall.position.y = curY + 9.45;
  lhGroup.add(lhFinialBall);

  // Narrow, softly-fading translucent golden volumetric light beams
  const beamRig = new THREE.Group();
  beamRig.position.y = curY + 2.4;
  const beamGeo = new THREE.ConeGeometry(5.2, 68, 16, 1, true);
  beamGeo.translate(0, -34, 0);
  beamGeo.rotateX(Math.PI * 0.5);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // vUv.y = 1 near lighthouse tip, 0 at far open cone end
        float axial = pow(clamp(vUv.y, 0.0, 1.0), 1.65) * smoothstep(1.0, 0.92, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.7);
        float alpha = axial * edge * 0.16;
        gl_FragColor = vec4(1.0, 0.84, 0.48, alpha);
      }
    `,
  });
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.y = Math.PI;
  beamRig.add(beam1, beam2);
  lhGroup.add(beamRig);

  // Keeper's cottage tucked beside the lighthouse (with chimney, door, mullioned window & porch lantern)
  const keeper = new THREE.Group();
  keeper.position.set(-9.2, 0, 5.2);
  keeper.rotation.y = 0.55;
  const kBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 5.6), matWhite);
  kBody.position.y = 2.1;
  kBody.castShadow = true;
  keeper.add(kBody);
  const kRoof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 3.2, 4), matShrineRed);
  kRoof.rotation.y = Math.PI * 0.25;
  kRoof.scale.set(1.05, 1, 0.85);
  kRoof.position.y = 5.6;
  kRoof.castShadow = true;
  keeper.add(kRoof);
  const kChim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 0.85), matStone);
  kChim.position.set(-1.6, 5.8, -0.8);
  keeper.add(kChim);
  const kDoor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.15, 0.2), matTimber);
  kDoor.position.set(-1.1, 1.1, 2.84);
  keeper.add(kDoor);
  addMullionedWindow(keeper, 1.5, 2.45, 2.84, 0, 1.25, 1.25, false);
  addMullionedWindow(keeper, -3.62, 2.45, 0, Math.PI * 0.5, 1.2, 1.2, false);
  const kLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matLanternBulb);
  kLantern.position.set(-0.2, 2.35, 3.05);
  keeper.add(kLantern);
  lhGroup.add(keeper);
  group.add(lhGroup);

  // =========================================================================
  // 6. MOUNTAIN SHRINE (35, -195) — Original Valley Crest Gate & Sanctuary
  // =========================================================================
  const shrineGroup = new THREE.Group();
  shrineGroup.name = 'mountainShrine';
  const sx = LANDMARK_BY_ID.shrine.x;
  const sz = LANDMARK_BY_ID.shrine.z;
  const sy = getTerrainHeight(sx, sz);
  shrineGroup.position.set(sx, sy, sz);

  // Broad stone terrace & steps facing south down the valley toward the Stone Bridge
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 19.0, 2.2, 8), matStone);
  terrace.position.y = 0.4;
  terrace.receiveShadow = true;
  shrineGroup.add(terrace);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.45, 1.6), matStoneDark);
    step.position.set(0, 1.3 - s * 0.38, 13.5 + s * 1.45);
    step.receiveShadow = true;
    shrineGroup.add(step);
  }

  // Original Sun-Crest Valley Gate (twin stepped columns + curved upper crest beam + suspended lantern)
  const gate = new THREE.Group();
  gate.position.set(0, 1.4, 9.5);
  for (const gx of [-4.6, 4.6]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), matStoneDark);
    plinth.position.set(gx, 0.9, 0);
    gate.add(plinth);
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 10.6, 7), matShrineRed);
    colMesh.position.set(gx, 6.2, 0);
    colMesh.castShadow = true;
    gate.add(colMesh);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), matGold);
    finial.position.set(gx, 12.1, 0);
    gate.add(finial);
  }
  // Lower tie beam + upper double-winged crest beam
  const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.72, 0.72), matShrineRed);
  tieBeam.position.y = 8.4;
  tieBeam.castShadow = true;
  gate.add(tieBeam);

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.05, 1.25), matShrineDark);
  upperBeam.position.y = 11.1;
  upperBeam.castShadow = true;
  gate.add(upperBeam);

  // Winged upward-swept crest tips
  for (const dir of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.15), matShrineDark);
    wing.position.set(dir * 7.8, 11.6, 0);
    wing.rotation.z = dir * 0.36;
    gate.add(wing);
  }
  // Central golden sun emblem & hanging gate lantern
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), matGold);
  emblem.position.set(0, 9.75, 0);
  emblem.scale.set(1.2, 1.2, 0.45);
  gate.add(emblem);
  const gateBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), matLanternBulb);
  gateBulb.position.set(0, 7.2, 0);
  gate.add(gateBulb);
  addLanternGlow(gate, 0, 7.2, 0, 2.4, 0.36);
  shrineGroup.add(gate);

  // Octagonal Mountain Sanctuary Pavilion behind the gate
  const pav = new THREE.Group();
  pav.position.set(0, 1.5, -5.2);
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 1.8, 8), matStoneDark);
  pavBase.position.y = 0.9;
  pav.add(pavBase);
  const pavCore = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 5.4, 8), matWallCream);
  pavCore.position.y = 4.4;
  pavCore.castShadow = true;
  pav.add(pavCore);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.8, 6), matShrineRed);
    pCol.position.set(Math.cos(a) * 6.2, 4.6, Math.sin(a) * 6.2);
    pav.add(pCol);
  }
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(9.6, 3.6, 8), matShrineDark);
  roof1.position.y = 8.9;
  roof1.castShadow = true;
  pav.add(roof1);
  const lanternTier = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 8), matWindowGlow);
  lanternTier.position.y = 10.6;
  pav.add(lanternTier);
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.8, 8), matShrineDark);
  roof2.position.y = 13.4;
  roof2.castShadow = true;
  pav.add(roof2);
  const pavFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), matGold);
  pavFinial.position.y = 15.8;
  pav.add(pavFinial);
  addLanternGlow(pav, 0, 11.0, 0, 4.0, 0.36);
  shrineGroup.add(pav);

  // Carved stone lanterns + waving banners flanking the shrine approach
  const banners = [];
  for (const side of [-1, 1]) {
    for (const lz of [4.2, 14.5]) {
      const stL = new THREE.Group();
      stL.position.set(side * 6.8, 1.4, lz);
      const pedMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.4, 6), matStone);
      pedMesh.position.y = 1.2;
      stL.add(pedMesh);
      const fireBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.85), matLanternBulb);
      fireBox.position.y = 2.85;
      stL.add(fireBox);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.85, 6), matStoneDark);
      cap.position.y = 3.7;
      stL.add(cap);
      addLanternGlow(stL, 0, 2.85, 0, 1.5, 0.34);
      shrineGroup.add(stL);
    }

    // Tall crimson-gold waving banner pole
    const bPole = new THREE.Group();
    bPole.position.set(side * 9.8, 1.4, 7.0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 8.2, 5), matTimber);
    pole.position.y = 4.1;
    bPole.add(pole);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.16), matGold);
    cross.position.set(0, 7.9, 0);
    bPole.add(cross);
    const clothGeo = new THREE.PlaneGeometry(1.75, 4.8, 2, 6);
    clothGeo.translate(0, -2.4, 0);
    const clothMat = createStandardMaterial(side < 0 ? PALETTE.shrineRed : 0xd9922b, { side: THREE.DoubleSide });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0, 7.85, 0);
    bPole.add(cloth);
    banners.push({ mesh: cloth, basePos: clothGeo.attributes.position.array.slice(), phase: side * 1.4 });
    shrineGroup.add(bPole);
  }
  group.add(shrineGroup);

  // =========================================================================
  // 7. LANTERN HARBOUR (-55, 205)
  // =========================================================================
  const harbourGroup = new THREE.Group();
  harbourGroup.name = 'lanternHarbour';
  const hbx = LANDMARK_BY_ID.harbour.x;
  const hbz = LANDMARK_BY_ID.harbour.z;
  const hby = getTerrainHeight(hbx, hbz);

  // Wooden pier jutting SE into the southern bay
  const pier = new THREE.Group();
  pier.position.set(-46, 0, 216);
  pier.rotation.y = -0.62;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(27, 0.55, 6.6), matTimber);
  deck.position.y = 1.3;
  deck.castShadow = true;
  deck.receiveShadow = true;
  pier.add(deck);

  for (let px = -11; px <= 11; px += 5.5) {
    for (const pz of [-2.8, 2.8]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.5, 6), matTimber);
      piling.position.set(px, 0.2, pz);
      pier.add(piling);
    }
  }
  // Pier end lamp + cargo crates
  const pLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 5), matIron);
  pLampPole.position.set(12.2, 3.2, 2.5);
  pier.add(pLampPole);
  const pLampBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), matLanternBulb);
  pLampBulb.position.set(12.2, 4.8, 2.5);
  pier.add(pLampBulb);
  addLanternGlow(pier, 12.2, 4.8, 2.5, 1.8, 0.34);

  const crateMat = createStandardMaterial(0xa67647);
  for (const [cx, cy, cz, cs] of [[-5, 2.2, -1.8, 1.4], [-3.4, 2.0, -2.0, 1.0], [-4.4, 3.3, -1.9, 0.9], [4.5, 2.1, -2.0, 1.2]]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(cs, cs, cs), crateMat);
    cr.position.set(cx, cy, cz);
    cr.rotation.y = cx * 0.4;
    cr.castShadow = true;
    pier.add(cr);
  }
  harbourGroup.add(pier);

  // Harbour boathouse on shore
  const bh = new THREE.Group();
  bh.position.set(hbx - 5, hby, hbz - 4);
  bh.rotation.y = 0.7;
  const bhWall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.4, 6.4), matWallWarm);
  bhWall.position.y = 2.2;
  bhWall.castShadow = true;
  bh.add(bhWall);
  const bhRoof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3.4, 4), matRoofSlate);
  bhRoof.rotation.y = Math.PI * 0.25;
  bhRoof.position.y = 5.9;
  bhRoof.castShadow = true;
  bh.add(bhRoof);
  const bhWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 0.2), matWindowGlow);
  bhWin.position.set(0, 2.5, 3.24);
  bh.add(bhWin);
  harbourGroup.add(bh);

  // Gently bobbing low-poly sailboats moored near the pier
  const boats = [];
  const boatConfigs = [
    { x: -32, z: 224, rot: 0.45, sailCol: 0xf7ead0 },
    { x: -50, z: 232, rot: 1.25, sailCol: 0xde8d4f },
    { x: -18, z: 102, rot: -0.6, sailCol: 0xf2e2c4 }, // Boat on Mirror Lake!
  ];
  for (let i = 0; i < boatConfigs.length; i++) {
    const bc = boatConfigs[i];
    const boat = new THREE.Group();
    boat.position.set(bc.x, WATER_LEVEL + 0.15, bc.z);
    boat.rotation.y = bc.rot;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 6.2), createStandardMaterial(0x7d4c2c));
    hull.position.y = 0.25;
    hull.castShadow = true;
    boat.add(hull);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 4), createStandardMaterial(0x7d4c2c));
    prow.rotation.x = Math.PI * 0.5;
    prow.rotation.y = Math.PI * 0.25;
    prow.position.set(0, 0.35, 3.9);
    boat.add(prow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.6, 5), matTimber);
    mast.position.set(0, 3.6, 0.4);
    boat.add(mast);
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 6.6, 0.4,
      0, 1.8, 0.4,
      0, 2.2, -2.8,
    ], 3));
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, createStandardMaterial(bc.sailCol, { side: THREE.DoubleSide }));
    boat.add(sail);

    harbourGroup.add(boat);
    boats.push({ mesh: boat, phase: i * 1.9, baseRot: bc.rot });
  }
  group.add(harbourGroup);

  // =========================================================================
  // 8. LIVING DETAILS: STROLLING VILLAGERS, GRAZING SHEEP & DEER
  // =========================================================================
  // Deterministic square anchors & loops keep villagers clear of stalls/pedestal and readable in screenshots
  const villagerPlans = [
    // 0: Stallkeeper tending beside the red market stall (3/4 front facing square)
    { preset: 0, mode: 'idle', cx: vx - 6.6, cz: vz + 6.8, facingYaw: 0.12, phase: 0.4 },
    // 1: Lantern bearer strolling foreground-center in 3/4 side-front stride with straw hat, scarf & glowing lantern
    { preset: 1, mode: 'walk', cx: vx - 3.2, cz: vz + 7.4, radius: 1.9, baseAngle: 4.23, speed: 0.62, phase: 1.15 },
    // 2: Village elder strolling west of central pedestal in 3/4 stride with shawl & walking staff
    { preset: 2, mode: 'walk', cx: vx - 7.2, cz: vz + 1.2, radius: 1.9, baseAngle: 4.4, speed: 0.52, phase: 2.35 },
    // 3: Festival weaver strolling east of pedestal in crisp side-profile stride with apron, headscarf & flower basket
    { preset: 3, mode: 'walk', cx: vx + 3.8, cz: vz - 0.4, radius: 1.8, baseAngle: 3.22, speed: -0.66, phase: 0.85 },
    // 4: Town baker tending beside the golden market stall (3/4 front facing square)
    { preset: 4, mode: 'idle', cx: vx + 8.2, cz: vz + 5.8, facingYaw: -0.78, phase: 2.1 },
    // 5: Harvester strolling north of pedestal with wide straw hat & woven back basket
    { preset: 5, mode: 'walk', cx: vx - 0.5, cz: vz - 6.6, radius: 2.5, baseAngle: 4.1, speed: 0.58, phase: 3.9 },
    // 6: Harbour fisher strolling near teal stall in side-profile stride with brimmed hat, coral scarf & handheld lantern
    { preset: 6, mode: 'walk', cx: vx + 8.2, cz: vz - 3.5, radius: 2.0, baseAngle: 3.1, speed: -0.6, phase: 5.0 },
    // 7: Artisan strolling along the west lane with wool cap, leather vest & satchel
    { preset: 7, mode: 'walk', cx: vx - 10.5, cz: vz - 4.0, radius: 2.2, baseAngle: 1.4, speed: 0.55, phase: 4.3 },
  ];

  // Preserve RNG stream offset before sheep/deer so farm pasture composition stays identical
  for (let i = 0; i < 48; i++) rng();

  // Festival finale gathering spots around the glowing central Lantern Monument (facing monument & fireworks)
  const festivalSpots = [
    { x: -100.6, z: 48.2 }, // 0: stallkeeper (left-foreground)
    { x: -92.8, z: 48.8 },  // 1: lanternBearer with glowing hand lantern (right-foreground)
    { x: -90.0, z: 46.2 },  // 2: elder with shawl & staff (right-midground)
    { x: -98.8, z: 44.2 },  // 3: weaver with kerchief & flower basket (left-midground)
    { x: -87.4, z: 48.0 },  // 4: baker (far-right edge)
  ];
  let festivalGatherMode = false;

  const npcs = villagerPlans.map((plan, idx) => {
    const model = createVillagerModel(plan.preset, glowTex);
    model.walkPhase = plan.phase;
    group.add(model.root);
    const dialogue = VILLAGER_DIALOGUE_LINES[model.role] || null;
    return {
      model,
      role: model.role,
      dialogue,
      festivalSpot: festivalSpots[idx] || null,
      mode: plan.mode,
      cx: plan.cx,
      cz: plan.cz,
      radius: plan.radius ?? 0,
      baseAngle: plan.baseAngle ?? 0,
      speed: plan.speed ?? 0,
      facingYaw: plan.facingYaw ?? 0,
      phase: plan.phase,
    };
  });

  function findNearestTalkableNpc(playerPos, maxDist = 5.5) {
    if (!playerPos) return null;
    let best = null;
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (!n.dialogue) continue;
      const pos = n.model.root.position;
      const dist = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
      if (dist <= maxDist && (!best || dist < best.dist)) {
        best = {
          id: n.role,
          speaker: n.dialogue.speaker,
          line: n.dialogue.line,
          dist,
        };
      }
    }
    return best;
  }

  function setNightMode(enabled) {
    const isNight = !!enabled;
    villageFestivalLight.intensity = isNight ? 4.4 : 0;
    matWindowGlow.emissiveIntensity = isNight ? 2.4 : 1.55;
    matLanternBulb.emissiveIntensity = isNight ? 2.5 : 1.55;
    for (let i = 0; i < lanternGlowSprites.length; i++) {
      const item = lanternGlowSprites[i];
      item.sp.material.opacity = isNight ? Math.min(0.68, item.baseOpacity * 1.75) : item.baseOpacity;
      const s = isNight ? item.baseScale * 1.32 : item.baseScale;
      item.sp.scale.set(s, s, 1);
    }
  }

  function setFestivalGatherMode(enabled) {
    festivalGatherMode = !!enabled;
  }

  // Grazing sheep around Meadow Farm & village meadow (with ears, fluffy tail & warm eye highlights)
  const animals = [];
  const woolMat = createStandardMaterial(0xf7f1e5, { roughness: 0.94 });
  const darkFaceMat = createStandardMaterial(0x3a322d);
  const sheepEyeMat = createStandardMaterial(0xf7ead6, { roughness: 0.4 });
  for (let i = 0; i < 10; i++) {
    const sheep = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), woolMat);
    torso.scale.set(0.85, 0.8, 1.25);
    torso.position.y = 0.85;
    torso.castShadow = true;
    sheep.add(torso);
    const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), woolMat);
    tail.position.set(0, 0.9, -0.92);
    sheep.add(tail);
    const head = new THREE.Group();
    head.position.set(0, 0.92, 0.88);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.55), darkFaceMat);
    head.add(skull);
    const crownWool = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), woolMat);
    crownWool.position.set(0, 0.22, -0.05);
    head.add(crownWool);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), darkFaceMat);
      ear.position.set(side * 0.26, 0.08, -0.04);
      ear.rotation.z = -side * 0.42;
      head.add(ear);
      const eyeDot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.05), sheepEyeMat);
      eyeDot.position.set(side * 0.15, 0.06, 0.27);
      head.add(eyeDot);
    }
    sheep.add(head);
    for (const lx of [-0.32, 0.32]) {
      for (const lz of [-0.4, 0.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), darkFaceMat);
        leg.position.set(lx, 0.28, lz);
        sheep.add(leg);
      }
    }
    const base = i < 7 ? { x: fx - 6, z: fz + 18 } : { x: vx - 28, z: vz + 24 };
    const sx0 = base.x + (rng() - 0.5) * 26;
    const sz0 = base.z + (rng() - 0.5) * 18;
    group.add(sheep);
    animals.push({
      mesh: sheep,
      head,
      cx: sx0,
      cz: sz0,
      radius: 2.2 + rng() * 3.5,
      angle: rng() * Math.PI * 2,
      speed: 0.12 + rng() * 0.1,
      phase: rng() * Math.PI * 2,
      baseHeadY: 0.92,
    });
  }

  // Slender forest deer near Mirror Lake & pine glades
  const deerMat = createStandardMaterial(0xb27a49);
  const deerSpots = [
    [-44, 88], [-50, 95], [-38, 102],
    [130, -82], [138, -90], [66, -110],
  ];
  for (let i = 0; i < deerSpots.length; i++) {
    const deer = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 1.6), deerMat);
    body.position.y = 1.25;
    body.castShadow = true;
    deer.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.35), deerMat);
    neck.position.set(0, 1.78, 0.65);
    neck.rotation.x = 0.28;
    deer.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.58), deerMat);
    head.position.set(0, 2.22, 0.92);
    deer.add(head);
    for (const lx of [-0.24, 0.24]) {
      for (const lz of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.05, 0.13), deerMat);
        leg.position.set(lx, 0.52, lz);
        deer.add(leg);
      }
    }
    const [dx0, dz0] = deerSpots[i];
    group.add(deer);
    animals.push({
      mesh: deer,
      head,
      cx: dx0,
      cz: dz0,
      radius: 3.5 + rng() * 4.5,
      angle: rng() * Math.PI * 2,
      speed: 0.14 + rng() * 0.12,
      phase: rng() * Math.PI * 2,
      baseHeadY: 2.22,
    });
  }

  scene.add(group);

  // Unified update for all animated landmark details
  function update(time, dt, playerPos = null) {
    // Windmill sails
    sailHub.rotation.z -= dt * 0.62;

    // Lighthouse dual beam sweep
    beamRig.rotation.y += dt * 0.55;

    // Clock tower hands
    for (let i = 0; i < clockHands.length; i++) {
      clockHands[i].rotation.z = -time * 0.12;
    }

    // Chimney smoke drifting gently upward & dissolving softly into the golden-hour air
    for (let i = 0; i < smokeParticles.length; i++) {
      const sp = smokeParticles[i];
      const life = (time * sp.speed + sp.offset) % 1;
      sp.mesh.position.set(
        sp.origin.x + life * 3.8 + Math.sin(time + i) * 0.3,
        sp.origin.y + life * 6.2,
        sp.origin.z + life * 1.2
      );
      const envelope = Math.sin(life * Math.PI);
      const scale = 0.25 + envelope * 0.95;
      sp.mesh.scale.setScalar(scale);
    }

    // Bridge lamp subtle flicker
    for (let i = 0; i < bridgeLamps.length; i++) {
      const bl = bridgeLamps[i];
      const s = 1.65 + Math.sin(time * 3.1 + bl.phase) * 0.14;
      bl.sp.scale.set(s, s, 1);
    }

    // Shrine banner wave
    for (let i = 0; i < banners.length; i++) {
      const bn = banners[i];
      const pos = bn.mesh.geometry.attributes.position;
      const base = bn.basePos;
      for (let v = 0; v < pos.count; v++) {
        const by = base[v * 3 + 1];
        const flex = Math.max(0, -by / 4.8);
        const wave = Math.sin(time * 3.6 + by * 0.9 + bn.phase) * 0.52 * flex;
        pos.setZ(v, base[v * 3 + 2] + wave);
      }
      pos.needsUpdate = true;
    }

    // Bobbing boats
    for (let i = 0; i < boats.length; i++) {
      const bt = boats[i];
      bt.mesh.position.y = WATER_LEVEL + 0.15 + Math.sin(time * 1.6 + bt.phase) * 0.16;
      bt.mesh.rotation.z = Math.sin(time * 1.3 + bt.phase) * 0.06;
      bt.mesh.rotation.x = Math.cos(time * 1.1 + bt.phase) * 0.04;
    }

    // Strolling & stall-tending villagers with articulated walk cycles and natural player-glance idle motion
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (festivalGatherMode && n.festivalSpot) {
        const fxSpot = n.festivalSpot.x;
        const fzSpot = n.festivalSpot.z;
        const fySpot = getTerrainHeight(fxSpot, fzSpot);
        n.model.root.position.set(fxSpot, fySpot, fzSpot);
        // Face warmly toward the glowing Lantern Monument & festival fireworks in the north sky
        const lookMonumentYaw = Math.atan2(vx - fxSpot, vz - 3.5 - fzSpot);
        n.model.root.rotation.y = lookMonumentYaw + Math.sin(time * 0.65 + n.phase) * 0.08;
        animateVillager(n.model, dt, time, {
          mode: 'idle',
          speed: 0,
          phase: n.phase,
          lookTargetPos: new THREE.Vector3(vx + 6, vy + 12, vz - 24),
        });
      } else if (n.mode === 'walk' && n.radius > 0) {
        const angle = n.baseAngle + n.speed * time;
        const nx = n.cx + Math.cos(angle) * n.radius;
        const nz = n.cz + Math.sin(angle) * n.radius;
        const ny = getTerrainHeight(nx, nz);
        const vxDir = -Math.sin(angle) * n.speed;
        const vzDir = Math.cos(angle) * n.speed;
        const linearSpeed = Math.abs(n.speed) * n.radius;

        n.model.root.position.set(nx, ny, nz);
        n.model.root.rotation.y = Math.atan2(vxDir, vzDir);
        animateVillager(n.model, dt, time, {
          mode: 'walk',
          speed: linearSpeed,
          maxSpeed: 2.2,
          phase: n.phase,
          lookTargetPos: playerPos,
        });
      } else {
        const ny = getTerrainHeight(n.cx, n.cz);
        n.model.root.position.set(n.cx, ny, n.cz);
        n.model.root.rotation.y = n.facingYaw + Math.sin(time * 0.55 + n.phase) * 0.14;
        animateVillager(n.model, dt, time, {
          mode: 'idle',
          speed: 0,
          phase: n.phase,
          lookTargetPos: playerPos,
        });
      }
    }

    // Grazing sheep & deer
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      const graze = Math.sin(time * 0.7 + a.phase);
      if (graze > -0.2) {
        a.angle += a.speed * dt;
      }
      const ax = a.cx + Math.cos(a.angle) * a.radius;
      const az = a.cz + Math.sin(a.angle) * a.radius;
      const ay = getTerrainHeight(ax, az);
      a.mesh.position.set(ax, ay, az);
      a.mesh.rotation.y = -a.angle;
      a.head.position.y = a.baseHeadY - Math.max(0, -graze) * 0.42;
    }
  }

  return {
    group,
    sailHub,
    beamRig,
    animated,
    update,
    getBridgeDeckHeight,
    setNightMode,
    setFestivalGatherMode,
    findNearestTalkableNpc,
  };
}

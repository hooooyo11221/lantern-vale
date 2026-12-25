// All seven landmarks plus animated details, chimney smoke, NPC villagers, and wildlife
import * as THREE from 'three';
import { BRIDGE_SPEC, LANDMARK_BY_ID, PALETTE, WATER_LEVEL } from './config.js';
import { createRng } from './random.js';
import { getBridgeDeckHeight, getTerrainHeight } from './terrain.js';
import { createGlowTexture } from './nature.js';

function makeStdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.86,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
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
  const matWallCream = makeStdMat(PALETTE.wallCream);
  const matWallWarm = makeStdMat(PALETTE.wallWarm);
  const matTimber = makeStdMat(PALETTE.timberDark, { roughness: 0.92 });
  const matStone = makeStdMat(PALETTE.stoneWarm, { roughness: 0.94 });
  const matStoneDark = makeStdMat(PALETTE.stoneDark, { roughness: 0.95 });
  const matRoofRed = makeStdMat(PALETTE.roofTerracotta, { roughness: 0.8 });
  const matRoofSlate = makeStdMat(PALETTE.roofSlate, { roughness: 0.82 });
  const matRoofOchre = makeStdMat(PALETTE.roofOchre, { roughness: 0.82 });
  const matWindowGlow = makeStdMat(0xffe79e, { emissive: 0xffb845, emissiveIntensity: 1.5, roughness: 0.25 });
  const matGold = makeStdMat(PALETTE.goldAccent, { roughness: 0.38, metalness: 0.45 });
  const matShrineRed = makeStdMat(PALETTE.shrineRed, { roughness: 0.65 });
  const matShrineDark = makeStdMat(PALETTE.shrineDark, { roughness: 0.78 });
  const matBarnRed = makeStdMat(PALETTE.barnRed, { roughness: 0.82 });
  const matWhite = makeStdMat(0xf5ede0, { roughness: 0.82 });
  const matIron = makeStdMat(0x2d2b32, { roughness: 0.65, metalness: 0.45 });
  const matLanternBulb = makeStdMat(0xfff0be, { emissive: 0xffc652, emissiveIntensity: 1.5, roughness: 0.25 });
  const matSmoke = makeStdMat(0xede2d8, { transparent: true, opacity: 0.5, roughness: 1.0 });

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

  function buildCottage(x, z, rotY, w, d, h, roofMat, hasChimney = true) {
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

    // Timber corner beams
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, h + 0.1, 0.32), matTimber);
        beam.position.set(sx * (w * 0.5 + 0.02), h * 0.5 + 0.4, sz * (d * 0.5 + 0.02));
        c.add(beam);
      }
    }

    // Pitched triangular gable roof
    const roofH = Math.min(w, d) * 0.56 + 1.0;
    const roofGeo = new THREE.ConeGeometry(Math.hypot(w, d) * 0.56, roofH, 4);
    roofGeo.rotateY(Math.PI * 0.25);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + 0.4 + roofH * 0.5 - 0.15;
    roof.scale.set(w / Math.min(w, d) * 0.86, 1, d / Math.min(w, d) * 0.86);
    roof.castShadow = true;
    roof.receiveShadow = true;
    c.add(roof);

    // Warm door + glowing windows on all visible sides
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.18), matTimber);
    door.position.set(0, 1.55, d * 0.5 + 0.04);
    c.add(door);

    const winGeo = new THREE.BoxGeometry(1.15, 1.25, 0.16);
    const winPositions = [
      [-w * 0.28, h * 0.62, d * 0.5 + 0.04, 0],
      [w * 0.28, h * 0.62, d * 0.5 + 0.04, 0],
      [0, h * 0.62, -d * 0.5 - 0.04, 0],
      [w * 0.5 + 0.04, h * 0.62, 0, Math.PI * 0.5],
      [-w * 0.5 - 0.04, h * 0.62, 0, Math.PI * 0.5],
    ];
    for (const [wx, wy, wz, wr] of winPositions) {
      const win = new THREE.Mesh(winGeo, matWindowGlow);
      win.position.set(wx, wy, wz);
      win.rotation.y = wr;
      c.add(win);
    }

    // Warm porch lantern beside door
    const porchBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), matLanternBulb);
    porchBulb.position.set(1.05, 2.7, d * 0.5 + 0.35);
    c.add(porchBulb);

    if (hasChimney) {
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.95), matStone);
      chim.position.set(w * 0.25, h + roofH * 0.62, -d * 0.18);
      chim.castShadow = true;
      c.add(chim);

      // Smoke puffs rising from chimney top
      const topWorld = new THREE.Vector3(w * 0.25, h + roofH * 0.62 + 1.5, -d * 0.18);
      topWorld.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      topWorld.add(c.position);
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), matSmoke);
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
    [-116, 26, 0.55, 8.2, 6.4, 4.6, 0, true],
    [-124, 42, 1.35, 7.6, 6.0, 4.2, 1, true],
    [-118, 60, 2.15, 8.8, 6.8, 4.8, 2, true],
    [-100, 74, 2.95, 8.0, 6.2, 4.4, 0, false],
    [-78, 72, -2.55, 7.8, 6.5, 4.5, 1, true],
    [-66, 56, -1.75, 8.4, 6.4, 4.6, 0, true],
    [-68, 34, -1.10, 7.4, 5.8, 4.1, 2, false],
    [-76, 17, -0.45, 8.6, 6.6, 5.0, 0, true],
    [-114, 12, 0.35, 7.5, 6.0, 4.3, 1, false],
    [-132, 54, 1.15, 7.2, 5.6, 4.0, 2, true],
    [-86, 86, 3.05, 7.8, 6.0, 4.2, 0, false],
    [-60, 42, -1.45, 7.4, 5.8, 4.3, 1, true],
  ];
  for (const [hx, hz, rot, w, d, h, rm, chim] of houseLayout) {
    buildCottage(hx, hz, rot, w, d, h, roofMats[rm], chim);
  }

  // Village Clock Tower on the north edge of the square
  const tower = new THREE.Group();
  const tx = vx - 2;
  const tz = vz - 22;
  tower.position.set(tx, getTerrainHeight(tx, tz), tz);
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(6.6, 14.5, 6.6), matStone);
  tBase.position.y = 7.0;
  tBase.castShadow = true;
  tBase.receiveShadow = true;
  tower.add(tBase);

  const tUpper = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.5, 5.6), matWallCream);
  tUpper.position.y = 16.5;
  tUpper.castShadow = true;
  tower.add(tUpper);

  // Glowing clock faces on all 4 sides
  const faceGeo = new THREE.CylinderGeometry(1.75, 1.75, 0.25, 12);
  faceGeo.rotateX(Math.PI * 0.5);
  const handGeo = new THREE.BoxGeometry(0.16, 1.2, 0.3);
  const clockHands = [];
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group();
    side.position.y = 16.7;
    side.rotation.y = (i * Math.PI) / 2;
    const dial = new THREE.Mesh(faceGeo, matWindowGlow);
    dial.position.z = 2.85;
    side.add(dial);
    const hand = new THREE.Mesh(handGeo, matIron);
    hand.position.set(0, 0.35, 2.95);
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

  // Market square festival fountain/lantern pedestal & colourful striped market stalls
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 1.2, 8), matStone);
  ped.position.set(vx, vy + 0.6, vz);
  ped.receiveShadow = true;
  villageGroup.add(ped);

  const stallColors = [0xc94a38, 0xe0a136, 0x3b7a8a];
  const stallSpots = [
    [vx - 11, vz + 8, 0.5],
    [vx + 11, vz + 9, -0.5],
    [vx + 12, vz - 7, -2.2],
  ];
  for (let i = 0; i < stallSpots.length; i++) {
    const [sx, sz, sr] = stallSpots[i];
    const st = new THREE.Group();
    st.position.set(sx, getTerrainHeight(sx, sz), sz);
    st.rotation.y = sr;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 1.8), matTimber);
    counter.position.y = 0.6;
    st.add(counter);
    for (const px of [-1.9, 1.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.0, 0.2), matTimber);
      p.position.set(px, 1.5, -0.7);
      st.add(p);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 2.5), makeStdMat(stallColors[i]));
    awning.position.set(0, 2.9, 0.1);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    st.add(awning);
    villageGroup.add(st);
  }

  // Hanging festival lantern strings across the square
  const festStrings = [
    [[vx - 12, vy + 5.8, vz - 9], [vx + 12, vy + 5.8, vz - 9]],
    [[vx - 13, vy + 5.6, vz + 10], [vx + 13, vy + 5.6, vz + 10]],
  ];
  for (const [p1, p2] of festStrings) {
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const lx = p1[0] + (p2[0] - p1[0]) * t;
      const lz = p1[2] + (p2[2] - p1[2]) * t;
      const sag = Math.sin(t * Math.PI) * 1.1;
      const ly = p1[1] - sag;
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), matLanternBulb);
      lantern.position.set(lx, ly, lz);
      villageGroup.add(lantern);
      addLanternGlow(villageGroup, lx, ly, lz, 1.35, 0.34);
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

  // Striped low-poly crop fields hugging the flat farm plateau
  const stripColors = [0xdfb04a, 0x8f6642, 0x7a9942, 0xe8c15d, 0x87613f, 0x6c8d3c];
  for (let row = 0; row < 10; row++) {
    const rz = fz - 18 + row * 4.1;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(28, 0.36, 3.1), makeStdMat(stripColors[row % stripColors.length], { roughness: 0.95 }));
    strip.position.set(fx + 10, getTerrainHeight(fx + 10, rz) + 0.08, rz);
    strip.receiveShadow = true;
    farmGroup.add(strip);
  }

  // Red wooden barn + gambrel roof + white trim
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

  const barnRoofLower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 8.8, 4.4, 4), matRoofSlate);
  barnRoofLower.scale.set(0.95, 1, 1.35);
  barnRoofLower.rotation.y = Math.PI * 0.25;
  barnRoofLower.position.y = 9.0;
  barnRoofLower.castShadow = true;
  barn.add(barnRoofLower);

  // White cross-braced barn doors
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.6, 0.25), matWhite);
  doorFrame.position.set(0, 2.3, 7.82);
  barn.add(doorFrame);
  const doorInner = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.1, 0.32), matBarnRed);
  doorInner.position.set(0, 2.3, 7.84);
  barn.add(doorInner);
  const barnWin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 0.3), matWindowGlow);
  barnWin.position.set(0, 5.7, 7.82);
  barn.add(barnWin);

  // Silo beside the barn
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 12.2, 10), matWallCream);
  silo.position.set(7.8, 6.1, -3.5);
  silo.castShadow = true;
  barn.add(silo);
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

  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.5, 13.0, 8), matWallCream);
  wmTower.position.y = 11.2;
  wmTower.castShadow = true;
  wmTower.receiveShadow = true;
  windmillGroup.add(wmTower);

  const wmDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.5, 8), matTimber);
  wmDeck.position.y = 4.9;
  windmillGroup.add(wmDeck);

  const wmCap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.4, 8), matRoofRed);
  wmCap.position.y = 20.1;
  wmCap.castShadow = true;
  windmillGroup.add(wmCap);

  // Warm windows on tower
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.35), matWindowGlow);
    wMesh.position.set(Math.sin(a) * 4.5, 10.5, Math.cos(a) * 4.5);
    wMesh.rotation.y = a;
    windmillGroup.add(wMesh);
  }

  // Rotating 4-blade canvas sails
  const sailHub = new THREE.Group();
  sailHub.position.set(0, 17.5, 4.15);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 8), matTimber);
  hubCap.rotation.x = Math.PI * 0.5;
  sailHub.add(hubCap);

  const matCanvas = makeStdMat(0xf7ead0, { roughness: 0.9, side: THREE.DoubleSide });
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
    curY += bh;
    curR = nextR;
  }

  // Iron gallery balcony & glowing lantern room
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(curR + 1.15, curR + 0.8, 0.65, 8), matIron);
  gallery.position.y = curY + 0.3;
  lhGroup.add(gallery);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(curR - 0.1, curR - 0.1, 3.6, 8), matLanternBulb);
  lanternGlass.position.y = curY + 2.4;
  lhGroup.add(lanternGlass);
  addLanternGlow(lhGroup, 0, curY + 2.4, 0, 5.2, 0.40);

  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(curR + 0.7, 3.8, 8), matShrineRed);
  lhRoof.position.y = curY + 6.0;
  lhRoof.castShadow = true;
  lhGroup.add(lhRoof);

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

  // Keeper's cottage tucked beside the lighthouse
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
  const kWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.2), matWindowGlow);
  kWin.position.set(1.5, 2.5, 2.84);
  keeper.add(kWin);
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
    const clothMat = makeStdMat(side < 0 ? PALETTE.shrineRed : 0xd9922b, { side: THREE.DoubleSide });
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

  const crateMat = makeStdMat(0xa67647);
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

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 6.2), makeStdMat(0x7d4c2c));
    hull.position.y = 0.25;
    hull.castShadow = true;
    boat.add(hull);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 4), makeStdMat(0x7d4c2c));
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
    const sail = new THREE.Mesh(sailGeo, makeStdMat(bc.sailCol, { side: THREE.DoubleSide }));
    boat.add(sail);

    harbourGroup.add(boat);
    boats.push({ mesh: boat, phase: i * 1.9, baseRot: bc.rot });
  }
  group.add(harbourGroup);

  // =========================================================================
  // 8. LIVING DETAILS: STROLLING VILLAGERS, GRAZING SHEEP & DEER
  // =========================================================================
  const npcs = [];
  const tunicPalette = [0xc4553d, 0x3b6e82, 0xd49637, 0x5d7d47, 0x875478, 0xb86a3a];
  for (let i = 0; i < 8; i++) {
    const npc = new THREE.Group();
    const tunicMat = makeStdMat(tunicPalette[i % tunicPalette.length]);
    const skinMat = makeStdMat(0xf0c79e);
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.25, 6), tunicMat);
    body.position.y = 0.9;
    body.castShadow = true;
    npc.add(body);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), skinMat);
    head.position.y = 1.72;
    npc.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.35, 6), makeStdMat(0x523928));
    hat.position.y = 2.02;
    npc.add(hat);

    const cx = vx + (rng() - 0.5) * 18;
    const cz = vz + (rng() - 0.5) * 18;
    group.add(npc);
    npcs.push({
      mesh: npc,
      cx,
      cz,
      radius: 3.5 + rng() * 5.5,
      angle: rng() * Math.PI * 2,
      speed: (0.28 + rng() * 0.25) * (i % 2 === 0 ? 1 : -1),
      phase: rng() * Math.PI * 2,
    });
  }

  // Grazing sheep around Meadow Farm & village meadow
  const animals = [];
  const woolMat = makeStdMat(0xf5eee2, { roughness: 0.95 });
  const darkFaceMat = makeStdMat(0x3a322d);
  for (let i = 0; i < 10; i++) {
    const sheep = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), woolMat);
    torso.scale.set(0.85, 0.8, 1.25);
    torso.position.y = 0.85;
    torso.castShadow = true;
    sheep.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.55), darkFaceMat);
    head.position.set(0, 0.92, 0.88);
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
  const deerMat = makeStdMat(0xa87143);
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
  function update(time, dt) {
    // Windmill sails
    sailHub.rotation.z -= dt * 0.62;

    // Lighthouse dual beam sweep
    beamRig.rotation.y += dt * 0.55;

    // Clock tower hands
    for (let i = 0; i < clockHands.length; i++) {
      clockHands[i].rotation.z = -time * 0.12;
    }

    // Chimney smoke drifting gently upward & downwind
    for (let i = 0; i < smokeParticles.length; i++) {
      const sp = smokeParticles[i];
      const life = (time * sp.speed + sp.offset) % 1;
      sp.mesh.position.set(
        sp.origin.x + life * 4.2 + Math.sin(time + i) * 0.35,
        sp.origin.y + life * 7.5,
        sp.origin.z + life * 1.4
      );
      const scale = 0.45 + life * 1.45;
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

    // Strolling villagers
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      n.angle += n.speed * dt;
      const nx = n.cx + Math.cos(n.angle) * n.radius;
      const nz = n.cz + Math.sin(n.angle) * n.radius;
      const ny = getTerrainHeight(nx, nz);
      n.mesh.position.set(nx, ny + Math.abs(Math.sin(time * 5.2 + n.phase)) * 0.12, nz);
      n.mesh.rotation.y = -n.angle + (n.speed > 0 ? 0 : Math.PI);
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

  return { group, sailHub, beamRig, animated, update, getBridgeDeckHeight };
}

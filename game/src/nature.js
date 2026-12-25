// Procedural instanced nature: pine forests, round trees, rocks, grass, flowers, fences, hay bales, lamp posts
import * as THREE from 'three';
import { HALF_WORLD, LANDMARKS, PALETTE, WATER_LEVEL } from './config.js';
import { createRng, fbm2D } from './random.js';
import { buildWorldData, getRoadDistance, getTerrainHeight, getTerrainNormal } from './terrain.js';

// Clear zones around landmarks and key screenshot sightlines
const CLEAR_ZONES = [
  { x: -95, z: 45, r: 46 },   // Lantern Village
  { x: 5, z: -15, r: 30 },    // Stone Bridge
  { x: 95, z: 58, r: 44 },    // Meadow Farm
  { x: 170, z: -10, r: 23 },  // Windmill Hill
  { x: 35, z: -195, r: 27 },  // Mountain Shrine
  { x: 255, z: -110, r: 23 }, // Lighthouse Point
  { x: -55, z: 205, r: 22 },  // Lantern Harbour
  // Keep Shot 1 foreground sightline corridor open down toward village
  { x: -162, z: 103, r: 16 },
  { x: -140, z: 85, r: 14 },
];

function isClearOfLandmarks(x, z, extraPad = 0) {
  for (let i = 0; i < CLEAR_ZONES.length; i++) {
    const cz = CLEAR_ZONES[i];
    const rr = cz.r + extraPad;
    const dx = x - cz.x;
    const dz = z - cz.z;
    if (dx * dx + dz * dz < rr * rr) return false;
  }
  return true;
}

// Soft radial glow sprite texture created procedurally on an offscreen canvas
export function createGlowTexture(innerHex = 'rgba(255, 240, 190, 0.92)', midHex = 'rgba(255, 186, 74, 0.34)') {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.28, midHex);
  g.addColorStop(0.62, 'rgba(255, 168, 62, 0.08)');
  g.addColorStop(1, 'rgba(255, 165, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNature(scene) {
  const rng = createRng(409217);
  const wd = buildWorldData();
  const group = new THREE.Group();
  group.name = 'nature';
  const normal = new THREE.Vector3();

  // ---- 1. Instanced Pine Trees (trunk + 3 tiered low-poly cones) ----
  const pineData = [];
  const pinePalette = [0x356747, 0x41784d, 0x56864b, 0x315b46, 0x4b7b51];

  // Dense organic scatter across hills, coast forest, and mountain foothills
  for (let attempt = 0; attempt < 6800 && pineData.length < 1850; attempt++) {
    const x = (rng() - 0.5) * (HALF_WORLD * 1.88);
    const z = (rng() - 0.5) * (HALF_WORLD * 1.88);
    const h = getTerrainHeight(x, z);
    if (h < 3.6 || h > 44) continue;
    getTerrainNormal(x, z, normal);
    if (1 - normal.y > 0.30) continue;
    if (!isClearOfLandmarks(x, z, 2)) continue;
    const rd = getRoadDistance(x, z);
    if (rd < 9.5) continue;

    // Clump pines into natural forests via noise, higher density on uplands & coast ridge
    const forestNoise = fbm2D(x * 0.011 + 17, z * 0.011 - 9, 3, 613);
    const coastForestBoost = (x > 110 && x < 235 && z > -185 && z < -90) ? 0.25 : 0;
    const threshold = h > 16 ? 0.36 : 0.48;
    if (forestNoise + coastForestBoost < threshold && rng() > 0.14) continue;

    const scale = 0.72 + rng() * 0.92;
    pineData.push({
      x,
      y: h - 0.35,
      z,
      scale,
      rotY: rng() * Math.PI * 2,
      leanX: (rng() - 0.5) * 0.07,
      leanZ: (rng() - 0.5) * 0.07,
      color: pinePalette[Math.floor(rng() * pinePalette.length)],
    });
  }

  // Extra deliberate coastal pine border along the SW side of the NE Coast Road (frames Shot 2!)
  const coastRoad = wd.sampledRoads.shrineToLighthouse;
  for (let i = 4; i < coastRoad.length - 4; i++) {
    const p = coastRoad[i];
    const next = coastRoad[Math.min(coastRoad.length - 1, i + 1)];
    const tx = next[0] - p[0];
    const tz = next[1] - p[1];
    const len = Math.hypot(tx, tz) || 1;
    // Right-hand side of travel (SW inland side)
    const rx = -tz / len;
    const rz = tx / len;
    for (let k = 0; k < 2; k++) {
      const sideDist = 11.5 + rng() * 24;
      const x = p[0] + rx * sideDist + (rng() - 0.5) * 5;
      const z = p[1] + rz * sideDist + (rng() - 0.5) * 5;
      const h = getTerrainHeight(x, z);
      if (h < 3.5 || h > 42 || getRoadDistance(x, z) < 9.2 || !isClearOfLandmarks(x, z, 2)) continue;
      pineData.push({
        x,
        y: h - 0.35,
        z,
        scale: 0.9 + rng() * 0.8,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.06,
        leanZ: (rng() - 0.5) * 0.06,
        color: pinePalette[Math.floor(rng() * pinePalette.length)],
      });
    }
  }

  const pineCount = pineData.length;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x62432d, flatShading: true, roughness: 0.95 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.88 });

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 3.0, 5);
  trunkGeo.translate(0, 1.5, 0);
  const cone1Geo = new THREE.ConeGeometry(2.7, 4.4, 6);
  cone1Geo.translate(0, 4.3, 0);
  const cone2Geo = new THREE.ConeGeometry(2.15, 3.8, 6);
  cone2Geo.translate(0, 6.7, 0);
  const cone3Geo = new THREE.ConeGeometry(1.45, 3.2, 6);
  cone3Geo.translate(0, 8.9, 0);

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const pineLayer1 = new THREE.InstancedMesh(cone1Geo, pineLeafMat, pineCount);
  const pineLayer2 = new THREE.InstancedMesh(cone2Geo, pineLeafMat, pineCount);
  const pineLayer3 = new THREE.InstancedMesh(cone3Geo, pineLeafMat, pineCount);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < pineCount; i++) {
    const p = pineData[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.leanX, p.rotY, p.leanZ);
    dummy.scale.set(p.scale, p.scale * (0.92 + (i % 5) * 0.05), p.scale);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineLayer1.setMatrixAt(i, dummy.matrix);
    pineLayer2.setMatrixAt(i, dummy.matrix);
    pineLayer3.setMatrixAt(i, dummy.matrix);

    col.setHex(p.color);
    pineLayer1.setColorAt(i, col);
    col.offsetHSL(0.008, 0.02, 0.035);
    pineLayer2.setColorAt(i, col);
    col.offsetHSL(0.01, 0.03, 0.04);
    pineLayer3.setColorAt(i, col);
  }
  for (const m of [pineTrunks, pineLayer1, pineLayer2, pineLayer3]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  // ---- 2. Instanced Round Meadow & Autumn-Tinted Trees ----
  const roundData = [];
  const roundPalette = [0x638c3e, 0x83a348, 0xd69a3c, 0xe0ad49, 0xc66a3b, 0x709444];

  for (let attempt = 0; attempt < 2200 && roundData.length < 420; attempt++) {
    const x = (rng() - 0.5) * 680;
    const z = (rng() - 0.5) * 680;
    const h = getTerrainHeight(x, z);
    if (h < 3.0 || h > 22) continue;
    getTerrainNormal(x, z, normal);
    if (1 - normal.y > 0.24) continue;
    if (!isClearOfLandmarks(x, z, 0)) continue;
    if (getRoadDistance(x, z) < 9.5) continue;

    roundData.push({
      x,
      y: h - 0.25,
      z,
      scale: 0.78 + rng() * 0.72,
      rotY: rng() * Math.PI * 2,
      color: roundPalette[Math.floor(rng() * roundPalette.length)],
    });
  }

  // Add warm autumn accent trees around Lantern Village edges & Meadow Farm
  const accentSpots = [
    [-132, 32], [-128, 66], [-62, 68], [-70, 14], [-115, 80],
    [65, 76], [126, 40], [128, 82], [68, 42], [-152, 118], [-178, 92],
  ];
  for (const [ax, az] of accentSpots) {
    const h = getTerrainHeight(ax, az);
    if (h > 2.5 && getRoadDistance(ax, az) > 8) {
      roundData.push({
        x: ax,
        y: h - 0.2,
        z: az,
        scale: 1.05 + rng() * 0.35,
        rotY: rng() * Math.PI * 2,
        color: roundPalette[2 + Math.floor(rng() * 3)],
      });
    }
  }

  const rTrunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 3.2, 5);
  rTrunkGeo.translate(0, 1.6, 0);
  const rCrownGeo = new THREE.DodecahedronGeometry(2.55, 0);
  rCrownGeo.translate(0, 4.6, 0);
  const rCrown2Geo = new THREE.DodecahedronGeometry(1.75, 0);
  rCrown2Geo.translate(1.2, 5.2, 0.6);

  const rLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.86 });
  const roundTrunks = new THREE.InstancedMesh(rTrunkGeo, trunkMat, roundData.length);
  const roundCrowns1 = new THREE.InstancedMesh(rCrownGeo, rLeafMat, roundData.length);
  const roundCrowns2 = new THREE.InstancedMesh(rCrown2Geo, rLeafMat, roundData.length);

  for (let i = 0; i < roundData.length; i++) {
    const t = roundData[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scale, t.scale * 1.05, t.scale);
    dummy.updateMatrix();
    roundTrunks.setMatrixAt(i, dummy.matrix);
    roundCrowns1.setMatrixAt(i, dummy.matrix);
    roundCrowns2.setMatrixAt(i, dummy.matrix);

    col.setHex(t.color);
    roundCrowns1.setColorAt(i, col);
    col.offsetHSL(0.015, 0.03, 0.05);
    roundCrowns2.setColorAt(i, col);
  }
  for (const m of [roundTrunks, roundCrowns1, roundCrowns2]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  // ---- 3. Instanced Rocks & Coastal Boulders ----
  const rockData = [];
  const rockPalette = [0x857a73, 0x706865, 0x998c7d, 0x67605f];
  for (let attempt = 0; attempt < 2200 && rockData.length < 520; attempt++) {
    const x = (rng() - 0.5) * 760;
    const z = (rng() - 0.5) * 760;
    const h = getTerrainHeight(x, z);
    if (h < -0.2 || h > 56) continue;
    if (getRoadDistance(x, z) < 8.5) continue;
    if (!isClearOfLandmarks(x, z, -6)) continue;
    getTerrainNormal(x, z, normal);
    const slope = 1 - normal.y;
    const nearShore = h < 3.5;
    const onMountain = h > 24 || slope > 0.22;
    if (!nearShore && !onMountain && rng() > 0.16) continue;

    rockData.push({
      x,
      y: h - 0.3,
      z,
      sx: 0.9 + rng() * 2.4,
      sy: 0.6 + rng() * 1.5,
      sz: 0.9 + rng() * 2.2,
      rx: rng() * 0.6,
      ry: rng() * Math.PI * 2,
      rz: rng() * 0.6,
      color: rockPalette[Math.floor(rng() * rockPalette.length)],
    });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.94 });
  const rocksMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockData.length);
  for (let i = 0; i < rockData.length; i++) {
    const r = rockData[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(r.rx, r.ry, r.rz);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rocksMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(r.color);
    rocksMesh.setColorAt(i, col);
  }
  rocksMesh.castShadow = true;
  rocksMesh.receiveShadow = true;
  rocksMesh.instanceMatrix.needsUpdate = true;
  rocksMesh.instanceColor.needsUpdate = true;
  group.add(rocksMesh);

  // ---- 4. Instanced Grass Tufts & Wildflower Patches Near Roads ----
  const grassData = [];
  const flowerData = [];
  const grassColors = [0x6f9642, 0x89aa4c, 0xa8a84a, 0x5c843c];
  const flowerColors = [0xffcf59, 0xfff0c2, 0xf27d52, 0xc68ae8];

  for (let attempt = 0; attempt < 4200 && grassData.length < 1500; attempt++) {
    const x = (rng() - 0.5) * 680;
    const z = (rng() - 0.5) * 680;
    const h = getTerrainHeight(x, z);
    if (h < 2.4 || h > 28) continue;
    const rd = getRoadDistance(x, z);
    if (rd < 5.8) continue;
    // Favor verges along roads and sunlit meadows
    if (rd > 24 && rng() > 0.35) continue;
    const s = 0.65 + rng() * 0.85;
    grassData.push({
      x,
      y: h - 0.05,
      z,
      s,
      rotY: rng() * Math.PI * 2,
      color: grassColors[Math.floor(rng() * grassColors.length)],
    });
    if (rd < 16 && flowerData.length < 480 && rng() < 0.42) {
      flowerData.push({
        x: x + (rng() - 0.5) * 1.2,
        y: h + 0.35 * s,
        z: z + (rng() - 0.5) * 1.2,
        s: 0.7 + rng() * 0.6,
        color: flowerColors[Math.floor(rng() * flowerColors.length)],
      });
    }
  }

  const grassGeo = new THREE.ConeGeometry(0.52, 1.05, 4);
  grassGeo.translate(0, 0.5, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.92 });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassData.length);
  for (let i = 0; i < grassData.length; i++) {
    const g = grassData[i];
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.rotY, 0);
    dummy.scale.set(g.s, g.s * 0.9, g.s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(g.color);
    grassMesh.setColorAt(i, col);
  }
  grassMesh.receiveShadow = true;
  grassMesh.instanceMatrix.needsUpdate = true;
  grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  const flowerGeo = new THREE.OctahedronGeometry(0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x332210,
    emissiveIntensity: 0.25,
    flatShading: true,
    roughness: 0.7,
  });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerData.length);
  for (let i = 0; i < flowerData.length; i++) {
    const f = flowerData[i];
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(0.3, i, 0.2);
    dummy.scale.setScalar(f.s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(f.color);
    flowerMesh.setColorAt(i, col);
  }
  flowerMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.instanceColor.needsUpdate = true;
  group.add(flowerMesh);

  // ---- 5. Wooden Rail Fences & Hay Bales around Meadow Farm & Village Roads ----
  const fenceGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6443, flatShading: true, roughness: 0.9 });
  const postGeo = new THREE.BoxGeometry(0.24, 1.35, 0.24);
  const railGeo = new THREE.BoxGeometry(4.2, 0.16, 0.12);

  function addFenceLine(x1, z1, x2, z2) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const segs = Math.max(1, Math.round(dist / 4.2));
    const angle = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const py = getTerrainHeight(px, pz);
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, py + 0.62, pz);
      post.castShadow = true;
      fenceGroup.add(post);
      if (i < segs) {
        const mx = x1 + (x2 - x1) * ((i + 0.5) / segs);
        const mz = z1 + (z2 - z1) * ((i + 0.5) / segs);
        const my = getTerrainHeight(mx, mz);
        for (const ry of [0.55, 1.0]) {
          const rail = new THREE.Mesh(railGeo, woodMat);
          rail.position.set(mx, my + ry, mz);
          rail.rotation.y = angle + Math.PI * 0.5;
          fenceGroup.add(rail);
        }
      }
    }
  }
  // Farm paddock & crop borders
  addFenceLine(64, 34, 128, 34);
  addFenceLine(128, 34, 128, 86);
  addFenceLine(64, 86, 128, 86);
  addFenceLine(64, 34, 64, 52);
  addFenceLine(64, 68, 64, 86);
  // Scenic hillside roadside fence near Shot 1
  addFenceLine(-175, 118, -148, 97);
  group.add(fenceGroup);

  // Hay bales scattered around Meadow Farm
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xe0b958, flatShading: true, roughness: 0.95 });
  const hayGeo = new THREE.CylinderGeometry(1.05, 1.05, 1.6, 8);
  hayGeo.rotateZ(Math.PI * 0.5);
  const haySpots = [
    [82, 46], [85, 44], [83.5, 45.2], [116, 48], [119, 51],
    [112, 76], [116, 78], [76, 72], [154, 4], [158, 7],
  ];
  for (let i = 0; i < haySpots.length; i++) {
    const [hx, hz] = haySpots[i];
    const bale = new THREE.Mesh(hayGeo, hayMat);
    const stacked = i === 2 ? 1.55 : 0;
    bale.position.set(hx, getTerrainHeight(hx, hz) + 0.95 + stacked, hz);
    bale.rotation.y = rng() * Math.PI;
    bale.castShadow = true;
    bale.receiveShadow = true;
    group.add(bale);
  }

  // ---- 6. Roadside & Village Lamp Posts with Glowing Golden Lanterns ----
  const glowTex = createGlowTexture();
  const lampGroup = new THREE.Group();
  lampGroup.name = 'lampPosts';
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e2c33, flatShading: true, roughness: 0.7, metalness: 0.4 });
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: PALETTE.lanternGlow,
    emissiveIntensity: 1.45,
    flatShading: true,
    roughness: 0.3,
  });
  const glowSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffc966,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lampPostGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.6, 5);
  const lampArmGeo = new THREE.BoxGeometry(1.15, 0.12, 0.12);
  const lampGlobeGeo = new THREE.OctahedronGeometry(0.42, 0);
  const lampCapGeo = new THREE.ConeGeometry(0.55, 0.36, 5);

  const lampGlowSprites = [];

  function addLampPost(x, z, yaw = 0, yOverride = null) {
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.8) return;
    const lamp = new THREE.Group();
    lamp.position.set(x, y, z);
    lamp.rotation.y = yaw;

    const pole = new THREE.Mesh(lampPostGeo, ironMat);
    pole.position.y = 2.3;
    pole.castShadow = true;
    lamp.add(pole);

    const arm = new THREE.Mesh(lampArmGeo, ironMat);
    arm.position.set(0.48, 4.45, 0);
    lamp.add(arm);

    const cap = new THREE.Mesh(lampCapGeo, ironMat);
    cap.position.set(0.95, 4.35, 0);
    lamp.add(cap);

    const bulb = new THREE.Mesh(lampGlobeGeo, lanternBulbMat);
    bulb.position.set(0.95, 3.92, 0);
    lamp.add(bulb);

    const sprite = new THREE.Sprite(glowSpriteMat);
    sprite.position.set(0.95, 3.92, 0);
    sprite.scale.set(1.65, 1.65, 1);
    lamp.add(sprite);
    lampGlowSprites.push({ sprite, phase: rng() * Math.PI * 2 });

    lampGroup.add(lamp);
  }

  // Place lamp posts along major roads at regular intervals
  const roadLampStride = {
    overlookToVillage: 5,
    villageToBridge: 4,
    bridgeToFarm: 5,
    farmToWindmill: 6,
    windmillToShrine: 7,
    shrineToLighthouse: 7,
    villageToHarbour: 6,
  };
  for (const [segName, stride] of Object.entries(roadLampStride)) {
    const pts = wd.sampledRoads[segName];
    if (!pts) continue;
    for (let i = 2; i < pts.length - 2; i += stride) {
      const p = pts[i];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - p[0];
      const dz = next[1] - p[1];
      const len = Math.hypot(dx, dz) || 1;
      const side = (Math.floor(i / stride) % 2 === 0) ? 1 : -1;
      const nx = (-dz / len) * side;
      const nz = (dx / len) * side;
      const lx = p[0] + nx * 6.4;
      const lz = p[1] + nz * 6.4;
      // Avoid bridge span (bridge has its own mounted lamps)
      if (Math.hypot(lx - 5, lz + 15) < 30) continue;
      const yaw = Math.atan2(-nx, -nz) + Math.PI * 0.5;
      addLampPost(lx, lz, yaw);
    }
  }

  // Ring of glowing lamps around Lantern Village square
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    addLampPost(-95 + Math.cos(a) * 16.5, 45 + Math.sin(a) * 16.5, -a + Math.PI);
  }
  // Key foreground lamp on hillside overlook for Shot 1 warmth
  addLampPost(-158, 107, -2.3);

  group.add(lampGroup);
  scene.add(group);

  function update(time) {
    for (let i = 0; i < lampGlowSprites.length; i++) {
      const g = lampGlowSprites[i];
      const pulse = 1.6 + Math.sin(time * 2.8 + g.phase) * 0.14;
      g.sprite.scale.set(pulse, pulse, 1);
    }
  }

  return { group, glowTex, update };
}

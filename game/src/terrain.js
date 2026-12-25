// Analytic terrain height, road network painting, water, river, sky dome, clouds, dust, and birds
import * as THREE from 'three';
import {
  WORLD_SIZE,
  HALF_WORLD,
  WATER_LEVEL,
  PALETTE,
  LANDMARKS,
  RIVER_CONTROL_POINTS,
  ROAD_SEGMENTS,
  BRIDGE_SPEC,
} from './config.js';
import {
  createRng,
  clamp,
  lerp,
  smoothstep,
  fbm2D,
  ridgedNoise2D,
  sampleCatmullRom,
  pointToSegmentDistSq,
} from './random.js';

const GRID_RES = 36;
const GRID_CELL = WORLD_SIZE / GRID_RES;

let cachedWorldData = null;

export function buildWorldData() {
  if (cachedWorldData) return cachedWorldData;

  const riverPoints = sampleCatmullRom(RIVER_CONTROL_POINTS, 7);
  const riverSegs = [];
  let riverTotalLen = 0;
  for (let i = 0; i < riverPoints.length - 1; i++) {
    const a = riverPoints[i];
    const b = riverPoints[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    riverSegs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], startLen: riverTotalLen, len });
    riverTotalLen += len;
  }

  // Subdivide all named roads and place into a spatial bucket grid for fast O(1) lookup
  const sampledRoads = {};
  const allRoadSegs = [];
  const roadGrid = Array.from({ length: GRID_RES * GRID_RES }, () => []);

  for (const [name, pts] of Object.entries(ROAD_SEGMENTS)) {
    const sampled = sampleCatmullRom(pts, 7);
    sampledRoads[name] = sampled;
    for (let i = 0; i < sampled.length - 1; i++) {
      const a = sampled[i];
      const b = sampled[i + 1];
      const idx = allRoadSegs.length;
      allRoadSegs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1] });
      const pad = 16;
      const minGx = clamp(Math.floor((Math.min(a[0], b[0]) - pad + HALF_WORLD) / GRID_CELL), 0, GRID_RES - 1);
      const maxGx = clamp(Math.floor((Math.max(a[0], b[0]) + pad + HALF_WORLD) / GRID_CELL), 0, GRID_RES - 1);
      const minGz = clamp(Math.floor((Math.min(a[1], b[1]) - pad + HALF_WORLD) / GRID_CELL), 0, GRID_RES - 1);
      const maxGz = clamp(Math.floor((Math.max(a[1], b[1]) + pad + HALF_WORLD) / GRID_CELL), 0, GRID_RES - 1);
      for (let gz = minGz; gz <= maxGz; gz++) {
        for (let gx = minGx; gx <= maxGx; gx++) {
          roadGrid[gz * GRID_RES + gx].push(idx);
        }
      }
    }
  }

  cachedWorldData = {
    riverPoints,
    riverSegs,
    riverTotalLen,
    sampledRoads,
    allRoadSegs,
    roadGrid,
  };
  return cachedWorldData;
}

export function getQuestRoutePoints(quest) {
  const wd = buildWorldData();
  const out = [];
  for (const part of quest.route) {
    const seg = wd.sampledRoads[part.seg];
    if (!seg) continue;
    const pts = part.rev ? [...seg].reverse() : seg;
    for (let i = 0; i < pts.length; i++) {
      if (out.length > 0 && i === 0) continue;
      out.push(pts[i]);
    }
  }
  return out;
}

export function getRiverInfo(x, z) {
  const wd = buildWorldData();
  let bestDistSq = 1e9;
  let bestT = 0;
  let bestCx = 0;
  let bestCz = 0;
  for (let i = 0; i < wd.riverSegs.length; i++) {
    const s = wd.riverSegs[i];
    const r = pointToSegmentDistSq(x, z, s.ax, s.az, s.bx, s.bz);
    if (r.distSq < bestDistSq) {
      bestDistSq = r.distSq;
      bestT = (s.startLen + s.len * r.t) / wd.riverTotalLen;
      bestCx = r.cx;
      bestCz = r.cz;
    }
  }
  // Width varies: stream -> bridge crossing -> Mirror Lake -> southern bay mouth
  const baseWidth = lerp(10.5, 22.0, smoothstep(0.0, 0.95, bestT));
  const lakePulse = Math.exp(-Math.pow((bestT - 0.56) / 0.085, 2)) * 25;
  const mouthWiden = smoothstep(0.76, 0.96, bestT) * 28;
  const halfWidth = baseWidth + lakePulse + mouthWiden;
  return { dist: Math.sqrt(bestDistSq), t: bestT, halfWidth, cx: bestCx, cz: bestCz };
}

export function getRoadDistance(x, z) {
  const wd = buildWorldData();
  const gx = Math.floor((x + HALF_WORLD) / GRID_CELL);
  const gz = Math.floor((z + HALF_WORLD) / GRID_CELL);
  if (gx < 0 || gx >= GRID_RES || gz < 0 || gz >= GRID_RES) return 999;
  const bucket = wd.roadGrid[gz * GRID_RES + gx];
  if (bucket.length === 0) return 999;
  let bestSq = 1e9;
  for (let i = 0; i < bucket.length; i++) {
    const s = wd.allRoadSegs[bucket[i]];
    const r = pointToSegmentDistSq(x, z, s.ax, s.az, s.bx, s.bz);
    if (r.distSq < bestSq) bestSq = r.distSq;
  }
  return Math.sqrt(bestSq);
}

// Smooth Gaussian helper for sculpted hills and mountain peaks
function evaluateGaussianHill(x, z, cx, cz, rx, rz, amp) {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  return amp * Math.exp(-(dx * dx + dz * dz));
}

export function getTerrainHeight(x, z) {
  // 1. Organic island silhouette with lighthouse peninsula & southern cove
  const coastNoise = (fbm2D(x * 0.0055 + 4.2, z * 0.0055 - 2.1, 3, 501) - 0.5) * 90;
  const radial = Math.hypot(x * 0.96, (z + 18) * 1.04) + coastNoise;
  let islandMask = 1 - smoothstep(235, 345, radial);

  // Eastern peninsula reaching out to Lighthouse Point
  const lighthouseLobe = Math.exp(-(Math.pow((x - 252) / 68, 2) + Math.pow((z + 106) / 44, 2)));
  // Northern massif extension
  const northLobe = Math.exp(-(Math.pow((x + 22) / 200, 2) + Math.pow((z + 230) / 112, 2)));
  // Southern harbour cove indentation & northeast coastal bay beside the Lighthouse road
  const coveCut = Math.exp(-(Math.pow((x + 36) / 48, 2) + Math.pow((z - 228) / 52, 2)));
  const neBayCut = Math.exp(-(Math.pow((x - 224) / 76, 2) + Math.pow((z + 206) / 64, 2)));
  islandMask = clamp(Math.max(islandMask, lighthouseLobe * 0.96, northLobe * 0.92) - coveCut * 0.72 - neBayCut * 0.92, 0, 1);

  // 2. Rolling meadows base
  const macro = fbm2D(x * 0.0042 + 11, z * 0.0042 + 7, 4, 101);
  const detail = fbm2D(x * 0.018 - 3, z * 0.018 + 9, 3, 307);
  let h = -7.5 + islandMask * (13.5 + macro * 10.5 + (detail - 0.5) * 3.0);

  // 3. Sculpted vistas & hills
  // SW hillside road overlook above Lantern Village (Shot 1 vantage)
  h += evaluateGaussianHill(x, z, -182, 118, 72, 62, 17.5);
  // Windmill Hill
  h += evaluateGaussianHill(x, z, 170, -10, 62, 58, 14.0);
  // Lighthouse rocky bluff
  h += evaluateGaussianHill(x, z, 255, -110, 44, 38, 12.5);
  // Pine ridges on west flank
  h += evaluateGaussianHill(x, z, -210, -45, 78, 86, 18.0);
  h += evaluateGaussianHill(x, z, 145, -150, 66, 50, 12.0);

  // 4. Dramatic northern mountain range with snow peaks
  const ridgeDetail = ridgedNoise2D(x * 0.011 + 2.3, z * 0.011 - 1.7, 3, 911);
  let mountains = 0;
  mountains += evaluateGaussianHill(x, z, -172, -210, 74, 62, 46);
  mountains += evaluateGaussianHill(x, z, -105, -258, 72, 60, 64);
  mountains += evaluateGaussianHill(x, z, -15, -278, 80, 64, 72);
  mountains += evaluateGaussianHill(x, z, 82, -252, 74, 58, 56);
  mountains += evaluateGaussianHill(x, z, 148, -215, 62, 52, 34);
  mountains += evaluateGaussianHill(x, z, 35, -195, 58, 48, 22); // Shrine shoulder
  h += mountains * (0.72 + ridgeDetail * 0.48) * smoothstep(0.18, 0.55, islandMask);

  // 5. Carve the river valley & Mirror Lake
  const river = getRiverInfo(x, z);
  const riverBankT = 1 - smoothstep(river.halfWidth * 0.72, river.halfWidth * 2.15, river.dist);
  if (riverBankT > 0) {
    // Keep high cliff behind waterfall headwaters
    const headwaterFade = smoothstep(-212, -185, z);
    const carveAmount = riverBankT * headwaterFade;
    const riverBed = lerp(-2.7, -1.8, smoothstep(0.75, 0.0, river.t));
    h = lerp(h, riverBed, carveAmount);
  }

  // 6. Blend flat landmark plateaus so architecture sits naturally
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    if (lm.plateauY === null) continue;
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < lm.flatRadius + lm.blendRadius) {
      const t = 1 - smoothstep(lm.flatRadius, lm.flatRadius + lm.blendRadius, d);
      h = lerp(h, lm.plateauY, t);
    }
  }

  // 7. Gentle bridge approach abutments so the road climbs flush onto the Stone Bridge
  const ca = Math.cos(BRIDGE_SPEC.angle);
  const sa = Math.sin(BRIDGE_SPEC.angle);
  const halfLen = BRIDGE_SPEC.length * 0.5;
  const abut1x = BRIDGE_SPEC.x - ca * (halfLen + 1.5);
  const abut1z = BRIDGE_SPEC.z - sa * (halfLen + 1.5);
  const abut2x = BRIDGE_SPEC.x + ca * (halfLen + 1.5);
  const abut2z = BRIDGE_SPEC.z + sa * (halfLen + 1.5);
  const dA1 = Math.hypot(x - abut1x, z - abut1z);
  if (dA1 < 22) {
    h = lerp(h, BRIDGE_SPEC.baseY + 0.1, 1 - smoothstep(6, 22, dA1));
  }
  const dA2 = Math.hypot(x - abut2x, z - abut2z);
  if (dA2 < 22) {
    h = lerp(h, BRIDGE_SPEC.baseY + 0.1, 1 - smoothstep(6, 22, dA2));
  }

  return h;
}

export function getTerrainNormal(x, z, out = new THREE.Vector3()) {
  const e = 1.6;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  out.set(hL - hR, 2 * e, hD - hU).normalize();
  return out;
}

// Walkable height over the Stone Bridge arch, or null if not on bridge
export function getBridgeDeckHeight(x, z) {
  const dx = x - BRIDGE_SPEC.x;
  const dz = z - BRIDGE_SPEC.z;
  const ca = Math.cos(BRIDGE_SPEC.angle);
  const sa = Math.sin(BRIDGE_SPEC.angle);
  const localX = dx * ca + dz * sa;
  const localZ = -dx * sa + dz * ca;
  const halfLen = BRIDGE_SPEC.length * 0.5 + 1.5;
  const halfW = BRIDGE_SPEC.width * 0.5 + 0.4;
  if (Math.abs(localX) > halfLen || Math.abs(localZ) > halfW) return null;
  const u = clamp(localX / (BRIDGE_SPEC.length * 0.5), -1, 1);
  const arch = Math.cos(u * Math.PI * 0.5);
  return BRIDGE_SPEC.baseY + arch * arch * BRIDGE_SPEC.archLift;
}

export function getWalkableHeight(x, z) {
  const terrainY = getTerrainHeight(x, z);
  const bridgeY = getBridgeDeckHeight(x, z);
  if (bridgeY !== null && bridgeY > terrainY - 0.5) return bridgeY;
  // Harbour wooden pier deck
  if (x > -56 && x < -34 && z > 206 && z < 228) {
    const pierAngle = 0.62;
    const dx = x + 46;
    const dz = z - 216;
    const lx = dx * Math.cos(pierAngle) + dz * Math.sin(pierAngle);
    const lz = -dx * Math.sin(pierAngle) + dz * Math.cos(pierAngle);
    if (Math.abs(lx) < 14 && Math.abs(lz) < 3.6) return Math.max(terrainY, 1.45);
  }
  return terrainY;
}

// Biome & road color computation shared by terrain mesh, minimap, and world map
export function getTerrainColorRGB(x, z, h, slope, roadDist) {
  let r, g, b;
  const tint = (fbm2D(x * 0.015 + 5, z * 0.015 - 8, 2, 777) - 0.5) * 0.08;

  if (h < -1.2) {
    // Deep seabed / riverbed
    r = 0.14; g = 0.30; b = 0.37;
  } else if (h < 2.2) {
    // Sandy shore & river gravel
    const t = smoothstep(-1.2, 2.2, h);
    r = lerp(0.56, 0.89, t);
    g = lerp(0.52, 0.78, t);
    b = lerp(0.41, 0.56, t);
  } else if (h < 15.5) {
    // Lush valley meadow & golden sunlit grass
    const dry = fbm2D(x * 0.012 - 4, z * 0.012 + 3, 3, 419);
    const t = smoothstep(0.38, 0.72, dry);
    r = lerp(0.44, 0.72, t) + tint;
    g = lerp(0.59, 0.67, t) + tint * 0.6;
    b = lerp(0.28, 0.34, t);
  } else if (h < 34) {
    // Pine forest floor & upland scrub
    const t = smoothstep(15.5, 34, h);
    r = lerp(0.38, 0.46, t) + tint;
    g = lerp(0.51, 0.48, t) + tint * 0.5;
    b = lerp(0.27, 0.31, t);
  } else if (h < 51) {
    // Mountain rock & alpine lichen
    const t = smoothstep(34, 51, h);
    r = lerp(0.51, 0.56, t) + tint * 0.5;
    g = lerp(0.46, 0.48, t) + tint * 0.5;
    b = lerp(0.43, 0.48, t) + tint * 0.5;
  } else {
    // High peak snow with warm sunset cream tone
    const t = smoothstep(50, 56, h);
    r = lerp(0.56, 0.96, t);
    g = lerp(0.50, 0.92, t);
    b = lerp(0.49, 0.88, t);
  }

  // Steep slopes show exposed warm granite cliff faces
  const cliffT = smoothstep(0.28, 0.54, slope) * smoothstep(1.2, 5.0, h);
  if (cliffT > 0) {
    const rockR = 0.53 + tint * 0.5;
    const rockG = 0.47 + tint * 0.5;
    const rockB = 0.45 + tint * 0.5;
    r = lerp(r, rockR, cliffT * 0.92);
    g = lerp(g, rockG, cliffT * 0.92);
    b = lerp(b, rockB, cliffT * 0.92);
  }

  // Painted dirt road network with lighter worn centre track (only above water)
  if (roadDist < 7.2 && h > 1.2) {
    const roadBlend = (1 - smoothstep(4.0, 7.0, roadDist)) * smoothstep(1.2, 2.4, h);
    const centerLine = 1 - smoothstep(0.7, 2.3, roadDist);
    const roadR = lerp(0.72, 0.88, centerLine);
    const roadG = lerp(0.55, 0.74, centerLine);
    const roadB = lerp(0.36, 0.53, centerLine);
    r = lerp(r, roadR, roadBlend);
    g = lerp(g, roadG, roadBlend);
    b = lerp(b, roadB, roadBlend);
  }

  // Village cobblestone market square tint
  const dVillage = Math.hypot(x + 95, z - 45);
  if (dVillage < 20) {
    const sq = 1 - smoothstep(13, 20, dVillage);
    r = lerp(r, 0.78, sq * 0.85);
    g = lerp(g, 0.70, sq * 0.85);
    b = lerp(b, 0.59, sq * 0.85);
  }

  return [clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1)];
}

export function createTerrainMesh() {
  buildWorldData();
  const segs = 224;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const normalTmp = new THREE.Vector3();
  const colorTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z);
    pos.setY(i, h);

    getTerrainNormal(x, z, normalTmp);
    const slope = 1 - normalTmp.y;
    const roadDist = getRoadDistance(x, z);
    const [r, g, b] = getTerrainColorRGB(x, z, h, slope, roadDist);
    // Convert perceptual sRGB biome swatches to linear vertex colors for ACES tone mapping
    colorTmp.setRGB(r, g, b, THREE.SRGBColorSpace);
    colors[i * 3] = colorTmp.r;
    colors[i * 3 + 1] = colorTmp.g;
    colors[i * 3 + 2] = colorTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'terrain';
  return mesh;
}

export function createWaterAndRiver() {
  const wd = buildWorldData();
  const group = new THREE.Group();
  group.name = 'waterGroup';

  // 1. Wide animated translucent ocean plane with shoreline surf foam & warm sunset sheen (no grey horizon band)
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position;
  const oBaseY = new Float32Array(oPos.count);
  const oCols = new Float32Array(oPos.count * 3);
  const cDeep = new THREE.Color(0x1f5f7a);
  const cMid = new THREE.Color(0x2e859b);
  const cShallow = new THREE.Color(0x73c9be);
  const cSurfFoam = new THREE.Color(0xebf0e6);
  const cFarDusk = new THREE.Color(0x3b6d8a);
  const cSunSheen = new THREE.Color(0xf0b27a);
  const cTmp = new THREE.Color();
  const sunDirX = Math.sin(1.18);
  const sunDirZ = -Math.cos(1.18);

  for (let i = 0; i < oPos.count; i++) {
    const x = oPos.getX(i);
    const z = oPos.getZ(i);
    oBaseY[i] = 0;
    const dist = Math.hypot(x, z);
    if (dist < 420) {
      const h = getTerrainHeight(x, z);
      const shallowT = smoothstep(-5.5, 0.2, h);
      const surfT = smoothstep(-0.95, 0.22, h) * (1 - smoothstep(0.25, 1.35, h));
      cTmp.copy(cMid).lerp(cShallow, shallowT * 0.75);
      if (surfT > 0.01) {
        cTmp.lerp(cSurfFoam, surfT * 0.65);
      }
    } else {
      // Keep deep sea rich teal-cerulean so warm fog blends it cleanly to the golden horizon without grey mud
      const farT = smoothstep(420, 1180, dist);
      cTmp.copy(cDeep).lerp(cFarDusk, farT * 0.55);
      const sunAlign = Math.max(0, (x / dist) * sunDirX + (z / dist) * sunDirZ);
      const glint = Math.pow(sunAlign, 5) * smoothstep(380, 900, dist) * 0.32;
      if (glint > 0.005) cTmp.lerp(cSunSheen, glint);
    }
    oCols[i * 3] = cTmp.r;
    oCols[i * 3 + 1] = cTmp.g;
    oCols[i * 3 + 2] = cTmp.b;
  }
  oceanGeo.setAttribute('color', new THREE.BufferAttribute(oCols, 3));

  const oceanMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    opacity: 0.87,
    roughness: 0.18,
    metalness: 0.24,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = WATER_LEVEL;
  oceanMesh.receiveShadow = false;
  group.add(oceanMesh);

  // 2. River ribbon following the valley centerline with soft sunlit bank-foam highlights
  const pts = wd.riverPoints;
  const riverVerts = [];
  const riverIdx = [];
  const riverCols = [];
  const riverBaseMeta = [];
  const cRiverEdge = new THREE.Color(0x98d8ce);
  const cRiverMid = new THREE.Color(0x419fae);

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let tz = next[1] - prev[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const nx = -tz;
    const nz = tx;

    const u = i / (pts.length - 1);
    const baseW = lerp(11.5, 22.0, smoothstep(0.0, 0.92, u));
    const lakeW = Math.exp(-Math.pow((u - 0.56) / 0.085, 2)) * 27;
    const halfW = baseW + lakeW;
    const riverY = WATER_LEVEL + 0.12 + (1 - smoothstep(0.0, 0.16, u)) * 0.25;

    for (let s = -1; s <= 1; s++) {
      const vx = p[0] + nx * halfW * s;
      const vz = p[1] + nz * halfW * s;
      riverVerts.push(vx, riverY, vz);
      riverBaseMeta.push({ baseY: riverY, u, s });
      cTmp.copy(s === 0 ? cRiverMid : cRiverEdge);
      riverCols.push(cTmp.r, cTmp.g, cTmp.b);
    }
    if (i < pts.length - 1) {
      const row = i * 3;
      riverIdx.push(row, row + 3, row + 1, row + 1, row + 3, row + 4);
      riverIdx.push(row + 1, row + 4, row + 2, row + 2, row + 4, row + 5);
    }
  }

  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverVerts, 3));
  riverGeo.setAttribute('color', new THREE.Float32BufferAttribute(riverCols, 3));
  riverGeo.setIndex(riverIdx);
  riverGeo.computeVertexNormals();

  const riverMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    opacity: 0.8,
    roughness: 0.15,
    metalness: 0.24,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // Delicate animated water-foam ripples encircling Stone Bridge piers & Harbour pilings
  const pierFoamMat = new THREE.MeshBasicMaterial({
    color: 0xf4f2e8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const pierFoamRings = [];
  const ca = Math.cos(BRIDGE_SPEC.angle);
  const sa = Math.sin(BRIDGE_SPEC.angle);
  for (const px of [-16, 0, 16]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.4, 12), pierFoamMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(BRIDGE_SPEC.x + px * ca, WATER_LEVEL + 0.22, BRIDGE_SPEC.z + px * sa);
    ring.scale.set(1.0, 1.85, 1);
    ring.rotation.z = BRIDGE_SPEC.angle;
    group.add(ring);
    pierFoamRings.push({ mesh: ring, baseScaleX: 1.0, baseScaleY: 1.85, phase: px * 0.2 });
  }

  // 3. Mountain waterfall cascade at the river's northern headwaters (-86, -196)
  const waterfallGroup = new THREE.Group();
  const wfY = getTerrainHeight(-86, -208);
  const wfHeight = Math.max(10, wfY - WATER_LEVEL);
  const wfGeo = new THREE.PlaneGeometry(11, wfHeight, 4, 8);
  const wfMat = new THREE.MeshStandardMaterial({
    color: 0xbce8e8,
    emissive: 0x3b7a85,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.82,
    flatShading: true,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const wfMesh = new THREE.Mesh(wfGeo, wfMat);
  wfMesh.position.set(-84, WATER_LEVEL + wfHeight * 0.45, -200);
  wfMesh.rotation.y = 0.45;
  wfMesh.rotation.x = -0.22;
  waterfallGroup.add(wfMesh);

  // Foam mist puffs at base of waterfall
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2ea,
    transparent: true,
    opacity: 0.65,
    flatShading: true,
    roughness: 0.9,
  });
  const foamPuffs = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 + (i % 3) * 0.7, 0), foamMat);
    puff.position.set(-84 + (i - 2.5) * 2.4, 0.8 + (i % 2) * 0.6, -193 + Math.sin(i) * 2);
    waterfallGroup.add(puff);
    foamPuffs.push({ mesh: puff, phase: i * 1.1 });
  }
  group.add(waterfallGroup);

  function update(time) {
    // Gentle ocean wave animation
    for (let i = 0; i < oPos.count; i++) {
      const x = oPos.getX(i);
      const z = oPos.getZ(i);
      const wave =
        Math.sin(x * 0.025 + time * 1.15) * 0.24 +
        Math.cos(z * 0.021 - time * 0.92) * 0.20 +
        Math.sin((x + z) * 0.015 + time * 0.7) * 0.14;
      oPos.setY(i, oBaseY[i] + wave);
    }
    oPos.needsUpdate = true;

    // Gentle river surface ripple
    const rPos = riverGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const m = riverBaseMeta[i];
      const ripple = Math.sin(m.u * 42 - time * 3.1 + m.s * 1.4) * 0.07;
      rPos.setY(i, m.baseY + ripple);
    }
    rPos.needsUpdate = true;

    // Bobbing waterfall mist & bridge pier foam ripples
    for (let i = 0; i < foamPuffs.length; i++) {
      const fp = foamPuffs[i];
      const s = 0.85 + Math.sin(time * 2.6 + fp.phase) * 0.22;
      fp.mesh.scale.setScalar(s);
      fp.mesh.position.y = 0.9 + Math.sin(time * 2.2 + fp.phase) * 0.45;
    }
    for (let i = 0; i < pierFoamRings.length; i++) {
      const pr = pierFoamRings[i];
      const pulse = 1 + Math.sin(time * 2.2 + pr.phase) * 0.08;
      pr.mesh.scale.set(pr.baseScaleX * pulse, pr.baseScaleY * pulse, 1);
    }
  }

  return { group, oceanMesh, riverMesh, waterfallGroup, update };
}

export function createSkyAndAtmosphere(scene) {
  const rng = createRng(88421);
  const group = new THREE.Group();
  group.name = 'skyAtmosphere';

  // Default golden-hour sun direction (ENE azimuth ~68 deg, elevation ~15.5 deg)
  const sunAzimuth = 1.18; // radians from -Z toward +X
  let sunElevation = 0.27;
  const sunDir = new THREE.Vector3();

  function computeSunDir(elevRad) {
    const cosE = Math.cos(elevRad);
    sunDir.set(Math.sin(sunAzimuth) * cosE, Math.sin(elevRad), -Math.cos(sunAzimuth) * cosE).normalize();
    return sunDir;
  }
  computeSunDir(sunElevation);

  // 1. Procedural shader sky dome with smooth multi-stop sunset gradient & warm non-clipping sun disc
  const skyGeo = new THREE.SphereGeometry(1450, 24, 16);
  const skyUniforms = {
    uSunDir: { value: sunDir.clone() },
    uZenithColor: { value: new THREE.Color(0x36527a) },
    uUpperMidColor: { value: new THREE.Color(0x9b798c) },
    uLowerMidColor: { value: new THREE.Color(0xe09b7c) },
    uHorizonColor: { value: new THREE.Color(0xf2b57e) },
    uSunColor: { value: new THREE.Color(0xffc978) },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uUpperMidColor;
      uniform vec3 uLowerMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sDir = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);
        // Smooth, wide overlapping gradient stops: peach -> rose -> dusty mauve -> dusk blue
        float t1 = smoothstep(0.0, 0.24, h);
        float t2 = smoothstep(0.12, 0.50, h);
        float t3 = smoothstep(0.36, 0.90, h);
        vec3 col = mix(uHorizonColor, uLowerMidColor, t1);
        col = mix(col, uUpperMidColor, t2);
        col = mix(col, uZenithColor, t3);

        // Gentle horizontal warmth toward sun side so opposite sky blends seamlessly
        float sunSide = clamp(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sDir.x, 0.0, sDir.z))) * 0.5 + 0.5, 0.0, 1.0);
        col = mix(col, uLowerMidColor, sunSide * (1.0 - smoothstep(0.0, 0.45, h)) * 0.24);

        // Restrained warm golden sun halo & warm amber-cream solar disc (never blown white)
        float sunDot = max(dot(dir, sDir), 0.0);
        col += uSunColor * pow(sunDot, 5.0) * 0.14;
        col += vec3(1.0, 0.78, 0.46) * pow(sunDot, 28.0) * 0.18;
        float disc = smoothstep(0.9985, 0.99935, sunDot);
        col = mix(col, vec3(1.0, 0.88, 0.62), disc * 0.92);
        // Soft shoulder roll-off keeps sky warmly coloured under ACES tone mapping
        col = col / (vec3(1.0) + max(col - vec3(0.85), vec3(0.0)) * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // 2. Distant horizon mountain silhouettes surrounding the outer sea
  const distantMountains = new THREE.Group();
  const distMat = new THREE.MeshStandardMaterial({
    color: 0x9e828e,
    emissive: 0x3b2832,
    emissiveIntensity: 0.14,
    roughness: 1.0,
    metalness: 0.0,
    flatShading: true,
  });
  const ridgeCount = 26;
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2 + rng() * 0.15;
    // Leave an open sea gap to the east-southeast for pure ocean horizon
    if (a > 1.2 && a < 2.2) continue;
    const rad = 760 + rng() * 240;
    const peakH = 55 + rng() * 95 + (Math.cos(a) < -0.2 ? 40 : 0);
    const peakR = 85 + rng() * 90;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(peakR, peakH, 6 + Math.floor(rng() * 3)), distMat);
    cone.position.set(Math.sin(a) * rad, peakH * 0.42 - 12, -Math.cos(a) * rad);
    cone.rotation.y = rng() * Math.PI;
    cone.scale.set(1.3 + rng() * 0.6, 1, 0.8 + rng() * 0.5);
    distantMountains.add(cone);
  }
  group.add(distantMountains);

  // 3. Soft, painterly golden-hour cumulus clouds with fuller cream crowns & warm peach undersides
  const cloudsGroup = new THREE.Group();
  const baseCloudGeo = new THREE.SphereGeometry(1, 10, 7);
  const cPos = baseCloudGeo.attributes.position;
  const cCols = new Float32Array(cPos.count * 3);
  const cTop = new THREE.Color(0xfff6ea);
  const cBottom = new THREE.Color(0xf2c8ad);
  const cMix = new THREE.Color();
  for (let i = 0; i < cPos.count; i++) {
    const ny = clamp(cPos.getY(i) * 0.5 + 0.5, 0, 1);
    cMix.copy(cBottom).lerp(cTop, smoothstep(0.18, 0.82, ny));
    cCols[i * 3] = cMix.r;
    cCols[i * 3 + 1] = cMix.g;
    cCols[i * 3 + 2] = cMix.b;
  }
  baseCloudGeo.setAttribute('color', new THREE.BufferAttribute(cCols, 3));

  const cloudMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    fog: true,
  });
  const clouds = [];
  for (let i = 0; i < 24; i++) {
    const cluster = new THREE.Group();
    const puffs = 5 + Math.floor(rng() * 3);
    const centerIdx = Math.floor(puffs * 0.5);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(baseCloudGeo, cloudMat);
      const distFromMid = Math.abs(p - centerIdx) / Math.max(1, centerIdx);
      const rad = (13 + rng() * 13) * (1.08 - distFromMid * 0.3);
      const spreadX = (p - (puffs - 1) * 0.5) * 18 + (rng() - 0.5) * 7;
      const billowLift = (1 - distFromMid) * (3.8 + rng() * 2.5);
      const spreadY = billowLift + (rng() - 0.5) * 1.8;
      const spreadZ = (rng() - 0.5) * 11;
      puff.position.set(spreadX, spreadY, spreadZ);
      puff.scale.set(
        rad * (1.55 + rng() * 0.7),
        rad * (0.3 + (1 - distFromMid) * 0.16 + rng() * 0.1),
        rad * (0.95 + rng() * 0.45)
      );
      cluster.add(puff);
    }
    const cx = (rng() - 0.5) * 1300;
    const cy = 142 + rng() * 68;
    const cz = (rng() - 0.5) * 1300;
    cluster.position.set(cx, cy, cz);
    cluster.rotation.y = rng() * Math.PI;
    cloudsGroup.add(cluster);
    clouds.push({ mesh: cluster, speed: 1.8 + rng() * 2.0 });
  }
  group.add(cloudsGroup);

  // 4. Floating golden dust motes (soft circular dots)
  const dustCount = 220;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustMeta = [];
  for (let i = 0; i < dustCount; i++) {
    const dx = (rng() - 0.5) * 420;
    const dz = (rng() - 0.5) * 420;
    const dy = Math.max(WATER_LEVEL + 2, getTerrainHeight(dx, dz) + 2 + rng() * 20);
    dustPositions[i * 3] = dx;
    dustPositions[i * 3 + 1] = dy;
    dustPositions[i * 3 + 2] = dz;
    dustMeta.push({ baseX: dx, baseY: dy, baseZ: dz, phase: rng() * Math.PI * 2, speed: 0.4 + rng() * 0.8 });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = 32;
  dotCanvas.height = 32;
  const dotCtx = dotCanvas.getContext('2d');
  const dotGrad = dotCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dotGrad.addColorStop(0, 'rgba(255, 244, 198, 1)');
  dotGrad.addColorStop(0.5, 'rgba(255, 214, 128, 0.45)');
  dotGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  dotCtx.fillStyle = dotGrad;
  dotCtx.fillRect(0, 0, 32, 32);
  const dotTex = new THREE.CanvasTexture(dotCanvas);
  const dustMat = new THREE.PointsMaterial({
    map: dotTex,
    color: 0xffe49a,
    size: 0.85,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // 5. Flock of crisp low-poly birds with slender body & flapping wings circling lazily above the valley
  const birdsGroup = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x35262e, side: THREE.DoubleSide });
  const birdBodyGeo = new THREE.ConeGeometry(0.18, 1.35, 4);
  birdBodyGeo.rotateX(Math.PI * 0.5);
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0.48,
    2.25, 0.25, -0.25,
    0, 0, -0.68,
  ], 3));
  const birds = [];
  const flockCenters = [
    { x: -30, y: 62, z: -20, r: 68 },
    { x: 185, y: 54, z: -85, r: 58 },
  ];
  for (let i = 0; i < 16; i++) {
    const flock = flockCenters[i < 9 ? 0 : 1];
    const bird = new THREE.Group();
    const body = new THREE.Mesh(birdBodyGeo, birdMat);
    const leftWing = new THREE.Mesh(wingGeo, birdMat);
    const rightWing = new THREE.Mesh(wingGeo, birdMat);
    rightWing.scale.x = -1;
    bird.add(body, leftWing, rightWing);
    bird.scale.setScalar(0.85 + rng() * 0.45);
    birdsGroup.add(bird);
    birds.push({
      group: bird,
      leftWing,
      rightWing,
      flock,
      angle: rng() * Math.PI * 2,
      radius: flock.r * (0.65 + rng() * 0.65),
      heightOff: (rng() - 0.5) * 14,
      speed: 0.14 + rng() * 0.08,
      flapPhase: rng() * Math.PI * 2,
      flapSpeed: 5.5 + rng() * 2.5,
    });
  }
  group.add(birdsGroup);

  scene.add(group);

  function setSunElevation(deg) {
    sunElevation = THREE.MathUtils.degToRad(deg);
    computeSunDir(sunElevation);
    skyUniforms.uSunDir.value.copy(sunDir);
    // Shift sky & fog gently warmer/deeper at lower sunset angles without harsh banding
    const lowT = clamp((15.5 - deg) / 10, 0, 1);
    skyUniforms.uHorizonColor.value.setHex(0xf2b57e).lerp(new THREE.Color(0xeb8e5c), lowT);
    skyUniforms.uLowerMidColor.value.setHex(0xe09b7c).lerp(new THREE.Color(0xc97b6d), lowT);
    skyUniforms.uUpperMidColor.value.setHex(0x9b798c).lerp(new THREE.Color(0x7c5d78), lowT);
    skyUniforms.uZenithColor.value.setHex(0x36527a).lerp(new THREE.Color(0x283a61), lowT);
    if (scene.fog) {
      scene.fog.color.setHex(PALETTE.fogColor).lerp(new THREE.Color(0xd68860), lowT);
    }
    return sunDir.clone();
  }

  function update(time, dt, playerPos) {
    // Keep sky dome centered on player so horizon never clips
    if (playerPos) {
      skyMesh.position.set(playerPos.x, 0, playerPos.z);
    }
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 650) c.mesh.position.x = -650;
    }
    const dPos = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      const m = dustMeta[i];
      dPos.setXYZ(
        i,
        m.baseX + Math.sin(time * m.speed + m.phase) * 2.5,
        m.baseY + Math.cos(time * m.speed * 0.8 + m.phase) * 1.4,
        m.baseZ + Math.cos(time * m.speed * 0.6 + m.phase) * 2.5
      );
    }
    dPos.needsUpdate = true;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const bx = b.flock.x + Math.cos(b.angle) * b.radius;
      const bz = b.flock.z + Math.sin(b.angle) * b.radius;
      const by = b.flock.y + b.heightOff + Math.sin(time * 0.9 + b.flapPhase) * 2.4;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(time * b.flapSpeed + b.flapPhase) * 0.55;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }
  }

  return { group, skyMesh, sunDir, setSunElevation, update };
}

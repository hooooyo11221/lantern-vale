// Analytic terrain height, road network, river & bridge math shared by gameplay, HUD and scenery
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
function evaluateGaussianHill(x, z, cx, cz, rx, rz, amp) {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  return amp * Math.exp(-(dx * dx + dz * dz));
}
export function getTerrainHeight(x, z) {
  const coastNoise = (fbm2D(x * 0.0055 + 4.2, z * 0.0055 - 2.1, 3, 501) - 0.5) * 90;
  const radial = Math.hypot(x * 0.96, (z + 18) * 1.04) + coastNoise;
  let islandMask = 1 - smoothstep(235, 345, radial);
  const lighthouseLobe = Math.exp(-(Math.pow((x - 252) / 68, 2) + Math.pow((z + 106) / 44, 2)));
  const northLobe = Math.exp(-(Math.pow((x + 22) / 200, 2) + Math.pow((z + 230) / 112, 2)));
  const coveCut = Math.exp(-(Math.pow((x + 36) / 48, 2) + Math.pow((z - 228) / 52, 2)));
  const neBayCut = Math.exp(-(Math.pow((x - 224) / 76, 2) + Math.pow((z + 206) / 64, 2)));
  islandMask = clamp(Math.max(islandMask, lighthouseLobe * 0.96, northLobe * 0.92) - coveCut * 0.72 - neBayCut * 0.92, 0, 1);
  const macro = fbm2D(x * 0.0042 + 11, z * 0.0042 + 7, 4, 101);
  const detail = fbm2D(x * 0.018 - 3, z * 0.018 + 9, 3, 307);
  let h = -7.5 + islandMask * (13.5 + macro * 10.5 + (detail - 0.5) * 3.0);
  h += evaluateGaussianHill(x, z, -182, 118, 72, 62, 17.5);
  h += evaluateGaussianHill(x, z, 170, -10, 62, 58, 14.0);
  h += evaluateGaussianHill(x, z, 255, -110, 44, 38, 12.5);
  h += evaluateGaussianHill(x, z, -210, -45, 78, 86, 18.0);
  h += evaluateGaussianHill(x, z, 145, -150, 66, 50, 12.0);
  const ridgeDetail = ridgedNoise2D(x * 0.011 + 2.3, z * 0.011 - 1.7, 3, 911);
  let mountains = 0;
  mountains += evaluateGaussianHill(x, z, -172, -210, 74, 62, 46);
  mountains += evaluateGaussianHill(x, z, -105, -258, 72, 60, 64);
  mountains += evaluateGaussianHill(x, z, -15, -278, 80, 64, 72);
  mountains += evaluateGaussianHill(x, z, 82, -252, 74, 58, 56);
  mountains += evaluateGaussianHill(x, z, 148, -215, 62, 52, 34);
  mountains += evaluateGaussianHill(x, z, 35, -195, 58, 48, 22); // Shrine shoulder
  h += mountains * (0.72 + ridgeDetail * 0.48) * smoothstep(0.18, 0.55, islandMask);
  const river = getRiverInfo(x, z);
  const riverBankT = 1 - smoothstep(river.halfWidth * 0.72, river.halfWidth * 2.15, river.dist);
  if (riverBankT > 0) {
    const headwaterFade = smoothstep(-212, -185, z);
    const carveAmount = riverBankT * headwaterFade;
    const riverBed = lerp(-2.7, -1.8, smoothstep(0.75, 0.0, river.t));
    h = lerp(h, riverBed, carveAmount);
  }
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    if (lm.plateauY === null) continue;
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < lm.flatRadius + lm.blendRadius) {
      const t = 1 - smoothstep(lm.flatRadius, lm.flatRadius + lm.blendRadius, d);
      h = lerp(h, lm.plateauY, t);
    }
  }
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
export function getTerrainColorRGB(x, z, h, slope, roadDist) {
  let r, g, b;
  const tint = (fbm2D(x * 0.015 + 5, z * 0.015 - 8, 2, 777) - 0.5) * 0.08;
  if (h < -1.2) {
    r = 0.14; g = 0.30; b = 0.37;
  } else if (h < 2.2) {
    const t = smoothstep(-1.2, 2.2, h);
    r = lerp(0.56, 0.89, t);
    g = lerp(0.52, 0.78, t);
    b = lerp(0.41, 0.56, t);
  } else if (h < 15.5) {
    const dry = fbm2D(x * 0.012 - 4, z * 0.012 + 3, 3, 419);
    const t = smoothstep(0.38, 0.72, dry);
    r = lerp(0.44, 0.72, t) + tint;
    g = lerp(0.59, 0.67, t) + tint * 0.6;
    b = lerp(0.28, 0.34, t);
  } else if (h < 34) {
    const t = smoothstep(15.5, 34, h);
    r = lerp(0.38, 0.46, t) + tint;
    g = lerp(0.51, 0.48, t) + tint * 0.5;
    b = lerp(0.27, 0.31, t);
  } else if (h < 51) {
    const t = smoothstep(34, 51, h);
    r = lerp(0.51, 0.56, t) + tint * 0.5;
    g = lerp(0.46, 0.48, t) + tint * 0.5;
    b = lerp(0.43, 0.48, t) + tint * 0.5;
  } else {
    const t = smoothstep(50, 56, h);
    r = lerp(0.56, 0.96, t);
    g = lerp(0.50, 0.92, t);
    b = lerp(0.49, 0.88, t);
  }
  const cliffT = smoothstep(0.28, 0.54, slope) * smoothstep(1.2, 5.0, h);
  if (cliffT > 0) {
    const rockR = 0.53 + tint * 0.5;
    const rockG = 0.47 + tint * 0.5;
    const rockB = 0.45 + tint * 0.5;
    r = lerp(r, rockR, cliffT * 0.92);
    g = lerp(g, rockG, cliffT * 0.92);
    b = lerp(b, rockB, cliffT * 0.92);
  }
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

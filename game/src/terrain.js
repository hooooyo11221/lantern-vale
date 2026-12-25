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

  // 1. Wide animated ocean plane with per-pixel wave ripples, golden sunset reflection band & coastal shallows
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position;
  const oBaseY = new Float32Array(oPos.count);
  const oWaveAmp = new Float32Array(oPos.count);
  const oCols = new Float32Array(oPos.count * 3);
  const cDeep = new THREE.Color(0x1b5672);
  const cMid = new THREE.Color(0x287d95);
  const cShallow = new THREE.Color(0x69c4ba);
  const cSurfFoam = new THREE.Color(0xedf2e8);
  const cFarDusk = new THREE.Color(0x346484);
  const cSunSheen = new THREE.Color(0xf2b476);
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
      oWaveAmp[i] = lerp(0.16, 1.0, smoothstep(0.4, -4.5, h));
      const shallowT = smoothstep(-5.8, 0.2, h);
      const surfT = smoothstep(-0.95, 0.22, h) * (1 - smoothstep(0.25, 1.35, h));
      cTmp.copy(cMid).lerp(cShallow, shallowT * 0.78);
      if (surfT > 0.01) {
        cTmp.lerp(cSurfFoam, surfT * 0.65);
      }
      if (dist > 220) {
        const sunAlign = Math.max(0, (x / dist) * sunDirX + (z / dist) * sunDirZ);
        const nearGlint = Math.pow(sunAlign, 6) * smoothstep(220, 420, dist) * 0.16;
        if (nearGlint > 0.005) cTmp.lerp(cSunSheen, nearGlint);
      }
    } else {
      oWaveAmp[i] = 1.0;
      // Keep deep sea rich teal-cerulean so warm fog blends it cleanly to the golden horizon without grey mud
      const farT = smoothstep(420, 1180, dist);
      cTmp.copy(cDeep).lerp(cFarDusk, farT * 0.55);
      const sunAlign = Math.max(0, (x / dist) * sunDirX + (z / dist) * sunDirZ);
      const glint = Math.pow(sunAlign, 5) * smoothstep(380, 900, dist) * 0.34;
      if (glint > 0.005) cTmp.lerp(cSunSheen, glint);
    }
    oCols[i * 3] = cTmp.r;
    oCols[i * 3 + 1] = cTmp.g;
    oCols[i * 3 + 2] = cTmp.b;
  }
  oceanGeo.setAttribute('color', new THREE.BufferAttribute(oCols, 3));

  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(Math.sin(1.18) * Math.cos(0.27), Math.sin(0.27), -Math.cos(1.18) * Math.cos(0.27)).normalize() },
    uFogColor: { value: new THREE.Color(PALETTE.fogColor) },
    uFogDensity: { value: 0.00142 },
    uNightMix: { value: 0.0 },
    uHorizonReflDay: { value: new THREE.Color(0xf0b17a) },
    uHorizonReflNight: { value: new THREE.Color(0x283666) },
  };
  const oceanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: oceanUniforms,
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vColor = color;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNightMix;
      uniform vec3 uHorizonReflDay;
      uniform vec3 uHorizonReflNight;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vec2 p = vWorldPos.xz;
        float detailFade = 1.0 - smoothstep(150.0, 620.0, vFogDepth);

        // Multi-scale animated water ripples for lively open-sea texture & wave facets
        float w1 = sin(p.x * 0.082 + p.y * 0.052 + uTime * 1.3);
        float w2 = cos(p.x * 0.058 - p.y * 0.094 - uTime * 1.0);
        float w3 = sin(p.x * 0.165 - p.y * 0.135 + uTime * 2.05);
        float w4 = cos(p.x * 0.265 + p.y * 0.225 - uTime * 2.55);

        float nx = w1 * 0.068 + w2 * 0.022 + (w3 * 0.048 + w4 * 0.032) * detailFade;
        float nz = w2 * 0.068 - w1 * 0.022 + (-w3 * 0.044 + w4 * 0.030) * detailFade;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float waveShade = clamp(0.5 + (w1 * 0.45 + w2 * 0.35 + w3 * 0.28 * detailFade) * 0.55, 0.0, 1.0);
        vec3 baseCol = mix(vColor * 0.78, vColor * 1.20, waveShade);
        baseCol = mix(baseCol, baseCol * vec3(0.22, 0.30, 0.54), uNightMix);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.1);
        vec3 skyRefl = mix(uHorizonReflDay, uHorizonReflNight, uNightMix);
        vec3 col = mix(baseCol, skyRefl, fresnel * 0.40);

        // Shimmering golden sunset (or silver moon) reflection band broken naturally across waves
        vec3 L = normalize(uSunDir);
        vec3 R = reflect(-V, N);
        float sunBroad = pow(max(dot(R, L), 0.0), 9.0);
        float sunSpark = pow(max(dot(R, L), 0.0), 56.0);

        vec2 viewXZ = normalize(vWorldPos.xz - cameraPosition.xz);
        vec2 sunXZ = normalize(L.xz);
        float azAlign = max(dot(viewXZ, sunXZ), 0.0);
        float distMask = smoothstep(28.0, 185.0, vFogDepth);
        float rippleMask = smoothstep(-0.22, 0.72, w1 * 0.52 + w3 * 0.48 * detailFade + 0.14);
        float bandBroad = pow(azAlign, 9.0) * distMask * (0.50 + 0.50 * rippleMask);
        float bandSpark = pow(azAlign, 36.0) * distMask * smoothstep(0.15, 0.76, w1 * 0.48 + w3 * 0.52);

        vec3 reflTint = mix(vec3(1.0, 0.64, 0.24), vec3(0.45, 0.62, 0.95), uNightMix);
        vec3 sparkTint = mix(vec3(1.0, 0.88, 0.52), vec3(0.76, 0.86, 1.0), uNightMix);
        float reflScale = 1.0 - uNightMix * 0.55;
        col += reflTint * (sunBroad * 0.62 + bandBroad * 0.48) * reflScale;
        col += sparkTint * (sunSpark * 1.05 + bandSpark * 0.84) * reflScale;

        // Subtle sunlit white sea-foam wave crests in mid/near open water
        float crest = smoothstep(0.56, 0.90, w1 * 0.44 + w2 * 0.36 + w3 * 0.34) * detailFade * (1.0 - uNightMix * 0.65);
        col = mix(col, vec3(0.96, 0.95, 0.90), crest * 0.34);

        // Exponential fog matching scene.fog
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = WATER_LEVEL;
  oceanMesh.receiveShadow = false;
  group.add(oceanMesh);

  // 1b. Crisp animated coastal surf foam ribbon hugging the island shoreline (marching-squares contour)
  const surfVerts = [];
  const surfEdge = [];
  const surfPhase = [];
  const surfIdx = [];
  {
    const step = 6;
    const minC = -366;
    const cells = 122; // -366 .. +366
    const stride = cells + 1;
    const hGrid = new Float32Array(stride * stride);
    for (let iz = 0; iz <= cells; iz++) {
      const gz = minC + iz * step;
      for (let ix = 0; ix <= cells; ix++) {
        const gx = minC + ix * step;
        hGrid[iz * stride + ix] = getTerrainHeight(gx, gz);
      }
    }
    const foamY = WATER_LEVEL + 0.16;
    const addEdgePt = (x0, z0, h0, x1, z1, h1, out) => {
      if ((h0 <= 0 && h1 > 0) || (h0 > 0 && h1 <= 0)) {
        const t = clamp(-h0 / (h1 - h0 || 1e-5), 0, 1);
        out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
      }
    };
    for (let iz = 0; iz < cells; iz++) {
      const z0 = minC + iz * step;
      const z1 = z0 + step;
      for (let ix = 0; ix < cells; ix++) {
        const x0 = minC + ix * step;
        const x1 = x0 + step;
        const h00 = hGrid[iz * stride + ix];
        const h10 = hGrid[iz * stride + ix + 1];
        const h01 = hGrid[(iz + 1) * stride + ix];
        const h11 = hGrid[(iz + 1) * stride + ix + 1];
        const minH = Math.min(h00, h10, h01, h11);
        const maxH = Math.max(h00, h10, h01, h11);
        if (minH >= 0 || maxH <= 0) continue;

        const cx = x0 + step * 0.5;
        const cz = z0 + step * 0.5;
        // Skip interior river banks & Mirror Lake where riverMesh sits slightly higher
        if (cz < 224 && Math.hypot(cx, cz) < 255) {
          const rv = getRiverInfo(cx, cz);
          if (rv.dist < rv.halfWidth * 1.25) continue;
        }

        const cross = [];
        addEdgePt(x0, z0, h00, x1, z0, h10, cross);
        addEdgePt(x1, z0, h10, x1, z1, h11, cross);
        addEdgePt(x1, z1, h11, x0, z1, h01, cross);
        addEdgePt(x0, z1, h01, x0, z0, h00, cross);
        if (cross.length < 2) continue;

        const [ax, az] = cross[0];
        const [bx, bz] = cross[1];
        const dx = bx - ax;
        const dz = bz - az;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.25) continue;

        // Seaward normal pointing downhill toward water (h < 0)
        let nx = -dz / segLen;
        let nz = dx / segLen;
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (getTerrainHeight(mx + nx * 2.0, mz + nz * 2.0) > getTerrainHeight(mx - nx * 2.0, mz - nz * 2.0)) {
          nx = -nx;
          nz = -nz;
        }

        const baseV = surfVerts.length / 3;
        const phA = (ax * 0.13 + az * 0.11);
        const phB = (bx * 0.13 + bz * 0.11);
        // 3 cross-shore rows: shore edge (-0.6m), surf crest (+1.8m), outer sea wash (+7.2m)
        const offsets = [-0.6, 1.8, 7.2];
        const edges = [0.0, 0.32, 1.0];
        for (let r = 0; r < 3; r++) {
          const off = offsets[r];
          surfVerts.push(ax + nx * off, foamY, az + nz * off);
          surfEdge.push(edges[r]);
          surfPhase.push(phA);
          surfVerts.push(bx + nx * off, foamY, bz + nz * off);
          surfEdge.push(edges[r]);
          surfPhase.push(phB);
        }
        surfIdx.push(baseV, baseV + 1, baseV + 2, baseV + 1, baseV + 3, baseV + 2);
        surfIdx.push(baseV + 2, baseV + 3, baseV + 4, baseV + 3, baseV + 5, baseV + 4);
      }
    }
  }
  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(surfVerts, 3));
  surfGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(surfEdge, 1));
  surfGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(surfPhase, 1));
  surfGeo.setIndex(surfIdx);
  const surfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: oceanUniforms.uTime,
      uFogColor: oceanUniforms.uFogColor,
      uFogDensity: oceanUniforms.uFogDensity,
      uNightMix: oceanUniforms.uNightMix,
    },
    vertexShader: `
      attribute float aEdge;
      attribute float aPhase;
      varying float vEdge;
      varying float vPhase;
      varying float vFogDepth;
      void main() {
        vEdge = aEdge;
        vPhase = aPhase;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNightMix;
      varying float vEdge;
      varying float vPhase;
      varying float vFogDepth;
      void main() {
        float wash = sin(vPhase - uTime * 2.1) * 0.08;
        float mainBand = smoothstep(0.0, 0.24, vEdge) * (1.0 - smoothstep(0.32 + wash, 0.85, vEdge));
        float outerLace = smoothstep(0.48 + wash, 0.62 + wash, vEdge) * (1.0 - smoothstep(0.68 + wash, 0.98, vEdge));
        float breakup = 0.72 + 0.28 * sin(vPhase * 2.3 + uTime * 1.4);
        float alpha = clamp((mainBand * 0.88 + outerLace * 0.48) * breakup, 0.0, 0.92) * (1.0 - uNightMix * 0.45);
        vec3 foamCol = mix(vec3(0.96, 0.94, 0.88), vec3(0.55, 0.66, 0.88), uNightMix);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        foamCol = mix(foamCol, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(foamCol, alpha * (1.0 - clamp(fogFactor, 0.0, 1.0)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const surfFoamMesh = new THREE.Mesh(surfGeo, surfMat);
  surfFoamMesh.renderOrder = 2;
  group.add(surfFoamMesh);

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

  function setSunDir(dir) {
    oceanUniforms.uSunDir.value.copy(dir).normalize();
  }

  function setNightMode(enabled) {
    oceanUniforms.uNightMix.value = enabled ? 1.0 : 0.0;
  }

  function update(time, fog = null) {
    oceanUniforms.uTime.value = time;
    if (fog) {
      oceanUniforms.uFogColor.value.copy(fog.color);
      oceanUniforms.uFogDensity.value = fog.density ?? 0.00142;
    }

    // Gentle ocean wave animation (damped near shore so surf ribbon stays flush)
    for (let i = 0; i < oPos.count; i++) {
      const x = oPos.getX(i);
      const z = oPos.getZ(i);
      const wave = (
        Math.sin(x * 0.025 + time * 1.15) * 0.24 +
        Math.cos(z * 0.021 - time * 0.92) * 0.20 +
        Math.sin((x + z) * 0.015 + time * 0.7) * 0.14
      ) * oWaveAmp[i];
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

  return { group, oceanMesh, surfFoamMesh, riverMesh, waterfallGroup, setSunDir, setNightMode, update };
}

export function createSkyAndAtmosphere(scene) {
  const rng = createRng(88421);
  const group = new THREE.Group();
  group.name = 'skyAtmosphere';

  // Default golden-hour sun direction (ENE azimuth ~68 deg, elevation ~15.5 deg)
  const sunAzimuth = 1.18; // radians from -Z toward +X
  let sunElevation = 0.27;
  const sunDir = new THREE.Vector3();
  // Pale silver moon high in the NNE night sky (visible cleanly in open upper-right sky during finale night)
  const moonDir = new THREE.Vector3(0.47, 0.45, -0.76).normalize();

  function computeSunDir(elevRad) {
    const cosE = Math.cos(elevRad);
    sunDir.set(Math.sin(sunAzimuth) * cosE, Math.sin(elevRad), -Math.cos(sunAzimuth) * cosE).normalize();
    return sunDir;
  }
  computeSunDir(sunElevation);

  // 1. Procedural shader sky dome with smooth multi-stop sunset gradient, night sky mode & crisp moon/sun disc
  const skyGeo = new THREE.SphereGeometry(1450, 24, 16);
  const skyUniforms = {
    uSunDir: { value: sunDir.clone() },
    uMoonDir: { value: moonDir.clone() },
    uNightMix: { value: 0.0 },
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
      uniform vec3 uMoonDir;
      uniform float uNightMix;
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
        // Smooth, wide overlapping gradient stops: peach -> rose -> dusty mauve -> dusk blue (or midnight indigo at night)
        float t1 = smoothstep(0.0, 0.24, h);
        float t2 = smoothstep(0.12, 0.50, h);
        float t3 = smoothstep(0.36, 0.90, h);
        vec3 col = mix(uHorizonColor, uLowerMidColor, t1);
        col = mix(col, uUpperMidColor, t2);
        col = mix(col, uZenithColor, t3);

        float dayMask = 1.0 - uNightMix;

        // Gentle horizontal warmth toward sun side so opposite sky blends seamlessly (dusk only)
        float sunSide = clamp(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sDir.x, 0.0, sDir.z))) * 0.5 + 0.5, 0.0, 1.0);
        col = mix(col, uLowerMidColor, sunSide * (1.0 - smoothstep(0.0, 0.45, h)) * 0.24 * dayMask);

        // Restrained warm golden sun halo & warm amber-cream solar disc (never blown white; removed at night)
        float sunDot = max(dot(dir, sDir), 0.0);
        col += uSunColor * pow(sunDot, 5.0) * 0.14 * dayMask;
        col += vec3(1.0, 0.78, 0.46) * pow(sunDot, 28.0) * 0.18 * dayMask;
        float disc = smoothstep(0.9985, 0.99935, sunDot) * dayMask;
        col = mix(col, vec3(1.0, 0.88, 0.62), disc * 0.92);

        // Soft silver moon glow & small luminous moon disc during finale night
        if (uNightMix > 0.001) {
          vec3 mDir = normalize(uMoonDir);
          float moonDot = max(dot(dir, mDir), 0.0);
          col += vec3(0.34, 0.46, 0.78) * pow(moonDot, 16.0) * 0.18 * uNightMix;
          col += vec3(0.65, 0.76, 0.98) * pow(moonDot, 140.0) * 0.22 * uNightMix;
          float moonDisc = smoothstep(0.99945, 0.99976, moonDot) * uNightMix;
          col = mix(col, vec3(0.94, 0.96, 1.0), moonDisc * 0.95);
        }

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

  // 4b. Lightweight starfield dome (hidden during golden-hour dusk, visible during finale night)
  const starRng = createRng(55907);
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starPalette = [0xf2f6ff, 0xd4e2ff, 0xfff1d2, 0xc8dcff];
  const starColTmp = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = starRng() * Math.PI * 2;
    const elev = 0.08 + Math.pow(starRng(), 0.78) * 0.86; // y in [0.08..0.94]
    const horiz = Math.sqrt(Math.max(0.01, 1 - elev * elev));
    const rad = 1340;
    starPositions[i * 3] = Math.cos(theta) * horiz * rad;
    starPositions[i * 3 + 1] = elev * rad;
    starPositions[i * 3 + 2] = Math.sin(theta) * horiz * rad;
    const bright = 0.58 + starRng() * 0.42;
    starColTmp.setHex(starPalette[Math.floor(starRng() * starPalette.length)]).multiplyScalar(bright);
    starColors[i * 3] = starColTmp.r;
    starColors[i * 3 + 1] = starColTmp.g;
    starColors[i * 3 + 2] = starColTmp.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    map: dotTex,
    vertexColors: true,
    size: 4.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const starsPoints = new THREE.Points(starGeo, starMat);
  starsPoints.visible = false;
  group.add(starsPoints);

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

  let nightMode = false;

  function setNightMode(enabled) {
    nightMode = !!enabled;
    if (nightMode) {
      skyUniforms.uNightMix.value = 1.0;
      // Calibrated for direct ShaderMaterial output so zenith reads deep midnight indigo & horizon deep blue-violet
      skyUniforms.uZenithColor.value.setHex(0x2b3c68);
      skyUniforms.uUpperMidColor.value.setHex(0x405487);
      skyUniforms.uLowerMidColor.value.setHex(0x5b6799);
      skyUniforms.uHorizonColor.value.setHex(0x7678a5);
      if (scene.background) scene.background.setHex(0x161b38);
      if (scene.fog) scene.fog.color.setHex(0x2b2f5e);
      cloudMat.color.setHex(0x3a4268);
      cloudMat.opacity = 0.36;
      distMat.color.setHex(0x23284a);
      distMat.emissive.setHex(0x0c1026);
      distMat.emissiveIntensity = 0.2;
      dustMat.color.setHex(0xffd878);
      dustMat.opacity = 0.58;
      starsPoints.visible = true;
      birdsGroup.visible = false;
      return moonDir.clone();
    }
    skyUniforms.uNightMix.value = 0.0;
    if (scene.background) scene.background.setHex(PALETTE.skyHorizon);
    cloudMat.color.setHex(0xffffff);
    cloudMat.opacity = 0.74;
    distMat.color.setHex(0x9e828e);
    distMat.emissive.setHex(0x3b2832);
    distMat.emissiveIntensity = 0.14;
    dustMat.color.setHex(0xffe49a);
    dustMat.opacity = 0.46;
    starsPoints.visible = false;
    birdsGroup.visible = true;
    return setSunElevation(THREE.MathUtils.radToDeg(sunElevation));
  }

  function setSunElevation(deg) {
    if (deg < 0) {
      return setNightMode(true);
    }
    if (nightMode) {
      nightMode = false;
      skyUniforms.uNightMix.value = 0.0;
      if (scene.background) scene.background.setHex(PALETTE.skyHorizon);
      cloudMat.color.setHex(0xffffff);
      cloudMat.opacity = 0.74;
      distMat.color.setHex(0x9e828e);
      distMat.emissive.setHex(0x3b2832);
      distMat.emissiveIntensity = 0.14;
      dustMat.color.setHex(0xffe49a);
      dustMat.opacity = 0.46;
      starsPoints.visible = false;
      birdsGroup.visible = true;
    }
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
    // Keep sky dome & starfield centered on player so horizon never clips
    if (playerPos) {
      skyMesh.position.set(playerPos.x, 0, playerPos.z);
      starsPoints.position.set(playerPos.x, 0, playerPos.z);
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

    if (birdsGroup.visible) {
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
  }

  return { group, skyMesh, sunDir, moonDir, setSunElevation, setNightMode, update };
}

// All seven landmarks: data-driven builders (buildHouse/buildStall/buildLanternPost), animated details & grazing wildlife
import * as THREE from 'three';
import { BRIDGE_SPEC, LANDMARK_BY_ID, PALETTE, WATER_LEVEL } from './config.js';
import { createRng } from './random.js';
import { getBridgeDeckHeight, getTerrainHeight } from './terrain.js';
import { createGlowTexture } from './glow.js';
import { createVillageCrowd, VILLAGER_DIALOGUE_LINES } from './villagers.js';
export { VILLAGER_DIALOGUE_LINES };
const PI2 = Math.PI * 0.5, PI4 = Math.PI * 0.25;
function createMat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, flatShading: true, roughness: o.r ?? 0.86, metalness: o.m ?? 0.04,
    emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 0, transparent: !!o.tr,
    opacity: o.op ?? 1, depthWrite: o.dw ?? true, side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
  });
}
function addGroup(parent, pos, rotY = 0, name = '') {
  const g = new THREE.Group();
  if (name) g.name = name;
  if (pos) g.position.set(pos[0], pos[1], pos[2]);
  if (rotY) g.rotation.y = rotY;
  parent.add(g);
  return g;
}
function placeMesh(parent, geo, mat, pos, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  if (o.c) m.castShadow = true;
  if (o.r) m.receiveShadow = true;
  parent.add(m);
  return m;
}
function makeGeo(k, d) {
  if (k === 'b') return new THREE.BoxGeometry(d[0], d[1], d[2]);
  if (k === 'c') return new THREE.CylinderGeometry(d[0], d[1], d[2], d[3] ?? 8);
  if (k === 'k') return new THREE.ConeGeometry(d[0], d[1], d[2] ?? 6);
  if (k === 'o') return new THREE.OctahedronGeometry(d, 0);
  if (k === 'd') return new THREE.DodecahedronGeometry(d, 0);
  return new THREE.TorusGeometry(d[0], d[1], d[2] ?? 5, d[3] ?? 16);
}
export function createLandmarks(scene) {
  const rng = createRng(77123);
  const group = new THREE.Group();
  group.name = 'landmarks';
  const glowTex = createGlowTexture();
  const animated = [];
  // ---- Shared Materials ----
  const MAT_SPECS = {
    wc: [PALETTE.wallCream], ww: [PALETTE.wallWarm], tm: [PALETTE.timberDark, { r: 0.9 }], tl: [0x9a6d45, { r: 0.88 }],
    st: [PALETTE.stoneWarm, { r: 0.92 }], sd: [PALETTE.stoneDark, { r: 0.94 }],
    rr: [PALETTE.roofTerracotta, { r: 0.8 }], rs: [PALETTE.roofSlate, { r: 0.82 }], ro: [PALETTE.roofOchre, { r: 0.82 }],
    wg: [0xffe69c, { e: 0xffb842, ei: 1.55, r: 0.25 }], gd: [PALETTE.goldAccent, { r: 0.38, m: 0.45 }],
    sr: [PALETTE.shrineRed, { r: 0.65 }], sk: [PALETTE.shrineDark, { r: 0.78 }], br: [PALETTE.barnRed, { r: 0.8 }],
    wh: [0xf5ede0, { r: 0.82 }], ir: [0x323038, { r: 0.65, m: 0.45 }],
    lb: [0xffe9a4, { e: 0xffba42, ei: 1.55, r: 0.25 }],
    sm: [0xf9eadb, { e: 0xe3bd9d, ei: 0.45, tr: 1, op: 0.27, dw: false, r: 1 }],
    lf: [0x528044, { r: 0.9 }], fw: [0xf28d4b, { r: 0.75 }], fg: [0xffd25a, { r: 0.75 }], pt: [0xb9623b, { r: 0.82 }],
    wk: [0xc89656, { r: 0.9 }], fr: [0xd84c35], fl: [0xf0bc48], cb: [0x4a8294], so: [0x524b46, { r: 0.7 }],
    pk: [0xe3722b, { r: 0.78 }], wt: [0xf0c95e, { r: 0.92 }], cv: [0xf7ead0, { r: 0.9, ds: 1 }],
    cr: [0xa67647], hl: [0x7d4c2c], wl: [0xf7f1e5, { r: 0.94 }], df: [0x3a322d], se: [0xf7ead6, { r: 0.4 }], dr: [0xb27a49],
  };
  const M = Object.fromEntries(Object.entries(MAT_SPECS).map(([k, [col, o]]) => [k, createMat(col, o)]));
  const roofKeys = ['rr', 'rs', 'ro'];
  const buildParts = (p, specs) => specs.map(([k, d, pos, mat, o]) =>
    placeMesh(p, makeGeo(k, d), typeof mat === 'string' ? M[mat] : mat, pos, o)
  );
  // ---- Shared Architectural Builders ----
  const lanternGlowSprites = [];
  function buildLanternGlow(p, x, y, z, scale = 1.7, op = 0.34, track = true) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc960, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    p.add(sp);
    if (track) lanternGlowSprites.push({ sp, baseScale: scale, baseOpacity: op });
    return sp;
  }
  function buildMullionedWindow(p, x, y, z, rotY, w = 1.2, h = 1.3, fb = false) {
    const g = addGroup(p, [x, y, z], rotY);
    const pts = [
      ['b', [w + 0.24, h + 0.24, 0.14], [0, 0, 0], 'tm'], ['b', [w, h, 0.18], [0, 0, 0], 'wg'],
      ['b', [0.09, h + 0.04, 0.22], [0, 0, 0], 'tm'], ['b', [w + 0.04, 0.09, 0.22], [0, 0, 0], 'tm'],
      ['b', [w + 0.34, 0.14, 0.3], [0, -h * 0.5 - 0.11, 0.08], 'sd'],
    ];
    if (fb) {
      pts.push(['b', [w + 0.06, 0.24, 0.28], [0, -h * 0.5 - 0.22, 0.18], 'tl'], ['b', [w, 0.16, 0.22], [0, -h * 0.5 - 0.07, 0.18], 'lf']);
      for (let b = -1; b <= 1; b++) pts.push(['d', 0.09, [b * w * 0.28, -h * 0.5 + 0.03, 0.22], b === 0 ? 'fg' : 'fw']);
    }
    buildParts(g, pts);
  }
  function buildLanternPost(p, pos, { poleH = 3.6, bulbY = 3.45, capY = 3.9, bulbR = 0.42, glowScale = 1.7, c = 1 } = {}) {
    const post = addGroup(p, pos);
    const pts = [['c', [0.1, 0.15, poleH, 5], [0, poleH * 0.5, 0], 'ir', { c }], ['o', bulbR, [0, bulbY, 0], 'lb']];
    if (capY !== null) pts.push(['k', [bulbR * 1.3, 0.42, 5], [0, capY, 0], 'ir']);
    buildParts(post, pts);
    return { post, sp: buildLanternGlow(post, 0, bulbY, 0, glowScale, 0.34) };
  }
  function buildRailRing(p, rad, y, n, h, mk, cyl = false) {
    const pts = [['t', [rad, 0.1, 5, 16], [0, y + h * 0.5, 0], mk, { rot: [PI2, 0, 0] }]];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([cyl ? 'c' : 'b', cyl ? [0.06, 0.06, h, 5] : [0.18, h, 0.18], [Math.sin(a) * rad, y, Math.cos(a) * rad], mk]);
    }
    buildParts(p, pts);
  }
  const smokeParticles = [];
  function buildHouse(p, cfg) {
    const { x, z, rotY = 0, w, d, h, roofKey, chim = false, sign = null, wallKey = null, simple = false } = cfg;
    const c = addGroup(p, [x, cfg.y ?? getTerrainHeight(x, z), z], rotY);
    if (simple) {
      const rh = cfg.roofH ?? 3.3;
      const pts = [
        ['b', [w, h, d], [0, h * 0.5, 0], wallKey || 'ww', { c: 1 }],
        ['k', [Math.hypot(w, d) * 0.61, rh, 4], [0, h + rh * 0.45, 0], roofKey, { rot: [0, PI4, 0], s: cfg.roofScale || [1, 1, 1], c: 1 }],
      ];
      if (cfg.chimPos) pts.push(['b', [0.85, 2.2, 0.85], cfg.chimPos, 'st']);
      if (cfg.doorPos) pts.push(['b', [1.2, 2.15, 0.2], cfg.doorPos, 'tm']);
      if (cfg.lanternPos) pts.push(['o', 0.24, cfg.lanternPos, 'lb']);
      buildParts(c, pts);
      for (const win of cfg.windows || []) {
        if (win.m) buildMullionedWindow(c, win.x, win.y, win.z, win.rotY, win.w, win.h, false);
        else buildParts(c, [['b', [win.w, win.h, 0.2], [win.x, win.y, win.z], 'wg']]);
      }
      return c;
    }
    const wall = wallKey || (rng() > 0.45 ? 'wc' : 'ww'), roofH = Math.min(w, d) * 0.56 + 1.0, hd = d * 0.5;
    const pts = [
      ['b', [w + 0.5, 2.4, d + 0.5], [0, -0.6, 0], 'sd', { r: 1 }],
      ['b', [w, h, d], [0, h * 0.5 + 0.4, 0], wall, { c: 1, r: 1 }],
      ['b', [w + 0.46, 0.24, d + 0.46], [0, h + 0.42, 0], 'tm'],
      ['b', [1.75, 0.24, 0.65], [0, 0.48, hd + 0.25], 'st'], ['b', [1.56, 2.48, 0.16], [0, 1.64, hd + 0.04], 'tm'],
      ['b', [1.26, 2.26, 0.2], [0, 1.56, hd + 0.06], 'tl'], ['d', 0.08, [0.42, 1.52, hd + 0.2], 'gd'],
      ['b', [2.15, 0.16, 0.95], [0, 2.98, hd + 0.42], roofKey, { rot: [0.24, 0, 0], c: 1 }],
      ['b', [0.48, 0.08, 0.08], [1.05, 2.95, hd + 0.22], 'ir', { rot: [0, PI2, 0] }],
      ['k', [0.28, 0.18, 5], [1.05, 2.86, hd + 0.36], 'ir'], ['o', 0.24, [1.05, 2.62, hd + 0.36], 'lb'],
    ];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(['b', [0.32, h + 0.1, 0.32], [sx * (w * 0.5 + 0.02), h * 0.5 + 0.4, sz * (hd + 0.02)], 'tm']);
    if (sign) {
      pts.push(
        ['b', [0.1, 0.1, 1.05], [-1.35, 3.15, hd + 0.52], 'ir'],
        sign === 'shield' ? ['c', [0.36, 0.24, 0.1, 6], [-1.35, 2.75, hd + 0.82], 'tl', { rot: [PI2, 0, 0] }]
          : ['b', [0.7, 0.54, 0.09], [-1.35, 2.75, hd + 0.82], 'tl'],
        ['o', 0.16, [-1.35, 2.75, hd + 0.88], 'gd'],
      );
    }
    buildParts(c, pts);
    placeMesh(c, new THREE.ConeGeometry(Math.hypot(w, d) * 0.56, roofH, 4).rotateY(PI4), M[roofKey], [0, h + 0.4 + roofH * 0.5 - 0.15, 0], { s: [(w / Math.min(w, d)) * 0.88, 1, (d / Math.min(w, d)) * 0.88], c: 1, r: 1 });
    const wy = h * 0.63;
    for (const [wx, wz, ry, ww, wh, fb] of [[-w * 0.28, hd + 0.04, 0, 1.15, 1.22, 1], [w * 0.28, hd + 0.04, 0, 1.15, 1.22, 1], [0, -hd - 0.04, 0, 1.12, 1.18, 0], [w * 0.5 + 0.04, 0, PI2, 1.12, 1.18, 0], [-w * 0.5 - 0.04, 0, PI2, 1.12, 1.18, 0]]) {
      buildMullionedWindow(c, wx, wy, wz, ry, ww, wh, !!fb);
    }
    if (chim) {
      const cx = w * 0.25, cy = h + roofH * 0.62, cz = -d * 0.18;
      buildParts(c, [['b', [0.95, 2.6, 0.95], [cx, cy, cz], 'st', { c: 1 }], ['b', [1.18, 0.26, 1.18], [cx, cy + 1.32, cz], 'sd']]);
      const top = new THREE.Vector3(cx, cy + 1.5, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(c.position);
      for (let s = 0; s < 4; s++) {
        smokeParticles.push({ mesh: placeMesh(p, makeGeo('d', 0.36), M.sm), origin: top.clone(), offset: s * 0.25 + rng() * 0.1, speed: 0.14 + rng() * 0.04 });
      }
    }
    return c;
  }
  // ---- 1. Lantern Village (-95, 45) ----
  const villageGroup = addGroup(group, null, 0, 'lanternVillage');
  const { x: vx, z: vz } = LANDMARK_BY_ID.village;
  const vy = getTerrainHeight(vx, vz);
  const houseLayout = [
    [-116, 26, 0.55, 8.2, 6.4, 4.6, 0, 1, 'shield'], [-124, 42, 1.35, 7.6, 6.0, 4.2, 1, 1, null],
    [-118, 60, 2.15, 8.8, 6.8, 4.8, 2, 1, 'plaque'], [-100, 74, 2.95, 8.0, 6.2, 4.4, 0, 0, null],
    [-78, 72, -2.55, 7.8, 6.5, 4.5, 1, 1, null], [-66, 56, -1.75, 8.4, 6.4, 4.6, 0, 1, 'shield'],
    [-68, 34, -1.10, 7.4, 5.8, 4.1, 2, 0, 'plaque'], [-76, 17, -0.45, 8.6, 6.6, 5.0, 0, 1, null],
    [-114, 12, 0.35, 7.5, 6.0, 4.3, 1, 0, null], [-132, 54, 1.15, 7.2, 5.6, 4.0, 2, 1, null],
    [-86, 86, 3.05, 7.8, 6.0, 4.2, 0, 0, null], [-60, 42, -1.45, 7.4, 5.8, 4.3, 1, 1, null],
  ];
  for (const [x, z, rotY, w, d, h, rm, chim, sign] of houseLayout) {
    buildHouse(villageGroup, { x, z, rotY, w, d, h, roofKey: roofKeys[rm], chim: !!chim, sign });
  }
  const clockHands = [];
  function buildClockTower(p, tx, tz) {
    const t = addGroup(p, [tx, getTerrainHeight(tx, tz), tz]);
    const pts = [
      ['b', [7.6, 2, 7.6], [0, 0.6, 0], 'sd', { r: 1 }], ['b', [6.6, 14.5, 6.6], [0, 7, 0], 'st', { c: 1, r: 1 }],
      ['b', [2.3, 3.6, 0.3], [0, 2.2, 3.28], 'sd'], ['b', [1.75, 3.1, 0.36], [0, 2, 3.3], 'tm'],
      ['b', [5.6, 5.5, 5.6], [0, 16.5, 0], 'wc', { c: 1 }], ['b', [6.5, 0.45, 6.5], [0, 19.35, 0], 'tm'],
      ['k', [4.6, 7.8, 4], [0, 23, 0], 'rs', { rot: [0, PI4, 0], c: 1 }], ['o', 0.75, [0, 27.3, 0], 'lb'],
    ];
    for (const cx of [-3.25, 3.25]) for (const cz of [-3.25, 3.25]) pts.push(['b', [0.55, 14.2, 0.55], [cx, 7.1, cz], 'sd']);
    for (const cy of [6.4, 13.8]) pts.push(['b', [7.15, 0.55, 7.15], [0, cy, 0], 'sd']);
    buildParts(t, pts);
    buildMullionedWindow(t, 0, 9.8, 3.32, 0, 1.15, 2.25, false);
    const faceGeo = new THREE.CylinderGeometry(1.75, 1.75, 0.24, 14).rotateX(PI2);
    const bezelGeo = new THREE.TorusGeometry(1.82, 0.14, 6, 16);
    const handGeo = new THREE.BoxGeometry(0.14, 1.18, 0.24), hourGeo = new THREE.BoxGeometry(0.18, 0.78, 0.22);
    for (let i = 0; i < 4; i++) {
      const side = addGroup(t, [0, 16.7, 0], i * PI2);
      placeMesh(side, faceGeo, M.wg, [0, 0, 2.85]);
      placeMesh(side, bezelGeo, M.ir, [0, 0, 2.94]);
      for (let k = 0; k < 4; k++) buildParts(side, [['b', [0.14, 0.28, 0.12], [Math.sin(k * PI2) * 1.44, Math.cos(k * PI2) * 1.44, 2.98], 'ir', { rot: [0, 0, -k * PI2] }]]);
      placeMesh(side, hourGeo, M.ir, [0.24, 0.22, 3], { rot: [0, 0, -0.85] });
      clockHands.push(placeMesh(side, handGeo, M.ir, [0, 0.35, 3.03]));
    }
    buildLanternGlow(t, 0, 27.3, 0, 2.8, 0.36);
  }
  buildClockTower(villageGroup, vx - 2, vz - 22);
  const villageFestivalLight = new THREE.PointLight(0xffb952, 0, 48, 1.35);
  function buildMonument(p, mx, my, mz) {
    const mon = addGroup(p, [mx, my, mz]);
    const pts = [
      ['c', [2.6, 3.2, 1.15, 8], [0, 0.58, 0], 'st', { c: 1, r: 1 }], ['c', [2.8, 2.85, 0.22, 8], [0, 1.18, 0], 'sd'],
      ['c', [0.55, 0.85, 1.55, 8], [0, 1.98, 0], 'st', { c: 1 }], ['c', [0.95, 0.52, 0.38, 8], [0, 2.86, 0], 'gd'],
      ['o', 0.56, [0, 3.38, 0], 'lb'], ['k', [1.1, 0.56, 8], [0, 4.02, 0], 'ir'], ['o', 0.2, [0, 4.4, 0], 'gd'],
    ];
    for (let i = 0; i < 4; i++) {
      const a = i * PI2 + PI4, px = Math.cos(a) * 2.05, pz = Math.sin(a) * 2.05;
      pts.push(['c', [0.36, 0.28, 0.42, 6], [px, 1.48, pz], 'pt'], ['d', 0.32, [px, 1.78, pz], 'lf'], ['d', 0.14, [px, 2.02, pz], i % 2 === 0 ? 'fg' : 'fw']);
    }
    buildParts(mon, pts);
    buildLanternGlow(mon, 0, 3.38, 0, 2.6, 0.38);
    villageFestivalLight.position.set(0, 4.6, 0);
    mon.add(villageFestivalLight);
  }
  buildMonument(villageGroup, vx, vy, vz);
  const marketStalls = [];
  function buildStall(p, [sx, sz, sr, col, idx]) {
    const st = addGroup(p, [sx, getTerrainHeight(sx, sz), sz], sr);
    const pts = [['b', [4.2, 1.18, 1.8], [0, 0.59, 0], 'tm', { c: 1, r: 1 }], ['b', [4.42, 0.14, 1.98], [0, 1.22, 0], 'tl'], ['b', [4.66, 0.28, 0.1], [0, 2.54, 1.32], 'wc']];
    for (const px of [-1.9, 1.9]) for (const pz of [-0.72, 0.72]) { const ph = pz < 0 ? 3.1 : 2.68; pts.push(['b', [0.18, ph, 0.18], [px, ph * 0.5, pz], 'tm', { c: 1 }]); }
    buildParts(st, pts);
    const [awning, shutter, bulb] = buildParts(st, [
      ['b', [4.65, 0.2, 2.55], [0, 2.9, 0.08], createMat(col), { rot: [0.2, 0, 0], c: 1 }],
      ['b', [3.95, 1.15, 0.12], [0, 1.88, 0.72], 'tl'], ['o', 0.22, [1.65, 2.28, 1.05], 'lb'],
    ]);
    shutter.visible = false;
    const goods = addGroup(st);
    const gp = [];
    for (let k = -1; k <= 1; k++) {
      gp.push(['c', [0.42, 0.32, 0.34, 7], [k * 1.18, 1.44, 0.12], 'wk']);
      const gm = k === -1 ? 'fr' : k === 0 ? 'fl' : (idx === 1 ? 'cb' : 'pt');
      for (let g = 0; g < 3; g++) gp.push(['d', 0.17, [k * 1.18 + (g - 1) * 0.18, 1.66 + (g === 1 ? 0.08 : 0), 0.12 + (g % 2) * 0.12], gm]);
    }
    buildParts(goods, gp);
    marketStalls.push({ goods, shutter, bulb, glow: buildLanternGlow(st, 1.65, 2.28, 1.05, 1.1, 0.3, false), awning });
  }
  for (const cfg of [[vx - 11, vz + 8, 0.5, 0xc94a38, 0], [vx + 11, vz + 9, -0.5, 0xe0a136, 1], [vx + 12, vz - 7, -2.2, 0x3b7a8a, 2]]) buildStall(villageGroup, cfg);
  function buildLanternString(p, p1, p2) {
    const pts = [], vecs = [];
    for (const a of [p1, p2]) { const ay = getTerrainHeight(a[0], a[2]), ph = Math.max(2, a[1] - ay + 0.3); pts.push(['c', [0.08, 0.11, ph, 5], [a[0], ay + ph * 0.5, a[2]], 'tm']); }
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, lx = p1[0] + (p2[0] - p1[0]) * t, lz = p1[2] + (p2[2] - p1[2]) * t, ly = p1[1] - Math.sin(t * Math.PI) * 0.75;
      vecs.push(new THREE.Vector3(lx, ly, lz));
      if (k >= 1 && k <= 5) {
        pts.push(['k', [0.32, 0.2, 5], [lx, ly + 0.06, lz], 'ir'], ['o', 0.33, [lx, ly - 0.24, lz], 'lb'], ['c', [0.18, 0.12, 0.1, 5], [lx, ly - 0.56, lz], 'ir']);
        buildLanternGlow(p, lx, ly - 0.24, lz, 1.45, 0.36);
      }
    }
    buildParts(p, pts);
    const up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < vecs.length - 1; k++) {
      const a = vecs[k], b = vecs[k + 1], cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, a.distanceTo(b), 4), M.tm);
      cord.position.copy(a).add(b).multiplyScalar(0.5);
      cord.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
      p.add(cord);
    }
  }
  buildLanternString(villageGroup, [vx - 12, vy + 7.4, vz - 9], [vx + 12, vy + 7.4, vz - 9]);
  buildLanternString(villageGroup, [vx - 13, vy + 7.3, vz + 10], [vx + 13, vy + 7.3, vz + 10]);
  // ---- 2. Stone Bridge (5, -15) — index 1 in landmarks.group ----
  const bridgeGroup = addGroup(group, [BRIDGE_SPEC.x, 0, BRIDGE_SPEC.z], -BRIDGE_SPEC.angle, 'stoneBridge');
  const halfL = BRIDGE_SPEC.length * 0.5, halfW = BRIDGE_SPEC.width * 0.5, segLen = BRIDGE_SPEC.length / 18;
  const archY = (x) => BRIDGE_SPEC.baseY + Math.pow(Math.cos((x / halfL) * PI2), 2) * BRIDGE_SPEC.archLift;
  const brParts = [];
  for (let i = 0; i < 18; i++) {
    const x0 = -halfL + i * segLen, x1 = x0 + segLen, xm = (x0 + x1) * 0.5;
    const y0 = archY(x0), y1 = archY(x1), ym = archY(xm), ang = Math.atan2(y1 - y0, segLen), sl = Math.hypot(segLen, y1 - y0) + 0.12;
    brParts.push(['b', [sl, 1.05, BRIDGE_SPEC.width], [xm, ym - 0.52, 0], 'st', { rot: [0, 0, ang], c: 1, r: 1 }]);
    for (const sz of [-1, 1]) brParts.push(['b', [sl, 1.15, 0.72], [xm, ym + 0.42, sz * (halfW - 0.36)], 'sd', { rot: [0, 0, ang], c: 1, r: 1 }]);
  }
  for (const px of [-16, 0, 16]) {
    brParts.push(['b', [4.2, 8.2, BRIDGE_SPEC.width + 1.2], [px, 1, 0], 'sd', { c: 1, r: 1 }]);
    for (const sz of [-1, 1]) brParts.push(['k', [2.1, 7.6, 3], [px, 0.8, sz * (halfW + 0.85)], 'st', { rot: [0, sz > 0 ? 0 : Math.PI, 0] }]);
  }
  buildParts(bridgeGroup, brParts);
  const bridgeLamps = [];
  for (const lx of [-17, 0, 17]) for (const sz of [-1, 1]) bridgeLamps.push({ sp: buildLanternPost(bridgeGroup, [lx, archY(lx) + 0.95, sz * (halfW - 0.36)]).sp, phase: lx * 0.3 + sz });
  // ---- 3. Meadow Farm (95, 58) ----
  const farmGroup = addGroup(group, null, 0, 'meadowFarm');
  const { x: fx, z: fz } = LANDMARK_BY_ID.farm;
  const stripMats = [0xe4b54d, 0x966c47, 0x80a045, 0xedc660, 0x8e6643, 0x71933f].map((c) => createMat(c, { r: 0.95 }));
  const farmParts = [];
  for (let row = 0; row < 10; row++) {
    const rz = fz - 18 + row * 4.1, sy = getTerrainHeight(fx + 10, rz);
    farmParts.push(['b', [28, 0.36, 3.1], [fx + 10, sy + 0.08, rz], stripMats[row % stripMats.length], { r: 1 }]);
    if (row % 3 === 0) for (let c = -2; c <= 2; c++) farmParts.push(['c', [0.32, 0.44, 0.72, 6], [fx + 10 + c * 5.2, sy + 0.56, rz + (c % 2) * 0.45], 'wt', { c: 1 }]);
    else if (row % 3 === 1) for (let c = -2; c <= 2; c += 2) farmParts.push(['d', 0.42, [fx + 10 + c * 4.8 + 1.2, sy + 0.5, rz], 'pk', { s: [1.15, 0.8, 1.15], c: 1 }]);
  }
  buildParts(farmGroup, farmParts);
  const barn = addGroup(farmGroup, [fx - 14, getTerrainHeight(fx - 14, fz - 10), fz - 10], 0.28);
  const barnParts = [
    ['b', [11.5, 7, 15.5], [0, 3.5, 0], 'br', { c: 1, r: 1 }], ['c', [0.1, 8.8, 4.4, 4], [0, 9, 0], 'rs', { rot: [0, PI4, 0], s: [0.95, 1, 1.35], c: 1 }],
    ['b', [2.1, 1.5, 2.1], [0, 11.15, 0], 'wh', { c: 1 }], ['k', [1.75, 1.45, 4], [0, 12.6, 0], 'rs', { rot: [0, PI4, 0] }],
    ['b', [4.6, 4.7, 0.26], [0, 2.35, 7.82], 'wh'], ['b', [4, 4.15, 0.32], [0, 2.32, 7.84], 'br'],
    ['b', [0.18, 4.2, 0.36], [0, 2.32, 7.86], 'wh'], ['c', [2.7, 2.8, 12.2, 10], [7.8, 6.1, -3.5], 'wc', { c: 1 }],
  ];
  for (const sx of [-5.76, 5.76]) for (const sz of [-7.76, 7.76]) barnParts.push(['b', [0.38, 7.05, 0.38], [sx, 3.52, sz], 'wh']);
  for (const side of [-1, 1]) for (const ang of [0.68, -0.68]) barnParts.push(['b', [0.18, 2.95, 0.08], [side, 2.32, 8.02], 'wh', { rot: [0, 0, ang] }]);
  for (const hy of [3.2, 6.6, 10]) barnParts.push(['t', [2.77, 0.09, 5, 16], [7.8, hy, -3.5], 'ir', { rot: [PI2, 0, 0] }]);
  buildParts(barn, barnParts);
  placeMesh(barn, new THREE.SphereGeometry(2.75, 10, 6, 0, Math.PI * 2, 0, PI2), M.rr, [7.8, 12.2, -3.5], { c: 1 });
  buildMullionedWindow(barn, 0, 5.72, 7.82, 0, 1.9, 1.55, false);
  for (const sz of [-3.5, 3.2]) buildMullionedWindow(barn, 5.78, 3.6, sz, PI2, 1.3, 1.2, false);
  // ---- 4. Windmill Hill (170, -10) ----
  const { x: wx, z: wz } = LANDMARK_BY_ID.windmill;
  const windmillGroup = addGroup(group, [wx, getTerrainHeight(wx, wz), wz], -0.65, 'windmillHill');
  buildParts(windmillGroup, [
    ['c', [5.8, 6.8, 5.2, 8], [0, 2.2, 0], 'st', { c: 1, r: 1 }], ['b', [1.8, 3, 0.45], [0, 1.5, 6.2], 'tm'],
    ['c', [3.5, 5.5, 13, 8], [0, 11.2, 0], 'wc', { c: 1, r: 1 }], ['c', [6.4, 6.4, 0.5, 8], [0, 4.9, 0], 'tm'], ['k', [4.4, 5.4, 8], [0, 20.1, 0], 'rr', { c: 1 }],
  ]);
  buildRailRing(windmillGroup, 6.15, 5.55, 8, 1.15, 'tm', false);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; buildMullionedWindow(windmillGroup, Math.sin(a) * 4.58, 10.5, Math.cos(a) * 4.58, a, 1.05, 1.4, false); }
  const sailHub = addGroup(windmillGroup, [0, 17.5, 4.15]);
  buildParts(sailHub, [['c', [0.9, 1.1, 1.4, 8], [0, 0, 0], 'tm', { rot: [PI2, 0, 0] }]]);
  for (let i = 0; i < 4; i++) {
    const blade = addGroup(sailHub);
    blade.rotation.z = i * PI2;
    const bp = [['b', [0.35, 11.5, 0.25], [0, 5.75, 0], 'tm', { c: 1 }], ['b', [3.2, 9.8, 0.08], [1.55, 7.1, 0.08], 'cv', { rot: [0, 0.16, 0], c: 1 }]];
    for (const cy of [3.2, 6, 8.8, 11.3]) bp.push(['b', [3.35, 0.16, 0.16], [1.55, cy, 0.14], 'tm']);
    buildParts(blade, bp);
  }
  // ---- 5. Lighthouse Point (255, -110) ----
  const { x: lhx, z: lhz } = LANDMARK_BY_ID.lighthouse;
  const lhGroup = addGroup(group, [lhx, getTerrainHeight(lhx, lhz), lhz], 0, 'lighthousePoint');
  const lhParts = [['c', [5.6, 6.8, 4, 8], [0, 1.6, 0], 'sd', { c: 1, r: 1 }], ['b', [1.7, 2.8, 0.6], [-4.1, 2, -3.6], 'tm', { rot: [0, -2.3, 0] }]];
  let curY = 3.6, curR = 5;
  for (const [i, bh] of [5.2, 5, 4.8, 4.6, 4.4].entries()) {
    const nextR = curR - 0.36;
    lhParts.push(['c', [nextR, curR, bh, 8], [0, curY + bh * 0.5, 0], i % 2 === 0 ? 'wh' : 'sr', { c: 1, r: 1 }]);
    if (i === 1 || i === 3) {
      const pa = -2.25, mr = (curR + nextR) * 0.5 + 0.04, pg = addGroup(lhGroup, [Math.sin(pa) * mr, curY + bh * 0.5, Math.cos(pa) * mr], pa);
      buildParts(pg, [['t', [0.62, 0.13, 6, 12], [0, 0, 0], 'ir'], ['c', [0.55, 0.55, 0.16, 10], [0, 0, 0], 'wg', { rot: [PI2, 0, 0] }]]);
    }
    curY += bh;
    curR = nextR;
  }
  lhParts.push(
    ['c', [curR + 1.15, curR + 0.8, 0.65, 8], [0, curY + 0.3, 0], 'ir'], ['c', [curR - 0.1, curR - 0.1, 3.6, 8], [0, curY + 2.4, 0], 'lb'],
    ['k', [curR + 0.7, 3.8, 8], [0, curY + 6, 0], 'sr', { c: 1 }], ['c', [0.06, 0.14, 1.9, 6], [0, curY + 8.6, 0], 'gd'], ['o', 0.35, [0, curY + 9.45, 0], 'gd'],
  );
  for (let m = 0; m < 4; m++) { const a = m * PI2 + 0.4; lhParts.push(['b', [0.16, 3.7, 0.16], [Math.sin(a) * (curR - 0.05), curY + 2.4, Math.cos(a) * (curR - 0.05)], 'ir']); }
  buildParts(lhGroup, lhParts);
  buildRailRing(lhGroup, curR + 1, curY + 1, 8, 0.95, 'ir', true);
  buildLanternGlow(lhGroup, 0, curY + 2.4, 0, 5.2, 0.4);
  const beamRig = addGroup(lhGroup, [0, curY + 2.4, 0]);
  const beamGeo = new THREE.ConeGeometry(5.2, 68, 16, 1, true).translate(0, -34, 0).rotateX(PI2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying vec3 vNV,vVP; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vVP=-mv.xyz; vNV=normalize(normalMatrix*normal); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vNV,vVP; void main(){ float a=pow(clamp(vUv.y,0.0,1.0),1.65)*smoothstep(1.0,0.92,vUv.y)*pow(abs(dot(normalize(vNV),normalize(vVP))),1.7)*0.16; gl_FragColor=vec4(1.0,0.84,0.48,a); }`,
  });
  placeMesh(beamRig, beamGeo, beamMat);
  placeMesh(beamRig, beamGeo, beamMat, null, { rot: [0, Math.PI, 0] });
  buildHouse(lhGroup, {
    simple: true, x: -9.2, y: 0, z: 5.2, rotY: 0.55, w: 7.2, h: 4.2, d: 5.6, wallKey: 'wh', roofKey: 'sr',
    roofH: 3.2, roofScale: [1.05, 1, 0.85], chimPos: [-1.6, 5.8, -0.8], doorPos: [-1.1, 1.1, 2.84], lanternPos: [-0.2, 2.35, 3.05],
    windows: [{ m: 1, x: 1.5, y: 2.45, z: 2.84, rotY: 0, w: 1.25, h: 1.25 }, { m: 1, x: -3.62, y: 2.45, z: 0, rotY: PI2, w: 1.2, h: 1.2 }],
  });
  // ---- 6. Mountain Shrine (35, -195) ----
  const { x: sx, z: sz } = LANDMARK_BY_ID.shrine;
  const shrineGroup = addGroup(group, [sx, getTerrainHeight(sx, sz), sz], 0, 'mountainShrine');
  const shParts = [['c', [16.5, 19, 2.2, 8], [0, 0.4, 0], 'st', { r: 1 }]];
  for (let s = 0; s < 5; s++) shParts.push(['b', [9.5, 0.45, 1.6], [0, 1.3 - s * 0.38, 13.5 + s * 1.45], 'sd', { r: 1 }]);
  buildParts(shrineGroup, shParts);
  const gate = addGroup(shrineGroup, [0, 1.4, 9.5]);
  const gateParts = [
    ['b', [12.2, 0.72, 0.72], [0, 8.4, 0], 'sr', { c: 1 }], ['b', [14.6, 1.05, 1.25], [0, 11.1, 0], 'sk', { c: 1 }],
    ['o', 1.1, [0, 9.75, 0], 'gd', { s: [1.2, 1.2, 0.45] }], ['o', 0.62, [0, 7.2, 0], 'lb'],
  ];
  for (const gx of [-4.6, 4.6]) gateParts.push(['b', [1.6, 1.8, 1.6], [gx, 0.9, 0], 'sd'], ['c', [0.46, 0.62, 10.6, 7], [gx, 6.2, 0], 'sr', { c: 1 }], ['o', 0.65, [gx, 12.1, 0], 'gd']);
  for (const d of [-1, 1]) gateParts.push(['b', [2.6, 0.85, 1.15], [d * 7.8, 11.6, 0], 'sk', { rot: [0, 0, d * 0.36] }]);
  buildParts(gate, gateParts);
  buildLanternGlow(gate, 0, 7.2, 0, 2.4, 0.36);
  const pav = addGroup(shrineGroup, [0, 1.5, -5.2]);
  const pavParts = [
    ['c', [7.2, 8.2, 1.8, 8], [0, 0.9, 0], 'sd'], ['c', [4.8, 5.2, 5.4, 8], [0, 4.4, 0], 'wc', { c: 1 }],
    ['k', [9.6, 3.6, 8], [0, 8.9, 0], 'sk', { c: 1 }], ['c', [3.2, 3.2, 2.2, 8], [0, 10.6, 0], 'wg'],
    ['k', [6.2, 3.8, 8], [0, 13.4, 0], 'sk', { c: 1 }], ['o', 0.9, [0, 15.8, 0], 'gd'],
  ];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pavParts.push(['c', [0.32, 0.36, 5.8, 6], [Math.cos(a) * 6.2, 4.6, Math.sin(a) * 6.2], 'sr']); }
  buildParts(pav, pavParts);
  buildLanternGlow(pav, 0, 11, 0, 4, 0.36);
  const banners = [];
  for (const side of [-1, 1]) {
    const bp = addGroup(shrineGroup, [side * 9.8, 1.4, 7]);
    buildParts(bp, [['c', [0.14, 0.18, 8.2, 5], [0, 4.1, 0], 'tm'], ['b', [2, 0.16, 0.16], [0, 7.9, 0], 'gd']]);
    const geo = new THREE.PlaneGeometry(1.75, 4.8, 2, 6).translate(0, -2.4, 0);
    banners.push({ mesh: placeMesh(bp, geo, createMat(side < 0 ? PALETTE.shrineRed : 0xd9922b, { ds: 1 }), [0, 7.85, 0]), basePos: geo.attributes.position.array.slice(), phase: side * 1.4 });
  }
  // ---- 7. Lantern Harbour (-55, 205) ----
  const harbourGroup = addGroup(group, null, 0, 'lanternHarbour');
  const { x: hbx, z: hbz } = LANDMARK_BY_ID.harbour;
  const pier = addGroup(harbourGroup, [-46, 0, 216], -0.62);
  const pierParts = [['b', [27, 0.55, 6.6], [0, 1.3, 0], 'tm', { c: 1, r: 1 }]];
  for (let px = -11; px <= 11; px += 5.5) for (const pz of [-2.8, 2.8]) pierParts.push(['c', [0.32, 0.36, 4.5, 6], [px, 0.2, pz], 'tm']);
  for (const [cx, cy, cz, cs] of [[-5, 2.2, -1.8, 1.4], [-3.4, 2, -2, 1], [-4.4, 3.3, -1.9, 0.9], [4.5, 2.1, -2, 1.2]]) pierParts.push(['b', [cs, cs, cs], [cx, cy, cz], 'cr', { rot: [0, cx * 0.4, 0], c: 1 }]);
  buildParts(pier, pierParts);
  buildLanternPost(pier, [12.2, 1.3, 2.5], { poleH: 3.8, bulbY: 3.5, capY: null, bulbR: 0.4, glowScale: 1.8, c: 0 });
  buildHouse(harbourGroup, { simple: true, x: hbx - 5, y: getTerrainHeight(hbx, hbz), z: hbz - 4, rotY: 0.7, w: 8.5, h: 4.4, d: 6.4, wallKey: 'ww', roofKey: 'rs', roofH: 3.4, windows: [{ x: 0, y: 2.5, z: 3.24, w: 1.4, h: 1.3 }] });
  const boats = [], sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 6.6, 0.4, 0, 1.8, 0.4, 0, 2.2, -2.8], 3));
  sailGeo.computeVertexNormals();
  for (const [i, bc] of [{ x: -32, z: 224, rot: 0.45, c: 0xf7ead0 }, { x: -50, z: 232, rot: 1.25, c: 0xde8d4f }, { x: -18, z: 102, rot: -0.6, c: 0xf2e2c4 }].entries()) {
    const boat = addGroup(harbourGroup, [bc.x, WATER_LEVEL + 0.15, bc.z], bc.rot);
    buildParts(boat, [['b', [2.8, 1.15, 6.2], [0, 0.25, 0], 'hl', { c: 1 }], ['k', [1.5, 2.2, 4], [0, 0.35, 3.9], 'hl', { rot: [PI2, PI4, 0] }], ['c', [0.1, 0.14, 6.6, 5], [0, 3.6, 0.4], 'tm']]);
    placeMesh(boat, sailGeo, createMat(bc.c, { ds: 1 }));
    boats.push({ mesh: boat, phase: i * 1.9, baseRot: bc.rot });
  }
  // ---- 8. Villager Crowd & Grazing Wildlife (indices >= 7 in landmarks.group) ----
  for (let i = 0; i < 48; i++) rng();
  const crowd = createVillageCrowd(group, { vx, vy, vz, houseLayout, glowTex });
  let isFestivalMode = false;
  function setStallsClosed(closed) {
    for (const st of marketStalls) {
      st.goods.visible = !closed; st.shutter.visible = closed;
      st.bulb.material = closed ? M.so : M.lb; st.glow.visible = !closed;
      st.awning.rotation.x = closed ? 0.42 : 0.2;
    }
  }
  function setDayNightLighting(nightFactor, isFestival = false) {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    villageFestivalLight.intensity = isFestival ? 4.4 : nf * 2.1;
    M.wg.emissiveIntensity = THREE.MathUtils.lerp(1.25, 2.55, nf);
    M.lb.emissiveIntensity = THREE.MathUtils.lerp(1.2, 2.6, nf);
    for (const item of lanternGlowSprites) {
      item.sp.material.opacity = THREE.MathUtils.lerp(item.baseOpacity * 0.85, Math.min(0.68, item.baseOpacity * 1.85), nf);
      const s = item.baseScale * THREE.MathUtils.lerp(0.92, 1.34, nf);
      item.sp.scale.set(s, s, 1);
    }
    setStallsClosed(!isFestival && nf > 0.55);
  }
  function setNightMode(enabled) { setDayNightLighting(enabled ? 1 : 0, !!enabled); }
  function setFestivalGatherMode(enabled) {
    isFestivalMode = !!enabled;
    crowd.setFestivalGatherMode(isFestivalMode);
    if (isFestivalMode) setStallsClosed(false);
  }
  function setVillagerSchedule(phaseName, nightFactor = 0) {
    crowd.setVillagerSchedule(phaseName);
    if (!isFestivalMode) setDayNightLighting(nightFactor, false);
  }
  function setNightVillagePreset() { isFestivalMode = false; setDayNightLighting(1, false); crowd.setNightVillagePreset(); }
  const animals = [];
  for (let i = 0; i < 10; i++) {
    const sheep = addGroup(group);
    buildParts(sheep, [['d', 0.75, [0, 0.85, 0], 'wl', { s: [0.85, 0.8, 1.25], c: 1 }], ['d', 0.22, [0, 0.9, -0.92], 'wl']]);
    const head = addGroup(sheep, [0, 0.92, 0.88]);
    const hp = [['b', [0.42, 0.42, 0.55], [0, 0, 0], 'df'], ['d', 0.24, [0, 0.22, -0.05], 'wl']];
    for (const s of [-1, 1]) hp.push(['b', [0.18, 0.1, 0.12], [s * 0.26, 0.08, -0.04], 'df', { rot: [0, 0, -s * 0.42] }], ['b', [0.055, 0.055, 0.05], [s * 0.15, 0.06, 0.27], 'se']);
    buildParts(head, hp);
    for (const lx of [-0.32, 0.32]) for (const lz of [-0.4, 0.4]) buildParts(sheep, [['b', [0.14, 0.55, 0.14], [lx, 0.28, lz], 'df']]);
    const base = i < 7 ? [fx - 6, fz + 18] : [vx - 28, vz + 24];
    animals.push({ mesh: sheep, head, cx: base[0] + (rng() - 0.5) * 26, cz: base[1] + (rng() - 0.5) * 18, radius: 2.2 + rng() * 3.5, angle: rng() * Math.PI * 2, speed: 0.12 + rng() * 0.1, phase: rng() * Math.PI * 2, baseHeadY: 0.92 });
  }
  for (const [dx0, dz0] of [[-44, 88], [-50, 95], [-38, 102], [130, -82], [138, -90], [66, -110]]) {
    const deer = addGroup(group);
    const dp = [['b', [0.7, 0.72, 1.6], [0, 1.25, 0], 'dr', { c: 1 }], ['b', [0.32, 0.85, 0.35], [0, 1.78, 0.65], 'dr', { rot: [0.28, 0, 0] }]];
    for (const lx of [-0.24, 0.24]) for (const lz of [-0.55, 0.55]) dp.push(['b', [0.13, 1.05, 0.13], [lx, 0.52, lz], 'dr']);
    buildParts(deer, dp);
    const [head] = buildParts(deer, [['b', [0.34, 0.34, 0.58], [0, 2.22, 0.92], 'dr']]);
    animals.push({ mesh: deer, head, cx: dx0, cz: dz0, radius: 3.5 + rng() * 4.5, angle: rng() * Math.PI * 2, speed: 0.14 + rng() * 0.12, phase: rng() * Math.PI * 2, baseHeadY: 2.22 });
  }
  scene.add(group);
  // ---- Animation Update ----
  function update(time, dt, playerPos = null) {
    sailHub.rotation.z -= dt * 0.62;
    beamRig.rotation.y += dt * 0.55;
    for (const h of clockHands) h.rotation.z = -time * 0.12;
    for (let i = 0; i < smokeParticles.length; i++) {
      const sp = smokeParticles[i], life = (time * sp.speed + sp.offset) % 1;
      sp.mesh.position.set(sp.origin.x + life * 3.8 + Math.sin(time + i) * 0.3, sp.origin.y + life * 6.2, sp.origin.z + life * 1.2);
      sp.mesh.scale.setScalar(0.25 + Math.sin(life * Math.PI) * 0.95);
    }
    for (const bl of bridgeLamps) { const s = 1.65 + Math.sin(time * 3.1 + bl.phase) * 0.14; bl.sp.scale.set(s, s, 1); }
    for (const bn of banners) {
      const pos = bn.mesh.geometry.attributes.position, base = bn.basePos;
      for (let v = 0; v < pos.count; v++) { const by = base[v * 3 + 1]; pos.setZ(v, base[v * 3 + 2] + Math.sin(time * 3.6 + by * 0.9 + bn.phase) * 0.52 * Math.max(0, -by / 4.8)); }
      pos.needsUpdate = true;
    }
    for (const bt of boats) {
      bt.mesh.position.y = WATER_LEVEL + 0.15 + Math.sin(time * 1.6 + bt.phase) * 0.16;
      bt.mesh.rotation.z = Math.sin(time * 1.3 + bt.phase) * 0.06;
      bt.mesh.rotation.x = Math.cos(time * 1.1 + bt.phase) * 0.04;
    }
    crowd.update(time, dt, playerPos);
    for (const a of animals) {
      const graze = Math.sin(time * 0.7 + a.phase);
      if (graze > -0.2) a.angle += a.speed * dt;
      const ax = a.cx + Math.cos(a.angle) * a.radius, az = a.cz + Math.sin(a.angle) * a.radius;
      a.mesh.position.set(ax, getTerrainHeight(ax, az), az);
      a.mesh.rotation.y = -a.angle;
      a.head.position.y = a.baseHeadY - Math.max(0, -graze) * 0.42;
    }
  }
  return {
    group, sailHub, beamRig, animated, update, getBridgeDeckHeight,
    setNightMode, setDayNightLighting, setFestivalGatherMode, setVillagerSchedule, setNightVillagePreset,
    findNearestTalkableNpc: crowd.findNearestTalkableNpc,
  };
}

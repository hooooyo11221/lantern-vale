// Procedural soft radial glow sprite texture shared by lanterns, beacons, fireflies & lamps
import * as THREE from 'three';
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

// Third-person player & horse controller, smooth leaning movement, jumping, camera orbit, water & world bounds
import * as THREE from 'three';
import { BOUND_RADIUS, WATER_LEVEL } from './config.js';
import { clamp } from './random.js';
import { getTerrainHeight, getWalkableHeight } from './terrain.js';

export function createPlayerController({ courier, horse, domElement, onToast, audio }) {
  const startX = -95;
  const startZ = 56;
  const startY = getWalkableHeight(startX, startZ);

  const horseStartX = -76;
  const horseStartZ = 48;

  const state = {
    pos: new THREE.Vector3(startX, startY, startZ),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0.72,
    vy: 0,
    grounded: true,
    squash: 1,
    squashVel: 0,
    stamina: 1,
    sprinting: false,
    mounted: false,
    speed: 0,
    turnRate: 0,
    inDeepWater: false,
    nearHorse: false,
    horsePos: new THREE.Vector3(horseStartX, getWalkableHeight(horseStartX, horseStartZ), horseStartZ),
    horseYaw: -1.1,
    // Camera orbit parameters (radians)
    camYaw: 0.72 + Math.PI, // behind player looking forward
    camPitch: 0.28,
    camDist: 13.5,
    targetCamYaw: 0.72 + Math.PI,
    targetCamPitch: 0.28,
    targetCamDist: 13.5,
    // Camera smoothing state
    camLookPos: new THREE.Vector3(startX, startY + 2.2, startZ),
    camCurrentPos: new THREE.Vector3(startX - 10, startY + 6, startZ + 10),
    // Optional locked camera for screenshot presets
    cameraLocked: false,
    lockedCamPos: new THREE.Vector3(),
    lockedCamTarget: new THREE.Vector3(),
    // Step cadence timer
    stepTimer: 0,
    waterHintCooldown: 0,
    boundHintCooldown: 0,
  };

  courier.root.position.copy(state.pos);
  courier.root.rotation.y = state.yaw;
  horse.root.position.copy(state.horsePos);
  horse.root.rotation.y = state.horseYaw;

  const keys = new Set();
  let dragging = false;
  let dragPointerId = null;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let inputEnabled = false;
  let touchMoveX = 0;
  let touchMoveY = 0;
  const MOUNT_RADIUS = 7.5;

  function setInputEnabled(enabled) {
    inputEnabled = enabled;
    if (!enabled) {
      keys.clear();
      dragging = false;
      dragPointerId = null;
      touchMoveX = 0;
      touchMoveY = 0;
    }
  }

  function setTouchMove(x, y) {
    if (!inputEnabled) {
      touchMoveX = 0;
      touchMoveY = 0;
      return;
    }
    touchMoveX = clamp(x, -1, 1);
    touchMoveY = clamp(y, -1, 1);
  }

  function tryJump() {
    if (!inputEnabled || !state.grounded) return false;
    state.vy = state.mounted ? 11.2 : 10.6;
    state.grounded = false;
    state.squash = 1.18;
    audio?.playStep(state.mounted);
    return true;
  }

  function tryToggleMount() {
    if (!inputEnabled) return false;
    if (state.mounted) {
      // Dismount slightly to the left side of the horse
      state.mounted = false;
      const sideX = Math.cos(state.yaw) * 2.1;
      const sideZ = -Math.sin(state.yaw) * 2.1;
      state.horsePos.copy(state.pos);
      state.horseYaw = state.yaw;
      state.pos.x += sideX;
      state.pos.z += sideZ;
      state.pos.y = getWalkableHeight(state.pos.x, state.pos.z);
      state.vel.multiplyScalar(0.25);
      state.vy = 2.5;
      state.grounded = false;
      onToast?.('Dismounted — your horse will wait here', 2.4);
      audio?.playStep(true);
      return true;
    }
    const dHorse = Math.hypot(state.pos.x - state.horsePos.x, state.pos.z - state.horsePos.z);
    if (dHorse < MOUNT_RADIUS) {
      state.mounted = true;
      state.pos.copy(state.horsePos);
      state.yaw = state.horseYaw;
      state.vel.set(0, 0, 0);
      state.vy = 0;
      state.grounded = true;
      onToast?.('Mounted — hold Shift to gallop!', 2.4);
      audio?.playStep(true);
      return true;
    }
    return false;
  }

  window.addEventListener('keydown', (e) => {
    if (!inputEnabled) return;
    const code = e.code;
    const keyLower = (e.key || '').toLowerCase();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (code === 'KeyF' || keyLower === 'f') {
        tryToggleMount();
        return;
      }
      if (code === 'Space') {
        tryJump();
      }
    }
    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  domElement.addEventListener('pointerdown', (e) => {
    if (!inputEnabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragging) return;
    dragging = true;
    dragPointerId = e.pointerId;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    try {
      domElement.setPointerCapture?.(e.pointerId);
    } catch {}
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging || !inputEnabled || e.pointerId !== dragPointerId) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    state.targetCamYaw -= dx * 0.0058;
    state.targetCamPitch = clamp(state.targetCamPitch + dy * 0.0046, 0.06, 1.08);
  });

  const endDrag = (e) => {
    if (dragPointerId !== null && e.pointerId === dragPointerId) {
      dragging = false;
      dragPointerId = null;
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  domElement.addEventListener(
    'wheel',
    (e) => {
      if (!inputEnabled) return;
      e.preventDefault();
      state.targetCamDist = clamp(state.targetCamDist + e.deltaY * 0.012, 7.5, 28);
    },
    { passive: false }
  );

  // Shortest angle delta in [-PI, PI]
  function angleDelta(from, to) {
    let diff = (to - from + Math.PI) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    return diff - Math.PI;
  }

  function update(dt, time, camera, shotMode = false) {
    if (shotMode && state.cameraLocked) {
      // Keep idle or gallop showcase animations alive while holding composed camera
      syncCharacterTransforms(dt, time, shotMode);
      camera.position.copy(state.lockedCamPos);
      camera.lookAt(state.lockedCamTarget);
      return;
    }

    state.waterHintCooldown = Math.max(0, state.waterHintCooldown - dt);
    state.boundHintCooldown = Math.max(0, state.boundHintCooldown - dt);

    // Camera keyboard turning (Q/E and Left/Right arrows)
    const camTurnSpeed = 1.85;
    if (inputEnabled) {
      if (keys.has('KeyQ') || keys.has('ArrowLeft')) state.targetCamYaw += camTurnSpeed * dt;
      if (keys.has('KeyE') || keys.has('ArrowRight')) state.targetCamYaw -= camTurnSpeed * dt;
      if (keys.has('ArrowUp')) state.targetCamPitch = clamp(state.targetCamPitch - 1.1 * dt, 0.08, 1.05);
      if (keys.has('ArrowDown')) state.targetCamPitch = clamp(state.targetCamPitch + 1.1 * dt, 0.08, 1.05);
    }

    // Smoothly ease camera orbit angles
    const camEase = 1 - Math.exp(-dt * 9.5);
    state.camYaw += (state.targetCamYaw - state.camYaw) * camEase;
    state.camPitch += (state.targetCamPitch - state.camPitch) * camEase;
    state.camDist += (state.targetCamDist - state.camDist) * camEase;

    // Movement input relative to camera forward/right on XZ plane (keyboard or analogue touch joystick)
    let moveForward = 0;
    let moveRight = 0;
    let moveMag = 0;
    let touchSprint = false;
    if (inputEnabled) {
      const kbForward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const kbRight = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const kbLen = Math.hypot(kbForward, kbRight);
      if (kbLen > 0) {
        moveForward = kbForward / kbLen;
        moveRight = kbRight / kbLen;
        moveMag = 1;
      } else {
        const rawMag = Math.hypot(touchMoveX, touchMoveY);
        const deadzone = 0.08;
        if (rawMag > deadzone) {
          const clampedMag = Math.min(1, rawMag);
          const scaledMag = (clampedMag - deadzone) / (1 - deadzone);
          moveRight = (touchMoveX / rawMag) * scaledMag;
          moveForward = (touchMoveY / rawMag) * scaledMag;
          moveMag = scaledMag;
          touchSprint = clampedMag >= 0.9;
        }
      }
    }
    const hasInput = moveMag > 0.001;

    // Camera forward vector on XZ: camera sits at +sin(camYaw), +cos(camYaw) from target,
    // so looking forward from camera is (-sin(camYaw), -cos(camYaw))
    const fwdX = -Math.sin(state.camYaw);
    const fwdZ = -Math.cos(state.camYaw);
    const rightX = Math.cos(state.camYaw);
    const rightZ = -Math.sin(state.camYaw);

    let wishX = fwdX * moveForward + rightX * moveRight;
    let wishZ = fwdZ * moveForward + rightZ * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    // Stamina & sprint speed
    const wantsSprint = inputEnabled && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprint) && hasInput;
    if (wantsSprint && state.stamina > 0.04) {
      state.sprinting = true;
      state.stamina = Math.max(0, state.stamina - dt * (state.mounted ? 0.16 : 0.24));
    } else {
      state.sprinting = false;
      state.stamina = Math.min(1, state.stamina + dt * (hasInput ? 0.14 : 0.28));
    }

    let maxSpeed = state.mounted ? (state.sprinting ? 29.0 : 19.5) : (state.sprinting ? 16.5 : 10.8);
    if (state.inDeepWater) maxSpeed *= 0.42;

    // Smooth acceleration & friction
    const accel = state.grounded ? (state.mounted ? 11.5 : 13.5) : 4.2;
    const targetVx = wishX * maxSpeed;
    const targetVz = wishZ * maxSpeed;
    const blend = 1 - Math.exp(-dt * accel);
    state.vel.x += (targetVx - state.vel.x) * blend;
    state.vel.z += (targetVz - state.vel.z) * blend;

    const prevYaw = state.yaw;
    state.speed = Math.hypot(state.vel.x, state.vel.z);
    if (state.speed > 0.45) {
      const targetYaw = Math.atan2(state.vel.x, state.vel.z);
      const turnEase = 1 - Math.exp(-dt * (state.mounted ? 9.0 : 11.0));
      state.yaw += angleDelta(state.yaw, targetYaw) * turnEase;
    }
    state.turnRate = clamp(angleDelta(prevYaw, state.yaw) / Math.max(dt, 0.008), -5, 5);

    // Integrate horizontal motion
    state.pos.x += state.vel.x * dt;
    state.pos.z += state.vel.z * dt;

    // Deep water check & gentle shore push-back (no death)
    const groundY = getWalkableHeight(state.pos.x, state.pos.z);
    if (groundY < WATER_LEVEL - 0.55) {
      state.inDeepWater = true;
      // Push up the terrain height gradient back toward dry land
      const gX = getTerrainHeight(state.pos.x + 2.5, state.pos.z) - getTerrainHeight(state.pos.x - 2.5, state.pos.z);
      const gZ = getTerrainHeight(state.pos.x, state.pos.z + 2.5) - getTerrainHeight(state.pos.x, state.pos.z - 2.5);
      const gl = Math.hypot(gX, gZ) || 1;
      state.pos.x += (gX / gl) * 8.5 * dt;
      state.pos.z += (gZ / gl) * 8.5 * dt;
      if (state.waterHintCooldown <= 0) {
        onToast?.('Deep water — swimming gently toward the shore', 2.8);
        state.waterHintCooldown = 5.0;
      }
    } else {
      state.inDeepWater = false;
    }

    // Island outer sea & steep northern ridge bounds with gentle push-back
    const radial = Math.hypot(state.pos.x, state.pos.z);
    if (radial > BOUND_RADIUS) {
      const pull = (radial - BOUND_RADIUS) * 0.45 + 1.5;
      state.pos.x -= (state.pos.x / radial) * pull * dt * 8;
      state.pos.z -= (state.pos.z / radial) * pull * dt * 8;
      if (state.boundHintCooldown <= 0) {
        onToast?.('Calm open sea surrounds Lantern Vale — turning back inland', 3.0);
        state.boundHintCooldown = 5.5;
      }
    }
    if (groundY > 56) {
      // Gently turn back from sheer snowy summit walls
      state.pos.z += 12 * dt;
      if (state.boundHintCooldown <= 0) {
        onToast?.('The snowy northern cliffs are too steep to climb', 3.0);
        state.boundHintCooldown = 5.5;
      }
    }

    // Gravity, vertical motion, and landing squash spring
    const surfaceY = Math.max(getWalkableHeight(state.pos.x, state.pos.z), WATER_LEVEL - 0.4);
    if (!state.grounded || state.pos.y > surfaceY + 0.12) {
      state.vy -= 26.0 * dt;
      state.pos.y += state.vy * dt;
      if (state.pos.y <= surfaceY) {
        state.pos.y = surfaceY;
        if (state.vy < -5.5) {
          state.squash = 0.76;
          audio?.playStep(state.mounted);
        }
        state.vy = 0;
        state.grounded = true;
      }
    } else {
      state.pos.y = surfaceY;
      state.vy = 0;
      state.grounded = true;
    }

    // Spring squash back to 1
    const sqForce = (1 - state.squash) * 65 - state.squashVel * 11;
    state.squashVel += sqForce * dt;
    state.squash = clamp(state.squash + state.squashVel * dt, 0.72, 1.24);

    // Sync horse position if mounted
    if (state.mounted) {
      state.horsePos.copy(state.pos);
      state.horseYaw = state.yaw;
    }
    state.nearHorse = !state.mounted && Math.hypot(state.pos.x - state.horsePos.x, state.pos.z - state.horsePos.z) < MOUNT_RADIUS;

    // Footstep / gallop audio cadence
    if (state.grounded && state.speed > 1.8 && !state.inDeepWater) {
      const cadence = state.mounted ? (0.34 - Math.min(0.16, state.speed * 0.0055)) : (0.42 - Math.min(0.16, state.speed * 0.009));
      state.stepTimer += dt;
      if (state.stepTimer >= cadence) {
        state.stepTimer = 0;
        audio?.playStep(state.mounted);
      }
    }

    syncCharacterTransforms(dt, time, false);

    // Update smooth third-person camera framing & terrain anti-clipping
    const lookTargetY = state.pos.y + (state.mounted ? 3.3 : 2.25);
    const lookGoal = new THREE.Vector3(state.pos.x, lookTargetY, state.pos.z);
    state.camLookPos.lerp(lookGoal, 1 - Math.exp(-dt * 12));

    const horizDist = Math.cos(state.camPitch) * state.camDist;
    const vertDist = Math.sin(state.camPitch) * state.camDist;
    const desiredCam = new THREE.Vector3(
      state.camLookPos.x + Math.sin(state.camYaw) * horizDist,
      state.camLookPos.y + vertDist,
      state.camLookPos.z + Math.cos(state.camYaw) * horizDist
    );

    // Never clip beneath terrain or water
    const camGround = Math.max(getTerrainHeight(desiredCam.x, desiredCam.z), WATER_LEVEL);
    if (desiredCam.y < camGround + 1.85) {
      desiredCam.y = camGround + 1.85;
    }
    state.camCurrentPos.lerp(desiredCam, 1 - Math.exp(-dt * 10));
    const curCamGround = Math.max(getTerrainHeight(state.camCurrentPos.x, state.camCurrentPos.z), WATER_LEVEL);
    if (state.camCurrentPos.y < curCamGround + 1.65) {
      state.camCurrentPos.y = curCamGround + 1.65;
    }

    camera.position.copy(state.camCurrentPos);
    camera.lookAt(state.camLookPos);
  }

  function syncCharacterTransforms(dt, time, freezeDust) {
    horse.root.position.copy(state.horsePos);
    horse.root.rotation.y = state.horseYaw;

    const horseSpeed = state.mounted ? state.speed : 0;
    horse.updateAnimation(dt, time, {
      speed: horseSpeed,
      maxSpeed: 29,
      turnRate: state.mounted ? state.turnRate : 0,
      freezeDust,
    });

    if (state.mounted) {
      horse.root.updateMatrixWorld(true);
      const seatWorld = new THREE.Vector3();
      horse.riderAnchor.getWorldPosition(seatWorld);
      courier.root.position.copy(seatWorld).add(new THREE.Vector3(0, -0.78, 0));
      courier.root.rotation.y = state.horseYaw;
    } else {
      courier.root.position.copy(state.pos);
      courier.root.rotation.y = state.yaw;
    }

    courier.updateAnimation(dt, time, {
      speed: state.speed,
      maxSpeed: state.mounted ? 29 : 15,
      mounted: state.mounted,
      grounded: state.grounded,
      turnRate: state.turnRate,
      squash: state.squash,
    });
  }

  // Helper used by screenshot presets to place courier, horse, and camera precisely
  function setPose({
    x,
    z,
    yaw,
    mounted = false,
    speed = 0,
    horseX = null,
    horseZ = null,
    horseYaw = 0,
    camPos = null,
    camTarget = null,
  }) {
    const y = getWalkableHeight(x, z);
    state.pos.set(x, y, z);
    state.yaw = yaw;
    state.mounted = mounted;
    state.speed = speed;
    state.grounded = true;
    state.vy = 0;
    state.squash = 1;
    if (mounted) {
      state.horsePos.set(x, y, z);
      state.horseYaw = yaw;
    } else if (horseX !== null && horseZ !== null) {
      state.horsePos.set(horseX, getWalkableHeight(horseX, horseZ), horseZ);
      state.horseYaw = horseYaw;
    }
    if (camPos && camTarget) {
      state.cameraLocked = true;
      state.lockedCamPos.set(camPos[0], camPos[1], camPos[2]);
      state.lockedCamTarget.set(camTarget[0], camTarget[1], camTarget[2]);
      state.camCurrentPos.copy(state.lockedCamPos);
      state.camLookPos.copy(state.lockedCamTarget);
      // Align camera yaw with composed heading so compass ribbon points accurately!
      const dx = camTarget[0] - camPos[0];
      const dz = camTarget[2] - camPos[2];
      state.camYaw = Math.atan2(-dx, -dz);
      state.targetCamYaw = state.camYaw;
    }
    syncCharacterTransforms(0.016, 1.2, false);
  }

  return { state, setInputEnabled, setTouchMove, tryJump, update, setPose, tryToggleMount };
}

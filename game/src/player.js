// Third-person player & horse controller: weighted movement, horse inertia, coyote/buffered jumps, mount arcs, dynamic FOV & camera
import * as THREE from 'three';
import { BOUND_RADIUS, WATER_LEVEL } from './config.js';
import { clamp, lerp } from './random.js';
import { getTerrainHeight, getWalkableHeight } from './terrain.js';

export function createPlayerController({ courier, horse, domElement, onToast, onInteract, audio }) {
  const startX = -95;
  const startZ = 56;
  const startY = getWalkableHeight(startX, startZ);

  const horseStartX = -76;
  const horseStartZ = 48;

  const BASE_FOV = 52;

  const state = {
    pos: new THREE.Vector3(startX, startY, startZ),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0.72,
    vy: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    squash: 1,
    squashVel: 0,
    stamina: 1,
    infiniteStamina: false,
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
    currentFov: BASE_FOV,
    manualCamCooldown: 3.0,
    // Camera smoothing state
    camLookPos: new THREE.Vector3(startX, startY + 2.2, startZ),
    camCurrentPos: new THREE.Vector3(startX - 10, startY + 6, startZ + 10),
    camLandingDip: 0,
    // Optional locked camera for screenshot presets
    cameraLocked: false,
    lockedCamPos: new THREE.Vector3(),
    lockedCamTarget: new THREE.Vector3(),
    // Step cadence & hint timers
    stepTimer: 0,
    waterHintCooldown: 0,
    boundHintCooldown: 0,
  };

  // Smooth mount / dismount hop transition state
  const mountAnim = {
    active: false,
    mounting: true,
    elapsed: 0,
    duration: 0.24,
    startPos: new THREE.Vector3(),
    startYaw: 0,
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

  function setInfiniteStamina(enabled) {
    state.infiniteStamina = !!enabled;
    if (state.infiniteStamina) {
      state.stamina = 1;
    }
  }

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

  function executeJump() {
    state.vy = state.mounted ? 11.4 : 10.8;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.squash = 1.18;
    if (audio?.playJump) audio.playJump(state.mounted);
    else audio?.playStep(state.mounted);
  }

  function tryJump() {
    if (!inputEnabled) return false;
    if (state.grounded || state.coyoteTimer > 0) {
      executeJump();
      return true;
    }
    // Buffer jump input briefly so pressing Space just before touchdown still launches cleanly
    state.jumpBufferTimer = 0.12;
    return false;
  }

  function tryToggleMount() {
    if (!inputEnabled) return false;
    if (state.mounted) {
      // Smoothly hop off to the left side of the horse
      const seatStart = courier.root.position.clone();
      state.mounted = false;
      const sideX = Math.cos(state.yaw) * 2.15;
      const sideZ = -Math.sin(state.yaw) * 2.15;
      state.horsePos.copy(state.pos);
      state.horseYaw = state.yaw;
      state.pos.x += sideX;
      state.pos.z += sideZ;
      state.pos.y = getWalkableHeight(state.pos.x, state.pos.z);
      state.vel.multiplyScalar(0.28);
      state.vy = 0;
      state.grounded = true;
      mountAnim.active = true;
      mountAnim.mounting = false;
      mountAnim.elapsed = 0;
      mountAnim.duration = 0.22;
      mountAnim.startPos.copy(seatStart);
      mountAnim.startYaw = state.yaw;
      onToast?.('Dismounted — your horse will wait here', 2.4);
      if (audio?.playMount) audio.playMount(false);
      else audio?.playStep(true);
      return true;
    }
    const dHorse = Math.hypot(state.pos.x - state.horsePos.x, state.pos.z - state.horsePos.z);
    if (dHorse < MOUNT_RADIUS) {
      mountAnim.active = true;
      mountAnim.mounting = true;
      mountAnim.elapsed = 0;
      mountAnim.duration = 0.24;
      mountAnim.startPos.copy(state.pos);
      mountAnim.startYaw = state.yaw;
      state.mounted = true;
      state.pos.copy(state.horsePos);
      state.yaw = state.horseYaw;
      state.vel.set(0, 0, 0);
      state.vy = 0;
      state.grounded = true;
      onToast?.('Mounted — hold Shift to gallop!', 2.4);
      if (audio?.playMount) audio.playMount(true);
      else audio?.playStep(true);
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
        if (onInteract) onInteract();
        else tryToggleMount();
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
    state.manualCamCooldown = 0;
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
    state.manualCamCooldown = 0;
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
      // Keep idle or gallop showcase animations alive while holding composed camera & FOV strictly unchanged
      syncCharacterTransforms(dt, time, shotMode);
      camera.position.copy(state.lockedCamPos);
      camera.lookAt(state.lockedCamTarget);
      return;
    }

    state.waterHintCooldown = Math.max(0, state.waterHintCooldown - dt);
    state.boundHintCooldown = Math.max(0, state.boundHintCooldown - dt);
    state.manualCamCooldown = Math.min(5.0, state.manualCamCooldown + dt);

    // Camera keyboard turning (Q/E and Left/Right arrows)
    const camTurnSpeed = 1.9;
    if (inputEnabled) {
      if (keys.has('KeyQ') || keys.has('ArrowLeft')) {
        state.targetCamYaw += camTurnSpeed * dt;
        state.manualCamCooldown = 0;
      }
      if (keys.has('KeyE') || keys.has('ArrowRight')) {
        state.targetCamYaw -= camTurnSpeed * dt;
        state.manualCamCooldown = 0;
      }
      if (keys.has('ArrowUp')) {
        state.targetCamPitch = clamp(state.targetCamPitch - 1.1 * dt, 0.08, 1.05);
        state.manualCamCooldown = 0;
      }
      if (keys.has('ArrowDown')) {
        state.targetCamPitch = clamp(state.targetCamPitch + 1.1 * dt, 0.08, 1.05);
        state.manualCamCooldown = 0;
      }
    }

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

    // Stamina & sprint speed (infinite stamina unlocked upon gathering all 40 fireflies)
    const wantsSprint = inputEnabled && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprint) && hasInput;
    if (state.infiniteStamina) {
      state.stamina = 1;
      state.sprinting = wantsSprint;
    } else if (wantsSprint && state.stamina > 0.04) {
      state.sprinting = true;
      state.stamina = Math.max(0, state.stamina - dt * (state.mounted ? 0.15 : 0.23));
    } else {
      state.sprinting = false;
      state.stamina = Math.min(1, state.stamina + dt * (hasInput ? 0.15 : 0.3));
    }

    let maxSpeed = state.mounted ? (state.sprinting ? 29.5 : 19.5) : (state.sprinting ? 16.5 : 10.8);
    if (state.inDeepWater) maxSpeed *= 0.42;

    // Asymmetric acceleration, braking & horse momentum inertia for tactile movement weight
    const targetVx = wishX * maxSpeed;
    const targetVz = wishZ * maxSpeed;
    let responseRate;
    if (!state.grounded) {
      responseRate = 3.9;
    } else if (state.mounted) {
      if (!hasInput) {
        // Horse glides smoothly to a gentle trot-stop instead of freezing abruptly
        responseRate = 5.0;
      } else {
        const curSpd = Math.hypot(state.vel.x, state.vel.z);
        const align = curSpd > 1.0 ? (state.vel.x * wishX + state.vel.z * wishZ) / curSpd : 1;
        // Pulling back against momentum reins the horse in decisively; launching forward builds muscular power
        responseRate = align < -0.25 ? 10.5 : (state.sprinting ? 9.2 : 7.8);
      }
    } else {
      // Foot movement: nimble acceleration and crisp, grounded deceleration
      responseRate = hasInput ? 14.5 : 16.5;
    }
    const blend = 1 - Math.exp(-dt * responseRate);
    state.vel.x += (targetVx - state.vel.x) * blend;
    state.vel.z += (targetVz - state.vel.z) * blend;
    if (!hasInput && Math.hypot(state.vel.x, state.vel.z) < 0.08) {
      state.vel.x = 0;
      state.vel.z = 0;
    }

    // Smooth yaw turning (horse carves wider, weighty arcs at full gallop; courier pivots nimbly on foot)
    const prevYaw = state.yaw;
    state.speed = Math.hypot(state.vel.x, state.vel.z);
    if (state.speed > 0.35) {
      const targetYaw = Math.atan2(state.vel.x, state.vel.z);
      const gallopFactor = clamp(state.speed / 29.0, 0, 1);
      const turnRateSetting = state.mounted ? lerp(8.8, 5.4, gallopFactor) : 12.2;
      const turnEase = 1 - Math.exp(-dt * turnRateSetting);
      state.yaw += angleDelta(state.yaw, targetYaw) * turnEase;
    }
    state.turnRate = clamp(angleDelta(prevYaw, state.yaw) / Math.max(dt, 0.008), -5, 5);

    // Very gentle camera auto-alignment behind forward riding after manual orbit settles
    if (!dragging && state.manualCamCooldown > 2.2 && state.speed > 4.5 && moveForward > 0.35) {
      const behindYaw = state.yaw + Math.PI;
      const delta = angleDelta(state.targetCamYaw, behindYaw);
      const autoStrength = state.mounted ? 0.42 : 0.24;
      state.targetCamYaw += delta * (1 - Math.exp(-dt * autoStrength));
    }

    // Smoothly ease camera orbit angles & speed-responsive pullback distance
    const speedNormAll = clamp(state.speed / 29.5, 0, 1);
    const speedDistBoost = state.mounted
      ? speedNormAll * 1.85
      : (state.sprinting ? 0.72 : 0);
    const camEase = 1 - Math.exp(-dt * 9.5);
    state.camYaw += (state.targetCamYaw - state.camYaw) * camEase;
    state.camPitch += (state.targetCamPitch - state.camPitch) * camEase;
    state.camDist += (state.targetCamDist + speedDistBoost - state.camDist) * (1 - Math.exp(-dt * 5.2));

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

    // Coyote time, buffered jumps, variable gravity & weighty touchdown spring
    const surfaceY = Math.max(getWalkableHeight(state.pos.x, state.pos.z), WATER_LEVEL - 0.4);
    if (state.grounded) {
      state.coyoteTimer = 0.11;
    } else {
      state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
    }
    if (state.jumpBufferTimer > 0) {
      state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
    }

    if (!state.grounded || state.pos.y > surfaceY + 0.18) {
      if (state.grounded && state.pos.y > surfaceY + 0.18) {
        state.grounded = false;
      }
      // Subtle lighter hang near apex, firmer crisp descent
      const grav = Math.abs(state.vy) < 2.2 ? 21.0 : (state.vy > 0 ? 24.5 : 30.5);
      state.vy -= grav * dt;
      state.pos.y += state.vy * dt;
      if (state.pos.y <= surfaceY) {
        const impactSpeed = -state.vy;
        state.pos.y = surfaceY;
        if (impactSpeed > 4.8) {
          state.squash = clamp(0.86 - impactSpeed * 0.012, 0.72, 0.86);
          state.camLandingDip = -clamp(impactSpeed * 0.025, 0.08, 0.34);
          audio?.playStep(state.mounted);
        }
        state.vy = 0;
        state.grounded = true;
        if (state.jumpBufferTimer > 0) {
          executeJump();
        }
      }
    } else {
      state.pos.y = surfaceY;
      state.vy = 0;
      state.grounded = true;
      if (state.jumpBufferTimer > 0) {
        executeJump();
      }
    }

    // Spring squash & landing camera dip smoothly back to neutral
    const sqForce = (1 - state.squash) * 65 - state.squashVel * 11;
    state.squashVel += sqForce * dt;
    state.squash = clamp(state.squash + state.squashVel * dt, 0.72, 1.24);
    state.camLandingDip = lerp(state.camLandingDip, 0, 1 - Math.exp(-dt * 11));

    // Sync horse position if mounted
    if (state.mounted) {
      state.horsePos.copy(state.pos);
      state.horseYaw = state.yaw;
    }
    state.nearHorse = !state.mounted && Math.hypot(state.pos.x - state.horsePos.x, state.pos.z - state.horsePos.z) < MOUNT_RADIUS;

    // Footstep / gallop audio cadence
    if (state.grounded && state.speed > 1.6 && !state.inDeepWater) {
      const cadence = state.mounted
        ? (0.35 - Math.min(0.17, state.speed * 0.0056))
        : (0.42 - Math.min(0.16, state.speed * 0.009));
      state.stepTimer += dt;
      if (state.stepTimer >= cadence) {
        state.stepTimer = 0;
        audio?.playStep(state.mounted);
      }
    }

    syncCharacterTransforms(dt, time, false);

    // Smooth third-person camera framing with subtle velocity look-ahead, follow lag & dynamic speed FOV
    const lookAheadMag = clamp(state.speed * 0.075, 0, 2.1);
    const dirX = state.speed > 0.3 ? state.vel.x / state.speed : Math.sin(state.yaw);
    const dirZ = state.speed > 0.3 ? state.vel.z / state.speed : Math.cos(state.yaw);
    const lookTargetY = state.pos.y + (state.mounted ? 3.35 : 2.25) + state.camLandingDip;
    const lookGoal = new THREE.Vector3(
      state.pos.x + dirX * lookAheadMag,
      lookTargetY,
      state.pos.z + dirZ * lookAheadMag
    );
    const lookFollow = 1 - Math.exp(-dt * (state.mounted ? 9.5 : 12.2));
    state.camLookPos.lerp(lookGoal, lookFollow);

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
    const camFollow = 1 - Math.exp(-dt * (state.mounted ? 8.0 : 10.4));
    state.camCurrentPos.lerp(desiredCam, camFollow);
    const curCamGround = Math.max(getTerrainHeight(state.camCurrentPos.x, state.camCurrentPos.z), WATER_LEVEL);
    if (state.camCurrentPos.y < curCamGround + 1.65) {
      state.camCurrentPos.y = curCamGround + 1.65;
    }

    // Dynamic speed FOV: expands gently during sprint & horseback gallop for vivid sense of motion
    const targetFov = state.mounted
      ? lerp(BASE_FOV + 1.5, BASE_FOV + 9.0, clamp((state.speed - 4) / 25, 0, 1))
      : lerp(BASE_FOV, BASE_FOV + 3.5, clamp((state.speed - 8) / 8.5, 0, 1));
    state.currentFov = lerp(state.currentFov, targetFov, 1 - Math.exp(-dt * 4.5));
    if (Math.abs(camera.fov - state.currentFov) > 0.015) {
      camera.fov = state.currentFov;
      camera.updateProjectionMatrix();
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

    if (mountAnim.active) {
      mountAnim.elapsed += dt;
      const rawT = clamp(mountAnim.elapsed / mountAnim.duration, 0, 1);
      const easeT = rawT * rawT * (3 - 2 * rawT);
      const hopLift = Math.sin(rawT * Math.PI) * (mountAnim.mounting ? 0.95 : 0.72);

      if (state.mounted) {
        horse.root.updateMatrixWorld(true);
        const seatWorld = new THREE.Vector3();
        horse.riderAnchor.getWorldPosition(seatWorld);
        seatWorld.y -= 0.78;
        courier.root.position.lerpVectors(mountAnim.startPos, seatWorld, easeT);
        courier.root.position.y += hopLift;
        courier.root.rotation.y = mountAnim.startYaw + angleDelta(mountAnim.startYaw, state.horseYaw) * easeT;
      } else {
        courier.root.position.lerpVectors(mountAnim.startPos, state.pos, easeT);
        courier.root.position.y += hopLift;
        courier.root.rotation.y = state.yaw;
      }

      if (rawT >= 1) {
        mountAnim.active = false;
        state.squash = 0.86;
      }
    } else if (state.mounted) {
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
      mounted: state.mounted && (!mountAnim.active || mountAnim.elapsed > mountAnim.duration * 0.45),
      grounded: state.grounded && !mountAnim.active,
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
    mountAnim.active = false;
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

  return { state, setInputEnabled, setInfiniteStamina, setTouchMove, tryJump, update, setPose, tryToggleMount };
}

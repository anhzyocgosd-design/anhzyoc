export interface GamepadButtonLike {
  pressed: boolean;
  value: number;
}

export interface GamepadLike {
  id?: string;
  connected?: boolean;
  mapping?: string;
  axes: readonly number[];
  buttons: readonly GamepadButtonLike[];
}

export interface GamepadDriveInput {
  connected: boolean;
  steer: number;
  drift: boolean;
  boost: boolean;
  brake: boolean;
  siren: boolean;
  pausePressed: boolean;
  cameraTogglePressed: boolean;
}

export interface GamepadMenuSignals {
  connected: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  back: boolean;
  pause: boolean;
}

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface SpatialItem {
  id: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

export function normalizeStickAxis(raw: number | undefined, deadzone = 0.16): number {
  if (raw === undefined || !Number.isFinite(raw)) return 0;
  const clamped = Math.max(-1, Math.min(1, raw));
  const abs = Math.abs(clamped);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / (1 - deadzone);
  return Math.sign(clamped) * Math.min(1, scaled);
}

export function isButtonPressed(btn: GamepadButtonLike | undefined, threshold = 0.32): boolean {
  if (!btn) return false;
  return Boolean(btn.pressed || (Number.isFinite(btn.value) && btn.value >= threshold));
}

/**
 * Many Android / generic Bluetooth controllers report the D-Pad as a single hat-switch axis
 * at axes[9] in [-1..1] while centered rests at ~3.28. Decode 8-way directions cleanly.
 */
export function readHatSwitchDirection(
  axes: readonly number[],
  mapping?: string
): { up: boolean; down: boolean; left: boolean; right: boolean } {
  if (mapping === 'standard' || axes.length < 10) {
    return { up: false, down: false, left: false, right: false };
  }
  const hat = axes[9];
  if (!Number.isFinite(hat) || Math.abs(hat) > 1.08) {
    return { up: false, down: false, left: false, right: false };
  }
  // Standard W3C hat encoding: -1.0=N, -0.71=NE, -0.43=E, -0.14=SE, 0.14=S, 0.43=SW, 0.71=W, 1.0=NW
  const up = hat <= -0.62 || hat >= 0.9;
  const right = hat >= -0.82 && hat <= -0.05;
  const down = hat >= -0.24 && hat <= 0.54;
  const left = hat >= 0.34 && hat <= 1.05;
  return { up, down, left, right };
}

export function readNavigatorGamepads(): readonly (GamepadLike | null | undefined)[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  try {
    return navigator.getGamepads() || [];
  } catch {
    return [];
  }
}

export function hasConnectedGamepad(
  gamepads: readonly (GamepadLike | null | undefined)[]
): boolean {
  for (const gp of gamepads) {
    if (gp && gp.connected !== false) {
      return true;
    }
  }
  return false;
}

export function readActiveGamepadDriveInput(
  gamepads: readonly (GamepadLike | null | undefined)[]
): GamepadDriveInput {
  let connected = false;
  let steer = 0;
  let drift = false;
  let boost = false;
  let brake = false;
  let siren = false;
  let pausePressed = false;
  let cameraTogglePressed = false;

  for (const gp of gamepads) {
    if (!gp || gp.connected === false) continue;
    connected = true;

    const hat = readHatSwitchDirection(gp.axes, gp.mapping);
    const stickX = normalizeStickAxis(gp.axes[0], 0.16);
    const stickY = normalizeStickAxis(gp.axes[1], 0.2);

    const dpadLeft = isButtonPressed(gp.buttons[14]) || hat.left;
    const dpadRight = isButtonPressed(gp.buttons[15]) || hat.right;
    const dpadUp = isButtonPressed(gp.buttons[12]) || hat.up;
    const dpadDown = isButtonPressed(gp.buttons[13]) || hat.down;

    let gpSteer = stickX;
    if (dpadLeft && !dpadRight) gpSteer = -1;
    else if (dpadRight && !dpadLeft) gpSteer = 1;

    if (Math.abs(gpSteer) > Math.abs(steer)) {
      steer = gpSteer;
    }

    // Drift: A (0), X (2), L1/LB (4), L2/LT (6), L3 (10)
    if (
      isButtonPressed(gp.buttons[0]) ||
      isButtonPressed(gp.buttons[2]) ||
      isButtonPressed(gp.buttons[4]) ||
      isButtonPressed(gp.buttons[6], 0.25) ||
      isButtonPressed(gp.buttons[10])
    ) {
      drift = true;
    }

    // Nitro: B (1), R1/RB (5), R2/RT (7), D-Pad Up, or Left Stick Up
    if (
      isButtonPressed(gp.buttons[1]) ||
      isButtonPressed(gp.buttons[5]) ||
      isButtonPressed(gp.buttons[7], 0.25) ||
      dpadUp ||
      stickY < -0.62
    ) {
      boost = true;
    }

    // Emergency Siren Shield: Y / Triangle (3)
    if (isButtonPressed(gp.buttons[3])) {
      siren = true;
    }

    // Brake: D-Pad Down or Left Stick Down
    if (dpadDown || stickY > 0.65) {
      brake = true;
    }

    // Pause / Options / Start
    if (isButtonPressed(gp.buttons[9])) {
      pausePressed = true;
    }

    // Camera POV / 3rd-Person toggle: Select/View (8) or R3 (11)
    if (isButtonPressed(gp.buttons[8]) || isButtonPressed(gp.buttons[11])) {
      cameraTogglePressed = true;
    }
  }

  return { connected, steer, drift, boost, brake, siren, pausePressed, cameraTogglePressed };
}

export function readGamepadMenuSignals(
  gamepads: readonly (GamepadLike | null | undefined)[]
): GamepadMenuSignals {
  let connected = false;
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let confirm = false;
  let back = false;
  let pause = false;

  for (const gp of gamepads) {
    if (!gp || gp.connected === false) continue;
    connected = true;

    const hat = readHatSwitchDirection(gp.axes, gp.mapping);
    const sx = normalizeStickAxis(gp.axes[0], 0.45);
    const sy = normalizeStickAxis(gp.axes[1], 0.45);

    if (isButtonPressed(gp.buttons[12]) || hat.up || sy < -0.35) up = true;
    if (isButtonPressed(gp.buttons[13]) || hat.down || sy > 0.35) down = true;
    if (isButtonPressed(gp.buttons[14]) || hat.left || sx < -0.35) left = true;
    if (isButtonPressed(gp.buttons[15]) || hat.right || sx > 0.35) right = true;

    if (isButtonPressed(gp.buttons[0]) || isButtonPressed(gp.buttons[9])) {
      confirm = true;
    }
    if (isButtonPressed(gp.buttons[1])) {
      back = true;
    }
    if (isButtonPressed(gp.buttons[9])) {
      pause = true;
    }
  }

  return { connected, up, down, left, right, confirm, back, pause };
}

export function findBestSpatialTarget(
  items: readonly SpatialItem[],
  current: SpatialItem | null,
  dir: NavDirection
): SpatialItem | null {
  if (items.length === 0) return null;
  if (!current) return items[0];

  const ux = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  const uy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;

  let best: SpatialItem | null = null;
  let bestScore = Infinity;

  for (const cand of items) {
    if (cand.id === current.id) continue;
    const dx = cand.cx - current.cx;
    const dy = cand.cy - current.cy;
    const primary = dx * ux + dy * uy;
    if (primary <= 4) continue;

    const perp = Math.abs(dx * uy - dy * ux);
    // Favor targets closely aligned in the navigation corridor
    const dist = Math.hypot(dx, dy);
    const score = dist + perp * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  if (best) return best;

  // Clean linear fallback for single-column menus or row ends
  const ordered = [...items].sort((a, b) =>
    Math.abs(a.cy - b.cy) > 10 ? a.cy - b.cy : a.cx - b.cx
  );
  const idx = ordered.findIndex((it) => it.id === current.id);
  if (idx === -1) return ordered[0];
  if (dir === 'down' || dir === 'right') {
    return ordered[(idx + 1) % ordered.length];
  }
  return ordered[(idx - 1 + ordered.length) % ordered.length];
}

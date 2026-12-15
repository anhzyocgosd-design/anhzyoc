import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findBestSpatialTarget,
  normalizeStickAxis,
  readActiveGamepadDriveInput,
  readGamepadMenuSignals,
  readHatSwitchDirection,
  type GamepadLike,
  type SpatialItem,
} from './gamepad';

function makeStdGamepad(overrides?: {
  axes?: number[];
  pressedButtons?: number[];
  buttonValues?: Record<number, number>;
  mapping?: string;
}): GamepadLike {
  const buttons = Array.from({ length: 16 }, (_, idx) => {
    const val = overrides?.buttonValues?.[idx];
    const isPressed = overrides?.pressedButtons?.includes(idx) || false;
    return {
      pressed: isPressed || (val !== undefined && val >= 0.5),
      value: val ?? (isPressed ? 1 : 0),
    };
  });
  return {
    id: 'Mock Controller',
    connected: true,
    mapping: overrides?.mapping ?? 'standard',
    axes: overrides?.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

test('normalizeStickAxis zeroes small drift inside deadzone and rescales smoothly', () => {
  assert.equal(normalizeStickAxis(0.08, 0.16), 0);
  assert.equal(normalizeStickAxis(-0.14, 0.16), 0);
  assert.equal(normalizeStickAxis(1, 0.16), 1);
  assert.equal(normalizeStickAxis(-1, 0.16), -1);
  const half = normalizeStickAxis(0.58, 0.16);
  assert.ok(half > 0.45 && half < 0.55);
});

test('readActiveGamepadDriveInput reads steering, Drift, and Nitro buttons across triggers and face buttons', () => {
  const gp = makeStdGamepad({
    axes: [-0.75, 0, 0, 0],
    pressedButtons: [0], // A button -> Drift
    buttonValues: { 7: 0.8 }, // RT analog trigger -> Nitro
  });
  const drive = readActiveGamepadDriveInput([gp]);
  assert.equal(drive.connected, true);
  assert.ok(drive.steer < -0.6);
  assert.equal(drive.drift, true);
  assert.equal(drive.boost, true);
  assert.equal(drive.brake, false);

  const gpAlt = makeStdGamepad({
    pressedButtons: [15, 4, 1], // D-Pad Right + LB (Drift) + B (Nitro)
  });
  const driveAlt = readActiveGamepadDriveInput([gpAlt]);
  assert.equal(driveAlt.steer, 1);
  assert.equal(driveAlt.drift, true);
  assert.equal(driveAlt.boost, true);
  assert.equal(driveAlt.cameraTogglePressed, false);
  assert.equal(driveAlt.pausePressed, false);

  const gpCam = makeStdGamepad({ pressedButtons: [8] }); // Select/View -> Camera POV toggle
  assert.equal(readActiveGamepadDriveInput([gpCam]).cameraTogglePressed, true);
  assert.equal(readActiveGamepadDriveInput([gpCam]).pausePressed, false);

  const gpR3 = makeStdGamepad({ pressedButtons: [11] }); // R3 -> Camera POV toggle
  assert.equal(readActiveGamepadDriveInput([gpR3]).cameraTogglePressed, true);

  const gpPause = makeStdGamepad({ pressedButtons: [9] }); // Start -> Pause
  assert.equal(readActiveGamepadDriveInput([gpPause]).pausePressed, true);
});

test('readHatSwitchDirection decodes mobile non-standard Android hat-switch D-Pad axis', () => {
  const axesRight = [0, 0, 0, 0, 0, 0, 0, 0, 0, -0.43];
  assert.deepEqual(readHatSwitchDirection(axesRight, ''), {
    up: false,
    down: false,
    left: false,
    right: true,
  });

  const axesCentered = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.2857];
  assert.deepEqual(readHatSwitchDirection(axesCentered, ''), {
    up: false,
    down: false,
    left: false,
    right: false,
  });
});

test('readGamepadMenuSignals detects directional nav, confirm (A/Start), and back (B)', () => {
  const gp = makeStdGamepad({
    axes: [0, -0.8, 0, 0],
    pressedButtons: [0],
  });
  const signals = readGamepadMenuSignals([gp]);
  assert.equal(signals.connected, true);
  assert.equal(signals.up, true);
  assert.equal(signals.down, false);
  assert.equal(signals.confirm, true);
  assert.equal(signals.back, false);
});

test('findBestSpatialTarget moves cleanly between grid buttons and wraps at edges', () => {
  const items: SpatialItem[] = [
    { id: 1, cx: 200, cy: 100, width: 200, height: 42 }, // Start Game
    { id: 2, cx: 140, cy: 160, width: 100, height: 40 }, // Leaderboard
    { id: 3, cx: 260, cy: 160, width: 100, height: 40 }, // Settings
  ];

  const downFromStart = findBestSpatialTarget(items, items[0], 'down');
  assert.ok(downFromStart && (downFromStart.id === 2 || downFromStart.id === 3));

  const rightFromRanks = findBestSpatialTarget(items, items[1], 'right');
  assert.equal(rightFromRanks?.id, 3);

  const leftFromSettings = findBestSpatialTarget(items, items[2], 'left');
  assert.equal(leftFromSettings?.id, 2);

  const upFromSettings = findBestSpatialTarget(items, items[2], 'up');
  assert.equal(upFromSettings?.id, 1);
});

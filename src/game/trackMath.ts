import {
  STAGE_TARGET_METERS,
  type InputState,
  type TukTukState,
  type TrackEntity,
  type ObstacleKind,
  type PickupKind,
  type AnimalKind,
  type CollectibleAnimalKind,
  type CrossingAnimal,
  type StageNumber,
  type TimeOfDay,
} from './types';

import {
  DEFAULT_EQUIPPED_LOADOUT,
  type EquippedLoadout,
} from './garageItems';

export const ROAD_HALF_WIDTH = 6.2;
export const PLAYER_HALF_WIDTH = 1.05;
export const GATE_INTERVAL_METERS = 250;
export const TOTAL_STAGE_GATES = STAGE_TARGET_METERS / GATE_INTERVAL_METERS;

export function roadCenterX(z: number): number {
  return (
    Math.sin(z * 0.0115) * 14.5 +
    Math.sin(z * 0.0047 + 0.9) * 11.0 +
    Math.cos(z * 0.023) * 3.2
  );
}

export function roadCenterSlopeX(z: number): number {
  return (
    Math.cos(z * 0.0115) * 14.5 * 0.0115 +
    Math.cos(z * 0.0047 + 0.9) * 11.0 * 0.0047 -
    Math.sin(z * 0.023) * 3.2 * 0.023
  );
}

export function roadElevationY(z: number): number {
  return Math.sin(z * 0.009) * 2.4 + Math.cos(z * 0.0038) * 1.6;
}

export function roadElevationSlopeY(z: number): number {
  return Math.cos(z * 0.009) * 2.4 * 0.009 - Math.sin(z * 0.0038) * 1.6 * 0.0038;
}

export function createInitialTukTukState(
  carryScore = 0,
  loadout: EquippedLoadout = DEFAULT_EQUIPPED_LOADOUT,
  carryCoinsInRun = 0,
  initialBombCount = 0
): TukTukState {
  const maxHp = loadout.kratip ? 5 : 3;
  const clampedBombs = Math.max(0, Math.min(10, Math.floor(initialBombCount)));
  return {
    z: 0,
    laneOffset: 0,
    lateralVel: 0,
    speed: 22, // starts moving smoothly on open straightaway
    yawAngle: 0,
    rollAngle: 0,
    nitroChargesRemaining: loadout.nitro ? 3 : 0,
    isDrifting: false,
    driftChainPoints: 0,
    driftMultiplier: 1,
    maxDriftCombo: 0,
    score: carryScore,
    coinsEarnedInRun: carryCoinsInRun,
    coinsEarnedInStage: 0,
    gatesCleared: 0,
    hp: maxHp,
    maxHp,
    invulnTimer: 0,
    sirenChargesRemaining: loadout.siren ? 1 : 0,
    sirenInvulnTimer: 0,
    animalShieldsRemaining: loadout.speakers ? 3 : 0,
    amuletChargesRemaining: loadout.amulet ? 1 : 0,
    slowMoChargesRemaining: loadout.sideMirrors ? 2 : 0,
    slowMoTimer: 0,
    bombCount: clampedBombs,
    boostTimer: 0,
    boostDuration: 1,
    nitroBoostPoints: 0,
    elapsedTime: 0,
    immortalMode: false,
  };
}

export function activateSirenShield(state: TukTukState): boolean {
  if (state.sirenChargesRemaining <= 0 || state.sirenInvulnTimer > 0) {
    return false;
  }
  state.sirenChargesRemaining -= 1;
  state.sirenInvulnTimer = 5.0;
  return true;
}

export function activateSlowMotion(state: TukTukState): boolean {
  if (state.slowMoChargesRemaining <= 0 || state.slowMoTimer > 0) {
    return false;
  }
  state.slowMoChargesRemaining -= 1;
  state.slowMoTimer = 5.0;
  return true;
}

export function activateNitroBoost(state: TukTukState): boolean {
  if (state.nitroChargesRemaining <= 0 || state.boostTimer > 0) {
    return false;
  }
  state.nitroChargesRemaining -= 1;
  state.boostTimer = 5.0;
  state.boostDuration = 5.0;
  state.nitroBoostPoints = 0;
  return true;
}

export function reviveFromAmulet(state: TukTukState): boolean {
  if (state.amuletChargesRemaining <= 0) {
    return false;
  }
  state.amuletChargesRemaining -= 1;
  state.hp = state.maxHp;
  state.invulnTimer = 2.8;
  state.speed = 20;
  state.lateralVel = 0;
  state.isDrifting = false;
  state.driftChainPoints = 0;
  state.driftMultiplier = 1;
  return true;
}

export function resolveBombDetonation(
  state: TukTukState,
  entities: TrackEntity[],
  blastZ: number,
  blastRadius = 8.5
): { destroyedObstacles: number; pointsGained: number } {
  let destroyedObstacles = 0;
  for (const entity of entities) {
    if (!entity.active || entity.kind !== 'obstacle') continue;
    if (Math.abs(entity.z - blastZ) <= blastRadius) {
      entity.active = false;
      destroyedObstacles += 1;
    }
  }
  const pointsGained = destroyedObstacles * 120;
  if (pointsGained > 0) {
    state.score += pointsGained;
  }
  return { destroyedObstacles, pointsGained };
}

export interface DifficultyProfile {
  baseCruiseSpeed: number;
  maxSpeed: number;
  spawnSpacing: number;
  obstacleRatio: number;
}

export function getDifficultyForDistance(
  distanceMeters: number,
  stage: StageNumber = 1
): DifficultyProfile {
  const t = Math.min(1, Math.max(0, distanceMeters / STAGE_TARGET_METERS));
  const stageBonus = (stage - 1) * 1.6;
  return {
    baseCruiseSpeed: 29 + stageBonus + t * 13, // ~104 km/h up to ~170 km/h
    maxSpeed: 39 + stageBonus + t * 16,
    spawnSpacing: Math.max(15, 26 - (stage - 1) * 1.1 - t * 8),
    obstacleRatio: Math.min(0.65, 0.36 + (stage - 1) * 0.035 + t * 0.18),
  };
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * alpha;
}

export interface StepResult {
  driftAwarded: number;
  boostTriggered: boolean;
  sirenTriggered: boolean;
  gateJustCleared: boolean;
}

export function stepTukTukPhysics(
  state: TukTukState,
  input: InputState,
  rawDt: number,
  stage: StageNumber = 1
): StepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const diff = getDifficultyForDistance(state.z, stage);
  const clampedSteer = Math.max(-1, Math.min(1, input.steer));

  state.elapsedTime += dt;
  if (state.invulnTimer > 0) {
    state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  }
  if (state.sirenInvulnTimer > 0) {
    state.sirenInvulnTimer = Math.max(0, state.sirenInvulnTimer - dt);
  }

  let sirenTriggered = false;
  if (input.siren) {
    sirenTriggered = activateSirenShield(state);
  }

  let boostTriggered = false;
  if (input.boost) {
    boostTriggered = activateNitroBoost(state);
  }

  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt);
  }

  const targetSpeed = input.brake
    ? Math.max(12, diff.baseCruiseSpeed * 0.55)
    : state.boostTimer > 0
      ? diff.maxSpeed * 1.24
      : input.drift
        ? diff.baseCruiseSpeed * 0.94
        : diff.baseCruiseSpeed;

  const accelLambda = state.boostTimer > 0 ? 5.0 : input.brake ? 6.0 : 2.2;
  state.speed = dampValue(state.speed, targetSpeed, accelLambda, dt);

  const steeringInputActive = Math.abs(clampedSteer) > 0.08;
  const wantsDrift = input.drift && state.speed > 14 && steeringInputActive;

  let driftAwarded = 0;
  if (wantsDrift) {
    state.isDrifting = true;
    const steerGrip = 18.5;
    const targetLatVel = clampedSteer * steerGrip;
    state.lateralVel = dampValue(state.lateralVel, targetLatVel, 8.5, dt);

    const slipTarget = -clampedSteer * 0.44;
    state.yawAngle = dampValue(state.yawAngle, slipTarget, 10.5, dt);
    state.rollAngle = dampValue(state.rollAngle, clampedSteer * 0.16, 10, dt);

    const driftRate = (110 + state.speed * 2.5) * state.driftMultiplier;
    state.driftChainPoints += driftRate * dt;
    state.driftMultiplier = Math.min(
      5,
      1 + Math.floor(state.driftChainPoints / 220) * 0.5
    );
  } else {
    if (state.isDrifting && state.driftChainPoints >= 15) {
      driftAwarded = Math.round(state.driftChainPoints);
      state.score += driftAwarded;
      if (state.boostTimer > 0) {
        state.nitroBoostPoints += driftAwarded;
      }
      if (driftAwarded > state.maxDriftCombo) {
        state.maxDriftCombo = driftAwarded;
      }
    }
    state.isDrifting = false;
    state.driftChainPoints = 0;
    state.driftMultiplier = 1;

    const targetLatVel = clampedSteer * 13.5;
    state.lateralVel = dampValue(state.lateralVel, targetLatVel, 12.0, dt);
    state.yawAngle = dampValue(state.yawAngle, -clampedSteer * 0.15, 11.0, dt);
    state.rollAngle = dampValue(state.rollAngle, clampedSteer * 0.09, 10.0, dt);
  }

  if (stage === 3) {
    const windGust = Math.sin(state.elapsedTime * 1.4) * 0.85 + 0.55;
    state.lateralVel += windGust * dt * 2.2;
  }

  state.laneOffset += state.lateralVel * dt;

  const maxOffset = ROAD_HALF_WIDTH - PLAYER_HALF_WIDTH;
  if (state.laneOffset > maxOffset) {
    state.laneOffset = maxOffset;
    state.lateralVel = Math.min(0, state.lateralVel * -0.25);
  } else if (state.laneOffset < -maxOffset) {
    state.laneOffset = -maxOffset;
    state.lateralVel = Math.max(0, state.lateralVel * -0.25);
  }

  const prevZ = state.z;
  state.z += state.speed * dt;

  // Passive distance points + extra nitro bonus points while boosting
  const distDelta = state.z - prevZ;
  const basePts = distDelta * 1.5;
  state.score += basePts;
  if (state.boostTimer > 0) {
    const nitroBonus = distDelta * 1.8 + dt * 140;
    state.score += nitroBonus;
    state.nitroBoostPoints += basePts + nitroBonus;
  }

  const prevGate = Math.floor(prevZ / GATE_INTERVAL_METERS);
  const currGate = Math.floor(state.z / GATE_INTERVAL_METERS);
  let gateJustCleared = false;
  if (currGate > prevGate) {
    state.gatesCleared = currGate;
    state.score += 250;
    if (state.boostTimer > 0) {
      state.nitroBoostPoints += 250;
    }
    gateJustCleared = true;
  }

  return {
    driftAwarded,
    boostTriggered,
    sirenTriggered,
    gateJustCleared,
  };
}

export interface CollisionOutcome {
  hitObstacle: ObstacleKind | null;
  blockedBySiren: boolean;
  pickedUp: PickupKind | null;
  coinsGained: number;
  pointsGained: number;
  gameOver: boolean;
}

export function resolveEntityCollisions(
  state: TukTukState,
  entities: TrackEntity[]
): CollisionOutcome {
  let hitObstacle: ObstacleKind | null = null;
  let blockedBySiren = false;
  let pickedUp: PickupKind | null = null;
  let coinsGained = 0;
  let pointsGained = 0;

  for (const entity of entities) {
    if (!entity.active) continue;
    if (entity.kind === 'gate' || entity.kind === 'finish') continue;
    const dz = Math.abs(entity.z - state.z);
    if (dz > 2.2 + entity.radius) continue;

    const dx = Math.abs(entity.laneOffset - state.laneOffset);
    const combinedRadius = PLAYER_HALF_WIDTH * 0.85 + entity.radius;
    if (dx > combinedRadius) continue;

    if (entity.kind === 'pickup') {
      entity.active = false;
      const pKind = entity.subKind as PickupKind;
      pickedUp = pKind;
      let gained = 0;
      if (pKind === 'coin') {
        // Coins accumulate in the player's Garage wallet rather than adding to race score
        coinsGained += 1;
        state.coinsEarnedInRun += 1;
        state.coinsEarnedInStage += 1;
      } else if (pKind === 'mango') {
        gained = 200;
        state.speed = Math.max(state.speed, 32);
      } else if (pKind === 'wrench') {
        gained = 150;
        state.hp = Math.min(state.maxHp, state.hp + 1);
      }
      if (gained > 0) {
        pointsGained += gained;
        state.score += gained;
        if (state.boostTimer > 0) {
          state.nitroBoostPoints += gained;
        }
      }
    } else if (entity.kind === 'obstacle') {
      entity.active = false;
      if (state.sirenInvulnTimer > 0) {
        blockedBySiren = true;
      } else if (state.invulnTimer <= 0) {
        hitObstacle = entity.subKind as ObstacleKind;
        if (!state.immortalMode) {
          state.hp = Math.max(0, state.hp - 1);
        }
        state.invulnTimer = 1.35;
        state.speed = Math.max(12, state.speed * 0.48);
        state.isDrifting = false;
        state.driftChainPoints = 0;
        state.driftMultiplier = 1;
        const knockDir =
          Math.abs(state.laneOffset - entity.laneOffset) > 0.05
            ? state.laneOffset >= entity.laneOffset
              ? 1
              : -1
            : entity.id % 2 === 0
              ? 1
              : -1;
        const maxOffset = ROAD_HALF_WIDTH - PLAYER_HALF_WIDTH;
        state.lateralVel = knockDir * 14.5;
        state.laneOffset = Math.max(
          -maxOffset,
          Math.min(maxOffset, state.laneOffset + knockDir * 0.55)
        );
        state.yawAngle = -knockDir * 0.34;
        state.rollAngle = knockDir * 0.24;
      }
    }
  }

  return {
    hitObstacle,
    blockedBySiren,
    pickedUp,
    coinsGained,
    pointsGained,
    gameOver: !state.immortalMode && state.hp <= 0,
  };
}

export function computeGearAndRpm(speedMs: number, boostActive: boolean): {
  speedKmh: number;
  gear: number;
  rpmRatio: number;
} {
  const speedKmh = Math.round(speedMs * 3.6);
  const gear = Math.min(5, Math.max(1, Math.floor(speedKmh / 28) + 1));
  const gearMin = (gear - 1) * 28;
  const rawRatio = (speedKmh - gearMin) / 30;
  const rpmRatio = Math.min(1, Math.max(0.18, boostActive ? 0.96 : rawRatio * 0.78 + 0.22));
  return { speedKmh, gear, rpmRatio };
}

export function formatRallyTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds * 1000) % 1000);
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export interface CrossingAnimalOutcome {
  justTriggeredSpecies: AnimalKind[];
  hitAnimal: AnimalKind | null;
  mountedAnimal: AnimalKind | null;
  shieldedBySpeakers: boolean;
  blockedBySiren: boolean;
  gameOver: boolean;
}

export function stepCrossingAnimals(
  state: TukTukState,
  animals: CrossingAnimal[],
  rawDt: number,
  options?: { collectPedestrians?: boolean }
): CrossingAnimalOutcome {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const justTriggeredSpecies: AnimalKind[] = [];
  let hitAnimal: AnimalKind | null = null;
  let mountedAnimal: AnimalKind | null = null;
  let shieldedBySpeakers = false;
  let blockedBySiren = false;

  for (const animal of animals) {
    if (!animal.active) continue;

    const distAhead = animal.z - state.z;
    if (!animal.triggered && distAhead <= 54 && distAhead >= -4) {
      animal.triggered = true;
    }

    if (animal.triggered) {
      animal.laneOffset += animal.direction * animal.speed * dt;
      animal.animPhase += dt * (animal.speed * 2.4 + 2.5);

      if (!animal.soundPlayed && distAhead <= 46 && distAhead >= -2) {
        animal.soundPlayed = true;
        justTriggeredSpecies.push(animal.species);
      }

      if (Math.abs(animal.laneOffset) > ROAD_HALF_WIDTH + 4.5) {
        animal.active = false;
        continue;
      }
    } else {
      animal.animPhase += dt * 3.0;
    }

    if (Math.abs(distAhead) <= 2.15) {
      const dx = Math.abs(animal.laneOffset - state.laneOffset);
      const isLargeWildlife =
        animal.species === 'camel' ||
        animal.species === 'elephant' ||
        animal.species === 'giraffe' ||
        animal.species === 'lion' ||
        animal.species === 'tiger' ||
        animal.species === 'zebra' ||
        animal.species === 'seal' ||
        animal.species === 'reindeer' ||
        animal.species === 'snowman';
      const lateralThreshold = PLAYER_HALF_WIDTH * 0.85 + (isLargeWildlife ? 0.72 : 0.56);
      if (dx <= lateralThreshold) {
        animal.active = false;
        const collectible = isCollectibleAnimalKind(animal.species);
        if (collectible || options?.collectPedestrians) {
          mountedAnimal = animal.species;
        }

        if (state.sirenInvulnTimer > 0) {
          blockedBySiren = true;
        } else if (collectible && state.animalShieldsRemaining > 0) {
          // Dual Rear Speakers protect against up to 3 animal collisions per stage for free!
          state.animalShieldsRemaining -= 1;
          shieldedBySpeakers = true;
        } else if (state.invulnTimer <= 0) {
          hitAnimal = animal.species;
          if (!state.immortalMode) {
            state.hp = Math.max(0, state.hp - 1);
          }
          state.invulnTimer = 1.35;
          state.speed = Math.max(12, state.speed * 0.52);
          state.isDrifting = false;
          state.driftChainPoints = 0;
          state.driftMultiplier = 1;
          const knockDir =
            Math.abs(state.laneOffset - animal.laneOffset) > 0.05
              ? state.laneOffset >= animal.laneOffset
                ? 1
                : -1
              : animal.direction >= 0
                ? 1
                : -1;
          const maxOffset = ROAD_HALF_WIDTH - PLAYER_HALF_WIDTH;
          state.lateralVel = knockDir * 12.5;
          state.laneOffset = Math.max(
            -maxOffset,
            Math.min(maxOffset, state.laneOffset + knockDir * 0.45)
          );
          state.yawAngle = -knockDir * 0.28;
          state.rollAngle = knockDir * 0.2;
        }
      }
    }
  }

  return {
    justTriggeredSpecies,
    hitAnimal,
    mountedAnimal,
    shieldedBySpeakers,
    blockedBySiren,
    gameOver: !state.immortalMode && state.hp <= 0,
  };
}

export function isCollectibleAnimalKind(species: AnimalKind): species is CollectibleAnimalKind {
  return (
    species !== 'person1' &&
    species !== 'person2' &&
    species !== 'person3' &&
    species !== 'person4' &&
    species !== 'person5'
  );
}

export interface PassengerSlotTransform {
  zone: 'seat' | 'roof';
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * First 3 collected animals sit across the Tuk-Tuk rear passenger bench (y=0.93, z~0.92).
 * From the 4th collected animal onward, they stack in neat staggered tiers on top of the canopy roof (y>=2.24).
 */
export function computePassengerSlotTransform(index: number): PassengerSlotTransform {
  const safeIdx = Math.max(0, Math.floor(index));
  if (safeIdx < 3) {
    const seatXs = [-0.42, 0, 0.42];
    const seatZs = [0.93, 0.90, 0.93];
    const seatYaws = [-0.14, 0, 0.14];
    return {
      zone: 'seat',
      x: seatXs[safeIdx],
      y: 0.93,
      z: seatZs[safeIdx],
      yaw: Math.PI + seatYaws[safeIdx],
    };
  }

  const roofIdx = safeIdx - 3;
  const perLayer = 6;
  const layer = Math.floor(roofIdx / perLayer);
  const slotInLayer = roofIdx % perLayer;
  const col = slotInLayer % 3; // 3 across (-0.38, 0, +0.38)
  const row = Math.floor(slotInLayer / 3); // 2 front/back rows (z=0.08, z=0.78)
  const roofXs = [-0.38, 0, 0.38];
  const roofZs = [0.08, 0.78];
  const x = roofXs[col] + (layer % 2 === 1 ? (col === 1 ? 0.1 : -0.06) : 0);
  const z = roofZs[row] + (layer % 2 === 1 ? 0.1 : 0);
  // Canopy arch peaks around y=2.32 at x=0 and curves slightly down toward edges
  const canopyArchDrop = Math.abs(x) * 0.16;
  const y = 2.31 - canopyArchDrop + layer * 0.44;
  return {
    zone: 'roof',
    x,
    y,
    z,
    yaw: Math.PI + ((slotInLayer % 3) - 1) * 0.16,
  };
}

export const TIME_OF_DAY_OPTIONS: readonly TimeOfDay[] = ['morning', 'day', 'evening', 'night'];

export function pickRandomTimeOfDay(
  previous?: TimeOfDay | null,
  rng: () => number = Math.random
): TimeOfDay {
  const candidates = previous
    ? TIME_OF_DAY_OPTIONS.filter((t) => t !== previous)
    : TIME_OF_DAY_OPTIONS;
  const r = Math.max(0, Math.min(0.999999, rng()));
  return candidates[Math.floor(r * candidates.length)];
}


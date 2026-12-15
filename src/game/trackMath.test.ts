import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROAD_HALF_WIDTH,
  PLAYER_HALF_WIDTH,
  createInitialTukTukState,
  stepTukTukPhysics,
  resolveEntityCollisions,
  stepCrossingAnimals,
  roadCenterX,
  formatRallyTime,
  isCollectibleAnimalKind,
  computePassengerSlotTransform,
  getDifficultyForDistance,
  reviveFromAmulet,
  resolveBombDetonation,
  activateSlowMotion,
  activateNitroBoost,
  TIME_OF_DAY_OPTIONS,
  pickRandomTimeOfDay,
} from './trackMath';
import {
  DEFAULT_EQUIPPED_LOADOUT,
  DOLL_UNIT_PRICE,
  GARAGE_CATALOG,
  MAX_DOLL_COUNT,
  cycleEquippedDolls,
  getDollCountFromIds,
  getNextBuyableDollId,
  itemIdsToLoadout,
  loadoutToItemIds,
  toggleGarageItemEquip,
  type GarageItemId,
} from './garageItems';
import type { CrossingAnimal, TrackEntity } from './types';

test('roadCenterX produces smooth continuous curves', () => {
  const x0 = roadCenterX(0);
  const x1 = roadCenterX(0.5);
  assert.ok(Math.abs(x1 - x0) < 1.0, 'curve step should be continuous');
});

test('Tuk-Tuk survives opening seconds with zero input and advances forward', () => {
  const state = createInitialTukTukState();
  for (let i = 0; i < 180; i++) {
    stepTukTukPhysics(state, { steer: 0, drift: false, boost: false, brake: false }, 1 / 60);
  }
  assert.ok(state.z > 60, 'Tuk-Tuk should advance smoothly down the road');
  assert.equal(state.hp, 3);
  assert.ok(state.score > 50);
});

test('steering left/right moves laneOffset and clamps inside road edges', () => {
  const state = createInitialTukTukState();
  for (let i = 0; i < 120; i++) {
    stepTukTukPhysics(state, { steer: 1, drift: false, boost: false, brake: false }, 1 / 60);
  }
  assert.ok(state.laneOffset > 2);
  assert.ok(state.laneOffset <= ROAD_HALF_WIDTH - PLAYER_HALF_WIDTH + 0.001);

  for (let i = 0; i < 240; i++) {
    stepTukTukPhysics(state, { steer: -1, drift: false, boost: false, brake: false }, 1 / 60);
  }
  assert.ok(state.laneOffset < -2);
  assert.ok(state.laneOffset >= -(ROAD_HALF_WIDTH - PLAYER_HALF_WIDTH) - 0.001);
});

test('drifting accumulates combo points and banks score on release', () => {
  const state = createInitialTukTukState();
  for (let i = 0; i < 90; i++) {
    stepTukTukPhysics(state, { steer: 1, drift: true, boost: false, brake: false }, 1 / 60);
  }
  assert.equal(state.isDrifting, true);
  assert.ok(state.driftChainPoints > 100);
  assert.equal(state.nitroChargesRemaining, 0);

  const scoreBeforeBank = state.score;
  const res = stepTukTukPhysics(
    state,
    { steer: 0, drift: false, boost: false, brake: false },
    1 / 60
  );
  assert.equal(state.isDrifting, false);
  assert.ok(res.driftAwarded >= 100);
  assert.ok(state.score > scoreBeforeBank);
  assert.equal(state.maxDriftCombo, res.driftAwarded);
});

test('pickups award points and heal; obstacles reduce HP and trigger gameOver at 0', () => {
  const state = createInitialTukTukState();
  state.hp = 2;

  const entities: TrackEntity[] = [
    {
      id: 1,
      kind: 'pickup',
      subKind: 'mango',
      z: state.z + 0.5,
      laneOffset: state.laneOffset,
      radius: 0.9,
      active: true,
    },
    {
      id: 2,
      kind: 'pickup',
      subKind: 'wrench',
      z: state.z + 0.6,
      laneOffset: state.laneOffset,
      radius: 0.9,
      active: true,
    },
  ];

  const pickupOutcome = resolveEntityCollisions(state, entities);
  assert.equal(pickupOutcome.pointsGained, 350);
  assert.equal(state.hp, 3);

  const obstacle1: TrackEntity = {
    id: 3,
    kind: 'obstacle',
    subKind: 'barrier',
    z: state.z + 0.4,
    laneOffset: state.laneOffset,
    radius: 1.0,
    active: true,
  };
  const hit1 = resolveEntityCollisions(state, [obstacle1]);
  assert.equal(hit1.hitObstacle, 'barrier');
  assert.equal(state.hp, 2);
  assert.equal(hit1.gameOver, false);

  // Invulnerable window ignores immediate second hit
  const obstacle2: TrackEntity = { ...obstacle1, id: 4, active: true };
  const hitDuringInvuln = resolveEntityCollisions(state, [obstacle2]);
  assert.equal(hitDuringInvuln.hitObstacle, null);
  assert.equal(state.hp, 2);

  // Expire invuln and hit twice more -> gameOver
  state.invulnTimer = 0;
  state.hp = 1;
  const obstacle3: TrackEntity = { ...obstacle1, id: 5, active: true };
  const fatalHit = resolveEntityCollisions(state, [obstacle3]);
  assert.equal(fatalHit.gameOver, true);
  assert.equal(state.hp, 0);
});

test('crossing animals trigger dash & sound when approached and collide in lane', () => {
  const state = createInitialTukTukState();
  const animals: CrossingAnimal[] = [
    {
      id: 1,
      species: 'duck',
      z: 30,
      laneOffset: -5,
      direction: 1,
      speed: 4.5,
      triggered: false,
      soundPlayed: false,
      active: true,
      animPhase: 0,
    },
    {
      id: 2,
      species: 'cat',
      z: 0.5,
      laneOffset: 0,
      direction: -1,
      speed: 5.5,
      triggered: true,
      soundPlayed: true,
      active: true,
      animPhase: 0,
    },
  ];

  const out = stepCrossingAnimals(state, animals, 0.05);
  assert.equal(animals[0].triggered, true);
  assert.ok(animals[0].laneOffset > -5, 'duck should dash across toward +laneOffset');
  assert.deepEqual(out.justTriggeredSpecies, ['duck']);
  assert.equal(out.hitAnimal, 'cat');
  assert.equal(state.hp, 2);
});

test('formatRallyTime formats mm:ss.ms accurately', () => {
  assert.equal(formatRallyTime(24.333), '0:24.333');
  assert.equal(formatRallyTime(81.045), '1:21.045');
});

test('isCollectibleAnimalKind excludes pedestrians and accepts all animal obstacles', () => {
  for (const animal of [
    'dog',
    'rabbit',
    'chicken',
    'cat',
    'duck',
    'squirrel',
    'camel',
    'lion',
    'giraffe',
    'elephant',
    'zebra',
    'tiger',
    'gazelle',
    'penguin',
    'seal',
    'crab',
    'turtle',
    'reindeer',
    'snowman',
    'ninja',
  ] as const) {
    assert.equal(isCollectibleAnimalKind(animal), true);
  }
  for (const person of ['person1', 'person2', 'person3', 'person4', 'person5'] as const) {
    assert.equal(isCollectibleAnimalKind(person), false);
  }
});

test('computePassengerSlotTransform places first 3 on rear seat and stacks 4th+ on roof', () => {
  for (let i = 0; i < 3; i++) {
    const slot = computePassengerSlotTransform(i);
    assert.equal(slot.zone, 'seat');
    assert.equal(slot.y, 0.93);
  }

  const roofFirst = computePassengerSlotTransform(3);
  assert.equal(roofFirst.zone, 'roof');
  assert.ok(roofFirst.y > 2.2);

  const roofSecondTier = computePassengerSlotTransform(9);
  assert.equal(roofSecondTier.zone, 'roof');
  assert.ok(roofSecondTier.y > roofFirst.y + 0.35);
});

test('getDifficultyForDistance supports Stage 6 Rainy Beach progression', () => {
  const start6 = getDifficultyForDistance(0, 6);
  const end6 = getDifficultyForDistance(3000, 6);
  assert.ok(start6.baseCruiseSpeed > getDifficultyForDistance(0, 5).baseCruiseSpeed);
  assert.ok(end6.maxSpeed > start6.maxSpeed);
});

test('coins increment wallet currency without adding to race score', () => {
  const state = createInitialTukTukState();
  const initialScore = state.score;
  const coinEntity: TrackEntity = {
    id: 101,
    kind: 'pickup',
    subKind: 'coin',
    z: state.z + 0.4,
    laneOffset: state.laneOffset,
    radius: 0.9,
    active: true,
  };
  const out = resolveEntityCollisions(state, [coinEntity]);
  assert.equal(out.pickedUp, 'coin');
  assert.equal(out.pointsGained, 0);
  assert.equal(out.coinsGained, 1);
  assert.equal(state.score, initialScore);
  assert.equal(state.coinsEarnedInStage, 1);
  assert.equal(state.coinsEarnedInRun, 1);
});

test('kratip accessory increases starting and max HP to 5 and allows healing up to 5', () => {
  const state = createInitialTukTukState(0, {
    ...DEFAULT_EQUIPPED_LOADOUT,
    kratip: true,
  });
  assert.equal(state.hp, 5);
  assert.equal(state.maxHp, 5);
  state.hp = 4;

  const wrench: TrackEntity = {
    id: 102,
    kind: 'pickup',
    subKind: 'wrench',
    z: state.z + 0.3,
    laneOffset: state.laneOffset,
    radius: 0.9,
    active: true,
  };
  resolveEntityCollisions(state, [wrench]);
  assert.equal(state.hp, 5);
});

test('speakers accessory grants 3 free animal shields per stage while still mounting collectible animals', () => {
  const state = createInitialTukTukState(0, {
    ...DEFAULT_EQUIPPED_LOADOUT,
    speakers: true,
  });
  assert.equal(state.animalShieldsRemaining, 3);
  assert.equal(state.hp, 3);

  for (let i = 0; i < 4; i++) {
    const animal: CrossingAnimal = {
      id: 200 + i,
      species: 'duck',
      z: state.z + 0.2,
      laneOffset: state.laneOffset,
      direction: 1,
      speed: 4,
      triggered: true,
      soundPlayed: true,
      active: true,
      animPhase: 0,
    };
    const out = stepCrossingAnimals(state, [animal], 0.016);
    if (i < 3) {
      assert.equal(out.shieldedBySpeakers, true);
      assert.equal(out.mountedAnimal, 'duck');
      assert.equal(out.hitAnimal, null);
      assert.equal(state.hp, 3);
    } else {
      assert.equal(out.shieldedBySpeakers, false);
      assert.equal(out.hitAnimal, 'duck');
      assert.equal(out.mountedAnimal, 'duck');
      assert.equal(state.hp, 2);
    }
  }
  assert.equal(state.animalShieldsRemaining, 0);
});

test('siren accessory activates 5s invincibility once per stage and blocks obstacle & animal damage', () => {
  const state = createInitialTukTukState(0, {
    ...DEFAULT_EQUIPPED_LOADOUT,
    siren: true,
  });
  assert.equal(state.sirenChargesRemaining, 1);

  const step1 = stepTukTukPhysics(
    state,
    { steer: 0, drift: false, boost: false, brake: false, siren: true },
    1 / 60
  );
  assert.equal(step1.sirenTriggered, true);
  assert.equal(state.sirenChargesRemaining, 0);
  assert.ok(state.sirenInvulnTimer > 4.9);

  const barrier: TrackEntity = {
    id: 301,
    kind: 'obstacle',
    subKind: 'barrier',
    z: state.z + 0.3,
    laneOffset: state.laneOffset,
    radius: 1.0,
    active: true,
  };
  const colOut = resolveEntityCollisions(state, [barrier]);
  assert.equal(colOut.blockedBySiren, true);
  assert.equal(colOut.hitObstacle, null);
  assert.equal(state.hp, 3);

  const tigerObstacle: CrossingAnimal = {
    id: 302,
    species: 'lion',
    z: state.z + 0.2,
    laneOffset: state.laneOffset,
    direction: 1,
    speed: 4,
    triggered: true,
    soundPlayed: true,
    active: true,
    animPhase: 0,
  };
  const animalOut = stepCrossingAnimals(state, [tigerObstacle], 0.016);
  assert.equal(animalOut.blockedBySiren, true);
  assert.equal(animalOut.mountedAnimal, 'lion');
  assert.equal(animalOut.hitAnimal, null);
  assert.equal(state.hp, 3);
});

test('amulet necklace revives once per stage at crash position and blocks second revive in same stage', () => {
  const state = createInitialTukTukState(1250, {
    ...DEFAULT_EQUIPPED_LOADOUT,
    kratip: true,
    amulet: true,
  });
  state.z = 1480;
  state.hp = 0;
  assert.equal(state.amuletChargesRemaining, 1);

  const firstRevive = reviveFromAmulet(state);
  assert.equal(firstRevive, true);
  assert.equal(state.amuletChargesRemaining, 0);
  assert.equal(state.hp, 5);
  assert.equal(state.z, 1480);
  assert.equal(state.score, 1250);
  assert.ok(state.invulnTimer > 2.5);

  state.hp = 0;
  const secondRevive = reviveFromAmulet(state);
  assert.equal(secondRevive, false);
  assert.equal(state.hp, 0);
});

test('resolveBombDetonation destroys nearby obstacles without harming pickups and awards points', () => {
  const state = createInitialTukTukState(100, undefined, 0, 4);
  assert.equal(state.bombCount, 4);

  const entities: TrackEntity[] = [
    { id: 1, kind: 'obstacle', subKind: 'barrier', z: 50, laneOffset: -1, radius: 1, active: true },
    { id: 2, kind: 'obstacle', subKind: 'cone', z: 54, laneOffset: 2, radius: 0.7, active: true },
    { id: 3, kind: 'obstacle', subKind: 'cart', z: 80, laneOffset: 0, radius: 1, active: true },
    { id: 4, kind: 'pickup', subKind: 'coin', z: 51, laneOffset: 0, radius: 0.8, active: true },
  ];

  const blast = resolveBombDetonation(state, entities, 52, 8.5);
  assert.equal(blast.destroyedObstacles, 2);
  assert.equal(blast.pointsGained, 240);
  assert.equal(entities[0].active, false);
  assert.equal(entities[1].active, false);
  assert.equal(entities[2].active, true);
  assert.equal(entities[3].active, true);
  assert.equal(state.score, 340);
});

test('stepCrossingAnimals mounts all Stage 3 savanna wildlife including elephant, zebra, tiger, and gazelle', () => {
  for (const species of ['elephant', 'zebra', 'tiger', 'gazelle'] as const) {
    const state = createInitialTukTukState();
    const animal: CrossingAnimal = {
      id: 901,
      species,
      z: state.z + 0.5,
      laneOffset: state.laneOffset,
      direction: 1,
      speed: 5,
      triggered: true,
      soundPlayed: true,
      active: true,
      animPhase: 0,
    };
    const out = stepCrossingAnimals(state, [animal], 0.016);
    assert.equal(out.mountedAnimal, species);
    assert.equal(out.hitAnimal, species);
    assert.equal(animal.active, false);
  }
});

test('stepCrossingAnimals mounts snowman and ninja obstacles onto the Tuk-Tuk', () => {
  for (const species of ['snowman', 'ninja'] as const) {
    const state = createInitialTukTukState();
    const obstacle: CrossingAnimal = {
      id: 910,
      species,
      z: state.z + 0.4,
      laneOffset: state.laneOffset,
      direction: 1,
      speed: 5,
      triggered: true,
      soundPlayed: true,
      active: true,
      animPhase: 0,
    };
    const out = stepCrossingAnimals(state, [obstacle], 0.016);
    assert.equal(out.mountedAnimal, species);
    assert.equal(out.hitAnimal, species);
    assert.equal(obstacle.active, false);
    assert.equal(state.hp, 2);
  }
});

test('immortalMode prevents HP loss and gameOver on obstacle collisions while keeping knockback and speed drop', () => {
  const state = createInitialTukTukState();
  state.immortalMode = true;
  state.hp = 1;
  state.speed = 34;
  state.isDrifting = true;
  state.driftChainPoints = 200;

  const obstacle1: TrackEntity = {
    id: 950,
    kind: 'obstacle',
    subKind: 'barrier',
    z: state.z + 0.3,
    laneOffset: state.laneOffset + 0.2,
    radius: 1.0,
    active: true,
  };
  const hit1 = resolveEntityCollisions(state, [obstacle1]);
  assert.equal(hit1.hitObstacle, 'barrier');
  assert.equal(hit1.gameOver, false);
  assert.equal(state.hp, 1);
  assert.ok(state.speed < 20, 'speed should drop on obstacle hit in immortalMode');
  assert.ok(Math.abs(state.lateralVel) >= 12, 'lateral knockback velocity should apply');
  assert.ok(state.laneOffset < 0, 'car should bounce away from obstacle');
  assert.equal(state.isDrifting, false);
  assert.ok(state.invulnTimer > 1.0);

  // Repeated hit after invuln expires still never reduces HP or causes gameOver
  state.invulnTimer = 0;
  state.speed = 32;
  const obstacle2: TrackEntity = {
    id: 951,
    kind: 'obstacle',
    subKind: 'cone',
    z: state.z + 0.2,
    laneOffset: state.laneOffset,
    radius: 0.9,
    active: true,
  };
  const hit2 = resolveEntityCollisions(state, [obstacle2]);
  assert.equal(hit2.hitObstacle, 'cone');
  assert.equal(hit2.gameOver, false);
  assert.equal(state.hp, 1);
  assert.ok(state.speed < 20);
});

test('immortalMode prevents HP loss and gameOver on crossing animal collisions while keeping knockback and speed drop', () => {
  const state = createInitialTukTukState();
  state.immortalMode = true;
  state.hp = 1;
  state.speed = 35;

  const animal: CrossingAnimal = {
    id: 960,
    species: 'reindeer',
    z: state.z + 0.4,
    laneOffset: state.laneOffset + 0.25,
    direction: -1,
    speed: 5,
    triggered: true,
    soundPlayed: true,
    active: true,
    animPhase: 0,
  };
  const out = stepCrossingAnimals(state, [animal], 0.016);
  assert.equal(out.hitAnimal, 'reindeer');
  assert.equal(out.gameOver, false);
  assert.equal(state.hp, 1);
  assert.ok(state.speed < 20, 'speed should drop on animal hit in immortalMode');
  assert.ok(Math.abs(state.lateralVel) >= 10, 'animal hit should bounce tuk-tuk laterally');
  assert.ok(state.laneOffset < 0);
});

test('TIME_OF_DAY_OPTIONS covers morning, day, evening, and night; pickRandomTimeOfDay avoids immediate repeat', () => {
  assert.deepEqual(TIME_OF_DAY_OPTIONS, ['morning', 'day', 'evening', 'night']);
  for (const prev of TIME_OF_DAY_OPTIONS) {
    for (const r of [0, 0.34, 0.67, 0.999]) {
      const next = pickRandomTimeOfDay(prev, () => r);
      assert.ok(TIME_OF_DAY_OPTIONS.includes(next));
      assert.notEqual(next, prev);
    }
  }
  assert.equal(pickRandomTimeOfDay(null, () => 0.1), 'morning');
  assert.equal(pickRandomTimeOfDay(null, () => 0.9), 'night');
});

test('driver glasses equip mutually exclusively while preserving utilities and caps', () => {
  let equipped = toggleGarageItemEquip([], 'side_mirrors');
  equipped = toggleGarageItemEquip(equipped, 'cap_yellow');
  equipped = toggleGarageItemEquip(equipped, 'glasses_black');
  assert.deepEqual(equipped, ['side_mirrors', 'cap_yellow', 'glasses_black']);

  // Switching to orange sunglasses replaces glasses_black while keeping mirrors and cap
  equipped = toggleGarageItemEquip(equipped, 'glasses_orange');
  assert.deepEqual(equipped, ['side_mirrors', 'cap_yellow', 'glasses_orange']);

  // Switching through clear and blue stays mutually exclusive
  equipped = toggleGarageItemEquip(equipped, 'glasses_clear');
  assert.deepEqual(equipped, ['side_mirrors', 'cap_yellow', 'glasses_clear']);
  equipped = toggleGarageItemEquip(equipped, 'glasses_blue');
  assert.deepEqual(equipped, ['side_mirrors', 'cap_yellow', 'glasses_blue']);

  // Toggling active glasses removes them cleanly
  equipped = toggleGarageItemEquip(equipped, 'glasses_blue');
  assert.deepEqual(equipped, ['side_mirrors', 'cap_yellow']);

  // Catalog prices: side_mirrors = 1500, each glasses = 1
  const mirrorsItem = GARAGE_CATALOG.find((i) => i.id === 'side_mirrors');
  assert.equal(mirrorsItem?.price, 1500);
  for (const gid of ['glasses_black', 'glasses_orange', 'glasses_clear', 'glasses_blue'] as const) {
    const gItem = GARAGE_CATALOG.find((i) => i.id === gid);
    assert.equal(gItem?.price, 1);
  }
});

test('itemIdsToLoadout and loadoutToItemIds round-trip side_mirrors and glasses', () => {
  const loadout = itemIdsToLoadout(['kratip', 'side_mirrors', 'cap_black', 'glasses_orange']);
  assert.equal(loadout.kratip, true);
  assert.equal(loadout.sideMirrors, true);
  assert.equal(loadout.cap, 'cap_black');
  assert.equal(loadout.glasses, 'glasses_orange');

  const ids = loadoutToItemIds(loadout);
  assert.deepEqual(ids, ['kratip', 'side_mirrors', 'cap_black', 'glasses_orange']);
});

test('side mirrors grant 2 Slow-Motion activations of 5s per stage and prevent overlapping or 3rd activation', () => {
  const noMirrorsState = createInitialTukTukState(0, DEFAULT_EQUIPPED_LOADOUT);
  assert.equal(noMirrorsState.slowMoChargesRemaining, 0);
  assert.equal(activateSlowMotion(noMirrorsState), false);

  const state = createInitialTukTukState(0, {
    ...DEFAULT_EQUIPPED_LOADOUT,
    sideMirrors: true,
  });
  assert.equal(state.slowMoChargesRemaining, 2);
  assert.equal(state.slowMoTimer, 0);

  // First activation
  assert.equal(activateSlowMotion(state), true);
  assert.equal(state.slowMoChargesRemaining, 1);
  assert.equal(state.slowMoTimer, 5.0);

  // Overlapping activation blocked while active
  assert.equal(activateSlowMotion(state), false);
  assert.equal(state.slowMoChargesRemaining, 1);

  // Second activation after expiry
  state.slowMoTimer = 0;
  assert.equal(activateSlowMotion(state), true);
  assert.equal(state.slowMoChargesRemaining, 0);
  assert.equal(state.slowMoTimer, 5.0);

  // Third activation blocked
  state.slowMoTimer = 0;
  assert.equal(activateSlowMotion(state), false);
  assert.equal(state.slowMoChargesRemaining, 0);
});

test('built-in drift/pickup Nitro is removed when Nitro Tank is not equipped', () => {
  const state = createInitialTukTukState(0, DEFAULT_EQUIPPED_LOADOUT);
  assert.equal(state.nitroChargesRemaining, 0);

  for (let i = 0; i < 90; i++) {
    stepTukTukPhysics(state, { steer: -1, drift: true, boost: false, brake: false }, 1 / 60);
  }
  const boostRes = stepTukTukPhysics(
    state,
    { steer: 0, drift: false, boost: true, brake: false },
    1 / 60
  );
  assert.equal(boostRes.boostTriggered, false);
  assert.equal(state.boostTimer, 0);

  const mango: TrackEntity = {
    id: 980,
    kind: 'pickup',
    subKind: 'mango',
    z: state.z + 0.3,
    laneOffset: state.laneOffset,
    radius: 0.9,
    active: true,
  };
  resolveEntityCollisions(state, [mango]);
  assert.equal(state.boostTimer, 0);
});

test('nitro Garage item costs 1500, round-trips in loadout, and grants 3x 5s boosts per stage', () => {
  const nitroItem = GARAGE_CATALOG.find((i) => i.id === 'nitro');
  assert.equal(nitroItem?.price, 1500);

  const loadout = itemIdsToLoadout(['nitro', 'cap_yellow']);
  assert.equal(loadout.nitro, true);
  assert.deepEqual(loadoutToItemIds(loadout), ['nitro', 'cap_yellow']);

  const state = createInitialTukTukState(0, loadout);
  assert.equal(state.nitroChargesRemaining, 3);
  assert.equal(state.boostTimer, 0);

  // 1st activation via physics input
  const step1 = stepTukTukPhysics(
    state,
    { steer: 0, drift: false, boost: true, brake: false },
    1 / 60
  );
  assert.equal(step1.boostTriggered, true);
  assert.equal(state.nitroChargesRemaining, 2);
  assert.ok(state.boostTimer > 4.9);

  // Overlapping activation blocked
  assert.equal(activateNitroBoost(state), false);
  assert.equal(state.nitroChargesRemaining, 2);

  // 2nd and 3rd activations succeed
  state.boostTimer = 0;
  assert.equal(activateNitroBoost(state), true);
  assert.equal(state.nitroChargesRemaining, 1);
  assert.equal(state.boostTimer, 5.0);

  state.boostTimer = 0;
  assert.equal(activateNitroBoost(state), true);
  assert.equal(state.nitroChargesRemaining, 0);
  assert.equal(state.boostTimer, 5.0);

  // 4th activation blocked
  state.boostTimer = 0;
  assert.equal(activateNitroBoost(state), false);
  assert.equal(state.nitroChargesRemaining, 0);
});

test('stepCrossingAnimals mounts pedestrians when collectPedestrians is enabled (Multiplayer) and skips mounting them in Solo', () => {
  for (const person of ['person1', 'person2', 'person3', 'person4', 'person5'] as const) {
    const soloState = createInitialTukTukState();
    const soloPed: CrossingAnimal = {
      id: 990,
      species: person,
      z: soloState.z + 0.3,
      laneOffset: soloState.laneOffset,
      direction: 1,
      speed: 3.4,
      triggered: true,
      soundPlayed: true,
      active: true,
      animPhase: 0,
    };
    const soloOut = stepCrossingAnimals(soloState, [soloPed], 0.016);
    assert.equal(soloOut.mountedAnimal, null);
    assert.equal(soloOut.hitAnimal, person);

    const mpState = createInitialTukTukState();
    const mpPed: CrossingAnimal = {
      ...soloPed,
      id: 991,
      active: true,
    };
    const mpOut = stepCrossingAnimals(mpState, [mpPed], 0.016, { collectPedestrians: true });
    assert.equal(mpOut.mountedAnimal, person);
    assert.equal(mpOut.hitAnimal, person);
  }
});

test('rear plastic doll costs 500 coins each, stacks up to 3 in a row, and cycles equipped count cleanly', () => {
  assert.equal(DOLL_UNIT_PRICE, 500);
  assert.equal(MAX_DOLL_COUNT, 3);

  for (const id of ['doll_1', 'doll_2', 'doll_3'] as const) {
    const item = GARAGE_CATALOG.find((i) => i.id === id);
    assert.equal(item?.price, 500);
    assert.equal(item?.category, 'doll');
  }

  assert.equal(getNextBuyableDollId([]), 'doll_1');
  assert.equal(getNextBuyableDollId(['doll_1']), 'doll_2');
  assert.equal(getNextBuyableDollId(['doll_1', 'doll_2']), 'doll_3');
  assert.equal(getNextBuyableDollId(['doll_1', 'doll_2', 'doll_3']), null);

  const loadout2 = itemIdsToLoadout(['kratip', 'doll_1', 'doll_2']);
  assert.equal(loadout2.dollCount, 2);
  assert.deepEqual(loadoutToItemIds(loadout2), ['kratip', 'doll_1', 'doll_2']);

  const loadout3 = itemIdsToLoadout(['doll_1', 'doll_2', 'doll_3', 'cap_yellow']);
  assert.equal(loadout3.dollCount, 3);
  assert.deepEqual(loadoutToItemIds(loadout3), ['doll_1', 'doll_2', 'doll_3', 'cap_yellow']);

  const owned: GarageItemId[] = ['kratip', 'doll_1', 'doll_2', 'doll_3'];
  let eq: GarageItemId[] = ['kratip', 'doll_1', 'doll_2', 'doll_3'];
  eq = cycleEquippedDolls(owned, eq);
  assert.equal(getDollCountFromIds(eq), 0);
  assert.equal(eq.includes('kratip'), true);

  eq = cycleEquippedDolls(owned, eq);
  assert.equal(getDollCountFromIds(eq), 1);

  eq = cycleEquippedDolls(owned, eq);
  assert.equal(getDollCountFromIds(eq), 2);

  eq = cycleEquippedDolls(owned, eq);
  assert.equal(getDollCountFromIds(eq), 3);
});




import test from 'node:test';
import assert from 'node:assert/strict';
import { createVillagePedestrians, stepVillagePedestrians } from './villageModels';

test('createVillagePedestrians scatters villagers on both sides safely off the asphalt', () => {
  let seed = 17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const peds = createVillagePedestrians(22, 0, rand);
  assert.equal(peds.length, 22);

  const hasLeft = peds.some((p) => p.side === -1);
  const hasRight = peds.some((p) => p.side === 1);
  const hasForward = peds.some((p) => p.walkDirZ === 1);
  const hasBackward = peds.some((p) => p.walkDirZ === -1);

  assert.ok(hasLeft && hasRight, 'villagers should spawn on both left and right roadsides');
  assert.ok(hasForward && hasBackward, 'villagers should walk in both directions along the road');

  for (const p of peds) {
    assert.ok(p.distFromEdge >= 1.35 && p.distFromEdge <= 4.8, 'villager stays safely on roadside verge');
    assert.ok(p.z >= 10 && p.z <= 200);
  }
});

test('stepVillagePedestrians animates random roadside movement, stays off asphalt, and recycles ahead', () => {
  let seed = 99;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const peds = createVillagePedestrians(10, 0, rand);
  // Force one pedestrian to walk toward the asphalt edge and one behind the camera
  peds[0].pauseTimer = 0;
  peds[0].walkDirZ = 1;
  peds[0].driftDirX = -1.0;
  peds[0].distFromEdge = 1.4;
  const startZ0 = peds[0].z;
  const startPhase0 = peds[0].walkPhase;

  peds[1].z = 5;

  for (let i = 0; i < 30; i++) {
    stepVillagePedestrians(peds, 0.05, 40, rand);
  }

  assert.notEqual(peds[0].z, startZ0, 'active villager moves along roadside');
  assert.ok(peds[0].walkPhase > startPhase0, 'walk phase advances for leg/arm animation');
  assert.ok(peds[0].distFromEdge >= 1.35, 'villager never steps onto asphalt road');
  assert.ok(peds[1].z >= 40 + 100, 'villager behind camera recycles smoothly ahead');
});

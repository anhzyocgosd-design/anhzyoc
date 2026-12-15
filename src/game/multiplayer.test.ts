import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_MOUNTED_PASSENGERS,
  MAX_ROOM_RACERS,
  MULTIPLAYER_STAGES_COUNT,
  computeTournamentStandingsMeta,
  generateBotProfile,
  generateRoomCode,
  getStartingGridLaneOffset,
  sanitizeMountedPassengers,
  sanitizeSelectedStages,
  sortLiveRacePositions,
  sortMultiplayerStandings,
  type StageResultEntry,
} from './multiplayerTypes.ts';

function sr(stageIndex: number, time: number, crashed = false, score = 1000): StageResultEntry {
  return { stageIndex, stage: 1, time, crashed, score };
}

test('sortMultiplayerStandings ranks by lowest 4-stage average placement, then 1st-place finishes, then totalTime', () => {
  // Across 4 stages:
  // r2 finishes #1, #2, #1, #1 -> avgRank = 1.25 (3 wins) => 1st overall even with lower score
  // r1 finishes #2, #1, #2, #2 -> avgRank = 1.75 (1 win)  => 2nd overall
  // r3 finishes #3, #4, #3, #4 -> avgRank = 3.50 (0 wins, totalTime 340)
  // r4 finishes #4, #3, #4, #3 -> avgRank = 3.50 (0 wins, totalTime 332) => beats r3 on time
  const racers = [
    {
      id: 'r1',
      totalScore: 9900,
      totalTime: 292,
      joinedAt: 1,
      stageResults: [sr(0, 72), sr(1, 69), sr(2, 74), sr(3, 77)],
    },
    {
      id: 'r2',
      totalScore: 6200,
      totalTime: 288,
      joinedAt: 2,
      stageResults: [sr(0, 70), sr(1, 71), sr(2, 71), sr(3, 76)],
    },
    {
      id: 'r3',
      totalScore: 7100,
      totalTime: 340,
      joinedAt: 3,
      stageResults: [sr(0, 80), sr(1, 90), sr(2, 82), sr(3, 88)],
    },
    {
      id: 'r4',
      totalScore: 7000,
      totalTime: 332,
      joinedAt: 4,
      stageResults: [sr(0, 83), sr(1, 84), sr(2, 85), sr(3, 80)],
    },
  ];

  const ranked = sortMultiplayerStandings(racers);
  assert.deepEqual(
    ranked.map((r) => r.id),
    ['r2', 'r1', 'r4', 'r3']
  );
  const meta = computeTournamentStandingsMeta(racers);
  assert.equal(meta.get('r2')?.avgRank, 1.25);
  assert.equal(meta.get('r2')?.firstPlaceCount, 3);
  assert.equal(meta.get('r1')?.avgRank, 1.75);
});

test('sortMultiplayerStandings uses 1st-place count to break identical average placement ties', () => {
  // Both average 1.5 across 2 stages:
  // a: #1 and #2 (1 first-place win)
  // b: #2 and #1 (1 first-place win), vs c: #1, #3 (avg 2.0) vs tie with #2, #2 (avg 2.0, 0 wins)
  const racers = [
    {
      id: 'consistent',
      totalTime: 140,
      joinedAt: 1,
      stageResults: [sr(0, 70), sr(1, 70)], // #2 and #2 -> avg 2.0, 0 wins
    },
    {
      id: 'winner',
      totalTime: 145,
      joinedAt: 2,
      stageResults: [sr(0, 68), sr(1, 77)], // #1 and #3 -> avg 2.0, 1 win
    },
    {
      id: 'third',
      totalTime: 150,
      joinedAt: 3,
      stageResults: [sr(0, 75), sr(1, 67)], // #3 and #1 -> avg 2.0, 1 win (slower time than winner)
    },
  ];
  const ranked = sortMultiplayerStandings(racers);
  assert.deepEqual(
    ranked.map((r) => r.id),
    ['winner', 'third', 'consistent']
  );
});

test('sanitizeMountedPassengers keeps valid animals/pedestrians/snowman/ninja and caps at 40', () => {
  const input = [
    'dog',
    'person1',
    'snowman',
    'ninja',
    'person5',
    'invalid_entity',
    ...Array.from({ length: 50 }, () => 'cat'),
  ];
  const clean = sanitizeMountedPassengers(input);
  assert.equal(clean.length, MAX_MOUNTED_PASSENGERS);
  assert.equal(clean[0], 'dog');
  assert.equal(clean[1], 'person1');
  assert.equal(clean[2], 'snowman');
  assert.equal(clean[3], 'ninja');
  assert.equal(clean[4], 'person5');
  assert.equal(clean[5], 'cat');
});

test('sortLiveRacePositions orders finishers by fastest time ahead of active and crashed racers', () => {
  const racers = [
    {
      id: 'crashed',
      stageFinished: true,
      stageCrashed: true,
      stageTime: 300,
      stageZ: 1200,
      totalScore: 900,
      totalTime: 300,
      joinedAt: 1,
    },
    {
      id: 'active-lead',
      stageFinished: false,
      stageCrashed: false,
      stageTime: 65,
      stageZ: 2800,
      totalScore: 2200,
      totalTime: 65,
      joinedAt: 2,
    },
    {
      id: 'finisher-2',
      stageFinished: true,
      stageCrashed: false,
      stageTime: 78.4,
      stageZ: 3000,
      totalScore: 3400,
      totalTime: 78.4,
      joinedAt: 3,
    },
    {
      id: 'finisher-1',
      stageFinished: true,
      stageCrashed: false,
      stageTime: 72.1,
      stageZ: 3000,
      totalScore: 3300,
      totalTime: 72.1,
      joinedAt: 4,
    },
  ];

  const live = sortLiveRacePositions(racers);
  assert.deepEqual(
    live.map((r) => r.id),
    ['finisher-1', 'finisher-2', 'active-lead', 'crashed']
  );
});

test('generateBotProfile avoids already used names and produces valid flag & color', () => {
  const used = new Set<string>();
  const bots = Array.from({ length: MAX_ROOM_RACERS }, (_, idx) => {
    const bot = generateBotProfile(used, idx);
    assert.ok(bot.name.length >= 3);
    assert.ok(!used.has(bot.name));
    used.add(bot.name);
    assert.equal(bot.countryCode.length, 2);
    assert.ok(bot.colorHex > 0);
    return bot;
  });
  assert.equal(bots.length, 8);
});

test('sanitizeSelectedStages always yields exactly 4 valid stages from 1..8', () => {
  const custom = sanitizeSelectedStages([8, 7, 6, 5]);
  assert.deepEqual(custom, [8, 7, 6, 5]);
  assert.equal(custom.length, MULTIPLAYER_STAGES_COUNT);

  const partial = sanitizeSelectedStages([7, 99 as unknown as number]);
  assert.equal(partial.length, 4);
  assert.equal(partial[0], 7);
  for (const st of partial) {
    assert.ok(st >= 1 && st <= 8);
  }
});

test('generateRoomCode creates 6-char unambiguous uppercase codes and avoids collisions', () => {
  const existing = new Set<string>(['ABC234']);
  const code = generateRoomCode(existing);
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.ok(!existing.has(code));
});

test('getStartingGridLaneOffset returns distinct lanes across 8 slots', () => {
  const lanes = Array.from({ length: MAX_ROOM_RACERS }, (_, i) => getStartingGridLaneOffset(i));
  assert.equal(new Set(lanes).size, 8);
});

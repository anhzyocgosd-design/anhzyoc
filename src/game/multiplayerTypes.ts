import { ALL_ANIMAL_KINDS, type AnimalKind, type StageNumber } from './types.ts';

export const MAX_MOUNTED_PASSENGERS = 40;

export const MAX_ROOM_RACERS = 8;
export const MULTIPLAYER_STAGES_COUNT = 4;
export const MULTIPLAYER_FINISH_BONUS = 1000;
export const MULTIPLAYER_DNF_TIME_PENALTY_SEC = 300;
export const ALL_AVAILABLE_STAGES: StageNumber[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const DEFAULT_MULTIPLAYER_STAGES: [StageNumber, StageNumber, StageNumber, StageNumber] = [
  1, 6, 7, 8,
];

export interface StageDefinitionMeta {
  stage: StageNumber;
  shortName: string;
  title: string;
  thaiName: string;
  accentClass: string;
}

export const STAGE_DEFINITIONS: Record<StageNumber, StageDefinitionMeta> = {
  1: {
    stage: 1,
    shortName: 'ROUTE 108',
    title: 'Route 108',
    thaiName: 'ด่าน 1 · ถนนหมายเลข 108',
    accentClass: 'from-sky-500 to-amber-400',
  },
  2: {
    stage: 2,
    shortName: 'DESERT',
    title: 'Desert',
    thaiName: 'ด่าน 2 · ทะเลทราย',
    accentClass: 'from-indigo-600 to-cyan-500',
  },
  3: {
    stage: 3,
    shortName: 'SAVANNA',
    title: 'African Savanna',
    thaiName: 'ด่าน 3 · ทุ่งหญ้าสะวันนา',
    accentClass: 'from-purple-600 to-rose-500',
  },
  4: {
    stage: 4,
    shortName: 'ALPINE SNOW',
    title: 'Alpine Snow',
    thaiName: 'ด่าน 4 · ภูเขาหิมะ',
    accentClass: 'from-teal-600 to-amber-300',
  },
  5: {
    stage: 5,
    shortName: 'DOWNTOWN CITY',
    title: 'Downtown City',
    thaiName: 'ด่าน 5 · ถนนกลางเมือง',
    accentClass: 'from-blue-500 to-emerald-400',
  },
  6: {
    stage: 6,
    shortName: 'SEASIDE',
    title: 'Seaside',
    thaiName: 'ด่าน 6 · ชายทะเล',
    accentClass: 'from-sky-400 to-cyan-500',
  },
  7: {
    stage: 7,
    shortName: 'CHRISTMAS',
    title: 'Christmas Wonderland',
    thaiName: 'ด่าน 7 · คริสต์มาสซานต้า',
    accentClass: 'from-rose-600 to-emerald-500',
  },
  8: {
    stage: 8,
    shortName: 'SAKURA JAPAN',
    title: 'Japanese Sakura',
    thaiName: 'ด่าน 8 · ซากุระญี่ปุ่น',
    accentClass: 'from-pink-500 to-rose-400',
  },
};

export const RACER_COLOR_PALETTE: number[] = [
  0x1e66ff, // Royal Blue
  0xe11d48, // Crimson Red
  0x10b981, // Emerald Green
  0xf97316, // Tangerine Orange
  0x8b5cf6, // Electric Violet
  0x06b6d4, // Bright Cyan
  0xec4899, // Neon Pink
  0xeab308, // Championship Gold
];

export const BOT_NAME_POOL: string[] = [
  'Somchai Turbo',
  'PadThai Blitz',
  'Nong Mango',
  'KhaoSan Cat',
  'BKK Rocket',
  'Chaiyo Drift',
  'Durian King',
  'Siam Lightning',
  'TukTuk Ninja',
  'Phuket Wave',
  'ChiangMai Fox',
  'TomYum Express',
  'MooPing Dash',
  'Ayutthaya Ace',
  'Sukhumvit Pro',
  'Samui Racer',
  'Mango Sticky',
  'Tuktuk Tiger',
  'Lanna Flash',
  'Pattaya Jet',
  'Silom Spark',
  'Krabi Storm',
  'Chaophraya 99',
  'Korat Sonic',
];

export const BOT_COUNTRY_CODES: string[] = [
  'th',
  'jp',
  'kr',
  'sg',
  'my',
  'id',
  'vn',
  'gb',
  'us',
  'br',
  'fr',
  'de',
  'au',
  'ca',
];

export type RoomVisibility = 'public' | 'private';
export type RoomPhase = 'waiting' | 'countdown' | 'racing' | 'stage_results' | 'tournament_over';

export interface StageResultEntry {
  stageIndex: number;
  stage: StageNumber;
  score: number;
  time: number;
  crashed: boolean;
  rank?: number;
}

export interface MultiplayerRacerSlot {
  id: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  countryCode: string;
  colorHex: number;
  slotIndex: number;
  connected: boolean;
  joinedAt: number;
  stageZ: number;
  laneOffset: number;
  yawAngle: number;
  rollAngle: number;
  speed: number;
  isDrifting: boolean;
  boostActive: boolean;
  stageScore: number;
  stageTime: number;
  stageFinished: boolean;
  stageCrashed: boolean;
  carriedScore: number;
  carriedTime: number;
  totalScore: number;
  totalTime: number;
  stagesCompleted: number;
  stageResults: StageResultEntry[];
  mountedPassengers: AnimalKind[];
}

export interface MultiplayerRacerRenderState {
  id: string;
  name: string;
  isBot: boolean;
  countryCode: string;
  colorHex: number;
  slotIndex: number;
  stageZ: number;
  laneOffset: number;
  yawAngle: number;
  rollAngle: number;
  speed: number;
  isDrifting: boolean;
  boostActive: boolean;
  stageFinished: boolean;
  stageCrashed: boolean;
  liveRank: number;
  mountedPassengers: AnimalKind[];
}

export interface MultiplayerRoomSummary {
  roomId: string;
  code: string;
  name: string;
  visibility: RoomVisibility;
  hostName: string;
  phase: RoomPhase;
  playerCount: number;
  humanCount: number;
  botCount: number;
  maxPlayers: number;
  selectedStages: [StageNumber, StageNumber, StageNumber, StageNumber];
  currentStageIndex: number;
  immortalMode: boolean;
}

export interface MultiplayerRoomState {
  roomId: string;
  code: string;
  name: string;
  visibility: RoomVisibility;
  hostId: string;
  phase: RoomPhase;
  selectedStages: [StageNumber, StageNumber, StageNumber, StageNumber];
  currentStageIndex: number;
  immortalMode: boolean;
  countdownEndsAt: number | null;
  stageStartedAt: number | null;
  countdownSecondsRemaining: number | null;
  racers: MultiplayerRacerSlot[];
}

export type ClientToServerMessage =
  | { type: 'LIST_ROOMS' }
  | {
      type: 'CREATE_ROOM';
      roomName: string;
      visibility: RoomVisibility;
      playerName: string;
      countryCode: string;
      selectedStages?: StageNumber[];
      immortalMode?: boolean;
    }
  | {
      type: 'JOIN_ROOM';
      roomId?: string;
      code?: string;
      playerName: string;
      countryCode: string;
    }
  | { type: 'LEAVE_ROOM' }
  | {
      type: 'UPDATE_PROFILE';
      playerName: string;
      countryCode: string;
    }
  | { type: 'TOGGLE_READY'; ready?: boolean }
  | { type: 'ADD_BOT' }
  | { type: 'FILL_BOTS' }
  | { type: 'REMOVE_BOT'; botId?: string }
  | { type: 'UPDATE_STAGES'; selectedStages: StageNumber[] }
  | { type: 'UPDATE_IMMORTAL_MODE'; immortalMode: boolean }
  | { type: 'START_MATCH' }
  | {
      type: 'STAGE_TELEMETRY';
      stageIndex: number;
      stageZ: number;
      laneOffset: number;
      yawAngle: number;
      rollAngle: number;
      speed: number;
      isDrifting: boolean;
      boostActive: boolean;
      stageScore: number;
      stageTime: number;
      mountedPassengers?: AnimalKind[];
    }
  | {
      type: 'STAGE_FINISHED';
      stageIndex: number;
      stageScore: number;
      stageTime: number;
      crashed: boolean;
      mountedPassengers?: AnimalKind[];
    }
  | { type: 'NEXT_STAGE' }
  | { type: 'RESTART_TOURNAMENT' };

export type ServerToClientMessage =
  | { type: 'CONNECTED'; clientId: string; publicRooms: MultiplayerRoomSummary[] }
  | { type: 'PUBLIC_ROOMS'; rooms: MultiplayerRoomSummary[] }
  | { type: 'ROOM_STATE'; room: MultiplayerRoomState; youId: string }
  | { type: 'LEFT_ROOM' }
  | { type: 'ERROR'; message: string };

export interface StageRankMapEntry {
  stageIndex: number;
  stage: StageNumber;
  rank: number;
  time: number;
  crashed: boolean;
}

export interface TournamentStandingMeta {
  racerId: string;
  stagesCompleted: number;
  avgRank: number;
  firstPlaceCount: number;
  stageRanks: StageRankMapEntry[];
  totalTime: number;
}

const ANIMAL_KIND_SET = new Set<string>(ALL_ANIMAL_KINDS);

export function sanitizeMountedPassengers(raw: unknown): AnimalKind[] {
  if (!Array.isArray(raw)) return [];
  const out: AnimalKind[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && ANIMAL_KIND_SET.has(item)) {
      out.push(item as AnimalKind);
      if (out.length >= MAX_MOUNTED_PASSENGERS) break;
    }
  }
  return out;
}

type StandingInput = {
  id: string;
  joinedAt: number;
  totalTime: number;
  totalScore?: number;
  stagesCompleted?: number;
  stageResults?: StageResultEntry[];
};

export function computeTournamentStandingsMeta<T extends StandingInput>(
  racers: readonly T[]
): Map<string, TournamentStandingMeta> {
  // Collect all distinct stage indices recorded across racers
  const stageIndices = new Set<number>();
  for (const r of racers) {
    for (const res of r.stageResults ?? []) {
      stageIndices.add(res.stageIndex);
    }
  }

  // Authoritatively compute placement (1..N) per stageIndex by first-to-finish (clean !crashed, fastest time)
  const stagePlacementLookup = new Map<number, Map<string, number>>();
  for (const sIdx of stageIndices) {
    const participants: Array<{ id: string; joinedAt: number; entry: StageResultEntry }> = [];
    for (const r of racers) {
      const entry = r.stageResults?.find((sr) => sr.stageIndex === sIdx);
      if (entry) {
        participants.push({ id: r.id, joinedAt: r.joinedAt, entry });
      }
    }
    participants.sort((a, b) => {
      if (a.entry.crashed !== b.entry.crashed) return a.entry.crashed ? 1 : -1;
      if (Math.abs(a.entry.time - b.entry.time) > 0.0001) return a.entry.time - b.entry.time;
      if (
        typeof a.entry.rank === 'number' &&
        typeof b.entry.rank === 'number' &&
        a.entry.rank !== b.entry.rank
      ) {
        return a.entry.rank - b.entry.rank;
      }
      return a.joinedAt - b.joinedAt;
    });
    const mapForStage = new Map<string, number>();
    participants.forEach((p, idx) => {
      const computedRank = idx + 1;
      mapForStage.set(p.id, computedRank);
    });
    stagePlacementLookup.set(sIdx, mapForStage);
  }

  const metaMap = new Map<string, TournamentStandingMeta>();
  for (const r of racers) {
    const results = [...(r.stageResults ?? [])].sort((a, b) => a.stageIndex - b.stageIndex);
    const stageRanks: StageRankMapEntry[] = results.map((res) => {
      const computedRank = stagePlacementLookup.get(res.stageIndex)?.get(r.id);
      const rank =
        typeof computedRank === 'number' && computedRank > 0
          ? computedRank
          : typeof res.rank === 'number' && res.rank > 0
            ? res.rank
            : 1;
      return {
        stageIndex: res.stageIndex,
        stage: res.stage,
        rank,
        time: res.time,
        crashed: res.crashed,
      };
    });
    const stagesCompleted = stageRanks.length > 0 ? stageRanks.length : r.stagesCompleted ?? 0;
    const avgRank =
      stageRanks.length > 0
        ? stageRanks.reduce((sum, s) => sum + s.rank, 0) / stageRanks.length
        : 99;
    const firstPlaceCount = stageRanks.filter((s) => s.rank === 1).length;
    metaMap.set(r.id, {
      racerId: r.id,
      stagesCompleted,
      avgRank,
      firstPlaceCount,
      stageRanks,
      totalTime: r.totalTime,
    });
  }
  return metaMap;
}

/**
 * Primary championship ranking rule:
 * 1. More completed stages ahead of fewer completed stages (during partial progress)
 * 2. Lowest average placement across completed stages wins (`aAvgRank - bAvgRank`)
 * 3. Tie-breaker 1: Most 1st-place finishes (`bWins - aWins`)
 * 4. Tie-breaker 2: Fastest cumulative race time (`a.totalTime - b.totalTime`)
 * 5. Deterministic tie-breaker on join order (`a.joinedAt - b.joinedAt`)
 */
export function sortMultiplayerStandings<T extends StandingInput>(racers: readonly T[]): T[] {
  const meta = computeTournamentStandingsMeta(racers);
  return [...racers].sort((a, b) => {
    const ma = meta.get(a.id)!;
    const mb = meta.get(b.id)!;
    if (mb.stagesCompleted !== ma.stagesCompleted) {
      return mb.stagesCompleted - ma.stagesCompleted;
    }
    if (Math.abs(ma.avgRank - mb.avgRank) > 0.0001) {
      return ma.avgRank - mb.avgRank;
    }
    if (mb.firstPlaceCount !== ma.firstPlaceCount) {
      return mb.firstPlaceCount - ma.firstPlaceCount;
    }
    if (Math.abs(a.totalTime - b.totalTime) > 0.0001) {
      return a.totalTime - b.totalTime;
    }
    return a.joinedAt - b.joinedAt;
  });
}

/**
 * Live in-stage position sorting for the HUD race board:
 * 1. Clean finishers ordered by fastest stage finish time (1st across finish line wins #1)
 * 2. Active racers ordered by farthest distance along the track (`stageZ`)
 * 3. Crashed racers ordered behind active racers by farthest distance reached
 */
export function sortLiveRacePositions<
  T extends Pick<
    MultiplayerRacerSlot,
    'stageFinished' | 'stageCrashed' | 'stageTime' | 'stageZ' | 'totalTime' | 'joinedAt'
  >,
>(racers: readonly T[]): T[] {
  return [...racers].sort((a, b) => {
    const bucket = (r: T) => (r.stageFinished && !r.stageCrashed ? 0 : !r.stageCrashed ? 1 : 2);
    const ba = bucket(a);
    const bb = bucket(b);
    if (ba !== bb) return ba - bb;
    if (ba === 0) {
      if (Math.abs(a.stageTime - b.stageTime) > 0.0001) return a.stageTime - b.stageTime;
    }
    if (Math.abs(b.stageZ - a.stageZ) > 0.05) return b.stageZ - a.stageZ;
    if (Math.abs(a.totalTime - b.totalTime) > 0.0001) return a.totalTime - b.totalTime;
    return a.joinedAt - b.joinedAt;
  });
}

export function sanitizeDisplayName(raw: string, fallback = 'Racer'): string {
  const cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function sanitizeCountryCode(raw: string): string {
  const clean = String(raw || 'th')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  return clean.length === 2 ? clean : 'th';
}

export function sanitizeSelectedStages(
  raw?: readonly number[] | null
): [StageNumber, StageNumber, StageNumber, StageNumber] {
  const valid: StageNumber[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const n = Number(item);
      if (n === 1 || n === 2 || n === 3 || n === 4 || n === 5 || n === 6 || n === 7 || n === 8) {
        valid.push(n);
      }
      if (valid.length >= MULTIPLAYER_STAGES_COUNT) break;
    }
  }
  let fallbackIdx = 0;
  while (valid.length < MULTIPLAYER_STAGES_COUNT) {
    const candidate = DEFAULT_MULTIPLAYER_STAGES[fallbackIdx % DEFAULT_MULTIPLAYER_STAGES.length];
    fallbackIdx++;
    if (!valid.includes(candidate) || valid.length >= ALL_AVAILABLE_STAGES.length) {
      valid.push(candidate);
    } else {
      const unused = ALL_AVAILABLE_STAGES.find((s) => !valid.includes(s)) ?? candidate;
      valid.push(unused);
    }
  }
  return [valid[0], valid[1], valid[2], valid[3]];
}

export function generateRoomCode(existingCodes?: ReadonlySet<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existingCodes || !existingCodes.has(code)) {
      return code;
    }
  }
  return `TK${Math.floor(1000 + Math.random() * 9000)}`;
}

export function generateBotProfile(
  usedNames: Iterable<string>,
  slotIndex: number
): { name: string; countryCode: string; colorHex: number } {
  const taken = new Set(Array.from(usedNames).map((n) => n.toLowerCase()));
  const candidates = BOT_NAME_POOL.filter((n) => !taken.has(n.toLowerCase()));
  let chosenName: string;
  if (candidates.length > 0) {
    chosenName = candidates[Math.floor(Math.random() * candidates.length)];
  } else {
    const base = BOT_NAME_POOL[Math.floor(Math.random() * BOT_NAME_POOL.length)];
    chosenName = `${base} #${slotIndex + 1}`;
  }
  const countryCode = BOT_COUNTRY_CODES[Math.floor(Math.random() * BOT_COUNTRY_CODES.length)];
  const colorHex = RACER_COLOR_PALETTE[slotIndex % RACER_COLOR_PALETTE.length];
  return { name: chosenName, countryCode, colorHex };
}

export function getStartingGridLaneOffset(slotIndex: number): number {
  const lanes = [-4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2];
  return lanes[((slotIndex % lanes.length) + lanes.length) % lanes.length];
}

const STAGE_PASSENGER_POOL: Record<StageNumber, readonly AnimalKind[]> = {
  1: ['dog', 'rabbit', 'chicken', 'cat', 'duck', 'squirrel', 'person1', 'person2', 'person3', 'person4', 'person5'],
  2: ['camel', 'dog', 'cat', 'chicken', 'rabbit', 'duck'],
  3: ['zebra', 'lion', 'elephant', 'giraffe', 'tiger', 'gazelle'],
  4: ['penguin', 'seal', 'snowman', 'reindeer', 'rabbit'],
  5: ['dog', 'cat', 'chicken', 'duck', 'person1', 'person2', 'person3', 'person4', 'person5'],
  6: ['crab', 'turtle', 'dog', 'duck'],
  7: ['reindeer', 'snowman', 'penguin', 'dog'],
  8: ['ninja', 'dog', 'cat', 'chicken'],
};

export function pickStageObstaclePassenger(stage: StageNumber): AnimalKind {
  const pool = STAGE_PASSENGER_POOL[stage] ?? STAGE_PASSENGER_POOL[1];
  return pool[Math.floor(Math.random() * pool.length)] ?? 'dog';
}

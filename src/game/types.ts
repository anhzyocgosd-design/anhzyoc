import type { EquippedLoadout } from './garageItems.ts';

export type GamePhase =
  | 'title'
  | 'garage'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'gameover';

export type StageNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CameraViewMode = 'chase' | 'pov';

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';

export const STAGE_TARGET_METERS = 3000;

export interface InputState {
  steer: number; // -1 (left) to +1 (right)
  drift: boolean;
  boost: boolean;
  brake: boolean;
  siren?: boolean;
  bomb?: boolean;
  slowMo?: boolean;
}

export interface TukTukState {
  z: number; // forward distance along current stage track (m)
  laneOffset: number; // lateral offset from road centerline (-roadHalfWidth..+roadHalfWidth)
  lateralVel: number; // m/s lateral velocity
  speed: number; // m/s forward speed
  yawAngle: number; // visual yaw / drift slip angle (radians)
  rollAngle: number; // chassis lean angle (radians)
  nitroChargesRemaining: number; // 3 wheelie+flame boost uses per stage when Nitro Tank is equipped
  isDrifting: boolean;
  driftChainPoints: number;
  driftMultiplier: number;
  maxDriftCombo: number;
  score: number;
  coinsEarnedInRun: number;
  coinsEarnedInStage: number;
  gatesCleared: number;
  hp: number;
  maxHp: number;
  invulnTimer: number; // seconds of post-hit invulnerability
  sirenChargesRemaining: number; // 1 per stage when Emergency Beacon is equipped
  sirenInvulnTimer: number; // seconds remaining of 5s Emergency Beacon invincibility
  animalShieldsRemaining: number; // 3 free animal collision shields per stage with Dual Speakers
  amuletChargesRemaining: number; // 1 checkpoint revive per stage when Amulet is equipped
  slowMoChargesRemaining: number; // 2 slow-motion charges per stage when Side Mirrors are equipped
  slowMoTimer: number; // real-time seconds remaining of 5s Slow-Motion effect
  bombCount: number; // remaining consumable obstacle-clearing bombs (0..10)
  boostTimer: number; // seconds remaining of nitro boost
  boostDuration: number; // initial duration of active boost
  nitroBoostPoints: number; // points earned during current/recent nitro boost
  elapsedTime: number; // seconds
  immortalMode?: boolean; // multiplayer immortal mode: knockback & slow down without HP loss
}

export type ObstacleKind = 'barrier' | 'cone' | 'crates' | 'cart';
export type PickupKind = 'coin' | 'mango' | 'wrench';
export type CollectibleAnimalKind =
  | 'rabbit'
  | 'cat'
  | 'dog'
  | 'chicken'
  | 'duck'
  | 'squirrel'
  | 'camel'
  | 'lion'
  | 'giraffe'
  | 'elephant'
  | 'zebra'
  | 'tiger'
  | 'gazelle'
  | 'penguin'
  | 'seal'
  | 'crab'
  | 'turtle'
  | 'reindeer'
  | 'snowman'
  | 'ninja';
export type PedestrianObstacleKind =
  | 'person1'
  | 'person2'
  | 'person3'
  | 'person4'
  | 'person5';
export type AnimalKind = CollectibleAnimalKind | PedestrianObstacleKind;

export const ALL_ANIMAL_KINDS: readonly AnimalKind[] = [
  'rabbit',
  'cat',
  'dog',
  'chicken',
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
  'person1',
  'person2',
  'person3',
  'person4',
  'person5',
];

export interface TrackEntity {
  id: number;
  kind: 'obstacle' | 'pickup' | 'gate' | 'finish';
  subKind: ObstacleKind | PickupKind | 'gate' | 'finish';
  z: number;
  laneOffset: number; // relative to road centerline
  radius: number;
  active: boolean;
  hitFlash?: number;
}

export interface CrossingAnimal {
  id: number;
  species: AnimalKind;
  z: number;
  laneOffset: number;
  direction: -1 | 1; // -1: right->left, +1: left->right
  speed: number; // lateral crossing speed (m/s)
  triggered: boolean;
  soundPlayed: boolean;
  active: boolean;
  animPhase: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  stage: StageNumber;
  stageDistanceMeters: number;
  stageTargetMeters: number;
  totalDistanceMeters: number;
  score: number;
  coinsCollectedInRun: number;
  distanceMeters: number;
  speedKmh: number;
  gear: number;
  rpmRatio: number; // 0..1
  elapsedTime: number;
  gatesCleared: number;
  hp: number;
  maxHp: number;
  animalShieldsRemaining: number;
  hasSpeakersEquipped: boolean;
  hasSirenEquipped: boolean;
  sirenChargesRemaining: number;
  sirenInvulnTimer: number;
  hasAmuletEquipped: boolean;
  amuletChargesRemaining: number;
  hasSideMirrorsEquipped: boolean;
  slowMoChargesRemaining: number;
  slowMoTimer: number;
  hasNitroEquipped: boolean;
  nitroChargesRemaining: number;
  bombCount: number;
  isDrifting: boolean;
  driftChainPoints: number;
  driftMultiplier: number;
  boostActive: boolean;
  boostProgress: number; // 0..1 remaining nitro ratio
  boostTimer: number; // seconds remaining of equipped nitro boost
  nitroBoostPoints: number;
  countdownValue: number | null; // 3, 2, 1, 0 ("GO!")
  steerTelemetry: number; // -1..1
  throttleTelemetry: number; // 0..1
  driftTelemetry: number; // 0..1
  upcomingCurve: number[]; // sampled road curvature deltas for minimap
  isNewBest?: boolean;
  equippedLoadout?: EquippedLoadout;
  immortalMode?: boolean;
  cameraView?: CameraViewMode;
  timeOfDay?: TimeOfDay;
}

export interface RunSummary {
  stage: StageNumber;
  score: number;
  coinsEarnedInRun: number;
  coinsEarnedInStage: number;
  distanceMeters: number;
  stageDistanceMeters: number;
  maxDriftCombo: number;
  gatesCleared: number;
  elapsedTime: number;
  reason: 'crash' | 'finish';
  canReviveWithAmulet?: boolean;
  isFinalVictory?: boolean;
  mountedPassengers?: AnimalKind[];
}

export interface LeaderboardRecord {
  uid: string;
  playerName: string;
  photoURL?: string;
  score: number;
  distanceMeters: number;
  maxDriftCombo: number;
  gatesCleared: number;
  isSeed?: boolean;
}

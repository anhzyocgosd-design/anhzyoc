import { computeGearAndRpm } from './trackMath';
import type { AnimalKind, GamePhase, StageNumber } from './types';

const MUSIC_VOL_KEY = 'tuktuk_music_vol';
const SFX_VOL_KEY = 'tuktuk_sfx_vol';

function loadStoredVolume(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(1, parsed));
    }
  } catch {
    // ignore storage access errors
  }
  return fallback;
}

function saveStoredVolume(key: string, value: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value.toFixed(2));
  } catch {
    // ignore storage access errors
  }
}

interface StageTrackConfig {
  stepMs: number;
  leadWave: OscillatorType;
  leadFilterHz: number;
  leadDecay: number;
  bassWave: OscillatorType;
  bassFilterHz: number;
  leadNotes: number[];
  bassNotes: number[];
  padChords: number[][];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
}

// Distinct, atmospheric musical arrangements for ALL 5 Stages
const STAGE_TRACKS: Record<StageNumber, StageTrackConfig> = {
  // Stage 1: Sunny Countryside Highway — Bright, joyful C Major kart-rally adventure
  1: {
    stepMs: 112, // ~134 BPM
    leadWave: 'triangle',
    leadFilterHz: 3100,
    leadDecay: 0.19,
    bassWave: 'sawtooth',
    bassFilterHz: 380,
    leadNotes: [
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 659.25, 698.46, 0, 659.25, 587.33, 523.25, 0,
      783.99, 0, 880.0, 987.77, 1046.5, 0, 880.0, 783.99,
      698.46, 659.25, 587.33, 0, 659.25, 783.99, 523.25, 0,
    ],
    bassNotes: [
      130.81, 0, 261.63, 0, 130.81, 0, 196.0, 0,
      98.0, 0, 196.0, 0, 110.0, 0, 220.0, 0,
      87.31, 0, 174.61, 0, 98.0, 0, 196.0, 0,
      110.0, 0, 98.0, 0, 130.81, 0, 196.0, 0,
    ],
    padChords: [
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 261.63, 293.66, 392.0],
    ],
    kickSteps: [0, 6, 8, 16, 22, 24, 28],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },

  // Stage 2: Night Desert — Mysterious D Phrygian Dominant plucked oud + darbuka groove
  2: {
    stepMs: 125, // 120 BPM
    leadWave: 'triangle',
    leadFilterHz: 2100,
    leadDecay: 0.22,
    bassWave: 'sawtooth',
    bassFilterHz: 290,
    leadNotes: [
      587.33, 0, 466.16, 440.0, 392.0, 0, 369.99, 0,
      392.0, 440.0, 466.16, 0, 440.0, 369.99, 311.13, 293.66,
      587.33, 622.25, 587.33, 0, 466.16, 440.0, 369.99, 0,
      311.13, 369.99, 440.0, 0, 369.99, 311.13, 293.66, 0,
    ],
    bassNotes: [
      73.42, 0, 0, 73.42, 73.42, 0, 110.0, 0,
      77.78, 0, 0, 77.78, 77.78, 0, 110.0, 0,
      73.42, 0, 0, 73.42, 92.5, 0, 110.0, 0,
      77.78, 0, 92.5, 0, 110.0, 0, 73.42, 0,
    ],
    padChords: [
      [293.66, 369.99, 440.0],
      [311.13, 392.0, 466.16],
      [293.66, 369.99, 440.0],
      [311.13, 369.99, 440.0],
    ],
    kickSteps: [0, 6, 8, 14, 16, 22, 24, 28],
    snareSteps: [4, 10, 12, 20, 26, 30],
    hatSteps: [2, 5, 7, 11, 13, 15, 18, 21, 23, 27, 29, 31],
  },

  // Stage 3: Windy African Savanna — Syncopated G Mixolydian marimba/kalimba & djembe rally groove
  3: {
    stepMs: 114, // ~132 BPM
    leadWave: 'sine',
    leadFilterHz: 2600,
    leadDecay: 0.17,
    bassWave: 'triangle',
    bassFilterHz: 340,
    leadNotes: [
      392.0, 0, 493.88, 587.33, 0, 659.25, 587.33, 493.88,
      440.0, 0, 523.25, 587.33, 0, 493.88, 440.0, 392.0,
      783.99, 0, 659.25, 587.33, 0, 523.25, 493.88, 440.0,
      392.0, 493.88, 587.33, 0, 659.25, 587.33, 392.0, 0,
    ],
    bassNotes: [
      98.0, 0, 146.83, 98.0, 0, 98.0, 146.83, 0,
      87.31, 0, 130.81, 87.31, 0, 98.0, 146.83, 0,
      130.81, 0, 196.0, 130.81, 0, 110.0, 146.83, 0,
      98.0, 0, 146.83, 0, 87.31, 0, 98.0, 0,
    ],
    padChords: [
      [196.0, 246.94, 293.66, 349.23],
      [174.61, 220.0, 261.63, 349.23],
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [0, 3, 6, 8, 14, 16, 19, 22, 24, 30],
    snareSteps: [4, 10, 12, 20, 26, 28],
    hatSteps: [1, 2, 5, 7, 9, 11, 13, 15, 17, 18, 21, 23, 25, 27, 29, 31],
  },

  // Stage 4: Snowy High Mountains — Crystalline F Lydian winter chime arpeggios & bright drive
  4: {
    stepMs: 117, // ~128 BPM
    leadWave: 'sine',
    leadFilterHz: 4200,
    leadDecay: 0.26,
    bassWave: 'triangle',
    bassFilterHz: 320,
    leadNotes: [
      698.46, 0, 659.25, 523.25, 587.33, 0, 493.88, 523.25,
      440.0, 523.25, 698.46, 0, 783.99, 698.46, 659.25, 0,
      880.0, 0, 783.99, 698.46, 659.25, 587.33, 523.25, 0,
      493.88, 523.25, 587.33, 659.25, 698.46, 0, 523.25, 0,
    ],
    bassNotes: [
      87.31, 0, 174.61, 0, 87.31, 0, 174.61, 0,
      98.0, 0, 196.0, 0, 98.0, 0, 196.0, 0,
      110.0, 0, 220.0, 0, 130.81, 0, 261.63, 0,
      98.0, 0, 196.0, 0, 87.31, 0, 130.81, 0,
    ],
    padChords: [
      [349.23, 440.0, 523.25, 659.25],
      [392.0, 493.88, 587.33],
      [329.63, 440.0, 523.25],
      [349.23, 440.0, 523.25],
    ],
    kickSteps: [0, 8, 16, 24, 28],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 25, 26, 27, 29, 30, 31],
  },

  // Stage 5: Sunny Village — Cheerful E Major daytime village folk-pop & marimba groove
  5: {
    stepMs: 118, // ~127 BPM
    leadWave: 'triangle',
    leadFilterHz: 3300,
    leadDecay: 0.2,
    bassWave: 'triangle',
    bassFilterHz: 420,
    leadNotes: [
      659.25, 0, 739.99, 830.61, 987.77, 0, 830.61, 739.99,
      659.25, 739.99, 880.0, 0, 830.61, 739.99, 659.25, 0,
      987.77, 0, 1108.73, 987.77, 880.0, 0, 830.61, 739.99,
      659.25, 739.99, 830.61, 0, 987.77, 830.61, 659.25, 0,
    ],
    bassNotes: [
      164.81, 0, 246.94, 0, 164.81, 0, 246.94, 0,
      110.0, 0, 220.0, 0, 123.47, 0, 246.94, 0,
      146.83, 0, 220.0, 0, 164.81, 0, 246.94, 0,
      123.47, 0, 246.94, 0, 164.81, 0, 246.94, 0,
    ],
    padChords: [
      [329.63, 415.3, 493.88],
      [220.0, 277.18, 329.63],
      [246.94, 329.63, 415.3],
      [246.94, 311.13, 369.99],
    ],
    kickSteps: [0, 6, 8, 16, 22, 24, 28],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },

  // Stage 6: Sunny Coastal Beach — Upbeat Tropical A Dorian steel-drum & bright surf groove
  6: {
    stepMs: 118, // ~127 BPM
    leadWave: 'sine',
    leadFilterHz: 3700,
    leadDecay: 0.24,
    bassWave: 'triangle',
    bassFilterHz: 360,
    leadNotes: [
      440.0, 0, 523.25, 659.25, 739.99, 0, 659.25, 523.25,
      587.33, 0, 659.25, 783.99, 0, 659.25, 587.33, 523.25,
      880.0, 0, 783.99, 739.99, 659.25, 0, 587.33, 523.25,
      440.0, 523.25, 659.25, 0, 587.33, 523.25, 440.0, 0,
    ],
    bassNotes: [
      110.0, 0, 0, 164.81, 110.0, 0, 220.0, 0,
      98.0, 0, 0, 146.83, 98.0, 0, 196.0, 0,
      146.83, 0, 0, 220.0, 146.83, 0, 196.0, 0,
      130.81, 0, 164.81, 0, 110.0, 0, 164.81, 0,
    ],
    padChords: [
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0],
      [293.66, 369.99, 440.0],
      [261.63, 329.63, 392.0],
    ],
    kickSteps: [0, 6, 8, 14, 16, 22, 24, 30],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31],
  },

  // Stage 7: Christmas Wonderland — Joyful F Major Sleigh-Bells & Celesta Festive Rally
  7: {
    stepMs: 115, // ~130 BPM
    leadWave: 'triangle',
    leadFilterHz: 4200,
    leadDecay: 0.25,
    bassWave: 'triangle',
    bassFilterHz: 350,
    leadNotes: [
      698.46, 0, 698.46, 698.46, 0, 698.46, 698.46, 0,
      698.46, 880.0, 523.25, 587.33, 698.46, 0, 0, 0,
      783.99, 783.99, 783.99, 0, 783.99, 698.46, 698.46, 698.46,
      880.0, 783.99, 698.46, 587.33, 523.25, 0, 880.0, 0,
    ],
    bassNotes: [
      87.31, 0, 174.61, 0, 130.81, 0, 174.61, 0,
      87.31, 0, 130.81, 0, 174.61, 0, 130.81, 0,
      116.54, 0, 174.61, 0, 87.31, 0, 174.61, 0,
      130.81, 0, 196.0, 0, 174.61, 0, 130.81, 0,
    ],
    padChords: [
      [349.23, 440.0, 523.25],
      [349.23, 440.0, 523.25, 659.25],
      [233.08, 293.66, 349.23],
      [261.63, 329.63, 392.0, 466.16],
    ],
    kickSteps: [0, 4, 8, 12, 16, 20, 24, 28],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },

  // Stage 8: Japanese Sakura — Bright D Yo-Scale Koto Pluck & Taiko Festival Groove
  8: {
    stepMs: 112, // ~134 BPM
    leadWave: 'triangle',
    leadFilterHz: 3900,
    leadDecay: 0.21,
    bassWave: 'sawtooth',
    bassFilterHz: 360,
    leadNotes: [
      587.33, 659.25, 783.99, 0, 880.0, 0, 1174.66, 880.0,
      783.99, 659.25, 587.33, 0, 440.0, 587.33, 659.25, 0,
      880.0, 0, 1174.66, 1318.51, 1174.66, 880.0, 783.99, 0,
      659.25, 783.99, 880.0, 659.25, 587.33, 0, 440.0, 0,
    ],
    bassNotes: [
      146.83, 0, 146.83, 0, 220.0, 0, 146.83, 0,
      196.0, 0, 220.0, 0, 146.83, 0, 110.0, 0,
      146.83, 0, 220.0, 0, 293.66, 0, 220.0, 0,
      196.0, 0, 164.81, 0, 146.83, 0, 110.0, 0,
    ],
    padChords: [
      [293.66, 392.0, 440.0],
      [220.0, 293.66, 329.63],
      [196.0, 293.66, 440.0],
      [293.66, 329.63, 440.0],
    ],
    kickSteps: [0, 3, 6, 8, 12, 16, 19, 22, 24, 28, 30],
    snareSteps: [4, 10, 14, 20, 26, 29],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },
};

interface FinishCelebrationConfig {
  stepMs: number;
  introLen: number;
  loopLen: number;
  leadNotes: number[];
  harmonyNotes: number[];
  sparkleNotes: number[];
  bassNotes: number[];
  padChords: number[][];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  crashSteps: number[];
}

// Brand-new Finish Line Celebration Track ("Checkered Flag Podium" in G Major, ~136 BPM)
// Plays a 32-step triumphant opening fanfare, then loops a 64-step joyful podium groove.
const FINISH_CELEBRATION_TRACK: FinishCelebrationConfig = {
  stepMs: 110,
  introLen: 32,
  loopLen: 64,
  leadNotes: [
    // --- Intro Fanfare (Steps 0-31): Checkered Flag Triumph ---
    587.33, 0, 783.99, 0, 987.77, 0, 1174.66, 0,
    0, 0, 1046.5, 987.77, 880.0, 0, 987.77, 783.99,
    659.25, 0, 783.99, 880.0, 987.77, 0, 1046.5, 0,
    1174.66, 0, 1174.66, 0, 1174.66, 0, 880.0, 987.77,

    // --- Main Loop Bar 1 (Steps 32-47): G -> D/F# Bouncy Podium Hook ---
    783.99, 0, 987.77, 1174.66, 0, 987.77, 783.99, 0,
    739.99, 0, 880.0, 1174.66, 0, 880.0, 739.99, 0,

    // --- Main Loop Bar 2 (Steps 48-63): Em7 -> Cmaj7 Soaring Pride ---
    659.25, 0, 783.99, 987.77, 0, 880.0, 783.99, 659.25,
    783.99, 0, 659.25, 783.99, 1046.5, 0, 987.77, 880.0,

    // --- Main Loop Bar 3 (Steps 64-79): G -> Am7 Playful Celebration Skip ---
    987.77, 0, 783.99, 587.33, 783.99, 0, 987.77, 1174.66,
    1046.5, 0, 987.77, 880.0, 783.99, 0, 659.25, 0,

    // --- Main Loop Bar 4 (Steps 80-95): Cmaj7 -> D7 -> G Grand Resolve ---
    659.25, 783.99, 1046.5, 0, 880.0, 987.77, 1174.66, 0,
    783.99, 0, 987.77, 1174.66, 783.99, 0, 0, 0,
  ],
  harmonyNotes: [
    // Intro Harmony (3rds/6ths)
    392.0, 0, 493.88, 0, 783.99, 0, 987.77, 0,
    0, 0, 880.0, 783.99, 659.25, 0, 739.99, 587.33,
    523.25, 0, 659.25, 739.99, 783.99, 0, 880.0, 0,
    880.0, 0, 880.0, 0, 880.0, 0, 659.25, 739.99,

    // Loop Bar 1 Harmony
    587.33, 0, 783.99, 987.77, 0, 783.99, 587.33, 0,
    587.33, 0, 739.99, 880.0, 0, 739.99, 587.33, 0,

    // Loop Bar 2 Harmony
    493.88, 0, 659.25, 783.99, 0, 739.99, 659.25, 493.88,
    523.25, 0, 493.88, 523.25, 783.99, 0, 739.99, 659.25,

    // Loop Bar 3 Harmony
    783.99, 0, 587.33, 493.88, 587.33, 0, 783.99, 987.77,
    880.0, 0, 783.99, 659.25, 523.25, 0, 440.0, 0,

    // Loop Bar 4 Harmony
    523.25, 659.25, 783.99, 0, 739.99, 783.99, 880.0, 0,
    587.33, 0, 783.99, 987.77, 587.33, 0, 0, 0,
  ],
  sparkleNotes: [
    // Intro Sparkle Twinkles
    0, 0, 0, 0, 0, 0, 1567.98, 1975.53,
    2349.32, 0, 0, 0, 0, 1760.0, 0, 1567.98,
    0, 1318.51, 0, 1567.98, 0, 1975.53, 0, 2093.0,
    0, 1760.0, 0, 2349.32, 0, 1760.0, 1479.98, 0,

    // Loop Bar 1 Sparkle
    0, 1567.98, 0, 0, 1975.53, 0, 0, 1567.98,
    0, 1479.98, 0, 0, 1760.0, 0, 0, 1479.98,

    // Loop Bar 2 Sparkle
    0, 1318.51, 0, 0, 1567.98, 0, 0, 1318.51,
    0, 1567.98, 0, 1975.53, 0, 2093.0, 0, 1760.0,

    // Loop Bar 3 Sparkle
    0, 1567.98, 0, 1174.66, 0, 1567.98, 0, 0,
    0, 1760.0, 0, 1567.98, 0, 1318.51, 0, 1174.66,

    // Loop Bar 4 Sparkle
    0, 0, 0, 1567.98, 0, 0, 0, 1760.0,
    0, 1567.98, 0, 0, 1975.53, 2349.32, 1567.98, 0,
  ],
  bassNotes: [
    // Intro Bass
    98.0, 0, 196.0, 0, 98.0, 0, 196.0, 0,
    130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
    130.81, 0, 261.63, 0, 164.81, 0, 246.94, 0,
    146.83, 0, 146.83, 0, 146.83, 164.81, 185.0, 146.83,

    // Loop Bar 1 Bass (G -> D/F#)
    98.0, 0, 196.0, 0, 98.0, 123.47, 146.83, 0,
    185.0, 0, 220.0, 0, 146.83, 0, 185.0, 0,

    // Loop Bar 2 Bass (Em7 -> Cmaj7)
    164.81, 0, 246.94, 0, 164.81, 0, 196.0, 0,
    130.81, 0, 261.63, 0, 130.81, 0, 196.0, 0,

    // Loop Bar 3 Bass (G -> Am7)
    98.0, 0, 196.0, 0, 123.47, 0, 146.83, 0,
    110.0, 0, 220.0, 0, 110.0, 0, 164.81, 0,

    // Loop Bar 4 Bass (Cmaj7 -> D7 -> G)
    130.81, 0, 196.0, 0, 146.83, 0, 220.0, 0,
    98.0, 0, 146.83, 0, 196.0, 0, 146.83, 0,
  ],
  // 1 chord per 8 steps: Intro (4 chords) + Main Loop (8 chords)
  padChords: [
    // Intro chords (steps 0, 8, 16, 24)
    [196.0, 246.94, 293.66, 392.0], // G
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [164.81, 196.0, 246.94, 329.63], // Em
    [146.83, 220.0, 261.63, 369.99], // D7
    // Loop chords (steps 32, 40, 48, 56, 64, 72, 80, 88)
    [196.0, 246.94, 293.66, 392.0], // G
    [185.0, 220.0, 293.66, 369.99], // D/F#
    [164.81, 196.0, 246.94, 293.66], // Em7
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [196.0, 246.94, 293.66, 392.0], // G
    [220.0, 261.63, 329.63, 392.0], // Am7
    [261.63, 329.63, 392.0, 440.0], // C6 -> D7
    [196.0, 246.94, 293.66, 392.0], // G
  ],
  kickSteps: [
    0, 4, 6, 10, 12, 16, 20, 24, 26, 28,
    32, 38, 40, 46, 48, 54, 56, 60,
    64, 70, 72, 78, 80, 84, 88, 92,
  ],
  snareSteps: [
    2, 8, 14, 18, 22, 27, 29, 30, 31,
    36, 44, 52, 60, 62,
    68, 76, 84, 90, 92, 94,
  ],
  hatSteps: [
    0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30,
    33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63,
    65, 67, 69, 71, 73, 75, 77, 79, 81, 83, 85, 87, 89, 91, 93, 95,
  ],
  crashSteps: [0, 24, 32, 64, 88],
};

type MusicTrackKey = StageNumber | 'finish_celebration';

class TukTukAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxMasterGain: GainNode | null = null;
  private musicMasterGain: GainNode | null = null;
  private stageMusicGain: GainNode | null = null;
  private victoryMusicGain: GainNode | null = null;

  // Crisp racing-tuned Thai Tuk-Tuk engine synthesis graph
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFifthOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineDriveShaper: WaveShaperNode | null = null;
  private enginePresenceFilter: BiquadFilterNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineChugLfo: OscillatorNode | null = null;
  private engineChugDepth: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private exhaustNoiseFilter: BiquadFilterNode | null = null;
  private exhaustNoiseGain: GainNode | null = null;

  private driftNoiseGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Background music & Finish Celebration Web Audio Sequencer
  private musicTimerId: number | null = null;
  private musicTimerStepMs = 0;
  private musicActiveKey: MusicTrackKey | null = null;
  private stepIndex = 0;
  private victoryStepIndex = 0;
  private victoryIsFinal = false;

  private muted = false; // master / SFX mute
  private musicMuted = false;
  private musicVolume = loadStoredVolume(MUSIC_VOL_KEY, 0.65);
  private sfxVolume = loadStoredVolume(SFX_VOL_KEY, 0.85);
  private unlocked = false;
  private currentPhase: GamePhase = 'title';
  private currentStage: StageNumber = 1;
  private boostIntensity = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.syncSfxBus();
    this.syncMusicBus();
  }

  public setMusicMuted(mute: boolean): void {
    this.musicMuted = mute;
    this.syncMusicBus();
  }

  public setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.musicVolume = clamped;
    saveStoredVolume(MUSIC_VOL_KEY, clamped);
    if (clamped > 0 && this.musicMuted) {
      this.musicMuted = false;
    }
    this.syncMusicBus();
  }

  public setSfxVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.sfxVolume = clamped;
    saveStoredVolume(SFX_VOL_KEY, clamped);
    if (clamped > 0 && this.muted) {
      this.muted = false;
    }
    this.syncSfxBus();
    this.syncMusicBus();
  }

  public setMusicPhase(phase: GamePhase): void {
    const wasStageClear = this.currentPhase === 'stage_clear';
    const isStageClear = phase === 'stage_clear';
    this.currentPhase = phase;
    if (wasStageClear !== isStageClear) {
      this.stepIndex = 0;
      this.victoryStepIndex = 0;
      if (!isStageClear) {
        this.victoryIsFinal = false;
      }
      this.stopMusicSequencer();
    }
    this.syncSfxBus();
    this.syncMusicBus();
  }

  public setMusicStage(stage: StageNumber): void {
    if (this.currentStage !== stage) {
      this.currentStage = stage;
      this.stepIndex = 0;
      this.stopMusicSequencer();
    }
    this.syncMusicBus();
  }

  private isSfxSuppressedByPhase(): boolean {
    return this.currentPhase === 'gameover' || this.currentPhase === 'stage_clear';
  }

  private isSfxSilent(): boolean {
    return this.muted || this.sfxVolume <= 0.001 || this.isSfxSuppressedByPhase();
  }

  private getSfxDestination(): AudioNode | null {
    if (!this.ctx) return null;
    return this.sfxMasterGain || this.ctx.destination;
  }

  private syncSfxBus(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sfxSilent = this.isSfxSilent();
    if (this.sfxMasterGain) {
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      if (sfxSilent) {
        this.sfxMasterGain.gain.setValueAtTime(0, now);
      } else {
        this.sfxMasterGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
      }
    }
    if (sfxSilent) {
      if (this.engineGain) {
        this.engineGain.gain.cancelScheduledValues(now);
        this.engineGain.gain.setValueAtTime(0, now);
      }
      if (this.exhaustNoiseGain) {
        this.exhaustNoiseGain.gain.cancelScheduledValues(now);
        this.exhaustNoiseGain.gain.setValueAtTime(0, now);
      }
      if (this.driftNoiseGain) {
        this.driftNoiseGain.gain.cancelScheduledValues(now);
        this.driftNoiseGain.gain.setValueAtTime(0, now);
      }
    }
  }

  private stopMusicSequencer(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
      this.musicTimerStepMs = 0;
      this.musicActiveKey = null;
    }
  }

  private ensureStageSequencer(trackKey: MusicTrackKey): void {
    if (!this.ctx || !this.musicMasterGain) return;
    const stepMs =
      trackKey === 'finish_celebration'
        ? FINISH_CELEBRATION_TRACK.stepMs
        : STAGE_TRACKS[trackKey].stepMs;
    if (
      this.musicTimerId !== null &&
      this.musicTimerStepMs === stepMs &&
      this.musicActiveKey === trackKey
    ) {
      return;
    }
    this.stopMusicSequencer();
    this.musicTimerStepMs = stepMs;
    this.musicActiveKey = trackKey;
    this.musicTimerId = window.setInterval(() => {
      if (!this.ctx || !this.musicMasterGain) return;
      if (this.ctx.state !== 'running') return;
      if (this.muted || this.musicMuted || this.musicVolume <= 0.001) return;
      if (this.currentPhase === 'stage_clear') {
        this.playFinishCelebrationStep();
      } else {
        const activeStage: StageNumber =
          this.currentPhase === 'title' || this.currentPhase === 'garage' ? 1 : this.currentStage;
        this.playSequencerStep(STAGE_TRACKS[activeStage], activeStage);
      }
    }, stepMs);
  }

  private syncMusicBus(): void {
    const silent = this.muted || this.musicMuted || this.musicVolume <= 0.001;
    const isPlaying = this.currentPhase === 'playing';
    const isCountdown = this.currentPhase === 'countdown';
    const isTitle = this.currentPhase === 'title' || this.currentPhase === 'garage';
    const isStageClear = this.currentPhase === 'stage_clear';
    const phaseScale = isPlaying
      ? this.boostIntensity
        ? 1.12
        : 1.0
      : isStageClear
        ? 0.94
        : isTitle
          ? 0.72
          : isCountdown
            ? 0.5
            : 0.58;

    if (this.stageMusicGain && this.victoryMusicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.stageMusicGain.gain.cancelScheduledValues(now);
      this.victoryMusicGain.gain.cancelScheduledValues(now);
      if (isStageClear) {
        this.stageMusicGain.gain.setValueAtTime(0, now);
        this.victoryMusicGain.gain.setValueAtTime(1, now);
      } else {
        this.victoryMusicGain.gain.setValueAtTime(0, now);
        this.stageMusicGain.gain.setValueAtTime(1, now);
      }
    }

    if (this.musicMasterGain && this.ctx) {
      const synthGain = silent ? 0 : Math.min(0.92, 0.52 * this.musicVolume * phaseScale);
      this.musicMasterGain.gain.setTargetAtTime(synthGain, this.ctx.currentTime, 0.05);
    }

    if (silent || !this.unlocked) {
      this.stopMusicSequencer();
    } else {
      const targetTrack: MusicTrackKey = isStageClear
        ? 'finish_celebration'
        : isTitle
          ? 1
          : this.currentStage;
      this.ensureStageSequencer(targetTrack);
    }
  }

  private playFinishCelebrationStep(): void {
    if (!this.ctx || !this.victoryMusicGain) return;
    const t = FINISH_CELEBRATION_TRACK;
    const now = this.ctx.currentTime;
    const rawIdx = this.victoryStepIndex++;
    const step =
      rawIdx < t.introLen
        ? rawIdx
        : t.introLen + ((rawIdx - t.introLen) % t.loopLen);
    const stepSec = t.stepMs * 0.001;
    const isIntro = rawIdx < t.introLen;
    const bus = this.victoryMusicGain;

    // 1. Victory Lead Melody (Warm Brass/Flute Dual-Oscillator Section)
    const leadHz = t.leadNotes[step];
    if (leadHz > 0) {
      const dur = isIntro && (step === 6 || step === 24 || step === 26 || step === 28) ? 0.28 : 0.23;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscA.frequency.setValueAtTime(leadHz, now);
      oscB.frequency.setValueAtTime(leadHz * 1.003, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3800, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.135, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + dur + 0.02);
      oscB.stop(now + dur + 0.02);

      // Extra triumphant octave brass shimmer on final championship victory (Stage 6)
      if (this.victoryIsFinal) {
        const oct = this.ctx.createOscillator();
        const octGain = this.ctx.createGain();
        oct.type = 'sine';
        oct.frequency.setValueAtTime(leadHz * 2.0, now);
        octGain.gain.setValueAtTime(0.001, now);
        octGain.gain.linearRampToValueAtTime(0.042, now + 0.01);
        octGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        oct.connect(octGain);
        octGain.connect(bus);
        oct.start(now);
        oct.stop(now + 0.21);
      }
    }

    // 2. Harmonized 3rd/6th Horn Counter-Voice
    const harmHz = t.harmonyNotes[step];
    if (harmHz > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(harmHz, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.082, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    // 3. Sparkling Celesta / Ranat Celebration Chimes
    const sparkleHz = t.sparkleNotes[step];
    if (sparkleHz > 0) {
      const chime = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(sparkleHz, now);
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(this.victoryIsFinal ? 0.068 : 0.052, now + 0.007);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      chime.connect(cGain);
      cGain.connect(bus);
      chime.start(now);
      chime.stop(now + 0.27);
    }

    // 4. Bouncy Championship Bassline
    const bassHz = t.bassNotes[step];
    if (bassHz > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassHz, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      const bassDur = stepSec * 1.55;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + bassDur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + bassDur + 0.02);
    }

    // 5. Lush Warm Victory Pad Chords (every 8 steps)
    if (step % 8 === 0) {
      const chordIdx = Math.floor(step / 8) % t.padChords.length;
      const chord = t.padChords[chordIdx];
      const padDur = stepSec * 7.8;
      for (const freq of chord) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1050, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.058, now + 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + padDur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(bus);
        osc.start(now);
        osc.stop(now + padDur + 0.03);
      }
    }

    // 6. Festive Parade Kick, Snare, Hi-Hat & Crash Cymbal
    if (t.kickSteps.includes(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
      gain.gain.setValueAtTime(0.23, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    if (this.noiseBuffer && t.snareSteps.includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1350, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start(now);
      src.stop(now + 0.11);
    }

    if (this.noiseBuffer && t.hatSteps.includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6600, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.034, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start(now);
      src.stop(now + 0.055);
    }

    if (this.noiseBuffer && t.crashSteps.includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(4200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start(now);
      src.stop(now + 0.58);
    }
  }

  private playSequencerStep(track: StageTrackConfig, stage: StageNumber): void {
    if (!this.ctx || !this.stageMusicGain) return;
    const bus = this.stageMusicGain;
    const now = this.ctx.currentTime;
    const step = this.stepIndex % 32;
    this.stepIndex++;

    // 1. Melodic Lead
    const leadHz = track.leadNotes[step];
    if (leadHz > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = track.leadWave;
      osc.frequency.setValueAtTime(leadHz, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(track.leadFilterHz, now);
      filter.frequency.exponentialRampToValueAtTime(track.leadFilterHz * 0.45, now + track.leadDecay);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(stage === 3 ? 0.17 : 0.14, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + track.leadDecay);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + track.leadDecay + 0.02);

      // Stage 1: Bright brass/flute upper octave shimmer
      if (stage === 1) {
        const shine = this.ctx.createOscillator();
        const shineGain = this.ctx.createGain();
        shine.type = 'sine';
        shine.frequency.setValueAtTime(leadHz * 2, now);
        shineGain.gain.setValueAtTime(0.001, now);
        shineGain.gain.linearRampToValueAtTime(0.04, now + 0.01);
        shineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        shine.connect(shineGain);
        shineGain.connect(bus);
        shine.start(now);
        shine.stop(now + 0.15);
      }

      // Stage 3: Warm wooden marimba overtone
      if (stage === 3) {
        const marimba = this.ctx.createOscillator();
        const mGain = this.ctx.createGain();
        marimba.type = 'triangle';
        marimba.frequency.setValueAtTime(leadHz * 3.98, now);
        mGain.gain.setValueAtTime(0.001, now);
        mGain.gain.linearRampToValueAtTime(0.045, now + 0.005);
        mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        marimba.connect(mGain);
        mGain.connect(bus);
        marimba.start(now);
        marimba.stop(now + 0.07);
      }

      // Stage 4: Alpine crystal bell overtone
      if (stage === 4) {
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(leadHz * 2, now);
        bellGain.gain.setValueAtTime(0.001, now);
        bellGain.gain.linearRampToValueAtTime(0.055, now + 0.01);
        bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        bell.connect(bellGain);
        bellGain.connect(bus);
        bell.start(now);
        bell.stop(now + 0.2);
      }

      // Stage 6: Tropical steel-drum octave overtone
      if (stage === 6) {
        const pan = this.ctx.createOscillator();
        const panGain = this.ctx.createGain();
        pan.type = 'triangle';
        pan.frequency.setValueAtTime(leadHz * 2.0, now);
        panGain.gain.setValueAtTime(0.001, now);
        panGain.gain.linearRampToValueAtTime(0.05, now + 0.006);
        panGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        pan.connect(panGain);
        panGain.connect(bus);
        pan.start(now);
        pan.stop(now + 0.13);
      }

      // Stage 7: Sparkling sleigh-bell / glockenspiel overtone
      if (stage === 7) {
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(leadHz * 2.0, now);
        bellGain.gain.setValueAtTime(0.001, now);
        bellGain.gain.linearRampToValueAtTime(0.06, now + 0.008);
        bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        bell.connect(bellGain);
        bellGain.connect(bus);
        bell.start(now);
        bell.stop(now + 0.23);
      }

      // Stage 8: Plucked Japanese koto sharp harmonic transient
      if (stage === 8) {
        const koto = this.ctx.createOscillator();
        const kotoGain = this.ctx.createGain();
        koto.type = 'sawtooth';
        koto.frequency.setValueAtTime(leadHz * 1.995, now);
        kotoGain.gain.setValueAtTime(0.001, now);
        kotoGain.gain.linearRampToValueAtTime(0.045, now + 0.004);
        kotoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        koto.connect(kotoGain);
        kotoGain.connect(bus);
        koto.start(now);
        koto.stop(now + 0.1);
      }
    }

    // 2. Stage Bassline
    const bassHz = track.bassNotes[step];
    if (bassHz > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = track.bassWave;
      osc.frequency.setValueAtTime(bassHz, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(track.bassFilterHz, now);

      const bassDur = track.stepMs * 0.001 * 1.45;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.21, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + bassDur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + bassDur + 0.02);
    }

    // 3. Atmospheric Pad Chord on bar start (steps 0, 8, 16, 24)
    if (step % 8 === 0) {
      const chord = track.padChords[(step / 8) % track.padChords.length];
      const padDur = track.stepMs * 0.001 * 7.6;
      for (const freq of chord) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + padDur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(bus);
        osc.start(now);
        osc.stop(now + padDur + 0.03);
      }
    }

    // 4. Kick / Djembe / Darbuka / Rally Drum Percussion
    if (track.kickSteps.includes(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(stage === 2 ? 128 : stage === 3 ? 156 : 142, now);
      osc.frequency.exponentialRampToValueAtTime(stage === 2 ? 52 : stage === 3 ? 62 : 44, now + 0.11);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    if (this.noiseBuffer && track.snareSteps.includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = stage === 2 || stage === 3 ? 'bandpass' : 'highpass';
      filter.frequency.setValueAtTime(stage === 3 ? 1150 : stage === 2 ? 1450 : 1200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(stage === 3 ? 0.12 : 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start(now);
      src.stop(now + 0.12);
    }

    if (this.noiseBuffer && track.hatSteps.includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = stage === 3 ? 'bandpass' : 'highpass';
      filter.frequency.setValueAtTime(stage === 3 ? 3100 : 6200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(stage === 3 ? 0.055 : 0.038, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (stage === 3 ? 0.07 : 0.045));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start(now);
      src.stop(now + 0.075);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          // ignore WebAudio init errors
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.ctx) {
        this.setupContinuousLoops();
      }
    }
    this.syncSfxBus();
    this.syncMusicBus();
  }

  private setupContinuousLoops(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const sfxMasterGain = this.ctx.createGain();
    sfxMasterGain.gain.setValueAtTime(this.isSfxSilent() ? 0 : this.sfxVolume, now);
    sfxMasterGain.connect(this.ctx.destination);
    this.sfxMasterGain = sfxMasterGain;

    const musicMasterGain = this.ctx.createGain();
    musicMasterGain.gain.setValueAtTime(0, now);
    musicMasterGain.connect(this.ctx.destination);
    this.musicMasterGain = musicMasterGain;

    const stageMusicGain = this.ctx.createGain();
    stageMusicGain.gain.setValueAtTime(this.currentPhase === 'stage_clear' ? 0 : 1, now);
    stageMusicGain.connect(musicMasterGain);
    this.stageMusicGain = stageMusicGain;

    const victoryMusicGain = this.ctx.createGain();
    victoryMusicGain.gain.setValueAtTime(this.currentPhase === 'stage_clear' ? 1 : 0, now);
    victoryMusicGain.connect(musicMasterGain);
    this.victoryMusicGain = victoryMusicGain;

    // Shared white-noise buffer for realistic exhaust grit, drift gravel SFX & percussion
    const bufferSize = this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = noiseBuffer;

    // Crisp racing-tuned Thai Tuk-Tuk exhaust & multi-gear combustion synthesis
    const engineOsc = this.ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.setValueAtTime(72, now);

    const engineSubOsc = this.ctx.createOscillator();
    engineSubOsc.type = 'triangle';
    engineSubOsc.frequency.setValueAtTime(36, now);

    const engineFifthOsc = this.ctx.createOscillator();
    engineFifthOsc.type = 'triangle';
    engineFifthOsc.frequency.setValueAtTime(108, now);

    const engineFifthGain = this.ctx.createGain();
    engineFifthGain.gain.setValueAtTime(0.3, now);

    const engineHarmOsc = this.ctx.createOscillator();
    engineHarmOsc.type = 'sawtooth';
    engineHarmOsc.frequency.setValueAtTime(144, now);

    const engineHarmGain = this.ctx.createGain();
    engineHarmGain.gain.setValueAtTime(0.36, now);

    // Subtle asymmetric soft-clip overdrive for crisp mechanical racing combustion grit
    const engineDriveShaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      curve[i] = Math.tanh(x * 2.4) / Math.tanh(2.4);
    }
    engineDriveShaper.curve = curve;
    engineDriveShaper.oversample = '2x';

    // Mid-range racing exhaust presence peak (~1.25 kHz) so engine tone cuts cleanly
    const enginePresenceFilter = this.ctx.createBiquadFilter();
    enginePresenceFilter.type = 'peaking';
    enginePresenceFilter.frequency.setValueAtTime(1250, now);
    enginePresenceFilter.Q.setValueAtTime(1.3, now);
    enginePresenceFilter.gain.setValueAtTime(5.5, now);

    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(1600, now);
    engineFilter.Q.setValueAtTime(1.8, now);

    // Tight high-RPM piston pulse LFO (retains Tuk-Tuk character without muffling clarity)
    const enginePulseGain = this.ctx.createGain();
    enginePulseGain.gain.setValueAtTime(0.88, now);

    const engineChugLfo = this.ctx.createOscillator();
    engineChugLfo.type = 'triangle';
    engineChugLfo.frequency.setValueAtTime(22, now);
    const engineChugDepth = this.ctx.createGain();
    engineChugDepth.gain.setValueAtTime(0.14, now);
    engineChugLfo.connect(engineChugDepth);
    engineChugDepth.connect(enginePulseGain.gain);

    const engineGain = this.ctx.createGain();
    engineGain.gain.setValueAtTime(0, now);

    engineOsc.connect(engineDriveShaper);
    engineSubOsc.connect(engineDriveShaper);
    engineFifthOsc.connect(engineFifthGain);
    engineFifthGain.connect(engineDriveShaper);
    engineHarmOsc.connect(engineHarmGain);
    engineHarmGain.connect(engineDriveShaper);

    engineDriveShaper.connect(enginePresenceFilter);
    enginePresenceFilter.connect(engineFilter);
    engineFilter.connect(enginePulseGain);
    enginePulseGain.connect(engineGain);
    engineGain.connect(sfxMasterGain);

    engineOsc.start();
    engineSubOsc.start();
    engineFifthOsc.start();
    engineHarmOsc.start();
    engineChugLfo.start();

    this.engineOsc = engineOsc;
    this.engineSubOsc = engineSubOsc;
    this.engineFifthOsc = engineFifthOsc;
    this.engineHarmOsc = engineHarmOsc;
    this.engineDriveShaper = engineDriveShaper;
    this.enginePresenceFilter = enginePresenceFilter;
    this.engineFilter = engineFilter;
    this.engineChugLfo = engineChugLfo;
    this.engineChugDepth = engineChugDepth;
    this.engineGain = engineGain;

    // Crisp racing exhaust rasp / intake hiss mixed cleanly alongside harmonics
    const exhaustNoiseSrc = this.ctx.createBufferSource();
    exhaustNoiseSrc.buffer = noiseBuffer;
    exhaustNoiseSrc.loop = true;

    const exhaustNoiseFilter = this.ctx.createBiquadFilter();
    exhaustNoiseFilter.type = 'bandpass';
    exhaustNoiseFilter.frequency.setValueAtTime(1050, now);
    exhaustNoiseFilter.Q.setValueAtTime(1.25, now);

    const exhaustNoiseGain = this.ctx.createGain();
    exhaustNoiseGain.gain.setValueAtTime(0, now);

    exhaustNoiseSrc.connect(exhaustNoiseFilter);
    exhaustNoiseFilter.connect(exhaustNoiseGain);
    exhaustNoiseGain.connect(sfxMasterGain);
    exhaustNoiseSrc.start();

    this.exhaustNoiseFilter = exhaustNoiseFilter;
    this.exhaustNoiseGain = exhaustNoiseGain;

    // Tire Drift Gravel Noise Loop
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const driftFilter = this.ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.setValueAtTime(950, now);
    driftFilter.Q.setValueAtTime(1.4, now);

    const driftNoiseGain = this.ctx.createGain();
    driftNoiseGain.gain.setValueAtTime(0, now);

    noiseSrc.connect(driftFilter);
    driftFilter.connect(driftNoiseGain);
    driftNoiseGain.connect(sfxMasterGain);
    noiseSrc.start();

    this.driftFilter = driftFilter;
    this.driftNoiseGain = driftNoiseGain;
  }

  public updateLoop(active: boolean, speedKmh: number, isDrifting: boolean, boostActive: boolean): void {
    if (this.boostIntensity !== boostActive) {
      this.boostIntensity = boostActive;
      this.syncMusicBus();
    }
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineFifthOsc ||
      !this.engineHarmOsc ||
      !this.enginePresenceFilter ||
      !this.engineFilter ||
      !this.engineChugLfo ||
      !this.engineChugDepth ||
      !this.engineGain ||
      !this.exhaustNoiseFilter ||
      !this.exhaustNoiseGain ||
      !this.driftNoiseGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.isSfxSilent()) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.exhaustNoiseGain.gain.setTargetAtTime(0, now, 0.06);
      this.driftNoiseGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const { gear, rpmRatio } = computeGearAndRpm(speedKmh / 3.6, boostActive);
    const speedNorm = Math.min(1.5, Math.max(0.15, speedKmh / 115));

    // Racing multi-gear RPM pitch progression + crisp nitro climb
    const baseFreq =
      62 + (gear - 1) * 12.5 + rpmRatio * 58 + (boostActive ? 32 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.035);
    this.engineFifthOsc.frequency.setTargetAtTime(baseFreq * 1.498, now, 0.035);
    this.engineHarmOsc.frequency.setTargetAtTime(baseFreq * 2.004, now, 0.035);

    this.enginePresenceFilter.frequency.setTargetAtTime(
      1100 + rpmRatio * 680 + (boostActive ? 420 : 0),
      now,
      0.04
    );
    this.engineFilter.frequency.setTargetAtTime(
      1350 + rpmRatio * 1450 + speedNorm * 450 + (boostActive ? 900 : 0),
      now,
      0.04
    );
    this.engineChugLfo.frequency.setTargetAtTime(
      18 + rpmRatio * 18 + (boostActive ? 10 : 0),
      now,
      0.04
    );
    this.engineChugDepth.gain.setTargetAtTime(boostActive ? 0.08 : 0.14, now, 0.05);

    this.engineGain.gain.setTargetAtTime(boostActive ? 0.145 : 0.108, now, 0.04);
    this.exhaustNoiseFilter.frequency.setTargetAtTime(
      950 + rpmRatio * 750 + (boostActive ? 450 : 0),
      now,
      0.045
    );
    this.exhaustNoiseGain.gain.setTargetAtTime(boostActive ? 0.068 : 0.038, now, 0.045);

    const driftLevel = isDrifting ? 0.082 : 0;
    this.driftNoiseGain.gain.setTargetAtTime(driftLevel, now, 0.04);
    if (this.driftFilter) {
      this.driftFilter.frequency.setTargetAtTime(isDrifting ? 1240 : 840, now, 0.06);
    }
  }

  /**
   * Authentic kart/F1 race start countdown audio:
   * step = 3, 2, 1 -> crisp starting-light warning beep
   * step = 0 ("GO!") -> bright high-energy race start horn chord!
   */
  public playCountdownBeep(step: 3 | 2 | 1 | 0): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (step > 0) {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      const baseHz = step === 3 ? 440 : step === 2 ? 440 : 493.88;
      oscA.frequency.setValueAtTime(baseHz, now);
      oscB.frequency.setValueAtTime(baseHz * 1.003, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      gain.gain.setValueAtTime(0.16, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + 0.3);
      oscB.stop(now + 0.3);
    } else {
      const freqs = [880, 1108.73, 1318.51];
      freqs.forEach((hz) => {
        if (!this.ctx || !dest) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(hz, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3600, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
        gain.gain.setValueAtTime(0.11, now + 0.28);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.6);
      });
    }
  }

  public playStageClear(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const offsets = [0, 0.09, 0.18, 0.27, 0.42, 0.54];
    notes.forEach((freq, i) => {
      if (!this.ctx || !dest) return;
      const t0 = now + offsets[i];
      const dur = i === notes.length - 1 ? 0.48 : 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  public playPickup(kind: 'coin' | 'mango' | 'wrench'): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;

    if (kind === 'coin') {
      // Authentic crisp metallic "ba-DING!" gold coin chime (B5 -> E6 + bell harmonics)
      const chimes: Array<{ hz: number; delay: number; dur: number; peak: number }> = [
        { hz: 987.77, delay: 0, dur: 0.09, peak: 0.17 },
        { hz: 2963.3, delay: 0, dur: 0.06, peak: 0.045 },
        { hz: 1318.51, delay: 0.062, dur: 0.34, peak: 0.19 },
        { hz: 3955.5, delay: 0.062, dur: 0.2, peak: 0.05 },
      ];
      for (const c of chimes) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t0 = now + c.delay;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(c.hz, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(c.peak, t0 + 0.007);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + c.dur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + c.dur + 0.015);
      }
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchVar = 0.96 + Math.random() * 0.08;

    osc.type = kind === 'mango' ? 'triangle' : 'sine';
    const startFreq = kind === 'wrench' ? 440 : 560;
    osc.frequency.setValueAtTime(startFreq * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.48 * pitchVar, now + 0.14);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playCrash(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.27);

    const horn = this.ctx.createOscillator();
    const hornGain = this.ctx.createGain();
    horn.type = 'square';
    horn.frequency.setValueAtTime(415, now + 0.05);
    hornGain.gain.setValueAtTime(0.05, now + 0.05);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    horn.connect(hornGain);
    hornGain.connect(dest);
    horn.start(now + 0.05);
    horn.stop(now + 0.21);
  }

  public playBoost(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playGate(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx || !dest) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.09, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.17);
    });
  }

  public playGameOver(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const notes = [392, 349.23, 293.66];
    notes.forEach((freq, i) => {
      if (!this.ctx || !dest) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.08, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.22);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.24);
    });
  }

  public playBirdChirp(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const chirps = Math.random() > 0.45 ? 3 : 2;
    const baseHz = 2550 + Math.random() * 950;

    for (let i = 0; i < chirps; i++) {
      const t0 = now + i * 0.11 + Math.random() * 0.025;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const peak = baseHz * (1.28 + (i % 2) * 0.14);
      osc.frequency.setValueAtTime(baseHz, t0);
      osc.frequency.exponentialRampToValueAtTime(peak, t0 + 0.035);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.86, t0 + 0.085);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.048, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    }
  }

  public playAnimalSound(species: AnimalKind): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (species === 'dog') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.17;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340 - i * 25, t0);
        osc.frequency.exponentialRampToValueAtTime(135, t0 + 0.11);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.125);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.13);
      }
      return;
    }

    if (species === 'cat') {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.32);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1250, now);
      filter.Q.setValueAtTime(2.6, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.35);
      return;
    }

    if (species === 'duck') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.16;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(420, t0);
        osc.frequency.exponentialRampToValueAtTime(290, t0 + 0.11);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(920, t0);
        filter.frequency.exponentialRampToValueAtTime(540, t0 + 0.11);
        filter.Q.setValueAtTime(4.2, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.15, t0 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.14);
      }
      return;
    }

    if (species === 'chicken') {
      const freqs = [490, 560, 470, 740];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !dest) return;
        const t0 = now + idx * 0.085;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(idx === 3 ? 520 : f * 0.72, t0 + 0.065);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100, t0);
        filter.Q.setValueAtTime(1.8, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.13, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.08);
      });
      return;
    }

    if (species === 'rabbit') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1220, t0);
        osc.frequency.exponentialRampToValueAtTime(1820, t0 + 0.045);
        osc.frequency.exponentialRampToValueAtTime(1080, t0 + 0.085);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.09, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.1);
      }
      return;
    }

    if (species === 'camel' || species === 'giraffe') {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(species === 'camel' ? 165 : 220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (species === 'lion' || species === 'tiger') {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(species === 'tiger' ? 185 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(species === 'tiger' ? 68 : 82, now + 0.36);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(species === 'tiger' ? 680 : 760, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    if (species === 'elephant') {
      // Resonant brassy elephant trumpet
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.44);
      sub.frequency.setValueAtTime(120, now);
      sub.frequency.exponentialRampToValueAtTime(260, now + 0.14);
      sub.frequency.exponentialRampToValueAtTime(170, now + 0.44);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(780, now);
      filter.Q.setValueAtTime(1.5, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.19, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.48);
      sub.stop(now + 0.48);
      return;
    }

    if (species === 'zebra') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.14;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(480 - i * 40, t0);
        osc.frequency.exponentialRampToValueAtTime(270, t0 + 0.1);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(980, t0);
        filter.Q.setValueAtTime(2.0, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.13, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      }
      return;
    }

    if (species === 'gazelle') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }

    if (species === 'penguin' || species === 'seal') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.14;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = species === 'seal' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(species === 'seal' ? 320 : 690, t0);
        osc.frequency.exponentialRampToValueAtTime(species === 'seal' ? 230 : 480, t0 + 0.1);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.13, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      }
      return;
    }

    if (species === 'crab') {
      for (let i = 0; i < 3; i++) {
        const t0 = now + i * 0.065;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1450 - i * 160, t0);
        osc.frequency.exponentialRampToValueAtTime(780, t0 + 0.04);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.075, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.055);
      }
      return;
    }

    if (species === 'turtle') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340 + i * 90, t0);
        osc.frequency.exponentialRampToValueAtTime(520 + i * 60, t0 + 0.07);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.09, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.095);
      }
      return;
    }

    if (species === 'reindeer') {
      // Sleigh-bell jingle + festive deer chirp
      [1567.98, 2093.0, 2637.02].forEach((hz, idx) => {
        if (!this.ctx || !dest) return;
        const t0 = now + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.09, t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.17);
      });
      return;
    }

    if (species === 'snowman') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (species === 'ninja') {
      // Swift wind-dash + wooden hyoshigi clack
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (species.startsWith('person')) {
      // Friendly startled "Whoa!" + bicycle bell chime
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2150 + i * 180, t0);
      osc.frequency.exponentialRampToValueAtTime(2950, t0 + 0.03);
      osc.frequency.exponentialRampToValueAtTime(1750, t0 + 0.06);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.07);
    }
  }

  public playSirenActivate(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const tones = [620, 930, 620, 930];
    tones.forEach((hz, idx) => {
      if (!this.ctx || !dest) return;
      const t0 = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, t0);
      osc.frequency.linearRampToValueAtTime(idx % 2 === 0 ? 880 : 640, t0 + 0.12);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    });
  }

  public playSlowMoActivate(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Cinematic time-warp descending sweep + crystalline shimmer
    const sweep = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sweep.type = 'triangle';
    sweep.frequency.setValueAtTime(680, now);
    sweep.frequency.exponentialRampToValueAtTime(145, now + 0.42);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sweep.connect(sGain);
    sGain.connect(dest);
    sweep.start(now);
    sweep.stop(now + 0.48);

    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(987.77, now + 0.05);
    chime.frequency.exponentialRampToValueAtTime(523.25, now + 0.36);
    cGain.gain.setValueAtTime(0.001, now + 0.05);
    cGain.gain.linearRampToValueAtTime(0.085, now + 0.08);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    chime.connect(cGain);
    cGain.connect(dest);
    chime.start(now + 0.05);
    chime.stop(now + 0.42);
  }

  public playGarageAction(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((hz, idx) => {
      if (!this.ctx || !dest) return;
      const t0 = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  public playBombThrow(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playBombExplode(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Deep punchy explosion thump
    const boomOsc = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boomOsc.type = 'sawtooth';
    boomOsc.frequency.setValueAtTime(115, now);
    boomOsc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    boomOsc.connect(boomGain);
    boomGain.connect(dest);
    boomOsc.start(now);
    boomOsc.stop(now + 0.48);

    // Filtered noise burst roar
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.5);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.26, now + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      src.start(now);
      src.stop(now + 0.56);
    }
  }

  public playAmuletRevive(): void {
    this.unlock();
    const dest = this.getSfxDestination();
    if (!this.ctx || !dest || this.muted || this.sfxVolume <= 0.001) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((hz, idx) => {
      if (!this.ctx || !dest) return;
      const t0 = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.52);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.54);
    });
  }

  public playStageFinishCelebration(isFinalVictory = false): void {
    this.victoryIsFinal = isFinalVictory;
    this.victoryStepIndex = 0;
    this.unlock();
    this.silenceAll();
    if (
      this.ctx &&
      this.victoryMusicGain &&
      this.ctx.state === 'running' &&
      this.currentPhase === 'stage_clear' &&
      !this.muted &&
      !this.musicMuted &&
      this.musicVolume > 0.001
    ) {
      this.playFinishCelebrationStep();
    }
  }

  public playConfettiPop(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Crisp party-popper paper shoot pop
    const popOsc = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(280 + Math.random() * 80, now);
    popOsc.frequency.exponentialRampToValueAtTime(95, now + 0.075);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    popOsc.connect(popGain);
    popGain.connect(dest);
    popOsc.start(now);
    popOsc.stop(now + 0.09);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 + Math.random() * 700, now);
      filter.Q.setValueAtTime(1.1, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.085, now + 0.008);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      src.start(now);
      src.stop(now + 0.15);
    }
  }

  public playFireworkLaunch(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Ascending skyrocket whistle up-chirp
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseHz = 520 + Math.random() * 140;
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 2.55, now + 0.36);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playFireworkPop(): void {
    const dest = this.getSfxDestination();
    if (this.isSfxSilent() || !this.ctx || !dest || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Punchy high-altitude firework burst thump
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118 + Math.random() * 25, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thump.connect(tGain);
    tGain.connect(dest);
    thump.start(now);
    thump.stop(now + 0.28);

    // Bright sky crackle sparkle burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200 + Math.random() * 900, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.42);
      filter.Q.setValueAtTime(0.85, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.014);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      src.start(now);
      src.stop(now + 0.46);
    }
  }

  public playGrandVictory(): void {
    this.playStageFinishCelebration(true);
  }

  public silenceAll(): void {
    this.boostIntensity = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) {
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setTargetAtTime(0, now, 0.02);
    }
    if (this.exhaustNoiseGain) {
      this.exhaustNoiseGain.gain.cancelScheduledValues(now);
      this.exhaustNoiseGain.gain.setTargetAtTime(0, now, 0.02);
    }
    if (this.driftNoiseGain) {
      this.driftNoiseGain.gain.cancelScheduledValues(now);
      this.driftNoiseGain.gain.setTargetAtTime(0, now, 0.02);
    }
    this.syncSfxBus();
    this.syncMusicBus();
  }
}

export const gameAudio = new TukTukAudioEngine();

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { createRallyWorld, type RallyEngineController } from './game/worldBuilder';
import { gameAudio } from './game/audio';
import {
  STAGE_TARGET_METERS,
  type AnimalKind,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type InputState,
  type LeaderboardRecord,
  type RunSummary,
  type StageNumber,
} from './game/types';
import {
  loadSavedLanguage,
  saveLanguagePreference,
  UI_TEXT,
  type AppLanguage,
} from './i18n/translations';
import {
  BOMB_UNIT_PRICE,
  DEFAULT_EQUIPPED_LOADOUT,
  MAX_BOMB_COUNT,
  PAINT_CHANGE_PRICE,
  arePaintConfigsEqual,
  cycleEquippedDolls,
  getGarageItemById,
  itemIdsToLoadout,
  sanitizePaintConfig,
  toggleGarageItemEquip,
  type GarageItemId,
  type PlayerGarageProfile,
  type TukTukPaintConfig,
} from './game/garageItems';
import {
  SEED_LEADERBOARD,
  awardCoinsToUser,
  checkNicknameAvailable,
  claimUniqueNickname,
  consumeBombInFirestore,
  fetchLeaderboard,
  getUserGarageProfile,
  getUserProfileNickname,
  loadLocalGarageProfile,
  purchaseBombInFirestore,
  purchaseGarageItemInFirestore,
  purchasePaintChangeInFirestore,
  saveEquippedItemsInFirestore,
  saveLocalGarageProfile,
  signInWithGoogleAccount,
  signOutAccount,
  submitRunScore,
  subscribeAuth,
  validateNicknameFormat,
} from './services/firebase';
import { RallyHud, type MultiplayerHudInfo } from './components/RallyHud';
import { GameModals, type NicknameStatus } from './components/GameModals';
import { GarageModal } from './components/GarageModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { OfflineIndicator } from './components/AndroidAppModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useGamepadNavigation } from './hooks/useGamepadNavigation';
import { useMultiplayerClient } from './services/multiplayerClient';
import {
  MULTIPLAYER_STAGES_COUNT,
  getStartingGridLaneOffset,
  sortLiveRacePositions,
  sortMultiplayerStandings,
  type MultiplayerRoomState,
} from './game/multiplayerTypes';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stage: 1,
  stageDistanceMeters: 0,
  stageTargetMeters: STAGE_TARGET_METERS,
  totalDistanceMeters: 0,
  score: 0,
  distanceMeters: 0,
  coinsCollectedInRun: 0,
  speedKmh: 79,
  gear: 3,
  rpmRatio: 0.45,
  elapsedTime: 0,
  gatesCleared: 0,
  hp: 3,
  maxHp: 3,
  animalShieldsRemaining: 0,
  hasSpeakersEquipped: false,
  hasSirenEquipped: false,
  sirenChargesRemaining: 0,
  sirenInvulnTimer: 0,
  hasAmuletEquipped: false,
  amuletChargesRemaining: 0,
  hasSideMirrorsEquipped: false,
  slowMoChargesRemaining: 0,
  slowMoTimer: 0,
  bombCount: 0,
  equippedLoadout: { ...DEFAULT_EQUIPPED_LOADOUT },
  isDrifting: false,
  driftChainPoints: 0,
  driftMultiplier: 1,
  hasNitroEquipped: false,
  nitroChargesRemaining: 0,
  boostTimer: 0,
  boostActive: false,
  boostProgress: 0,
  nitroBoostPoints: 0,
  countdownValue: null,
  steerTelemetry: 0,
  throttleTelemetry: 0.78,
  driftTelemetry: 0,
  upcomingCurve: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  cameraView: 'chase',
};

function RallyApp() {
  const mainRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RallyEngineController | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() => gameAudio.getMusicVolume());
  const [sfxVolume, setSfxVolume] = useState(() => gameAudio.getSfxVolume());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);

  // Touch detection + toggle & graphics quality
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  });
  const [language, setLanguage] = useState<AppLanguage>(() => loadSavedLanguage());
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    if (typeof window === 'undefined') return 'high';
    try {
      const saved = window.localStorage.getItem('tuktuk_gfx_quality');
      if (saved === 'low' || saved === 'medium' || saved === 'high') return saved;
    } catch {
      // ignore storage errors
    }
    return 'high';
  });
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  // Firebase Auth, Nickname & Leaderboard state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [nicknameInput, setNicknameInput] = useState('');
  const [savedNickname, setSavedNickname] = useState<string | null>(null);
  const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('idle');
  const [nicknameMessage, setNicknameMessage] = useState<string | null>(null);

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showFlagPicker, setShowFlagPicker] = useState(false);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(() => {
    if (typeof window === 'undefined') return 'th';
    try {
      const urlFlag = new URLSearchParams(window.location.search).get('flag');
      if (urlFlag) return urlFlag.trim().toLowerCase();
      return window.localStorage.getItem('tuktuk_country_flag') || 'th';
    } catch {
      return 'th';
    }
  });
  const [liveLeaderboard, setLiveLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const [garageProfile, setGarageProfile] = useState<PlayerGarageProfile>(() => loadLocalGarageProfile());
  const [draftPaintConfig, setDraftPaintConfig] = useState<TukTukPaintConfig>(
    () => loadLocalGarageProfile().paintConfig
  );
  const [garageError, setGarageError] = useState<string | null>(null);
  const [busyGarageItemId, setBusyGarageItemId] = useState<GarageItemId | null>(null);
  const [buyingBomb, setBuyingBomb] = useState(false);
  const [applyingPaint, setApplyingPaint] = useState(false);

  // Multiplayer Online state & Firestore real-time client
  const mp = useMultiplayerClient(user);
  const [initialRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return (new URLSearchParams(window.location.search).get('room') || '')
        .trim()
        .toUpperCase();
    } catch {
      return '';
    }
  });
  const [showMultiplayerModal, setShowMultiplayerModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(new URLSearchParams(window.location.search).get('room'));
    } catch {
      return false;
    }
  });
  const [mpPlayerName, setMpPlayerName] = useState<string>(() => {
    if (typeof window === 'undefined') return 'TukTukRacer';
    try {
      return window.localStorage.getItem('tuktuk_mp_name') || 'TukTukRacer';
    } catch {
      return 'TukTukRacer';
    }
  });

  const userRef = useRef<User | null>(null);
  const savedNicknameRef = useRef<string | null>(null);
  const garageProfileRef = useRef<PlayerGarageProfile>(garageProfile);
  const pendingCoinsDeltaRef = useRef<number>(0);
  const coinFlushTimerRef = useRef<number | null>(null);
  const coinFlushInFlightRef = useRef<Promise<void> | null>(null);
  const mpRoomRef = useRef<MultiplayerRoomState | null>(null);
  const mpLastStageKeyRef = useRef<string | null>(null);
  const mpCelebrationKeyRef = useRef<string | null>(null);
  const localMpPassengersRef = useRef<AnimalKind[]>([]);
  const enginePhaseRef = useRef<GamePhase>('title');
  const graphicsQualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const languageRef = useRef<AppLanguage>(language);

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    savedNicknameRef.current = savedNickname;
  }, [savedNickname]);
  useEffect(() => {
    garageProfileRef.current = garageProfile;
    engineRef.current?.setEquippedLoadout(itemIdsToLoadout(garageProfile.equippedItems));
    engineRef.current?.setBombCount(garageProfile.bombCount);
    if (enginePhaseRef.current !== 'garage') {
      setDraftPaintConfig(garageProfile.paintConfig);
      engineRef.current?.setPaintConfig(garageProfile.paintConfig);
    }
  }, [garageProfile]);
  useEffect(() => {
    mpRoomRef.current = mp.roomState;
  }, [mp.roomState]);
  useEffect(() => {
    enginePhaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
    engineRef.current?.setGraphicsQuality(graphicsQuality);
  }, [graphicsQuality]);
  useEffect(() => {
    languageRef.current = language;
    document.documentElement.lang = language;
  }, [language]);

  const flushPendingCoins = useCallback(async () => {
    if (coinFlushTimerRef.current !== null) {
      window.clearTimeout(coinFlushTimerRef.current);
      coinFlushTimerRef.current = null;
    }
    if (coinFlushInFlightRef.current) {
      await coinFlushInFlightRef.current;
      return;
    }

    const runFlush = async () => {
      while (true) {
        const activeUser = userRef.current;
        const pending = Math.floor(pendingCoinsDeltaRef.current);
        if (!activeUser || pending <= 0) break;

        pendingCoinsDeltaRef.current -= pending;
        try {
          const updatedProfile = await awardCoinsToUser(activeUser, pending);
          const remainingPending = Math.max(0, Math.floor(pendingCoinsDeltaRef.current));
          const mergedCoins = Math.min(10000000, updatedProfile.coins + remainingPending);
          setGarageProfile((prev) => {
            const next: PlayerGarageProfile = {
              ...updatedProfile,
              coins: Math.max(prev.coins, mergedCoins),
            };
            saveLocalGarageProfile(next, activeUser.uid);
            return next;
          });
        } catch {
          pendingCoinsDeltaRef.current += pending;
          if (coinFlushTimerRef.current === null) {
            coinFlushTimerRef.current = window.setTimeout(() => {
              coinFlushTimerRef.current = null;
              void flushPendingCoins();
            }, 2500);
          }
          break;
        }
      }
    };

    const promise = runFlush().finally(() => {
      if (coinFlushInFlightRef.current === promise) {
        coinFlushInFlightRef.current = null;
      }
    });
    coinFlushInFlightRef.current = promise;
    await promise;
  }, []);

  const handleCoinsGained = useCallback(
    (deltaCoins: number) => {
      if (deltaCoins <= 0 || mpRoomRef.current) return;
      setGarageProfile((prev) => {
        const next: PlayerGarageProfile = {
          ...prev,
          coins: prev.coins + deltaCoins,
        };
        saveLocalGarageProfile(next, userRef.current?.uid ?? null);
        return next;
      });
      if (userRef.current) {
        pendingCoinsDeltaRef.current += deltaCoins;
        if (pendingCoinsDeltaRef.current >= 5) {
          void flushPendingCoins();
        } else if (coinFlushTimerRef.current === null) {
          coinFlushTimerRef.current = window.setTimeout(() => {
            coinFlushTimerRef.current = null;
            void flushPendingCoins();
          }, 2000);
        }
      }
    },
    [flushPendingCoins]
  );

  useEffect(() => {
    const onPageHide = () => {
      void flushPendingCoins();
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, [flushPendingCoins]);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const records = await fetchLeaderboard();
      setLiveLeaderboard(records);
    } catch {
      // Keep fallback seed rows visible if offline
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const handleSaveRun = useCallback(
    async (targetUser: User, summary: RunSummary) => {
      setSaveStatus('saving');
      setSaveError(null);
      try {
        await submitRunScore(targetUser, summary, savedNicknameRef.current);
        setSaveStatus('saved');
        void loadLeaderboard();
      } catch (err) {
        setSaveStatus('error');
        const txt = UI_TEXT[languageRef.current];
        let friendlyMsg: string = txt.scoreSaveErr;
        if (err instanceof Error) {
          try {
            const parsed = JSON.parse(err.message) as { error?: string };
            if (parsed?.error) {
              friendlyMsg = parsed.error.toLowerCase().includes('permission')
                ? txt.scorePermErr
                : `${txt.scoreSaveErr} (${parsed.error})`;
            }
          } catch {
            friendlyMsg = err.message;
          }
        }
        setSaveError(friendlyMsg);
      }
    },
    [loadLeaderboard]
  );

  const handleBombConsumed = useCallback((remainingBombs: number) => {
    const clamped = Math.max(0, Math.min(MAX_BOMB_COUNT, Math.floor(remainingBombs)));
    setGarageProfile((prev) => {
      const next: PlayerGarageProfile = { ...prev, bombCount: clamped };
      if (!userRef.current) {
        saveLocalGarageProfile(next);
      }
      return next;
    });
    if (userRef.current) {
      void consumeBombInFirestore(userRef.current).catch(() => {});
    }
  }, []);

  // Store latest callbacks in ref so Three.js scene mounts once and never tears down
  const callbacksRef = useRef({
    onHudUpdate: (snapshot: HudSnapshot) => setHud(snapshot),
    onPhaseChange: (nextPhase: GamePhase) => setPhase(nextPhase),
    onCoinsGained: (deltaCoins: number) => handleCoinsGained(deltaCoins),
    onBombConsumed: (remainingBombs: number) => handleBombConsumed(remainingBombs),
    onMultiplayerTelemetry: (telemetry: {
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
    }) => {
      const room = mpRoomRef.current;
      if (!room || room.phase !== 'racing') return;
      if (Array.isArray(telemetry.mountedPassengers)) {
        localMpPassengersRef.current = telemetry.mountedPassengers;
      }
      mp.sendTelemetry({
        ...telemetry,
        stageIndex: room.currentStageIndex,
      });
    },
    onGameOver: (summary: RunSummary) => {
      void flushPendingCoins();
      setRunSummary(summary);
      setSaveStatus('idle');
      setSaveError(null);
      const room = mpRoomRef.current;
      if (room) {
        if (Array.isArray(summary.mountedPassengers)) {
          localMpPassengersRef.current = summary.mountedPassengers;
        }
        if (!summary.canReviveWithAmulet) {
          mp.sendStageFinished({
            stageIndex: room.currentStageIndex,
            stageScore: summary.score,
            stageTime: summary.elapsedTime,
            crashed: true,
            mountedPassengers: summary.mountedPassengers ?? localMpPassengersRef.current,
          });
        }
        return;
      }
      if (userRef.current && !summary.canReviveWithAmulet) {
        void handleSaveRun(userRef.current, summary);
      }
    },
    onStageClear: (summary: RunSummary) => {
      void flushPendingCoins();
      setRunSummary(summary);
      setSaveStatus('idle');
      setSaveError(null);
      const room = mpRoomRef.current;
      if (room) {
        if (Array.isArray(summary.mountedPassengers)) {
          localMpPassengersRef.current = summary.mountedPassengers;
        }
        mp.sendStageFinished({
          stageIndex: room.currentStageIndex,
          stageScore: summary.score,
          stageTime: summary.elapsedTime,
          crashed: false,
          mountedPassengers: summary.mountedPassengers ?? localMpPassengersRef.current,
        });
        return;
      }
      if (userRef.current) {
        void handleSaveRun(userRef.current, summary);
      }
    },
  });

  useEffect(() => {
    callbacksRef.current = {
      onHudUpdate: (snapshot: HudSnapshot) => setHud(snapshot),
      onPhaseChange: (nextPhase: GamePhase) => setPhase(nextPhase),
      onCoinsGained: (deltaCoins: number) => handleCoinsGained(deltaCoins),
      onBombConsumed: (remainingBombs: number) => handleBombConsumed(remainingBombs),
      onMultiplayerTelemetry: (telemetry) => {
        const room = mpRoomRef.current;
        if (!room || room.phase !== 'racing') return;
        if (Array.isArray(telemetry.mountedPassengers)) {
          localMpPassengersRef.current = telemetry.mountedPassengers;
        }
        mp.sendTelemetry({
          ...telemetry,
          stageIndex: room.currentStageIndex,
        });
      },
      onGameOver: (summary: RunSummary) => {
        void flushPendingCoins();
        setRunSummary(summary);
        setSaveStatus('idle');
        setSaveError(null);
        const room = mpRoomRef.current;
        if (room) {
          if (Array.isArray(summary.mountedPassengers)) {
            localMpPassengersRef.current = summary.mountedPassengers;
          }
          if (!summary.canReviveWithAmulet) {
            mp.sendStageFinished({
              stageIndex: room.currentStageIndex,
              stageScore: summary.score,
              stageTime: summary.elapsedTime,
              crashed: true,
              mountedPassengers: summary.mountedPassengers ?? localMpPassengersRef.current,
            });
          }
          return;
        }
        if (userRef.current && !summary.canReviveWithAmulet) {
          void handleSaveRun(userRef.current, summary);
        }
      },
      onStageClear: (summary: RunSummary) => {
        void flushPendingCoins();
        setRunSummary(summary);
        setSaveStatus('idle');
        setSaveError(null);
        const room = mpRoomRef.current;
        if (room) {
          if (Array.isArray(summary.mountedPassengers)) {
            localMpPassengersRef.current = summary.mountedPassengers;
          }
          mp.sendStageFinished({
            stageIndex: room.currentStageIndex,
            stageScore: summary.score,
            stageTime: summary.elapsedTime,
            crashed: false,
            mountedPassengers: summary.mountedPassengers ?? localMpPassengersRef.current,
          });
          return;
        }
        if (userRef.current) {
          void handleSaveRun(userRef.current, summary);
        }
      },
    };
  }, [handleSaveRun, handleCoinsGained, handleBombConsumed, flushPendingCoins, mp.sendTelemetry, mp.sendStageFinished]);

  // Mount Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const controller = createRallyWorld(mount, callbacksRef);
    engineRef.current = controller;

    // Support ?flag=xx & ?autostart=1 directly skipping title screen & countdown
    const params = new URLSearchParams(window.location.search);
    const flagParam = params.get('flag')?.trim().toLowerCase();
    const initialFlag =
      flagParam ||
      (() => {
        try {
          return window.localStorage.getItem('tuktuk_country_flag') || 'th';
        } catch {
          return 'th';
        }
      })();
    controller.setCountryFlag(initialFlag);
    controller.setEquippedLoadout(itemIdsToLoadout(garageProfileRef.current.equippedItems));
    controller.setBombCount(garageProfileRef.current.bombCount);
    controller.setPaintConfig(garageProfileRef.current.paintConfig);
    controller.setGraphicsQuality(graphicsQualityRef.current);

    if (params.get('autostart') === '1') {
      const stageRaw = Number(params.get('stage') || '1');
      const stageParam = (stageRaw >= 1 && stageRaw <= 8 ? stageRaw : 1) as StageNumber;
      controller.startNewRun(true, stageParam, garageProfileRef.current.bombCount);
    }

    return () => {
      controller.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectCountryCode = useCallback((code: string) => {
    const clean = code.trim().toLowerCase();
    setSelectedCountryCode(clean);
    engineRef.current?.setCountryFlag(clean);
    try {
      window.localStorage.setItem('tuktuk_country_flag', clean);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auth subscription, user nickname & garage profile lookup, and initial leaderboard fetch
  useEffect(() => {
    let initialAuthHandled = false;
    const unsub = subscribeAuth((nextUser) => {
      setUser(nextUser);
      if (!initialAuthHandled) {
        initialAuthHandled = true;
        void loadLeaderboard();
      }
      if (!nextUser) {
        pendingCoinsDeltaRef.current = 0;
        setSavedNickname(null);
        const localProf = loadLocalGarageProfile();
        setGarageProfile(localProf);
        setDraftPaintConfig(localProf.paintConfig);
        engineRef.current?.setPaintConfig(localProf.paintConfig);
        return;
      }
      void (async () => {
        try {
          const [existingNick, remoteGarage] = await Promise.all([
            getUserProfileNickname(nextUser.uid),
            getUserGarageProfile(nextUser),
          ]);
          if (existingNick) {
            setSavedNickname(existingNick);
            setNicknameInput(existingNick);
            setNicknameStatus('saved');
            setNicknameMessage(UI_TEXT[languageRef.current].nickActive(existingNick));
            setMpPlayerName(existingNick);
          } else if (nextUser.displayName) {
            setMpPlayerName((prev) => (prev === 'TukTukRacer' ? nextUser.displayName! : prev));
          }
          const pending = Math.max(0, Math.floor(pendingCoinsDeltaRef.current));
          setGarageProfile({
            ...remoteGarage,
            coins: Math.min(10000000, remoteGarage.coins + pending),
          });
          setDraftPaintConfig(remoteGarage.paintConfig);
          engineRef.current?.setPaintConfig(remoteGarage.paintConfig);
          if (pending > 0) {
            void flushPendingCoins();
          }
        } catch {
          // Keep current local fallback if offline
        }
      })();
    });
    return unsub;
  }, [loadLeaderboard, flushPendingCoins]);

  // Debounced live uniqueness check while user types nickname
  useEffect(() => {
    const txt = UI_TEXT[language];
    const trimmed = nicknameInput.trim();
    if (!trimmed) {
      setNicknameStatus('idle');
      setNicknameMessage(null);
      return;
    }
    if (savedNickname && trimmed === savedNickname) {
      setNicknameStatus('saved');
      setNicknameMessage(txt.nickActive(savedNickname));
      return;
    }

    const fmt = validateNicknameFormat(trimmed);
    if (!fmt.valid) {
      setNicknameStatus('error');
      setNicknameMessage(fmt.error || txt.nickInvalid);
      return;
    }

    setNicknameStatus('checking');
    setNicknameMessage(txt.nickChecking);

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await checkNicknameAvailable(trimmed, userRef.current?.uid);
          const curTxt = UI_TEXT[languageRef.current];
          if (res.available) {
            setNicknameStatus('available');
            setNicknameMessage(
              userRef.current
                ? curTxt.nickAvailClaim(fmt.clean)
                : curTxt.nickAvailSignIn(fmt.clean)
            );
          } else {
            setNicknameStatus('duplicate');
            setNicknameMessage(res.reason || curTxt.nickDuplicate);
          }
        } catch {
          setNicknameStatus('idle');
          setNicknameMessage(null);
        }
      })();
    }, 350);

    return () => window.clearTimeout(timer);
  }, [nicknameInput, savedNickname, user, language]);

  const handleSaveNickname = useCallback(async () => {
    const txt = UI_TEXT[languageRef.current];
    const fmt = validateNicknameFormat(nicknameInput);
    if (!fmt.valid) {
      setNicknameStatus('error');
      setNicknameMessage(fmt.error || txt.nickInvalid);
      return;
    }

    if (!user) {
      setNicknameStatus('checking');
      try {
        const res = await checkNicknameAvailable(fmt.clean);
        const curTxt = UI_TEXT[languageRef.current];
        if (!res.available) {
          setNicknameStatus('duplicate');
          setNicknameMessage(res.reason || curTxt.nickDuplicate);
          return;
        }
        setNicknameStatus('error');
        setNicknameMessage(curTxt.nickSignInFirst);
      } catch {
        setNicknameStatus('error');
        setNicknameMessage(UI_TEXT[languageRef.current].nickSignInFirst);
      }
      return;
    }

    setNicknameStatus('saving');
    setNicknameMessage(txt.nickSaving);
    try {
      const claimed = await claimUniqueNickname(user, fmt.clean);
      setSavedNickname(claimed);
      setNicknameInput(claimed);
      setNicknameStatus('saved');
      setNicknameMessage(UI_TEXT[languageRef.current].nickSaved(claimed));
      void loadLeaderboard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : UI_TEXT[languageRef.current].nickSaveErr;
      if (msg.toLowerCase().includes('already taken') || msg.toLowerCase().includes('duplicate')) {
        setNicknameStatus('duplicate');
      } else {
        setNicknameStatus('error');
      }
      setNicknameMessage(msg);
    }
  }, [nicknameInput, user, loadLeaderboard]);

  // Portrait mobile detection (without overriding user's manual touch-button toggle)
  useEffect(() => {
    const checkViewport = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitMobile(portrait);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const revertUnconfirmedPaintPreview = useCallback(() => {
    const saved = garageProfileRef.current.paintConfig;
    setDraftPaintConfig(saved);
    engineRef.current?.setPaintConfig(saved);
  }, []);

  const handleStartImmediate = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    revertUnconfirmedPaintPreview();
    setSaveStatus('idle');
    setSaveError(null);
    setRunSummary(null);
    setShowSettings(false);
    setShowLeaderboard(false);
    setShowFlagPicker(false);
    engineRef.current?.setCountryFlag(selectedCountryCode);
    engineRef.current?.setEquippedLoadout(itemIdsToLoadout(garageProfileRef.current.equippedItems));
    engineRef.current?.setPaintConfig(garageProfileRef.current.paintConfig);
    engineRef.current?.startNewRun(false, 1, garageProfileRef.current.bombCount);
  }, [selectedCountryCode, revertUnconfirmedPaintPreview]);

  const handleOpenFlagPicker = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    revertUnconfirmedPaintPreview();
    setShowSettings(false);
    setShowLeaderboard(false);
    setShowFlagPicker(true);
  }, [revertUnconfirmedPaintPreview]);

  const handleOpenGarage = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    void flushPendingCoins();
    setShowSettings(false);
    setShowLeaderboard(false);
    setShowFlagPicker(false);
    setGarageError(null);
    const savedPaint = garageProfileRef.current.paintConfig;
    setDraftPaintConfig(savedPaint);
    engineRef.current?.setCountryFlag(selectedCountryCode);
    engineRef.current?.setEquippedLoadout(itemIdsToLoadout(garageProfileRef.current.equippedItems));
    engineRef.current?.setBombCount(garageProfileRef.current.bombCount);
    engineRef.current?.setPaintConfig(savedPaint);
    engineRef.current?.resetGarageCamera();
    engineRef.current?.setPhase('garage');
  }, [selectedCountryCode, flushPendingCoins]);

  const handlePreviewPaintChange = useCallback((next: TukTukPaintConfig) => {
    const clean = sanitizePaintConfig(next);
    setGarageError(null);
    setDraftPaintConfig(clean);
    engineRef.current?.setPaintConfig(clean);
  }, []);

  const handleResetPaintPreview = useCallback(() => {
    setGarageError(null);
    revertUnconfirmedPaintPreview();
  }, [revertUnconfirmedPaintPreview]);

  const handleConfirmPaintPurchase = useCallback(async () => {
    const txt = UI_TEXT[languageRef.current];
    setGarageError(null);
    gameAudio.unlock();
    const curr = garageProfileRef.current;
    const cleanDraft = sanitizePaintConfig(draftPaintConfig);
    if (arePaintConfigsEqual(cleanDraft, curr.paintConfig)) {
      return;
    }
    if (curr.coins < PAINT_CHANGE_PRICE) {
      setGarageError(txt.errNotEnoughCoinsPaint(PAINT_CHANGE_PRICE));
      return;
    }

    if (userRef.current) {
      setApplyingPaint(true);
      try {
        await flushPendingCoins();
        const updated = await purchasePaintChangeInFirestore(
          userRef.current,
          cleanDraft,
          PAINT_CHANGE_PRICE
        );
        setGarageProfile(updated);
        setDraftPaintConfig(updated.paintConfig);
        engineRef.current?.setPaintConfig(updated.paintConfig);
        gameAudio.playGarageAction();
      } catch (err) {
        setGarageError(err instanceof Error ? err.message : txt.errCannotSavePaint);
      } finally {
        setApplyingPaint(false);
      }
      return;
    }

    setGarageProfile((prev) => {
      if (arePaintConfigsEqual(cleanDraft, prev.paintConfig) || prev.coins < PAINT_CHANGE_PRICE) {
        return prev;
      }
      const next: PlayerGarageProfile = {
        ...prev,
        coins: prev.coins - PAINT_CHANGE_PRICE,
        paintConfig: cleanDraft,
      };
      saveLocalGarageProfile(next);
      return next;
    });
    setDraftPaintConfig(cleanDraft);
    engineRef.current?.setPaintConfig(cleanDraft);
    gameAudio.playGarageAction();
  }, [draftPaintConfig, flushPendingCoins]);

  const handleRotateGarageCamera = useCallback((deltaYaw: number) => {
    engineRef.current?.rotateGarageCamera(deltaYaw);
  }, []);

  const handleResetGarageCamera = useCallback(() => {
    engineRef.current?.resetGarageCamera();
  }, []);

  const handleBuyGarageItem = useCallback(
    async (itemId: GarageItemId) => {
      const txt = UI_TEXT[languageRef.current];
      const item = getGarageItemById(itemId);
      setGarageError(null);
      gameAudio.unlock();
      if (garageProfileRef.current.coins < item.price) {
        setGarageError(txt.errNotEnoughCoins);
        return;
      }

      if (userRef.current) {
        setBusyGarageItemId(itemId);
        try {
          await flushPendingCoins();
          const updated = await purchaseGarageItemInFirestore(userRef.current, itemId);
          setGarageProfile(updated);
          gameAudio.playGarageAction();
        } catch (err) {
          setGarageError(err instanceof Error ? err.message : txt.errCannotBuyItem);
        } finally {
          setBusyGarageItemId(null);
        }
        return;
      }

      setGarageProfile((prev) => {
        if (prev.ownedItems.includes(itemId) || prev.coins < item.price) return prev;
        const next: PlayerGarageProfile = {
          ...prev,
          coins: prev.coins - item.price,
          ownedItems: [...prev.ownedItems, itemId],
          equippedItems: toggleGarageItemEquip(prev.equippedItems, itemId),
        };
        saveLocalGarageProfile(next);
        return next;
      });
      gameAudio.playGarageAction();
    },
    [flushPendingCoins]
  );

  const handleBuyBomb = useCallback(async () => {
    const txt = UI_TEXT[languageRef.current];
    setGarageError(null);
    gameAudio.unlock();
    const curr = garageProfileRef.current;
    if (curr.bombCount >= MAX_BOMB_COUNT) {
      setGarageError(txt.errMaxBombs(MAX_BOMB_COUNT));
      return;
    }
    if (curr.coins < BOMB_UNIT_PRICE) {
      setGarageError(txt.errNeedCoinsBomb(BOMB_UNIT_PRICE));
      return;
    }

    if (userRef.current) {
      setBuyingBomb(true);
      try {
        await flushPendingCoins();
        const updated = await purchaseBombInFirestore(userRef.current);
        setGarageProfile(updated);
        gameAudio.playGarageAction();
      } catch (err) {
        setGarageError(err instanceof Error ? err.message : txt.errCannotBuyBomb);
      } finally {
        setBuyingBomb(false);
      }
      return;
    }

    setGarageProfile((prev) => {
      if (prev.bombCount >= MAX_BOMB_COUNT || prev.coins < BOMB_UNIT_PRICE) return prev;
      const next: PlayerGarageProfile = {
        ...prev,
        coins: prev.coins - BOMB_UNIT_PRICE,
        bombCount: Math.min(MAX_BOMB_COUNT, prev.bombCount + 1),
      };
      saveLocalGarageProfile(next);
      return next;
    });
    gameAudio.playGarageAction();
  }, [flushPendingCoins]);

  const handleToggleEquipGarageItem = useCallback(async (itemId: GarageItemId) => {
    const txt = UI_TEXT[languageRef.current];
    setGarageError(null);
    gameAudio.unlock();
    const curr = garageProfileRef.current;
    if (!curr.ownedItems.includes(itemId)) return;
    const nextEquipped = toggleGarageItemEquip(curr.equippedItems, itemId);

    if (userRef.current) {
      setBusyGarageItemId(itemId);
      try {
        await flushPendingCoins();
        const updatedProfile = await saveEquippedItemsInFirestore(userRef.current, nextEquipped);
        setGarageProfile((prev) => ({
          ...updatedProfile,
          coins: Math.max(prev.coins, updatedProfile.coins),
        }));
        gameAudio.playGarageAction();
      } catch (err) {
        setGarageError(err instanceof Error ? err.message : txt.errCannotEquip);
      } finally {
        setBusyGarageItemId(null);
      }
      return;
    }

    setGarageProfile((prev) => {
      if (!prev.ownedItems.includes(itemId)) return prev;
      const next: PlayerGarageProfile = {
        ...prev,
        equippedItems: toggleGarageItemEquip(prev.equippedItems, itemId),
      };
      saveLocalGarageProfile(next);
      return next;
    });
    gameAudio.playGarageAction();
  }, [flushPendingCoins]);

  const handleCycleDollEquip = useCallback(async () => {
    const txt = UI_TEXT[languageRef.current];
    setGarageError(null);
    gameAudio.unlock();
    const curr = garageProfileRef.current;
    const nextEquipped = cycleEquippedDolls(curr.ownedItems, curr.equippedItems);

    if (userRef.current) {
      setBusyGarageItemId('doll_1');
      try {
        await flushPendingCoins();
        const updatedProfile = await saveEquippedItemsInFirestore(userRef.current, nextEquipped);
        setGarageProfile((prev) => ({
          ...updatedProfile,
          coins: Math.max(prev.coins, updatedProfile.coins),
        }));
        gameAudio.playGarageAction();
      } catch (err) {
        setGarageError(err instanceof Error ? err.message : txt.errCannotEquip);
      } finally {
        setBusyGarageItemId(null);
      }
      return;
    }

    setGarageProfile((prev) => {
      const next: PlayerGarageProfile = {
        ...prev,
        equippedItems: cycleEquippedDolls(prev.ownedItems, prev.equippedItems),
      };
      saveLocalGarageProfile(next);
      return next;
    });
    gameAudio.playGarageAction();
  }, [flushPendingCoins]);

  const handleNextStage = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSaveStatus('idle');
    setSaveError(null);
    setRunSummary(null);
    engineRef.current?.advanceToNextStage();
  }, []);

  const handleReviveWithAmulet = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSaveStatus('idle');
    setSaveError(null);
    setRunSummary(null);
    engineRef.current?.reviveCurrentStageWithAmulet();
  }, []);

  // Unlock Web Audio + looping racing soundtrack on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      gameAudio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Enter / Space opens Flag Picker from Title Screen (only when not typing in nickname input or viewing modals)
  useEffect(() => {
    const onTitleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (
        phase === 'title' &&
        !showLeaderboard &&
        !showSettings &&
        !showFlagPicker &&
        !showMultiplayerModal &&
        !mp.roomState &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleOpenFlagPicker();
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, [phase, showLeaderboard, showSettings, showFlagPicker, showMultiplayerModal, mp.roomState, handleOpenFlagPicker]);

  const showFullscreenNotice = useCallback((msg: string) => {
    setFullscreenNotice(msg);
  }, []);

  useEffect(() => {
    if (!fullscreenNotice) return;
    const timer = window.setTimeout(() => setFullscreenNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [fullscreenNotice]);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    try {
      if (fsEl) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        try {
          screen.orientation?.unlock?.();
        } catch {
          // ignore orientation unlock failures
        }
        setIsFullscreen(false);
      } else {
        const target = (mainRef.current || doc.documentElement) as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        };
        if (target.requestFullscreen) {
          await target.requestFullscreen({ navigationUI: 'hide' });
        } else if (target.webkitRequestFullscreen) {
          await target.webkitRequestFullscreen();
        } else {
          showFullscreenNotice(UI_TEXT[languageRef.current].errFsUnsupported);
          return;
        }
        setIsFullscreen(true);
        try {
          const orient = screen.orientation as ScreenOrientation & {
            lock?: (orientation: string) => Promise<void>;
          };
          await orient?.lock?.('landscape');
        } catch {
          // desktop browsers or iOS may reject orientation lock
        }
      }
    } catch {
      showFullscreenNotice(UI_TEXT[languageRef.current].errFsRestricted);
    }
  }, [showFullscreenNotice]);

  useEffect(() => {
    const onFullscreenKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          void handleToggleFullscreen();
        }
      }
    };
    window.addEventListener('keydown', onFullscreenKey);
    return () => window.removeEventListener('keydown', onFullscreenKey);
  }, [handleToggleFullscreen]);

  const handleToggleMute = useCallback(() => {
    const next = !gameAudio.isMuted();
    gameAudio.setMuted(next);
    setMuted(next);
  }, []);

  const handleToggleMusicMute = useCallback(() => {
    const next = !gameAudio.isMusicMuted();
    gameAudio.setMusicMuted(next);
    setMusicMuted(next);
  }, []);

  const handleMusicVolumeChange = useCallback((vol: number) => {
    gameAudio.unlock();
    gameAudio.setMusicVolume(vol);
    setMusicVolume(gameAudio.getMusicVolume());
    setMusicMuted(gameAudio.isMusicMuted());
  }, []);

  const handleSfxVolumeChange = useCallback((vol: number) => {
    gameAudio.unlock();
    gameAudio.setSfxVolume(vol);
    setSfxVolume(gameAudio.getSfxVolume());
    setMuted(gameAudio.isMuted());
  }, []);

  const handleGraphicsQualityChange = useCallback((quality: GraphicsQuality) => {
    setGraphicsQuality(quality);
    engineRef.current?.setGraphicsQuality(quality);
    try {
      window.localStorage.setItem('tuktuk_gfx_quality', quality);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleLanguageChange = useCallback((nextLang: AppLanguage) => {
    setLanguage(nextLang);
    saveLanguagePreference(nextLang);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPhase('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    void flushPendingCoins();
    revertUnconfirmedPaintPreview();
    setShowSettings(false);
    setShowLeaderboard(false);
    setShowFlagPicker(false);
    setShowMultiplayerModal(false);
    localMpPassengersRef.current = [];
    if (mpRoomRef.current) {
      mp.leaveRoom();
      mpLastStageKeyRef.current = null;
    }
    engineRef.current?.returnToTitle();
  }, [flushPendingCoins, mp.leaveRoom, revertUnconfirmedPaintPreview]);

  const handleOpenMultiplayer = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setShowSettings(false);
    setShowLeaderboard(false);
    setShowFlagPicker(false);
    setShowMultiplayerModal(true);
    mp.connect();
    mp.refreshRooms();
  }, [mp.connect, mp.refreshRooms]);

  const handleCloseMultiplayer = useCallback(() => {
    void flushPendingCoins();
    setShowMultiplayerModal(false);
    localMpPassengersRef.current = [];
    if (mpRoomRef.current) {
      mp.leaveRoom();
      mpLastStageKeyRef.current = null;
      engineRef.current?.returnToTitle();
    }
  }, [flushPendingCoins, mp.leaveRoom]);

  const handleMpPlayerNameChange = useCallback(
    (name: string) => {
      setMpPlayerName(name);
      try {
        window.localStorage.setItem('tuktuk_mp_name', name);
      } catch {
        // ignore storage errors
      }
      if (mpRoomRef.current) {
        mp.updateProfile(name.trim() || 'TukTukRacer', selectedCountryCode);
      }
    },
    [mp.updateProfile, selectedCountryCode]
  );

  const handleMultiplayerFinishCrash = useCallback(() => {
    const room = mpRoomRef.current;
    if (!room || !runSummary) return;
    if (Array.isArray(runSummary.mountedPassengers)) {
      localMpPassengersRef.current = runSummary.mountedPassengers;
    }
    mp.sendStageFinished({
      stageIndex: room.currentStageIndex,
      stageScore: runSummary.score,
      stageTime: runSummary.elapsedTime,
      crashed: true,
      mountedPassengers: runSummary.mountedPassengers ?? localMpPassengersRef.current,
    });
  }, [mp.sendStageFinished, runSummary]);

  // Connect WS immediately when URL carries ?room=CODE invite
  useEffect(() => {
    if (showMultiplayerModal) {
      mp.connect();
    }
  }, [showMultiplayerModal, mp.connect]);

  // Synchronize Multiplayer Room Lifecycle & Remote 3D Tuk-Tuks with Three.js Engine
  useEffect(() => {
    const room = mp.roomState;
    const engine = engineRef.current;
    if (!room || !engine) {
      localMpPassengersRef.current = [];
      if (mpCelebrationKeyRef.current !== null) {
        mpCelebrationKeyRef.current = null;
        engine?.stopMultiplayerWinnerCelebration();
      }
      if (mpLastStageKeyRef.current !== null) {
        mpLastStageKeyRef.current = null;
        engine?.returnToTitle();
      }
      return;
    }

    if (room.phase === 'waiting') {
      localMpPassengersRef.current = [];
      if (mpCelebrationKeyRef.current !== null) {
        mpCelebrationKeyRef.current = null;
        engine.stopMultiplayerWinnerCelebration();
      }
      if (mpLastStageKeyRef.current !== null) {
        mpLastStageKeyRef.current = null;
        engine.returnToTitle();
      }
      return;
    }

    if (room.phase === 'tournament_over') {
      const champion = sortMultiplayerStandings(room.racers)[0];
      const celebKey = `${room.roomId}:over:${champion?.id ?? ''}`;
      if (champion && mpCelebrationKeyRef.current !== celebKey) {
        mpCelebrationKeyRef.current = celebKey;
        engine.startMultiplayerWinnerCelebration({
          racerId: champion.id,
          isLocal: champion.id === mp.youId,
          name: champion.name,
          colorHex: champion.colorHex,
          countryCode: champion.countryCode,
          mountedPassengers: champion.mountedPassengers,
        });
      }
      return;
    }

    if (mpCelebrationKeyRef.current !== null) {
      mpCelebrationKeyRef.current = null;
      engine.stopMultiplayerWinnerCelebration();
    }

    const ordered = sortLiveRacePositions(room.racers);
    const rankMap = new Map<string, number>();
    ordered.forEach((r, idx) => rankMap.set(r.id, idx + 1));

    const localRacer = room.racers.find((r) => r.id === mp.youId) ?? null;
    const stageKey = `${room.roomId}:${room.currentStageIndex}`;

    if ((room.phase === 'countdown' || room.phase === 'racing') && mpLastStageKeyRef.current !== stageKey) {
      mpLastStageKeyRef.current = stageKey;
      setSaveStatus('idle');
      setSaveError(null);
      setRunSummary(null);
      setShowSettings(false);
      setShowLeaderboard(false);
      setShowFlagPicker(false);

      const initialPassengers: AnimalKind[] =
        room.currentStageIndex === 0
          ? []
          : localRacer?.mountedPassengers?.length
            ? [...localRacer.mountedPassengers]
            : [...localMpPassengersRef.current];
      localMpPassengersRef.current = initialPassengers;

      const stageNum = room.selectedStages[room.currentStageIndex] ?? 1;
      engine.setCountryFlag(localRacer?.countryCode || selectedCountryCode);
      engine.setEquippedLoadout(itemIdsToLoadout(garageProfileRef.current.equippedItems));
      engine.startMultiplayerStage({
        stage: stageNum,
        carryScore: 0,
        carryCoins: 0,
        initialLaneOffset: getStartingGridLaneOffset(localRacer?.slotIndex ?? 0),
        skipCountdown: room.phase === 'racing',
        playerName: localRacer?.name || mpPlayerName || 'You',
        countryCode: localRacer?.countryCode || selectedCountryCode,
        accentColorHex: localRacer?.colorHex ?? 0x1e66ff,
        bombCount: garageProfileRef.current.bombCount,
        immortalMode: room.immortalMode,
        initialMountedPassengers: initialPassengers,
      });
    } else if (room.phase === 'racing' && enginePhaseRef.current === 'countdown') {
      engine.setPhase('playing');
    }

    if (localRacer) {
      engine.setLocalRacerBadge(localRacer.name, {
        countryCode: localRacer.countryCode,
        accentHex: localRacer.colorHex,
        rank: rankMap.get(localRacer.id),
      });
    }

    const remotes = room.racers
      .filter((r) => r.id !== mp.youId)
      .map((r) => ({
        id: r.id,
        name: r.name,
        isBot: r.isBot,
        countryCode: r.countryCode,
        colorHex: r.colorHex,
        slotIndex: r.slotIndex,
        stageZ: r.stageZ,
        laneOffset: r.laneOffset,
        yawAngle: r.yawAngle,
        rollAngle: r.rollAngle,
        speed: r.speed,
        isDrifting: r.isDrifting,
        boostActive: r.boostActive,
        stageFinished: r.stageFinished,
        stageCrashed: r.stageCrashed,
        liveRank: rankMap.get(r.id) ?? 1,
        mountedPassengers: r.mountedPassengers,
      }));
    engine.syncRemoteRacers(remotes);
  }, [mp.roomState, mp.youId, selectedCountryCode, mpPlayerName]);

  const localMpRacerFinished = Boolean(
    mp.roomState?.racers.find((r) => r.id === mp.youId)?.stageFinished
  );
  const multiplayerScreenKey = useMemo(() => {
    if (mp.roomState) {
      if (mp.roomState.phase === 'tournament_over') return 'champion';
      if (
        mp.roomState.phase === 'stage_results' ||
        (mp.roomState.phase === 'racing' && localMpRacerFinished)
      ) {
        return 'standings';
      }
      if (mp.roomState.phase === 'waiting') return 'lobby';
      return 'none';
    }
    return showMultiplayerModal ? 'browser' : 'none';
  }, [mp.roomState, localMpRacerFinished, showMultiplayerModal]);
  const isMultiplayerOverlayOpen = multiplayerScreenKey !== 'none';

  useGamepadNavigation({
    phase,
    showLeaderboard,
    showSettings,
    showFlagPicker,
    isMultiplayerOverlayOpen,
    multiplayerScreenKey,
    onCloseLeaderboard: () => setShowLeaderboard(false),
    onCloseSettings: () => setShowSettings(false),
    onCloseFlagPicker: () => setShowFlagPicker(false),
    onCloseMultiplayer: handleCloseMultiplayer,
    onLeaveMultiplayerRoom: handleCloseMultiplayer,
    onBackFromGarage: handleOpenFlagPicker,
    onResume: handleResume,
  });

  const handleSignInGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogleAccount();
      if (runSummary && (phase === 'gameover' || phase === 'stage_clear')) {
        void handleSaveRun(signedInUser, runSummary);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  }, [runSummary, phase, handleSaveRun]);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setSavedNickname(null);
    setNicknameStatus('idle');
    setNicknameMessage(null);
  }, []);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handlePointerSteer = useCallback((steer: number | null) => {
    engineRef.current?.setPointerSteer(steer);
  }, []);

  const mergedLeaderboard = useMemo(() => {
    const combined = [...liveLeaderboard];
    for (const seed of SEED_LEADERBOARD) {
      if (combined.length < 5 && !combined.some((r) => r.uid === seed.uid)) {
        combined.push(seed);
      }
    }
    return combined.sort((a, b) => b.score - a.score).slice(0, 20);
  }, [liveLeaderboard]);

  const activePlayerDisplay = savedNickname || user?.displayName || null;

  const multiplayerHudInfo: MultiplayerHudInfo | null = useMemo(() => {
    if (!mp.roomState) return null;
    return {
      roomCode: mp.roomState.code,
      currentStageIndex: mp.roomState.currentStageIndex,
      totalStages: MULTIPLAYER_STAGES_COUNT,
      immortalMode: mp.roomState.immortalMode,
      youId: mp.youId,
      racers: mp.roomState.racers,
    };
  }, [mp.roomState, mp.youId]);

  return (
    <main ref={mainRef} className="relative h-dvh w-screen overflow-hidden bg-[#3ba8f7]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} data-testid="rally-canvas-mount" className="h-full w-full" />

      {fullscreenNotice && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
          <div
            className="rounded-xl px-4 py-2 text-center text-xs font-semibold text-amber-200 shadow-xl"
            style={{
              background: 'rgba(12, 21, 38, 0.94)',
              border: '1.5px solid rgba(251, 191, 36, 0.85)',
            }}
          >
            {fullscreenNotice}
          </div>
        </div>
      )}

      {/* Live Countdown & Playing HUD */}
      {(phase === 'countdown' || phase === 'playing' || phase === 'paused') && (
        <RallyHud
          hud={hud}
          language={language}
          walletCoins={garageProfile.coins}
          isFullscreen={isFullscreen}
          showTouchControls={showTouchControls}
          playerName={mp.roomState ? mpPlayerName : activePlayerDisplay}
          countryCode={selectedCountryCode}
          multiplayerHud={multiplayerHudInfo}
          onToggleFullscreen={handleToggleFullscreen}
          onPause={handlePause}
          onRestart={handleStartImmediate}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onTouchInput={handleTouchInput}
          onTriggerSiren={() => engineRef.current?.triggerSiren()}
          onTriggerBomb={() => engineRef.current?.triggerBomb()}
          onTriggerSlowMo={() => engineRef.current?.triggerSlowMo()}
          onTriggerNitro={() => engineRef.current?.triggerNitro()}
          onPointerSteer={handlePointerSteer}
          onToggleCameraView={() => engineRef.current?.toggleCameraView()}
        />
      )}

      {/* Left-Docked Tuk-Tuk Garage Screen (360° Orbit Tuk-Tuk Showcase on Right) */}
      {phase === 'garage' && !showLeaderboard && !showSettings && !showFlagPicker && (
        <GarageModal
          language={language}
          profile={garageProfile}
          draftPaint={draftPaintConfig}
          countryCode={selectedCountryCode}
          garageError={garageError}
          busyItemId={busyGarageItemId}
          buyingBomb={buyingBomb}
          applyingPaint={applyingPaint}
          onRotateCamera={handleRotateGarageCamera}
          onResetCamera={handleResetGarageCamera}
          onBuyItem={(id) => void handleBuyGarageItem(id)}
          onBuyBomb={() => void handleBuyBomb()}
          onToggleEquipItem={(id) => void handleToggleEquipGarageItem(id)}
          onCycleDollEquip={() => void handleCycleDollEquip()}
          onPreviewPaintChange={handlePreviewPaintChange}
          onResetPaintPreview={handleResetPaintPreview}
          onConfirmPaintPurchase={() => void handleConfirmPaintPurchase()}
          onStartRace={handleStartImmediate}
          onBackToFlags={handleOpenFlagPicker}
        />
      )}

      {/* Multiplayer Browser, Room Waiting Lobby, Stage Standings & 4-Stage Podium */}
      <MultiplayerModal
        language={language}
        open={showMultiplayerModal}
        connected={mp.connected}
        connecting={mp.connecting}
        youId={mp.youId}
        user={user}
        authLoading={authLoading}
        authError={authError}
        publicRooms={mp.publicRooms}
        roomState={mp.roomState}
        errorMessage={mp.errorMessage}
        playerName={mpPlayerName}
        countryCode={selectedCountryCode}
        initialRoomCode={initialRoomCode}
        onPlayerNameChange={handleMpPlayerNameChange}
        onSignInGoogle={() => void handleSignInGoogle()}
        onClose={handleCloseMultiplayer}
        onRefreshRooms={mp.refreshRooms}
        onCreateRoom={mp.createRoom}
        onJoinRoom={mp.joinRoom}
        onLeaveRoom={handleCloseMultiplayer}
        onToggleReady={() => mp.toggleReady()}
        onAddBot={mp.addBot}
        onFillBots={mp.fillBots}
        onRemoveBot={mp.removeBot}
        onUpdateStages={mp.updateStages}
        onUpdateImmortalMode={mp.updateImmortalMode}
        onStartMatch={mp.startMatch}
        onNextStage={mp.nextStage}
        onRestartTournament={mp.restartTournament}
        onClearError={mp.clearError}
      />

      {/* Title, Flag Picker, Settings, Pause, Stage Clear, Game Over, Leaderboard Modals */}
      <GameModals
        language={language}
        onLanguageChange={handleLanguageChange}
        phase={phase}
        user={user}
        authLoading={authLoading}
        authError={authError}
        nicknameInput={nicknameInput}
        savedNickname={savedNickname}
        nicknameStatus={nicknameStatus}
        nicknameMessage={nicknameMessage}
        runSummary={runSummary}
        saveStatus={saveStatus}
        saveError={saveError}
        showLeaderboard={showLeaderboard}
        showSettings={showSettings}
        showFlagPicker={showFlagPicker}
        selectedCountryCode={selectedCountryCode}
        leaderboard={mergedLeaderboard}
        leaderboardLoading={leaderboardLoading}
        isPortraitMobile={isPortraitMobile}
        isFullscreen={isFullscreen}
        muted={muted}
        musicMuted={musicMuted}
        musicVolume={musicVolume}
        sfxVolume={sfxVolume}
        showTouchControls={showTouchControls}
        graphicsQuality={graphicsQuality}
        walletCoins={garageProfile.coins}
        isMultiplayerActive={Boolean(mp.roomState)}
        showMultiplayerModal={showMultiplayerModal}
        onNicknameInputChange={setNicknameInput}
        onSaveNickname={() => void handleSaveNickname()}
        onStart={handleOpenFlagPicker}
        onOpenMultiplayer={handleOpenMultiplayer}
        onMultiplayerFinishCrash={handleMultiplayerFinishCrash}
        onOpenGarage={handleOpenGarage}
        onSelectCountryCode={handleSelectCountryCode}
        onCloseFlagPicker={() => setShowFlagPicker(false)}
        onConfirmFlagStart={handleOpenGarage}
        onRestartRun={handleStartImmediate}
        onNextStage={handleNextStage}
        onResume={handleResume}
        onReturnTitle={handleReturnTitle}
        onOpenLeaderboard={() => {
          setShowLeaderboard(true);
          void loadLeaderboard();
        }}
        onCloseLeaderboard={() => setShowLeaderboard(false)}
        onOpenSettings={() => setShowSettings(true)}
        onCloseSettings={() => setShowSettings(false)}
        onToggleMute={handleToggleMute}
        onToggleMusicMute={handleToggleMusicMute}
        onMusicVolumeChange={handleMusicVolumeChange}
        onSfxVolumeChange={handleSfxVolumeChange}
        onToggleTouchControls={() => setShowTouchControls((v) => !v)}
        onGraphicsQualityChange={handleGraphicsQualityChange}
        onToggleFullscreen={handleToggleFullscreen}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSaveScore={() => {
          if (user && runSummary) {
            void handleSaveRun(user, runSummary);
          }
        }}
        onReviveWithAmulet={handleReviveWithAmulet}
      />

      <OfflineIndicator language={language} />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RallyApp />
    </ErrorBoundary>
  );
}

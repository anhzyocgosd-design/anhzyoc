import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { AnimalKind, StageNumber } from '../game/types';
import type {
  MultiplayerRoomState,
  MultiplayerRoomSummary,
  RoomVisibility,
} from '../game/multiplayerTypes';
import type { MultiplayerTelemetryPayload } from '../game/worldBuilder';
import {
  addBotsInFirestore,
  buildPublicRoomState,
  createInitialBotSimState,
  createMpRoomInFirestore,
  fetchPublicMpRoomsOnce,
  finishHumanStageInFirestore,
  joinMpRoomInFirestore,
  leaveMpRoomInFirestore,
  removeBotInFirestore,
  restartMpTournamentInFirestore,
  sendMpHeartbeatInFirestore,
  startMpMatchInFirestore,
  startNextMpStageInFirestore,
  stepBotSimState,
  subscribeMpRoom,
  subscribePublicMpRooms,
  syncBotsAndStageCompletionInFirestore,
  toggleMpReadyInFirestore,
  transitionMpCountdownToRacingInFirestore,
  updateHumanTelemetryInFirestore,
  updateMpImmortalModeInFirestore,
  updateMpProfileInFirestore,
  updateMpStagesInFirestore,
  type BotSimState,
  type FirestoreRacerDoc,
  type FirestoreRoomDoc,
} from './firestoreMultiplayer';

export interface UseMultiplayerClientResult {
  connected: boolean;
  connecting: boolean;
  clientId: string | null;
  youId: string | null;
  publicRooms: MultiplayerRoomSummary[];
  roomState: MultiplayerRoomState | null;
  errorMessage: string | null;
  clearError: () => void;
  connect: () => void;
  disconnect: () => void;
  refreshRooms: () => void;
  createRoom: (opts: {
    roomName: string;
    visibility: RoomVisibility;
    playerName: string;
    countryCode: string;
    selectedStages: StageNumber[];
    immortalMode?: boolean;
  }) => void;
  joinRoom: (opts: {
    roomId?: string;
    code?: string;
    playerName: string;
    countryCode: string;
  }) => void;
  leaveRoom: () => void;
  updateProfile: (playerName: string, countryCode: string) => void;
  toggleReady: (ready?: boolean) => void;
  addBot: () => void;
  fillBots: () => void;
  removeBot: (botId?: string) => void;
  updateStages: (selectedStages: StageNumber[]) => void;
  updateImmortalMode: (immortalMode: boolean) => void;
  startMatch: () => void;
  sendTelemetry: (payload: MultiplayerTelemetryPayload & { stageIndex: number }) => void;
  sendStageFinished: (payload: {
    stageIndex: number;
    stageScore: number;
    stageTime: number;
    crashed: boolean;
    mountedPassengers?: AnimalKind[];
  }) => void;
  nextStage: () => void;
  restartTournament: () => void;
}

export function useMultiplayerClient(user: User | null): UseMultiplayerClientResult {
  const [mpActive, setMpActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [publicRooms, setPublicRooms] = useState<MultiplayerRoomSummary[]>([]);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [roomDoc, setRoomDoc] = useState<FirestoreRoomDoc | null>(null);
  const [racers, setRacers] = useState<FirestoreRacerDoc[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [countdownTick, setCountdownTick] = useState(0);

  const userRef = useRef<User | null>(user);
  const activeRoomCodeRef = useRef<string | null>(activeRoomCode);
  const roomDocRef = useRef<FirestoreRoomDoc | null>(roomDoc);
  const racersRef = useRef<FirestoreRacerDoc[]>(racers);
  const manualLeaveRef = useRef(false);
  const lastTelemetrySentAtRef = useRef(0);
  const botSimsRef = useRef<Map<string, BotSimState>>(new Map());
  const botSimStageKeyRef = useRef<string | null>(null);
  const stageFinalizedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    activeRoomCodeRef.current = activeRoomCode;
  }, [activeRoomCode]);
  useEffect(() => {
    roomDocRef.current = roomDoc;
  }, [roomDoc]);
  useEffect(() => {
    racersRef.current = racers;
  }, [racers]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const connect = useCallback(() => {
    setMpActive(true);
  }, []);

  const disconnect = useCallback(() => {
    setMpActive(false);
    setActiveRoomCode(null);
    setRoomDoc(null);
    setRacers([]);
  }, []);

  // Subscribe to global public rooms in Firestore whenever Multiplayer modal is active or user is signed in
  useEffect(() => {
    if (!mpActive && !user) return;
    setConnecting(true);
    let firstSnapshot = true;
    let unsub: (() => void) | null = null;
    try {
      unsub = subscribePublicMpRooms(
        (rooms) => {
          setPublicRooms(rooms);
          if (firstSnapshot) {
            firstSnapshot = false;
            setConnecting(false);
          }
        },
        () => {
          setConnecting(false);
        }
      );
    } catch {
      setConnecting(false);
    }
    return () => {
      unsub?.();
      setConnecting(false);
    };
  }, [mpActive, user]);

  // Subscribe to the active joined room & its racers subcollection
  useEffect(() => {
    if (!activeRoomCode) {
      setRoomDoc(null);
      setRacers([]);
      return;
    }

    manualLeaveRef.current = false;
    const unsub = subscribeMpRoom(
      activeRoomCode,
      (nextRoom) => {
        if (!nextRoom) {
          setRoomDoc(null);
          setRacers([]);
          setActiveRoomCode(null);
          if (!manualLeaveRef.current) {
            setErrorMessage('The race room was closed.');
          }
          return;
        }
        setRoomDoc(nextRoom);
      },
      (nextRacers) => {
        setRacers(nextRacers);
      },
      (err) => {
        const msg = err instanceof Error ? err.message : 'Unable to connect to the race room.';
        setErrorMessage(msg);
      }
    );
    return unsub;
  }, [activeRoomCode]);

  // Countdown UI 250ms tick & Host countdown->racing transition
  useEffect(() => {
    if (!roomDoc || roomDoc.phase !== 'countdown' || roomDoc.countdownEndsAt <= 0) {
      return;
    }
    const tickId = window.setInterval(() => {
      setCountdownTick((t) => t + 1);
    }, 250);

    let transitionTimer: number | null = null;
    if (user && roomDoc.hostId === user.uid) {
      const delay = Math.max(0, roomDoc.countdownEndsAt - Date.now());
      transitionTimer = window.setTimeout(() => {
        void transitionMpCountdownToRacingInFirestore(roomDoc.code, roomDoc.countdownEndsAt);
      }, delay);
    }

    return () => {
      window.clearInterval(tickId);
      if (transitionTimer !== null) {
        window.clearTimeout(transitionTimer);
      }
    };
  }, [roomDoc?.code, roomDoc?.phase, roomDoc?.countdownEndsAt, roomDoc?.hostId, user]);

  // Host 20s heartbeat to keep the room alive in Public Rooms browser
  useEffect(() => {
    if (!roomDoc || !user || roomDoc.hostId !== user.uid) return;
    const hb = window.setInterval(() => {
      void sendMpHeartbeatInFirestore(roomDoc.code);
    }, 20_000);
    return () => window.clearInterval(hb);
  }, [roomDoc?.code, roomDoc?.hostId, user]);

  // Host bot simulation & authoritative stage completion check
  useEffect(() => {
    if (!roomDoc || !user || roomDoc.hostId !== user.uid || roomDoc.phase !== 'racing') {
      return;
    }

    const stageKey = `${roomDoc.code}:${roomDoc.currentStageIndex}`;
    if (botSimStageKeyRef.current !== stageKey) {
      botSimStageKeyRef.current = stageKey;
      botSimsRef.current.clear();
      const stageNum = roomDoc.selectedStages[roomDoc.currentStageIndex] ?? 1;
      for (const r of racersRef.current) {
        if (r.isBot) {
          botSimsRef.current.set(
            r.id,
            createInitialBotSimState(stageNum, r.slotIndex, r.mountedPassengers)
          );
        }
      }
    }

    let lastStepMs = Date.now();
    const stepTimer = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.15, Math.max(0.02, (now - lastStepMs) / 1000));
      lastStepMs = now;
      const rDoc = roomDocRef.current;
      if (!rDoc || rDoc.phase !== 'racing') return;
      const raceElapsed =
        rDoc.stageStartedAt > 0 ? Math.max(0, (now - rDoc.stageStartedAt) / 1000) : 0;

      for (const r of racersRef.current) {
        if (!r.isBot || r.stageFinished) continue;
        let sim = botSimsRef.current.get(r.id);
        if (!sim) {
          const stNum = rDoc.selectedStages[rDoc.currentStageIndex] ?? 1;
          sim = createInitialBotSimState(stNum, r.slotIndex, r.mountedPassengers);
          botSimsRef.current.set(r.id, sim);
        }
        stepBotSimState(sim, raceElapsed, dt);
      }
    }, 80);

    const syncTimer = window.setInterval(() => {
      const rDoc = roomDocRef.current;
      if (!rDoc || rDoc.phase !== 'racing') return;
      void syncBotsAndStageCompletionInFirestore(
        rDoc,
        racersRef.current,
        botSimsRef.current,
        false
      );
    }, 1200);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(syncTimer);
    };
  }, [roomDoc?.code, roomDoc?.hostId, roomDoc?.phase, roomDoc?.currentStageIndex, user]);

  // Host detects when all connected humans finish a stage and finalizes bots + advances phase
  useEffect(() => {
    if (!roomDoc || !user || roomDoc.hostId !== user.uid || roomDoc.phase !== 'racing') return;
    const humans = racers.filter((r) => !r.isBot && r.connected);
    if (humans.length === 0) return;
    const allHumansDone = humans.every((h) => h.stageFinished);
    if (!allHumansDone) return;

    const stageKey = `${roomDoc.code}:${roomDoc.currentStageIndex}`;
    if (stageFinalizedKeyRef.current === stageKey) return;
    stageFinalizedKeyRef.current = stageKey;

    void syncBotsAndStageCompletionInFirestore(roomDoc, racers, botSimsRef.current, true);
  }, [roomDoc, racers, user]);

  const roomState: MultiplayerRoomState | null = useMemo(() => {
    if (!roomDoc) return null;
    void countdownTick;
    return buildPublicRoomState(roomDoc, racers);
  }, [roomDoc, racers, countdownTick]);

  const refreshRooms = useCallback(() => {
    setConnecting(true);
    void fetchPublicMpRoomsOnce()
      .then((rooms) => {
        setPublicRooms(rooms);
      })
      .catch(() => {})
      .finally(() => {
        setConnecting(false);
      });
  }, []);

  const createRoom = useCallback(
    (opts: {
      roomName: string;
      visibility: RoomVisibility;
      playerName: string;
      countryCode: string;
      selectedStages: StageNumber[];
      immortalMode?: boolean;
    }) => {
      const activeUser = userRef.current;
      if (!activeUser || !activeUser.emailVerified) {
        setErrorMessage('Please sign in with Google before creating an online room.');
        return;
      }
      setErrorMessage(null);
      setConnecting(true);
      void createMpRoomInFirestore(activeUser, opts)
        .then((code) => {
          setActiveRoomCode(code);
        })
        .catch((err) => {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to create room.');
        })
        .finally(() => {
          setConnecting(false);
        });
    },
    []
  );

  const joinRoom = useCallback(
    (opts: { roomId?: string; code?: string; playerName: string; countryCode: string }) => {
      const activeUser = userRef.current;
      if (!activeUser || !activeUser.emailVerified) {
        setErrorMessage('Please sign in with Google before joining a room.');
        return;
      }
      const codeOrId = opts.code || opts.roomId || '';
      setErrorMessage(null);
      setConnecting(true);
      void joinMpRoomInFirestore(activeUser, {
        codeOrRoomId: codeOrId,
        playerName: opts.playerName,
        countryCode: opts.countryCode,
      })
        .then((code) => {
          setActiveRoomCode(code);
        })
        .catch((err) => {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to join room.');
        })
        .finally(() => {
          setConnecting(false);
        });
    },
    []
  );

  const leaveRoom = useCallback(() => {
    const activeUser = userRef.current;
    const code = activeRoomCodeRef.current;
    manualLeaveRef.current = true;
    setErrorMessage(null);
    setActiveRoomCode(null);
    setRoomDoc(null);
    setRacers([]);
    if (activeUser && code) {
      void leaveMpRoomInFirestore(activeUser, code);
    }
  }, []);

  const updateProfile = useCallback((playerName: string, countryCode: string) => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc) return;
    void updateMpProfileInFirestore(
      activeUser,
      rDoc.code,
      playerName,
      countryCode,
      rDoc.hostId === activeUser.uid
    ).catch(() => {});
  }, []);

  const toggleReady = useCallback((ready?: boolean) => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.phase !== 'waiting') return;
    const me = racersRef.current.find((r) => r.id === activeUser.uid);
    const nextReady = typeof ready === 'boolean' ? ready : !(me?.ready ?? false);
    void toggleMpReadyInFirestore(activeUser, rDoc.code, nextReady).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update ready status.');
    });
  }, []);

  const addBot = useCallback(() => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    setErrorMessage(null);
    void addBotsInFirestore(activeUser, rDoc.code, racersRef.current, 1).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add bot.');
    });
  }, []);

  const fillBots = useCallback(() => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    setErrorMessage(null);
    void addBotsInFirestore(activeUser, rDoc.code, racersRef.current, 8).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to fill bots.');
    });
  }, []);

  const removeBot = useCallback((botId?: string) => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    setErrorMessage(null);
    void removeBotInFirestore(rDoc.code, racersRef.current, botId).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove bot.');
    });
  }, []);

  const updateStages = useCallback((selectedStages: StageNumber[]) => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    void updateMpStagesInFirestore(rDoc.code, selectedStages).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update stages.');
    });
  }, []);

  const updateImmortalMode = useCallback((immortalMode: boolean) => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    void updateMpImmortalModeInFirestore(rDoc.code, immortalMode).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update immortal mode.');
    });
  }, []);

  const startMatch = useCallback(() => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'waiting') return;
    setErrorMessage(null);
    stageFinalizedKeyRef.current = null;
    void startMpMatchInFirestore(rDoc.code, racersRef.current).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start race.');
    });
  }, []);

  const sendTelemetry = useCallback(
    (payload: MultiplayerTelemetryPayload & { stageIndex: number }) => {
      const activeUser = userRef.current;
      const rDoc = roomDocRef.current;
      if (!activeUser || !rDoc || rDoc.phase !== 'racing') return;
      if (payload.stageIndex !== rDoc.currentStageIndex) return;
      const now = Date.now();
      if (now - lastTelemetrySentAtRef.current < 1000) return;
      const me = racersRef.current.find((r) => r.id === activeUser.uid);
      if (!me || me.stageFinished) return;
      lastTelemetrySentAtRef.current = now;
      void updateHumanTelemetryInFirestore(activeUser, rDoc.code, me, payload);
    },
    []
  );

  const sendStageFinished = useCallback(
    (payload: {
      stageIndex: number;
      stageScore: number;
      stageTime: number;
      crashed: boolean;
      mountedPassengers?: AnimalKind[];
    }) => {
      const activeUser = userRef.current;
      const rDoc = roomDocRef.current;
      if (!activeUser || !rDoc) return;
      const me = racersRef.current.find((r) => r.id === activeUser.uid);
      if (!me || me.stageFinished) return;
      void finishHumanStageInFirestore(activeUser, rDoc, me, payload).catch((err) => {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to save stage results.');
      });
    },
    []
  );

  const nextStage = useCallback(() => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid || rDoc.phase !== 'stage_results') {
      return;
    }
    setErrorMessage(null);
    stageFinalizedKeyRef.current = null;
    void startNextMpStageInFirestore(
      rDoc.code,
      rDoc.currentStageIndex + 1,
      racersRef.current
    ).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start next stage.');
    });
  }, []);

  const restartTournament = useCallback(() => {
    const activeUser = userRef.current;
    const rDoc = roomDocRef.current;
    if (!activeUser || !rDoc || rDoc.hostId !== activeUser.uid) return;
    setErrorMessage(null);
    stageFinalizedKeyRef.current = null;
    void restartMpTournamentInFirestore(rDoc.code, racersRef.current).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to restart tournament.');
    });
  }, []);

  const connected = true;
  const uid = user?.uid ?? null;

  return {
    connected,
    connecting,
    clientId: uid,
    youId: uid,
    publicRooms,
    roomState,
    errorMessage,
    clearError,
    connect,
    disconnect,
    refreshRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    updateProfile,
    toggleReady,
    addBot,
    fillBots,
    removeBot,
    updateStages,
    updateImmortalMode,
    startMatch,
    sendTelemetry,
    sendStageFinished,
    nextStage,
    restartTournament,
  };
}

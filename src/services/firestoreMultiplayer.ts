import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  MAX_MOUNTED_PASSENGERS,
  MAX_ROOM_RACERS,
  MULTIPLAYER_DNF_TIME_PENALTY_SEC,
  MULTIPLAYER_FINISH_BONUS,
  MULTIPLAYER_STAGES_COUNT,
  RACER_COLOR_PALETTE,
  generateBotProfile,
  generateRoomCode,
  getStartingGridLaneOffset,
  pickStageObstaclePassenger,
  sanitizeCountryCode,
  sanitizeDisplayName,
  sanitizeMountedPassengers,
  sanitizeSelectedStages,
  type MultiplayerRacerSlot,
  type MultiplayerRoomState,
  type MultiplayerRoomSummary,
  type RoomPhase,
  type RoomVisibility,
  type StageResultEntry,
} from '../game/multiplayerTypes';
import { STAGE_TARGET_METERS, type AnimalKind, type StageNumber } from '../game/types';
import { OperationType, db, handleFirestoreError } from './firebase';

const MP_ROOMS_COLLECTION = 'mp_rooms';
const STALE_ROOM_TTL_MS = 3 * 60 * 1000;

export interface FirestoreRoomDoc {
  roomId: string;
  code: string;
  name: string;
  visibility: RoomVisibility;
  hostId: string;
  hostName: string;
  phase: RoomPhase;
  selectedStages: [StageNumber, StageNumber, StageNumber, StageNumber];
  currentStageIndex: number;
  countdownEndsAt: number;
  stageStartedAt: number;
  playerCount: number;
  humanCount: number;
  botCount: number;
  lastHeartbeatAt: number;
  immortalMode: boolean;
}

export interface FirestoreRacerDoc extends MultiplayerRacerSlot {
  ownerUid: string;
}

function clampStageInt(n: number): number {
  return Math.max(0, Math.min(10_000_000, Math.round(Number(n) || 0)));
}

function normalizeRoomDoc(raw: Record<string, unknown>, fallbackId: string): FirestoreRoomDoc {
  const code = String(raw.code || raw.roomId || fallbackId).toUpperCase();
  const phaseRaw = String(raw.phase || 'waiting');
  const phase: RoomPhase =
    phaseRaw === 'countdown' ||
    phaseRaw === 'racing' ||
    phaseRaw === 'stage_results' ||
    phaseRaw === 'tournament_over'
      ? phaseRaw
      : 'waiting';
  const vis: RoomVisibility = raw.visibility === 'private' ? 'private' : 'public';
  const selectedStages = sanitizeSelectedStages(raw.selectedStages as number[] | undefined);
  return {
    roomId: code,
    code,
    name: String(raw.name || 'Tuk-Tuk Rally').slice(0, 40),
    visibility: vis,
    hostId: String(raw.hostId || ''),
    hostName: String(raw.hostName || 'Host').slice(0, 32),
    phase,
    selectedStages,
    currentStageIndex: Math.max(0, Math.min(3, Math.floor(Number(raw.currentStageIndex || 0)))),
    countdownEndsAt: Number(raw.countdownEndsAt || 0),
    stageStartedAt: Number(raw.stageStartedAt || 0),
    playerCount: Math.max(0, Math.min(MAX_ROOM_RACERS, Math.floor(Number(raw.playerCount || 0)))),
    humanCount: Math.max(0, Math.min(MAX_ROOM_RACERS, Math.floor(Number(raw.humanCount || 0)))),
    botCount: Math.max(0, Math.min(MAX_ROOM_RACERS - 1, Math.floor(Number(raw.botCount || 0)))),
    lastHeartbeatAt: Number(raw.lastHeartbeatAt || 0),
    immortalMode: Boolean(raw.immortalMode),
  };
}

function normalizeRacerDoc(raw: Record<string, unknown>, fallbackId: string): FirestoreRacerDoc {
  const stageResultsRaw = Array.isArray(raw.stageResults) ? raw.stageResults : [];
  const stageResults: StageResultEntry[] = stageResultsRaw.slice(0, 4).map((entry) => {
    const e = (entry || {}) as Record<string, unknown>;
    const st = Number(e.stage || 1);
    return {
      stageIndex: Math.max(0, Math.min(3, Math.floor(Number(e.stageIndex || 0)))),
      stage: (st >= 1 && st <= 8 ? st : 1) as StageNumber,
      score: Math.max(0, Math.round(Number(e.score || 0))),
      time: Math.max(0, Number(e.time || 0)),
      crashed: Boolean(e.crashed),
      ...(typeof e.rank === 'number' && Number.isFinite(e.rank)
        ? { rank: Math.max(1, Math.min(8, Math.round(e.rank))) }
        : {}),
    };
  });

  return {
    id: String(raw.id || fallbackId),
    ownerUid: String(raw.ownerUid || ''),
    name: String(raw.name || 'Racer').slice(0, 32),
    isBot: Boolean(raw.isBot),
    isHost: Boolean(raw.isHost),
    ready: Boolean(raw.ready),
    countryCode: sanitizeCountryCode(String(raw.countryCode || 'th')),
    colorHex: Math.max(0, Math.min(0xffffff, Math.round(Number(raw.colorHex ?? RACER_COLOR_PALETTE[0])))),
    slotIndex: Math.max(0, Math.min(7, Math.floor(Number(raw.slotIndex || 0)))),
    connected: raw.connected !== false,
    joinedAt: Number(raw.joinedAt || Date.now()),
    stageZ: Math.max(0, Math.min(STAGE_TARGET_METERS, Number(raw.stageZ || 0))),
    laneOffset: Math.max(-15, Math.min(15, Number(raw.laneOffset || 0))),
    yawAngle: Math.max(-3.2, Math.min(3.2, Number(raw.yawAngle || 0))),
    rollAngle: Math.max(-3.2, Math.min(3.2, Number(raw.rollAngle || 0))),
    speed: Math.max(0, Math.min(120, Number(raw.speed || 0))),
    isDrifting: Boolean(raw.isDrifting),
    boostActive: Boolean(raw.boostActive),
    stageScore: clampStageInt(Number(raw.stageScore || 0)),
    stageTime: Math.max(0, Number(raw.stageTime || 0)),
    stageFinished: Boolean(raw.stageFinished),
    stageCrashed: Boolean(raw.stageCrashed),
    carriedScore: Math.max(0, Math.round(Number(raw.carriedScore || 0))),
    carriedTime: Math.max(0, Number(raw.carriedTime || 0)),
    totalScore: Math.max(0, Math.round(Number(raw.totalScore || 0))),
    totalTime: Math.max(0, Number(raw.totalTime || 0)),
    stagesCompleted: Math.max(0, Math.min(4, Math.floor(Number(raw.stagesCompleted || 0)))),
    stageResults,
    mountedPassengers: sanitizeMountedPassengers(raw.mountedPassengers),
  };
}

export function buildPublicRoomState(
  room: FirestoreRoomDoc,
  racers: FirestoreRacerDoc[]
): MultiplayerRoomState {
  const now = Date.now();
  const countdownEndsAt = room.countdownEndsAt > 0 ? room.countdownEndsAt : null;
  const stageStartedAt = room.stageStartedAt > 0 ? room.stageStartedAt : null;
  const countdownSecondsRemaining =
    room.phase === 'countdown' && countdownEndsAt !== null
      ? Math.max(0, Math.ceil((countdownEndsAt - now) / 1000))
      : null;

  const sortedRacers = [...racers].sort((a, b) => a.slotIndex - b.slotIndex || a.joinedAt - b.joinedAt);

  return {
    roomId: room.roomId,
    code: room.code,
    name: room.name,
    visibility: room.visibility,
    hostId: room.hostId,
    phase: room.phase,
    selectedStages: room.selectedStages,
    currentStageIndex: room.currentStageIndex,
    immortalMode: room.immortalMode,
    countdownEndsAt,
    stageStartedAt,
    countdownSecondsRemaining,
    racers: sortedRacers,
  };
}

export function subscribePublicMpRooms(
  onUpdate: (rooms: MultiplayerRoomSummary[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, MP_ROOMS_COLLECTION),
    where('visibility', '==', 'public'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const summaries: MultiplayerRoomSummary[] = [];
      snapshot.forEach((docSnap) => {
        const room = normalizeRoomDoc(docSnap.data() as Record<string, unknown>, docSnap.id);
        if (room.humanCount <= 0) return;
        if (room.lastHeartbeatAt > 0 && now - room.lastHeartbeatAt > STALE_ROOM_TTL_MS) return;
        if (room.phase === 'tournament_over') return;
        summaries.push({
          roomId: room.roomId,
          code: room.code,
          name: room.name,
          visibility: room.visibility,
          hostName: room.hostName,
          phase: room.phase,
          playerCount: Math.max(room.playerCount, room.humanCount + room.botCount),
          humanCount: room.humanCount,
          botCount: room.botCount,
          maxPlayers: MAX_ROOM_RACERS,
          selectedStages: room.selectedStages,
          currentStageIndex: room.currentStageIndex,
          immortalMode: room.immortalMode,
        });
      });

      summaries.sort((a, b) => {
        const aWaiting = a.phase === 'waiting' ? 0 : 1;
        const bWaiting = b.phase === 'waiting' ? 0 : 1;
        if (aWaiting !== bWaiting) return aWaiting - bWaiting;
        return b.humanCount - a.humanCount;
      });
      onUpdate(summaries);
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.LIST, MP_ROOMS_COLLECTION);
    }
  );
}

export async function fetchPublicMpRoomsOnce(): Promise<MultiplayerRoomSummary[]> {
  try {
    const q = query(
      collection(db, MP_ROOMS_COLLECTION),
      where('visibility', '==', 'public'),
      limit(25)
    );
    const snapshot = await getDocs(q);
    const now = Date.now();
    const summaries: MultiplayerRoomSummary[] = [];
    snapshot.forEach((docSnap) => {
      const room = normalizeRoomDoc(docSnap.data() as Record<string, unknown>, docSnap.id);
      if (room.humanCount <= 0) return;
      if (room.lastHeartbeatAt > 0 && now - room.lastHeartbeatAt > STALE_ROOM_TTL_MS) return;
      if (room.phase === 'tournament_over') return;
      summaries.push({
        roomId: room.roomId,
        code: room.code,
        name: room.name,
        visibility: room.visibility,
        hostName: room.hostName,
        phase: room.phase,
        playerCount: Math.max(room.playerCount, room.humanCount + room.botCount),
        humanCount: room.humanCount,
        botCount: room.botCount,
        maxPlayers: MAX_ROOM_RACERS,
        selectedStages: room.selectedStages,
        currentStageIndex: room.currentStageIndex,
        immortalMode: room.immortalMode,
      });
    });
    summaries.sort((a, b) => {
      const aWaiting = a.phase === 'waiting' ? 0 : 1;
      const bWaiting = b.phase === 'waiting' ? 0 : 1;
      if (aWaiting !== bWaiting) return aWaiting - bWaiting;
      return b.humanCount - a.humanCount;
    });
    return summaries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MP_ROOMS_COLLECTION);
  }
}

export function subscribeMpRoom(
  roomCode: string,
  onRoomData: (room: FirestoreRoomDoc | null) => void,
  onRacersData: (racers: FirestoreRacerDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const code = roomCode.trim().toUpperCase();
  const roomRef = doc(db, MP_ROOMS_COLLECTION, code);
  const racersCol = collection(db, MP_ROOMS_COLLECTION, code, 'racers');

  const unsubRoom = onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onRoomData(null);
        return;
      }
      onRoomData(normalizeRoomDoc(snap.data() as Record<string, unknown>, snap.id));
    },
    (error) => {
      onError?.(error);
    }
  );

  const unsubRacers = onSnapshot(
    racersCol,
    (snap) => {
      const list: FirestoreRacerDoc[] = [];
      snap.forEach((d) => {
        list.push(normalizeRacerDoc(d.data() as Record<string, unknown>, d.id));
      });
      onRacersData(list);
    },
    (error) => {
      onError?.(error);
    }
  );

  return () => {
    unsubRoom();
    unsubRacers();
  };
}

function buildRacerPayload(params: {
  id: string;
  ownerUid: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  countryCode: string;
  slotIndex: number;
  colorHex: number;
  now: number;
}) {
  return {
    id: params.id,
    ownerUid: params.ownerUid,
    name: params.name.slice(0, 32),
    isBot: params.isBot,
    isHost: params.isHost,
    ready: params.isBot || params.isHost,
    countryCode: sanitizeCountryCode(params.countryCode),
    colorHex: params.colorHex,
    slotIndex: params.slotIndex,
    connected: true,
    joinedAt: params.now,
    stageZ: 0,
    laneOffset: getStartingGridLaneOffset(params.slotIndex),
    yawAngle: 0,
    rollAngle: 0,
    speed: 0,
    isDrifting: false,
    boostActive: false,
    stageScore: 0,
    stageTime: 0,
    stageFinished: false,
    stageCrashed: false,
    carriedScore: 0,
    carriedTime: 0,
    totalScore: 0,
    totalTime: 0,
    stagesCompleted: 0,
    stageResults: [],
    mountedPassengers: [] as AnimalKind[],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function createMpRoomInFirestore(
  user: User,
  opts: {
    roomName: string;
    visibility: RoomVisibility;
    playerName: string;
    countryCode: string;
    selectedStages: StageNumber[];
    immortalMode?: boolean;
  }
): Promise<string> {
  if (!user.emailVerified) {
    throw new Error('Please sign in with a verified Google account before creating a room.');
  }

  const playerName = sanitizeDisplayName(opts.playerName, 'Player').slice(0, 32);
  const countryCode = sanitizeCountryCode(opts.countryCode);
  const roomName = sanitizeDisplayName(opts.roomName, `${playerName}'s Rally`).slice(0, 36);
  const visibility: RoomVisibility = opts.visibility === 'private' ? 'private' : 'public';
  const selectedStages = sanitizeSelectedStages(opts.selectedStages);
  const immortalMode = Boolean(opts.immortalMode);

  let code = generateRoomCode();
  for (let i = 0; i < 6; i++) {
    const existing = await getDoc(doc(db, MP_ROOMS_COLLECTION, code));
    if (!existing.exists()) break;
    code = generateRoomCode();
  }

  const now = Date.now();
  const roomRef = doc(db, MP_ROOMS_COLLECTION, code);
  const racerRef = doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid);

  try {
    const batch = writeBatch(db);
    batch.set(roomRef, {
      roomId: code,
      code,
      name: roomName,
      visibility,
      hostId: user.uid,
      hostName: playerName,
      phase: 'waiting',
      selectedStages,
      currentStageIndex: 0,
      countdownEndsAt: 0,
      stageStartedAt: 0,
      playerCount: 1,
      humanCount: 1,
      botCount: 0,
      lastHeartbeatAt: now,
      immortalMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      racerRef,
      buildRacerPayload({
        id: user.uid,
        ownerUid: user.uid,
        name: playerName,
        isBot: false,
        isHost: true,
        countryCode,
        slotIndex: 0,
        colorHex: RACER_COLOR_PALETTE[0],
        now,
      })
    );
    await batch.commit();
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

function findNextAvailableSlot(racers: FirestoreRacerDoc[]): number {
  const taken = new Set(racers.map((r) => r.slotIndex));
  for (let i = 0; i < MAX_ROOM_RACERS; i++) {
    if (!taken.has(i)) return i;
  }
  return racers.length;
}

function findNextAvailableColor(racers: FirestoreRacerDoc[], slotIndex: number): number {
  const taken = new Set(racers.map((r) => r.colorHex));
  const preferred = RACER_COLOR_PALETTE[slotIndex % RACER_COLOR_PALETTE.length];
  if (!taken.has(preferred)) return preferred;
  return RACER_COLOR_PALETTE.find((c) => !taken.has(c)) ?? preferred;
}

export async function joinMpRoomInFirestore(
  user: User,
  opts: {
    codeOrRoomId: string;
    playerName: string;
    countryCode: string;
  }
): Promise<string> {
  if (!user.emailVerified) {
    throw new Error('Please sign in with Google before joining a room.');
  }

  const code = String(opts.codeOrRoomId || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!code || code.length < 4) {
    throw new Error('Room not found. Please check the room code and try again.');
  }

  const roomRef = doc(db, MP_ROOMS_COLLECTION, code);
  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${MP_ROOMS_COLLECTION}/${code}`);
  }

  if (!roomSnap.exists()) {
    throw new Error('Room not found. Please check the room code and try again.');
  }

  const roomData = normalizeRoomDoc(roomSnap.data() as Record<string, unknown>, roomSnap.id);

  let racersSnap;
  try {
    racersSnap = await getDocs(collection(db, MP_ROOMS_COLLECTION, code, 'racers'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${MP_ROOMS_COLLECTION}/${code}/racers`);
  }

  const racers: FirestoreRacerDoc[] = [];
  racersSnap.forEach((d) => {
    racers.push(normalizeRacerDoc(d.data() as Record<string, unknown>, d.id));
  });

  const existingMe = racers.find((r) => r.id === user.uid);
  if (existingMe) {
    return code;
  }

  if (roomData.phase !== 'waiting') {
    throw new Error('This race is already in progress. Please wait or join another room.');
  }
  if (racers.length >= MAX_ROOM_RACERS) {
    throw new Error('This room is full (8/8 players).');
  }

  const playerName = sanitizeDisplayName(opts.playerName, 'Racer').slice(0, 32);
  const countryCode = sanitizeCountryCode(opts.countryCode);
  const slotIndex = findNextAvailableSlot(racers);
  const colorHex = findNextAvailableColor(racers, slotIndex);
  const humanCount = racers.filter((r) => !r.isBot).length + 1;
  const now = Date.now();

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid),
      buildRacerPayload({
        id: user.uid,
        ownerUid: user.uid,
        name: playerName,
        isBot: false,
        isHost: false,
        countryCode,
        slotIndex,
        colorHex,
        now,
      })
    );
    batch.update(roomRef, {
      playerCount: Math.min(MAX_ROOM_RACERS, racers.length + 1),
      humanCount: Math.min(MAX_ROOM_RACERS, humanCount),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function leaveMpRoomInFirestore(user: User, roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  if (!code) return;
  const roomRef = doc(db, MP_ROOMS_COLLECTION, code);

  try {
    const [roomSnap, racersSnap] = await Promise.all([
      getDoc(roomRef),
      getDocs(collection(db, MP_ROOMS_COLLECTION, code, 'racers')),
    ]);
    if (!roomSnap.exists()) return;

    const roomData = normalizeRoomDoc(roomSnap.data() as Record<string, unknown>, roomSnap.id);
    const racers: FirestoreRacerDoc[] = [];
    racersSnap.forEach((d) => {
      racers.push(normalizeRacerDoc(d.data() as Record<string, unknown>, d.id));
    });

    const remainingHumans = racers
      .filter((r) => !r.isBot && r.id !== user.uid)
      .sort((a, b) => a.joinedAt - b.joinedAt);

    const batch = writeBatch(db);

    if (remainingHumans.length === 0) {
      if (roomData.hostId === user.uid) {
        for (const r of racers) {
          batch.delete(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id));
        }
        batch.delete(roomRef);
        await batch.commit();
      } else {
        batch.delete(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid));
        batch.update(roomRef, {
          playerCount: Math.max(0, racers.length - 1),
          humanCount: 0,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      return;
    }

    batch.delete(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid));
    const remainingTotal = Math.max(1, racers.length - 1);

    if (roomData.hostId === user.uid) {
      const nextHost = remainingHumans[0];
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', nextHost.id), {
        isHost: true,
        ready: true,
        updatedAt: serverTimestamp(),
      });
      batch.update(roomRef, {
        hostId: nextHost.id,
        hostName: nextHost.name.slice(0, 32),
        playerCount: remainingTotal,
        humanCount: remainingHumans.length,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(roomRef, {
        playerCount: remainingTotal,
        humanCount: remainingHumans.length,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch {
    // Ignore errors when leaving an already-deleted room
  }
}

export async function updateMpProfileInFirestore(
  user: User,
  roomCode: string,
  playerName: string,
  countryCode: string,
  isHost: boolean
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const cleanName = sanitizeDisplayName(playerName, 'Racer').slice(0, 32);
  const cleanCountry = sanitizeCountryCode(countryCode);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid), {
      name: cleanName,
      countryCode: cleanCountry,
      updatedAt: serverTimestamp(),
    });
    if (isHost) {
      batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
        hostName: cleanName,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function toggleMpReadyInFirestore(
  user: User,
  roomCode: string,
  ready: boolean
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid), {
      ready,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MP_ROOMS_COLLECTION}/${code}/racers/${user.uid}`);
  }
}

export async function addBotsInFirestore(
  user: User,
  roomCode: string,
  racers: FirestoreRacerDoc[],
  countToAdd: number
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const currentList = [...racers];
  const available = Math.max(0, MAX_ROOM_RACERS - currentList.length);
  const actualAdd = Math.min(available, Math.max(0, countToAdd));
  if (actualAdd <= 0) return;

  const batch = writeBatch(db);
  const now = Date.now();
  let botsTotal = currentList.filter((r) => r.isBot).length;

  for (let i = 0; i < actualAdd; i++) {
    const slotIndex = findNextAvailableSlot(currentList);
    const botProfile = generateBotProfile(
      currentList.map((r) => r.name),
      slotIndex
    );
    const colorHex = findNextAvailableColor(currentList, slotIndex);
    const botId = `bot_${slotIndex}_${now.toString(36)}_${i}`;
    const payload = buildRacerPayload({
      id: botId,
      ownerUid: user.uid,
      name: botProfile.name,
      isBot: true,
      isHost: false,
      countryCode: botProfile.countryCode,
      slotIndex,
      colorHex,
      now: now + i,
    });
    batch.set(doc(db, MP_ROOMS_COLLECTION, code, 'racers', botId), payload);
    currentList.push({
      ...payload,
      createdAt: undefined,
      updatedAt: undefined,
    } as unknown as FirestoreRacerDoc);
    botsTotal += 1;
  }

  batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
    playerCount: currentList.length,
    botCount: botsTotal,
    lastHeartbeatAt: Date.now(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function removeBotInFirestore(
  roomCode: string,
  racers: FirestoreRacerDoc[],
  botId?: string
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const bots = racers.filter((r) => r.isBot);
  if (bots.length === 0) return;

  const target = botId ? bots.find((b) => b.id === botId) : bots[bots.length - 1];
  if (!target) return;

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, MP_ROOMS_COLLECTION, code, 'racers', target.id));
    batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
      playerCount: Math.max(1, racers.length - 1),
      botCount: Math.max(0, bots.length - 1),
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function updateMpStagesInFirestore(
  roomCode: string,
  stages: StageNumber[]
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const clean = sanitizeSelectedStages(stages);
  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code), {
      selectedStages: clean,
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function updateMpImmortalModeInFirestore(
  roomCode: string,
  immortalMode: boolean
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code), {
      immortalMode: Boolean(immortalMode),
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function startMpMatchInFirestore(
  roomCode: string,
  racers: FirestoreRacerDoc[]
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const now = Date.now();
  try {
    const batch = writeBatch(db);
    for (const r of racers) {
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
        stageZ: 0,
        laneOffset: getStartingGridLaneOffset(r.slotIndex),
        yawAngle: 0,
        rollAngle: 0,
        speed: 0,
        isDrifting: false,
        boostActive: false,
        stageScore: 0,
        stageTime: 0,
        stageFinished: false,
        stageCrashed: false,
        carriedScore: 0,
        carriedTime: 0,
        totalScore: 0,
        totalTime: 0,
        stagesCompleted: 0,
        stageResults: [],
        mountedPassengers: [],
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
      phase: 'countdown',
      currentStageIndex: 0,
      countdownEndsAt: now + 3000,
      stageStartedAt: 0,
      lastHeartbeatAt: now,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function startNextMpStageInFirestore(
  roomCode: string,
  nextStageIndex: number,
  racers: FirestoreRacerDoc[]
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const now = Date.now();
  try {
    const batch = writeBatch(db);
    if (nextStageIndex >= MULTIPLAYER_STAGES_COUNT) {
      batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
        phase: 'tournament_over',
        lastHeartbeatAt: now,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    for (const r of racers) {
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
        stageZ: 0,
        laneOffset: getStartingGridLaneOffset(r.slotIndex),
        yawAngle: 0,
        rollAngle: 0,
        speed: 0,
        isDrifting: false,
        boostActive: false,
        stageScore: 0,
        stageTime: 0,
        stageFinished: false,
        stageCrashed: false,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
      phase: 'countdown',
      currentStageIndex: nextStageIndex,
      countdownEndsAt: now + 3000,
      stageStartedAt: 0,
      lastHeartbeatAt: now,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function restartMpTournamentInFirestore(
  roomCode: string,
  racers: FirestoreRacerDoc[]
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const now = Date.now();
  try {
    const batch = writeBatch(db);
    for (const r of racers) {
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
        ready: r.isBot || r.isHost,
        stageZ: 0,
        laneOffset: getStartingGridLaneOffset(r.slotIndex),
        yawAngle: 0,
        rollAngle: 0,
        speed: 0,
        isDrifting: false,
        boostActive: false,
        stageScore: 0,
        stageTime: 0,
        stageFinished: false,
        stageCrashed: false,
        carriedScore: 0,
        carriedTime: 0,
        totalScore: 0,
        totalTime: 0,
        stagesCompleted: 0,
        stageResults: [],
        mountedPassengers: [],
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
      phase: 'waiting',
      currentStageIndex: 0,
      countdownEndsAt: 0,
      stageStartedAt: 0,
      lastHeartbeatAt: now,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MP_ROOMS_COLLECTION}/${code}`);
  }
}

export async function transitionMpCountdownToRacingInFirestore(
  roomCode: string,
  stageStartedAt: number
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code), {
      phase: 'racing',
      countdownEndsAt: 0,
      stageStartedAt,
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient countdown race conditions
  }
}

export async function sendMpHeartbeatInFirestore(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code), {
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore heartbeat errors if room closed
  }
}

export async function updateHumanTelemetryInFirestore(
  user: User,
  roomCode: string,
  racer: FirestoreRacerDoc,
  payload: {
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
): Promise<void> {
  if (racer.stageFinished) return;
  const code = roomCode.trim().toUpperCase();
  const stageZ = Math.max(0, Math.min(STAGE_TARGET_METERS, Number(payload.stageZ) || 0));
  const stageScore = clampStageInt(payload.stageScore);
  const stageTime = Math.max(0, Math.min(3600, Math.round((Number(payload.stageTime) || 0) * 100) / 100));
  const totalScore = Math.max(0, Math.round(racer.carriedScore + stageScore));
  const totalTime = Math.max(0, Math.round((racer.carriedTime + stageTime) * 100) / 100);
  const mountedPassengers = payload.mountedPassengers
    ? sanitizeMountedPassengers(payload.mountedPassengers)
    : racer.mountedPassengers;

  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid), {
      stageZ,
      laneOffset: Math.max(-12, Math.min(12, Number(payload.laneOffset) || 0)),
      yawAngle: Math.max(-1.5, Math.min(1.5, Number(payload.yawAngle) || 0)),
      rollAngle: Math.max(-1.0, Math.min(1.0, Number(payload.rollAngle) || 0)),
      speed: Math.max(0, Math.min(90, Number(payload.speed) || 0)),
      isDrifting: Boolean(payload.isDrifting),
      boostActive: Boolean(payload.boostActive),
      stageScore,
      stageTime,
      totalScore,
      totalTime,
      mountedPassengers,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient telemetry errors
  }
}

export async function finishHumanStageInFirestore(
  user: User,
  room: FirestoreRoomDoc,
  racer: FirestoreRacerDoc,
  payload: {
    stageIndex: number;
    stageScore: number;
    stageTime: number;
    crashed: boolean;
    mountedPassengers?: AnimalKind[];
  }
): Promise<void> {
  if (racer.stageFinished || payload.stageIndex !== room.currentStageIndex) return;
  const code = room.code;
  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  const clampedScore =
    clampStageInt(payload.stageScore) + (payload.crashed ? 0 : MULTIPLAYER_FINISH_BONUS);
  const clampedTime = payload.crashed
    ? Math.max(Number(payload.stageTime) || 0, MULTIPLAYER_DNF_TIME_PENALTY_SEC)
    : Math.max(5, Math.round((Number(payload.stageTime) || 60) * 100) / 100);
  const mountedPassengers = sanitizeMountedPassengers(
    payload.mountedPassengers ?? racer.mountedPassengers
  );

  const nextCarriedScore = racer.carriedScore + clampedScore;
  const nextCarriedTime = Math.round((racer.carriedTime + clampedTime) * 100) / 100;
  const nextStageResults: StageResultEntry[] = [
    ...racer.stageResults.slice(0, 3),
    {
      stageIndex: room.currentStageIndex,
      stage,
      score: clampedScore,
      time: clampedTime,
      crashed: payload.crashed,
    },
  ];

  try {
    await updateDoc(doc(db, MP_ROOMS_COLLECTION, code, 'racers', user.uid), {
      stageZ: payload.crashed ? racer.stageZ : STAGE_TARGET_METERS,
      stageScore: clampedScore,
      stageTime: clampedTime,
      stageFinished: true,
      stageCrashed: payload.crashed,
      speed: 0,
      isDrifting: false,
      boostActive: false,
      carriedScore: nextCarriedScore,
      carriedTime: nextCarriedTime,
      totalScore: nextCarriedScore,
      totalTime: nextCarriedTime,
      stagesCompleted: room.currentStageIndex + 1,
      stageResults: nextStageResults,
      mountedPassengers,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MP_ROOMS_COLLECTION}/${code}/racers/${user.uid}`);
  }
}

export interface BotSimState {
  stage: StageNumber;
  cruiseSpeed: number;
  burstBias: number;
  laneFreq: number;
  laneAmp: number;
  lanePhase: number;
  skillScoreRate: number;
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
  mountedPassengers: AnimalKind[];
  nextMountZ: number;
  slowdownUntilElapsed: number;
}

export function createInitialBotSimState(
  stage: StageNumber,
  slotIndex: number,
  initialMountedPassengers: AnimalKind[] = []
): BotSimState {
  const stageScale = 1 + (stage - 1) * 0.04;
  return {
    stage,
    cruiseSpeed: (24.5 + Math.random() * 5.2) * stageScale,
    burstBias: 0.4 + Math.random() * 0.5,
    laneFreq: 0.45 + Math.random() * 0.6,
    laneAmp: 1.6 + Math.random() * 2.5,
    lanePhase: slotIndex * 1.15 + Math.random() * Math.PI,
    skillScoreRate: 28 + Math.random() * 14,
    stageZ: 0,
    laneOffset: getStartingGridLaneOffset(slotIndex),
    yawAngle: 0,
    rollAngle: 0,
    speed: 0,
    isDrifting: false,
    boostActive: false,
    stageScore: 0,
    stageTime: 0,
    stageFinished: false,
    mountedPassengers: sanitizeMountedPassengers(initialMountedPassengers),
    nextMountZ: 280 + Math.random() * 440,
    slowdownUntilElapsed: 0,
  };
}

export function stepBotSimState(sim: BotSimState, raceElapsed: number, dt: number): void {
  if (sim.stageFinished) return;
  const burstWave = Math.sin(raceElapsed * 0.85 + sim.lanePhase);
  const boosting = raceElapsed >= sim.slowdownUntilElapsed && burstWave > 1 - sim.burstBias * 0.45;
  const slowFactor = raceElapsed < sim.slowdownUntilElapsed ? 0.64 : boosting ? 1.24 : 1.0;
  const targetSpeed = sim.cruiseSpeed * slowFactor;
  sim.speed = sim.speed + (targetSpeed - sim.speed) * Math.min(1, dt * 3.5);
  sim.stageZ = Math.min(STAGE_TARGET_METERS, sim.stageZ + sim.speed * dt);
  sim.stageTime = raceElapsed;

  if (sim.stageZ >= sim.nextMountZ && sim.stageZ < STAGE_TARGET_METERS - 60) {
    if (sim.mountedPassengers.length < MAX_MOUNTED_PASSENGERS) {
      sim.mountedPassengers.push(pickStageObstaclePassenger(sim.stage));
    }
    sim.nextMountZ += 380 + Math.random() * 520;
    sim.slowdownUntilElapsed = raceElapsed + 1.05;
    sim.speed *= 0.68;
  }

  const targetLane = Math.sin(raceElapsed * sim.laneFreq + sim.lanePhase) * sim.laneAmp;
  const laneDelta = targetLane - sim.laneOffset;
  sim.laneOffset += laneDelta * Math.min(1, dt * 2.2);
  sim.isDrifting = Math.abs(laneDelta) > 1.25;
  sim.boostActive = boosting;
  sim.yawAngle = Math.max(-0.35, Math.min(0.35, laneDelta * -0.14));
  sim.rollAngle = Math.max(-0.18, Math.min(0.18, laneDelta * 0.08));

  const driftBonus = sim.isDrifting ? 22 : 0;
  const boostBonus = boosting ? 14 : 0;
  sim.stageScore = Math.round(sim.stageScore + (sim.skillScoreRate + driftBonus + boostBonus) * dt);

  if (sim.stageZ >= STAGE_TARGET_METERS) {
    sim.stageFinished = true;
  }
}

export async function syncBotsAndStageCompletionInFirestore(
  room: FirestoreRoomDoc,
  racers: FirestoreRacerDoc[],
  botSims: Map<string, BotSimState>,
  finalizeAllBots: boolean
): Promise<void> {
  const code = room.code;
  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  const raceElapsed =
    room.stageStartedAt > 0 ? Math.max(5, (Date.now() - room.stageStartedAt) / 1000) : 75;

  const batch = writeBatch(db);
  let hasWrites = false;

  // Prepare final stage entries to compute authoritative 1..N placement when finalizing stage
  const finalizedMap = new Map<
    string,
    {
      time: number;
      crashed: boolean;
      joinedAt: number;
      stageScore: number;
      mountedPassengers: AnimalKind[];
    }
  >();

  if (finalizeAllBots) {
    for (const r of racers) {
      if (r.isBot && !r.stageFinished) {
        const sim = botSims.get(r.id);
        const speedEst = Math.max(18, sim?.cruiseSpeed || 26);
        const currentZ = sim?.stageZ ?? r.stageZ;
        const remainingMeters = Math.max(0, STAGE_TARGET_METERS - currentZ);
        const estFinishTime = sim?.stageFinished
          ? Math.max(5, Math.round(sim.stageTime * 100) / 100)
          : Math.max(5, Math.round((raceElapsed + remainingMeters / speedEst) * 100) / 100);
        const estExtraScore = sim?.stageFinished ? 0 : Math.round(remainingMeters * 0.95);
        const finalStageScore =
          clampStageInt((sim?.stageScore ?? r.stageScore) + estExtraScore) + MULTIPLAYER_FINISH_BONUS;
        const passengers = sanitizeMountedPassengers(sim?.mountedPassengers ?? r.mountedPassengers);
        if (!sim?.stageFinished) {
          const extraMounts = Math.min(2, Math.floor(remainingMeters / 750));
          for (let k = 0; k < extraMounts; k++) {
            if (passengers.length < MAX_MOUNTED_PASSENGERS) {
              passengers.push(pickStageObstaclePassenger(stage));
            }
          }
        }
        finalizedMap.set(r.id, {
          time: estFinishTime,
          crashed: false,
          joinedAt: r.joinedAt,
          stageScore: finalStageScore,
          mountedPassengers: passengers,
        });
      } else {
        const existingEntry = r.stageResults.find((e) => e.stageIndex === room.currentStageIndex);
        finalizedMap.set(r.id, {
          time: existingEntry?.time ?? r.stageTime,
          crashed: existingEntry?.crashed ?? r.stageCrashed,
          joinedAt: r.joinedAt,
          stageScore: existingEntry?.score ?? r.stageScore,
          mountedPassengers: sanitizeMountedPassengers(r.mountedPassengers),
        });
      }
    }
  }

  const stageRankByRacerId = new Map<string, number>();
  if (finalizeAllBots) {
    const sortedForStage = [...racers].sort((a, b) => {
      const fa = finalizedMap.get(a.id)!;
      const fb = finalizedMap.get(b.id)!;
      if (fa.crashed !== fb.crashed) return fa.crashed ? 1 : -1;
      if (Math.abs(fa.time - fb.time) > 0.0001) return fa.time - fb.time;
      return fa.joinedAt - fb.joinedAt;
    });
    sortedForStage.forEach((r, idx) => stageRankByRacerId.set(r.id, idx + 1));
  }

  for (const r of racers) {
    if (!r.isBot) {
      if (finalizeAllBots && r.stageFinished) {
        const computedRank = stageRankByRacerId.get(r.id);
        const existingIdx = r.stageResults.findIndex((e) => e.stageIndex === room.currentStageIndex);
        if (computedRank && existingIdx >= 0 && r.stageResults[existingIdx].rank !== computedRank) {
          const updatedResults = r.stageResults.map((entry, idx) =>
            idx === existingIdx ? { ...entry, rank: computedRank } : entry
          );
          batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
            stageResults: updatedResults,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      }
      continue;
    }
    if (r.stageFinished) {
      if (finalizeAllBots) {
        const computedRank = stageRankByRacerId.get(r.id);
        const existingIdx = r.stageResults.findIndex((e) => e.stageIndex === room.currentStageIndex);
        if (computedRank && existingIdx >= 0 && r.stageResults[existingIdx].rank !== computedRank) {
          const updatedResults = r.stageResults.map((entry, idx) =>
            idx === existingIdx ? { ...entry, rank: computedRank } : entry
          );
          batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
            stageResults: updatedResults,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      }
      continue;
    }

    const sim = botSims.get(r.id);
    if (!sim) continue;

    if (finalizeAllBots || sim.stageFinished) {
      const fin = finalizedMap.get(r.id);
      const speedEst = Math.max(18, sim.cruiseSpeed || 26);
      const remainingMeters = Math.max(0, STAGE_TARGET_METERS - sim.stageZ);
      const estFinishTime =
        fin?.time ??
        (sim.stageFinished
          ? Math.max(5, Math.round(sim.stageTime * 100) / 100)
          : Math.max(5, Math.round((raceElapsed + remainingMeters / speedEst) * 100) / 100));
      const estExtraScore = sim.stageFinished ? 0 : Math.round(remainingMeters * 0.95);
      const finalStageScore =
        fin?.stageScore ?? clampStageInt(sim.stageScore + estExtraScore) + MULTIPLAYER_FINISH_BONUS;
      const passengers = fin?.mountedPassengers ?? sanitizeMountedPassengers(sim.mountedPassengers);
      const nextCarriedScore = r.carriedScore + finalStageScore;
      const nextCarriedTime = Math.round((r.carriedTime + estFinishTime) * 100) / 100;
      const rank = stageRankByRacerId.get(r.id);
      const nextResults: StageResultEntry[] = [
        ...r.stageResults.slice(0, 3),
        {
          stageIndex: room.currentStageIndex,
          stage,
          score: finalStageScore,
          time: estFinishTime,
          crashed: false,
          ...(rank ? { rank } : {}),
        },
      ];
      sim.stageFinished = true;
      sim.mountedPassengers = passengers;
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
        stageZ: STAGE_TARGET_METERS,
        laneOffset: sim.laneOffset,
        yawAngle: 0,
        rollAngle: 0,
        speed: 0,
        isDrifting: false,
        boostActive: false,
        stageScore: finalStageScore,
        stageTime: estFinishTime,
        stageFinished: true,
        stageCrashed: false,
        carriedScore: nextCarriedScore,
        carriedTime: nextCarriedTime,
        totalScore: nextCarriedScore,
        totalTime: nextCarriedTime,
        stagesCompleted: room.currentStageIndex + 1,
        stageResults: nextResults,
        mountedPassengers: passengers,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    } else {
      const sScore = clampStageInt(sim.stageScore);
      const sTime = Math.max(0, Math.round(sim.stageTime * 100) / 100);
      const passengers = sanitizeMountedPassengers(sim.mountedPassengers);
      batch.update(doc(db, MP_ROOMS_COLLECTION, code, 'racers', r.id), {
        stageZ: Math.max(0, Math.min(STAGE_TARGET_METERS, sim.stageZ)),
        laneOffset: Math.max(-12, Math.min(12, sim.laneOffset)),
        yawAngle: Math.max(-1.2, Math.min(1.2, sim.yawAngle)),
        rollAngle: Math.max(-0.8, Math.min(0.8, sim.rollAngle)),
        speed: Math.max(0, Math.min(70, sim.speed)),
        isDrifting: sim.isDrifting,
        boostActive: sim.boostActive,
        stageScore: sScore,
        stageTime: sTime,
        totalScore: r.carriedScore + sScore,
        totalTime: Math.round((r.carriedTime + sTime) * 100) / 100,
        mountedPassengers: passengers,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }
  }

  if (finalizeAllBots && room.phase === 'racing') {
    const isFinalStage = room.currentStageIndex >= MULTIPLAYER_STAGES_COUNT - 1;
    batch.update(doc(db, MP_ROOMS_COLLECTION, code), {
      phase: isFinalStage ? 'tournament_over' : 'stage_results',
      lastHeartbeatAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  if (!hasWrites) return;
  try {
    await batch.commit();
  } catch {
    // Ignore transient batch conflicts
  }
}

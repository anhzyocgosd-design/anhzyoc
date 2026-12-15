import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { StageNumber } from './src/game/types.ts';
import { STAGE_TARGET_METERS } from './src/game/types.ts';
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
  type ClientToServerMessage,
  type MultiplayerRacerSlot,
  type MultiplayerRoomState,
  type MultiplayerRoomSummary,
  type RoomVisibility,
  type ServerToClientMessage,
} from './src/game/multiplayerTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const COUNTDOWN_DURATION_MS = 3000;

interface BotSimConfig {
  cruiseSpeed: number;
  burstBias: number;
  laneFreq: number;
  laneAmp: number;
  lanePhase: number;
  skillScoreRate: number;
  nextMountZ: number;
  slowdownUntilElapsed: number;
}

interface InternalRoom extends MultiplayerRoomState {
  createdAt: number;
  lastActivityAt: number;
  botSims: Map<string, BotSimConfig>;
  stageFinalizeAt: number | null;
}

interface ClientConn {
  id: string;
  ws: WebSocket;
  roomId: string | null;
  playerName: string;
  countryCode: string;
}

const clients = new Map<string, ClientConn>();
const rooms = new Map<string, InternalRoom>();
const codeToRoomId = new Map<string, string>();
let idCounter = 1;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

function sendToClient(client: ClientConn, payload: ServerToClientMessage): void {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(payload));
  }
}

function getPublicRoomSummaries(): MultiplayerRoomSummary[] {
  const list: MultiplayerRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.visibility !== 'public') continue;
    if (room.racers.filter((r) => !r.isBot && r.connected).length === 0) continue;
    const host = room.racers.find((r) => r.id === room.hostId) || room.racers[0];
    const humanCount = room.racers.filter((r) => !r.isBot).length;
    const botCount = room.racers.filter((r) => r.isBot).length;
    list.push({
      roomId: room.roomId,
      code: room.code,
      name: room.name,
      visibility: room.visibility,
      hostName: host?.name || 'Host',
      phase: room.phase,
      playerCount: room.racers.length,
      humanCount,
      botCount,
      maxPlayers: MAX_ROOM_RACERS,
      selectedStages: room.selectedStages,
      currentStageIndex: room.currentStageIndex,
      immortalMode: room.immortalMode,
    });
  }
  list.sort((a, b) => {
    const aWaiting = a.phase === 'waiting' ? 0 : 1;
    const bWaiting = b.phase === 'waiting' ? 0 : 1;
    if (aWaiting !== bWaiting) return aWaiting - bWaiting;
    return b.humanCount - a.humanCount;
  });
  return list;
}

function broadcastPublicRooms(): void {
  const summaries = getPublicRoomSummaries();
  const payload: ServerToClientMessage = { type: 'PUBLIC_ROOMS', rooms: summaries };
  for (const client of clients.values()) {
    if (!client.roomId) {
      sendToClient(client, payload);
    }
  }
}

function toPublicRoomState(room: InternalRoom): MultiplayerRoomState {
  const now = Date.now();
  const countdownSecondsRemaining =
    room.phase === 'countdown' && room.countdownEndsAt !== null
      ? Math.max(0, Math.ceil((room.countdownEndsAt - now) / 1000))
      : null;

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
    countdownEndsAt: room.countdownEndsAt,
    stageStartedAt: room.stageStartedAt,
    countdownSecondsRemaining,
    racers: room.racers.map((r) => ({
      ...r,
      stageResults: [...r.stageResults],
      mountedPassengers: [...r.mountedPassengers],
    })),
  };
}

function broadcastRoomState(room: InternalRoom): void {
  const snapshot = toPublicRoomState(room);
  for (const client of clients.values()) {
    if (client.roomId === room.roomId) {
      sendToClient(client, { type: 'ROOM_STATE', room: snapshot, youId: client.id });
    }
  }
}

function findNextAvailableSlotIndex(room: InternalRoom): number {
  const taken = new Set(room.racers.map((r) => r.slotIndex));
  for (let i = 0; i < MAX_ROOM_RACERS; i++) {
    if (!taken.has(i)) return i;
  }
  return room.racers.length;
}

function findNextAvailableColor(room: InternalRoom, slotIndex: number): number {
  const taken = new Set(room.racers.map((r) => r.colorHex));
  const preferred = RACER_COLOR_PALETTE[slotIndex % RACER_COLOR_PALETTE.length];
  if (!taken.has(preferred)) return preferred;
  return RACER_COLOR_PALETTE.find((c) => !taken.has(c)) ?? preferred;
}

function createRacerSlot(params: {
  id: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  countryCode: string;
  slotIndex: number;
  colorHex: number;
}): MultiplayerRacerSlot {
  return {
    id: params.id,
    name: params.name,
    isBot: params.isBot,
    isHost: params.isHost,
    ready: params.isBot || params.isHost,
    countryCode: params.countryCode,
    colorHex: params.colorHex,
    slotIndex: params.slotIndex,
    connected: true,
    joinedAt: Date.now(),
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
    mountedPassengers: [],
  };
}

function createBotConfig(stage: StageNumber, slotIndex: number): BotSimConfig {
  const stageScale = 1 + (stage - 1) * 0.04;
  return {
    cruiseSpeed: (24.5 + Math.random() * 5.2) * stageScale,
    burstBias: 0.4 + Math.random() * 0.5,
    laneFreq: 0.45 + Math.random() * 0.6,
    laneAmp: 1.6 + Math.random() * 2.5,
    lanePhase: slotIndex * 1.15 + Math.random() * Math.PI,
    skillScoreRate: 28 + Math.random() * 14,
    nextMountZ: 280 + Math.random() * 440,
    slowdownUntilElapsed: 0,
  };
}

function resetStagePositionsForRoom(room: InternalRoom): void {
  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  for (const r of room.racers) {
    r.stageZ = 0;
    r.laneOffset = getStartingGridLaneOffset(r.slotIndex);
    r.yawAngle = 0;
    r.rollAngle = 0;
    r.speed = 0;
    r.isDrifting = false;
    r.boostActive = false;
    r.stageScore = 0;
    r.stageTime = 0;
    r.stageFinished = false;
    r.stageCrashed = false;
    if (r.isBot) {
      room.botSims.set(r.id, createBotConfig(stage, r.slotIndex));
    }
  }
  room.stageFinalizeAt = null;
}

function finalizeRacerStageResult(
  room: InternalRoom,
  racer: MultiplayerRacerSlot,
  rawScore: number,
  rawTime: number,
  crashed: boolean
): void {
  if (racer.stageFinished) return;
  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  const clampedScore = Math.max(0, Math.round(rawScore)) + (crashed ? 0 : MULTIPLAYER_FINISH_BONUS);
  const clampedTime = crashed
    ? Math.max(Number(rawTime) || 0, MULTIPLAYER_DNF_TIME_PENALTY_SEC)
    : Math.max(5, Math.round((Number(rawTime) || 60) * 100) / 100);

  racer.stageZ = crashed ? racer.stageZ : STAGE_TARGET_METERS;
  racer.stageScore = clampedScore;
  racer.stageTime = clampedTime;
  racer.stageFinished = true;
  racer.stageCrashed = crashed;
  racer.speed = 0;
  racer.isDrifting = false;
  racer.boostActive = false;

  racer.carriedScore += clampedScore;
  racer.carriedTime = Math.round((racer.carriedTime + clampedTime) * 100) / 100;
  racer.totalScore = racer.carriedScore;
  racer.totalTime = racer.carriedTime;
  racer.stagesCompleted = room.currentStageIndex + 1;
  racer.stageResults.push({
    stageIndex: room.currentStageIndex,
    stage,
    score: clampedScore,
    time: clampedTime,
    crashed,
  });
}

function finalizeRemainingBotsAndCheckStageComplete(room: InternalRoom): boolean {
  const humans = room.racers.filter((r) => !r.isBot && r.connected);
  if (humans.length === 0) return false;
  const allHumansDone = humans.every((h) => h.stageFinished);
  if (!allHumansDone) return false;

  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  // Estimate remaining bots proportionally when all human players have finished
  const elapsedSec =
    room.stageStartedAt !== null ? Math.max(5, (Date.now() - room.stageStartedAt) / 1000) : 75;
  for (const r of room.racers) {
    if (r.isBot && !r.stageFinished) {
      const cfg = room.botSims.get(r.id);
      const speedEst = Math.max(18, cfg?.cruiseSpeed || 26);
      const remainingMeters = Math.max(0, STAGE_TARGET_METERS - r.stageZ);
      const estFinishTime = elapsedSec + remainingMeters / speedEst;
      const estExtraScore = Math.round(remainingMeters * 0.95);
      const extraMounts = Math.min(2, Math.floor(remainingMeters / 750));
      for (let k = 0; k < extraMounts; k++) {
        if (r.mountedPassengers.length < MAX_MOUNTED_PASSENGERS) {
          r.mountedPassengers.push(pickStageObstaclePassenger(stage));
        }
      }
      finalizeRacerStageResult(room, r, r.stageScore + estExtraScore, estFinishTime, false);
    }
  }

  // Stamp authoritative 1..N stage placement onto every participant's stageResults entry
  const stageParticipants = room.racers
    .map((r) => ({
      r,
      entry: r.stageResults.find((e) => e.stageIndex === room.currentStageIndex),
    }))
    .filter((item): item is { r: MultiplayerRacerSlot; entry: NonNullable<typeof item.entry> } =>
      Boolean(item.entry)
    )
    .sort((a, b) => {
      if (a.entry.crashed !== b.entry.crashed) return a.entry.crashed ? 1 : -1;
      if (Math.abs(a.entry.time - b.entry.time) > 0.0001) return a.entry.time - b.entry.time;
      return a.r.joinedAt - b.r.joinedAt;
    });
  stageParticipants.forEach((item, idx) => {
    item.entry.rank = idx + 1;
  });

  const isFinalStage = room.currentStageIndex >= MULTIPLAYER_STAGES_COUNT - 1;
  room.phase = isFinalStage ? 'tournament_over' : 'stage_results';
  room.stageFinalizeAt = null;
  return true;
}

function startCountdownForStage(room: InternalRoom, stageIndex: number): void {
  room.currentStageIndex = Math.max(0, Math.min(MULTIPLAYER_STAGES_COUNT - 1, stageIndex));
  resetStagePositionsForRoom(room);
  room.phase = 'countdown';
  room.countdownEndsAt = Date.now() + COUNTDOWN_DURATION_MS;
  room.stageStartedAt = null;
  room.lastActivityAt = Date.now();
}

function addOneBotToRoom(room: InternalRoom): MultiplayerRacerSlot | null {
  if (room.racers.length >= MAX_ROOM_RACERS) return null;
  const slotIndex = findNextAvailableSlotIndex(room);
  const botProfile = generateBotProfile(
    room.racers.map((r) => r.name),
    slotIndex
  );
  const colorHex = findNextAvailableColor(room, slotIndex);
  const botId = nextId('bot');
  const bot = createRacerSlot({
    id: botId,
    name: botProfile.name,
    isBot: true,
    isHost: false,
    countryCode: botProfile.countryCode,
    slotIndex,
    colorHex,
  });
  room.racers.push(bot);
  const stage = room.selectedStages[room.currentStageIndex] ?? 1;
  room.botSims.set(botId, createBotConfig(stage, slotIndex));
  return bot;
}

function removeClientFromCurrentRoom(client: ClientConn): void {
  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  client.roomId = null;
  if (!room) return;

  const idx = room.racers.findIndex((r) => r.id === client.id);
  if (idx >= 0) {
    room.racers.splice(idx, 1);
  }

  const remainingHumans = room.racers.filter((r) => !r.isBot && r.connected);
  if (remainingHumans.length === 0) {
    rooms.delete(room.roomId);
    codeToRoomId.delete(room.code);
    broadcastPublicRooms();
    return;
  }

  if (room.hostId === client.id) {
    const newHost = remainingHumans[0];
    room.hostId = newHost.id;
    newHost.isHost = true;
    newHost.ready = true;
  }

  if (room.phase === 'racing') {
    finalizeRemainingBotsAndCheckStageComplete(room);
  }

  room.lastActivityAt = Date.now();
  broadcastRoomState(room);
  broadcastPublicRooms();
}

function handleMessage(client: ClientConn, msg: ClientToServerMessage): void {
  switch (msg.type) {
    case 'LIST_ROOMS': {
      sendToClient(client, { type: 'PUBLIC_ROOMS', rooms: getPublicRoomSummaries() });
      return;
    }

    case 'CREATE_ROOM': {
      removeClientFromCurrentRoom(client);
      const visibility: RoomVisibility = msg.visibility === 'private' ? 'private' : 'public';
      const playerName = sanitizeDisplayName(msg.playerName, 'Player');
      const countryCode = sanitizeCountryCode(msg.countryCode);
      client.playerName = playerName;
      client.countryCode = countryCode;

      const roomName = sanitizeDisplayName(
        msg.roomName,
        `${playerName}'s Rally`
      ).slice(0, 28);
      const selectedStages = sanitizeSelectedStages(msg.selectedStages);
      const roomId = nextId('room');
      const code = generateRoomCode(new Set(codeToRoomId.keys()));

      const hostRacer = createRacerSlot({
        id: client.id,
        name: playerName,
        isBot: false,
        isHost: true,
        countryCode,
        slotIndex: 0,
        colorHex: RACER_COLOR_PALETTE[0],
      });

      const room: InternalRoom = {
        roomId,
        code,
        name: roomName,
        visibility,
        hostId: client.id,
        phase: 'waiting',
        selectedStages,
        currentStageIndex: 0,
        immortalMode: Boolean(msg.immortalMode),
        countdownEndsAt: null,
        stageStartedAt: null,
        countdownSecondsRemaining: null,
        racers: [hostRacer],
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
        botSims: new Map(),
        stageFinalizeAt: null,
      };

      rooms.set(roomId, room);
      codeToRoomId.set(code, roomId);
      client.roomId = roomId;

      sendToClient(client, {
        type: 'ROOM_STATE',
        room: toPublicRoomState(room),
        youId: client.id,
      });
      broadcastPublicRooms();
      return;
    }

    case 'JOIN_ROOM': {
      const targetId =
        msg.roomId ||
        (msg.code ? codeToRoomId.get(String(msg.code).trim().toUpperCase()) : undefined);
      const room = targetId ? rooms.get(targetId) : undefined;
      if (!room) {
        sendToClient(client, {
          type: 'ERROR',
          message: 'Room not found. Please check the room code and try again.',
        });
        return;
      }
      if (room.racers.length >= MAX_ROOM_RACERS) {
        sendToClient(client, {
          type: 'ERROR',
          message: 'This room is full (8/8 players).',
        });
        return;
      }
      if (room.phase !== 'waiting') {
        sendToClient(client, {
          type: 'ERROR',
          message: 'This race is already in progress. Please wait or join another room.',
        });
        return;
      }

      if (client.roomId === room.roomId) {
        sendToClient(client, {
          type: 'ROOM_STATE',
          room: toPublicRoomState(room),
          youId: client.id,
        });
        return;
      }

      removeClientFromCurrentRoom(client);

      const playerName = sanitizeDisplayName(msg.playerName, 'Racer');
      const countryCode = sanitizeCountryCode(msg.countryCode);
      client.playerName = playerName;
      client.countryCode = countryCode;

      const slotIndex = findNextAvailableSlotIndex(room);
      const colorHex = findNextAvailableColor(room, slotIndex);
      const racer = createRacerSlot({
        id: client.id,
        name: playerName,
        isBot: false,
        isHost: false,
        countryCode,
        slotIndex,
        colorHex,
      });

      room.racers.push(racer);
      room.lastActivityAt = Date.now();
      client.roomId = room.roomId;

      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'LEAVE_ROOM': {
      removeClientFromCurrentRoom(client);
      sendToClient(client, { type: 'LEFT_ROOM' });
      sendToClient(client, { type: 'PUBLIC_ROOMS', rooms: getPublicRoomSummaries() });
      return;
    }

    case 'UPDATE_PROFILE': {
      client.playerName = sanitizeDisplayName(msg.playerName, client.playerName || 'Racer');
      client.countryCode = sanitizeCountryCode(msg.countryCode);
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room) return;
      const racer = room.racers.find((r) => r.id === client.id);
      if (!racer) return;
      racer.name = client.playerName;
      racer.countryCode = client.countryCode;
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'TOGGLE_READY': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.phase !== 'waiting') return;
      const racer = room.racers.find((r) => r.id === client.id);
      if (!racer) return;
      racer.ready = typeof msg.ready === 'boolean' ? msg.ready : !racer.ready;
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      return;
    }

    case 'ADD_BOT': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      const added = addOneBotToRoom(room);
      if (!added) {
        sendToClient(client, { type: 'ERROR', message: 'This room is full (8/8 racers).' });
        return;
      }
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'FILL_BOTS': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      while (room.racers.length < MAX_ROOM_RACERS) {
        if (!addOneBotToRoom(room)) break;
      }
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'REMOVE_BOT': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      const idx = msg.botId
        ? room.racers.findIndex((r) => r.id === msg.botId && r.isBot)
        : [...room.racers].reverse().findIndex((r) => r.isBot);
      const actualIdx = msg.botId ? idx : idx >= 0 ? room.racers.length - 1 - idx : -1;
      if (actualIdx >= 0) {
        const [removed] = room.racers.splice(actualIdx, 1);
        room.botSims.delete(removed.id);
        room.lastActivityAt = Date.now();
        broadcastRoomState(room);
        broadcastPublicRooms();
      }
      return;
    }

    case 'UPDATE_STAGES': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      room.selectedStages = sanitizeSelectedStages(msg.selectedStages);
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'UPDATE_IMMORTAL_MODE': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      room.immortalMode = Boolean(msg.immortalMode);
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'START_MATCH': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'waiting') return;
      for (const r of room.racers) {
        r.carriedScore = 0;
        r.carriedTime = 0;
        r.totalScore = 0;
        r.totalTime = 0;
        r.stagesCompleted = 0;
        r.stageResults = [];
        r.mountedPassengers = [];
      }
      startCountdownForStage(room, 0);
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }

    case 'STAGE_TELEMETRY': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.phase !== 'racing') return;
      if (msg.stageIndex !== room.currentStageIndex) return;
      const racer = room.racers.find((r) => r.id === client.id);
      if (!racer || racer.stageFinished) return;

      racer.stageZ = Math.max(0, Math.min(STAGE_TARGET_METERS, Number(msg.stageZ) || 0));
      racer.laneOffset = Math.max(-7.5, Math.min(7.5, Number(msg.laneOffset) || 0));
      racer.yawAngle = Math.max(-1.2, Math.min(1.2, Number(msg.yawAngle) || 0));
      racer.rollAngle = Math.max(-0.8, Math.min(0.8, Number(msg.rollAngle) || 0));
      racer.speed = Math.max(0, Math.min(70, Number(msg.speed) || 0));
      racer.isDrifting = Boolean(msg.isDrifting);
      racer.boostActive = Boolean(msg.boostActive);
      racer.stageScore = Math.max(0, Math.min(9999999, Math.round(Number(msg.stageScore) || 0)));
      racer.stageTime = Math.max(0, Math.min(3600, Number(msg.stageTime) || 0));
      racer.totalScore = racer.carriedScore + racer.stageScore;
      racer.totalTime = Math.round((racer.carriedTime + racer.stageTime) * 100) / 100;
      if (Array.isArray(msg.mountedPassengers)) {
        racer.mountedPassengers = sanitizeMountedPassengers(msg.mountedPassengers);
      }
      room.lastActivityAt = Date.now();
      return;
    }

    case 'STAGE_FINISHED': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || (room.phase !== 'racing' && room.phase !== 'countdown')) return;
      if (msg.stageIndex !== room.currentStageIndex) return;
      const racer = room.racers.find((r) => r.id === client.id);
      if (!racer || racer.stageFinished) return;

      if (Array.isArray(msg.mountedPassengers)) {
        racer.mountedPassengers = sanitizeMountedPassengers(msg.mountedPassengers);
      }
      finalizeRacerStageResult(
        room,
        racer,
        Math.min(9999999, Number(msg.stageScore) || racer.stageScore),
        Number(msg.stageTime) || racer.stageTime,
        Boolean(msg.crashed)
      );
      room.lastActivityAt = Date.now();
      finalizeRemainingBotsAndCheckStageComplete(room);
      broadcastRoomState(room);
      return;
    }

    case 'NEXT_STAGE': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id || room.phase !== 'stage_results') return;
      const nextIdx = room.currentStageIndex + 1;
      if (nextIdx >= MULTIPLAYER_STAGES_COUNT) {
        room.phase = 'tournament_over';
        broadcastRoomState(room);
        return;
      }
      startCountdownForStage(room, nextIdx);
      broadcastRoomState(room);
      return;
    }

    case 'RESTART_TOURNAMENT': {
      if (!client.roomId) return;
      const room = rooms.get(client.roomId);
      if (!room || room.hostId !== client.id) return;
      room.phase = 'waiting';
      room.currentStageIndex = 0;
      room.countdownEndsAt = null;
      room.stageStartedAt = null;
      for (const r of room.racers) {
        r.ready = r.isBot || r.isHost;
        r.carriedScore = 0;
        r.carriedTime = 0;
        r.totalScore = 0;
        r.totalTime = 0;
        r.stagesCompleted = 0;
        r.stageResults = [];
        r.mountedPassengers = [];
      }
      resetStagePositionsForRoom(room);
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      broadcastPublicRooms();
      return;
    }
  }
}

// Authoritative 20Hz Multiplayer Race & Bot Simulation Loop
let lastTickMs = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, Math.max(0.01, (now - lastTickMs) / 1000));
  lastTickMs = now;

  for (const room of rooms.values()) {
    if (room.phase === 'countdown') {
      if (room.countdownEndsAt !== null && now >= room.countdownEndsAt) {
        room.phase = 'racing';
        room.countdownEndsAt = null;
        room.stageStartedAt = now;
      }
      broadcastRoomState(room);
      continue;
    }

    if (room.phase === 'racing') {
      const raceElapsed =
        room.stageStartedAt !== null ? Math.max(0, (now - room.stageStartedAt) / 1000) : 0;

      const activeStage = room.selectedStages[room.currentStageIndex] ?? 1;
      for (const r of room.racers) {
        if (!r.isBot || r.stageFinished) continue;
        const cfg = room.botSims.get(r.id) || createBotConfig(activeStage, r.slotIndex);
        room.botSims.set(r.id, cfg);

        const burstWave = Math.sin(raceElapsed * 0.85 + cfg.lanePhase);
        const boosting =
          raceElapsed >= cfg.slowdownUntilElapsed && burstWave > 1 - cfg.burstBias * 0.45;
        const slowFactor =
          raceElapsed < cfg.slowdownUntilElapsed ? 0.64 : boosting ? 1.24 : 1.0;
        const targetSpeed = cfg.cruiseSpeed * slowFactor;
        r.speed = r.speed + (targetSpeed - r.speed) * Math.min(1, dt * 3.5);
        r.stageZ = Math.min(STAGE_TARGET_METERS, r.stageZ + r.speed * dt);
        r.stageTime = raceElapsed;

        if (r.stageZ >= cfg.nextMountZ && r.stageZ < STAGE_TARGET_METERS - 60) {
          if (r.mountedPassengers.length < MAX_MOUNTED_PASSENGERS) {
            r.mountedPassengers.push(pickStageObstaclePassenger(activeStage));
          }
          cfg.nextMountZ += 380 + Math.random() * 520;
          cfg.slowdownUntilElapsed = raceElapsed + 1.05;
          r.speed *= 0.68;
        }

        const targetLane =
          Math.sin(raceElapsed * cfg.laneFreq + cfg.lanePhase) * cfg.laneAmp;
        const laneDelta = targetLane - r.laneOffset;
        r.laneOffset += laneDelta * Math.min(1, dt * 2.2);
        r.isDrifting = Math.abs(laneDelta) > 1.25;
        r.boostActive = boosting;
        r.yawAngle = Math.max(-0.35, Math.min(0.35, laneDelta * -0.14));
        r.rollAngle = Math.max(-0.18, Math.min(0.18, laneDelta * 0.08));

        const driftBonus = r.isDrifting ? 22 : 0;
        const boostBonus = boosting ? 14 : 0;
        r.stageScore = Math.round(
          r.stageScore + (cfg.skillScoreRate + driftBonus + boostBonus) * dt
        );
        r.totalScore = r.carriedScore + r.stageScore;
        r.totalTime = Math.round((r.carriedTime + r.stageTime) * 100) / 100;

        if (r.stageZ >= STAGE_TARGET_METERS) {
          finalizeRacerStageResult(room, r, r.stageScore, raceElapsed, false);
        }
      }

      finalizeRemainingBotsAndCheckStageComplete(room);
      broadcastRoomState(room);
    }
  }
}, 50);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, clients: clients.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
        self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', (event) => {
          event.waitUntil(
            caches.keys()
              .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
              .then(() => self.registration.unregister())
              .then(() => self.clients.claim())
          );
        });
      `);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: { server, path: '/vite-hmr' },
        ws: { server, path: '/vite-hmr' },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      if (reqUrl.pathname === '/vite-hmr') {
        return;
      }
    } catch {
      // ignore malformed URL
    }
    socket.destroy();
  });

  wss.on('connection', (ws) => {
    const clientId = nextId('player');
    const conn: ClientConn = {
      id: clientId,
      ws,
      roomId: null,
      playerName: 'Racer',
      countryCode: 'th',
    };
    clients.set(clientId, conn);

    sendToClient(conn, {
      type: 'CONNECTED',
      clientId,
      publicRooms: getPublicRoomSummaries(),
    });

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const parsed = JSON.parse(text) as ClientToServerMessage;
        if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
          handleMessage(conn, parsed);
        }
      } catch {
        sendToClient(conn, { type: 'ERROR', message: 'Invalid request payload.' });
      }
    });

    ws.on('close', () => {
      removeClientFromCurrentRoom(conn);
      clients.delete(clientId);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Tuk-Tuk Rally Drift server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flag,
  Globe,
  Home,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatRallyTime } from '../game/trackMath';
import { getCountryFlagUrl } from '../data/countries';
import type { StageNumber } from '../game/types';
import {
  ALL_AVAILABLE_STAGES,
  DEFAULT_MULTIPLAYER_STAGES,
  MAX_ROOM_RACERS,
  MULTIPLAYER_STAGES_COUNT,
  computeTournamentStandingsMeta,
  sortMultiplayerStandings,
  type MultiplayerRoomState,
  type MultiplayerRoomSummary,
  type RoomVisibility,
  type TournamentStandingMeta,
} from '../game/multiplayerTypes';
import {
  CHECKERED_HEADER_BG,
  HOME_COBALT_CARD_STYLE,
  HOME_CYAN_BTN_STYLE,
  HOME_GOLD_BTN_STYLE,
  HOME_GREEN_BTN_STYLE,
  HOME_NAVY_INSET_STYLE,
  HOME_ROSE_BTN_STYLE,
  HOME_ROYAL_BTN_STYLE,
} from './uiTheme';
import { STAGE_I18N, UI_TEXT, type AppLanguage } from '../i18n/translations';

interface MultiplayerModalProps {
  open: boolean;
  connected: boolean;
  connecting: boolean;
  youId: string | null;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  publicRooms: MultiplayerRoomSummary[];
  roomState: MultiplayerRoomState | null;
  errorMessage: string | null;
  playerName: string;
  countryCode: string;
  initialRoomCode?: string;
  language?: AppLanguage;
  onPlayerNameChange: (name: string) => void;
  onSignInGoogle: () => void;
  onClose: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (opts: {
    roomName: string;
    visibility: RoomVisibility;
    playerName: string;
    countryCode: string;
    selectedStages: StageNumber[];
    immortalMode?: boolean;
  }) => void;
  onJoinRoom: (opts: {
    roomId?: string;
    code?: string;
    playerName: string;
    countryCode: string;
  }) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onAddBot: () => void;
  onFillBots: () => void;
  onRemoveBot: (botId?: string) => void;
  onUpdateStages: (stages: StageNumber[]) => void;
  onUpdateImmortalMode: (immortalMode: boolean) => void;
  onStartMatch: () => void;
  onNextStage: () => void;
  onRestartTournament: () => void;
  onClearError: () => void;
}

function colorHexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  connected,
  connecting,
  youId,
  user,
  authLoading,
  authError,
  publicRooms,
  roomState,
  errorMessage,
  playerName,
  countryCode,
  initialRoomCode,
  language = 'en',
  onPlayerNameChange,
  onSignInGoogle,
  onClose,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onAddBot,
  onFillBots,
  onRemoveBot,
  onUpdateStages,
  onUpdateImmortalMode,
  onStartMatch,
  onNextStage,
  onRestartTournament,
  onClearError,
}) => {
  const t = UI_TEXT[language];
  const stageI18n = STAGE_I18N[language];
  const [roomNameInput, setRoomNameInput] = useState('');
  const [visibility, setVisibility] = useState<RoomVisibility>('public');
  const [immortalMode, setImmortalMode] = useState(false);
  const [draftStages, setDraftStages] = useState<[StageNumber, StageNumber, StageNumber, StageNumber]>(
    DEFAULT_MULTIPLAYER_STAGES
  );
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(0);
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomCode || '');
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const effectivePlayerName = playerName.trim() || 'TukTukRacer';
  const isHost = Boolean(roomState && youId && roomState.hostId === youId);
  const localRacer = useMemo(
    () => roomState?.racers.find((r) => r.id === youId) ?? null,
    [roomState, youId]
  );

  const standings = useMemo(
    () => (roomState ? sortMultiplayerStandings(roomState.racers) : []),
    [roomState]
  );

  const standingsMeta = useMemo(
    () =>
      roomState
        ? computeTournamentStandingsMeta(roomState.racers)
        : new Map<string, TournamentStandingMeta>(),
    [roomState]
  );

  const showResultsOrWaitingFinish =
    Boolean(roomState) &&
    (roomState!.phase === 'stage_results' ||
      roomState!.phase === 'tournament_over' ||
      (roomState!.phase === 'racing' && Boolean(localRacer?.stageFinished)));

  if (!open && !roomState) return null;

  if (
    roomState &&
    (roomState.phase === 'countdown' || (roomState.phase === 'racing' && !localRacer?.stageFinished))
  ) {
    return null;
  }

  const handleSelectStageCard = (
    stageNum: StageNumber,
    currentList: [StageNumber, StageNumber, StageNumber, StageNumber],
    applyFn: (next: [StageNumber, StageNumber, StageNumber, StageNumber]) => void
  ) => {
    const next: [StageNumber, StageNumber, StageNumber, StageNumber] = [...currentList] as [
      StageNumber,
      StageNumber,
      StageNumber,
      StageNumber,
    ];
    next[activeSlotIdx] = stageNum;
    applyFn(next);
    setActiveSlotIdx((prev) => (prev + 1) % MULTIPLAYER_STAGES_COUNT);
  };

  const handleRandomizeStages = (
    applyFn: (next: [StageNumber, StageNumber, StageNumber, StageNumber]) => void
  ) => {
    const pool = [...ALL_AVAILABLE_STAGES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const next: [StageNumber, StageNumber, StageNumber, StageNumber] = [
      pool[0],
      pool[1],
      pool[2],
      pool[3],
    ];
    applyFn(next);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice(label);
      window.setTimeout(() => setCopyNotice(null), 2200);
    } catch {
      setCopyNotice(text);
      window.setTimeout(() => setCopyNotice(null), 2600);
    }
  };

  // =========================================================================
  // VIEW 3 & 4: INTER-STAGE STANDINGS & NON-BLOCKING FINAL CHAMPION CELEBRATION
  // =========================================================================
  if (roomState && showResultsOrWaitingFinish) {
    const isFinalTournamentOver = roomState.phase === 'tournament_over';
    const isWaitingOthers = roomState.phase === 'racing';
    const currentStageNum =
      roomState.selectedStages[roomState.currentStageIndex] ?? roomState.selectedStages[0];
    const nextStageNum =
      roomState.currentStageIndex + 1 < MULTIPLAYER_STAGES_COUNT
        ? roomState.selectedStages[roomState.currentStageIndex + 1]
        : null;
    const champion = standings[0];
    const championMeta = champion ? standingsMeta.get(champion.id) : undefined;

    return (
      <div
        data-testid="multiplayer-standings-modal"
        className={
          isFinalTournamentOver
            ? 'pointer-events-none fixed inset-0 z-40 flex items-end justify-start p-2 sm:items-center sm:p-5 [@media(max-height:520px)]:p-1.5'
            : 'fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4'
        }
      >
        <div
          className={`pointer-events-auto flex flex-col overflow-hidden rounded-2xl text-white ${
            isFinalTournamentOver
              ? 'max-h-[72dvh] w-[min(94vw,460px)] sm:max-h-[88dvh] [@media(max-height:520px)]:max-h-[calc(100dvh-12px)] [@media(max-height:520px)]:w-[min(56vw,440px)]'
              : 'max-h-[calc(100dvh-16px)] w-full max-w-4xl sm:max-h-[92dvh]'
          }`}
          style={HOME_COBALT_CARD_STYLE}
        >
          {/* Header */}
          <div
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-cyan-300/30 px-3.5 py-2.5 sm:px-5 sm:py-3"
            style={CHECKERED_HEADER_BG}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Trophy
                className={`h-5 w-5 shrink-0 sm:h-6 sm:w-6 ${
                  isFinalTournamentOver ? 'text-amber-300' : 'text-cyan-200'
                }`}
              />
              <div className="min-w-0">
                <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                  {isFinalTournamentOver
                    ? t.mpWinnerTitle
                    : isWaitingOthers
                      ? t.mpWaitingOthersTitle(roomState.currentStageIndex + 1, MULTIPLAYER_STAGES_COUNT)
                      : t.mpStandingsTitle(roomState.currentStageIndex + 1, MULTIPLAYER_STAGES_COUNT)}
                </h2>
                <p className="truncate text-[11px] text-cyan-100">
                  {stageI18n[currentStageNum].title} · {t.roomLabel} {roomState.name} ({roomState.code})
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="leave-mp-standings-btn"
              data-gamepad-default={(!isFinalTournamentOver && !isHost) || isWaitingOthers ? 'true' : undefined}
              onClick={onLeaveRoom}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-300/40 bg-blue-950/65 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.leave}</span>
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-4">
            {/* Final Champion Banner */}
            {isFinalTournamentOver && champion && (
              <div
                data-testid="mp-champion-banner"
                className="flex flex-col items-center justify-between gap-2 rounded-xl border border-amber-300/85 bg-gradient-to-r from-amber-500/30 via-yellow-400/20 to-cyan-500/25 px-3.5 py-2.5 sm:flex-row"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-lg">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                      {t.championBannerTitle}
                    </div>
                    <div className="flex items-center gap-2 font-rally text-lg font-extrabold text-white">
                      <img
                        src={getCountryFlagUrl(champion.countryCode)}
                        alt={champion.countryCode}
                        className="h-4 w-6 rounded-[2px] border border-white/40 object-cover"
                      />
                      <span>{champion.name}</span>
                      {champion.isBot && (
                        <span className="rounded bg-violet-500/35 px-1.5 py-0.5 text-[10px] font-bold text-violet-100">
                          {t.botTag}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-center sm:text-right">
                  <div className="font-mono-rally text-lg font-extrabold text-amber-200 tabular-nums">
                    {t.avgRankLabel}: #{championMeta ? championMeta.avgRank.toFixed(2) : '—'}
                  </div>
                  <div className="font-mono-rally text-[11px] text-cyan-100 tabular-nums">
                    {t.firstWinsLabel}: {championMeta?.firstPlaceCount ?? 0} · {t.totalTimeLabel}:{' '}
                    {formatRallyTime(champion.totalTime)}
                  </div>
                </div>
              </div>
            )}

            {/* Placement & Tie-breaker Notice */}
            {!isFinalTournamentOver && (
              <div
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] text-cyan-100 sm:text-xs"
                style={HOME_NAVY_INSET_STYLE}
              >
                <span>{t.rankingRuleNotice}</span>
                {isWaitingOthers && (
                  <span className="shrink-0 font-semibold text-amber-300">{t.racingStatus}</span>
                )}
              </div>
            )}

            {/* Standings Table */}
            <div className="overflow-x-auto rounded-xl" style={HOME_NAVY_INSET_STYLE}>
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-cyan-300/20 text-[11px] text-cyan-200">
                    <th className="px-2.5 py-2">#</th>
                    <th className="px-2 py-2">{t.racerColMp}</th>
                    <th className="px-2 py-2 text-center">{t.stageRanksCol}</th>
                    {!isFinalTournamentOver && (
                      <th className="px-2 py-2 text-right">
                        {t.stageCol(roomState.currentStageIndex + 1)}
                      </th>
                    )}
                    <th className="px-2 py-2 text-right">{t.avgRankCol}</th>
                    <th className="px-2 py-2 text-right">{t.winsCol}</th>
                    <th className="px-2.5 py-2 text-right">{t.totalTimeCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((racer, idx) => {
                    const isYou = racer.id === youId;
                    const rank = idx + 1;
                    const meta = standingsMeta.get(racer.id);
                    return (
                      <tr
                        key={racer.id}
                        data-testid={`mp-standing-row-${idx}`}
                        className={`border-b border-cyan-300/10 last:border-b-0 ${
                          isYou ? 'bg-cyan-500/25 text-cyan-50' : ''
                        }`}
                      >
                        <td className="font-mono-rally px-2.5 py-2 font-bold">
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] sm:h-6 sm:w-6 sm:text-xs ${
                              rank === 1
                                ? 'bg-amber-400 text-slate-950'
                                : rank === 2
                                  ? 'bg-slate-200 text-slate-950'
                                  : rank === 3
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-blue-950 text-cyan-200'
                            }`}
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/60 sm:h-3 sm:w-3"
                              style={{ backgroundColor: colorHexToCss(racer.colorHex) }}
                            />
                            <img
                              src={getCountryFlagUrl(racer.countryCode)}
                              alt={racer.countryCode}
                              className="h-3.5 w-5 shrink-0 rounded-[2px] border border-white/25 object-cover"
                            />
                            <span className="max-w-[105px] truncate font-semibold text-white sm:max-w-[160px]">
                              {racer.name}
                            </span>
                            {isYou && (
                              <span className="rounded bg-cyan-400/25 px-1 py-0.5 text-[9px] font-bold text-cyan-200">
                                {t.youBadge}
                              </span>
                            )}
                            {racer.isBot && (
                              <span className="rounded bg-violet-500/30 px-1 py-0.5 text-[9px] font-bold text-violet-100">
                                {t.botTag}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            {Array.from({ length: MULTIPLAYER_STAGES_COUNT }).map((_, sIdx) => {
                              const sr = meta?.stageRanks.find((entry) => entry.stageIndex === sIdx);
                              if (!sr) {
                                return (
                                  <span
                                    key={sIdx}
                                    className="font-mono-rally inline-flex h-5 min-w-[22px] items-center justify-center rounded border border-cyan-300/20 bg-blue-950/60 px-1 text-[10px] text-cyan-300/45"
                                  >
                                    —
                                  </span>
                                );
                              }
                              const pillStyle = sr.crashed
                                ? 'border-red-400/45 bg-red-950/75 text-red-200'
                                : sr.rank === 1
                                  ? 'border-amber-300 bg-amber-400 text-slate-950 font-extrabold'
                                  : sr.rank === 2
                                    ? 'border-slate-200/80 bg-slate-200/90 text-slate-950 font-bold'
                                    : sr.rank === 3
                                      ? 'border-amber-500/70 bg-amber-700/85 text-white font-bold'
                                      : 'border-cyan-300/35 bg-blue-900/80 text-cyan-100';
                              return (
                                <span
                                  key={sIdx}
                                  title={`Stage ${sIdx + 1}: #${sr.rank}${sr.crashed ? ' (DNF)' : ''}`}
                                  className={`font-mono-rally inline-flex h-5 min-w-[24px] items-center justify-center rounded border px-1 text-[10px] tabular-nums ${pillStyle}`}
                                >
                                  #{sr.rank}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        {!isFinalTournamentOver && (
                          <td className="font-mono-rally px-2 py-2 text-right tabular-nums">
                            {racer.stageFinished ? (
                              racer.stageCrashed ? (
                                <span className="text-red-300">{t.dnfTag}</span>
                              ) : (
                                <span className="text-emerald-300">
                                  {formatRallyTime(racer.stageTime)}
                                </span>
                              )
                            ) : (
                              <span className="text-amber-300">{Math.round(racer.stageZ)}m</span>
                            )}
                          </td>
                        )}
                        <td className="font-mono-rally px-2 py-2 text-right font-extrabold text-amber-300 tabular-nums">
                          {meta && meta.stagesCompleted > 0 ? `#${meta.avgRank.toFixed(2)}` : '—'}
                        </td>
                        <td className="font-mono-rally px-2 py-2 text-right font-bold text-emerald-300 tabular-nums">
                          {meta ? meta.firstPlaceCount : 0}
                        </td>
                        <td className="font-mono-rally px-2.5 py-2 text-right text-cyan-100 tabular-nums">
                          {formatRallyTime(racer.totalTime)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-cyan-300/25 px-3.5 py-2.5 sm:px-5 sm:py-3">
            {isFinalTournamentOver ? (
              <>
                <button
                  type="button"
                  data-gamepad-default={!isHost ? 'true' : undefined}
                  onClick={onLeaveRoom}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.01] active:scale-95 sm:text-sm"
                  style={HOME_ROYAL_BTN_STYLE}
                >
                  <Home className="h-4 w-4 text-amber-200" />
                  <span>{t.leaveRoomBtn}</span>
                </button>
                {isHost ? (
                  <button
                    type="button"
                    data-testid="mp-restart-tournament-btn"
                    data-gamepad-default="true"
                    onClick={onRestartTournament}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2 font-rally text-sm font-extrabold text-slate-950 transition-transform hover:scale-[1.01] active:scale-95"
                    style={HOME_GOLD_BTN_STYLE}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t.backToLobbyBtn}</span>
                  </button>
                ) : (
                  <div className="text-xs font-semibold text-cyan-100">{t.waitingHostLobby}</div>
                )}
              </>
            ) : isWaitingOthers ? (
              <div className="flex w-full items-center justify-between text-xs text-cyan-100">
                <span>{t.waitingOthersFinish(roomState.currentStageIndex + 1)}</span>
                <span className="font-mono-rally text-amber-300">
                  {roomState.racers.filter((r) => r.stageFinished).length}/{roomState.racers.length}{' '}
                  {t.finTag}
                </span>
              </div>
            ) : (
              <>
                <div className="text-xs text-cyan-100">
                  {nextStageNum
                    ? `${t.nextStageLabel}: ${stageI18n[nextStageNum].title}`
                    : t.preparingFinalResults}
                </div>
                {isHost ? (
                  <button
                    type="button"
                    data-testid="mp-next-stage-btn"
                    data-gamepad-default="true"
                    onClick={onNextStage}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 font-rally text-sm font-extrabold text-slate-950 transition-transform hover:scale-[1.01] active:scale-95"
                    style={HOME_GOLD_BTN_STYLE}
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    <span>
                      {t.startStageBtn(roomState.currentStageIndex + 2, MULTIPLAYER_STAGES_COUNT)}
                    </span>
                  </button>
                ) : (
                  <div
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold text-cyan-100"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    {t.waitingHostStart(roomState.currentStageIndex + 2)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ROOM WAITING LOBBY (UP TO 8 RACERS, BOTS, 4-STAGE SELECTOR FROM 8)
  // =========================================================================
  if (roomState && roomState.phase === 'waiting') {
    const emptySlotsCount = Math.max(0, MAX_ROOM_RACERS - roomState.racers.length);
    const botCount = roomState.racers.filter((r) => r.isBot).length;
    const readyHumans = roomState.racers.filter((r) => !r.isBot && r.ready).length;
    const totalHumans = roomState.racers.filter((r) => !r.isBot).length;
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomState.code}`;

    return (
      <div
        data-testid="multiplayer-room-lobby"
        className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
      >
        <div
          className="flex max-h-[calc(100dvh-16px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl text-white sm:max-h-[92dvh]"
          style={HOME_COBALT_CARD_STYLE}
        >
          {/* Room Header */}
          <div
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-cyan-300/30 px-3.5 py-2.5 sm:px-5 sm:py-3"
            style={CHECKERED_HEADER_BG}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-blue-950/80 text-amber-300">
                {roomState.visibility === 'private' ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <Globe className="h-5 w-5 text-cyan-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                    {roomState.name}
                  </h2>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      roomState.visibility === 'private'
                        ? 'bg-amber-400/25 text-amber-200'
                        : 'bg-cyan-400/25 text-cyan-100'
                    }`}
                  >
                    {roomState.visibility === 'private' ? t.privateBadge : t.publicBadge}
                  </span>
                  {roomState.immortalMode && (
                    <span
                      data-testid="lobby-immortal-badge"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300/60 bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200"
                    >
                      <ShieldCheck className="h-3 w-3" />
                      <span>{t.immortalBadge}</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-cyan-100">
                  {t.racersCountLabel(roomState.racers.length, MAX_ROOM_RACERS, MULTIPLAYER_STAGES_COUNT)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div
                data-testid="room-code-badge"
                className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5"
                style={HOME_NAVY_INSET_STYLE}
              >
                <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                <span className="font-mono-rally text-sm font-extrabold tracking-widest text-amber-200">
                  {roomState.code}
                </span>
                <button
                  type="button"
                  data-testid="copy-room-code-btn"
                  onClick={() => void handleCopyText(roomState.code, t.copyCodeNotice)}
                  className="rounded bg-white/15 p-1 text-white hover:bg-white/25"
                  title="Copy room code"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyText(shareUrl, t.copyLinkNotice)}
                className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-white transition-transform active:scale-95"
                style={HOME_CYAN_BTN_STYLE}
              >
                {t.copyLinkBtn}
              </button>
              <button
                type="button"
                data-testid="leave-room-btn"
                onClick={onLeaveRoom}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white transition-transform active:scale-95"
                style={HOME_ROSE_BTN_STYLE}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.leave}</span>
              </button>
            </div>
          </div>

          {copyNotice && (
            <div className="shrink-0 bg-emerald-900/80 px-4 py-1.5 text-center text-xs font-semibold text-emerald-100">
              {copyNotice}
            </div>
          )}
          {errorMessage && (
            <div className="flex shrink-0 items-center justify-between bg-red-950/80 px-4 py-1.5 text-xs font-semibold text-red-200">
              <span>{errorMessage}</span>
              <button type="button" onClick={onClearError} className="underline">
                {t.close}
              </button>
            </div>
          )}

          {/* Body: Left = 8 Racers & Bot Controls | Right = 4-Stage Lineup Selector (From 8 Stages) */}
          <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3 sm:p-4 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left Column: 8 Racer Slots */}
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-rally text-sm font-bold text-amber-200">
                  <Users className="h-4 w-4" />
                  <span>{t.racersInRoom(roomState.racers.length, MAX_ROOM_RACERS)}</span>
                </div>
                {isHost && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="add-bot-btn"
                      disabled={roomState.racers.length >= MAX_ROOM_RACERS}
                      onClick={onAddBot}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-45"
                      style={HOME_ROYAL_BTN_STYLE}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t.addBot}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="fill-bots-btn"
                      disabled={roomState.racers.length >= MAX_ROOM_RACERS}
                      onClick={onFillBots}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-45"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>{t.fillBots}</span>
                    </button>
                    {botCount > 0 && (
                      <button
                        type="button"
                        data-testid="remove-bot-btn"
                        onClick={() => onRemoveBot()}
                        className="rounded-lg border border-cyan-300/35 bg-blue-950/75 px-2 py-1 text-xs font-semibold text-cyan-100 hover:bg-blue-900"
                      >
                        {t.removeBot}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {roomState.racers.map((r) => {
                  const isYou = r.id === youId;
                  return (
                    <div
                      key={r.id}
                      data-testid={`lobby-racer-slot-${r.slotIndex}`}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                      style={{
                        ...HOME_NAVY_INSET_STYLE,
                        border: isYou
                          ? '1.5px solid rgba(103, 232, 249, 0.9)'
                          : '1px solid rgba(56, 189, 248, 0.28)',
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/60"
                          style={{ backgroundColor: colorHexToCss(r.colorHex) }}
                        />
                        <img
                          src={getCountryFlagUrl(r.countryCode)}
                          alt={r.countryCode}
                          className="h-4 w-6 shrink-0 rounded-[2px] border border-white/25 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 truncate text-xs font-bold text-white sm:text-sm">
                            <span className="truncate">{r.name}</span>
                            {r.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-cyan-100/80">
                            {r.isBot ? (
                              <span className="text-violet-300">{t.botAiLabel}</span>
                            ) : isYou ? (
                              <span className="text-cyan-300">{t.youLabel}</span>
                            ) : (
                              <span>{t.playerLabel}</span>
                            )}
                            <span>·</span>
                            <span className={r.ready ? 'text-emerald-300' : 'text-amber-300'}>
                              {r.ready ? t.readyLabel : t.notReadyLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {r.isBot && isHost ? (
                        <button
                          type="button"
                          onClick={() => onRemoveBot(r.id)}
                          aria-label={`Remove bot ${r.name}`}
                          className="rounded-lg border border-cyan-300/35 bg-blue-950/75 p-1 text-cyan-100 hover:bg-red-900 hover:text-red-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : r.ready ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0 text-amber-300" />
                      )}
                    </div>
                  );
                })}

                {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                  <div
                    key={`empty_${idx}`}
                    className="flex items-center justify-center rounded-xl border border-dashed border-cyan-300/30 bg-blue-950/35 px-3 py-2.5 text-xs text-cyan-200/70"
                  >
                    {t.emptySlotLabel(roomState.racers.length + idx + 1)}
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: 4-Stage Lineup Selector (Choose 4 from 8 Stages) */}
            <div className="flex flex-col gap-2.5 rounded-xl p-3" style={HOME_NAVY_INSET_STYLE}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-rally text-sm font-bold text-cyan-200">
                  <Flag className="h-4 w-4" />
                  <span>{t.stageLineupTitle}</span>
                </div>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => handleRandomizeStages((next) => onUpdateStages(next))}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/40 bg-blue-900/75 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                  >
                    <Shuffle className="h-3 w-3" />
                    <span>{t.randomize4}</span>
                  </button>
                )}
              </div>

              {/* 4 Tournament Stage Slots */}
              <div className="grid grid-cols-2 gap-1.5">
                {roomState.selectedStages.map((stageNum, slotIdx) => {
                  const meta = stageI18n[stageNum];
                  const isEditingThisSlot = isHost && activeSlotIdx === slotIdx;
                  return (
                    <button
                      key={`slot_${slotIdx}`}
                      type="button"
                      disabled={!isHost}
                      onClick={() => isHost && setActiveSlotIdx(slotIdx)}
                      className={`flex flex-col rounded-xl border p-2 text-left transition-all ${
                        isEditingThisSlot
                          ? 'border-amber-300 bg-amber-500/25 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
                          : 'border-cyan-300/30 bg-blue-950/75 hover:border-cyan-300/70'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                        {t.stageSlotLabel(slotIdx + 1, isEditingThisSlot)}
                      </span>
                      <span className="truncate font-rally text-xs font-bold text-white sm:text-sm">
                        {meta.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* All 8 Available Stages for Host to Assign */}
              {isHost ? (
                <div className="space-y-1.5 border-t border-cyan-300/20 pt-2">
                  <div className="text-[11px] font-semibold text-amber-200">
                    {t.pickStageHint(activeSlotIdx + 1)}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ALL_AVAILABLE_STAGES.map((st) => {
                      const meta = stageI18n[st];
                      const countInLineup = roomState.selectedStages.filter((s) => s === st).length;
                      return (
                        <button
                          key={st}
                          type="button"
                          data-testid={`lobby-pick-stage-${st}`}
                          onClick={() =>
                            handleSelectStageCard(st, roomState.selectedStages, onUpdateStages)
                          }
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            countInLineup > 0
                              ? 'border-cyan-300/75 bg-cyan-500/25 text-white'
                              : 'border-cyan-300/25 bg-blue-950/70 text-cyan-100 hover:bg-blue-900/80'
                          }`}
                        >
                          <span className="truncate font-semibold">{meta.title}</span>
                          {countInLineup > 0 && (
                            <span className="shrink-0 rounded bg-cyan-400/30 px-1 text-[10px] font-bold text-cyan-100">
                              ×{countInLineup}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-cyan-100/80">{t.hostSelectsStagesHint}</p>
              )}

              {/* Host/Guest Immortal Mode Bar inside Waiting Lobby */}
              {isHost ? (
                <button
                  type="button"
                  data-testid="lobby-immortal-toggle"
                  onClick={() => onUpdateImmortalMode(!roomState.immortalMode)}
                  className={`mt-1 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                    roomState.immortalMode
                      ? 'border-emerald-300 bg-emerald-500/25 text-white'
                      : 'border-cyan-300/30 bg-blue-950/75 text-cyan-100 hover:bg-blue-900/80'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ShieldCheck
                      className={`h-4 w-4 shrink-0 ${
                        roomState.immortalMode ? 'text-emerald-300' : 'text-cyan-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{t.immortalModeTitle}</div>
                      <div className="truncate text-[10px] text-cyan-100/80">
                        {t.immortalModeDesc}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                      roomState.immortalMode
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-blue-900 text-cyan-200'
                    }`}
                  >
                    {roomState.immortalMode ? t.immortalOn : t.immortalOff}
                  </span>
                </button>
              ) : (
                <div className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-cyan-300/25 bg-blue-950/60 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-100">
                    <ShieldCheck
                      className={`h-4 w-4 ${
                        roomState.immortalMode ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    />
                    <span>{t.collisionRuleLabel}</span>
                  </span>
                  <span
                    className={`font-bold ${
                      roomState.immortalMode ? 'text-emerald-300' : 'text-cyan-200'
                    }`}
                  >
                    {roomState.immortalMode ? t.collisionImmortalText : t.collisionNormalText}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Room Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-cyan-300/25 px-3.5 py-2.5 sm:px-5 sm:py-3">
            <div className="text-xs text-cyan-100">
              {t.readyHumansText(readyHumans, totalHumans)}
              {roomState.racers.length < 2 && t.recommendBotHint}
            </div>

            {isHost ? (
              <button
                type="button"
                data-testid="start-multiplayer-match-btn"
                data-gamepad-default="true"
                onClick={onStartMatch}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-6 py-2 font-rally text-sm font-extrabold text-slate-950 transition-transform hover:scale-[1.01] active:scale-95 sm:flex-initial sm:text-base"
                style={HOME_GOLD_BTN_STYLE}
              >
                <Play className="h-4 w-4 fill-slate-950" />
                <span>{t.startMatchBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="toggle-ready-btn"
                data-gamepad-default="true"
                onClick={onToggleReady}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-6 py-2 font-rally text-sm font-bold transition-transform active:scale-95 sm:flex-initial sm:text-base ${
                  localRacer?.ready ? 'text-white' : 'text-slate-950'
                }`}
                style={localRacer?.ready ? HOME_GREEN_BTN_STYLE : HOME_GOLD_BTN_STYLE}
              >
                <Check className="h-4 w-4" />
                <span>{localRacer?.ready ? t.readyBtnActive : t.readyBtnIdle}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: MULTIPLAYER BROWSER, CREATE ROOM (PUBLIC / PRIVATE), JOIN BY CODE
  // =========================================================================
  return (
    <div
      data-testid="multiplayer-browser-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
    >
      <div
        className="flex max-h-[calc(100dvh-16px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl text-white sm:max-h-[92dvh]"
        style={HOME_COBALT_CARD_STYLE}
      >
        {/* Header */}
        <div
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-cyan-300/30 px-3.5 py-2.5 sm:px-5 sm:py-3"
          style={CHECKERED_HEADER_BG}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Users className="h-5 w-5 shrink-0 text-cyan-200 sm:h-6 sm:w-6" />
            <div className="min-w-0">
              <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                {t.mpBrowserTitle}
              </h2>
              <p className="truncate text-[11px] text-cyan-100">{t.mpBrowserSubtitle}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                connected
                  ? 'border-emerald-300/55 bg-emerald-950/65 text-emerald-200'
                  : connecting
                    ? 'border-amber-300/55 bg-amber-950/65 text-amber-200'
                    : 'border-red-400/55 bg-red-950/65 text-red-200'
              }`}
            >
              {connected ? t.onlineStatus : connecting ? t.connectingStatus : t.offlineStatus}
            </span>
            <button
              type="button"
              data-testid="close-multiplayer-btn"
              onClick={onClose}
              className="rounded-lg border border-cyan-300/40 bg-blue-950/65 p-1.5 text-white hover:bg-blue-900"
              aria-label="Close multiplayer lobby"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Racer Name & Flag Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-cyan-300/20 bg-blue-950/35 px-3.5 py-2 sm:px-5 sm:py-2.5">
          <div className="flex flex-1 items-center gap-2.5">
            <img
              src={getCountryFlagUrl(countryCode)}
              alt={countryCode}
              className="h-5 w-7 shrink-0 rounded-[3px] border border-white/40 object-cover"
            />
            <label htmlFor="mp-racer-name" className="text-xs font-bold text-cyan-100">
              {t.nameOnVehicleLabel}
            </label>
            <input
              id="mp-racer-name"
              data-testid="mp-player-name-input"
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder={t.racerNamePlaceholder}
              className="min-w-[140px] max-w-xs flex-1 rounded-lg border border-cyan-300/45 bg-blue-950/85 px-2.5 py-1 text-xs font-semibold text-white outline-none focus:border-amber-300 sm:text-sm"
            />
          </div>
          <div className="text-[11px] font-semibold text-amber-200">{t.mpBrowserRuleHint}</div>
        </div>

        {/* Google Sign-In Required Banner */}
        {(!user || !user.emailVerified) && (
          <div
            data-testid="mp-signin-banner"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/35 bg-amber-950/45 px-3.5 py-2 sm:px-5 sm:py-2.5"
          >
            <div className="min-w-0 flex-1 text-xs text-amber-100">
              <span className="font-bold text-amber-200">{t.googleSignInRequiredTitle}</span>{' '}
              <span>{t.googleSignInRequiredDesc}</span>
              {authError && <div className="mt-1 text-red-300">{authError}</div>}
            </div>
            <button
              type="button"
              data-testid="mp-google-signin-btn"
              data-gamepad-default="true"
              disabled={authLoading}
              onClick={onSignInGoogle}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-rally text-xs font-bold text-slate-950 shadow-md transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60 sm:py-2"
              style={HOME_GOLD_BTN_STYLE}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{authLoading ? t.signingIn : t.signInGoogle}</span>
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 bg-red-950/80 px-4 py-2 text-xs font-semibold text-red-200">
            <span>{errorMessage}</span>
            <div className="flex items-center gap-3">
              {(!user || !user.emailVerified) && (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onSignInGoogle}
                  className="rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-300"
                >
                  {t.signInGoogleShort}
                </button>
              )}
              <button type="button" onClick={onClearError} className="underline">
                {t.close}
              </button>
            </div>
          </div>
        )}

        {/* Main 2 Columns */}
        <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3 sm:gap-3.5 sm:p-4 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left: Public Room Browser */}
          <div className="flex flex-col gap-2.5 rounded-xl p-3" style={HOME_NAVY_INSET_STYLE}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-rally text-sm font-bold text-cyan-200">
                <Globe className="h-4 w-4" />
                <span>{t.publicRoomsTitle}</span>
              </div>
              <button
                type="button"
                data-testid="refresh-rooms-btn"
                onClick={onRefreshRooms}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/40 bg-blue-900/75 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.refresh}</span>
              </button>
            </div>

            {publicRooms.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-cyan-300/30 py-10 text-center">
                <Sparkles className="h-7 w-7 text-amber-300/85" />
                <p className="mt-2 text-xs font-semibold text-cyan-100 sm:text-sm">
                  {t.noPublicRooms}
                </p>
                <p className="mt-1 text-[11px] text-cyan-200/75">{t.createRoomHint}</p>
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto pr-0.5">
                {publicRooms.map((room) => {
                  const canJoin = room.phase === 'waiting' && room.playerCount < room.maxPlayers;
                  return (
                    <div
                      key={room.roomId}
                      data-testid={`public-room-card-${room.code}`}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-cyan-300/30 bg-blue-950/80 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-rally text-sm font-bold text-white">
                            {room.name}
                          </span>
                          <span className="font-mono-rally rounded bg-blue-900/90 px-1.5 py-0.5 text-[10px] text-amber-300">
                            {room.code}
                          </span>
                          {room.immortalMode && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                              <ShieldCheck className="h-3 w-3" />
                              {t.immortalBadge}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-cyan-100">
                          {t.hostLabel}: {room.hostName} · {t.stagesLabel}{' '}
                          {room.selectedStages.join('-')} ·{' '}
                          <span className="text-cyan-300">
                            {room.playerCount}/{room.maxPlayers} {t.carsUnit}
                          </span>
                          {room.botCount > 0 && (
                            <span className="text-violet-300"> ({t.botsLabel(room.botCount)})</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canJoin}
                        onClick={() =>
                          onJoinRoom({
                            roomId: room.roomId,
                            playerName: effectivePlayerName,
                            countryCode,
                          })
                        }
                        className="shrink-0 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                        style={canJoin ? HOME_GOLD_BTN_STYLE : undefined}
                      >
                        {room.phase !== 'waiting'
                          ? t.racingBadge
                          : room.playerCount >= room.maxPlayers
                            ? t.full8
                            : t.joinBtn}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Join Private Code + Create New Room */}
          <div className="flex flex-col gap-3">
            {/* Join by Private Room Code */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!joinCodeInput.trim()) return;
                onJoinRoom({
                  code: joinCodeInput.trim().toUpperCase(),
                  playerName: effectivePlayerName,
                  countryCode,
                });
              }}
              className="rounded-xl p-3"
              style={HOME_NAVY_INSET_STYLE}
            >
              <div className="flex items-center gap-1.5 font-rally text-sm font-bold text-amber-200">
                <KeyRound className="h-4 w-4" />
                <span>{t.joinByCodeTitle}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  data-testid="join-code-input"
                  maxLength={8}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder={t.joinCodePlaceholder}
                  className="font-mono-rally min-w-0 flex-1 rounded-xl border border-amber-300/45 bg-blue-950/90 px-3 py-2 text-sm font-bold tracking-widest text-amber-200 uppercase placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 outline-none focus:border-amber-300"
                />
                <button
                  type="submit"
                  data-testid="join-by-code-btn"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 font-rally text-xs font-bold text-white transition-transform active:scale-95 sm:text-sm"
                  style={HOME_CYAN_BTN_STYLE}
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{t.joinByCodeBtn}</span>
                </button>
              </div>
            </form>

            {/* Create New Room */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreateRoom({
                  roomName: roomNameInput.trim() || `${effectivePlayerName}'s Rally`,
                  visibility,
                  playerName: effectivePlayerName,
                  countryCode,
                  selectedStages: draftStages,
                  immortalMode,
                });
              }}
              className="flex flex-1 flex-col gap-2.5 rounded-xl p-3"
              style={HOME_NAVY_INSET_STYLE}
            >
              <div className="font-rally text-sm font-bold text-cyan-200">
                {t.createRoomTitle}
              </div>

              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <input
                  type="text"
                  data-testid="create-room-name-input"
                  maxLength={28}
                  value={roomNameInput}
                  onChange={(e) => setRoomNameInput(e.target.value)}
                  placeholder={t.roomNamePlaceholder(effectivePlayerName)}
                  className="min-w-0 rounded-xl border border-cyan-300/35 bg-blue-950/90 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-amber-300 sm:text-sm"
                />
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-cyan-300/30 bg-blue-950/80 p-1">
                  <button
                    type="button"
                    data-testid="visibility-public-btn"
                    onClick={() => setVisibility('public')}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      visibility === 'public'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-cyan-100 hover:bg-blue-900'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>{t.publicVis}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="visibility-private-btn"
                    onClick={() => setVisibility('private')}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      visibility === 'private'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-cyan-100 hover:bg-blue-900'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>{t.privateVis}</span>
                  </button>
                </div>
              </div>

              {/* Quick 4-stage lineup selector during creation (From 8 Stages) */}
              <div className="space-y-1.5 rounded-xl border border-cyan-300/20 bg-blue-950/60 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-200">
                    {t.pick4StagesLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRandomizeStages(setDraftStages)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-200 hover:underline"
                  >
                    <Shuffle className="h-3 w-3" />
                    <span>{t.randomWord}</span>
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {draftStages.map((st, idx) => (
                    <button
                      key={`draft_slot_${idx}`}
                      type="button"
                      onClick={() => setActiveSlotIdx(idx)}
                      className={`rounded-lg border px-1.5 py-1 text-center text-[10px] font-bold transition-colors ${
                        activeSlotIdx === idx
                          ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                          : 'border-cyan-300/25 bg-blue-950/80 text-cyan-100'
                      }`}
                    >
                      R{idx + 1}: {t.stagePrefix} {st}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                  {ALL_AVAILABLE_STAGES.map((st) => {
                    const meta = stageI18n[st];
                    return (
                      <button
                        key={`create_pick_${st}`}
                        type="button"
                        onClick={() => handleSelectStageCard(st, draftStages, setDraftStages)}
                        className="truncate rounded-lg border border-cyan-300/25 bg-blue-950/80 px-2 py-1 text-left text-[10px] font-semibold text-cyan-100 hover:border-cyan-300 hover:bg-blue-900"
                      >
                        {st}. {meta.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Immortal Mode Option */}
              <button
                type="button"
                data-testid="create-immortal-toggle"
                onClick={() => setImmortalMode((v) => !v)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                  immortalMode
                    ? 'border-emerald-300 bg-emerald-500/25 text-white'
                    : 'border-cyan-300/25 bg-blue-950/75 text-cyan-100 hover:bg-blue-900/80'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${
                      immortalMode ? 'text-emerald-300' : 'text-cyan-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{t.immortalModeTitle}</div>
                    <div className="truncate text-[10px] text-cyan-100/80">
                      {t.immortalModeDesc}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                    immortalMode
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-blue-900 text-cyan-200'
                  }`}
                >
                  {immortalMode ? t.immortalCreateOn : t.immortalCreateOff}
                </span>
              </button>

              <button
                type="submit"
                data-testid="create-room-submit-btn"
                data-gamepad-default={Boolean(user && user.emailVerified) ? 'true' : undefined}
                className="mt-auto flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-extrabold text-slate-950 transition-transform hover:scale-[1.01] active:scale-95"
                style={HOME_GOLD_BTN_STYLE}
              >
                <Plus className="h-4 w-4" />
                <span>{visibility === 'private' ? t.createPrivateBtn : t.createPublicBtn}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

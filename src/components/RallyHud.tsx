import React, { useRef, useState } from 'react';
import {
  Pause,
  RotateCcw,
  Gamepad2,
  Maximize2,
  Minimize2,
  Flame,
  Coins,
  Siren,
  Bomb,
  ShieldCheck,
  Camera,
  Clock,
  Wind,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatRallyTime } from '../game/trackMath';
import { findCountryByCode, getCountryFlagUrl } from '../data/countries';
import { sortLiveRacePositions } from '../game/multiplayerTypes';
import type { HudSnapshot, InputState } from '../game/types';
import { STAGE_I18N, UI_TEXT, type AppLanguage } from '../i18n/translations';

export interface MultiplayerHudInfo {
  roomCode: string;
  currentStageIndex: number;
  totalStages: number;
  immortalMode?: boolean;
  youId: string | null;
  racers: Array<{
    id: string;
    name: string;
    isBot: boolean;
    colorHex: number;
    stageZ: number;
    stageScore: number;
    stageTime: number;
    stageFinished: boolean;
    stageCrashed: boolean;
    totalScore: number;
    totalTime: number;
    joinedAt: number;
  }>;
}

interface RallyHudProps {
  hud: HudSnapshot;
  language?: AppLanguage;
  walletCoins: number;
  isFullscreen: boolean;
  showTouchControls: boolean;
  playerName: string | null;
  countryCode: string;
  multiplayerHud?: MultiplayerHudInfo | null;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onRestart: () => void;
  onToggleTouchControls: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
  onTriggerSiren: () => void;
  onTriggerBomb: () => void;
  onTriggerSlowMo: () => void;
  onTriggerNitro: () => void;
  onPointerSteer: (steer: number | null) => void;
  onToggleCameraView: () => void;
}

const COBALT_HUD_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(12, 42, 102, 0.78) 0%, rgba(7, 24, 62, 0.88) 100%)',
  border: '1.5px solid rgba(56, 189, 248, 0.85)',
  boxShadow:
    '0 6px 20px rgba(4, 14, 42, 0.5), 0 0 16px rgba(56, 189, 248, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
};

const COBALT_ICON_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(16, 52, 122, 0.82) 0%, rgba(8, 28, 72, 0.9) 100%)',
  border: '1.5px solid rgba(56, 189, 248, 0.78)',
  boxShadow:
    '0 4px 14px rgba(4, 14, 42, 0.45), 0 0 12px rgba(56, 189, 248, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
  backdropFilter: 'blur(6px)',
  WebkitBackdropFilter: 'blur(6px)',
};

const RIBBON_WING_BG: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(250,204,21,0.9) 25%, rgba(14,165,233,0.45) 25%), linear-gradient(-45deg, rgba(250,204,21,0.9) 25%, rgba(14,165,233,0.45) 25%), linear-gradient(45deg, rgba(14,165,233,0.45) 75%, rgba(250,204,21,0.9) 75%), linear-gradient(-45deg, rgba(14,165,233,0.45) 75%, rgba(250,204,21,0.9) 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
};

export const RallyHud: React.FC<RallyHudProps> = ({
  hud,
  language = 'en',
  walletCoins,
  isFullscreen,
  showTouchControls,
  playerName,
  countryCode,
  multiplayerHud,
  onToggleFullscreen,
  onPause,
  onRestart,
  onToggleTouchControls,
  onTouchInput,
  onTriggerSiren,
  onTriggerBomb,
  onTriggerSlowMo,
  onTriggerNitro,
  onPointerSteer,
  onToggleCameraView,
}) => {
  const t = UI_TEXT[language];
  const stageMeta = STAGE_I18N[language][hud.stage];
  const liveMpPositions = multiplayerHud ? sortLiveRacePositions(multiplayerHud.racers) : [];
  const localMpRank = multiplayerHud?.youId
    ? liveMpPositions.findIndex((r) => r.id === multiplayerHud.youId) + 1
    : 0;
  const activeCountry = findCountryByCode(countryCode);
  const steerPadRef = useRef<HTMLDivElement | null>(null);
  const swipeAnchorRef = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);
  const [activeSteerKnob, setActiveSteerKnob] = useState<number>(0);
  const [driftPressed, setDriftPressed] = useState(false);

  const rpmSegments = 16;
  const activeSegments = Math.max(1, Math.round(hud.rpmRatio * rpmSegments));
  const needleAngleRad = Math.PI + hud.rpmRatio * Math.PI;
  const needleTipX = 60 + Math.cos(needleAngleRad) * 38;
  const needleTipY = 62 + Math.sin(needleAngleRad) * 38;

  const handleSteerPadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const pad = steerPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const clamped = Math.max(-1, Math.min(1, rel));
    setActiveSteerKnob(clamped);
    onPointerSteer(clamped);
  };

  const releaseSteerPad = () => {
    setActiveSteerKnob(0);
    onPointerSteer(null);
  };

  const stageLabel = stageMeta.shortName;
  const stageProgressPct = Math.min(
    100,
    Math.round((hud.stageDistanceMeters / hud.stageTargetMeters) * 100)
  );

  const handleSwipePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (showTouchControls || hud.phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeAnchorRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const handleSwipePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const anchor = swipeAnchorRef.current;
    if (!anchor || anchor.pointerId !== e.pointerId) return;
    let dx = e.clientX - anchor.startX;
    if (dx > 85) {
      anchor.startX = e.clientX - 85;
      dx = 85;
    } else if (dx < -85) {
      anchor.startX = e.clientX + 85;
      dx = -85;
    }
    const steerVal = Math.max(-1, Math.min(1, dx / 85));
    onPointerSteer(steerVal);
  };

  const handleSwipePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeAnchorRef.current && swipeAnchorRef.current.pointerId === e.pointerId) {
      swipeAnchorRef.current = null;
      onPointerSteer(null);
    }
  };

  return (
    <>
      {/* Full-screen Swipe-to-Steer layer when on-screen touch buttons are turned OFF */}
      {!showTouchControls && hud.phase === 'playing' && (
        <div
          data-testid="swipe-steer-surface"
          onPointerDown={handleSwipePointerDown}
          onPointerMove={handleSwipePointerMove}
          onPointerUp={handleSwipePointerEnd}
          onPointerCancel={handleSwipePointerEnd}
          className="fixed inset-0 z-10 touch-none"
          aria-label="Swipe left or right to steer"
        />
      )}

      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-hidden p-2 sm:p-4">
        {/* Top Row: Left Health/Score/Coins | Center Stopwatch + Stage Ribbon | Right Action Icons */}
        <div className="flex min-w-0 items-start justify-between gap-1.5 sm:gap-2">
          {/* Top-Left: Clean Cobalt-Cyan Glass Capsule */}
          <div
            className="flex min-w-0 max-w-[40vw] flex-col gap-1 overflow-hidden rounded-2xl px-2.5 py-1.5 text-white sm:max-w-none sm:px-4 sm:py-2"
            style={COBALT_HUD_STYLE}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2.5">
              <div
                className="flex shrink-0 items-center gap-0.5 sm:gap-1"
                aria-label={`Vehicle health ${hud.hp} of ${hud.maxHp}`}
              >
                {Array.from({ length: hud.maxHp }).map((_, i) => {
                  const filled = i < hud.hp;
                  return (
                    <svg key={i} viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-5 sm:w-5">
                      <path
                        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                        fill={filled ? '#ef4444' : 'rgba(255,255,255,0.16)'}
                        stroke={filled ? '#991b1b' : 'rgba(148,163,184,0.35)'}
                        strokeWidth="1.5"
                      />
                    </svg>
                  );
                })}
                {multiplayerHud?.immortalMode && (
                  <span
                    data-testid="hud-immortal-badge"
                    className="ml-0.5 inline-flex items-center gap-0.5 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200 sm:ml-1 sm:text-[10px]"
                  >
                    <ShieldCheck className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    {t.immortalBadge}
                  </span>
                )}
              </div>

              <span className="h-3.5 w-px shrink-0 bg-cyan-200/30 sm:h-4" />

              <span
                className="font-mono-rally text-sm font-bold leading-none tracking-tight text-amber-300 tabular-nums sm:text-xl"
                data-testid="hud-score"
              >
                {hud.score.toLocaleString()}
              </span>

              {!multiplayerHud && (
                <>
                  <span className="h-3.5 w-px shrink-0 bg-cyan-200/30 sm:h-4" />
                  <span
                    data-testid="hud-coins"
                    className="inline-flex items-center gap-1 font-mono-rally text-[11px] font-bold leading-none text-yellow-300 tabular-nums sm:text-sm"
                    title="Saved Coins"
                  >
                    <Coins className="h-3 w-3 text-yellow-300 sm:h-4 sm:w-4" />
                    {walletCoins.toLocaleString()}
                    {hud.coinsCollectedInRun > 0 && (
                      <span
                        data-testid="hud-run-coins"
                        className="text-[9px] font-bold text-emerald-300 sm:text-[10px]"
                      >
                        (+{hud.coinsCollectedInRun})
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>

            <div className="flex min-w-0 items-center justify-between gap-2 text-[9px] font-semibold text-cyan-100 sm:text-[11px]">
              <div className="flex min-w-0 items-center gap-1.5">
                <img
                  src={getCountryFlagUrl(activeCountry.code)}
                  alt={activeCountry.name}
                  title={activeCountry.name}
                  className="h-3 w-4 shrink-0 rounded-[2px] border border-white/30 object-cover sm:h-3.5 sm:w-5"
                />
                {playerName && (
                  <span className="max-w-[70px] truncate text-cyan-200 sm:max-w-[120px]">
                    {playerName}
                  </span>
                )}
              </div>
              <span className="font-mono-rally shrink-0 text-[9px] text-white/90 tabular-nums sm:text-[11px]">
                {hud.stageDistanceMeters.toLocaleString()}/{hud.stageTargetMeters.toLocaleString()}m
              </span>
            </div>

            <div className="h-1 w-full overflow-hidden rounded-full bg-blue-950/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-[width] duration-150"
                style={{ width: `${stageProgressPct}%` }}
              />
            </div>
          </div>

          {/* Top-Center: Clean Cobalt-Cyan Stopwatch + Golden Stage Ribbon (No Minimap Box) */}
          <div className="flex shrink-0 flex-col items-center">
            <div
              className="flex min-w-[120px] items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 text-white sm:min-w-[235px] sm:gap-2.5 sm:px-5 sm:py-2"
              style={COBALT_HUD_STYLE}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 text-cyan-200 sm:h-6 sm:w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
              >
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 1.5" strokeLinecap="round" />
                <path d="M10 2h4" strokeLinecap="round" />
              </svg>
              <div className="font-mono-rally text-base font-bold leading-none tracking-tight sm:text-3xl">
                {formatRallyTime(hud.elapsedTime)}
              </div>
            </div>

            <div className="relative -mt-0.5 flex items-center justify-center">
              <span
                aria-hidden="true"
                className="hidden h-4 w-5 -mr-1 rounded-l-sm opacity-90 sm:block"
                style={{
                  ...RIBBON_WING_BG,
                  clipPath: 'polygon(0 0, 100% 25%, 100% 75%, 0 100%, 25% 50%)',
                }}
              />
              <div
                className="max-w-[38vw] truncate rounded-b-xl px-3 py-0.5 text-center font-rally text-[9px] font-extrabold tracking-wider text-slate-950 shadow-lg sm:max-w-none sm:px-5 sm:text-xs"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #fbbf24 45%, #f59e0b 100%)',
                  borderLeft: '1.5px solid rgba(254, 249, 195, 0.9)',
                  borderRight: '1.5px solid rgba(254, 249, 195, 0.9)',
                  borderBottom: '1.5px solid rgba(180, 83, 9, 0.9)',
                }}
              >
                {multiplayerHud
                  ? `${t.mpPrefix} ${multiplayerHud.currentStageIndex + 1}/${multiplayerHud.totalStages} · ${stageLabel}${localMpRank > 0 ? ` · #${localMpRank}/${liveMpPositions.length}` : ''}`
                  : `${t.stagePrefix} ${hud.stage} · ${stageLabel} · ${t.gatePrefix} ${hud.gatesCleared + 1}`}
              </div>
              <span
                aria-hidden="true"
                className="hidden h-4 w-5 -ml-1 rounded-r-sm opacity-90 sm:block"
                style={{
                  ...RIBBON_WING_BG,
                  clipPath: 'polygon(100% 0, 75% 50%, 100% 100%, 0 75%, 0 25%)',
                }}
              />
            </div>
          </div>

          {/* Top-Right: Clean Cobalt-Cyan Square Action Icon Controls */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-camera-toggle-btn"
              title={
                hud.cameraView === 'pov'
                  ? 'Third-Person Chase Camera (Key V / Select)'
                  : 'First-Person POV Camera (Key V / Select)'
              }
              aria-label={
                hud.cameraView === 'pov'
                  ? 'Switch to Third-Person camera'
                  : 'Switch to First-Person POV camera'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCameraView();
              }}
              className={`flex h-8 w-8 flex-col items-center justify-center rounded-xl transition-transform active:scale-95 sm:h-10 sm:w-10 ${
                hud.cameraView === 'pov' ? 'text-cyan-200' : 'text-amber-300'
              }`}
              style={COBALT_ICON_BTN_STYLE}
            >
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="font-mono-rally text-[7px] font-extrabold leading-none tracking-tight sm:text-[8px]">
                {hud.cameraView === 'pov' ? 'POV' : '3RD'}
              </span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-touch-toggle-btn"
              title={
                showTouchControls
                  ? 'Hide steering pad & use swipe steering'
                  : 'Show on-screen steering pad'
              }
              aria-label={
                showTouchControls
                  ? 'Hide steering pad and use swipe steering'
                  : 'Show steering pad'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform active:scale-95 sm:h-10 sm:w-10 ${
                showTouchControls ? 'text-cyan-200' : 'text-amber-300'
              }`}
              style={COBALT_ICON_BTN_STYLE}
            >
              <Gamepad2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-fullscreen-btn"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform active:scale-95 sm:h-10 sm:w-10 ${
                isFullscreen ? 'text-cyan-200' : 'text-white'
              }`}
              style={COBALT_ICON_BTN_STYLE}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </button>
            {!multiplayerHud && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart race"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="hidden h-8 w-8 items-center justify-center rounded-xl text-white transition-transform active:scale-95 sm:flex sm:h-10 sm:w-10"
                style={COBALT_ICON_BTN_STYLE}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white transition-transform active:scale-95 sm:h-10 sm:w-10"
              style={COBALT_ICON_BTN_STYLE}
            >
              <Pause className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>

        {/* Upper-Right Stack: Slow-Mo Timer, Emergency Siren Shield, Drift Score & Active Nitro Boost Score */}
        {((hud.isDrifting && hud.driftChainPoints > 10) ||
          hud.boostActive ||
          hud.sirenInvulnTimer > 0 ||
          hud.slowMoTimer > 0) && (
          <div className="pointer-events-none fixed top-14 right-2.5 z-20 flex flex-col items-end gap-1.5 sm:top-18 sm:right-6 sm:gap-2">
            {hud.slowMoTimer > 0 && (
              <div
                data-testid="slowmo-active-hud"
                className="flex items-center gap-2 rounded-xl px-3 py-1 text-white shadow-xl sm:px-3.5 sm:py-1.5"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(14, 116, 144, 0.94) 0%, rgba(12, 74, 110, 0.96) 100%)',
                  border: '1.5px solid rgba(165, 243, 252, 0.95)',
                  boxShadow: '0 8px 24px rgba(6, 182, 212, 0.45)',
                }}
              >
                <Clock className="h-4 w-4 text-cyan-200" />
                <span className="font-rally text-xs font-bold tracking-wider text-white sm:text-sm">
                  {t.slowMoHud}
                </span>
                <span className="font-mono-rally text-sm font-bold tabular-nums text-cyan-200 sm:text-base">
                  {hud.slowMoTimer.toFixed(1)}s
                </span>
              </div>
            )}

            {hud.sirenInvulnTimer > 0 && (
              <div
                data-testid="siren-active-hud"
                className="flex items-center gap-2 rounded-xl px-3 py-1 text-white shadow-xl sm:px-3.5 sm:py-1.5"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(185, 28, 28, 0.94) 0%, rgba(127, 29, 29, 0.96) 100%)',
                  border: '1.5px solid rgba(254, 202, 202, 0.95)',
                  boxShadow: '0 8px 24px rgba(239, 68, 68, 0.45)',
                }}
              >
                <Siren className="h-4 w-4 text-amber-300" />
                <span className="font-rally text-xs font-bold tracking-wider text-white sm:text-sm">
                  {t.invulnHud}
                </span>
                <span className="font-mono-rally text-sm font-bold tabular-nums text-amber-300 sm:text-base">
                  {hud.sirenInvulnTimer.toFixed(1)}s
                </span>
              </div>
            )}

            {hud.isDrifting && hud.driftChainPoints > 10 && (
              <div
                data-testid="drift-score-hud"
                className="rounded-xl px-3 py-1 text-center text-white shadow-lg sm:px-3.5 sm:py-1.5"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(249, 115, 22, 0.95) 0%, rgba(217, 119, 6, 0.96) 100%)',
                  border: '1.5px solid rgba(254, 240, 138, 0.95)',
                  boxShadow: '0 8px 20px rgba(234, 88, 12, 0.35)',
                }}
              >
                <span className="font-rally text-xs font-bold tracking-wide sm:text-base">
                  {t.driftHud} +{hud.driftChainPoints}
                </span>
                <span className="ml-2 font-mono-rally text-[11px] font-bold text-slate-950 sm:text-xs">
                  ×{hud.driftMultiplier.toFixed(1)}
                </span>
              </div>
            )}

            {hud.boostActive && (
              <div
                data-testid="nitro-score-hud"
                className="flex flex-col gap-1 rounded-xl px-3 py-1.5 text-white shadow-xl sm:px-3.5 sm:py-2"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(6, 78, 59, 0.94) 0%, rgba(10, 22, 38, 0.96) 100%)',
                  border: '1.5px solid rgba(74, 222, 128, 0.95)',
                  boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 font-rally text-[10px] font-bold tracking-wider text-emerald-300 sm:text-xs">
                    <Flame className="h-3.5 w-3.5 text-amber-300" />
                    {t.nitroScoreHud}
                  </span>
                  <span className="font-mono-rally text-sm font-bold text-amber-300 sm:text-xl">
                    +{hud.nitroBoostPoints.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-900 sm:w-44">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.boostProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Center Race Start Countdown Overlay (3 - 2 - 1 - GO!) */}
        {(hud.phase === 'countdown' || hud.countdownValue === 0) && hud.countdownValue !== null && (
          <div
            data-testid="race-countdown"
            className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center"
          >
            <div
              className="flex flex-col items-center gap-3 rounded-2xl px-8 py-5 text-center shadow-2xl"
              style={COBALT_HUD_STYLE}
            >
              <div className="font-rally text-xs font-bold tracking-[0.2em] text-cyan-200 sm:text-sm">
                {t.stagePrefix} {hud.stage} · {stageLabel} · {hud.stageTargetMeters.toLocaleString()} M
              </div>

              <div className="flex items-center gap-3">
                {[3, 2, 1].map((lightStep) => {
                  const isGreen = hud.countdownValue === 0;
                  const isRedLit =
                    hud.countdownValue !== null &&
                    hud.countdownValue > 0 &&
                    hud.countdownValue <= lightStep;
                  return (
                    <span
                      key={lightStep}
                      className="h-5 w-5 rounded-full border border-white/25 transition-colors sm:h-6 sm:w-6"
                      style={{
                        backgroundColor: isGreen ? '#22c55e' : isRedLit ? '#ef4444' : '#0f172a',
                        boxShadow: isGreen
                          ? '0 0 16px rgba(34, 197, 94, 0.95)'
                          : isRedLit
                            ? '0 0 16px rgba(239, 68, 68, 0.9)'
                            : 'none',
                      }}
                    />
                  );
                })}
              </div>

              <div
                className={`font-rally text-6xl font-bold leading-none tracking-wider sm:text-7xl ${
                  hud.countdownValue === 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {hud.countdownValue === 0 ? t.goWord : hud.countdownValue}
              </div>
            </div>
          </div>
        )}

        {/* Left-Docked Compact Live Multiplayer Standings Strip */}
        <div className="flex items-start justify-between">
          {multiplayerHud && liveMpPositions.length > 0 ? (
            <div
              data-testid="mp-live-standings-strip"
              className="mt-1.5 flex w-44 flex-col gap-0.5 rounded-2xl px-2.5 py-1.5 text-white sm:w-52 [@media(max-height:480px)]:hidden"
              style={COBALT_HUD_STYLE}
            >
              <div className="flex items-center justify-between text-[9px] font-bold tracking-wider text-cyan-200 uppercase">
                <span>{t.livePositions}</span>
                <span className="font-mono-rally text-amber-300">#{multiplayerHud.roomCode}</span>
              </div>
              {liveMpPositions.map((r, idx) => {
                const isYou = r.id === multiplayerHud.youId;
                return (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-1.5 rounded px-1 py-0.5 text-[10px] ${
                      isYou ? 'bg-cyan-400/25 font-bold text-cyan-100' : 'text-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="font-mono-rally w-3.5 text-amber-300">{idx + 1}</span>
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: `#${r.colorHex.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="truncate">{r.name}</span>
                      {r.isBot && (
                        <span className="rounded bg-violet-500/35 px-1 text-[8px] font-bold text-violet-200">
                          {t.botTag}
                        </span>
                      )}
                    </span>
                    <span className="font-mono-rally shrink-0 text-[9px] tabular-nums text-cyan-100/90">
                      {r.stageCrashed
                        ? t.dnfTag
                        : r.stageFinished
                          ? t.finTag
                          : `${Math.round(r.stageZ)}m`}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div />
          )}
        </div>

        {/* Bottom Area: Clean Touch Steer Pad (ONLY when showTouchControls is ON) + Action Buttons & Speedometer */}
        <div className="flex items-end justify-between gap-2">
          {/* Bottom-Left: Open when showTouchControls is OFF; sleek cobalt-cyan split pad when ON */}
          <div className="flex flex-col gap-2">
            {showTouchControls && (
              <div
                ref={steerPadRef}
                data-testid="touch-steer-pad"
                role="slider"
                aria-label="Steering control slider"
                aria-valuemin={-1}
                aria-valuemax={1}
                aria-valuenow={Number(activeSteerKnob.toFixed(2))}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleSteerPadPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons > 0 || e.pointerType === 'touch') {
                    handleSteerPadPointer(e);
                  }
                }}
                onPointerUp={releaseSteerPad}
                onPointerCancel={releaseSteerPad}
                className="pointer-events-auto touch-zone relative mb-4 flex h-14 w-52 items-center justify-between overflow-hidden rounded-2xl px-3 sm:mb-6 sm:h-16 sm:w-64"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(16, 48, 112, 0.8) 0%, rgba(8, 22, 54, 0.9) 100%)',
                  border: '2px solid rgba(56, 189, 248, 0.92)',
                  boxShadow:
                    '0 6px 24px rgba(4, 14, 42, 0.55), 0 0 22px rgba(56, 189, 248, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                }}
              >
                <div className="pointer-events-none z-10 flex items-center gap-1.5 font-rally text-xs font-extrabold tracking-wide text-white sm:text-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow sm:h-8 sm:w-8">
                    <ChevronLeft className="h-4 w-4 stroke-[2.8]" />
                  </span>
                  <span>{t.leftPad}</span>
                </div>

                {/* Center angled divider */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none h-10 w-[1.5px] rotate-[10deg] bg-cyan-300/65"
                />

                {Math.abs(activeSteerKnob) > 0.04 && (
                  <div
                    className="pointer-events-none absolute top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white sm:h-10 sm:w-10"
                    style={{
                      left: `${50 + activeSteerKnob * 36}%`,
                      background:
                        'radial-gradient(circle at 35% 30%, #a5f3fc 0%, #06b6d4 58%, #0284c7 100%)',
                      boxShadow: '0 0 16px rgba(34, 211, 238, 0.9)',
                    }}
                  />
                )}

                <div className="pointer-events-none z-10 flex items-center gap-1.5 font-rally text-xs font-extrabold tracking-wide text-white sm:text-sm">
                  <span>{t.rightPad}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow sm:h-8 sm:w-8">
                    <ChevronRight className="h-4 w-4 stroke-[2.8]" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom-Right: Cobalt-Cyan DRIFT + Utility Action Arc + Glowing Tachometer */}
          <div className="relative h-[156px] w-[228px] shrink-0 sm:h-[184px] sm:w-[272px]">
            {(() => {
              const utilitySlotClasses = [
                'bottom-[80px] right-[6px] sm:bottom-[98px] sm:right-[10px]',
                'bottom-[92px] right-[64px] sm:bottom-[110px] sm:right-[76px]',
                'bottom-[88px] right-[122px] sm:bottom-[104px] sm:right-[142px]',
                'bottom-[18px] right-[174px] sm:bottom-[22px] sm:right-[206px]',
              ] as const;

              const utilityButtons: Array<React.ReactNode> = [];

              if (hud.hasNitroEquipped) {
                const slotCls = utilitySlotClasses[utilityButtons.length];
                utilityButtons.push(
                  <button
                    key="nitro"
                    type="button"
                    data-testid="touch-nitro-btn"
                    aria-label="Activate Nitro Tank Boost"
                    disabled={(hud.nitroChargesRemaining <= 0 && !hud.boostActive) || hud.boostActive}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTriggerNitro();
                    }}
                    onClick={() => {
                      onTriggerNitro();
                    }}
                    className={`pointer-events-auto touch-zone absolute ${slotCls} flex h-[48px] w-[48px] flex-col items-center justify-center rounded-full font-rally text-[8.5px] font-bold text-white transition-transform active:scale-95 disabled:opacity-45 sm:h-[56px] sm:w-[56px] sm:text-[9.5px]`}
                    style={
                      hud.boostActive
                        ? {
                            background:
                              'radial-gradient(circle at 32% 28%, rgba(56, 189, 248, 0.92), rgba(2, 132, 199, 0.95))',
                            border: '2px solid #e0f2fe',
                            boxShadow: '0 0 22px rgba(56, 189, 248, 0.9)',
                          }
                        : hud.nitroChargesRemaining > 0
                          ? {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(14, 165, 233, 0.85), rgba(3, 105, 161, 0.9))',
                              border: '2px solid rgba(125, 211, 252, 0.95)',
                              boxShadow: '0 0 18px rgba(14, 165, 233, 0.62)',
                            }
                          : {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.7))',
                              border: '1.5px solid rgba(148, 163, 184, 0.4)',
                            }
                    }
                  >
                    <Flame className="h-3.5 w-3.5 text-cyan-100 sm:h-4 sm:w-4" />
                    <span className="leading-tight tracking-tight">{t.nitroBtn}</span>
                    <span className="font-mono-rally text-[8px] leading-none text-cyan-100 tabular-nums sm:text-[9px]">
                      {hud.boostActive
                        ? `${hud.boostTimer.toFixed(1)}s`
                        : `×${hud.nitroChargesRemaining}`}
                    </span>
                  </button>
                );
              }

              if (hud.hasSirenEquipped) {
                const slotCls = utilitySlotClasses[utilityButtons.length];
                utilityButtons.push(
                  <button
                    key="siren"
                    type="button"
                    data-testid="touch-siren-btn"
                    aria-label="Activate Emergency Invincibility Siren"
                    disabled={hud.sirenChargesRemaining <= 0 && hud.sirenInvulnTimer <= 0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTriggerSiren();
                    }}
                    onClick={() => {
                      onTriggerSiren();
                    }}
                    className={`pointer-events-auto touch-zone absolute ${slotCls} flex h-[48px] w-[48px] flex-col items-center justify-center rounded-full font-rally text-[8.5px] font-bold text-white transition-transform active:scale-95 disabled:opacity-45 sm:h-[56px] sm:w-[56px] sm:text-[9.5px]`}
                    style={
                      hud.sirenInvulnTimer > 0
                        ? {
                            background:
                              'radial-gradient(circle at 32% 28%, rgba(239, 68, 68, 0.85), rgba(153, 27, 27, 0.9))',
                            border: '2px solid rgba(254, 202, 202, 0.95)',
                            boxShadow: '0 0 20px rgba(239, 68, 68, 0.8)',
                          }
                        : hud.sirenChargesRemaining > 0
                          ? {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(220, 38, 38, 0.72), rgba(127, 29, 29, 0.78))',
                              border: '2px solid rgba(252, 165, 165, 0.9)',
                              boxShadow: '0 0 16px rgba(220, 38, 38, 0.45)',
                            }
                          : {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.7))',
                              border: '1.5px solid rgba(148, 163, 184, 0.4)',
                            }
                    }
                  >
                    <Siren className="h-3.5 w-3.5 text-amber-200 sm:h-4 sm:w-4" />
                    <span className="leading-tight tracking-tight">{t.sirenBtn}</span>
                    <span className="font-mono-rally text-[8px] leading-none text-amber-100 tabular-nums sm:text-[9px]">
                      {hud.sirenInvulnTimer > 0
                        ? `${hud.sirenInvulnTimer.toFixed(1)}s`
                        : hud.sirenChargesRemaining > 0
                          ? t.readyShort
                          : '0'}
                    </span>
                  </button>
                );
              }

              if (hud.hasSideMirrorsEquipped) {
                const slotCls = utilitySlotClasses[utilityButtons.length];
                utilityButtons.push(
                  <button
                    key="slowmo"
                    type="button"
                    data-testid="touch-slowmo-btn"
                    aria-label="Activate Slow-Motion"
                    disabled={(hud.slowMoChargesRemaining <= 0 && hud.slowMoTimer <= 0) || hud.slowMoTimer > 0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTriggerSlowMo();
                    }}
                    onClick={() => {
                      onTriggerSlowMo();
                    }}
                    className={`pointer-events-auto touch-zone absolute ${slotCls} flex h-[48px] w-[48px] flex-col items-center justify-center rounded-full font-rally text-[8.5px] font-bold text-white transition-transform active:scale-95 disabled:opacity-45 sm:h-[56px] sm:w-[56px] sm:text-[9.5px]`}
                    style={
                      hud.slowMoTimer > 0
                        ? {
                            background:
                              'radial-gradient(circle at 32% 28%, rgba(34, 211, 238, 0.85), rgba(14, 116, 144, 0.9))',
                            border: '2px solid rgba(207, 250, 254, 0.95)',
                            boxShadow: '0 0 20px rgba(6, 182, 212, 0.8)',
                          }
                        : hud.slowMoChargesRemaining > 0
                          ? {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(6, 182, 212, 0.72), rgba(12, 74, 110, 0.78))',
                              border: '2px solid rgba(125, 211, 252, 0.9)',
                              boxShadow: '0 0 16px rgba(6, 182, 212, 0.45)',
                            }
                          : {
                              background:
                                'radial-gradient(circle at 32% 28%, rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.7))',
                              border: '1.5px solid rgba(148, 163, 184, 0.4)',
                            }
                    }
                  >
                    <Clock className="h-3.5 w-3.5 text-cyan-200 sm:h-4 sm:w-4" />
                    <span className="leading-tight tracking-tight">{t.slowBtn}</span>
                    <span className="font-mono-rally text-[8px] leading-none text-cyan-100 tabular-nums sm:text-[9px]">
                      {hud.slowMoTimer > 0
                        ? `${hud.slowMoTimer.toFixed(1)}s`
                        : `×${hud.slowMoChargesRemaining}`}
                    </span>
                  </button>
                );
              }

              if (hud.bombCount > 0) {
                const slotCls = utilitySlotClasses[utilityButtons.length];
                utilityButtons.push(
                  <button
                    key="bomb"
                    type="button"
                    data-testid="touch-bomb-btn"
                    aria-label={`Throw bomb (${hud.bombCount} left)`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTriggerBomb();
                    }}
                    className={`pointer-events-auto touch-zone absolute ${slotCls} flex h-[48px] w-[48px] flex-col items-center justify-center rounded-full font-rally text-[8.5px] font-bold text-white transition-transform active:scale-95 sm:h-[56px] sm:w-[56px] sm:text-[9.5px]`}
                    style={{
                      background:
                        'radial-gradient(circle at 32% 28%, rgba(249, 115, 22, 0.75), rgba(154, 52, 18, 0.82))',
                      border: '2px solid rgba(254, 215, 170, 0.9)',
                      boxShadow: '0 0 16px rgba(249, 115, 22, 0.5)',
                    }}
                  >
                    <Bomb className="h-3.5 w-3.5 text-amber-200 sm:h-4 sm:w-4" />
                    <span className="leading-tight tracking-tight">{t.bombBtn}</span>
                    <span className="font-mono-rally text-[8px] leading-none text-amber-100 tabular-nums sm:text-[9px]">
                      ×{hud.bombCount}
                    </span>
                  </button>
                );
              }

              return utilityButtons;
            })()}

            {/* Enlarged Primary Circular DRIFT Button (Cobalt-Cyan Glass) */}
            <button
              type="button"
              data-testid="touch-drift-btn"
              aria-label="Drift"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDriftPressed(true);
                onTouchInput({ drift: true });
              }}
              onPointerUp={() => {
                setDriftPressed(false);
                onTouchInput({ drift: false });
              }}
              onPointerCancel={() => {
                setDriftPressed(false);
                onTouchInput({ drift: false });
              }}
              className={`pointer-events-auto touch-zone absolute bottom-1 right-[94px] flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full font-rally text-[11px] font-bold text-white transition-transform sm:bottom-1.5 sm:right-[114px] sm:h-[84px] sm:w-[84px] sm:text-xs ${
                driftPressed || hud.isDrifting ? 'scale-95' : ''
              }`}
              style={
                driftPressed || hud.isDrifting
                  ? {
                      background:
                        'radial-gradient(circle at 32% 28%, rgba(56, 189, 248, 0.9), rgba(2, 132, 199, 0.94))',
                      border: '2px solid #e0f2fe',
                      boxShadow: '0 0 22px rgba(56, 189, 248, 0.88)',
                    }
                  : {
                      background:
                        'radial-gradient(circle at 32% 28%, rgba(18, 52, 120, 0.8), rgba(8, 24, 62, 0.88))',
                      border: '2px solid rgba(56, 189, 248, 0.88)',
                      boxShadow: '0 4px 16px rgba(4, 14, 42, 0.55), 0 0 14px rgba(56, 189, 248, 0.32)',
                    }
              }
            >
              <Wind className="h-5 w-5 text-cyan-200 sm:h-6 sm:w-6" />
              <span className="leading-tight tracking-wide">{t.driftBtn}</span>
            </button>

            {/* Anchored Bottom-Right Needle Arc Tachometer + KM/H Readout */}
            <div className="pointer-events-none absolute right-0 bottom-0 flex w-[88px] flex-col items-end gap-0.5 sm:w-[108px]">
              <div className="relative flex h-10 w-[84px] items-end justify-center sm:h-14 sm:w-[106px]">
                <svg viewBox="0 0 120 72" className="h-full w-full drop-shadow">
                  {Array.from({ length: rpmSegments }).map((_, i) => {
                    const angle = Math.PI + (i / (rpmSegments - 1)) * Math.PI;
                    const r1 = 34;
                    const r2 = 50;
                    const x1 = 60 + Math.cos(angle) * r1;
                    const y1 = 62 + Math.sin(angle) * r1;
                    const x2 = 60 + Math.cos(angle) * r2;
                    const y2 = 62 + Math.sin(angle) * r2;
                    const lit = i < activeSegments;
                    return (
                      <line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={
                          lit
                            ? i >= 12
                              ? '#ef4444'
                              : i >= 7
                                ? '#facc15'
                                : '#38bdf8'
                            : 'rgba(255,255,255,0.22)'
                        }
                        strokeWidth="4.6"
                        strokeLinecap="butt"
                      />
                    );
                  })}
                  <line
                    x1="60"
                    y1="62"
                    x2={needleTipX}
                    y2={needleTipY}
                    stroke="#ffffff"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx="60" cy="62" r="6" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
                </svg>
              </div>
              <div
                className="flex items-baseline gap-1 rounded-2xl px-2.5 py-0.5 text-white sm:px-3.5 sm:py-1"
                style={COBALT_HUD_STYLE}
              >
                <span className="font-mono-rally text-lg font-bold leading-none sm:text-3xl">
                  {hud.speedKmh}
                </span>
                <span className="text-[9px] font-bold tracking-wide text-amber-300 sm:text-[10px]">
                  {t.kmh}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

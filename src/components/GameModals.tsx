import React from 'react';
import {
  Trophy,
  LogIn,
  LogOut,
  Play,
  RotateCcw,
  Home,
  CheckCircle2,
  Smartphone,
  Maximize2,
  Minimize2,
  Settings,
  Volume2,
  VolumeX,
  Music,
  Gamepad2,
  Flag,
  AlertCircle,
  Search,
  Globe,
  X,
  Coins,
  Wrench,
  Sparkles,
  Users,
  Check,
  User as UserIcon,
  Monitor,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRallyTime } from '../game/trackMath';
import {
  ALL_COUNTRIES,
  WORLD_CONTINENTS,
  findCountryByCode,
  getCountryFlagUrl,
  type ContinentFilter,
} from '../data/countries';
import type {
  GamePhase,
  GraphicsQuality,
  LeaderboardRecord,
  RunSummary,
} from '../game/types';
import { AndroidAppButton } from './AndroidAppModal';
import {
  CHECKERED_HEADER_BG,
  HOME_COBALT_CARD_STYLE,
  HOME_CYAN_BTN_STYLE,
  HOME_GOLD_BTN_STYLE,
  HOME_GREEN_BTN_STYLE,
  HOME_NAVY_INSET_STYLE,
  HOME_PILL_STYLE,
  HOME_ROSE_BTN_STYLE,
  HOME_ROYAL_BTN_STYLE,
} from './uiTheme';
import {
  GRAPHICS_I18N,
  STAGE_I18N,
  UI_TEXT,
  type AppLanguage,
} from '../i18n/translations';

export type NicknameStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'duplicate'
  | 'saving'
  | 'saved'
  | 'error';

interface GameModalsProps {
  phase: GamePhase;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  nicknameInput: string;
  savedNickname: string | null;
  nicknameStatus: NicknameStatus;
  nicknameMessage: string | null;
  runSummary: RunSummary | null;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string | null;
  showLeaderboard: boolean;
  showSettings: boolean;
  showFlagPicker: boolean;
  selectedCountryCode: string;
  leaderboard: LeaderboardRecord[];
  leaderboardLoading: boolean;
  isPortraitMobile: boolean;
  isFullscreen: boolean;
  muted: boolean;
  musicMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  showTouchControls: boolean;
  graphicsQuality: GraphicsQuality;
  walletCoins: number;
  language?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
  isMultiplayerActive?: boolean;
  showMultiplayerModal?: boolean;
  onNicknameInputChange: (value: string) => void;
  onSaveNickname: () => void;
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onMultiplayerFinishCrash?: () => void;
  onOpenGarage: () => void;
  onSelectCountryCode: (code: string) => void;
  onCloseFlagPicker: () => void;
  onConfirmFlagStart: () => void;
  onRestartRun: () => void;
  onNextStage: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onOpenLeaderboard: () => void;
  onCloseLeaderboard: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
  onToggleTouchControls: () => void;
  onGraphicsQualityChange: (quality: GraphicsQuality) => void;
  onToggleFullscreen: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSaveScore: () => void;
  onReviveWithAmulet: () => void;
}

const GoogleLogoIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A11.99 11.99 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.28a11.99 11.99 0 0 0 0 10.82l4-3.11z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.59l4 3.11c.95-2.84 3.6-4.95 6.72-4.95z"
    />
  </svg>
);

const CheckeredFlagSvg: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M6 4v24" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
    <g transform="translate(8,5)">
      <rect x="0" y="0" width="19" height="13" rx="1.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
      <rect x="0" y="0" width="4.75" height="4.3" fill="#0f172a" />
      <rect x="9.5" y="0" width="4.75" height="4.3" fill="#0f172a" />
      <rect x="4.75" y="4.3" width="4.75" height="4.3" fill="#0f172a" />
      <rect x="14.25" y="4.3" width="4.75" height="4.3" fill="#0f172a" />
      <rect x="0" y="8.6" width="4.75" height="4.3" fill="#0f172a" />
      <rect x="9.5" y="8.6" width="4.75" height="4.3" fill="#0f172a" />
    </g>
  </svg>
);

export const GameModals: React.FC<GameModalsProps> = ({
  language = 'en',
  onLanguageChange,
  phase,
  user,
  authLoading,
  authError,
  nicknameInput,
  savedNickname,
  nicknameStatus,
  nicknameMessage,
  runSummary,
  saveStatus,
  saveError,
  showLeaderboard,
  showSettings,
  showFlagPicker,
  selectedCountryCode,
  leaderboard,
  leaderboardLoading,
  isPortraitMobile,
  isFullscreen,
  muted,
  musicMuted,
  musicVolume,
  sfxVolume,
  showTouchControls,
  graphicsQuality,
  walletCoins,
  isMultiplayerActive = false,
  showMultiplayerModal = false,
  onNicknameInputChange,
  onSaveNickname,
  onStart,
  onOpenMultiplayer,
  onMultiplayerFinishCrash,
  onOpenGarage,
  onSelectCountryCode,
  onCloseFlagPicker,
  onConfirmFlagStart,
  onRestartRun,
  onNextStage,
  onResume,
  onReturnTitle,
  onOpenLeaderboard,
  onCloseLeaderboard,
  onOpenSettings,
  onCloseSettings,
  onToggleMute,
  onToggleMusicMute,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onToggleTouchControls,
  onGraphicsQualityChange,
  onToggleFullscreen,
  onSignInGoogle,
  onSignOut,
  onSaveScore,
  onReviveWithAmulet,
}) => {
  const t = UI_TEXT[language];
  const stageI18n = STAGE_I18N[language];
  const gfxOptions = GRAPHICS_I18N[language];
  const [flagSearch, setFlagSearch] = React.useState('');
  const [continentFilter, setContinentFilter] = React.useState<ContinentFilter>('All');

  const selectedCountry = React.useMemo(
    () => findCountryByCode(selectedCountryCode),
    [selectedCountryCode]
  );

  const filteredCountries = React.useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    return ALL_COUNTRIES.filter((c) => {
      if (continentFilter !== 'All' && c.continent !== continentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.continent.toLowerCase().includes(q)
      );
    });
  }, [flagSearch, continentFilter]);

  return (
    <>
      {/* Gentle non-blocking orientation tip for portrait phones during active race */}
      {isPortraitMobile && (phase === 'playing' || phase === 'countdown') && (
        <div className="pointer-events-none fixed bottom-2 left-1/2 z-30 -translate-x-1/2">
          <div
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1 text-[11px] text-white shadow"
            style={HOME_PILL_STYLE}
          >
            <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
            <span>{t.rotateTip}</span>
          </div>
        </div>
      )}

      {/* HOME / TITLE SCREEN OVERLAY */}
      {phase === 'title' &&
        !showLeaderboard &&
        !showSettings &&
        !showFlagPicker &&
        !showMultiplayerModal && (
          <div
            data-testid="title-screen-overlay"
            className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between gap-1.5 overflow-hidden p-2 sm:p-4"
          >
            {/* Top Bar: Game Logo on Top-Left, Glossy Cobalt Capsules on Top-Right */}
            <div className="flex w-full shrink-0 items-start justify-between gap-2">
              <img
                src="/assets/title-logo.png"
                alt="Tuk-Tuk Rally Drift"
                data-testid="title-logo-img"
                referrerPolicy="no-referrer"
                className="pointer-events-none h-11 w-auto select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.52)] sm:h-16 md:h-20 [@media(max-height:520px)]:h-9"
              />

              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                <div
                  data-testid="title-coin-wallet"
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-300 sm:px-3.5 sm:py-2 sm:text-sm"
                  style={HOME_PILL_STYLE}
                  title="Saved Coins for Tuk-Tuk Garage"
                >
                  <Coins className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
                  <span className="font-mono-rally tabular-nums text-white">
                    {walletCoins.toLocaleString()}
                  </span>
                  <span className="mx-0.5 h-3.5 w-px bg-cyan-200/35" />
                  <button
                    type="button"
                    data-testid="title-garage-btn"
                    onClick={onOpenGarage}
                    className="inline-flex items-center gap-1 text-cyan-200 transition-colors hover:text-amber-200"
                    title={t.garage}
                  >
                    <Wrench className="h-3.5 w-3.5 text-amber-300" />
                    <span className="hidden sm:inline">{t.garage}</span>
                  </button>
                </div>

                {onLanguageChange && (
                  <button
                    type="button"
                    data-testid="title-language-toggle"
                    onClick={() => onLanguageChange(language === 'en' ? 'th' : 'en')}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:px-3 sm:py-2 sm:text-xs"
                    style={HOME_PILL_STYLE}
                    aria-label="Switch language"
                  >
                    <Globe className="h-3.5 w-3.5 text-cyan-300" />
                    <span className={language === 'en' ? 'text-amber-300' : 'text-cyan-100/75'}>
                      EN
                    </span>
                    <span className="text-cyan-200/45">/</span>
                    <span className={language === 'th' ? 'text-amber-300' : 'text-cyan-100/75'}>
                      ไทย
                    </span>
                  </button>
                )}

                <AndroidAppButton language={language} />

                <button
                  type="button"
                  data-testid="title-fullscreen-btn"
                  onClick={onToggleFullscreen}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.02] active:scale-95 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs ${
                    isFullscreen ? 'text-cyan-200' : 'text-white'
                  }`}
                  style={HOME_PILL_STYLE}
                  aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5 text-cyan-300 sm:h-4 sm:w-4" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5 text-white sm:h-4 sm:w-4" />
                  )}
                  <span className="hidden xs:inline sm:inline">
                    {isFullscreen ? t.exitFullscreen : t.fullscreen}
                  </span>
                </button>
              </div>
            </div>

            {/* Center Vibrant Glossy Cobalt Menu Card */}
            <div className="relative my-auto mx-auto flex min-h-0 w-full max-w-[430px] flex-col items-center pt-5 [@media(max-height:520px)]:max-w-2xl [@media(max-height:520px)]:pt-3">
              {/* Protruding Top Checkered Emblem Badge */}
              <div className="pointer-events-none relative z-20 -mb-6 flex shrink-0 items-center justify-center [@media(max-height:520px)]:-mb-4">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full sm:h-14 sm:w-14 [@media(max-height:520px)]:h-9 [@media(max-height:520px)]:w-9"
                  style={{
                    background:
                      'radial-gradient(circle at 35% 30%, #3b82f6 0%, #1d4ed8 65%, #1e3a8a 100%)',
                    border: '2.5px solid #93c5fd',
                    boxShadow:
                      '0 6px 20px rgba(8, 22, 62, 0.65), 0 0 18px rgba(56, 189, 248, 0.55)',
                  }}
                >
                  <CheckeredFlagSvg className="h-6 w-6 sm:h-7 sm:w-7 [@media(max-height:520px)]:h-4 [@media(max-height:520px)]:w-4" />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-4 flex gap-0.5 text-amber-300"
                >
                  <span className="h-2.5 w-1 rotate-[20deg] rounded-full bg-amber-300 shadow-[0_0_8px_#fde047]" />
                  <span className="mt-1.5 h-2 w-1 rotate-[52deg] rounded-full bg-amber-300 shadow-[0_0_8px_#fde047]" />
                </span>
              </div>

              <div
                className="pointer-events-auto relative flex max-h-[calc(100dvh-110px)] w-full flex-col overflow-hidden rounded-[22px] text-white [@media(max-height:520px)]:max-h-[calc(100dvh-68px)]"
                style={{
                  ...HOME_COBALT_CARD_STYLE,
                  boxShadow:
                    '0 18px 46px rgba(4, 14, 42, 0.56), 0 0 28px rgba(56, 189, 248, 0.24), inset 0 -2px 0 rgba(251, 191, 36, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.42)',
                }}
              >
                {/* Checkered Top Racing Stripe */}
                <div
                  className="h-5 w-full shrink-0 border-b border-cyan-200/25 sm:h-6 [@media(max-height:520px)]:h-3.5"
                  style={CHECKERED_HEADER_BG}
                />

                <div className="min-h-0 flex-1 overflow-y-auto flex flex-col gap-2 px-3.5 pt-2 pb-3.5 sm:gap-2.5 sm:px-4 sm:pb-4 [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-2 [@media(max-height:520px)]:items-start [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:p-2.5">
                  {/* Top Inset Prompt Banner */}
                  <div
                    className="rounded-xl px-3 py-2 text-center text-[11px] font-semibold leading-snug text-white sm:text-xs [@media(max-height:520px)]:col-span-2 [@media(max-height:520px)]:py-1"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    {t.titleBannerPre}{' '}
                    <span className="font-bold text-amber-300">{t.titleBannerHighlight}</span>{' '}
                    {t.titleBannerPost}
                  </div>

                  {/* Left Column in Landscape: Google Account + Unique Nickname */}
                  <div className="flex flex-col gap-2 [@media(max-height:520px)]:gap-1.5">
                    {user ? (
                      <div
                        className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                        style={HOME_NAVY_INSET_STYLE}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <GoogleLogoIcon />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                              {t.googleAccount}
                            </div>
                            <div className="truncate font-rally text-sm font-bold text-white">
                              {savedNickname || user.displayName || user.email}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onSignOut}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-300/35 bg-blue-900/65 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800/80"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{t.signOut}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="google-signin-btn"
                        disabled={authLoading}
                        onClick={onSignInGoogle}
                        className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition-transform hover:scale-[1.01] active:scale-95 sm:min-h-[44px] sm:text-sm"
                        style={HOME_CYAN_BTN_STYLE}
                      >
                        <GoogleLogoIcon />
                        <span>{authLoading ? t.signingIn : t.signInGoogle}</span>
                      </button>
                    )}

                    {authError && (
                      <p className="rounded-lg border border-red-400/50 bg-red-950/80 px-2.5 py-1 text-[11px] font-medium text-red-200">
                        {authError}
                      </p>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onSaveNickname();
                      }}
                      className="flex flex-col gap-1"
                    >
                      <label
                        htmlFor="racer-nickname"
                        className="text-[10px] font-bold uppercase tracking-wider text-amber-200 sm:text-[11px]"
                      >
                        {t.racerNicknameLabel}
                      </label>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <div
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2"
                          style={HOME_NAVY_INSET_STYLE}
                        >
                          <UserIcon className="h-4 w-4 shrink-0 text-slate-200" />
                          <input
                            id="racer-nickname"
                            data-testid="nickname-input"
                            type="text"
                            maxLength={20}
                            value={nicknameInput}
                            onChange={(e) => onNicknameInputChange(e.target.value)}
                            placeholder={t.racerNicknamePlaceholder}
                            className="min-w-0 flex-1 bg-transparent text-xs font-bold text-white placeholder-slate-400 outline-none sm:text-sm"
                          />
                        </div>
                        <button
                          type="submit"
                          data-testid="save-nickname-btn"
                          disabled={nicknameStatus === 'saving' || nicknameStatus === 'checking'}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60 sm:px-4 sm:py-2 sm:text-sm"
                          style={HOME_GREEN_BTN_STYLE}
                        >
                          <Check className="h-4 w-4 stroke-[2.6]" />
                          <span>
                            {nicknameStatus === 'saving'
                              ? t.saving
                              : nicknameStatus === 'checking'
                                ? '...'
                                : t.save}
                          </span>
                        </button>
                      </div>

                      {nicknameMessage && (
                        <div
                          data-testid="nickname-feedback"
                          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            nicknameStatus === 'duplicate' || nicknameStatus === 'error'
                              ? 'bg-red-950/75 text-red-200'
                              : 'bg-blue-950/70 text-emerald-200'
                          }`}
                        >
                          {nicknameStatus === 'duplicate' || nicknameStatus === 'error' ? (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-300" />
                          ) : (
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_#4ade80]" />
                          )}
                          <span className="truncate">{nicknameMessage}</span>
                        </div>
                      )}
                    </form>
                  </div>

                  {/* Right Column in Landscape: Solo, Multiplayer, Leaderboard & Settings */}
                  <div className="flex flex-col gap-1.5 sm:gap-2 [@media(max-height:520px)]:justify-center">
                    <button
                      type="button"
                      data-start="true"
                      data-gamepad-default="true"
                      data-testid="menu-start-btn"
                      onClick={onStart}
                      className="relative flex min-h-[42px] items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-1.5 font-rally text-sm font-extrabold text-slate-950 transition-transform hover:scale-[1.015] active:scale-95 sm:min-h-[46px] sm:text-base"
                      style={HOME_GOLD_BTN_STYLE}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-14 opacity-20"
                        style={CHECKERED_HEADER_BG}
                      />
                      <Play className="h-4 w-4 fill-slate-950 sm:h-5 sm:w-5" />
                      <span>{t.startSolo}</span>
                      <img
                        src={getCountryFlagUrl(selectedCountry.code)}
                        alt={selectedCountry.name}
                        className="ml-0.5 h-4 w-6 rounded-[2px] border border-slate-900/45 object-cover shadow-sm"
                      />
                    </button>

                    <button
                      type="button"
                      data-testid="menu-multiplayer-btn"
                      onClick={onOpenMultiplayer}
                      className="relative flex min-h-[42px] items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-1.5 font-rally text-sm font-bold text-white transition-transform hover:scale-[1.015] active:scale-95 sm:min-h-[46px] sm:text-base"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-14 opacity-20"
                        style={CHECKERED_HEADER_BG}
                      />
                      <Users className="h-4 w-4 sm:h-5 sm:w-5" />
                      <span>{t.startMultiplayer}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        data-testid="menu-leaderboard-btn"
                        onClick={onOpenLeaderboard}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[42px] sm:text-sm"
                        style={HOME_ROSE_BTN_STYLE}
                      >
                        <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span>{t.leaderboard}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="menu-settings-btn"
                        onClick={onOpenSettings}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[42px] sm:text-sm"
                        style={HOME_ROYAL_BTN_STYLE}
                      >
                        <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span>{t.settings}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Control Hint Bar */}
            <div className="flex shrink-0 justify-center [@media(max-height:430px)]:hidden">
              <p
                className="rounded-xl px-3.5 py-1 text-center text-[10px] font-semibold text-white shadow-lg backdrop-blur-md sm:px-5 sm:py-1.5 sm:text-xs"
                style={{
                  background: 'rgba(8, 18, 42, 0.62)',
                  border: '1px solid rgba(125, 211, 252, 0.4)',
                }}
              >
                {t.controlsHint}
              </p>
            </div>
          </div>
        )}

      {/* WORLDWIDE COUNTRY FLAG PICKER MODAL */}
      {showFlagPicker && (
        <div
          data-testid="flag-picker-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
        >
          <div
            className="flex max-h-[calc(100dvh-16px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl text-white sm:max-h-[90dvh]"
            style={HOME_COBALT_CARD_STYLE}
          >
            {/* Header */}
            <div
              className="flex shrink-0 items-center justify-between border-b border-cyan-300/30 px-4 py-2.5 sm:px-5 sm:py-3.5"
              style={CHECKERED_HEADER_BG}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Globe className="h-5 w-5 shrink-0 text-cyan-200" />
                <div className="min-w-0">
                  <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                    {t.chooseFlagTitle}
                  </h2>
                  <p className="truncate text-[11px] text-cyan-100">
                    {t.chooseFlagSubtitle(ALL_COUNTRIES.length)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="close-flag-picker-btn"
                onClick={onCloseFlagPicker}
                className="shrink-0 rounded-lg border border-cyan-300/40 bg-blue-950/65 p-1.5 text-white hover:bg-blue-900"
                aria-label={t.mainMenuBtn}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Search & Continent Filter */}
            <div className="shrink-0 space-y-2 border-b border-cyan-300/20 bg-blue-950/25 px-3.5 py-2 sm:px-5 sm:py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-cyan-300" />
                <input
                  type="text"
                  data-testid="flag-search-input"
                  value={flagSearch}
                  onChange={(e) => setFlagSearch(e.target.value)}
                  placeholder={t.flagSearchPlaceholder}
                  className="w-full rounded-xl border border-cyan-300/45 bg-blue-950/65 py-1.5 pr-3 pl-9 text-xs text-white placeholder-slate-300 outline-none focus:border-amber-300 sm:py-2 sm:text-sm"
                />
              </div>
              <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {WORLD_CONTINENTS.map((cont) => {
                  const active = continentFilter === cont;
                  return (
                    <button
                      key={cont}
                      type="button"
                      onClick={() => setContinentFilter(cont)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:text-xs ${
                        active
                          ? 'border border-amber-300 bg-amber-400/25 text-amber-100'
                          : 'border border-cyan-300/25 bg-blue-950/55 text-cyan-100 hover:bg-blue-900/70'
                      }`}
                    >
                      {cont === 'All' ? t.allContinent : cont}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Worldwide Flag Grid */}
            <div className="min-h-[84px] min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3">
              {filteredCountries.length === 0 ? (
                <p className="py-10 text-center text-sm text-cyan-100">
                  {t.noFlagsMatch(flagSearch)}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {filteredCountries.map((country) => {
                    const isSelected = country.code === selectedCountry.code;
                    return (
                      <button
                        key={country.code}
                        type="button"
                        data-testid={`flag-option-${country.code}`}
                        onClick={() => onSelectCountryCode(country.code)}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left transition-all"
                        style={{
                          ...HOME_NAVY_INSET_STYLE,
                          border: isSelected
                            ? '1.5px solid #fde047'
                            : '1px solid rgba(56, 189, 248, 0.3)',
                          boxShadow: isSelected
                            ? '0 0 14px rgba(253, 224, 71, 0.38)'
                            : undefined,
                        }}
                      >
                        <img
                          src={getCountryFlagUrl(country.code)}
                          alt={country.name}
                          loading="lazy"
                          className="h-6 w-8 shrink-0 rounded-[3px] border border-white/25 object-cover shadow-sm"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                          {country.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 flex-col gap-2 border-t border-cyan-300/25 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={getCountryFlagUrl(selectedCountry.code)}
                  alt={selectedCountry.name}
                  className="h-7 w-10 shrink-0 rounded border border-amber-300/75 object-cover shadow sm:h-8 sm:w-11"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                    {t.selectedFlagLabel}
                  </div>
                  <div
                    data-testid="selected-flag-label"
                    className="truncate font-rally text-xs font-bold text-white sm:text-sm"
                  >
                    {selectedCountry.name} ({selectedCountry.code.toUpperCase()})
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  data-testid="flag-picker-home-btn"
                  onClick={onReturnTitle}
                  className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[44px] sm:flex-initial sm:px-4 sm:py-2.5 sm:text-sm"
                  style={HOME_ROYAL_BTN_STYLE}
                >
                  <Home className="h-4 w-4 shrink-0 text-amber-200" />
                  <span>{t.mainMenuBtn}</span>
                </button>

                <button
                  type="button"
                  data-testid="confirm-flag-start-btn"
                  data-gamepad-default="true"
                  onClick={onConfirmFlagStart}
                  className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-1.5 font-rally text-xs font-bold text-slate-950 transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[44px] sm:flex-initial sm:px-6 sm:py-2.5 sm:text-base"
                  style={HOME_GOLD_BTN_STYLE}
                >
                  <Wrench className="h-4 w-4 shrink-0 text-slate-950" />
                  <span>{t.nextGarageBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL (With Language Toggle & Graphics Quality Low / Medium / High) */}
      {showSettings && (
        <div
          data-testid="settings-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
        >
          <div
            className="flex max-h-[calc(100dvh-16px)] w-full max-w-md flex-col overflow-hidden rounded-2xl text-white [@media(max-height:520px)]:max-w-xl"
            style={HOME_COBALT_CARD_STYLE}
          >
            <div
              className="flex shrink-0 items-center justify-between border-b border-cyan-300/30 px-4 py-2.5 sm:px-5 sm:py-3"
              style={CHECKERED_HEADER_BG}
            >
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-cyan-200" />
                <h2 className="font-rally text-base font-bold text-amber-200 sm:text-xl">
                  {t.settingsTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseSettings}
                className="rounded-lg border border-cyan-300/40 bg-blue-950/65 p-1.5 text-white hover:bg-blue-900"
                aria-label={t.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5 [@media(max-height:520px)]:p-2.5">
              <div className="grid gap-2 sm:gap-2.5 [@media(max-height:520px)]:grid-cols-2">
                {/* Language Switcher (English / ไทย) */}
                {onLanguageChange && (
                  <div
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 sm:px-3.5 [@media(max-height:520px)]:col-span-2"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
                      <Globe className="h-4 w-4 text-cyan-300" />
                      <span>{t.languageLabel}</span>
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl border border-cyan-300/30 bg-blue-950/85 p-1">
                      <button
                        type="button"
                        data-testid="settings-lang-en"
                        onClick={() => onLanguageChange('en')}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                          language === 'en'
                            ? 'text-slate-950'
                            : 'text-cyan-100 hover:bg-blue-900/60'
                        }`}
                        style={language === 'en' ? HOME_GOLD_BTN_STYLE : undefined}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        data-testid="settings-lang-th"
                        onClick={() => onLanguageChange('th')}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                          language === 'th'
                            ? 'text-slate-950'
                            : 'text-cyan-100 hover:bg-blue-900/60'
                        }`}
                        style={language === 'th' ? HOME_GOLD_BTN_STYLE : undefined}
                      >
                        ไทย
                      </button>
                    </div>
                  </div>
                )}

                {/* Graphics Quality Selector */}
                <div
                  className="rounded-xl px-3 py-2.5 sm:px-3.5 [@media(max-height:520px)]:col-span-2"
                  style={HOME_NAVY_INSET_STYLE}
                >
                  <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                    <span className="flex items-center gap-2">
                      <Monitor className="h-4 w-4 text-amber-300" />
                      <span>{t.graphicsLabel}</span>
                    </span>
                    <span className="text-[11px] font-bold text-cyan-300 uppercase">
                      {graphicsQuality}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {gfxOptions.map((opt) => {
                      const active = graphicsQuality === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-testid={`settings-gfx-${opt.value}`}
                          onClick={() => onGraphicsQualityChange(opt.value)}
                          className={`rounded-xl px-2 py-1.5 text-center text-xs font-bold transition-transform active:scale-95 ${
                            active ? 'text-slate-950' : 'text-cyan-100 hover:bg-blue-900/60'
                          }`}
                          style={
                            active
                              ? HOME_GOLD_BTN_STYLE
                              : {
                                  background: 'rgba(15, 42, 94, 0.75)',
                                  border: '1px solid rgba(56, 189, 248, 0.32)',
                                }
                          }
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[10px] text-cyan-200/85">
                    {gfxOptions.find((o) => o.value === graphicsQuality)?.hint}
                  </p>
                </div>

                {/* Background Music */}
                <div className="rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5" style={HOME_NAVY_INSET_STYLE}>
                  <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                    <span className="flex items-center gap-2">
                      <Music className="h-4 w-4 text-amber-300" />
                      <span>{t.bgMusicLabel}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-rally text-xs text-amber-200">
                        {musicMuted ? '0%' : `${Math.round(musicVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        onClick={onToggleMusicMute}
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                          musicMuted
                            ? 'border-red-400/50 bg-red-950/75 text-red-200'
                            : 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200'
                        }`}
                      >
                        {musicMuted ? t.off : t.on}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    data-testid="music-volume-slider"
                    data-gamepad-default="true"
                    aria-label={t.bgMusicLabel}
                    min={0}
                    max={100}
                    step={1}
                    value={musicMuted ? 0 : Math.round(musicVolume * 100)}
                    onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
                    className="mt-1.5 h-2 w-full cursor-pointer accent-amber-400"
                  />
                </div>

                {/* SFX Volume */}
                <div className="rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5" style={HOME_NAVY_INSET_STYLE}>
                  <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                    <span className="flex items-center gap-2">
                      {muted ? (
                        <VolumeX className="h-4 w-4 text-red-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-cyan-300" />
                      )}
                      <span>{t.sfxLabel}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-rally text-xs text-cyan-200">
                        {muted ? '0%' : `${Math.round(sfxVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                          muted
                            ? 'border-red-400/50 bg-red-950/75 text-red-200'
                            : 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200'
                        }`}
                      >
                        {muted ? t.muted : t.on}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    data-testid="sfx-volume-slider"
                    aria-label={t.sfxLabel}
                    min={0}
                    max={100}
                    step={1}
                    value={muted ? 0 : Math.round(sfxVolume * 100)}
                    onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
                    className="mt-1.5 h-2 w-full cursor-pointer accent-cyan-400"
                  />
                </div>

                {/* Steering Pad */}
                <button
                  type="button"
                  data-testid="settings-touch-toggle-btn"
                  onClick={onToggleTouchControls}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:brightness-110 sm:px-3.5 sm:py-2.5 sm:text-sm"
                  style={HOME_NAVY_INSET_STYLE}
                >
                  <span className="flex items-center gap-2 text-left">
                    <Gamepad2 className="h-4 w-4 shrink-0 text-cyan-300" />
                    <span>
                      <span className="block">{t.steeringPadLabel}</span>
                      <span className="block text-[10px] font-normal text-cyan-100/75">
                        {t.steeringPadHint}
                      </span>
                    </span>
                  </span>
                  <span className={`shrink-0 ${showTouchControls ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {showTouchControls ? t.on : t.swipeMode}
                  </span>
                </button>

                {/* Fullscreen & Android App */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold hover:brightness-110"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    <span className="flex items-center gap-1.5">
                      {isFullscreen ? (
                        <Minimize2 className="h-4 w-4 text-cyan-300" />
                      ) : (
                        <Maximize2 className="h-4 w-4 text-amber-300" />
                      )}
                      <span>{t.fullscreen}</span>
                    </span>
                    <span className="text-cyan-300">{isFullscreen ? t.on : t.off}</span>
                  </button>

                  <div
                    className="flex items-center justify-between rounded-xl px-2.5 py-1.5"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    <span className="text-xs font-semibold">{t.appLabel}</span>
                    <AndroidAppButton compact language={language} />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 justify-end border-t border-cyan-300/25 px-3.5 py-2 sm:px-5 sm:py-3">
              <button
                type="button"
                data-testid="settings-done-btn"
                onClick={onCloseSettings}
                className="min-h-[38px] w-full rounded-xl px-6 py-1.5 font-rally text-sm font-bold text-slate-950 transition-transform active:scale-95 sm:min-h-[40px] sm:w-auto sm:py-2"
                style={HOME_GOLD_BTN_STYLE}
              >
                {t.okDone}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && !showLeaderboard && !showSettings && (
        <div
          data-testid="pause-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
        >
          <div
            className="flex max-h-[calc(100dvh-16px)] w-full max-w-sm flex-col overflow-hidden rounded-2xl text-white [@media(max-height:520px)]:max-w-lg"
            style={HOME_COBALT_CARD_STYLE}
          >
            <div
              className="shrink-0 border-b border-cyan-300/30 px-4 py-2.5 sm:px-6 sm:py-3.5"
              style={CHECKERED_HEADER_BG}
            >
              <h2 className="font-rally text-xl font-bold text-amber-200 sm:text-2xl">
                {t.pausedTitle}
              </h2>
              <p className="mt-0.5 text-[11px] text-cyan-100 sm:text-xs">{t.pausedSubtitle}</p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5 [@media(max-height:520px)]:p-3">
              <div className="grid grid-cols-1 gap-2 sm:gap-2.5 [@media(max-height:520px)]:grid-cols-2">
                <button
                  type="button"
                  data-gamepad-default="true"
                  onClick={onResume}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-bold text-slate-950 transition-transform active:scale-95 sm:min-h-[44px] sm:text-base [@media(max-height:520px)]:col-span-2"
                  style={HOME_GOLD_BTN_STYLE}
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  <span>{t.resumeRace}</span>
                </button>
                {!isMultiplayerActive && (
                  <>
                    <button
                      type="button"
                      onClick={onRestartRun}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-white transition-transform active:scale-95 sm:min-h-[44px] sm:text-sm"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" />
                      <span>{t.restartStage1}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenGarage}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-white transition-transform active:scale-95 sm:min-h-[44px] sm:text-sm"
                      style={HOME_ROYAL_BTN_STYLE}
                    >
                      <Wrench className="h-4 w-4 shrink-0 text-amber-200" />
                      <span>{t.tukTukGarage}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-cyan-200 transition-colors hover:brightness-110 sm:min-h-[44px] sm:text-sm"
                  style={HOME_NAVY_INSET_STYLE}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  <span>{t.settingsTitle}</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-white transition-transform active:scale-95 sm:min-h-[44px] sm:text-sm"
                  style={HOME_ROSE_BTN_STYLE}
                >
                  <Home className="h-4 w-4 shrink-0" />
                  <span>{isMultiplayerActive ? t.leaveRoomMenu : t.mainMenuBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR / FINISH LINE MODAL (Solo Mode - Docked Left so Tuk-Tuk Celebration stays visible) */}
      {!isMultiplayerActive && phase === 'stage_clear' && runSummary && !showLeaderboard && !showSettings && (
        <div
          data-testid="stage-clear-modal"
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-start p-2 sm:p-5 [@media(max-height:520px)]:p-1.5"
        >
          <div
            className="pointer-events-auto flex max-h-[calc(100dvh-16px)] w-[min(94vw,355px)] flex-col overflow-hidden rounded-2xl text-white sm:max-h-[calc(100dvh-32px)] sm:w-full sm:max-w-sm [@media(max-height:520px)]:max-h-[calc(100dvh-12px)] [@media(max-height:520px)]:w-[min(56vw,365px)]"
            style={HOME_COBALT_CARD_STYLE}
          >
            <div
              className="shrink-0 border-b border-cyan-300/30 px-3.5 py-2.5 sm:px-4 [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-2"
              style={CHECKERED_HEADER_BG}
            >
              {runSummary.isFinalVictory && (
                <div
                  data-testid="final-thank-you-banner"
                  className="mb-2 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-500/30 via-yellow-400/20 to-emerald-500/25 px-3 py-1.5 text-center shadow-inner sm:py-2"
                >
                  <div className="font-rally text-base font-extrabold tracking-wide text-amber-200 sm:text-2xl">
                    {t.thankYouPlaying}
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-cyan-100 sm:text-[11px]">
                    {t.thankYouSub}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Flag className="h-5 w-5 shrink-0 text-emerald-300 sm:h-6 sm:w-6" />
                  <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-lg">
                    {runSummary.isFinalVictory
                      ? t.grandChampion
                      : stageI18n[runSummary.stage].clearTitle}
                  </h2>
                </div>
                <span className="font-mono-rally shrink-0 text-xs font-bold text-cyan-200 sm:text-sm">
                  {formatRallyTime(runSummary.elapsedTime)}
                </span>
              </div>

              <p className="mt-0.5 text-[11px] leading-snug text-cyan-50 sm:mt-1 sm:text-xs">
                {stageI18n[runSummary.stage].clearSubtitle}
              </p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 [@media(max-height:520px)]:p-2.5">
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="rounded-xl p-2 text-center sm:p-2.5" style={HOME_NAVY_INSET_STYLE}>
                  <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.totalScore}</div>
                  <div className="font-mono-rally mt-0.5 text-base font-bold text-amber-300 sm:text-xl">
                    {runSummary.score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl p-2 text-center sm:p-2.5" style={HOME_NAVY_INSET_STYLE}>
                  <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.totalDist}</div>
                  <div className="font-mono-rally mt-0.5 text-base font-bold text-cyan-300 sm:text-xl">
                    {runSummary.distanceMeters.toLocaleString()}m
                  </div>
                </div>
                <div className="rounded-xl p-2 text-center sm:p-2.5" style={HOME_NAVY_INSET_STYLE}>
                  <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.bestDrift}</div>
                  <div className="font-mono-rally mt-0.5 text-base font-bold text-emerald-300 sm:text-xl">
                    +{runSummary.maxDriftCombo}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 rounded-xl px-3 py-2 sm:mt-3" style={HOME_NAVY_INSET_STYLE}>
                <div className="mb-1 flex items-center justify-between border-b border-cyan-300/20 pb-1 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-yellow-300 tabular-nums">
                    <Coins className="h-3.5 w-3.5" />
                    {t.runCoins}: +{runSummary.coinsEarnedInRun.toLocaleString()}
                  </span>
                  <span className="font-mono-rally text-[11px] font-bold text-amber-200 tabular-nums">
                    {t.wallet}: {walletCoins.toLocaleString()}
                  </span>
                </div>
                {user ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-cyan-200">
                      {savedNickname || user.displayName || user.email}
                    </span>
                    <span className="shrink-0 text-slate-200">
                      {saveStatus === 'saving'
                        ? t.saving
                        : saveStatus === 'saved'
                          ? t.scoreSaved
                          : saveStatus === 'error'
                            ? saveError || t.saveFailed
                            : t.ready}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-200">{t.signInToSave}</span>
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={onSignInGoogle}
                      className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      {t.signIn}
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:mt-3.5">
                {runSummary.isFinalVictory ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="final-main-menu-btn"
                      data-gamepad-default="true"
                      onClick={onReturnTitle}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-bold text-slate-950 transition-transform hover:scale-[1.02] active:scale-95 sm:text-base"
                      style={HOME_GOLD_BTN_STYLE}
                    >
                      <Home className="h-4 w-4 text-slate-950" />
                      <span>{t.mainMenuBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:text-sm"
                      style={HOME_ROSE_BTN_STYLE}
                    >
                      <Trophy className="h-4 w-4" />
                      <span>{t.leaderboardShort}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="next-stage-btn"
                      data-gamepad-default="true"
                      onClick={onNextStage}
                      className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-bold text-slate-950 transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[46px] sm:text-base"
                      style={HOME_GOLD_BTN_STYLE}
                    >
                      <Play className="h-4 w-4 fill-slate-950" />
                      <span>{stageI18n[runSummary.stage].nextCta}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={onOpenLeaderboard}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[42px] sm:text-sm"
                        style={HOME_ROSE_BTN_STYLE}
                      >
                        <Trophy className="h-4 w-4" />
                        <span>{t.leaderboardShort}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onReturnTitle}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[42px] sm:text-sm"
                        style={HOME_ROYAL_BTN_STYLE}
                      >
                        <Home className="h-4 w-4" />
                        <span>{t.mainMenuBtn}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / CRASH RESULTS MODAL */}
      {phase === 'gameover' &&
        runSummary &&
        (!isMultiplayerActive || runSummary.canReviveWithAmulet) &&
        !showLeaderboard &&
        !showSettings && (
          <div
            data-testid="gameover-modal"
            className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
          >
            <div
              className="flex max-h-[calc(100dvh-16px)] w-full max-w-md flex-col overflow-hidden rounded-2xl text-white [@media(max-height:520px)]:max-w-xl"
              style={HOME_COBALT_CARD_STYLE}
            >
              <div
                className="flex shrink-0 items-center justify-between border-b border-cyan-300/30 px-4 py-2.5 sm:px-6 sm:py-3.5"
                style={CHECKERED_HEADER_BG}
              >
                <h2 className="truncate font-rally text-lg font-bold text-amber-200 sm:text-2xl">
                  {t.raceOver(runSummary.stage)}
                </h2>
                <span className="font-mono-rally shrink-0 text-xs font-bold text-cyan-200 sm:text-sm">
                  {formatRallyTime(runSummary.elapsedTime)}
                </span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5 [@media(max-height:520px)]:p-3">
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  <div className="rounded-xl p-2 text-center sm:p-3" style={HOME_NAVY_INSET_STYLE}>
                    <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.scoreLabel}</div>
                    <div className="font-mono-rally mt-0.5 text-base font-bold text-amber-300 sm:mt-1 sm:text-xl">
                      {runSummary.score.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl p-2 text-center sm:p-3" style={HOME_NAVY_INSET_STYLE}>
                    <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.distanceLabel}</div>
                    <div className="font-mono-rally mt-0.5 text-base font-bold text-cyan-300 sm:mt-1 sm:text-xl">
                      {runSummary.distanceMeters.toLocaleString()}m
                    </div>
                  </div>
                  <div className="rounded-xl p-2 text-center sm:p-3" style={HOME_NAVY_INSET_STYLE}>
                    <div className="text-[10px] text-cyan-200 sm:text-[11px]">{t.bestDrift}</div>
                    <div className="font-mono-rally mt-0.5 text-base font-bold text-emerald-300 sm:mt-1 sm:text-xl">
                      +{runSummary.maxDriftCombo}
                    </div>
                  </div>
                </div>

                {!isMultiplayerActive && (
                  <div
                    className="mt-2.5 flex items-center justify-between rounded-xl px-3 py-1.5 text-xs sm:mt-3 sm:px-3.5 sm:py-2"
                    style={HOME_NAVY_INSET_STYLE}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-yellow-300 tabular-nums">
                      <Coins className="h-4 w-4" />
                      {t.coinsEarned}: +{runSummary.coinsEarnedInRun.toLocaleString()}
                    </span>
                    <span className="font-mono-rally font-bold text-amber-200 tabular-nums">
                      {t.wallet}: {walletCoins.toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="mt-2.5 rounded-xl p-2.5 sm:mt-3 sm:p-3.5" style={HOME_NAVY_INSET_STYLE}>
                  {user ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-cyan-200">
                          {savedNickname || user.displayName || user.email}
                        </div>
                        <div className="text-[11px] text-slate-200">
                          {saveStatus === 'saving'
                            ? t.savingToLeaderboard
                            : saveStatus === 'saved'
                              ? t.scoreSaved
                              : saveStatus === 'error'
                                ? saveError || t.couldNotSaveScore
                                : t.readyToSaveScore}
                        </div>
                      </div>
                      {saveStatus === 'saved' ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <button
                          type="button"
                          disabled={saveStatus === 'saving'}
                          onClick={onSaveScore}
                          className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold text-white"
                          style={HOME_CYAN_BTN_STYLE}
                        >
                          {t.saveScore}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-xs text-slate-100">
                        {t.signInSaveRecord}
                      </span>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={onSignInGoogle}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white sm:py-2"
                        style={HOME_CYAN_BTN_STYLE}
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>{authLoading ? t.signingIn : t.signInAndSave}</span>
                      </button>
                    </div>
                  )}
                  {authError && <p className="mt-2 text-xs text-red-300">{authError}</p>}
                </div>

                {runSummary.canReviveWithAmulet && (
                  <button
                    type="button"
                    data-testid="amulet-revive-btn"
                    data-gamepad-default="true"
                    onClick={onReviveWithAmulet}
                    className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-extrabold text-slate-950 shadow-xl transition-transform hover:scale-[1.02] active:scale-95 sm:mt-4 sm:min-h-[48px] sm:py-2.5 sm:text-base"
                    style={HOME_GOLD_BTN_STYLE}
                  >
                    <Sparkles className="h-5 w-5 text-amber-900" />
                    <span>{t.amuletReviveBtn}</span>
                  </button>
                )}

                {isMultiplayerActive ? (
                  <div className="mt-3 flex flex-wrap gap-2 sm:mt-4 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={onMultiplayerFinishCrash}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-xs font-bold text-white sm:min-h-[44px] sm:py-2.5 sm:text-sm"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      <span>{t.mpFinishCrashBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onReturnTitle}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-rally text-xs font-bold text-white sm:min-h-[44px] sm:py-2.5 sm:text-sm"
                      style={HOME_ROSE_BTN_STYLE}
                      aria-label={t.leaveRoomBtn}
                    >
                      <Home className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2 sm:mt-4 sm:gap-2.5">
                    <button
                      type="button"
                      data-start="true"
                      data-gamepad-default={runSummary.canReviveWithAmulet ? undefined : 'true'}
                      onClick={onRestartRun}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 font-rally text-sm font-bold transition-transform active:scale-95 sm:min-h-[44px] sm:py-2.5 sm:text-base"
                      style={runSummary.canReviveWithAmulet ? HOME_ROYAL_BTN_STYLE : HOME_GOLD_BTN_STYLE}
                    >
                      <RotateCcw
                        className={`h-4 w-4 ${runSummary.canReviveWithAmulet ? 'text-white' : 'text-slate-950'}`}
                      />
                      <span className={runSummary.canReviveWithAmulet ? 'text-white' : 'text-slate-950'}>
                        {t.playAgain}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="gameover-garage-btn"
                      onClick={onOpenGarage}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-rally text-xs font-bold text-white sm:min-h-[44px] sm:px-3.5 sm:py-2.5 sm:text-sm"
                      style={HOME_CYAN_BTN_STYLE}
                    >
                      <Wrench className="h-4 w-4" />
                      <span>{t.garage}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 font-rally text-xs font-bold text-white sm:min-h-[44px] sm:px-3.5 sm:py-2.5 sm:text-sm"
                      style={HOME_ROSE_BTN_STYLE}
                      aria-label={t.leaderboard}
                    >
                      <Trophy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onReturnTitle}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 font-rally text-xs font-bold text-white sm:min-h-[44px] sm:px-3.5 sm:py-2.5 sm:text-sm"
                      style={HOME_ROYAL_BTN_STYLE}
                      aria-label={t.mainMenuBtn}
                    >
                      <Home className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* LEADERBOARD MODAL */}
      {showLeaderboard && (
        <div
          data-testid="leaderboard-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
        >
          <div
            className="flex max-h-[calc(100dvh-16px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl text-white sm:max-h-[86dvh] [@media(max-height:520px)]:max-w-xl"
            style={HOME_COBALT_CARD_STYLE}
          >
            <div
              className="flex shrink-0 items-center justify-between border-b border-cyan-300/30 px-4 py-2.5 sm:px-5 sm:py-3.5"
              style={CHECKERED_HEADER_BG}
            >
              <div className="flex min-w-0 items-center gap-2">
                <Trophy className="h-5 w-5 shrink-0 text-amber-300" />
                <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                  {t.globalLeaderboard}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseLeaderboard}
                className="shrink-0 rounded-lg border border-cyan-300/40 bg-blue-950/65 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-900"
              >
                {t.close}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3">
              {leaderboardLoading ? (
                <p className="py-8 text-center text-sm text-cyan-100">{t.loadingRankings}</p>
              ) : leaderboard.length === 0 ? (
                <p className="py-8 text-center text-sm text-cyan-100">{t.noScoresYet}</p>
              ) : (
                <div className="overflow-x-auto rounded-xl" style={HOME_NAVY_INSET_STYLE}>
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-cyan-300/20 text-[11px] text-cyan-200 sm:text-xs">
                        <th className="py-2 pr-2 pl-3 sm:py-2.5">#</th>
                        <th className="py-2 sm:py-2.5">{t.racerCol}</th>
                        <th className="py-2 text-right sm:py-2.5">{t.distanceLabel}</th>
                        <th className="py-2 text-right sm:py-2.5">{t.driftCol}</th>
                        <th className="py-2 pr-3 text-right sm:py-2.5">{t.scoreLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((entry, idx) => {
                        const isMe = user && entry.uid === user.uid;
                        return (
                          <tr
                            key={entry.uid}
                            className={`border-b border-cyan-300/10 last:border-b-0 ${
                              isMe ? 'bg-cyan-500/20 text-cyan-100' : ''
                            }`}
                          >
                            <td className="font-mono-rally py-2 pr-2 pl-3 font-bold text-amber-300 sm:py-2.5">
                              {idx + 1}
                            </td>
                            <td className="max-w-[140px] truncate py-2 font-medium sm:max-w-[160px] sm:py-2.5">
                              {entry.playerName}
                              {isMe && <span className="ml-1.5 text-[11px] text-cyan-300">{t.youTag}</span>}
                            </td>
                            <td className="font-mono-rally py-2 text-right text-cyan-100 sm:py-2.5">
                              {entry.distanceMeters.toLocaleString()}m
                            </td>
                            <td className="font-mono-rally py-2 text-right text-emerald-300 sm:py-2.5">
                              +{entry.maxDriftCombo}
                            </td>
                            <td className="font-mono-rally py-2 pr-3 text-right font-bold text-white sm:py-2.5">
                              {entry.score.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-cyan-300/25 px-3.5 py-2.5 text-xs text-cyan-100 sm:px-5 sm:py-3">
              {user ? (
                <span className="truncate text-cyan-200">
                  {t.signedInAs}: {savedNickname || user.email}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold text-white"
                  style={HOME_CYAN_BTN_STYLE}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t.signInGoogle}</span>
                </button>
              )}
              <button
                type="button"
                data-gamepad-default="true"
                onClick={onCloseLeaderboard}
                className="shrink-0 rounded-lg px-5 py-1.5 font-bold text-slate-950"
                style={HOME_GOLD_BTN_STYLE}
              >
                {t.ok}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

import React from 'react';
import {
  Wrench,
  Coins,
  Play,
  ArrowLeft,
  Check,
  RotateCcw,
  RotateCw,
  Compass,
  Heart,
  Shield,
  Siren,
  Volume2,
  Lock,
  Sparkles,
  Bomb,
  Clock,
  Flame,
  Palette,
  Ban,
} from 'lucide-react';
import {
  BOMB_UNIT_PRICE,
  DOLL_UNIT_PRICE,
  GARAGE_CATALOG,
  MAX_BOMB_COUNT,
  MAX_DOLL_COUNT,
  PAINT_CHANGE_PRICE,
  PAINT_PART_PALETTES,
  TUKTUK_PAINT_PART_IDS,
  arePaintConfigsEqual,
  getDollCountFromIds,
  getNextBuyableDollId,
  isDollItemId,
  type GarageItemDefinition,
  type GarageItemId,
  type PlayerGarageProfile,
  type TukTukPaintConfig,
  type TukTukPaintPartId,
} from '../game/garageItems';
import { findCountryByCode, getCountryFlagUrl } from '../data/countries';
import {
  CHECKERED_HEADER_BG,
  HOME_COBALT_CARD_STYLE,
  HOME_CYAN_BTN_STYLE,
  HOME_GOLD_BTN_STYLE,
  HOME_GREEN_BTN_STYLE,
  HOME_NAVY_INSET_STYLE,
  HOME_ROYAL_BTN_STYLE,
} from './uiTheme';
import { UI_TEXT, type AppLanguage } from '../i18n/translations';

interface GarageModalProps {
  language?: AppLanguage;
  profile: PlayerGarageProfile;
  draftPaint: TukTukPaintConfig;
  countryCode: string;
  garageError: string | null;
  busyItemId: GarageItemId | null;
  buyingBomb: boolean;
  applyingPaint: boolean;
  onRotateCamera: (deltaYaw: number) => void;
  onResetCamera: () => void;
  onBuyItem: (itemId: GarageItemId) => void;
  onBuyBomb: () => void;
  onToggleEquipItem: (itemId: GarageItemId) => void;
  onCycleDollEquip: () => void;
  onPreviewPaintChange: (next: TukTukPaintConfig) => void;
  onResetPaintPreview: () => void;
  onConfirmPaintPurchase: () => void;
  onStartRace: () => void;
  onBackToFlags: () => void;
}

function renderBombIcon() {
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
      <path d="M23 11 C25 7, 29 6, 30 9" fill="none" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="30" cy="9" r="2.8" fill="#fb923c" />
      <circle cx="30" cy="9" r="1.4" fill="#fef08a" />
      <rect x="19" y="10" width="5" height="4" rx="1" transform="rotate(28 21.5 12)" fill="#475569" />
      <circle cx="16.5" cy="21" r="10" fill="#1e293b" stroke="#fb923c" strokeWidth="1.4" />
      <ellipse cx="13" cy="17.5" rx="3" ry="1.8" transform="rotate(-25 13 17.5)" fill="rgba(255,255,255,0.22)" />
    </svg>
  );
}

function renderItemIcon(item: GarageItemDefinition) {
  if (item.id === 'kratip') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <path d="M18 3 L18 8" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="18" cy="11" rx="9" ry="3.2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
        <rect x="9" y="11" width="18" height="14" rx="3" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
        <rect x="8.5" y="16.5" width="19" height="3" fill="#78350f" />
        <rect x="11" y="25" width="14" height="5" rx="1.5" fill="#92400e" />
      </svg>
    );
  }
  if (item.id === 'speakers') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <rect x="4" y="7" width="12" height="22" rx="2.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
        <circle cx="10" cy="14" r="3" fill="#0ea5e9" />
        <circle cx="10" cy="23" r="4" fill="#334155" stroke="#38bdf8" strokeWidth="1.3" />
        <rect x="20" y="7" width="12" height="22" rx="2.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
        <circle cx="26" cy="14" r="3" fill="#0ea5e9" />
        <circle cx="26" cy="23" r="4" fill="#334155" stroke="#38bdf8" strokeWidth="1.3" />
      </svg>
    );
  }
  if (item.id === 'siren') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <ellipse cx="18" cy="28" rx="11" ry="3.2" fill="#334155" />
        <path
          d="M11 26 L12.5 14 C13 10.5 23 10.5 23.5 14 L25 26 Z"
          fill="#ef4444"
          stroke="#fecaca"
          strokeWidth="1.3"
        />
        <path d="M18 4 L18 8 M7 11 L10 13 M29 11 L26 13" stroke="#fca5a5" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.id === 'amulet') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <path d="M10 6 C11 14, 15 17, 18 17 C21 17, 25 14, 26 6" fill="none" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="16.5" y="16" width="3" height="3.5" rx="0.8" fill="#fbbf24" />
        <ellipse cx="18" cy="25.5" rx="6.2" ry="7.4" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
        <ellipse cx="18" cy="25.5" rx="3.4" ry="4.4" fill="#b45309" stroke="#fde68a" strokeWidth="0.9" />
      </svg>
    );
  }
  if (item.id === 'side_mirrors') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        {/* Left & Right Tuk-Tuk Pillar Side Mirrors */}
        <path d="M14 25 L9 18 L6 18" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M22 25 L27 18 L30 18" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="3" y="10" width="9.5" height="7.5" rx="2.4" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
        <rect x="4.5" y="11.4" width="6.5" height="4.6" rx="1.4" fill="#7dd3fc" />
        <rect x="23.5" y="10" width="9.5" height="7.5" rx="2.4" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
        <rect x="25" y="11.4" width="6.5" height="4.6" rx="1.4" fill="#7dd3fc" />
        <path d="M5.5 12.2 L8.5 15.2" stroke="rgba(255,255,255,0.75)" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M26 12.2 L29 15.2" stroke="rgba(255,255,255,0.75)" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.id === 'nitro') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <rect x="11" y="9" width="12" height="20" rx="5.5" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1.4" />
        <rect x="11" y="16" width="12" height="5" fill="#22c55e" />
        <rect x="15" y="5" width="4" height="4.5" rx="1" fill="#eab308" />
        <rect x="13" y="4" width="8" height="2" rx="1" fill="#ef4444" />
        <path d="M26 24 C29 20, 31 23, 28.5 27.5 C31.5 26, 33 28.5, 29 31 C25.5 31, 24.5 27.5, 26 24 Z" fill="#f97316" />
        <path d="M27 26 C28.5 24, 29.5 25.5, 28 28.5" stroke="#fef08a" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (item.category === 'doll') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        {/* Head + Plump White Segmented Body + Diagonal Blue Sash + Hanging Boots */}
        <ellipse cx="18" cy="7.5" rx="4.2" ry="3.8" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
        <ellipse cx="18" cy="10.2" rx="5.2" ry="2.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        <circle cx="16.4" cy="7.8" r="0.95" fill="#0f172a" />
        <circle cx="19.6" cy="7.8" r="0.95" fill="#0f172a" />
        <ellipse cx="11.2" cy="16.2" rx="2.8" ry="2.3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
        <ellipse cx="24.8" cy="16.2" rx="2.8" ry="2.3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
        <ellipse cx="18" cy="14.5" rx="6.6" ry="2.7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        <ellipse cx="18" cy="18.2" rx="6.8" ry="2.7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        <ellipse cx="18" cy="21.8" rx="6.4" ry="2.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        {/* Diagonal Royal-Blue Sash */}
        <path d="M22.8 12.2 L12.2 21.8 L14.5 23.6 L24.6 14 Z" fill="#1d4ed8" stroke="#facc15" strokeWidth="0.8" />
        {/* Seated Thighs + Hanging Boots */}
        <ellipse cx="14.5" cy="25.5" rx="2.8" ry="2.3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        <ellipse cx="21.5" cy="25.5" rx="2.8" ry="2.3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
        <rect x="12.2" y="27.5" width="4.4" height="5" rx="1.8" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
        <rect x="19.4" y="27.5" width="4.4" height="5" rx="1.8" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
      </svg>
    );
  }
  if (
    item.id === 'glasses_black' ||
    item.id === 'glasses_orange' ||
    item.id === 'glasses_clear' ||
    item.id === 'glasses_blue'
  ) {
    const frameColor =
      item.id === 'glasses_clear'
        ? '#854d0e'
        : item.id === 'glasses_blue'
          ? '#f8fafc'
          : '#0f172a';
    const lensColor =
      item.id === 'glasses_black'
        ? '#111827'
        : item.id === 'glasses_orange'
          ? '#f97316'
          : item.id === 'glasses_clear'
            ? '#bae6fd'
            : '#38bdf8';
    const lensOpacity = item.id === 'glasses_clear' ? 0.35 : 0.88;
    const strokeAccent = item.id === 'glasses_blue' ? '#38bdf8' : frameColor;
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
        <path d="M3 16 L6 16 M30 16 L33 16 M15.5 16 Q18 14.5 20.5 16" fill="none" stroke={frameColor} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="4.5" y="13.5" width="11.5" height="8.5" rx="3" fill={lensColor} fillOpacity={lensOpacity} stroke={strokeAccent} strokeWidth="2" />
        <rect x="20" y="13.5" width="11.5" height="8.5" rx="3" fill={lensColor} fillOpacity={lensOpacity} stroke={strokeAccent} strokeWidth="2" />
        <path d="M6.8 15.5 L10 18.8" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M22.3 15.5 L25.5 18.8" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  const crownFill =
    item.id === 'cap_rainbow'
      ? 'url(#rainbowCapGrad)'
      : item.id === 'cap_yellow'
        ? '#facc15'
        : '#1e293b';
  const visorFill =
    item.id === 'cap_rainbow' ? '#f43f5e' : item.id === 'cap_yellow' ? '#ca8a04' : '#090d16';

  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0">
      <defs>
        <linearGradient id="rainbowCapGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="33%" stopColor="#facc15" />
          <stop offset="66%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <path
        d="M7 22 C7 13.5 12 9 18 9 C24 9 29 13.5 29 22 Z"
        fill={crownFill}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.2"
      />
      <path d="M12 22 L32 23.5 C32 26 24 27 15 26 Z" fill={visorFill} />
    </svg>
  );
}

function hexNumToCss(hex: number): string {
  return `#${Math.max(0, Math.min(0xffffff, Math.floor(hex)))
    .toString(16)
    .padStart(6, '0')}`;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  language = 'en',
  profile,
  draftPaint,
  countryCode,
  garageError,
  busyItemId,
  buyingBomb,
  applyingPaint,
  onRotateCamera,
  onResetCamera,
  onBuyItem,
  onBuyBomb,
  onToggleEquipItem,
  onCycleDollEquip,
  onPreviewPaintChange,
  onResetPaintPreview,
  onConfirmPaintPurchase,
  onStartRace,
  onBackToFlags,
}) => {
  const [activeTab, setActiveTab] = React.useState<'upgrades' | 'paint'>('upgrades');
  const [selectedPart, setSelectedPart] = React.useState<TukTukPaintPartId>('body');
  const t = UI_TEXT[language];
  const isTh = language === 'th';
  const activeCountry = findCountryByCode(countryCode);
  const maxHp = profile.equippedItems.includes('kratip') ? 5 : 3;
  const hasSpeakers = profile.equippedItems.includes('speakers');
  const hasSiren = profile.equippedItems.includes('siren');
  const hasAmulet = profile.equippedItems.includes('amulet');
  const hasSideMirrors = profile.equippedItems.includes('side_mirrors');
  const hasNitro = profile.equippedItems.includes('nitro');
  const ownedDollCount = getDollCountFromIds(profile.ownedItems);
  const equippedDollCount = getDollCountFromIds(profile.equippedItems);
  const nextBuyDollId = getNextBuyableDollId(profile.ownedItems);
  const bombsFull = profile.bombCount >= MAX_BOMB_COUNT;
  const canAffordBomb = !bombsFull && profile.coins >= BOMB_UNIT_PRICE;
  const hasPendingPaintChanges = !arePaintConfigsEqual(draftPaint, profile.paintConfig);
  const canAffordPaint = profile.coins >= PAINT_CHANGE_PRICE;

  const paintPartLabelMap: Record<TukTukPaintPartId, string> = {
    body: t.paintPartBody,
    roof: t.paintPartRoof,
    trim: t.paintPartTrim,
    seat: t.paintPartSeat,
    wheels: t.paintPartWheels,
    underglow: t.paintPartUnderglow,
  };
  const partSwatches = PAINT_PART_PALETTES[selectedPart];
  const activeHex = draftPaint[selectedPart];
  const isUnderglowOff = selectedPart === 'underglow' && activeHex === 0;
  const customPickerCss = hexNumToCss(isUnderglowOff ? 0x38bdf8 : activeHex);

  return (
    <div
      data-testid="garage-panel"
      className="pointer-events-none fixed inset-0 z-30 flex items-end justify-center p-2 sm:items-center sm:justify-start sm:p-5 [@media(max-height:520px)]:items-center [@media(max-height:520px)]:justify-start [@media(max-height:520px)]:p-1.5"
    >
      {/* Floating 360° Camera Orbit Controls in 3D Tuk-Tuk Viewport */}
      <div
        className="pointer-events-auto fixed right-2.5 top-2.5 z-30 flex items-center gap-1 rounded-xl border border-cyan-300/35 bg-slate-950/75 p-1 text-white shadow-lg backdrop-blur-md sm:bottom-4 sm:right-4 sm:top-auto [@media(max-height:520px)]:bottom-2 [@media(max-height:520px)]:right-2 [@media(max-height:520px)]:top-auto"
        style={HOME_NAVY_INSET_STYLE}
      >
        <span className="hidden px-2 text-[10px] font-semibold text-cyan-200 sm:inline [@media(max-height:520px)]:hidden">
          {t.dragRotateHint}
        </span>
        <button
          type="button"
          data-testid="garage-rotate-left-btn"
          onClick={() => onRotateCamera(-0.65)}
          aria-label="Rotate Tuk-Tuk camera left"
          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-lg border border-cyan-300/45 bg-blue-950/90 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-blue-900 active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.leftWord}</span>
        </button>
        <button
          type="button"
          data-testid="garage-reset-cam-btn"
          onClick={onResetCamera}
          aria-label="Reset camera to 45 degree front view"
          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-amber-300/50 bg-blue-950/90 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-blue-900 active:scale-95"
        >
          <Compass className="h-3.5 w-3.5" />
          <span>45°</span>
        </button>
        <button
          type="button"
          data-testid="garage-rotate-right-btn"
          onClick={() => onRotateCamera(0.65)}
          aria-label="Rotate Tuk-Tuk camera right"
          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-lg border border-cyan-300/45 bg-blue-950/90 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-blue-900 active:scale-95"
        >
          <span className="hidden sm:inline">{t.rightWord}</span>
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className="pointer-events-auto flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-2xl text-white sm:max-h-[calc(100dvh-24px)] sm:w-[min(92vw,410px)] [@media(max-height:520px)]:max-h-[calc(100dvh-10px)] [@media(max-height:520px)]:w-[min(56vw,410px)]"
        style={HOME_COBALT_CARD_STYLE}
      >
        {/* Top Bar with Checkered Accent */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b border-cyan-300/35 px-3 py-1.5 sm:px-4 sm:py-2.5"
          style={CHECKERED_HEADER_BG}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/65 bg-blue-950/80 text-amber-300 shadow-inner sm:h-8 sm:w-8 sm:rounded-xl">
              <Wrench className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate font-rally text-sm font-bold tracking-wide text-amber-200 drop-shadow sm:text-lg">
                  {t.garageTitle}
                </h2>
                <img
                  src={getCountryFlagUrl(activeCountry.code)}
                  alt={activeCountry.name}
                  className="h-3.5 w-5 shrink-0 rounded-[2px] border border-white/40 object-cover"
                />
              </div>
              <p className="hidden truncate text-[10px] font-medium text-cyan-100 sm:block sm:text-[11px] [@media(max-height:520px)]:hidden">
                {t.garageSubtitle}
              </p>
            </div>
          </div>

          <div
            data-testid="garage-coin-wallet"
            className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 sm:py-1.5"
            style={HOME_NAVY_INSET_STYLE}
          >
            <Coins className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
            <span className="font-mono-rally text-xs font-bold tabular-nums text-amber-300 sm:text-base">
              {profile.coins.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Sleek Single-Row Icon Loadout Summary Strip */}
        <div className="flex shrink-0 items-center justify-between gap-1 border-b border-cyan-300/20 bg-blue-950/50 px-3 py-1 text-[11px] font-bold tabular-nums sm:px-4 sm:py-1.5">
          <span
            title={`${maxHp} ${t.hpUnit}`}
            className="inline-flex items-center gap-1 text-rose-200"
          >
            <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
            <span>{maxHp}</span>
          </span>
          <span
            title={hasSpeakers ? t.shield3x : t.noShield}
            className={`inline-flex items-center gap-1 ${
              hasSpeakers ? 'text-cyan-200' : 'text-slate-400/70'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>{hasSpeakers ? '3' : '0'}</span>
          </span>
          <span
            title={hasSiren ? t.invuln5s : t.noSiren}
            className={`inline-flex items-center gap-1 ${
              hasSiren ? 'text-red-300' : 'text-slate-400/70'
            }`}
          >
            <Siren className="h-3.5 w-3.5" />
            <span>{hasSiren ? '5s' : '0'}</span>
          </span>
          <span
            title={hasAmulet ? t.revive1x : t.noAmulet}
            className={`inline-flex items-center gap-1 ${
              hasAmulet ? 'text-amber-200' : 'text-slate-400/70'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{hasAmulet ? '1' : '0'}</span>
          </span>
          <span
            title={hasSideMirrors ? t.slowMo2x : t.noSlowMo}
            className={`inline-flex items-center gap-1 ${
              hasSideMirrors ? 'text-cyan-200' : 'text-slate-400/70'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{hasSideMirrors ? '2' : '0'}</span>
          </span>
          <span
            title={hasNitro ? t.nitro3x : t.noNitro}
            className={`inline-flex items-center gap-1 ${
              hasNitro ? 'text-emerald-300' : 'text-slate-400/70'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{hasNitro ? '3' : '0'}</span>
          </span>
          <span
            title={t.dollCosmeticSummary(equippedDollCount, MAX_DOLL_COUNT)}
            className={`inline-flex items-center gap-1 font-mono-rally ${
              equippedDollCount > 0 ? 'text-sky-200' : 'text-slate-400/70'
            }`}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
              <circle cx="8" cy="4.2" r="2.5" fill="currentColor" />
              <ellipse cx="8" cy="9.5" rx="4.2" ry="3.2" fill="currentColor" />
              <path d="M10.8 7.4 L5.2 11.4" stroke="#1d4ed8" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>
              {equippedDollCount}/{MAX_DOLL_COUNT}
            </span>
          </span>
          <span
            title={t.bombStock(profile.bombCount, MAX_BOMB_COUNT)}
            className={`inline-flex items-center gap-1 font-mono-rally ${
              profile.bombCount > 0 ? 'text-orange-300' : 'text-slate-400/70'
            }`}
          >
            <Bomb className="h-3.5 w-3.5" />
            <span>
              {profile.bombCount}/{MAX_BOMB_COUNT}
            </span>
          </span>
        </div>

        {/* Garage Section Switcher: Upgrades vs Multi-Part Paint & Neon */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-cyan-300/20 bg-blue-950/65 px-3 py-1.5 sm:px-4 sm:py-2">
          <button
            type="button"
            data-testid="garage-tab-upgrades"
            onClick={() => setActiveTab('upgrades')}
            className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-1 font-rally text-xs font-bold transition-all active:scale-95 sm:text-sm ${
              activeTab === 'upgrades'
                ? 'text-slate-950'
                : 'border border-cyan-300/30 bg-blue-950/70 text-cyan-100 hover:bg-blue-900/70'
            }`}
            style={activeTab === 'upgrades' ? HOME_GOLD_BTN_STYLE : undefined}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>{t.garageTabUpgrades}</span>
          </button>

          <button
            type="button"
            data-testid="garage-tab-paint"
            onClick={() => setActiveTab('paint')}
            className={`relative inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-1 font-rally text-xs font-bold transition-all active:scale-95 sm:text-sm ${
              activeTab === 'paint'
                ? 'text-slate-950'
                : 'border border-cyan-300/30 bg-blue-950/70 text-cyan-100 hover:bg-blue-900/70'
            }`}
            style={activeTab === 'paint' ? HOME_GOLD_BTN_STYLE : undefined}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>{t.garageTabPaint}</span>
          </button>
        </div>

        {garageError && (
          <div className="mx-3 mt-1.5 shrink-0 rounded-lg border border-red-400/50 bg-red-950/80 px-3 py-1 text-[11px] font-semibold text-red-200 sm:mx-4">
            {garageError}
          </div>
        )}

        {activeTab === 'paint' ? (
          <div
            data-testid="garage-paint-panel"
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2 sm:px-4">
              {/* Part Selector Grid (Body, Roof, Trim, Seats, Wheels, Underglow) */}
              <div className="grid grid-cols-3 gap-1.5">
                {TUKTUK_PAINT_PART_IDS.map((partId) => {
                  const isSelected = selectedPart === partId;
                  const draftHex = draftPaint[partId];
                  const savedHex = profile.paintConfig[partId];
                  const isModified = draftHex !== savedHex;
                  const isOffUnderglow = partId === 'underglow' && draftHex === 0;

                  return (
                    <button
                      key={partId}
                      type="button"
                      data-testid={`paint-part-${partId}`}
                      onClick={() => setSelectedPart(partId)}
                      className={`flex min-h-[34px] items-center justify-between gap-1 rounded-xl px-2 py-1.5 text-left text-[11px] font-bold transition-all active:scale-95 ${
                        isSelected
                          ? 'border-2 border-cyan-300 bg-blue-800/85 text-white shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                          : isModified
                            ? 'border border-amber-300/65 bg-blue-950/80 text-amber-100 hover:bg-blue-900/60'
                            : 'border border-cyan-300/25 bg-blue-950/70 text-cyan-100 hover:border-cyan-300/50 hover:bg-blue-900/60'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-white/50 shadow-inner"
                          style={{
                            backgroundColor: isOffUnderglow ? '#0f172a' : hexNumToCss(draftHex),
                          }}
                        >
                          {isOffUnderglow && <Ban className="h-2.5 w-2.5 text-slate-300" />}
                        </span>
                        <span className="truncate">{paintPartLabelMap[partId]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Swatch Grid + Custom Color Picker for Active Part */}
              <div className="rounded-xl p-2" style={HOME_NAVY_INSET_STYLE}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[11px] font-bold text-amber-200">
                      {paintPartLabelMap[selectedPart]}
                    </span>
                    <span className="font-mono-rally text-[10px] text-cyan-200 tabular-nums">
                      {isUnderglowOff ? (isTh ? 'ปิดไฟ' : 'OFF') : hexNumToCss(activeHex).toUpperCase()}
                    </span>
                  </div>

                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-300/45 bg-blue-950/85 px-2 py-1 text-[10px] font-bold text-cyan-100 hover:border-cyan-300 hover:bg-blue-900">
                    <Palette className="h-3 w-3 text-amber-300" />
                    <span>{t.paintCustomLabel}</span>
                    <input
                      type="color"
                      data-testid={`paint-custom-color-${selectedPart}`}
                      aria-label={`${paintPartLabelMap[selectedPart]} ${t.paintCustomLabel}`}
                      value={customPickerCss}
                      onChange={(e) => {
                        const raw = Number.parseInt(e.target.value.slice(1), 16);
                        if (!Number.isFinite(raw)) return;
                        const nextColor =
                          selectedPart === 'underglow' && raw === 0 ? 0x010101 : raw;
                        onPreviewPaintChange({
                          ...draftPaint,
                          [selectedPart]: nextColor,
                        });
                      }}
                      className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {partSwatches.map((swatch) => {
                    const isActive = draftPaint[selectedPart] === swatch.hex;
                    const isOff = selectedPart === 'underglow' && swatch.hex === 0;
                    return (
                      <button
                        key={`${selectedPart}-${swatch.hex}`}
                        type="button"
                        data-testid={`paint-swatch-${selectedPart}-${swatch.hex}`}
                        onClick={() =>
                          onPreviewPaintChange({
                            ...draftPaint,
                            [selectedPart]: swatch.hex,
                          })
                        }
                        className={`flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] font-semibold transition-all active:scale-95 ${
                          isActive
                            ? 'border-2 border-amber-300 bg-blue-900/90 text-white shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                            : 'border border-cyan-300/20 bg-slate-950/60 text-slate-100 hover:border-cyan-300/55 hover:bg-blue-950/80'
                        }`}
                      >
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-white/55"
                          style={{
                            backgroundColor: isOff ? '#0f172a' : hexNumToCss(swatch.hex),
                            boxShadow:
                              selectedPart === 'underglow' && !isOff
                                ? `0 0 8px ${hexNumToCss(swatch.hex)}`
                                : undefined,
                          }}
                        >
                          {isActive ? (
                            <Check className="h-2.5 w-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                          ) : isOff ? (
                            <Ban className="h-2.5 w-2.5 text-slate-300" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {isTh ? swatch.nameTh : swatch.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Preview Confirmation Bar (Always visible above footer) */}
            <div
              className="shrink-0 border-t border-cyan-300/20 px-3 py-1.5 sm:px-4 sm:py-2"
              style={{
                backgroundColor: hasPendingPaintChanges
                  ? 'rgba(30, 58, 138, 0.72)'
                  : 'rgba(15, 23, 42, 0.45)',
              }}
            >
              {hasPendingPaintChanges ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="garage-paint-reset-btn"
                      disabled={applyingPaint}
                      onClick={onResetPaintPreview}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-cyan-300/45 bg-blue-950/90 px-3 py-1 text-xs font-bold text-cyan-100 transition-transform hover:bg-blue-900 active:scale-95 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.paintResetBtn}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="garage-paint-confirm-ok-btn"
                      disabled={!canAffordPaint || applyingPaint}
                      onClick={onConfirmPaintPurchase}
                      className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1 font-rally text-xs font-bold transition-transform active:scale-95 sm:text-sm ${
                        canAffordPaint
                          ? 'text-slate-950 hover:scale-[1.01]'
                          : 'cursor-not-allowed border border-blue-400/25 bg-blue-950/60 text-slate-300'
                      }`}
                      style={canAffordPaint ? HOME_GOLD_BTN_STYLE : undefined}
                    >
                      {canAffordPaint ? (
                        <Coins className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {applyingPaint
                          ? t.paintApplyingBtn
                          : t.paintConfirmOkBtn(PAINT_CHANGE_PRICE)}
                      </span>
                    </button>
                  </div>
                  {!canAffordPaint && (
                    <p className="text-[10px] font-semibold text-rose-300">
                      {t.paintNeedMoreCoins(PAINT_CHANGE_PRICE)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="truncate text-[11px] font-medium text-cyan-100">
                  {t.paintPreviewHint}
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Item Catalog List */
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2 sm:space-y-2 sm:px-4">
            {GARAGE_CATALOG.map((item) => {
              if (item.id === 'doll_2' || item.id === 'doll_3') {
                return null;
              }
              if (item.id === 'doll_1') {
                const canAffordNextDoll =
                  nextBuyDollId !== null && profile.coins >= DOLL_UNIT_PRICE;
                const isDollBusy = busyItemId !== null && isDollItemId(busyItemId);
                return (
                  <div
                    key="doll"
                    data-testid="garage-item-doll"
                    className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition-colors sm:py-2"
                    style={{
                      ...HOME_NAVY_INSET_STYLE,
                      border:
                        equippedDollCount > 0
                          ? '1.5px solid rgba(74, 222, 128, 0.85)'
                          : ownedDollCount > 0
                            ? '1px solid rgba(56, 189, 248, 0.55)'
                            : '1px solid rgba(56, 189, 248, 0.25)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200/20 bg-slate-950/70 sm:h-10 sm:w-10">
                        {renderItemIcon(item)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-rally text-xs font-bold text-white sm:text-sm">
                            {t.dollTitle}
                          </span>
                          <span
                            data-testid="garage-doll-count"
                            className="shrink-0 rounded border border-sky-400/50 bg-sky-500/20 px-1.5 py-0.5 font-mono-rally text-[9px] font-bold text-sky-200 tabular-nums"
                          >
                            {ownedDollCount}/{MAX_DOLL_COUNT}
                          </span>
                        </div>
                        <p className="truncate text-[11px] font-medium text-cyan-100">
                          {t.dollDesc}
                        </p>
                        <p className="hidden truncate text-[10px] text-slate-300 sm:block">
                          {t.mountLabel}: {t.dollMount}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {ownedDollCount > 0 && (
                        <button
                          type="button"
                          data-testid="garage-equip-btn-doll"
                          disabled={isDollBusy}
                          onClick={onCycleDollEquip}
                          className="inline-flex min-h-[34px] min-w-[66px] items-center justify-center gap-1 rounded-xl px-2 py-1 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-60"
                          style={equippedDollCount > 0 ? HOME_GREEN_BTN_STYLE : HOME_CYAN_BTN_STYLE}
                        >
                          {equippedDollCount > 0 ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span className="tabular-nums">
                                {t.dollMountedLabel(equippedDollCount, ownedDollCount)}
                              </span>
                            </>
                          ) : (
                            <>
                              <Shield className="h-3.5 w-3.5" />
                              <span>{t.equip}</span>
                            </>
                          )}
                        </button>
                      )}

                      {nextBuyDollId ? (
                        <button
                          type="button"
                          data-testid={`garage-buy-btn-${nextBuyDollId}`}
                          disabled={!canAffordNextDoll || isDollBusy}
                          onClick={() => onBuyItem(nextBuyDollId)}
                          className={`inline-flex min-h-[34px] min-w-[74px] items-center justify-center gap-1 rounded-xl px-2.5 py-1 font-mono-rally text-xs font-bold tabular-nums transition-transform active:scale-95 ${
                            canAffordNextDoll
                              ? 'text-slate-950 hover:scale-[1.02]'
                              : 'cursor-not-allowed border border-blue-400/25 bg-blue-950/60 text-slate-300'
                          }`}
                          style={canAffordNextDoll ? HOME_GOLD_BTN_STYLE : undefined}
                        >
                          {canAffordNextDoll ? (
                            <Coins className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3 w-3" />
                          )}
                          <span>
                            {ownedDollCount === 0
                              ? DOLL_UNIT_PRICE.toLocaleString()
                              : `+1 (${DOLL_UNIT_PRICE})`}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              }

              const owned = profile.ownedItems.includes(item.id);
              const equipped = profile.equippedItems.includes(item.id);
              const canAfford = profile.coins >= item.price;
              const isBusy = busyItemId === item.id;

              return (
                <div
                  key={item.id}
                  data-testid={`garage-item-${item.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition-colors sm:py-2"
                  style={{
                    ...HOME_NAVY_INSET_STYLE,
                    border: equipped
                      ? '1.5px solid rgba(74, 222, 128, 0.85)'
                      : owned
                        ? '1px solid rgba(56, 189, 248, 0.55)'
                        : '1px solid rgba(56, 189, 248, 0.25)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200/20 bg-slate-950/70 sm:h-10 sm:w-10">
                      {renderItemIcon(item)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-rally text-xs font-bold text-white sm:text-sm">
                          {isTh ? item.nameTh : item.nameEn}
                        </span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase"
                          style={{
                            backgroundColor: `${item.accentHex}24`,
                            color: item.accentHex,
                            border: `1px solid ${item.accentHex}55`,
                          }}
                        >
                          {item.badgeText}
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-medium text-cyan-100">
                        {isTh ? item.effectTh : item.effectEn}
                      </p>
                      <p className="hidden truncate text-[10px] text-slate-300 sm:block">
                        {t.mountLabel}: {isTh ? item.mountLocationTh : item.mountLocationEn}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {owned ? (
                      <button
                        type="button"
                        data-testid={`garage-equip-btn-${item.id}`}
                        disabled={isBusy}
                        onClick={() => onToggleEquipItem(item.id)}
                        className="inline-flex min-h-[34px] min-w-[76px] items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-60"
                        style={equipped ? HOME_GREEN_BTN_STYLE : HOME_CYAN_BTN_STYLE}
                      >
                        {equipped ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>{t.unequip}</span>
                          </>
                        ) : (
                          <>
                            <Shield className="h-3.5 w-3.5" />
                            <span>{t.equip}</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`garage-buy-btn-${item.id}`}
                        disabled={!canAfford || isBusy}
                        onClick={() => onBuyItem(item.id)}
                        className={`inline-flex min-h-[34px] min-w-[76px] items-center justify-center gap-1 rounded-xl px-2.5 py-1 font-mono-rally text-xs font-bold tabular-nums transition-transform active:scale-95 ${
                          canAfford
                            ? 'text-slate-950 hover:scale-[1.02]'
                            : 'cursor-not-allowed border border-blue-400/25 bg-blue-950/60 text-slate-300'
                        }`}
                        style={canAfford ? HOME_GOLD_BTN_STYLE : undefined}
                      >
                        {canAfford ? (
                          <Coins className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3 w-3" />
                        )}
                        <span>{item.price.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Consumable Bomb Stock Card */}
            <div
              data-testid="garage-bomb-card"
              className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition-colors sm:py-2"
              style={{
                ...HOME_NAVY_INSET_STYLE,
                border:
                  profile.bombCount > 0
                    ? '1.5px solid rgba(251, 146, 60, 0.75)'
                    : '1px solid rgba(56, 189, 248, 0.25)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200/20 bg-slate-950/70 sm:h-10 sm:w-10">
                  {renderBombIcon()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-rally text-xs font-bold text-white sm:text-sm">
                      {t.bombTitle}
                    </span>
                    <span
                      data-testid="garage-bomb-stock"
                      className="shrink-0 rounded border border-orange-400/50 bg-orange-500/20 px-1.5 py-0.5 font-mono-rally text-[9px] font-bold text-orange-300 tabular-nums"
                    >
                      {t.bombStock(profile.bombCount, MAX_BOMB_COUNT)}
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-medium text-cyan-100">
                    {t.bombDesc}
                  </p>
                  <p className="hidden truncate text-[10px] text-slate-300 sm:block">
                    {t.mountLabel}: {t.bombMount}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  data-testid="garage-buy-bomb-btn"
                  disabled={!canAffordBomb || buyingBomb}
                  onClick={onBuyBomb}
                  className={`inline-flex min-h-[34px] min-w-[76px] items-center justify-center gap-1 rounded-xl px-2.5 py-1 font-mono-rally text-xs font-bold tabular-nums transition-transform active:scale-95 ${
                    canAffordBomb
                      ? 'text-slate-950 hover:scale-[1.02]'
                      : 'cursor-not-allowed border border-blue-400/25 bg-blue-950/60 text-slate-300'
                  }`}
                  style={canAffordBomb ? HOME_GOLD_BTN_STYLE : undefined}
                >
                  {bombsFull ? (
                    <span>{t.full10}</span>
                  ) : (
                    <>
                      {canAffordBomb ? (
                        <Coins className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      <span>+1 ({BOMB_UNIT_PRICE})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions: Back & Start Race */}
        <div className="flex shrink-0 items-center gap-2 border-t border-cyan-300/30 px-3 py-1.5 sm:px-4 sm:py-2.5">
          <button
            type="button"
            data-testid="garage-back-btn"
            onClick={onBackToFlags}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-rally text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[42px] sm:text-sm"
            style={HOME_ROYAL_BTN_STYLE}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backFlags}</span>
          </button>

          <button
            type="button"
            data-testid="garage-start-race-btn"
            data-gamepad-default="true"
            onClick={onStartRace}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-1.5 font-rally text-sm font-bold text-slate-950 transition-transform hover:scale-[1.02] active:scale-95 sm:min-h-[46px] sm:text-base"
            style={HOME_GOLD_BTN_STYLE}
          >
            <Play className="h-4 w-4 fill-slate-950 sm:h-5 sm:w-5" />
            <span>{t.startRaceBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

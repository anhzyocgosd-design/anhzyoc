import React, { useState } from 'react';
import { Smartphone, Download, Check, Copy, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import {
  CHECKERED_HEADER_BG,
  HOME_COBALT_CARD_STYLE,
  HOME_GOLD_BTN_STYLE,
  HOME_NAVY_INSET_STYLE,
  HOME_PILL_STYLE,
} from './uiTheme';

import { UI_TEXT, type AppLanguage } from '../i18n/translations';

const CAPACITOR_CMD =
  'npm install @capacitor/core @capacitor/cli @capacitor/android && npm run build && npx cap add android && npx cap sync android && npx cap open android';

interface AndroidAppButtonProps {
  compact?: boolean;
  language?: AppLanguage;
}

export const AndroidAppButton: React.FC<AndroidAppButtonProps> = ({
  compact = false,
  language = 'en',
}) => {
  const t = UI_TEXT[language];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [openModal, setOpenModal] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setOpenModal(true);
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_CMD);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <>
      {!isInstalled && (
        <button
          type="button"
          data-testid="android-export-btn"
          onClick={() => void handlePrimaryClick()}
          className={`inline-flex items-center gap-1.5 font-semibold text-white transition-transform hover:scale-[1.02] active:scale-95 ${
            compact
              ? 'rounded-lg px-2 py-1 text-[11px]'
              : 'rounded-xl px-3 py-1.5 text-xs sm:px-3.5 sm:py-2'
          }`}
          style={compact ? HOME_NAVY_INSET_STYLE : HOME_PILL_STYLE}
          aria-label="Install or Export Android App"
        >
          {isInstallable ? (
            <Download className="h-3.5 w-3.5 text-emerald-400 sm:h-4 sm:w-4" />
          ) : (
            <Smartphone className="h-3.5 w-3.5 text-lime-400 sm:h-4 sm:w-4" />
          )}
          <span>{t.androidBtn}</span>
        </button>
      )}

      {openModal && (
        <div
          data-testid="android-app-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/38 p-2 backdrop-blur-[3px] sm:p-4"
        >
          <div
            className="flex max-h-[calc(100dvh-16px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl text-white [@media(max-height:520px)]:max-w-xl"
            style={HOME_COBALT_CARD_STYLE}
          >
            <div
              className="flex shrink-0 items-center justify-between border-b border-cyan-300/30 px-4 py-2.5 sm:px-6 sm:py-3.5"
              style={CHECKERED_HEADER_BG}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-lime-300/55 bg-blue-950/65">
                  <Smartphone className="h-4 w-4 text-lime-300" />
                </div>
                <h2 className="truncate font-rally text-base font-bold text-amber-200 sm:text-xl">
                  {t.androidModalTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="shrink-0 rounded-lg border border-cyan-300/40 bg-blue-950/65 p-1.5 text-white hover:bg-blue-900"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 text-xs leading-relaxed text-slate-100 sm:space-y-3.5 sm:p-5 sm:text-sm">
              <div className="rounded-xl p-3 sm:p-3.5" style={HOME_NAVY_INSET_STYLE}>
                <div className="font-rally font-bold text-emerald-300">
                  {t.androidOpt1Title}
                </div>
                {language === 'th' ? (
                  isIOS ? (
                    <p className="mt-1 text-slate-200">
                      เปิดหน้านี้ใน Safari แตะปุ่ม <strong>แชร์ (Share)</strong> แล้วเลือก{' '}
                      <strong>เพิ่มไปยังหน้าจอโฮม</strong> เพื่อเล่นแบบเต็มจอทันที
                    </p>
                  ) : (
                    <p className="mt-1 text-slate-200">
                      เปิดลิงก์นี้ใน <strong>Google Chrome บน Android</strong> แตะเมนู{' '}
                      <strong>⋮</strong> มุมขวาบน แล้วเลือก <strong>ติดตั้งแอป (Install app)</strong>{' '}
                      เพื่อเล่นเต็มจอและรองรับออฟไลน์
                    </p>
                  )
                ) : isIOS ? (
                  <p className="mt-1 text-slate-200">
                    Open this page in Safari, tap the <strong>Share</strong> button, and choose{' '}
                    <strong>Add to Home Screen</strong> for a full-screen home icon.
                  </p>
                ) : (
                  <p className="mt-1 text-slate-200">
                    Open this link in <strong>Google Chrome on Android</strong>, tap the{' '}
                    <strong>⋮</strong> menu in the top-right corner, and choose{' '}
                    <strong>Install app</strong> for instant full-screen offline play.
                  </p>
                )}
              </div>

              <div className="rounded-xl p-3 sm:p-3.5" style={HOME_NAVY_INSET_STYLE}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-rally font-bold text-amber-300">
                    {t.androidOpt2Title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCommand()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-300/40 bg-blue-900/65 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-blue-800"
                  >
                    {copiedCmd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCmd ? t.copied : t.copyCommand}</span>
                  </button>
                </div>
                <p className="mt-1 text-slate-200">
                  {language === 'th' ? (
                    <>
                      โปรเจกต์ตั้งค่า <code className="text-cyan-300">capacitor.config.json</code>{' '}
                      และไอคอนไว้ครบแล้ว รันคำสั่งด้านล่างเพื่อเปิด Android Studio และสร้างไฟล์ .APK:
                    </>
                  ) : (
                    <>
                      This project is pre-configured with <code className="text-cyan-300">capacitor.config.json</code>{' '}
                      and PWA icons. Run the command below locally to open in Android Studio and build an .APK:
                    </>
                  )}
                </p>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950/75 p-2.5 font-mono-rally text-[11px] text-emerald-300">
                  {CAPACITOR_CMD}
                </pre>
              </div>
            </div>

            <div className="flex shrink-0 justify-end border-t border-cyan-300/25 px-4 py-2.5 sm:px-5 sm:py-3">
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="min-h-[38px] rounded-xl px-6 py-1.5 font-rally text-sm font-bold text-slate-950 transition-transform hover:scale-[1.02] active:scale-95"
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

export const OfflineIndicator: React.FC<{ language?: AppLanguage }> = ({ language = 'en' }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-xl px-3.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg"
      style={HOME_PILL_STYLE}
    >
      {UI_TEXT[language].offlineBanner}
    </div>
  );
};

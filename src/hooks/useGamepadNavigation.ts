import { useEffect, useRef } from 'react';
import {
  findBestSpatialTarget,
  hasConnectedGamepad,
  readGamepadMenuSignals,
  readNavigatorGamepads,
  type NavDirection,
  type SpatialItem,
} from '../game/gamepad';
import { gameAudio } from '../game/audio';
import type { GamePhase } from '../game/types';

interface UseGamepadNavigationOptions {
  phase: GamePhase;
  showLeaderboard: boolean;
  showSettings: boolean;
  showFlagPicker: boolean;
  isMultiplayerOverlayOpen?: boolean;
  multiplayerScreenKey?: string;
  onCloseLeaderboard: () => void;
  onCloseSettings: () => void;
  onCloseFlagPicker: () => void;
  onCloseMultiplayer?: () => void;
  onLeaveMultiplayerRoom?: () => void;
  onBackFromGarage?: () => void;
  onResume: () => void;
}

const MODAL_SCOPE_SELECTORS = [
  '[data-testid="android-app-modal"]',
  '[data-testid="settings-modal"]',
  '[data-testid="leaderboard-modal"]',
  '[data-testid="flag-picker-modal"]',
  '[data-testid="multiplayer-standings-modal"]',
  '[data-testid="multiplayer-room-lobby"]',
  '[data-testid="multiplayer-browser-modal"]',
  '[data-testid="garage-panel"]',
  '[data-testid="stage-clear-modal"]',
  '[data-testid="gameover-modal"]',
  '[data-testid="pause-modal"]',
  '[data-testid="title-screen-overlay"]',
] as const;

function getTopMenuScope(): { key: string; root: HTMLElement } | null {
  for (const sel of MODAL_SCOPE_SELECTORS) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el) return { key: sel, root: el };
  }
  return null;
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  const candidates = Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), [role="button"]:not([aria-disabled="true"])'
    )
  );
  return candidates.filter((el) => {
    if (el.tabIndex < 0) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  });
}

function nudgeRangeInput(input: HTMLInputElement, deltaSign: -1 | 1): void {
  const min = Number(input.min || '0');
  const max = Number(input.max || '100');
  const step = Math.max(1, Number(input.step || '1')) * 5;
  const curr = Number(input.value || '0');
  const next = Math.max(min, Math.min(max, curr + deltaSign * step));
  if (next === curr) return;

  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  if (descriptor?.set) {
    descriptor.set.call(input, String(next));
  } else {
    input.value = String(next);
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function useGamepadNavigation(options: UseGamepadNavigationOptions): void {
  const optsRef = useRef(options);
  optsRef.current = options;

  const stateRef = useRef({
    lastScopeKey: '',
    lastPhase: options.phase,
    prevConfirm: false,
    prevBack: false,
    guardUntilMs: 0,
    lastDir: null as NavDirection | null,
    dirNextRepeatMs: 0,
  });

  // Reset button release guard whenever active menu/modal or phase changes
  useEffect(() => {
    const st = stateRef.current;
    st.guardUntilMs = performance.now() + 200;
    st.prevConfirm = true;
    st.prevBack = true;

    const gps = readNavigatorGamepads();
    if (!hasConnectedGamepad(gps)) return;
    const isDrivingOnly =
      (options.phase === 'playing' || options.phase === 'countdown') &&
      !options.isMultiplayerOverlayOpen &&
      !options.showSettings &&
      !options.showLeaderboard &&
      !options.showFlagPicker;
    if (isDrivingOnly) return;

    const timer = window.setTimeout(() => {
      const scope = getTopMenuScope();
      if (!scope) return;
      const items = getFocusableElements(scope.root);
      if (items.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && items.includes(active)) return;
      const preferred =
        scope.root.querySelector<HTMLElement>('[data-gamepad-default="true"]') || items[0];
      if (preferred && items.includes(preferred)) {
        preferred.focus({ preventScroll: true });
      } else {
        items[0].focus({ preventScroll: true });
      }
    }, 30);

    return () => window.clearTimeout(timer);
  }, [
    options.phase,
    options.showLeaderboard,
    options.showSettings,
    options.showFlagPicker,
    options.isMultiplayerOverlayOpen,
    options.multiplayerScreenKey,
  ]);

  useEffect(() => {
    let rafId = 0;
    let pollTimerId = 0;
    let runningRaf = false;

    const setBodyGamepadFlag = (active: boolean) => {
      document.body.dataset.gamepadActive = active ? 'true' : 'false';
    };

    const stepMenuNavigation = (now: number) => {
      const opts = optsRef.current;
      const st = stateRef.current;
      const gps = readNavigatorGamepads();
      const connected = hasConnectedGamepad(gps);
      setBodyGamepadFlag(connected);

      if (!connected) {
        runningRaf = false;
        return;
      }

      const sig = readGamepadMenuSignals(gps);

      // Unlock Web Audio on first joystick press
      if (sig.up || sig.down || sig.left || sig.right || sig.confirm || sig.back || sig.pause) {
        gameAudio.unlock();
      }

      // Skip UI navigation during active driving / countdown unless a modal overlay (e.g. MP standings/settings) is open
      const isDrivingOnly =
        (opts.phase === 'playing' || opts.phase === 'countdown') &&
        !opts.isMultiplayerOverlayOpen &&
        !opts.showSettings &&
        !opts.showLeaderboard &&
        !opts.showFlagPicker;
      if (isDrivingOnly) {
        st.prevConfirm = sig.confirm;
        st.prevBack = sig.back;
        st.lastDir = null;
        rafId = window.requestAnimationFrame(stepMenuNavigation);
        return;
      }

      const scope = getTopMenuScope();
      if (!scope) {
        rafId = window.requestAnimationFrame(stepMenuNavigation);
        return;
      }

      if (scope.key !== st.lastScopeKey || opts.phase !== st.lastPhase) {
        st.lastScopeKey = scope.key;
        st.lastPhase = opts.phase;
        st.guardUntilMs = now + 200;
      }

      const items = getFocusableElements(scope.root);
      const activeEl = document.activeElement as HTMLElement | null;
      const focusedEl = activeEl && items.includes(activeEl) ? activeEl : null;

      // Determine held direction
      const dir: NavDirection | null = sig.up
        ? 'up'
        : sig.down
          ? 'down'
          : sig.left
            ? 'left'
            : sig.right
              ? 'right'
              : null;

      if (dir) {
        const shouldFire =
          dir !== st.lastDir || now >= st.dirNextRepeatMs;
        if (shouldFire) {
          st.dirNextRepeatMs = dir !== st.lastDir ? now + 320 : now + 145;
          st.lastDir = dir;

          if (
            focusedEl instanceof HTMLInputElement &&
            focusedEl.type === 'range' &&
            (dir === 'left' || dir === 'right')
          ) {
            nudgeRangeInput(focusedEl, dir === 'right' ? 1 : -1);
          } else if (items.length > 0) {
            if (!focusedEl) {
              const preferred =
                scope.root.querySelector<HTMLElement>('[data-gamepad-default="true"]') || items[0];
              const target = items.includes(preferred) ? preferred : items[0];
              target.focus({ preventScroll: true });
              target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            } else {
              const spatialItems: SpatialItem[] = items.map((el, idx) => {
                const r = el.getBoundingClientRect();
                return {
                  id: idx,
                  cx: r.left + r.width * 0.5,
                  cy: r.top + r.height * 0.5,
                  width: r.width,
                  height: r.height,
                };
              });
              const curIdx = items.indexOf(focusedEl);
              const best = findBestSpatialTarget(
                spatialItems,
                curIdx >= 0 ? spatialItems[curIdx] : null,
                dir
              );
              if (best) {
                const target = items[best.id];
                target.focus({ preventScroll: true });
                target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }
            }
          }
        }
      } else {
        st.lastDir = null;
      }

      // Confirm (A / Cross / Start)
      if (sig.confirm && !st.prevConfirm && now >= st.guardUntilMs) {
        const target =
          focusedEl ||
          scope.root.querySelector<HTMLElement>('[data-gamepad-default="true"]') ||
          items[0] ||
          null;
        if (target) {
          target.focus({ preventScroll: true });
          if (target instanceof HTMLInputElement && target.type === 'text') {
            // Submit parent form or move focus down when confirming on text input
            const form = target.closest('form');
            const submitBtn = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
            if (submitBtn && !submitBtn.disabled) {
              submitBtn.click();
            } else {
              const nextIdx = (items.indexOf(target) + 1) % Math.max(1, items.length);
              items[nextIdx]?.focus({ preventScroll: true });
            }
          } else {
            target.click();
          }
        }
      }

      // Back / Cancel (B / Circle)
      if (sig.back && !st.prevBack && now >= st.guardUntilMs) {
        const androidModal = document.querySelector('[data-testid="android-app-modal"]');
        if (androidModal) {
          const closeBtn = androidModal.querySelector<HTMLButtonElement>('button[aria-label="Close dialog"]');
          closeBtn?.click();
        } else if (opts.showSettings) {
          opts.onCloseSettings();
        } else if (opts.showLeaderboard) {
          opts.onCloseLeaderboard();
        } else if (opts.showFlagPicker) {
          opts.onCloseFlagPicker();
        } else if (opts.multiplayerScreenKey === 'browser') {
          opts.onCloseMultiplayer?.();
        } else if (opts.multiplayerScreenKey === 'lobby') {
          opts.onLeaveMultiplayerRoom?.();
        } else if (opts.phase === 'garage') {
          opts.onBackFromGarage?.();
        } else if (opts.phase === 'paused') {
          opts.onResume();
        }
      }

      st.prevConfirm = sig.confirm;
      st.prevBack = sig.back;

      rafId = window.requestAnimationFrame(stepMenuNavigation);
    };

    const ensureLoop = () => {
      const gps = readNavigatorGamepads();
      const connected = hasConnectedGamepad(gps);
      setBodyGamepadFlag(connected);
      if (connected && !runningRaf) {
        runningRaf = true;
        rafId = window.requestAnimationFrame(stepMenuNavigation);
      }
    };

    const onGamepadConnected = () => ensureLoop();
    const onGamepadDisconnected = () => {
      const gps = readNavigatorGamepads();
      const connected = hasConnectedGamepad(gps);
      setBodyGamepadFlag(connected);
    };

    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    ensureLoop();
    // Lightweight fallback poll so Android/iOS Bluetooth controllers are picked up automatically
    pollTimerId = window.setInterval(ensureLoop, 450);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(pollTimerId);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
    };
  }, []);
}

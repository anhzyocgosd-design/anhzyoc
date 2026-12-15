import type React from 'react';

/**
 * Shared glossy royal-blue & cyan/gold arcade surface styles matching the Home menu design.
 */
export const HOME_COBALT_CARD_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(175deg, rgba(24, 92, 208, 0.68) 0%, rgba(14, 48, 138, 0.74) 52%, rgba(10, 26, 86, 0.78) 100%)',
  border: '1.5px solid rgba(125, 211, 252, 0.72)',
  boxShadow:
    '0 18px 44px rgba(4, 14, 42, 0.56), 0 0 26px rgba(56, 189, 248, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.42)',
  backdropFilter: 'blur(16px) saturate(135%)',
  WebkitBackdropFilter: 'blur(16px) saturate(135%)',
};

export const HOME_NAVY_INSET_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(6, 24, 64, 0.54) 0%, rgba(4, 16, 46, 0.64) 100%)',
  border: '1px solid rgba(103, 232, 249, 0.36)',
  boxShadow: 'inset 0 1px 4px rgba(2, 8, 24, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
};

export const HOME_PILL_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(20, 78, 192, 0.68) 0%, rgba(10, 38, 110, 0.74) 100%)',
  border: '1.5px solid rgba(125, 211, 252, 0.68)',
  boxShadow: '0 6px 18px rgba(4, 14, 42, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
  backdropFilter: 'blur(12px) saturate(130%)',
  WebkitBackdropFilter: 'blur(12px) saturate(130%)',
};

export const HOME_GOLD_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #fef08a 0%, #fbbf24 38%, #f59e0b 100%)',
  border: '1.5px solid #fef9c3',
  boxShadow: '0 6px 20px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
};

export const HOME_CYAN_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
  border: '1.5px solid #bae6fd',
  boxShadow: '0 6px 20px rgba(14, 165, 233, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
};

export const HOME_ROSE_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #fb7185 0%, #e11d48 58%, #be123c 100%)',
  border: '1.5px solid #fecdd3',
  boxShadow: '0 6px 18px rgba(225, 29, 72, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
};

export const HOME_ROYAL_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #60a5fa 0%, #2563eb 55%, #1d4ed8 100%)',
  border: '1.5px solid #bfdbfe',
  boxShadow: '0 6px 18px rgba(37, 99, 235, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
};

export const HOME_GREEN_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 100%)',
  border: '1.5px solid #bbf7d0',
  boxShadow: '0 4px 14px rgba(22, 163, 74, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
};

export const CHECKERED_HEADER_BG: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.14) 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
};

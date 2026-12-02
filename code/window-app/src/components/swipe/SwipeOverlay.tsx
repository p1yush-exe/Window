import React from 'react';

export interface SwipeOverlayProps {
  direction: 'left' | 'right' | 'super' | 'none';
  opacity: number;
}

export function SwipeOverlay({ direction, opacity }: SwipeOverlayProps) {
  const clampedOpacity = Math.max(0, Math.min(1, opacity));

  if (direction === 'none' || clampedOpacity <= 0) {
    return null;
  }

  if (direction === 'right') {
    return (
      <div
        className="absolute inset-0 bg-gradient-to-l from-emerald-500/85 via-emerald-500/30 to-transparent pointer-events-none z-40 flex items-center justify-end pr-6 transition-opacity duration-75"
        style={{ opacity: clampedOpacity }}
        aria-hidden="true"
      >
        <div className="border-4 border-emerald-400 bg-emerald-950/90 text-emerald-400 font-extrabold text-3xl uppercase px-5 py-2 rounded-2xl -rotate-12 tracking-widest shadow-[0_0_25px_rgba(16,185,129,0.9)]">
          LIKE
        </div>
      </div>
    );
  }

  if (direction === 'left') {
    return (
      <div
        className="absolute inset-0 bg-gradient-to-r from-rose-500/85 via-rose-500/30 to-transparent pointer-events-none z-40 flex items-center justify-start pl-6 transition-opacity duration-75"
        style={{ opacity: clampedOpacity }}
        aria-hidden="true"
      >
        <div className="border-4 border-rose-400 bg-rose-950/90 text-rose-400 font-extrabold text-3xl uppercase px-5 py-2 rounded-2xl rotate-12 tracking-widest shadow-[0_0_25px_rgba(244,63,94,0.9)]">
          NOPE
        </div>
      </div>
    );
  }

  if (direction === 'super') {
    return (
      <div
        className="absolute inset-0 bg-gradient-to-t from-amber-500/85 via-rose-500/40 to-transparent pointer-events-none z-40 flex items-center justify-center p-6 transition-opacity duration-75"
        style={{ opacity: clampedOpacity }}
        aria-hidden="true"
      >
        <div className="border-4 border-amber-400 bg-amber-950/90 text-amber-400 font-extrabold text-3xl uppercase px-5 py-2 rounded-2xl tracking-widest shadow-[0_0_25px_rgba(245,158,11,0.9)]">
          SUPER SWIPE
        </div>
      </div>
    );
  }

  return null;
}

export default SwipeOverlay;

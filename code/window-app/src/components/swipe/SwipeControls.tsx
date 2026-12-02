'use client';

import React from 'react';
import { X, Heart, Zap, Star } from 'lucide-react';

export interface SwipeControlsProps {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onSuperSwipe: () => void;
  disabled?: boolean;
}

export function SwipeControls({
  onSwipeLeft,
  onSwipeRight,
  onSuperSwipe,
  disabled = false,
}: SwipeControlsProps) {
  return (
    <div className="px-8 pb-8 pt-3 flex items-center justify-between z-10 bg-gradient-to-t from-[#0c0c12] to-transparent select-none">
      {/* Pass / Dislike Button */}
      <button
        type="button"
        onClick={onSwipeLeft}
        disabled={disabled}
        aria-label="Pass / Dislike product"
        className="w-14 h-14 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-rose-500 shadow-xl active:scale-90 transition duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
      >
        <X className="w-6 h-6 stroke-[2.5]" />
      </button>

      {/* Super Swipe Button */}
      <button
        type="button"
        onClick={onSuperSwipe}
        disabled={disabled}
        aria-label="Super swipe product"
        className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 hover:brightness-110 flex flex-col items-center justify-center text-white shadow-2xl active:scale-90 transition duration-150 relative disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
      >
        <div className="absolute -top-1 -right-1 bg-white text-rose-600 w-5 h-5 rounded-full flex items-center justify-center border-2 border-[#0c0c12] shadow-sm">
          <Star className="w-2.5 h-2.5 fill-rose-600 text-rose-600" />
        </div>
        <Zap className="w-6 h-6 fill-white stroke-white mt-0.5" />
      </button>

      {/* Like Button */}
      <button
        type="button"
        onClick={onSwipeRight}
        disabled={disabled}
        aria-label="Like product"
        className="w-14 h-14 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-emerald-400 shadow-xl active:scale-90 transition duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
      >
        <Heart className="w-6 h-6 fill-emerald-400 stroke-emerald-400" />
      </button>
    </div>
  );
}

export default SwipeControls;

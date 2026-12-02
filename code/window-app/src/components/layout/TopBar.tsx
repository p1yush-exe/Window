'use client';

import React from 'react';
import { Bolt, Heart, Shield, MessageSquare } from 'lucide-react';

export interface TopBarProps {
  swipesRemaining: number;
  superSwipes: number;
  unreadCount: number;
  onChatClick: () => void;
  onPayClick: () => void;
  category?: string;
}

export function TopBar({
  swipesRemaining,
  superSwipes,
  unreadCount,
  onChatClick,
  onPayClick,
  category = 'Clothing',
}: TopBarProps) {
  return (
    <div className="pt-11 px-5 pb-3 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent select-none">
      {/* Left side: Swipes remaining & Super Swipes */}
      <div className="flex items-center space-x-2">
        {/* Swipes remaining counter */}
        <div
          className="flex items-center space-x-1 glass-pill bg-white/[0.12] backdrop-blur-md border border-white/[0.18] px-3 py-1.5 rounded-full text-xs font-bold text-amber-400"
          title="Swipes Remaining"
        >
          <Bolt className="w-3 h-3 text-amber-400 fill-amber-400" />
          <span>{swipesRemaining}</span>
        </div>

        {/* Super swipe counter */}
        <div
          className="flex items-center space-x-1 glass-pill bg-white/[0.12] backdrop-blur-md border border-white/[0.18] px-3 py-1.5 rounded-full text-xs font-bold text-rose-400"
          title="Super Swipes"
        >
          <Heart className="w-3 h-3 fill-rose-400 stroke-rose-400" />
          <span>{superSwipes}</span>
        </div>
      </div>

      {/* Center: Selected category pill with pulsing dot */}
      <div className="flex items-center glass-pill bg-white/[0.12] backdrop-blur-md border border-white/[0.18] px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider text-rose-300">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mr-1.5 animate-pulse" />
        <span>{category}</span>
      </div>

      {/* Right side: Pay & Chat buttons */}
      <div className="flex items-center space-x-2">
        {/* Pay Button */}
        <button
          type="button"
          onClick={onPayClick}
          aria-label="Open payment escrow"
          className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 px-3 py-1.5 rounded-full text-xs font-bold text-white shadow-md transition cursor-pointer"
        >
          <Shield className="w-3 h-3" />
          <span>Pay</span>
        </button>

        {/* Chat Button with Red Notification Dot */}
        <button
          type="button"
          onClick={onChatClick}
          aria-label="Open vendor chats"
          className="relative w-8 h-8 rounded-full glass-pill bg-white/[0.12] backdrop-blur-md border border-white/[0.18] hover:bg-white/20 active:scale-95 flex items-center justify-center text-zinc-200 transition cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {unreadCount > 0 && (
            <span
              id="chat-badge-dot"
              className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-rose-500 rounded-full border-2 border-[#0c0c12] animate-unread-dot"
            />
          )}
        </button>
      </div>
    </div>
  );
}

export default TopBar;

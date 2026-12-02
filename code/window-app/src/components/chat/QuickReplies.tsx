'use client';

import React from 'react';

interface QuickRepliesProps {
  onSelect: (text: string) => void;
}

export default function QuickReplies({ onSelect }: QuickRepliesProps) {
  const replies = [
    { text: 'Is size M in stock?', style: 'default' },
    { text: 'Can you hold this?', style: 'default' },
    { text: 'Ready to order!', style: 'emerald' },
  ];

  return (
    <div className="flex overflow-x-auto gap-2 pb-1 scrollbar-hide -mx-1 px-1">
      {replies.map((reply, idx) => (
        <button
          key={idx}
          onClick={() => onSelect(reply.text)}
          className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 border ${
            reply.style === 'emerald'
              ? 'border-emerald-600 text-emerald-400 hover:bg-emerald-600/10'
              : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          {reply.text}
        </button>
      ))}
    </div>
  );
}

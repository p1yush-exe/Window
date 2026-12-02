'use client';

import React from 'react';
import { MessageSquare, ChevronRight, ArrowLeft } from 'lucide-react';
import { Conversation } from '@/types';

interface InboxListProps {
  conversations: Conversation[];
  onSelectChat: (conversationId: string) => void;
  onBack: () => void;
}

export default function InboxList({ conversations, onSelectChat, onBack }: InboxListProps) {
  return (
    <div className="fixed inset-0 bg-[#0c0c12] text-zinc-100 flex flex-col font-jakarta">
      <div className="flex items-center p-4 border-b border-zinc-800">
        <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-zinc-800 text-zinc-300">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-bold ml-2">Vendor Inquiries</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-zinc-500 p-8 text-center">
            <MessageSquare className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg font-medium text-zinc-300">No conversations yet</p>
            <p className="text-sm mt-2">When you match with a product, you can chat with the seller here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-800/50">
            {conversations.map((convo) => {
              const sellerInitial = convo.seller?.name?.[0]?.toUpperCase() || '?';
              const sellerName = convo.seller?.name || 'Unknown Vendor';
              const productTitle = convo.product?.title || 'Product';
              const productPrice = convo.product?.price ? `$${convo.product.price}` : '';
              
              return (
                <li 
                  key={convo.id} 
                  className="flex items-center p-4 hover:bg-zinc-900/50 cursor-pointer transition-colors"
                  onClick={() => onSelectChat(convo.id)}
                >
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-rose-600 flex items-center justify-center text-lg font-bold">
                      {sellerInitial}
                    </div>
                    {convo.unreadCount && convo.unreadCount > 0 ? (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full border-2 border-[#0c0c12]"></div>
                    ) : null}
                  </div>
                  
                  <div className="ml-4 flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h2 className="text-base font-semibold truncate text-zinc-100">{sellerName}</h2>
                      <span className="text-xs text-zinc-500 whitespace-nowrap ml-2">
                        {convo.lastMessageAt ? new Date(convo.lastMessageAt).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <p className="text-zinc-400 truncate pr-2">
                        <span className="text-zinc-500">{productTitle}: </span>
                        {convo.lastMessage?.content || 'Started a conversation'}
                      </p>
                      <span className="text-emerald-400 font-semibold">{productPrice}</span>
                    </div>
                  </div>
                  
                  <div className="ml-2 text-zinc-600">
                    <ChevronRight className="w-5 h-5" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

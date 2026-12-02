'use client';

import React, { useRef, useEffect, useState } from 'react';
import { ArrowLeft, Send, Lock } from 'lucide-react';
import { Conversation, Message } from '@/types';
import QuickReplies from './QuickReplies';

interface ChatViewProps {
  conversation: Conversation;
  messages: Message[];
  currentUserId: string;
  onSendMessage: (text: string) => void;
  onBack: () => void;
  onPay: () => void;
  onClose?: () => void;
}

export default function ChatView({
  conversation,
  messages,
  currentUserId,
  onSendMessage,
  onBack,
  onPay,
}: ChatViewProps) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (inputText.trim()) {
      onSendMessage(inputText.trim());
      setInputText('');
    }
  };

  const sellerInitial = conversation.seller?.name?.[0]?.toUpperCase() || '?';
  const sellerName = conversation.seller?.name || 'Unknown Vendor';
  const productTitle = conversation.product?.title || 'Product';
  const productPrice = conversation.product?.price || 0;

  return (
    <div className="fixed inset-0 bg-[#0c0c12] text-zinc-100 flex flex-col font-jakarta z-50">
      <div className="flex items-center justify-between p-3 border-b border-zinc-800 bg-[#0c0c12]/95 backdrop-blur z-10">
        <div className="flex items-center min-w-0">
          <button onClick={onBack} className="p-2 -ml-2 mr-1 rounded-full hover:bg-zinc-800 text-zinc-300 shrink-0">
            <ArrowLeft className="w-6 h-6" />
          </button>
          
          <div className="w-10 h-10 rounded-full bg-rose-600 flex items-center justify-center text-sm font-bold shrink-0">
            {sellerInitial}
          </div>
          
          <div className="ml-3 flex flex-col min-w-0">
            <span className="text-sm font-semibold truncate">{sellerName}</span>
            <span className="text-xs text-zinc-400 truncate">{productTitle}</span>
          </div>
        </div>

        <button 
          onClick={onPay}
          className="ml-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-1.5 px-4 rounded-full flex items-center shrink-0 transition-colors"
        >
          <Lock className="w-3.5 h-3.5 mr-1" />
          Pay ${productPrice}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => {
          const isMine = msg.sender_id === currentUserId;
          return (
            <div key={msg.id || idx} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                  isMine 
                    ? 'bg-rose-600 text-white rounded-tr-sm' 
                    : 'bg-zinc-800 text-zinc-100 rounded-tl-sm'
                }`}
              >
                <p className="text-sm">{msg.content}</p>
                <div className={`text-[10px] mt-1 ${isMine ? 'text-rose-200' : 'text-zinc-400'} text-right`}>
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-[#0c0c12] border-t border-zinc-800/50">
        <div className="mb-3">
          <QuickReplies onSelect={(text) => onSendMessage(text)} />
        </div>
        
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Message seller..."
            className="flex-1 bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-rose-500 transition-colors"
          />
          <button 
            type="submit"
            disabled={!inputText.trim()}
            className="w-10 h-10 rounded-full bg-rose-600 flex items-center justify-center text-white disabled:opacity-50 disabled:bg-zinc-700 transition-colors shrink-0"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}

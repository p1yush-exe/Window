"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MessageSquare,
  Send,
  ChevronRight,
} from "lucide-react";
import type { Conversation, Message } from "@/types";

export default function SellerInboxPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const supabase = createClient();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeConvo, setActiveConvo] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [newMessage, setNewMessage] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    fetchConversations();
  }, [profile?.id]);

  async function fetchConversations() {
    setLoading(true);
    const res = await fetch(`/api/conversations?seller_id=${profile!.id}`);
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations ?? []);
    }
    setLoading(false);
  }

  async function openConversation(convo: Conversation) {
    setActiveConvo(convo);
    setMsgLoading(true);
    const res = await fetch(`/api/messages?conversation_id=${convo.id}`);
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages ?? []);
    }
    setMsgLoading(false);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newMessage.trim() || !activeConvo || !profile?.id) return;

    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation_id: activeConvo.id,
        sender_id: profile.id,
        content: newMessage.trim(),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setMessages((prev) => [...prev, data.message]);
      setNewMessage("");
    }
  }

  // Real-time subscription for messages
  useEffect(() => {
    if (!activeConvo) return;

    const channel = supabase
      .channel(`seller-messages-${activeConvo.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConvo.id}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeConvo?.id]);

  if (!profile) return null;

  // Active chat view
  if (activeConvo) {
    return (
      <main className="min-h-screen bg-[#0c0c12] text-white flex flex-col max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-zinc-800">
          <button
            onClick={() => setActiveConvo(null)}
            className="p-2 bg-zinc-900 rounded-xl hover:bg-zinc-800 transition"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1">
            <h2 className="font-bold text-sm">
              {activeConvo.buyer?.display_name ?? "Buyer"}
            </h2>
            <p className="text-xs text-zinc-500 truncate">
              Re: {activeConvo.product?.title ?? "Product"}
            </p>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scroll">
          {msgLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <p className="text-center text-zinc-600 text-sm py-8">
              No messages yet. The buyer showed interest in your product.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.sender_id === profile!.id ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                    msg.sender_id === profile!.id
                      ? "bg-rose-600 text-white rounded-br-sm"
                      : "bg-zinc-800 text-zinc-200 rounded-bl-sm"
                  }`}
                >
                  {msg.content}
                  <p
                    className={`text-[10px] mt-1 ${
                      msg.sender_id === profile!.id
                        ? "text-rose-200"
                        : "text-zinc-500"
                    }`}
                  >
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-zinc-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Reply to buyer..."
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-rose-500 focus:outline-none transition"
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="p-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 rounded-xl transition"
          >
            <Send size={18} />
          </button>
        </form>
      </main>
    );
  }

  // Inbox list view
  return (
    <main className="min-h-screen bg-[#0c0c12] text-white">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-zinc-800">
          <button
            onClick={() => router.push("/dashboard")}
            className="p-2 bg-zinc-900 rounded-xl hover:bg-zinc-800 transition"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="font-bold text-lg">Buyer Messages</h1>
        </div>

        {/* Conversations */}
        <div className="p-4 space-y-2">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-16">
              <MessageSquare
                size={48}
                className="text-zinc-700 mx-auto mb-4"
              />
              <p className="text-zinc-500 text-sm">
                No buyer inquiries yet.
              </p>
            </div>
          ) : (
            conversations.map((convo) => (
              <button
                key={convo.id}
                onClick={() => openConversation(convo)}
                className="w-full bg-zinc-900 hover:bg-zinc-800 rounded-2xl border border-zinc-800 p-4 flex items-center gap-3 transition text-left"
              >
                <div className="w-10 h-10 rounded-full bg-rose-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {(convo.buyer?.display_name ?? "B").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm">
                    {convo.buyer?.display_name ?? "Buyer"}
                  </h3>
                  <p className="text-xs text-zinc-500 truncate">
                    Re: {convo.product?.title ?? "Product"} •{" "}
                    <span className="text-emerald-400">
                      ₹{convo.product?.price?.toLocaleString("en-IN")}
                    </span>
                  </p>
                </div>
                <ChevronRight size={16} className="text-zinc-600" />
              </button>
            ))
          )}
        </div>
      </div>
    </main>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CardDeck } from "@/components/swipe/CardDeck";
import { SwipeControls } from "@/components/swipe/SwipeControls";
import { TopBar } from "@/components/layout/TopBar";
import { InboxList } from "@/components/chat/InboxList";
import { ChatView } from "@/components/chat/ChatView";
import { PaymentModal } from "@/components/payment/PaymentModal";
import { useAuth } from "@/providers/AuthProvider";
import { useConversations } from "@/hooks/useConversations";
import { useMessages } from "@/hooks/useMessages";
import { createClient } from "@/lib/supabase/client";
import type { Product, SwipeDirection, Conversation } from "@/types";

export default function DiscoverPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const supabase = createClient();

  // Product feed state
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [swipesRemaining, setSwipesRemaining] = useState(10);
  const [superSwipes, setSuperSwipes] = useState(3);

  // View state
  const [showInbox, setShowInbox] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [selectedPayProductId, setSelectedPayProductId] = useState<string | null>(null);

  // Chat data
  const { conversations, loading: convLoading, refetch: refetchConversations } = useConversations(profile?.id ?? null);
  const activeConversation = conversations.find((c) => c.id === activeChatId) ?? null;
  const { messages, loading: msgLoading, sendMessage } = useMessages(activeChatId);

  const unreadCount = conversations.filter(
    (c) => (c.unread_count ?? 0) > 0
  ).length;

  // Fetch products the buyer hasn't swiped yet
  useEffect(() => {
    if (!profile?.id) return;

    async function fetchProducts() {
      setLoading(true);
      const res = await fetch(
        `/api/products?buyer_id=${profile!.id}&category=clothing`
      );
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products ?? []);
      }
      setLoading(false);
    }

    fetchProducts();
  }, [profile?.id]);

  // Swipe handler
  const handleSwipe = useCallback(
    async (product: Product, direction: SwipeDirection) => {
      if (!profile?.id) return;

      // Update local counters
      if (direction === "super") {
        setSuperSwipes((s) => Math.max(0, s - 1));
      }
      setSwipesRemaining((s) => Math.max(0, s - 1));

      // Log swipe to backend
      try {
        await fetch("/api/swipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            buyer_id: profile.id,
            product_id: product.id,
            direction,
          }),
        });

        // Refresh conversations if it was a right/super swipe
        if (direction === "right" || direction === "super") {
          setTimeout(() => refetchConversations(), 1000);
        }
      } catch (err) {
        console.error("Failed to log swipe:", err);
      }
    },
    [profile?.id, refetchConversations]
  );

  // Deck ref for programmatic swipes
  const [deckRef, setDeckRef] = useState<{
    swipeLeft: () => void;
    swipeRight: () => void;
    superSwipe: () => void;
  } | null>(null);

  // Chat handlers
  const handleSelectChat = (conversationId: string) => {
    setActiveChatId(conversationId);
  };

  const handleBackToInbox = () => {
    setActiveChatId(null);
  };

  const handleCloseInbox = () => {
    setShowInbox(false);
    setActiveChatId(null);
  };

  const handleSendMessage = async (text: string) => {
    if (!profile?.id || !activeChatId) return;
    await sendMessage(profile.id, text);
  };

  const handlePayFromChat = () => {
    if (activeConversation?.product_id) {
      setSelectedPayProductId(activeConversation.product_id);
      setShowPayment(true);
    }
  };

  // Payment handlers
  const handleOpenPayment = () => {
    setSelectedPayProductId(null);
    setShowPayment(true);
  };

  if (!profile) return null;

  return (
    <main className="min-h-screen bg-[#0c0c12] flex items-center justify-center p-4">
      {/* Mobile Screen Container */}
      <div className="relative w-full max-w-[390px] h-[820px] bg-[#0c0c12] rounded-[48px] shadow-[0_25px_60px_rgba(0,0,0,0.85)] border-[8px] border-[#222] flex flex-col overflow-hidden">
        {/* Dynamic Island */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-50 flex items-center justify-between px-3">
          <span className="text-[9px] text-zinc-500 font-bold">Window</span>
          <div className="w-2 h-2 bg-zinc-800 rounded-full" />
        </div>

        {/* Top Bar */}
        <TopBar
          swipesRemaining={swipesRemaining}
          superSwipes={superSwipes}
          unreadCount={unreadCount}
          onChatClick={() => setShowInbox(true)}
          onPayClick={handleOpenPayment}
        />

        {/* Swipe Area */}
        <div className="flex-1 px-4 flex flex-col justify-center relative">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <CardDeck
              products={products}
              onSwipe={handleSwipe}
              ref={(ref) => setDeckRef(ref as typeof deckRef)}
            />
          )}
        </div>

        {/* Bottom Controls */}
        <SwipeControls
          onSwipeLeft={() => deckRef?.swipeLeft()}
          onSwipeRight={() => deckRef?.swipeRight()}
          onSuperSwipe={() => deckRef?.superSwipe()}
        />

        {/* Inbox Modal */}
        {showInbox && !activeChatId && (
          <div className="absolute inset-0 bg-[#0c0c12] z-[100] flex flex-col">
            <InboxList
              conversations={conversations}
              onSelectChat={handleSelectChat}
              onBack={handleCloseInbox}
            />
          </div>
        )}

        {/* Active Chat Modal */}
        {showInbox && activeChatId && activeConversation && (
          <div className="absolute inset-0 bg-[#0c0c12] z-[100] flex flex-col">
            <ChatView
              conversation={activeConversation}
              messages={messages}
              currentUserId={profile.id}
              onSendMessage={handleSendMessage}
              onBack={handleBackToInbox}
              onPay={handlePayFromChat}
              onClose={handleCloseInbox}
            />
          </div>
        )}

        {/* Payment Modal */}
        {showPayment && (
          <PaymentModal
            isOpen={showPayment}
            onClose={() => setShowPayment(false)}
            products={products}
            selectedProductId={selectedPayProductId}
            buyerEmail={profile.email}
            buyerName={profile.display_name ?? "Buyer"}
          />
        )}
      </div>
    </main>
  );
}

'use client';

import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { PackageOpen } from 'lucide-react';
import { Product, SwipeDirection } from '@/types';
import ProductCard from './ProductCard';
import SwipeOverlay from './SwipeOverlay';

export interface CardDeckProps {
  products: Product[];
  onSwipe?: (product: Product, direction: 'left' | 'right' | 'super') => void;
  onReset?: () => void;
  onOpenChats?: () => void;
}

export interface CardDeckHandle {
  swipeLeft: () => void;
  swipeRight: () => void;
  superSwipe: () => void;
  resetDeck: () => void;
  currentIndex: number;
}

export const CardDeck = forwardRef<CardDeckHandle, CardDeckProps>(function CardDeck(
  { products, onSwipe, onReset, onOpenChats },
  ref
) {
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [deltaX, setDeltaX] = useState<number>(0);
  const [deltaY, setDeltaY] = useState<number>(0);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | 'super' | null>(null);

  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const deltaXRef = useRef<number>(0);
  const deltaYRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const isAnimatingRef = useRef<boolean>(false);

  const currentProduct = products[currentCardIndex];

  const triggerSwipe = useCallback(
    (direction: 'left' | 'right' | 'super') => {
      if (isAnimatingRef.current) return;
      const productToSwipe = products[currentCardIndex];
      if (!productToSwipe) return;

      isAnimatingRef.current = true;
      setExitDirection(direction);

      setTimeout(() => {
        onSwipe?.(productToSwipe, direction);
        setCurrentCardIndex((prev) => prev + 1);
        setExitDirection(null);
        setDeltaX(0);
        setDeltaY(0);
        deltaXRef.current = 0;
        deltaYRef.current = 0;
        isAnimatingRef.current = false;
      }, 350);
    },
    [products, currentCardIndex, onSwipe]
  );

  const handleReset = useCallback(() => {
    setCurrentCardIndex(0);
    setExitDirection(null);
    setDeltaX(0);
    setDeltaY(0);
    deltaXRef.current = 0;
    deltaYRef.current = 0;
    isDraggingRef.current = false;
    isAnimatingRef.current = false;
    onReset?.();
  }, [onReset]);

  useImperativeHandle(
    ref,
    () => ({
      swipeLeft: () => triggerSwipe('left'),
      swipeRight: () => triggerSwipe('right'),
      superSwipe: () => triggerSwipe('super'),
      resetDeck: handleReset,
      currentIndex: currentCardIndex,
    }),
    [triggerSwipe, handleReset, currentCardIndex]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isAnimatingRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('.clickable, a, button, input, select, textarea')) return;

    isDraggingRef.current = true;
    setIsDragging(true);
    startPosRef.current = { x: e.clientX, y: e.clientY };
    deltaXRef.current = 0;
    deltaYRef.current = 0;
    setDeltaX(0);
    setDeltaY(0);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || isAnimatingRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('.clickable, a, button, input, select, textarea')) return;

    isDraggingRef.current = true;
    setIsDragging(true);
    startPosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    deltaXRef.current = 0;
    deltaYRef.current = 0;
    setDeltaX(0);
    setDeltaY(0);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - startPosRef.current.x;
      const dy = e.clientY - startPosRef.current.y;
      deltaXRef.current = dx;
      deltaYRef.current = dy;
      setDeltaX(dx);
      setDeltaY(dy);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || e.touches.length !== 1) return;
      if (e.cancelable) e.preventDefault();
      const dx = e.touches[0].clientX - startPosRef.current.x;
      const dy = e.touches[0].clientY - startPosRef.current.y;
      deltaXRef.current = dx;
      deltaYRef.current = dy;
      setDeltaX(dx);
      setDeltaY(dy);
    };

    const handleEnd = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);

      const dx = deltaXRef.current;
      const swipeThreshold = 80;

      if (dx > swipeThreshold) {
        triggerSwipe('right');
      } else if (dx < -swipeThreshold) {
        triggerSwipe('left');
      } else {
        // Snap back to origin
        setDeltaX(0);
        setDeltaY(0);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [isDragging, triggerSwipe]);

  const isAllCaughtUp = currentCardIndex >= products.length;

  // Render cards in reverse order (bottom stack to top)
  const visibleCardItems: { product: Product; diff: number }[] = [];
  for (let diff = 2; diff >= 0; diff--) {
    const cardIndex = currentCardIndex + diff;
    if (cardIndex < products.length) {
      visibleCardItems.push({ product: products[cardIndex], diff });
    }
  }

  // Calculate overlay direction and opacity for the top card
  let overlayDirection: 'left' | 'right' | 'super' | 'none' = 'none';
  let overlayOpacity = 0;

  if (exitDirection) {
    overlayDirection = exitDirection;
    overlayOpacity = 1;
  } else if (isDragging) {
    const ratio = Math.min(Math.abs(deltaX) / 90, 1);
    if (deltaX > 0) {
      overlayDirection = 'right';
      overlayOpacity = ratio;
    } else if (deltaX < 0) {
      overlayDirection = 'left';
      overlayOpacity = ratio;
    }
  }

  return (
    <div className="card-deck relative w-full h-[520px]">
      {/* Empty State: All Caught Up */}
      {isAllCaughtUp && (
        <div
          id="no-cards"
          className="absolute inset-4 rounded-3xl bg-zinc-950 border border-zinc-800 flex flex-col items-center justify-center p-6 text-center space-y-4 z-0"
        >
          <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-500 text-2xl shadow-inner">
            <PackageOpen className="w-8 h-8 text-zinc-400" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-white">All Caught Up!</h4>
            <p className="text-xs text-zinc-400 mt-1 max-w-[240px]">
              You&apos;ve reviewed all {products.length} featured clothing items. Reset the feed to
              test again or check your vendor chats.
            </p>
          </div>
          <div className="flex space-x-3 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold rounded-xl transition shadow-lg"
            >
              Reset Deck
            </button>
            {onOpenChats && (
              <button
                type="button"
                onClick={onOpenChats}
                className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-200 text-xs font-bold rounded-xl transition"
              >
                View Chats
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stacked Cards */}
      {!isAllCaughtUp &&
        visibleCardItems.map(({ product, diff }) => {
          if (diff === 0) {
            // Top card
            let transform = 'scale(1) translateY(0px) rotate(0deg)';
            let opacity = 1;
            let transition = 'transform 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)';

            if (exitDirection === 'right') {
              transform = 'translate(450px, 20px) rotate(30deg)';
              opacity = 0;
              transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
            } else if (exitDirection === 'left') {
              transform = 'translate(-450px, 20px) rotate(-30deg)';
              opacity = 0;
              transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
            } else if (exitDirection === 'super') {
              transform = 'translate(0px, -600px) rotate(0deg) scale(0.7)';
              opacity = 0;
              transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
            } else if (isDragging) {
              const rotation = deltaX * 0.08;
              transform = `translate(${deltaX}px, ${deltaY}px) rotate(${rotation}deg)`;
              transition = 'none';
            }

            return (
              <ProductCard
                key={product.id}
                product={product}
                style={{
                  transform,
                  opacity,
                  transition,
                  zIndex: 30,
                  cursor: isDragging ? 'grabbing' : 'grab',
                }}
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
              >
                <SwipeOverlay direction={overlayDirection} opacity={overlayOpacity} />
              </ProductCard>
            );
          }

          if (diff === 1) {
            return (
              <ProductCard
                key={product.id}
                product={product}
                style={{
                  transform: 'scale(0.96) translateY(10px)',
                  zIndex: 20,
                  opacity: 0.85,
                  transition: 'transform 0.3s ease, opacity 0.3s ease',
                  pointerEvents: 'none',
                }}
              />
            );
          }

          if (diff === 2) {
            return (
              <ProductCard
                key={product.id}
                product={product}
                style={{
                  transform: 'scale(0.92) translateY(20px)',
                  zIndex: 10,
                  opacity: 0.6,
                  transition: 'transform 0.3s ease, opacity 0.3s ease',
                  pointerEvents: 'none',
                }}
              />
            );
          }

          return null;
        })}
    </div>
  );
});

CardDeck.displayName = 'CardDeck';
export default CardDeck;

'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

export interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
}

export interface UseSwipeReturn {
  deltaX: number;
  deltaY: number;
  isDragging: boolean;
  rotation: number;
  swipeRatio: number;
  reset: () => void;
}

/**
 * Custom hook for drag/swipe gesture physics.
 * Tracks pointer movements, calculates swipeRatio and rotation, and triggers callbacks.
 */
export function useSwipe(
  cardRef: React.RefObject<HTMLElement | null>,
  options: UseSwipeOptions = {}
): UseSwipeReturn {
  const { onSwipeLeft, onSwipeRight, threshold = 80 } = options;

  const [deltaX, setDeltaX] = useState<number>(0);
  const [deltaY, setDeltaY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = useRef<boolean>(false);
  const deltaXRef = useRef<number>(0);
  const deltaYRef = useRef<number>(0);

  const onSwipeLeftRef = useRef(onSwipeLeft);
  const onSwipeRightRef = useRef(onSwipeRight);
  useEffect(() => {
    onSwipeLeftRef.current = onSwipeLeft;
    onSwipeRightRef.current = onSwipeRight;
  }, [onSwipeLeft, onSwipeRight]);

  const reset = useCallback(() => {
    isDraggingRef.current = false;
    deltaXRef.current = 0;
    deltaYRef.current = 0;
    setIsDragging(false);
    setDeltaX(0);
    setDeltaY(0);
  }, []);

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;

    const shouldIgnoreDrag = (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof Element)) return false;
      return Boolean(target.closest('.clickable, a, button, input, select, textarea'));
    };

    const handleStart = (clientX: number, clientY: number, target: EventTarget | null) => {
      if (shouldIgnoreDrag(target)) return;

      isDraggingRef.current = true;
      setIsDragging(true);
      startPosRef.current = { x: clientX, y: clientY };
      deltaXRef.current = 0;
      deltaYRef.current = 0;
      setDeltaX(0);
      setDeltaY(0);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      handleStart(e.clientX, e.clientY, e.target);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      handleStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
    };

    const handleMove = (clientX: number, clientY: number) => {
      if (!isDraggingRef.current) return;
      const dx = clientX - startPosRef.current.x;
      const dy = clientY - startPosRef.current.y;
      deltaXRef.current = dx;
      deltaYRef.current = dy;
      setDeltaX(dx);
      setDeltaY(dy);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      handleMove(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || e.touches.length !== 1) return;
      if (e.cancelable) {
        e.preventDefault();
      }
      handleMove(e.touches[0].clientX, e.touches[0].clientY);
    };

    const handleEnd = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);

      const finalDx = deltaXRef.current;
      if (finalDx > threshold) {
        onSwipeRightRef.current?.();
      } else if (finalDx < -threshold) {
        onSwipeLeftRef.current?.();
      } else {
        reset();
      }
    };

    element.addEventListener('mousedown', handleMouseDown);
    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);

    return () => {
      element.removeEventListener('mousedown', handleMouseDown);
      element.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [cardRef, threshold, reset]);

  const rotation = deltaX * 0.08;
  const swipeRatio = Math.min(Math.abs(deltaX) / 90, 1);

  return {
    deltaX,
    deltaY,
    isDragging,
    rotation,
    swipeRatio,
    reset,
  };
}
export default useSwipe;

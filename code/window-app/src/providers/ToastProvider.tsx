'use client';

import React, { createContext, useContext, useState, useRef, useCallback, useEffect, ReactNode } from 'react';
import { Bell, X } from 'lucide-react';

export interface ToastData {
  id: string;
  avatar?: string;
  sender: string;
  snippet: string;
  productId?: string;
}

interface ToastContextType {
  showToast: (avatar: string, sender: string, snippet: string, productId?: string) => void;
  hideToast: () => void;
}

export const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
  hideToast: () => {},
});

interface ToastProviderProps {
  children: ReactNode;
  onToastClick?: (productId?: string) => void;
}

export function ToastProvider({ children, onToastClick }: ToastProviderProps) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const hideToast = useCallback(() => {
    setIsVisible(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (avatar: string, sender: string, snippet: string, productId?: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setToast({
        id: Date.now().toString(),
        avatar,
        sender,
        snippet,
        productId,
      });

      // Brief tick to ensure the transition from -translate-y-36 runs
      setIsVisible(true);

      timerRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 4500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleToastClick = () => {
    if (onToastClick && toast) {
      onToastClick(toast.productId);
    }
    hideToast();
  };

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}

      {/* Rendered Toast Component */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-sm px-4 pointer-events-none">
        <div
          onClick={handleToastClick}
          className={`pointer-events-auto transform transition-all duration-300 ease-out flex items-center gap-3 p-3.5 bg-zinc-900 border border-rose-500/50 rounded-2xl shadow-xl shadow-rose-950/20 backdrop-blur-md cursor-pointer hover:border-rose-500 select-none ${
            isVisible ? 'translate-y-0 opacity-100' : '-translate-y-36 opacity-0 pointer-events-none'
          }`}
          role="alert"
          aria-live="assertive"
        >
          {toast?.avatar ? (
            <img
              src={toast.avatar}
              alt={toast.sender}
              className="w-10 h-10 rounded-full object-cover border border-rose-500/30 shrink-0"
              onError={(e) => {
                // Fallback to placeholder if image fails to load
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-rose-500" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm font-semibold text-zinc-100 truncate">
                {toast?.sender || 'Notification'}
              </span>
              <span className="text-[10px] text-zinc-500 uppercase tracking-wider shrink-0">
                Just now
              </span>
            </div>
            <p className="text-xs text-zinc-400 truncate mt-0.5">
              {toast?.snippet}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hideToast();
            }}
            className="text-zinc-400 hover:text-zinc-200 p-1 rounded-lg transition-colors shrink-0"
            aria-label="Dismiss toast"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextType {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

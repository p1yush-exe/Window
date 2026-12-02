'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { Loader2 } from 'lucide-react';
import { UserRole } from '@/types';

export interface AuthGuardProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
}

export function AuthGuard({ children, requiredRole }: AuthGuardProps) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (requiredRole && profile) {
      if (profile.role !== requiredRole) {
        if (profile.role === 'seller') {
          router.replace('/dashboard');
        } else {
          router.replace('/discover');
        }
      }
    }
  }, [user, profile, loading, requiredRole, router]);

  // While auth state is initializing or profile is fetching when role is required
  if (loading || (user && requiredRole && !profile)) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#07070a] text-zinc-100">
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex items-center justify-center">
            <div className="w-12 h-12 rounded-full border-2 border-rose-500/20 border-t-rose-500 animate-spin" />
            <Loader2 className="w-5 h-5 text-rose-500 absolute animate-pulse" />
          </div>
          <p className="text-sm font-medium text-zinc-400 tracking-wide">
            Authenticating...
          </p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!user) {
    return null;
  }

  // Role mismatch
  if (requiredRole && profile && profile.role !== requiredRole) {
    return null;
  }

  return <>{children}</>;
}

export default AuthGuard;

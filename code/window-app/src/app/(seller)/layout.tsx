"use client";

import { AuthGuard } from "@/components/auth/AuthGuard";
import { AuthProvider } from "@/providers/AuthProvider";
import { ToastProvider } from "@/providers/ToastProvider";

export default function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthGuard requiredRole="seller">{children}</AuthGuard>
      </ToastProvider>
    </AuthProvider>
  );
}

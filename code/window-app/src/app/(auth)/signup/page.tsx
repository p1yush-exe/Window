import type { Metadata } from 'next';
import Link from 'next/link';
import SignupForm from '@/components/auth/SignupForm';
import { Sparkles } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Sign Up - Window',
  description: 'Create an account on Window - Swipe-based e-commerce platform.',
};

export default function SignupPage() {
  return (
    <main className="min-h-screen w-full bg-[#07070a] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-rose-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 left-1/4 w-[350px] h-[350px] bg-rose-900/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Brand Header */}
      <div className="mb-6 flex flex-col items-center text-center z-10">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-600 to-rose-400 p-0.5 shadow-lg shadow-rose-500/20 group-hover:scale-105 transition-transform duration-200 flex items-center justify-center">
            <div className="w-full h-full bg-[#0c0c12] rounded-[14px] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-rose-400" />
            </div>
          </div>
          <span className="text-2xl font-black tracking-tight text-white">
            Window<span className="text-rose-500">.</span>
          </span>
        </Link>
      </div>

      {/* Signup Card */}
      <div className="w-full max-w-md z-10">
        <SignupForm />
      </div>

      {/* Footer copyright */}
      <div className="mt-8 text-center text-xs text-zinc-400 z-10">
        &copy; {new Date().getFullYear()} Window Technologies. All rights reserved.
      </div>
    </main>
  );
}

import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0c0c12] flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center space-y-8">
        {/* Branding */}
        <div className="space-y-3">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-rose-500 to-amber-500 shadow-2xl">
            <span className="text-3xl font-extrabold text-white">W</span>
          </div>
          <h1 className="text-4xl font-extrabold text-white tracking-tight">
            Window
          </h1>
          <p className="text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed">
            A fast-paced, swipe-based e-commerce platform. Discover products,
            chat with sellers, and pay securely — all in one swipe.
          </p>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-3">
          <Link
            href="/login"
            className="block w-full bg-white hover:bg-zinc-200 text-black py-3.5 rounded-xl text-sm font-bold transition shadow-lg"
          >
            Log In
          </Link>
          <Link
            href="/signup"
            className="block w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 py-3.5 rounded-xl text-sm font-bold transition"
          >
            Create Account
          </Link>
        </div>

        {/* Footer tag */}
        <p className="text-[11px] text-zinc-600">
          Built with Next.js • Supabase • Firebase • Razorpay
        </p>
      </div>
    </main>
  );
}

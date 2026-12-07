import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AppRouter } from '@/app/router'
import { IntroGate, introPending } from '@/features/intro/IntroGate'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

export default function App() {
  const [intro, setIntro] = useState(() => introPending())
  return (
    <QueryClientProvider client={queryClient}>
      {/* Honour the system "reduce motion" setting for every motion animation. */}
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <AppRouter />
          {intro && <IntroGate onDone={() => setIntro(false)} />}
        </AuthProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button, ErrorBanner } from '@/components/ui'
import { useSession } from '@/features/auth/AuthProvider'
import { getProduct, listenQueuedLikes, recordLike, undoPass, type PendingChoice } from '@/lib/db'
import { getGuestSwipes, onGuestSwipesChange, removeGuestSwipes } from '@/lib/guestSwipes'
import { fullAccess, type Product } from '@/lib/types'

export function GuestLikes() {
  const { profile } = useSession()
  const [local, setLocal] = useState(getGuestSwipes)
  const [remote, setRemote] = useState<PendingChoice[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => onGuestSwipesChange(() => setLocal(getGuestSwipes())), [])
  useEffect(() => listenQueuedLikes(profile.uid, setRemote, (e) => setError(e.message)), [profile.uid])
  const choices = new Map([...local, ...remote].map((choice) => [choice.productId, choice]))
  if (!choices.size) return <ErrorBanner message={error} />

  return (
    <section className="mb-5 border-2 border-faded-gray bg-white p-4">
      <h2 className="font-bold">Saved as a guest</h2>
      <p className="mt-1 text-sm">Send a like to spend the swipe shown. Discarding is free.</p>
      <ErrorBanner message={error} />
      {[...choices.values()].map((choice) => (
        <SavedLike key={choice.productId} choice={choice} onDecision={async (product) => {
          setError(null)
          try {
            if (product) await recordLike(profile, product, choice.type)
            else if (remote.some((r) => r.productId === choice.productId)) await undoPass(profile.uid, choice.productId)
            removeGuestSwipes([choice.productId])
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Check your connection and try again.')
          }
        }} allowed={fullAccess(profile)} />
      ))}
    </section>
  )
}

function SavedLike({ choice, onDecision, allowed }: {
  choice: PendingChoice
  onDecision: (product?: Product) => Promise<void>
  allowed: boolean
}) {
  const [product, setProduct] = useState<Product | null>()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    void getProduct(choice.productId).then((p) => { if (active) setProduct(p) }).catch(() => { if (active) setProduct(null) })
    return () => { active = false }
  }, [choice.productId])
  async function decide(item?: Product) {
    setBusy(true)
    try { await onDecision(item) } finally { setBusy(false) }
  }
  return (
    <div className="mt-3 border-t border-faded-gray pt-3">
      {product ? <Link className="font-bold text-link underline" to={`/product/${product.id}`}>{product.title}</Link>
        : product === undefined ? 'Loading…' : 'Listing unavailable'}
      <div className="mt-2 flex flex-wrap gap-2">
        {product && allowed && <Button size="sm" disabled={busy} onClick={() => decide(product)}>Send · 1 {choice.type === 'super' ? 'super swipe' : 'swipe'}</Button>}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => decide()}>Discard</Button>
      </div>
    </div>
  )
}

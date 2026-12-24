import { useEffect, useEffectEvent, useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { ProductImage, Button, EmptyState, ErrorBanner } from '@/components/ui'
import { FeedSkeleton } from '@/components/Skeleton'
import { useDialog } from '@/components/useDialog'
import { ArrowUpRight, Search, Store, MapPin, Download, Heart, HeartPlus, ICON, Map, Undo2, X } from '@/components/icons'
import { useAuth } from '@/features/auth/AuthProvider'
import { LoginSheet } from '@/features/auth/LoginSheet'
import { BuySwipesSheet } from '@/features/economy/BuySwipesSheet'
import { haptic } from '@/lib/native'
import { areaLabel, formatDistance } from '@/lib/geo'
import { getShopperPrefs, hasShopperPrefs, setShopperPrefs } from '@/lib/prefs'
import { APK_URL, isWeb } from '@/lib/platform'
import { fullAccess, type LikeType, type Product } from '@/lib/types'
import { useFeed } from './useFeed'
import { useShop } from '@/features/vendor/useVendor'
import { priceRange, SwipeCard, type SwipeDirection } from './SwipeCard'
import { LightSweep } from './LightSweep'

export function FeedPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [prefs, setPrefs] = useState(() => getShopperPrefs())
  const center = profile?.location ?? prefs.location
  const interests = profile?.interests?.length ? profile.interests : prefs.interests
  const feed = useFeed(profile, { center, interests, radiusKm: prefs.radiusKm })
  const [lastDirection, setLastDirection] = useState<SwipeDirection>('right')
  const [loginOpen, setLoginOpen] = useState(false) // a guest liked something: ask them to log in
  const [drag, setDrag] = useState(0)
  const [upgrade, setUpgrade] = useState<Product | null>(null) // "Upgrade to super swipe?" prompt target
  const [sweep, setSweep] = useState(0)
  const [exhausted, setExhausted] = useState<null | 'swipes' | 'super'>(null)
  const [buyOpen, setBuyOpen] = useState<'swipes' | 'superSwipes' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const filtered = feed.queue.filter((p) => [p.title, p.shopName, ...p.tags].join(' ').toLowerCase().includes(search.toLowerCase().trim()))
  const visible = filtered.slice(0, 3)
  const top = visible[0]
  const shop = useShop(top?.shopId)
  const theme = shop?.id === top?.shopId ? shop?.theme : undefined
  const exhaustedRef = useDialog<HTMLDivElement>(exhausted !== null && Boolean(profile), () => setExhausted(null))
  const exhaustedTitle = useId()

  useEffect(() => {
    if (!profile && !hasShopperPrefs()) navigate('/shopper/setup', { replace: true })
  }, [profile, navigate])

  function chooseRadius(km: number | null) {
    setShopperPrefs({ radiusKm: km })
    setPrefs(getShopperPrefs())
  }

  async function doLike(product: Product, type: LikeType) {
    setError(null)
    setBusy(true)
    try {
      if (type === 'super') setSweep((n) => n + 1)
      const result = await feed.like(product, type)
      if (result.kind === 'pending' && profile?.superSwipes) setUpgrade(product)
      setLastDirection('right')
      void haptic('medium')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not like')
    } finally { setBusy(false) }
  }

  function swipe(direction: SwipeDirection) {
    if (!top || loginOpen || busy) return
    dismissPrompt()
    setDrag(0)
    if (direction === 'left') {
      setLastDirection('left')
      void haptic('light')
      feed.pass(top)
      return
    }
    if (!profile) {
      // Kept with the guest session; reviewed in the Bag after sign-in.
      setLastDirection('right')
      void feed.keepForLater(top, top.superOnly ? 'super' : 'swipe').catch(() => undefined)
      setLoginOpen(true)
      return
    }
    if (!fullAccess(profile)) {
      setError('Your parent or guardian needs to confirm your account before you can like products.')
      return
    }
    if (top.superOnly) {
      if (profile.superSwipes > 0) setUpgrade(top)
      else setExhausted('super')
      return
    }
    if (profile.swipes <= 0) {
      setExhausted('swipes')
      return
    }
    void doLike(top, 'swipe')
  }


  const outcome = feed.lastOutcome
  const promptId = upgrade?.id ?? feed.lastPassed?.id ?? outcome?.product.id
  const [paused, setPaused] = useState(false)
  function dismissPrompt() {
    setUpgrade(null)
    feed.dismissUndo()
    feed.dismissOutcome()
    setPaused(false)
  }
  const expirePrompt = useEffectEvent(dismissPrompt)
  useEffect(() => {
    if (!promptId || paused) return
    const t = setTimeout(() => expirePrompt(), 6500)
    return () => clearTimeout(t)
  }, [promptId, paused, outcome])

  async function superSwipe(product: Product) {
    if (!profile) {
      setLastDirection('right')
      void feed.keepForLater(product, 'super').catch(() => undefined)
      setLoginOpen(true)
      return
    }
    if (!fullAccess(profile)) return setError('Your parent or guardian needs to confirm your account before you can super swipe.')
    if (profile.superSwipes <= 0) {
      setExhausted('super')
      return
    }
    if (busy) return
    const wasUpgrade = !product.superOnly && upgrade?.id === product.id
    dismissPrompt()
    setBusy(true)
    setError(null)
    try {
      setSweep((n) => n + 1)
      if (wasUpgrade) await feed.upgrade(product)
      else await feed.like(product, 'super')
      setLastDirection('right')
      void haptic('medium')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not super swipe')
    } finally { setBusy(false) }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable)) return
      // Leave the arrows alone while a sheet or menu is open.
      if (loginOpen || exhausted || buyOpen || busy || document.querySelector('[aria-modal=true]')) return
      if (e.key === 'Escape') dismissPrompt()
      if (e.key === 'ArrowRight') swipe('right')
      if (e.key === 'ArrowLeft') swipe('left')
      if (e.key === 'ArrowUp' && top) void superSwipe(top)
      if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey) && feed.lastPassed) {
        e.preventDefault()
        feed.undo()
        setPaused(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (feed.loading) return <FeedSkeleton />
  return (
    <div className="market-layout">
      <aside className="market-sidebar">
        <span className="market-label">Explore</span>
        <h2>Near you</h2>
        <Link className="area-link" to="/shopper/setup"><MapPin size={18}/>{areaLabel(center) || 'Choose an area'} <ArrowUpRight size={16}/></Link>
        <label className="market-search"><Search size={17}/><input type="search" placeholder="Search this deck" aria-label="Search this deck" value={search} onChange={(e) => setSearch(e.target.value)}/></label>
        <div className="market-label">Distance</div>
        <div className="radii">{[2,5,10,null].map((km) => <button key={km ?? 'auto'} aria-pressed={prefs.radiusKm === km} onClick={() => chooseRadius(km)}>{km ? km + ' km' : 'Auto'}</button>)}</div>
        <Link className="area-link" to="/shopper/setup">Edit interests <ArrowUpRight size={16}/></Link>
        <button disabled={!feed.rejectedCount && feed.mode === 'fresh'} className="area-link" onClick={() => { dismissPrompt(); setSearch(''); if (feed.mode === 'fresh') feed.startReview(); else feed.exitReview() }}>
          <Undo2 size={18}/>{feed.mode === 'fresh' ? 'Passed · ' + feed.rejectedCount : 'Back to discover'}
        </button>
      </aside>
      <div className="deck-column">
      {/* Side overlays driven by drag progress */}
      {/* Light spilling in from the edges while dragging: red from the left, green from the right */}
      <div className="edge-light edge-light-nope pointer-events-none fixed inset-y-0 left-0 z-20 w-[26vw]" style={{ opacity: Math.min(1, Math.max(0, -drag) * 1.2) }} />
      <div className="edge-light edge-light-like pointer-events-none fixed inset-y-0 right-0 z-20 w-[30vw]" style={{ opacity: Math.min(1, Math.max(0, drag) * 1.2) }} />
      <LightSweep trigger={sweep} />
      {/* Ambient backdrop: the current product photo, blurred and full-bleed */}
      {top?.imageUrls[0] && (
        <div key={top.id} className="ambient pointer-events-none fixed inset-0 z-0" style={{ backgroundImage: `url(${top.imageUrls[0]})` }} aria-hidden="true" />
      )}

      {feed.mode === 'review' && top && (
        <div className="relative z-10 mx-auto mt-2 flex w-full max-w-sm items-center justify-between gap-2 px-4 md:max-w-md">
          <p className="font-mono text-[12px] tracking-[0.053em] text-charcoal uppercase">Reviewing rejections · {feed.queue.length} left</p>
          <button type="button" onClick={feed.exitReview} className="min-h-8 text-[13px] font-bold text-link underline">Stop reviewing</button>
        </div>
      )}
      <div className="relative z-10 mx-auto w-full max-w-sm px-4 pt-2 md:max-w-md"><ErrorBanner message={error ?? feed.error} /></div>

      <h1 className="sr-only">Products near you</h1>
      <p className="sr-only">Use the Pass, Super swipe and Like buttons below the card, or the left, up and right arrow keys. Press Enter on the card to see its price and details.</p>
      <div
        className="deck-space relative z-10 mx-auto w-full"
        data-review={feed.mode === 'review' && !!top}
      >
        <div className="relative h-full w-full">
          <AnimatePresence custom={lastDirection}>
            {visible.map((p, i) => (
              <SwipeCard key={p.id} product={p} index={i} isTop={i === 0} frame={i === 0 ? theme?.frame : 'none'} badge={i === 0 ? theme?.badge : null} onSwipe={swipe} onDrag={i === 0 ? setDrag : undefined} />
            ))}
          </AnimatePresence>
          {!top && (
            <div className="absolute inset-0 flex items-center overflow-y-auto rounded-2xl border-2 border-dashed border-faded-gray bg-white">
              {search ? <EmptyState icon={<Search />} title="No matching cards" body="Try a different name or tag." action={<Button onClick={() => setSearch('')}>Clear search</Button>} /> : feed.nearbyCount === 0 && center ? (
                <EmptyState
                  icon={<Map size={28} strokeWidth={1.75} absoluteStrokeWidth />}
                  title="Nothing nearby yet"
                  body={`No sellers within ${feed.effectiveRadius ?? prefs.radiusKm ?? 50} km of ${areaLabel(center)}.`}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      {prefs.radiusKm && prefs.radiusKm < 50 && <Button onClick={() => chooseRadius(null)}>Widen radius</Button>}
                      <Button variant="secondary" onClick={() => navigate('/shopper/setup')}>Change area</Button>
                    </div>
                  }
                />
              ) : (
                <EmptyState
                  icon={<Map size={28} strokeWidth={1.75} absoluteStrokeWidth />}
                  title={feed.mode === 'review' ? "That's all your rejections" : "You've seen everything nearby"}
                  body={
                    feed.mode === 'review'
                      ? 'New products show up here as sellers add them. You can also look in another area.'
                      : feed.rejectedCount > 0
                        ? `Give the ${feed.rejectedCount} product${feed.rejectedCount === 1 ? '' : 's'} you passed on another look, or try another area.`
                        : 'Try another area, or come back later for new products.'
                  }
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      {feed.mode === 'fresh' && feed.rejectedCount > 0 && <Button onClick={feed.startReview}>Review rejections ({feed.rejectedCount})</Button>}
                      {feed.mode === 'review' && <Button onClick={feed.exitReview}>Done reviewing</Button>}
                      {prefs.radiusKm && prefs.radiusKm < 50 && <Button variant="secondary" onClick={() => chooseRadius(null)}>Widen radius</Button>}
                      <Button variant="secondary" onClick={() => navigate('/shopper/setup')}>Change area</Button>
                    </div>
                  }
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Buttons for everything the drag does: nobody has to swipe to shop. */}
      {top && (
        <div className="deck-actions relative z-10 mx-auto flex items-center justify-center gap-5" role="group" aria-label={`Actions for ${top.title}`}>
          <button type="button" onClick={() => swipe('left')} disabled={busy} className="action-btn action-btn-sm text-nope" aria-label={`Pass on ${top.title}`}>
            <X size={26} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
          </button>
          <button type="button" onClick={() => void superSwipe(top)} disabled={busy} className="action-btn action-btn-sm text-super" aria-label={`Super swipe ${top.title}: reserve it and chat now`}>
            <HeartPlus size={26} strokeWidth={2.25} absoluteStrokeWidth />
          </button>
          <button type="button" onClick={() => swipe('right')} disabled={busy} className="action-btn text-swipe" aria-label={top.superOnly ? `Like ${top.title} (super swipes only)` : `Like ${top.title}`}>
            <Heart size={30} strokeWidth={2.25} absoluteStrokeWidth fill="currentColor" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="deck-feedback" aria-live="polite">
        {promptId && <div key={promptId} className="deck-prompt" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          {upgrade ? <button onClick={() => void superSwipe(upgrade)} aria-label={`Use 1 super swipe on ${upgrade.title}`}>
            <HeartPlus size={18}/>{upgrade.superOnly ? 'Reserve' : 'Upgrade'} · 1 super
          </button> : feed.lastPassed ? <button onClick={() => { feed.undo(); dismissPrompt() }} aria-label={`Undo pass on ${feed.lastPassed.title}`}><Undo2 size={18}/> Undo pass</button>
            : outcome?.outcome.kind === 'matched' ? <Link to={`/bag/chat/${outcome.outcome.matchId}`}>{outcome.type === 'super' ? 'Reserved' : 'Matched'} · Chat <ArrowUpRight size={16}/></Link>
            : <Link to="/bag"><Heart size={16}/> Like sent</Link>}
          <button aria-label="Dismiss" onClick={dismissPrompt}><X size={15}/></button>
        </div>}
      </div>
      </div>
      <aside className="market-context">
        {top && <>
          <span className="market-label">From the shop</span>
          <Link className="shop-jump" to={`/shop/${top.shopId}`}><Store/><strong>{top.shopName}</strong><ArrowUpRight size={18}/></Link>
          <p>{shop?.id === top.shopId ? shop.description : top.area}</p>
          <Link to={`/product/${top.id}`} className="area-link">Product details <ArrowUpRight size={16}/></Link>
        </>}
        {filtered.length > 1 && <><div className="market-label">Up next</div>
        {filtered.slice(1,4).map((p) => <Link className="up-next" key={p.id} to={`/product/${p.id}`}>
          <ProductImage src={p.imageUrls[0]} alt="" className="h-16 w-14 rounded-lg"/>
          <span><strong>{p.title}</strong><small>{priceRange(p)}</small>{Number.isFinite(p.distanceKm) && <small>{formatDistance(p.distanceKm)}</small>}</span>
        </Link>)}</>}
      </aside>

      {/* Out of swipes / super-only overlay */}
      <AnimatePresence>
        {exhausted && profile && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 flex items-end justify-center bg-canvas/90 p-5 pb-[calc(6rem+var(--safe-bottom))] backdrop-blur-sm md:items-center">
            <div ref={exhaustedRef} role="dialog" aria-modal="true" aria-labelledby={exhaustedTitle} tabIndex={-1} className="w-full max-w-sm rounded-2xl border-2 border-teal bg-white p-5">
              {exhausted === 'super' ? (
                <>
                  <p className="label">Super swipe only</p>
                  <h2 id={exhaustedTitle} className="mt-1 text-[29px] leading-none">{top?.title ?? 'This product'} only takes super swipes.</h2>
                  <p className="mt-2 text-[14px] text-pencil-gray">You have no super swipes left. Buy some, or pass on this one.</p>
                  <div className="mt-4 flex flex-col gap-2">
                    <Button onClick={() => { setExhausted(null); setBuyOpen('superSwipes') }}><HeartPlus {...ICON} size={16} /> Buy super swipes</Button>
                    <Button variant="secondary" onClick={() => { setExhausted(null); if (top) swipe('left') }}>Pass on this one</Button>
                    <button type="button" onClick={() => setExhausted(null)} className="min-h-11 py-2 text-[13px] font-bold text-pencil-gray uppercase">Back to the product</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="label">Swipes are over</p>
                  <h2 id={exhaustedTitle} className="mt-1 text-[29px] leading-none">No swipes left today.</h2>
                  <p className="mt-2 text-[14px] text-pencil-gray">You get 5 free swipes every day. Use a super swipe or buy more now.</p>
                  <div className="mt-4 flex flex-col gap-2">
                    {profile.superSwipes > 0 && top && (
                      <Button onClick={() => { setExhausted(null); void superSwipe(top) }}><HeartPlus {...ICON} size={16} /> Use a super swipe ({profile.superSwipes})</Button>
                    )}
                    <Button variant={profile.superSwipes > 0 ? 'secondary' : 'primary'} onClick={() => { setExhausted(null); setBuyOpen('swipes') }}>Buy swipes</Button>
                    {isWeb() && APK_URL && !profile.appBonusGranted && (
                      <a href={APK_URL} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl border-2 border-faded-gray px-4 py-3 text-[13px] font-bold text-charcoal uppercase bg-white">
                        <Download {...ICON} size={16} aria-hidden="true" /> Get the Android app · 2 free super swipes
                      </a>
                    )}
                    <button type="button" onClick={() => setExhausted(null)} className="min-h-11 py-2 text-[13px] font-bold text-pencil-gray uppercase">Close · keep browsing</button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{buyOpen && profile && <BuySwipesSheet kind={buyOpen} onClose={() => setBuyOpen(null)} />}</AnimatePresence>
      <LoginSheet
        open={loginOpen && !profile}
        onClose={() => setLoginOpen(false)}
        onDone={() => setLoginOpen(false)}
        title="Log in to review your likes"
        body="Review saved likes in your Bag. Only sent likes cost a swipe."
        then="send like"
      />
    </div>
  )
}

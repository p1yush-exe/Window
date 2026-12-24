import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { cx } from '@/components/ui'
import { Compass, Store, ArrowLeftRight, Heart, HeartPlus, ICON, ShoppingBag, User } from '@/components/icons'
import { useAuth } from '@/features/auth/AuthProvider'
import { LoginSheet } from '@/features/auth/LoginSheet'
import { GuardianBanner } from '@/features/auth/GuardianBanner'
import { BuySwipesSheet } from '@/features/economy/BuySwipesSheet'
import { grantAppBonus, grantDailySwipes, listenMatches } from '@/lib/db'
import { setMode } from '@/lib/mode'
import { isApp, isWeb } from '@/lib/platform'
import { todayKey } from '@/lib/types'

/**
 * Shopper chrome lives in four corner notches; the middle is for cards.
 * Top-left: swipe + super-swipe counters (open the swipe shop). Top-right: swap to seller.
 * Bottom-left: liked & chats. Bottom-right: profile.
 */
export function ShopperShell() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [buyOpen, setBuyOpen] = useState<'swipes' | 'superSwipes' | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!profile) return
    if (profile.lastDailyGrant !== todayKey()) void grantDailySwipes(profile).catch(() => undefined)
    if (isApp() && !profile.appBonusGranted) void grantAppBonus(profile).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid, profile?.lastDailyGrant, profile?.appBonusGranted])

  useEffect(() => {
    if (!profile) return
    return listenMatches(profile.uid, 'buyer', (ms) => setUnread(ms.filter((m) => (m.unread?.[profile.uid] ?? 0) > 0).length))
  }, [profile])

  function switchToSeller() {
    if (isWeb() && import.meta.env.MODE !== 'preview') return navigate('/vendor/download')
    if (!profile) return setLoginOpen(true)
    if (profile.hasShop) {
      setMode('vendor')
      navigate('/vendor/home')
    } else navigate('/vendor')
  }

  const swipes = profile?.swipes ?? 0
  const supers = profile?.superSwipes ?? 0
  const empty = Boolean(profile) && swipes === 0
  const onFeed = location.pathname === '/feed'
  const onBag = location.pathname.startsWith('/bag')
  const onMe = location.pathname.startsWith('/me')

  return (
    <div className="shopper-shell relative flex min-h-dvh flex-col bg-canvas">
      <header className="shopper-nav">
        <NavLink to="/feed" className="setup-sign" aria-label="Window home">WINDOW</NavLink>
        <nav aria-label="Shopper">
          <NavLink to="/feed"><Compass/> Discover</NavLink>
          <NavLink to="/bag"><ShoppingBag/> Bag {unread > 0 && <b>{unread}</b>}</NavLink>
          <NavLink to="/me"><User/> Profile</NavLink>
        </nav>
        <NavLink className="go-sell" to="/vendor/download"><Store/> Sell on Window</NavLink>
      </header>
      <a href="#main" className="skip-link">Skip to content</a>
      {/* Top-left notch: counters */}
      <motion.div className={cx('notch notch-tl origin-top-left', empty && onFeed && 'is-active')} animate={{ scale: empty && onFeed ? 1.12 : 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
        <button type="button" onClick={() => (profile ? setBuyOpen('swipes') : setLoginOpen(true))} className="notch-btn" aria-label={profile ? `${swipes} swipes left. Buy swipes` : 'Swipes. Log in to see your balance'}>
          <Heart {...ICON} size={36} fill="currentColor" aria-hidden="true" className={empty && onFeed ? 'text-white' : 'text-swipe'} />
          {profile ? swipes : '—'}
        </button>
        <span className="notch-sep" aria-hidden="true" />
        <button type="button" onClick={() => (profile ? setBuyOpen('superSwipes') : setLoginOpen(true))} className="notch-btn" aria-label={profile ? `${supers} super swipes left. Buy super swipes` : 'Super swipes. Log in to see your balance'}>
          <HeartPlus {...ICON} size={36} fill="currentColor" className={empty && onFeed ? 'text-white' : 'text-super'} />
          {profile ? supers : '—'}
        </button>
      </motion.div>

      {/* Top-right notch: swap account type */}
      <button type="button" onClick={switchToSeller} className="notch notch-tr notch-btn" aria-label="Switch to the seller side" title="Switch to seller">
        <ArrowLeftRight size={36} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
      </button>

      <main id="main" tabIndex={-1} className="mx-auto flex w-full max-w-5xl flex-1 flex-col pt-[calc(var(--safe-top)+64px)] pb-[calc(5rem+var(--safe-bottom))] outline-none">
        <GuardianBanner profile={profile} />
        <Outlet />
      </main>

      {/* Bottom-left notch: liked & chats (tap again to return to the feed) */}
      <NavLink to={onBag ? '/feed' : '/bag'} className={cx('notch notch-bl notch-btn relative', onBag && 'is-active')} aria-label={onBag ? 'Back to the feed' : `Your bag: liked products and chats${unread ? `, ${unread} unread` : ''}`}>
        <ShoppingBag size={36} strokeWidth={2.25} absoluteStrokeWidth />
        {unread > 0 && <span aria-hidden="true" className="absolute -top-2 right-2 rounded-lg bg-super px-1.5 text-[11px] font-bold text-white">{unread}</span>}
      </NavLink>
      {/* Bottom-right notch: profile (tap again to return to the feed) */}
      <NavLink to={onMe ? '/feed' : '/me'} className={cx('notch notch-br notch-btn', onMe && 'is-active')} aria-label={onMe ? 'Back to the feed' : 'Your profile'}>
        <User size={36} strokeWidth={2.25} absoluteStrokeWidth />
      </NavLink>

      <AnimatePresence>{buyOpen && profile && <BuySwipesSheet kind={buyOpen} onClose={() => setBuyOpen(null)} />}</AnimatePresence>
      <LoginSheet open={loginOpen} onClose={() => setLoginOpen(false)} onDone={() => setLoginOpen(false)} title="Log in" body="Create an account or log in to continue." />
    </div>
  )
}

import {
  collection,
  deleteDoc,
  doc,
  endAt,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  startAt,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from './firebase'
import { areaLabel, geohashBounds, geohashOf, type LatLng } from './geo'
import {
  DAILY_SWIPES,
  UPLOADS_PER_TOKEN,
  matchIdFor,
  newProductCode,
  reviewIdFor,
  todayKey,
  type AppNotification,
  type Availability,
  type Like,
  type LikeType,
  type Match,
  type Message,
  type PaymentMode,
  type Product,
  type AgeGroup,
  type PurchaseItem,
  type ReportReason,
  type ReportTarget,
  reportIdFor,
  type Review,
  type Role,
  type Shop,
  type ShopTheme,
  type StoreLocation,
  type SupportMessage,
  type SupportTicket,
  type TicketCategory,
  type UserProfile,
  type Vendor,
} from './types'

// ---------- generic helpers ----------

function fromSnap<T>(snap: DocumentSnapshot<DocumentData>): T | null {
  if (!snap.exists()) return null
  return { id: snap.id, ...(snap.data({ serverTimestamps: 'estimate' }) as object) } as T
}

function fromQuerySnap<T>(snap: QueryDocumentSnapshot<DocumentData>): T {
  return { id: snap.id, ...(snap.data({ serverTimestamps: 'estimate' }) as object) } as T
}

function profileFrom(snap: DocumentSnapshot<DocumentData>): UserProfile | null {
  if (!snap.exists()) return null
  const d = snap.data() as Partial<UserProfile>
  return {
    uid: snap.id,
    role: d.role ?? 'buyer',
    displayName: d.displayName ?? '',
    username: d.username,
    phone: d.phone,
    email: d.email,
    avatarUrl: d.avatarUrl ?? null,
    location: d.location ?? null,
    interests: d.interests ?? [],
    swipes: d.swipes ?? 0,
    superSwipes: d.superSwipes ?? 0,
    lastDailyGrant: d.lastDailyGrant ?? null,
    appBonusGranted: d.appBonusGranted ?? false,
    hasShop: d.hasShop ?? false,
    ageGroup: d.ageGroup,
    guardianStatus: d.guardianStatus,
    guardianEmail: d.guardianEmail,
    consent: d.consent ?? null,
    createdAt: d.createdAt ?? null,
  }
}

// ---------- refs ----------

export const refs = {
  user: (uid: string) => doc(db, 'users', uid),
  swipes: (uid: string) => collection(db, 'users', uid, 'swipes'),
  swipe: (uid: string, productId: string) => doc(db, 'users', uid, 'swipes', productId),
  notifications: (uid: string) => collection(db, 'users', uid, 'notifications'),
  notification: (uid: string, id: string) => doc(db, 'users', uid, 'notifications', id),
  vendor: (id: string) => doc(db, 'vendors', id),
  shops: () => collection(db, 'shops'),
  shop: (id: string) => doc(db, 'shops', id),
  products: () => collection(db, 'products'),
  product: (id: string) => doc(db, 'products', id),
  likes: () => collection(db, 'likes'),
  like: (id: string) => doc(db, 'likes', id),
  matches: () => collection(db, 'matches'),
  match: (id: string) => doc(db, 'matches', id),
  messages: (matchId: string) => collection(db, 'matches', matchId, 'messages'),
  reviews: () => collection(db, 'reviews'),
  review: (id: string) => doc(db, 'reviews', id),
  purchases: () => collection(db, 'purchases'),
  refund: (likeId: string) => doc(db, 'refunds', likeId),
  tickets: () => collection(db, 'supportTickets'),
  ticket: (id: string) => doc(db, 'supportTickets', id),
  ticketMessages: (id: string) => collection(db, 'supportTickets', id, 'messages'),
}

// ---------- users ----------

export function listenProfile(uid: string, cb: (p: UserProfile | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(refs.user(uid), (snap) => cb(profileFrom(snap)), (e) => onError?.(e))
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  return profileFrom(await getDoc(refs.user(uid)))
}

export async function createProfile(
  uid: string,
  role: Role,
  displayName: string,
  extras: {
    avatarUrl?: string | null
    location?: StoreLocation | null
    interests?: string[]
    email?: string | null
    phone?: string | null
    consent?: UserProfile['consent']
    ageGroup?: AgeGroup
    guardianEmail?: string | null
  } = {},
) {
  if (!extras.consent || !['adult', 'teen'].includes(extras.ageGroup ?? '')) throw new Error('Confirm your age group and accept the policies first.')
  const teen = extras.ageGroup === 'teen'
  await setDoc(refs.user(uid), {
    role,
    displayName,
    username: displayName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || `user${uid.slice(0, 5).toLowerCase()}`,
    email: extras.email ?? null,
    phone: extras.phone ?? null,
    avatarUrl: extras.avatarUrl ?? null,
    location: extras.location ?? null,
    interests: (extras.interests ?? []).slice(0, 3),
    swipes: DAILY_SWIPES,
    superSwipes: 0,
    lastDailyGrant: todayKey(),
    appBonusGranted: false,
    hasShop: false,
    consent: extras.consent ?? null,
    ageGroup: teen ? 'teen' : 'adult',
    guardianEmail: teen ? (extras.guardianEmail ?? '').trim().toLowerCase() : null,
    guardianStatus: teen ? 'pending' : 'not_needed',
    createdAt: serverTimestamp(),
  })
}

/** Callable Cloud Function with typed input and output. */
function call<I, O>(name: string) {
  const fn = httpsCallable<I, O>(functions, name)
  return async (data: I): Promise<O> => {
    try {
      return (await fn(data)).data
    } catch (e) {
      // Surface the server's message ("No swipes left.") rather than the error code.
      throw new Error(e instanceof Error && e.message ? e.message : 'Something went wrong')
    }
  }
}

export async function updateProfile(
  uid: string,
  data: Partial<Pick<UserProfile, 'displayName' | 'username' | 'phone' | 'email' | 'avatarUrl' | 'location' | 'interests' | 'hasShop' | 'consent'>>,
) {
  await updateDoc(refs.user(uid), data)
}

/** Grants the daily swipes once per calendar day (server side). Returns true when something was granted. */
export async function grantDailySwipes(_profile?: UserProfile): Promise<boolean> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (await call<{ timeZone: string }, { granted: boolean }>('claimDailySwipes')({ timeZone })).granted
}

/** Backfills fields on profiles created before the swipe economy existed. */
export async function ensureProfileDefaults(uid: string): Promise<boolean> {
  const snap = await getDoc(refs.user(uid))
  if (!snap.exists()) return false
  const d = snap.data() as Record<string, unknown>
  const patch: Record<string, unknown> = {}
  // Balances are backfilled by the claimDailySwipes function; clients cannot write them.
  if (typeof d.hasShop !== 'boolean') patch.hasShop = d.role === 'vendor'
  if (!Array.isArray(d.interests)) patch.interests = []
  if (Object.keys(patch).length === 0) return false
  await updateDoc(refs.user(uid), patch)
  return true
}

/** First login inside the Android app gives 2 super swipes, once per account (server side). */
export async function grantAppBonus(_profile?: UserProfile): Promise<boolean> {
  return (await call<Record<string, never>, { granted: boolean }>('claimAppBonus')({})).granted
}

export interface OrderInfo {
  orderId: string
  keyId?: string
  amount: number
  amountPaise?: number
  currency?: string
  description: string
  simulated?: boolean
}

/** Step 1 of a purchase: the server prices the item and opens a Razorpay order. */
export const createOrder = (item: PurchaseItem) => call<{ item: PurchaseItem }, OrderInfo>('createOrder')({ item })

/** Step 2: the server checks the payment with Razorpay, then credits the purchase exactly once. */
export const verifyPayment = (data: { orderId: string; paymentId?: string; signature?: string }) =>
  call<typeof data, { credited: boolean; already: boolean }>('verifyPayment')(data)

/** Ask for the parent/guardian confirmation email again. */
export const resendGuardianEmail = () => call<Record<string, never>, { sent: boolean }>('resendGuardianEmail')({})

// ---------- vendors (owner profiles) ----------

export const requestSellerCode = (phone: string) =>
  call<{ phone: string }, { sent: boolean }>('requestSellerCode')({ phone })

export const verifySeller = (phone: string, code: string, ownerName: string) =>
  call<{ phone: string; code: string; ownerName: string }, { verified: boolean }>('verifySeller')({ phone, code, ownerName })

export async function updateVendor(uid: string, data: Partial<Pick<Vendor, 'ownerName' | 'paymentIds' | 'primaryShopId'>>) {
  await updateDoc(refs.vendor(uid), data)
}

export async function getVendor(id: string): Promise<Vendor | null> {
  return fromSnap<Vendor>(await getDoc(refs.vendor(id)))
}

export function listenVendor(id: string, cb: (v: Vendor | null) => void): Unsubscribe {
  return onSnapshot(refs.vendor(id), (snap) => cb(fromSnap<Vendor>(snap)))
}

export const uploadsLeft = (v: Vendor) => v.uploadsRemaining + v.tokens * UPLOADS_PER_TOKEN

// ---------- shops ----------

export type ShopInput = Omit<Shop, 'id' | 'ownerUid' | 'createdAt' | 'autoMatchUntil' | 'theme' | 'decorations'> &
  Partial<Pick<Shop, 'theme' | 'decorations' | 'autoMatchUntil'>>

export const emptyShopInput = (): ShopInput => ({
  name: '',
  description: '',
  tags: [],
  website: null,
  storefrontUrl: null,
  logoUrl: null,
  location: null,
  autoMessage: '',
})

export async function createShop(ownerUid: string, input: ShopInput): Promise<string> {
  const ref = doc(refs.shops())
  await setDoc(ref, {
    ...input,
    tags: input.tags.slice(0, 3),
    theme: input.theme ?? { frame: 'none', badge: null },
    decorations: input.decorations ?? [],
    autoMatchUntil: input.autoMatchUntil ?? null,
    ownerUid,
    createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateShop(shopId: string, data: Partial<ShopInput> & { theme?: ShopTheme }) {
  await updateDoc(refs.shop(shopId), data)
}

export async function getShop(id: string): Promise<Shop | null> {
  return fromSnap<Shop>(await getDoc(refs.shop(id)))
}

export function listenShop(id: string, cb: (s: Shop | null) => void): Unsubscribe {
  return onSnapshot(refs.shop(id), (snap) => cb(fromSnap<Shop>(snap)))
}

export function listenOwnerShops(ownerUid: string, cb: (s: Shop[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.shops(), where('ownerUid', '==', ownerUid), orderBy('createdAt', 'asc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Shop>(d))), (e) => onError?.(e))
}

export async function getOwnerShops(ownerUid: string): Promise<Shop[]> {
  const snap = await getDocs(query(refs.shops(), where('ownerUid', '==', ownerUid), orderBy('createdAt', 'asc')))
  return snap.docs.map((d) => fromQuerySnap<Shop>(d))
}

export const autoMatchActive = (shop: Pick<Shop, 'autoMatchUntil'> | null | undefined) =>
  Boolean(shop?.autoMatchUntil && shop.autoMatchUntil.toMillis() > Date.now())

// ---------- products ----------

export interface ProductInput {
  origin: string
  saleTerms: string
  sellerCare: string
  title: string
  description: string
  tags: string[]
  priceMin: number | null
  priceMax: number | null
  currency: string
  imageUrls: string[]
  availability: Availability
  paymentModes: PaymentMode[]
  superOnly: boolean
}

/** Location + tags every product carries so the feed can filter by area and interests. */
export function shopGeoFields(shop: Pick<Shop, 'id' | 'location' | 'tags' | 'name'>) {
  const loc = shop.location
  return {
    shopId: shop.id,
    shopName: shop.name,
    lat: loc?.lat ?? null,
    lng: loc?.lng ?? null,
    geohash: loc ? geohashOf(loc) : null,
    area: loc ? areaLabel(loc) : null,
    vendorTags: (shop.tags ?? []).slice(0, 3),
  }
}

/** Creates the product and spends an upload (or a token when the current batch is used up). */
export async function createProduct(vendor: Vendor, shop: Shop, input: ProductInput): Promise<{ id: string; productCode: string }> {
  if (uploadsLeft(vendor) <= 0) throw new Error('No uploads left. Buy upload tokens in Shop management.')
  const productCode = newProductCode()
  const ref = doc(refs.products())
  const batch = writeBatch(db)
  batch.set(ref, {
    ...input,
    tags: input.tags.slice(0, 3),
    category: input.tags[0] ?? 'other',
    price: input.priceMin,
    productCode,
    moderation: 'published',
    reserved: false,
    vendorId: vendor.id,
    vendorName: vendor.ownerName,
    ...shopGeoFields(shop),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  if (vendor.uploadsRemaining > 0) batch.update(refs.vendor(vendor.id), { lastProductId: ref.id, uploadsRemaining: increment(-1) })
  else batch.update(refs.vendor(vendor.id), { lastProductId: ref.id, tokens: increment(-1), uploadsRemaining: UPLOADS_PER_TOKEN - 1 })
  await batch.commit()
  return { id: ref.id, productCode }
}

export async function updateProduct(productId: string, input: Partial<ProductInput>) {
  const patch: Record<string, unknown> = { ...input, updatedAt: serverTimestamp() }
  if (input.tags) {
    patch.tags = input.tags.slice(0, 3)
    patch.category = input.tags[0] ?? 'other'
  }
  if ('priceMin' in input) patch.price = input.priceMin ?? null
  await updateDoc(refs.product(productId), patch)
}

/** Seller puts a claimed product back on the market. */
export const releaseClaim = (likeId: string) => call<{ likeId: string }, { released: boolean }>('releaseClaim')({ likeId })

export async function deleteProduct(productId: string) {
  await deleteDoc(refs.product(productId))
}

export async function getProduct(id: string): Promise<Product | null> {
  return fromSnap<Product>(await getDoc(refs.product(id)))
}

export function listenProduct(id: string, cb: (p: Product | null) => void): Unsubscribe {
  return onSnapshot(refs.product(id), (snap) => cb(fromSnap<Product>(snap)), () => cb(null))
}

export function listenVendorProducts(vendorId: string, cb: (p: Product[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.products(), where('vendorId', '==', vendorId), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Product>(d))), (e) => onError?.(e))
}

export function listenShopProducts(shopId: string, cb: (p: Product[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.products(), where('moderation', '==', 'published'), where('shopId', '==', shopId), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Product>(d))), (e) => onError?.(e))
}

/** After a shop edits name, tags or location, push the copies down to its products. */
export async function syncShopToProducts(shop: Shop): Promise<number> {
  const snap = await getDocs(query(refs.products(), where('vendorId', '==', shop.ownerUid), where('shopId', '==', shop.id)))
  if (snap.empty) return 0
  const fields = shopGeoFields(shop)
  const batch = writeBatch(db)
  for (const d of snap.docs) batch.update(d.ref, fields)
  await batch.commit()
  return snap.size
}

export const FEED_PAGE = 20

/** Newest-first page of in-stock products, no location filter (fallback when no area is set). */
export async function fetchFeedPage(cursor: QueryDocumentSnapshot<DocumentData> | null) {
  const base = [where('moderation', '==', 'published'), where('availability', 'in', ['in_stock', 'low']), orderBy('createdAt', 'desc'), limit(FEED_PAGE)] as const
  const q = cursor ? query(refs.products(), ...base, startAfter(cursor)) : query(refs.products(), ...base)
  const snap = await getDocs(q)
  return {
    products: snap.docs.map((d) => fromQuerySnap<Product>(d)),
    cursor: snap.docs.length ? snap.docs[snap.docs.length - 1]! : null,
    done: snap.docs.length < FEED_PAGE,
  }
}

const LOCAL_PAGE = 80

/** Every product whose geohash falls inside the bounding cells for the radius (over-covers; filter by distance). */
export async function fetchLocalProducts(center: LatLng, radiusKm: number): Promise<Product[]> {
  const bounds = geohashBounds(center, radiusKm)
  const snaps = await Promise.all(
    bounds.map(([start, end]) => getDocs(query(refs.products(), where('moderation', '==', 'published'), orderBy('geohash'), startAt(start), endAt(end), limit(LOCAL_PAGE)))),
  )
  const out = new Map<string, Product>()
  for (const snap of snaps) for (const d of snap.docs) out.set(d.id, fromQuerySnap<Product>(d))
  return [...out.values()]
}

// ---------- swipes, likes & matches ----------

export type SwipeStatus = 'accepted' | 'rejected' | 'queued'
export interface SwipeRow {
  status: SwipeStatus
  type: LikeType | null
  at: number
}

/**
 * The swipe table for one user or guest session: product id → accepted / rejected / queued.
 * Rows for removed or taken-down products are deleted by the server (cascade).
 */
export async function loadSwipeRows(uid: string): Promise<Map<string, SwipeRow>> {
  const snap = await getDocs(refs.swipes(uid))
  const rows = new Map<string, SwipeRow>()
  for (const d of snap.docs) {
    const v = d.data() as { status?: SwipeStatus; direction?: string; type?: LikeType; clientTs?: number }
    rows.set(d.id, { status: v.status ?? (v.direction === 'left' ? 'rejected' : 'accepted'), type: v.type ?? null, at: v.clientTs ?? 0 })
  }
  return rows
}

export async function loadSwipedIds(uid: string): Promise<Set<string>> {
  return new Set((await loadSwipeRows(uid)).keys())
}

const swipeTags = (p: Pick<Product, 'tags' | 'vendorTags'>) => [...(p.tags ?? []), ...(p.vendorTags ?? [])].slice(0, 6)

/** Left swipe: hidden until the shopper reviews rejections. Free; works for guest sessions too. */
export async function recordPass(uid: string, product: Pick<Product, 'id' | 'tags' | 'vendorTags'>) {
  await setDoc(refs.swipe(uid, product.id), { productId: product.id, status: 'rejected', direction: 'left', type: null, tags: swipeTags(product), clientTs: Date.now(), createdAt: serverTimestamp() })
}

/** Undo a left swipe: the row goes, and the product can be shown again. */
export async function undoPass(uid: string, productId: string) {
  await deleteDoc(refs.swipe(uid, productId))
}

/** A guest's like, kept with their guest session until they sign in. */
export async function queueGuestLike(guestUid: string, product: Pick<Product, 'id' | 'tags' | 'vendorTags'>, type: LikeType) {
  await setDoc(refs.swipe(guestUid, product.id), { productId: product.id, status: 'queued', direction: 'right', type, tags: swipeTags(product), clientTs: Date.now(), createdAt: serverTimestamp() })
}

/** Moves a guest session's swipes into the signed-in account (the server verifies the guest JWT). */
export const claimGuestSession = (guestToken: string) => call<{ guestToken: string }, { moved: number }>('claimGuestSession')({ guestToken })

export type PendingChoice = { productId: string; type: LikeType }

export function listenQueuedLikes(uid: string, cb: (items: PendingChoice[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(query(refs.swipes(uid), where('status', '==', 'queued')), (snap) => {
    cb(snap.docs.map((d) => ({ productId: d.id, type: d.data().type === 'super' ? 'super' : 'swipe' })))
  }, onError)
}

function matchData(buyer: UserProfile, product: Product, type: LikeType, shop: Shop | null, clientTs: number) {
  return {
    buyerUid: buyer.uid,
    buyerName: buyer.displayName,
    vendorId: product.vendorId,
    vendorName: product.vendorName,
    shopId: product.shopId,
    shopName: product.shopName,
    productId: product.id,
    productTitle: product.title,
    productImage: product.imageUrls[0] ?? null,
    productAvailability: product.availability,
    likeType: type,
    autoMessage: shop?.autoMessage?.trim() ? shop.autoMessage.trim() : null,
    createdAt: serverTimestamp(),
    swipeClientTs: clientTs,
    lastMessageAt: serverTimestamp(),
    lastMessageText: shop?.autoMessage?.trim() ? shop.autoMessage.trim().slice(0, 120) : '',
    lastMessageSender: shop?.autoMessage?.trim() ? product.vendorId : null,
    unread: { [buyer.uid]: shop?.autoMessage?.trim() ? 1 : 0, [product.vendorId]: 0 },
  }
}

export type LikeOutcome = { kind: 'matched'; matchId: string } | { kind: 'pending'; likeId: string }

/**
 * Right swipe or super swipe. The server spends the balance and writes the like, plus the
 * match for super swipes or auto-matching shops, in one transaction.
 */
export async function recordLike(buyer: UserProfile, product: Product, type: LikeType): Promise<LikeOutcome> {
  if (type === 'swipe' && product.superOnly) throw new Error('This product only accepts super swipes.')
  if (type === 'swipe' && buyer.swipes <= 0) throw new Error('No swipes left.')
  if (type === 'super' && buyer.superSwipes <= 0) throw new Error('No super swipes left.')
  return call<{ productId: string; type: LikeType }, LikeOutcome>('swipe')({ productId: product.id, type })
}

/** A pending like becomes a super swipe: the match opens now and the regular swipe comes back. */
export async function upgradeLikeToSuper(buyer: UserProfile, product: Product): Promise<LikeOutcome> {
  if (buyer.superSwipes <= 0) throw new Error('No super swipes left.')
  return call<{ productId: string }, LikeOutcome>('upgradeToSuper')({ productId: product.id })
}

/**
 * Vendor accepts a pending like: the match (and chat) is created.
 * Uses only the name stored on the like; sellers cannot read shoppers' profiles.
 */
export async function acceptLike(like: Like, vendor: Vendor): Promise<string> {
  const [product, shop] = await Promise.all([getProduct(like.productId), getShop(like.shopId)])
  if (!product) throw new Error('Product no longer exists')
  const buyerProfile: UserProfile = { uid: like.buyerUid, role: 'buyer', displayName: like.buyerName, avatarUrl: null, swipes: 0, superSwipes: 0, lastDailyGrant: null, appBonusGranted: false, hasShop: false, createdAt: null }
  const batch = writeBatch(db)
  batch.update(refs.like(like.id), { status: 'accepted', decidedAt: serverTimestamp() })
  batch.set(refs.match(like.id), { ...matchData(buyerProfile, product, like.type, shop, Date.now()), vendorName: vendor.ownerName })
  batch.set(doc(refs.notifications(like.buyerUid)), {
    type: 'match',
    matchId: like.id,
    productId: like.productId,
    title: like.productTitle,
    body: `${shop?.name ?? vendor.ownerName} accepted your like on ${like.productTitle}. Say hi!`,
    read: false,
    createdAt: serverTimestamp(),
    sentAt: Date.now(),
  })
  await batch.commit()
  return like.id
}

/** Seller gives a super swipe back (refund policy). Runs on the server; once per super swipe. */
export async function refundSuperSwipe(like: Like, _product: Product | null | undefined, reason: string) {
  if (like.type !== 'super' || like.status !== 'accepted') throw new Error('Only accepted super swipes can be refunded.')
  if (like.refunded) throw new Error('This super swipe was already refunded.')
  await call<{ likeId: string; reason: string }, { refunded: boolean }>('refundSuperSwipe')({ likeId: like.id, reason })
}

export async function declineLike(like: Like) {
  await updateDoc(refs.like(like.id), { status: 'declined', decidedAt: serverTimestamp() })
}

export function listenBuyerLikes(uid: string, cb: (l: Like[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.likes(), where('buyerUid', '==', uid), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Like>(d))), (e) => onError?.(e))
}

export function listenVendorLikes(vendorId: string, cb: (l: Like[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.likes(), where('vendorId', '==', vendorId), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Like>(d))), (e) => onError?.(e))
}

export function listenMatches(uid: string, side: 'buyer' | 'vendor', cb: (m: Match[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const field = side === 'vendor' ? 'vendorId' : 'buyerUid'
  const q = query(refs.matches(), where(field, '==', uid), orderBy('lastMessageAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Match>(d))), (e) => onError?.(e))
}

export function listenMatch(id: string, cb: (m: Match | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(refs.match(id), (snap) => cb(fromSnap<Match>(snap)), (e) => onError?.(e))
}

export async function getMatch(id: string): Promise<Match | null> {
  return fromSnap<Match>(await getDoc(refs.match(id)))
}

// ---------- messages ----------

export function listenMessages(matchId: string, cb: (m: Message[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.messages(matchId), orderBy('createdAt', 'asc'))
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => cb(snap.docs.map((d) => ({ ...fromQuerySnap<Message>(d), pending: d.metadata.hasPendingWrites }))),
    (e) => onError?.(e),
  )
}

export async function sendMessage(match: Match, senderUid: string, body: string) {
  const other = senderUid === match.buyerUid ? match.vendorId : match.buyerUid
  const clientTs = Date.now()
  const batch = writeBatch(db)
  batch.set(doc(refs.messages(match.id)), { senderUid, body, clientTs, createdAt: serverTimestamp() })
  batch.update(refs.match(match.id), {
    lastMessageAt: serverTimestamp(),
    lastMessageText: body.slice(0, 120),
    lastMessageSender: senderUid,
    [`unread.${other}`]: increment(1),
  })
  await batch.commit()
}

export async function markMatchRead(matchId: string, uid: string) {
  await updateDoc(refs.match(matchId), { [`unread.${uid}`]: 0 })
}

// ---------- availability fan-out ----------

export async function setAvailability(product: Product, availability: Availability): Promise<number> {
  await updateDoc(refs.product(product.id), { availability, updatedAt: serverTimestamp() })
  const q = query(refs.matches(), where('vendorId', '==', product.vendorId), where('productId', '==', product.id))
  const snap = await getDocs(q)
  if (snap.empty) return 0
  const label: Record<Availability, string> = { in_stock: 'is back in stock', low: 'is almost sold out', out_of_stock: 'is out of stock' }
  const batch = writeBatch(db)
  for (const d of snap.docs) {
    const m = fromQuerySnap<Match>(d)
    batch.update(refs.match(m.id), { productAvailability: availability })
    batch.set(doc(refs.notifications(m.buyerUid)), {
      type: 'availability',
      matchId: m.id,
      productId: product.id,
      title: product.title,
      body: `${product.title} from ${product.shopName || product.vendorName} ${label[availability]}.`,
      availability,
      read: false,
      createdAt: serverTimestamp(),
      sentAt: Date.now(),
    })
  }
  await batch.commit()
  return snap.size
}

// ---------- notifications ----------

export function listenNotifications(uid: string, cb: (n: AppNotification[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.notifications(uid), orderBy('createdAt', 'desc'), limit(50))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<AppNotification>(d))), (e) => onError?.(e))
}

export async function markNotificationRead(uid: string, id: string) {
  await updateDoc(refs.notification(uid, id), { read: true })
}

export async function markAllNotificationsRead(uid: string, ids: string[]) {
  if (!ids.length) return
  const batch = writeBatch(db)
  for (const id of ids) batch.update(refs.notification(uid, id), { read: true })
  await batch.commit()
}

// ---------- reviews ----------

export async function upsertReview(buyer: UserProfile, product: Pick<Product, 'id' | 'vendorId' | 'title'>, rating: number, body: string) {
  const id = reviewIdFor(buyer.uid, product.id)
  const existing = await getDoc(refs.review(id))
  if (existing.exists()) await updateDoc(refs.review(id), { rating, body })
  else
    await setDoc(refs.review(id), {
      buyerUid: buyer.uid,
      buyerName: buyer.displayName,
      vendorId: product.vendorId,
      productId: product.id,
      productTitle: product.title,
      rating,
      body,
      createdAt: serverTimestamp(),
    })
}

export async function getReview(buyerUid: string, productId: string): Promise<Review | null> {
  return fromSnap<Review>(await getDoc(refs.review(reviewIdFor(buyerUid, productId))))
}

export function listenReviews(by: { productId: string } | { vendorId: string }, cb: (r: Review[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q =
    'productId' in by
      ? query(refs.reviews(), where('productId', '==', by.productId), orderBy('createdAt', 'desc'))
      : query(refs.reviews(), where('vendorId', '==', by.vendorId), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<Review>(d))), (e) => onError?.(e))
}

export function ratingSummary(reviews: Review[]) {
  if (!reviews.length) return { avg: null as number | null, count: 0 }
  const sum = reviews.reduce((a, r) => a + r.rating, 0)
  return { avg: Math.round((sum / reviews.length) * 10) / 10, count: reviews.length }
}

const blockRef = (uid: string, other: string) => doc(db, 'users', uid, 'blocks', other)
export function watchBlock(uid: string, other: string, cb: (blocked: boolean) => void) {
  return onSnapshot(blockRef(uid, other), (snapshot) => cb(snapshot.exists()))
}
export function changeBlock(uid: string, other: string, block: boolean) {
  const ref = blockRef(uid, other)
  return block ? setDoc(ref, { createdAt: serverTimestamp() }) : deleteDoc(ref)
}

// ---------- support tickets ----------

export interface NewTicket {
  category: TicketCategory
  subject: string
  body: string
  relatedLikeId?: string | null
  relatedProductTitle?: string | null
}

/** Opens a support conversation with its first message. A Cloud Function alerts the support team. */
export async function createTicket(profile: UserProfile, t: NewTicket): Promise<string> {
  const ref = doc(refs.tickets())
  const batch = writeBatch(db)
  batch.set(ref, {
    uid: profile.uid,
    userName: profile.displayName,
    role: profile.role,
    category: t.category,
    subject: t.subject.trim().slice(0, 120),
    relatedLikeId: t.relatedLikeId ?? null,
    relatedProductTitle: t.relatedProductTitle ?? null,
    status: 'open',
    resolvedBy: null,
    disputed: false,
    aiConsent: false,
    assistantTyping: false,
    escalatedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessageAt: serverTimestamp(),
  })
  batch.set(doc(refs.ticketMessages(ref.id)), { sender: 'customer', body: t.body.trim().slice(0, 2000), clientTs: Date.now(), createdAt: serverTimestamp() })
  await batch.commit()
  return ref.id
}

export function listenMyTickets(uid: string, cb: (t: SupportTicket[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.tickets(), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(50))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => fromQuerySnap<SupportTicket>(d))), (e) => onError?.(e))
}

export function listenTicket(id: string, cb: (t: SupportTicket | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(refs.ticket(id), (snap) => cb(fromSnap<SupportTicket>(snap)), (e) => onError?.(e))
}

export function listenTicketMessages(id: string, cb: (m: SupportMessage[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(refs.ticketMessages(id), orderBy('createdAt', 'asc'))
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => cb(snap.docs.map((d) => ({ ...fromQuerySnap<SupportMessage>(d), pending: d.metadata.hasPendingWrites }))),
    (e) => onError?.(e),
  )
}

export async function sendTicketMessage(ticketId: string, body: string) {
  await setDoc(doc(refs.ticketMessages(ticketId)), { sender: 'customer', body: body.trim().slice(0, 2000), clientTs: Date.now(), createdAt: serverTimestamp() })
}

/** The customer says their issue is sorted. */
export async function resolveTicket(ticketId: string) {
  await updateDoc(refs.ticket(ticketId), { status: 'resolved', resolvedBy: 'customer', resolvedAt: serverTimestamp(), updatedAt: serverTimestamp() })
}

/** The assistant marked it resolved but it is not: reopen and send it to the team by email (Cloud Function). */
export async function disputeTicketResolution(ticketId: string) {
  await updateDoc(refs.ticket(ticketId), { status: 'escalated', disputed: true, disputedAt: serverTimestamp(), updatedAt: serverTimestamp() })
}

// ---------- reports ----------

/** One report per person per thing; the Window team is emailed and 3 reports hide a product. */
export async function createReport(reporterUid: string, target: { type: ReportTarget; id: string; label: string }, reason: ReportReason, details: string) {
  await setDoc(doc(db, 'reports', reportIdFor(reporterUid, target.type, target.id)), {
    reporterUid,
    targetType: target.type,
    targetId: target.id,
    targetLabel: target.label.slice(0, 120),
    reason,
    details: details.trim().slice(0, 1000),
    status: 'open',
    createdAt: serverTimestamp(),
  })
}

export { matchIdFor }

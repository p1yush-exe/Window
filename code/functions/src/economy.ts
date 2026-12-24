/**
 * Server-authoritative swipe economy and payments.
 *
 * Firestore rules no longer let any client change swipe, super-swipe or token balances,
 * create likes/matches with a cost, or record purchases. Everything that spends or credits
 * goes through these callables, in transactions:
 *
 *  - claimDailySwipes / claimAppBonus  grants, once per day / once per account
 *  - swipe / upgradeToSuper            spend a swipe or super swipe, create like (+ match)
 *  - refundSuperSwipe                  the seller gives a super swipe back (refund policy)
 *  - createOrder / verifyPayment       Razorpay order priced by the server, then the payment
 *                                      signature is checked and the payment fetched from
 *                                      Razorpay before anything is credited
 *  - razorpayWebhook                   same fulfilment, driven by Razorpay (covers closed apps)
 */
import { FieldValue, Timestamp, type DocumentData, type Transaction } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https'
import { APP_BONUS_SUPER, DAILY_SWIPES, priceFor, type PurchaseItem } from '../../src/lib/catalog.js'
import { validCheckoutSignature, validWebhookSignature } from './safety.js'
import { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, dayKey, db, isEmulator, requireUser, secretOr } from './common.js'

type LikeType = 'swipe' | 'super'

const likeIdFor = (buyerUid: string, productId: string) => `${buyerUid}_${productId}`
const str = (v: unknown, max = 200) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null)

function hasFullAccess(u: DocumentData) {
  return (u.ageGroup === 'adult' && u.guardianStatus === 'not_needed') || (u.ageGroup === 'teen' && u.guardianStatus === 'verified')
}

async function checkContact(tx: Transaction, buyer: string, seller: string) {
  const blocks = await tx.getAll(db.doc(`users/${buyer}/blocks/${seller}`), db.doc(`users/${seller}/blocks/${buyer}`))
  if (blocks.some((block) => block.exists)) throw new HttpsError('permission-denied', 'Contact is unavailable.')
}

function requireFullAccess(u: DocumentData | undefined) {
  if (!u) throw new HttpsError('failed-precondition', 'Finish creating your account first.')
  if (!hasFullAccess(u)) throw new HttpsError('permission-denied', 'Your parent or guardian needs to confirm your account first. Check their email for the link.')
}

const autoMatchOn = (shop: DocumentData | undefined) => {
  const until = shop?.autoMatchUntil
  return until instanceof Timestamp && until.toMillis() > Date.now()
}

function matchData(buyerUid: string, buyerName: string, productId: string, p: DocumentData, shop: DocumentData | undefined, type: LikeType, clientTs: number) {
  const auto = typeof shop?.autoMessage === 'string' ? shop.autoMessage.trim() : ''
  return {
    buyerUid,
    buyerName,
    vendorId: p.vendorId,
    vendorName: p.vendorName ?? '',
    shopId: p.shopId,
    shopName: p.shopName ?? '',
    productId,
    productTitle: p.title,
    productImage: p.imageUrls?.[0] ?? null,
    productAvailability: p.availability,
    likeType: type,
    autoMessage: auto || null,
    createdAt: FieldValue.serverTimestamp(),
    swipeClientTs: clientTs,
    lastMessageAt: FieldValue.serverTimestamp(),
    lastMessageText: auto.slice(0, 120),
    lastMessageSender: auto ? p.vendorId : null,
    unread: { [buyerUid]: auto ? 1 : 0, [p.vendorId]: 0 },
  }
}

function claim(tx: Transaction, productId: string, buyerName: string, p: DocumentData, likeId: string) {
  tx.update(db.doc(`products/${productId}`), { reserved: true, updatedAt: FieldValue.serverTimestamp() })
  tx.update(db.doc(`likes/${likeId}`), { reservationActive: true })
  tx.set(db.collection(`users/${p.vendorId}/notifications`).doc(), {
    type: 'superswipe',
    matchId: likeId,
    productId,
    title: p.title,
    body: `${buyerName} super swiped ${p.title}. It is reserved for them; the chat is open.`,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
    sentAt: Date.now(),
  })
}

// ---------- grants ----------

export const claimDailySwipes = onCall(async (req) => {
  const uid = requireUser(req)
  const today = dayKey(new Date(), 'Asia/Kolkata')
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`users/${uid}`)
    const snap = await tx.get(ref)
    if (!snap.exists) throw new HttpsError('failed-precondition', 'No profile yet.')
    const u = snap.data()!
    const patch: Record<string, unknown> = {}
    // Backfill profiles created before the economy existed.
    if (typeof u.superSwipes !== 'number') patch.superSwipes = 0
    if (typeof u.appBonusGranted !== 'boolean') patch.appBonusGranted = false
    const swipes = typeof u.swipes === 'number' ? u.swipes : 0
    const granted = u.lastDailyGrant !== today
    if (granted) {
      patch.swipes = swipes + DAILY_SWIPES
      patch.lastDailyGrant = today
    }
    if (Object.keys(patch).length) tx.update(ref, patch)
    return { granted }
  })
})

/**
 * First sign-in from the Android app adds two super swipes, once per account.
 * The server cannot prove the request came from the app without App Check; the cap of
 * once per account is what keeps it from being farmed.
 */
export const claimAppBonus = onCall(async (req) => {
  const uid = requireUser(req)
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`users/${uid}`)
    const snap = await tx.get(ref)
    const u = snap.data()
    if (!u || u.appBonusGranted === true) return { granted: false }
    tx.update(ref, { superSwipes: (typeof u.superSwipes === 'number' ? u.superSwipes : 0) + APP_BONUS_SUPER, appBonusGranted: true })
    return { granted: true }
  })
})

// ---------- swipes ----------

/** The swipe-table row for a user and product (users/{uid}/swipes/{productId}). */
export function swipeRow(productId: string, p: DocumentData | undefined, status: 'accepted' | 'rejected' | 'queued', type: LikeType | null, clientTs: number) {
  return {
    productId,
    status,
    direction: status === 'accepted' || status === 'queued' ? 'right' : 'left',
    type,
    tags: [...(p?.tags ?? []), ...(p?.vendorTags ?? [])].slice(0, 6),
    clientTs,
    createdAt: FieldValue.serverTimestamp(),
  }
}

/** Spends a swipe or super swipe and writes the like (+ match), in one transaction. */
export async function performSwipe(uid: string, productId: string, type: LikeType) {
  const clientTs = Date.now()
  const likeId = likeIdFor(uid, productId)
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`)
    const productRef = db.doc(`products/${productId}`)
    const [userSnap, productSnap, likeSnap] = await Promise.all([tx.get(userRef), tx.get(productRef), tx.get(db.doc(`likes/${likeId}`))])
    const u = userSnap.data()
    requireFullAccess(u)
    const p = productSnap.data()
    if (!p || p.moderation !== 'published' || p.availability === 'out_of_stock') throw new HttpsError('not-found', 'This product is no longer available.')
    if (p.vendorId === uid) throw new HttpsError('failed-precondition', 'You cannot like your own product.')
    if (likeSnap.exists) throw new HttpsError('already-exists', 'You already liked this product.')
    if (type === 'swipe' && p.superOnly) throw new HttpsError('failed-precondition', 'This product only accepts super swipes.')
    await checkContact(tx, uid, p.vendorId)
    if (p.reserved) throw new HttpsError('failed-precondition', 'Someone already claimed this product with a super swipe.')
    const balance = type === 'swipe' ? Number(u!.swipes ?? 0) : Number(u!.superSwipes ?? 0)
    if (balance <= 0) throw new HttpsError('resource-exhausted', type === 'swipe' ? 'No swipes left.' : 'No super swipes left.')
    const shopSnap = p.shopId ? await tx.get(db.doc(`shops/${p.shopId}`)) : null
    const shop = shopSnap?.data()
    const instant = type === 'super' || autoMatchOn(shop)
    const buyerName = String(u!.displayName ?? 'Shopper')

    tx.set(db.doc(`users/${uid}/swipes/${productId}`), swipeRow(productId, p, 'accepted', type, clientTs))
    tx.set(db.doc(`likes/${likeId}`), {
      buyerUid: uid,
      buyerName,
      vendorId: p.vendorId,
      shopId: p.shopId,
      productId,
      productTitle: p.title,
      productImage: p.imageUrls?.[0] ?? null,
      type,
      status: instant ? 'accepted' : 'pending',
      createdAt: FieldValue.serverTimestamp(),
      decidedAt: instant ? FieldValue.serverTimestamp() : null,
    })
    tx.update(userRef, type === 'swipe' ? { swipes: balance - 1 } : { superSwipes: balance - 1 })
    if (instant) tx.set(db.doc(`matches/${likeId}`), matchData(uid, buyerName, productId, p, shop, type, clientTs))
    if (type === 'super') claim(tx, productId, buyerName, p, likeId)
    return (instant ? { kind: 'matched', matchId: likeId } : { kind: 'pending', likeId }) as { kind: 'matched'; matchId: string } | { kind: 'pending'; likeId: string }
  })
}

export const swipe = onCall(async (req) => {
  const uid = requireUser(req)
  const productId = str(req.data?.productId)
  const type: LikeType | null = req.data?.type === 'super' ? 'super' : req.data?.type === 'swipe' ? 'swipe' : null
  if (!productId || !type) throw new HttpsError('invalid-argument', 'productId and type are required.')
  return performSwipe(uid, productId, type)
})

/** A pending like becomes a super swipe: the chat opens now and the regular swipe is returned. */
export const upgradeToSuper = onCall(async (req) => {
  const uid = requireUser(req)
  const productId = str(req.data?.productId)
  if (!productId) throw new HttpsError('invalid-argument', 'productId is required.')
  const likeId = likeIdFor(uid, productId)
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`)
    const [userSnap, productSnap, likeSnap] = await Promise.all([tx.get(userRef), tx.get(db.doc(`products/${productId}`)), tx.get(db.doc(`likes/${likeId}`))])
    const u = userSnap.data()
    requireFullAccess(u)
    const p = productSnap.data()
    if (!p || p.moderation !== 'published' || p.availability === 'out_of_stock') throw new HttpsError('not-found', 'This product is no longer available.')
    const like = likeSnap.data()
    if (!like) throw new HttpsError('not-found', 'Like it first.')
    if (like.status === 'accepted') return { kind: 'matched', matchId: likeId }
    if (like.status !== 'pending' || like.type !== 'swipe') throw new HttpsError('failed-precondition', 'This like can no longer be upgraded.')
    await checkContact(tx, uid, p.vendorId)
    if (p.reserved) throw new HttpsError('failed-precondition', 'Someone already claimed this product with a super swipe.')
    const supers = Number(u!.superSwipes ?? 0)
    if (supers <= 0) throw new HttpsError('resource-exhausted', 'No super swipes left.')
    const shopSnap = p.shopId ? await tx.get(db.doc(`shops/${p.shopId}`)) : null
    const buyerName = String(u!.displayName ?? 'Shopper')
    tx.update(db.doc(`likes/${likeId}`), { type: 'super', status: 'accepted', decidedAt: FieldValue.serverTimestamp() })
    tx.set(db.doc(`matches/${likeId}`), matchData(uid, buyerName, productId, p, shopSnap?.data(), 'super', Date.now()))
    tx.update(userRef, { superSwipes: supers - 1, swipes: Number(u!.swipes ?? 0) + 1 })
    claim(tx, productId, buyerName, p, likeId)
    return { kind: 'matched', matchId: likeId }
  })
})

/** Refund policy step 1: the seller returns the super swipe. Once per super swipe. */
export const refundSuperSwipe = onCall(async (req) => {
  const uid = requireUser(req)
  const likeId = str(req.data?.likeId, 400)
  const reason = typeof req.data?.reason === 'string' ? req.data.reason.slice(0, 200) : ''
  if (!likeId) throw new HttpsError('invalid-argument', 'likeId is required.')
  return db.runTransaction(async (tx) => {
    const likeRef = db.doc(`likes/${likeId}`)
    const refundRef = db.doc(`refunds/${likeId}`)
    const [likeSnap, refundSnap] = await Promise.all([tx.get(likeRef), tx.get(refundRef)])
    const like = likeSnap.data()
    if (!like || like.vendorId !== uid) throw new HttpsError('permission-denied', 'Only the seller can refund this super swipe.')
    if (like.type !== 'super' || like.status !== 'accepted') throw new HttpsError('failed-precondition', 'Only accepted super swipes can be refunded.')
    if (refundSnap.exists || like.refunded) throw new HttpsError('already-exists', 'This super swipe was already refunded.')
    const [buyerSnap, productSnap] = await Promise.all([tx.get(db.doc(`users/${like.buyerUid}`)), tx.get(db.doc(`products/${like.productId}`))])
    tx.set(refundRef, { likeId, buyerUid: like.buyerUid, vendorId: uid, productId: like.productId, productTitle: like.productTitle, reason, createdAt: FieldValue.serverTimestamp() })
    if (buyerSnap.exists) tx.update(buyerSnap.ref, { superSwipes: Number(buyerSnap.data()!.superSwipes ?? 0) + 1 })
    tx.update(likeRef, { reservationActive: false, refunded: true, refundedAt: FieldValue.serverTimestamp() })
    if (productSnap.exists && like.reservationActive && productSnap.data()!.reserved) {
      tx.update(productSnap.ref, { reserved: false, updatedAt: FieldValue.serverTimestamp() })
    }
    tx.set(db.collection(`users/${like.buyerUid}/notifications`).doc(), {
      type: 'refund',
      matchId: likeId,
      productId: like.productId,
      title: like.productTitle,
      body: `Your super swipe on ${like.productTitle} was refunded by the seller${reason ? `: ${reason.slice(0, 120)}` : '.'}`,
      read: false,
      createdAt: FieldValue.serverTimestamp(),
      sentAt: Date.now(),
    })
    return { refunded: true }
  })
})

/** Releasing an old like must never release a later buyer's reservation. */
export const releaseClaim = onCall(async (req) => {
  const uid = requireUser(req)
  const id = str(req.data?.likeId, 400)
  if (!id || id.includes('/')) throw new HttpsError('invalid-argument', 'Invalid like.')
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(db.collection('likes').doc(id))
    const like = snap.data()
    if (!like || like.vendorId !== uid || !like.reservationActive) throw new HttpsError('failed-precondition', 'This reservation is no longer active.')
    const product = await tx.get(db.collection('products').doc(like.productId))
    if (product.data()?.vendorId !== uid) throw new HttpsError('permission-denied', 'Only the shop owner can release a reservation.')
    tx.update(snap.ref, { reservationActive: false })
    tx.update(product.ref, { reserved: false, updatedAt: FieldValue.serverTimestamp() })
  })
  return { released: true }
})

// ---------- payments ----------

function parseItem(raw: unknown): PurchaseItem | null {
  const d = (raw ?? {}) as Record<string, unknown>
  if ((d.kind === 'swipes' || d.kind === 'superSwipes' || d.kind === 'tokens') && Number.isInteger(d.qty)) return { kind: d.kind, qty: d.qty as number }
  if (d.kind === 'autoMatch' && str(d.shopId)) return { kind: 'autoMatch', shopId: d.shopId as string }
  if (d.kind === 'decoration' && str(d.shopId) && str(d.decorationId)) return { kind: 'decoration', shopId: d.shopId as string, decorationId: d.decorationId as string }
  return null
}

async function razorpay<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const auth = Buffer.from(`${RAZORPAY_KEY_ID.value()}:${secretOr(RAZORPAY_KEY_SECRET)}`).toString('base64')
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  })
  const json = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } }
  if (!res.ok) throw new Error(json.error?.description ?? `Razorpay ${path} failed with ${res.status}`)
  return json
}

const paymentsLive = () => RAZORPAY_KEY_ID.value().length > 0 && secretOr(RAZORPAY_KEY_SECRET).length > 0

export const createOrder = onCall({ secrets: [RAZORPAY_KEY_SECRET] }, async (req) => {
  const uid = requireUser(req)
  const item = parseItem(req.data?.item)
  const priced = item && priceFor(item)
  if (!item || !priced) throw new HttpsError('invalid-argument', 'That item is not for sale.')
  const user = (await db.doc(`users/${uid}`).get()).data()
  requireFullAccess(user)
  if (user?.ageGroup !== 'adult') throw new HttpsError('permission-denied', 'Purchases require an adult account.')
  if (item.kind === 'tokens' && !(await db.doc(`vendors/${uid}`).get()).exists) throw new HttpsError('failed-precondition', 'Open a shop first.')
  if (item.kind === 'autoMatch' || item.kind === 'decoration') {
    const shop = (await db.doc(`shops/${item.shopId}`).get()).data()
    if (!shop || shop.ownerUid !== uid) throw new HttpsError('permission-denied', 'That is not your shop.')
  }
  const amountPaise = Math.round(priced.amount * 100)

  if (isEmulator() || !paymentsLive()) {
    if (!isEmulator()) throw new HttpsError('unavailable', 'Payments are not set up yet.')
    // Local development only: no money moves, the order is marked simulated.
    const ref = db.collection('orders').doc(`sim_${db.collection('orders').doc().id}`)
    await ref.set({ uid, item, amount: priced.amount, amountPaise, currency: 'INR', description: priced.description, status: 'created', simulated: true, createdAt: FieldValue.serverTimestamp() })
    return { orderId: ref.id, simulated: true, amount: priced.amount, description: priced.description }
  }

  const order = await razorpay<{ id: string }>('/orders', {
    method: 'POST',
    body: { amount: amountPaise, currency: 'INR', receipt: `w_${uid.slice(0, 10)}_${Date.now().toString(36)}`, notes: { uid, kind: item.kind } },
  })
  await db.doc(`orders/${order.id}`).set({ uid, item, amount: priced.amount, amountPaise, currency: 'INR', description: priced.description, status: 'created', simulated: false, createdAt: FieldValue.serverTimestamp() })
  return { orderId: order.id, keyId: RAZORPAY_KEY_ID.value(), amount: priced.amount, amountPaise, currency: 'INR', description: priced.description }
})

/** Credits an order exactly once. Safe to call from both verifyPayment and the webhook. */
async function fulfil(orderId: string, paymentId: string, source: 'client' | 'webhook') {
  return db.runTransaction(async (tx) => {
    const orderRef = db.doc(`orders/${orderId}`)
    const snap = await tx.get(orderRef)
    const order = snap.data()
    if (!order) throw new HttpsError('not-found', 'Unknown order.')
    if (order.status === 'paid') return { credited: false, already: true }
    const item = order.item as PurchaseItem
    const priced = priceFor(item)
    if (!priced) throw new HttpsError('failed-precondition', 'Item no longer for sale.')
    const uid = order.uid as string

    // Reads first (transaction rule), then writes.
    const userRef = db.doc(`users/${uid}`)
    const vendorRef = db.doc(`vendors/${uid}`)
    const shopRef = 'shopId' in item ? db.doc(`shops/${item.shopId}`) : null
    const [userSnap, vendorSnap, shopSnap] = await Promise.all([tx.get(userRef), tx.get(vendorRef), shopRef ? tx.get(shopRef) : Promise.resolve(null)])

    if (item.kind === 'swipes') tx.update(userRef, { swipes: Number(userSnap.data()?.swipes ?? 0) + priced.qty })
    if (item.kind === 'superSwipes') tx.update(userRef, { superSwipes: Number(userSnap.data()?.superSwipes ?? 0) + priced.qty })
    if (item.kind === 'tokens') {
      if (!vendorSnap.exists) throw new HttpsError('failed-precondition', 'Seller profile missing.')
      tx.update(vendorRef, { tokens: Number(vendorSnap.data()!.tokens ?? 0) + priced.qty })
    }
    if (item.kind === 'autoMatch' && shopSnap?.exists) {
      const cur = shopSnap.data()!.autoMatchUntil
      const from = cur instanceof Timestamp && cur.toMillis() > Date.now() ? cur.toMillis() : Date.now()
      tx.update(shopSnap.ref, { autoMatchUntil: Timestamp.fromMillis(from + 24 * 3600 * 1000) })
    }
    if (item.kind === 'decoration' && shopSnap?.exists) tx.update(shopSnap.ref, { decorations: FieldValue.arrayUnion(item.decorationId) })

    tx.update(orderRef, { status: 'paid', paymentId, paidAt: FieldValue.serverTimestamp(), fulfilledBy: source })
    tx.set(db.collection('purchases').doc(orderId), {
      uid,
      kind: item.kind,
      qty: priced.qty,
      amount: order.amount,
      orderId,
      paymentId,
      ...('shopId' in item ? { shopId: item.shopId } : {}),
      ...(item.kind === 'decoration' ? { decorationId: item.decorationId } : {}),
      createdAt: FieldValue.serverTimestamp(),
    })
    return { credited: true, already: false }
  })
}

export const verifyPayment = onCall({ secrets: [RAZORPAY_KEY_SECRET] }, async (req) => {
  const uid = requireUser(req)
  const orderId = str(req.data?.orderId)
  if (!orderId) throw new HttpsError('invalid-argument', 'orderId is required.')
  const order = (await db.doc(`orders/${orderId}`).get()).data()
  if (!order || order.uid !== uid) throw new HttpsError('not-found', 'Unknown order.')
  if (order.status === 'paid') return { credited: false, already: true }

  if (order.simulated) {
    if (!isEmulator()) throw new HttpsError('permission-denied', 'Simulated orders only work in local development.')
    return fulfil(orderId, `sim_pay_${Date.now()}`, 'client')
  }

  const paymentId = str(req.data?.paymentId)
  const signature = str(req.data?.signature, 256)
  if (!paymentId || !signature) throw new HttpsError('invalid-argument', 'paymentId and signature are required.')
  if (!validCheckoutSignature(orderId, paymentId, signature, secretOr(RAZORPAY_KEY_SECRET))) {
    logger.warn('Bad Razorpay signature', { orderId, uid })
    throw new HttpsError('permission-denied', 'Payment could not be verified.')
  }
  // Belt and braces: ask Razorpay what actually happened before crediting.
  let payment = await razorpay<{ id: string; order_id: string; status: string; amount: number; currency: string }>(`/payments/${paymentId}`)
  if (payment.order_id !== orderId || payment.amount !== order.amountPaise || payment.currency !== 'INR') {
    throw new HttpsError('permission-denied', 'Payment does not match the order.')
  }
  if (payment.status === 'authorized') {
    payment = await razorpay(`/payments/${paymentId}/capture`, { method: 'POST', body: { amount: order.amountPaise, currency: 'INR' } })
  }
  if (payment.status !== 'captured') throw new HttpsError('failed-precondition', `Payment is ${payment.status}.`)
  return fulfil(orderId, paymentId, 'client')
})

/** Razorpay → Window. Point a webhook at this URL for payment.captured and order.paid. */
export const razorpayWebhook = onRequest({ secrets: [RAZORPAY_WEBHOOK_SECRET] }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('POST only')
    return
  }
  const signature = String(req.get('x-razorpay-signature') ?? '')
  if (!validWebhookSignature(req.rawBody, signature, secretOr(RAZORPAY_WEBHOOK_SECRET))) {
    res.status(401).send('bad signature')
    return
  }
  const body = req.body as { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } }; order?: { entity?: { id?: string } } } }
  const payment = body.payload?.payment?.entity
  const orderId = body.payload?.order?.entity?.id ?? payment?.order_id
  if ((body.event === 'payment.captured' || body.event === 'order.paid') && orderId && payment?.id) {
    const order = (await db.doc(`orders/${orderId}`).get()).data()
    if (order && payment.amount === order.amountPaise) {
      try {
        await fulfil(orderId, payment.id, 'webhook')
      } catch (e) {
        logger.error('Webhook fulfilment failed', { orderId, error: e instanceof Error ? e.message : String(e) })
        res.status(500).send('retry')
        return
      }
    }
  }
  res.status(200).send('ok')
})

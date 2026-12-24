/**
 * The swipe table: users/{uid}/swipes/{productId} maps a user to a product with a status
 *   accepted  liked (the like/match lives in likes/ and matches/)
 *   rejected  left swipe; hidden until the shopper reviews rejections
 *   queued    liked as a guest, awaiting confirmation in the Bag
 *
 * Foreign-key behaviour: when a product is deleted, or hidden for a violation, every row
 * pointing at it is deleted (onProductDeleted / onProductHidden), like ON DELETE CASCADE.
 *
 * Guests get a Firebase anonymous session (a signed JWT kept by Firebase on the device, in
 * the browser and the Android app alike). Their rows are written under that session's uid.
 * After signing in, the app calls claimGuestSession with the guest session's ID token; the
 * server verifies it, moves the rows to the real account and deletes the guest session.
 */
import { getAuth } from 'firebase-admin/auth'
import { logger } from 'firebase-functions'
import { onDocumentDeleted, onDocumentUpdated } from 'firebase-functions/v2/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { db, requireUser } from './common.js'

// ---------- cascade ----------

/** Deletes every swipe row (any user) for a product, plus likes still waiting for the seller. */
export async function cascadeProduct(productId: string) {
  const writer = db.bulkWriter()
  const rows = await db.collectionGroup('swipes').where('productId', '==', productId).get()
  for (const d of rows.docs) void writer.delete(d.ref)
  const pending = await db.collection('likes').where('productId', '==', productId).where('status', '==', 'pending').get()
  for (const d of pending.docs) void writer.delete(d.ref)
  await writer.close()
  return { rows: rows.size, pendingLikes: pending.size }
}

export const onProductDeleted = onDocumentDeleted('products/{productId}', async (event) => {
  const r = await cascadeProduct(event.params.productId)
  if (r.rows || r.pendingLikes) logger.info('Cascade: product deleted', { productId: event.params.productId, ...r })
})

/** Taken down for a violation: same cascade as a delete. */
export const onProductHidden = onDocumentUpdated('products/{productId}', async (event) => {
  const before = event.data?.before.data()
  const after = event.data?.after.data()
  if (before?.moderation !== 'hidden' && after?.moderation === 'hidden') {
    const r = await cascadeProduct(event.params.productId)
    logger.info('Cascade: product hidden', { productId: event.params.productId, ...r })
  }
})

// ---------- guest sessions ----------

/** Moves a guest session's swipe rows into the signed-in account, then deletes the guest. */
export const claimGuestSession = onCall(async (req) => {
  const uid = requireUser(req)
  const token = typeof req.data?.guestToken === 'string' ? req.data.guestToken : ''
  if (!token) throw new HttpsError('invalid-argument', 'guestToken is required.')
  let guestUid: string
  try {
    const decoded = await getAuth().verifyIdToken(token)
    if (decoded.firebase?.sign_in_provider !== 'anonymous') throw new Error('not a guest session')
    guestUid = decoded.uid
  } catch {
    throw new HttpsError('permission-denied', 'That guest session is not valid any more.')
  }
  if (guestUid === uid) return { moved: 0 }

  const rows = await db.collection(`users/${guestUid}/swipes`).get()
  const mine = rows.empty ? [] : await db.getAll(...rows.docs.map((d) => db.doc(`users/${uid}/swipes/${d.id}`)))
  const existing = new Set(mine.filter((d) => d.exists).map((d) => d.id))
  const batch = db.batch()
  let moved = 0
  for (const d of rows.docs) {
    // A real decision already on the account wins over a guest one.
    if (!existing.has(d.id)) {
      batch.set(db.doc(`users/${uid}/swipes/${d.id}`), { ...d.data(), productId: d.id, claimedFrom: 'guest' })
      moved++
    }
    batch.delete(d.ref)
  }
  await batch.commit()
  await db.doc(`users/${guestUid}`).delete().catch(() => undefined)
  await getAuth().deleteUser(guestUid).catch(() => undefined)
  return { moved }
})

/** Keep older app versions from spending balances in the background. */
export const sendQueuedLikes = onCall(() => {
  throw new HttpsError('failed-precondition', 'Update Window and review saved likes in your Bag.')
})

/** Guest sessions never upgraded within 30 days are deleted with their swipe rows. */
export async function cleanupStaleGuests(now = Date.now()) {
  const cutoff = now - 30 * 86_400_000
  let pageToken: string | undefined
  let removed = 0
  for (let page = 0; page < 5; page++) {
    const res = await getAuth().listUsers(1000, pageToken)
    for (const u of res.users) {
      const lastActive = Date.parse(u.metadata.lastRefreshTime ?? u.metadata.lastSignInTime ?? u.metadata.creationTime)
      if (u.providerData.length === 0 && !u.email && lastActive < cutoff) {
        await db.recursiveDelete(db.doc(`users/${u.uid}`))
        await getAuth().deleteUser(u.uid).catch(() => undefined)
        removed++
      }
    }
    pageToken = res.pageToken
    if (!pageToken) break
  }
  return removed
}

export const guestCleanup = onSchedule({ schedule: 'every day 03:30', timeZone: 'Asia/Kolkata', timeoutSeconds: 540 }, async () => {
  const removed = await cleanupStaleGuests()
  if (removed) logger.info('Removed stale guest sessions', { removed })
})

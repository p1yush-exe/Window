/** Standalone maintenance command. Never exported as a function or run during deployment. */
import { initializeApp } from 'firebase-admin/app'
import { FieldPath, FieldValue, getFirestore, type QueryDocumentSnapshot } from 'firebase-admin/firestore'

const args = process.argv.slice(2)
const projectId = args[1]
if (args[0] !== '--project' || !projectId || !/^[a-z][a-z0-9-]{4,29}$/.test(projectId)
  || args.length > 3 || (args[2] && args[2] !== '--apply')) {
  throw new Error('Usage: node lib/functions/src/migrate.js --project PROJECT_ID [--apply]')
}
const apply = args[2] === '--apply'
const db = getFirestore(initializeApp({ projectId }))
const totals = { scanned: 0, legacy: 0, reservations: 0, conflicts: 0 }
let cursor: QueryDocumentSnapshot | undefined
const query = db.collection('products').orderBy(FieldPath.documentId()).limit(100)
for (;;) {
  const page = await (cursor ? query.startAfter(cursor) : query).get()
  if (!page.size) break
  for (const doc of page.docs) {
    totals.scanned++
    const state = await db.runTransaction(async (tx) => {
      const data = (await tx.get(doc.ref)).data()
      if (!data || data.moderation === 'published' || data.legacyReviewedAt) return 'skip'
      if (data.reserved === true) return 'conflict'
      const uid = data.claimedBy
      if (uid) {
        if (typeof uid !== 'string' || uid.includes('/')) return 'conflict'
        const like = db.collection('likes').doc(uid + '_' + doc.id)
        const row = (await tx.get(like)).data()
        if (!row || row.productId !== doc.id || row.buyerUid !== uid || row.vendorId !== data.vendorId
          || row.type !== 'super' || row.refunded || row.status !== 'accepted') return 'conflict'
        if (apply) tx.update(like, { reservationActive: true })
      }
      // Keep old listings private pending an operator check. Preserve moderation decisions.
      if (apply) tx.update(doc.ref, {
        claimedBy: FieldValue.delete(), claimedByName: FieldValue.delete(), claimedAt: FieldValue.delete(),
        reserved: Boolean(uid), moderation: data.moderation === 'hidden' ? 'hidden' : 'review',
        legacyReviewedAt: FieldValue.serverTimestamp(),
      })
      return uid ? 'reserved' : 'clean'
    })
    if (state !== 'skip') totals.legacy++
    if (state === 'reserved') totals.reservations++
    if (state === 'conflict') {
      totals.conflicts++
      console.warn('Manual review required for product', doc.id)
    }
  }
  cursor = page.docs.at(-1)
}
console.log({ projectId, apply, ...totals })
if (totals.conflicts) process.exitCode = 2

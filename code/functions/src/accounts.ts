/**
 * Accounts and safety:
 *  - Guardian consent for 13–17 year olds: an email to the parent/guardian with a confirm
 *    page. Until they confirm, the teen can browse but not swipe, chat, buy or sell.
 *  - Account deletion: only after the Window team verifies the request (they set
 *    deletionApproved on the ticket), then everything personal is erased.
 *  - Reports: every report is emailed to the team; a product with 3 reports from different
 *    people is hidden until reviewed, and its seller is told why.
 */
import { randomBytes } from 'node:crypto'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, type DocumentReference } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https'
import { PUBLIC_FUNCTIONS_URL, REGION, SMTP_PASS, SMTP_USER, db, privacyUrl, requireUser, sendEmail, sendTeamEmail } from './common.js'
import { REPORT_HIDE_THRESHOLD, guardianEmailText, guardianPage } from './safety.js'

const TOKEN_DAYS = 7

function functionsBaseUrl() {
  const configured = PUBLIC_FUNCTIONS_URL.value().replace(/\/$/, '')
  if (configured) return configured
  const project = process.env.GCLOUD_PROJECT ?? ''
  return `https://${REGION.value()}-${project}.cloudfunctions.net`
}

async function sendGuardianEmail(uid: string) {
  const ref = db.doc(`users/${uid}`)
  const u = (await ref.get()).data()
  if (!u || u.ageGroup !== 'teen' || u.guardianStatus !== 'pending' || typeof u.guardianEmail !== 'string') return false
  const token = randomBytes(24).toString('hex')
  await db.doc(`guardianTokens/${token}`).set({ uid, email: u.guardianEmail, createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + TOKEN_DAYS * 86_400_000) })
  await ref.update({ guardianEmailSentAt: FieldValue.serverTimestamp() })
  const link = `${functionsBaseUrl()}/guardianConsent?token=${token}`
  const mail = guardianEmailText(String(u.displayName ?? 'Your child'), link, TOKEN_DAYS, privacyUrl())
  await sendEmail(u.guardianEmail, mail.subject, mail.text)
  return true
}

/** New teen profile: ask the guardian straight away. */
export const onProfileCreated = onDocumentCreated({ document: 'users/{uid}', secrets: [SMTP_USER, SMTP_PASS] }, async (event) => {
  const u = event.data?.data()
  if (u?.ageGroup === 'teen' && u.guardianStatus === 'pending') {
    await sendGuardianEmail(event.params.uid).catch((e) => logger.error('Guardian email failed', { uid: event.params.uid, error: String(e) }))
  }
})

/** "Send the email again" from the app; at most once every 10 minutes. */
export const resendGuardianEmail = onCall({ secrets: [SMTP_USER, SMTP_PASS] }, async (req) => {
  const uid = requireUser(req)
  const u = (await db.doc(`users/${uid}`).get()).data()
  if (!u || u.ageGroup !== 'teen' || u.guardianStatus !== 'pending') throw new HttpsError('failed-precondition', 'Nothing to confirm.')
  const last = u.guardianEmailSentAt instanceof Timestamp ? u.guardianEmailSentAt.toMillis() : 0
  if (Date.now() - last < 10 * 60_000) throw new HttpsError('resource-exhausted', 'We just sent it. Check their spam folder, or try again in 10 minutes.')
  await sendGuardianEmail(uid)
  return { sent: true }
})

/**
 * The page the guardian opens. GET only shows the explanation (so email link scanners do not
 * confirm anything); the guardian has to tick the box and press a button (POST).
 */
export const guardianConsent = onRequest({ secrets: [SMTP_USER, SMTP_PASS] }, async (req, res) => {
  res.set('Content-Type', 'text/html; charset=utf-8')
  res.set('Cache-Control', 'no-store')
  res.set('X-Robots-Tag', 'noindex')
  const token = String((req.method === 'POST' ? req.body?.token : req.query.token) ?? '')
  if (!/^[a-f0-9]{48}$/.test(token)) {
    res.status(400).send(guardianPage({ state: 'invalid' }))
    return
  }
  const tokenRef = db.doc(`guardianTokens/${token}`)
  const t = (await tokenRef.get()).data()
  if (!t || !(t.expiresAt instanceof Timestamp) || t.expiresAt.toMillis() < Date.now()) {
    res.status(410).send(guardianPage({ state: 'expired' }))
    return
  }
  const userRef = db.doc(`users/${t.uid}`)
  const u = (await userRef.get()).data()
  if (!u) {
    res.status(410).send(guardianPage({ state: 'expired' }))
    return
  }
  const name = String(u.displayName ?? 'your child')

  if (req.method !== 'POST') {
    res.status(200).send(guardianPage({ state: 'ask', name, token, privacyUrl: privacyUrl() }))
    return
  }
  const decision = String(req.body?.decision ?? '')
  if (decision === 'agree' && req.body?.confirm === 'yes') {
    await userRef.update({ guardianStatus: 'verified', guardianVerifiedAt: FieldValue.serverTimestamp() })
    await tokenRef.delete()
    res.status(200).send(guardianPage({ state: 'agreed', name }))
    return
  }
  if (decision === 'decline') {
    await userRef.update({ guardianStatus: 'declined' })
    await tokenRef.delete()
    await sendTeamEmail(`[Window] Guardian declined: delete account ${t.uid}`, `The parent/guardian (${t.email}) of ${name} (account ${t.uid}) declined consent.\nDelete this account and its data.`).catch(() => undefined)
    res.status(200).send(guardianPage({ state: 'declined', name }))
    return
  }
  res.status(400).send(guardianPage({ state: 'ask', name, token, privacyUrl: privacyUrl(), error: 'Tick the box to confirm, or choose “I do not agree”.' }))
})

// ---------- account deletion ----------

async function deleteWhere(collection: string, field: string, uid: string, recursive = false) {
  const snap = await db.collection(collection).where(field, '==', uid).get()
  for (const d of snap.docs) {
    if (recursive) await db.recursiveDelete(d.ref)
    else await d.ref.delete()
  }
  return snap.size
}

/**
 * Erases an account after the Window team has verified the request. Purchase and order
 * records are kept because tax law requires it; they hold only the account id and amounts.
 */
export async function deleteAccountData(uid: string, keepTicket: DocumentReference) {
  const counts: Record<string, number> = {}
  // Seller side: products, shops, owner profile.
  counts.products = await deleteWhere('products', 'vendorId', uid)
  counts.shops = await deleteWhere('shops', 'ownerUid', uid)
  await db.doc(`vendors/${uid}`).delete()
  // Conversations, likes and reviews on either side.
  counts.matches = (await deleteWhere('matches', 'buyerUid', uid, true)) + (await deleteWhere('matches', 'vendorId', uid, true))
  counts.likes = (await deleteWhere('likes', 'buyerUid', uid)) + (await deleteWhere('likes', 'vendorId', uid))
  counts.reviews = await deleteWhere('reviews', 'buyerUid', uid)
  counts.reports = await deleteWhere('reports', 'reporterUid', uid)
  counts.refunds = (await deleteWhere('refunds', 'buyerUid', uid)) + (await deleteWhere('refunds', 'vendorId', uid))
  await deleteWhere('guardianTokens', 'uid', uid)
  const tickets = await db.collection('supportTickets').where('uid', '==', uid).get()
  for (const t of tickets.docs) if (t.id !== keepTicket.id) await db.recursiveDelete(t.ref)
  // Profile with its swipes and notifications, then the login itself.
  await db.recursiveDelete(db.doc(`users/${uid}`))
  await getAuth().deleteUser(uid).catch((e: { code?: string }) => {
    if (e.code !== 'auth/user-not-found') throw e
  })
  return counts
}

// ---------- reports ----------

export const onReportCreated = onDocumentCreated({ document: 'reports/{reportId}', secrets: [SMTP_USER, SMTP_PASS] }, async (event) => {
  const r = event.data?.data()
  if (!r) return
  let hidden = false
  if (r.targetType === 'product') {
    const reports = await db.collection('reports').where('targetType', '==', 'product').where('targetId', '==', r.targetId).get()
    const reporters = new Set(reports.docs.map((d) => d.data().reporterUid))
    const productRef = db.doc(`products/${r.targetId}`)
    const p = (await productRef.get()).data()
    if (p && reporters.size >= REPORT_HIDE_THRESHOLD && p.moderation !== 'hidden') {
      await productRef.update({ moderation: 'hidden', moderatedAt: FieldValue.serverTimestamp() })
      hidden = true
      await db.collection(`users/${p.vendorId}/notifications`).add({
        type: 'system',
        matchId: null,
        productId: r.targetId,
        title: `${p.title} is hidden for review`,
        body: `Several shoppers reported ${p.title} (${r.reason}). It is hidden while the Window team reviews it. If you think this is a mistake, contact Help & support.`,
        read: false,
        createdAt: FieldValue.serverTimestamp(),
        sentAt: Date.now(),
      })
    }
  }
  const lines = [
    `Report ${event.params.reportId}`,
    `Target: ${r.targetType} ${r.targetId}${r.targetLabel ? ` (${r.targetLabel})` : ''}`,
    `Reason: ${r.reason}`,
    r.details ? `Details: ${r.details}` : '',
    `Reporter account: ${r.reporterUid}`,
    hidden ? `Auto-hidden: ${REPORT_HIDE_THRESHOLD}+ people reported this product.` : '',
    '',
    'To act: hide with products/{id}.moderation = "hidden", or clear it to restore. Set the report status to "actioned" or "dismissed".',
  ]
  await sendTeamEmail(`[Window report] ${r.reason}: ${r.targetType} ${String(r.targetLabel ?? r.targetId).slice(0, 60)}`, lines.filter(Boolean).join('\n')).catch((e) =>
    logger.error('Report email failed', { error: String(e) }),
  )
})

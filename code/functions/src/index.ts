import { FieldValue, Timestamp, type DocumentReference } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { SMTP_PASS, SMTP_USER, db, sendTeamEmail } from './common.js'
import { deleteAccountData } from './accounts.js'
import { ticketNumber, supportAlert } from './support.js'

export { requestSellerCode, verifySeller } from './sellers.js'
export * from './economy.js'
export { onProductDeleted, onProductHidden, claimGuestSession, sendQueuedLikes, guestCleanup } from './swipes.js'
export { onProfileCreated, resendGuardianEmail, guardianConsent, onReportCreated } from './accounts.js'

const RETENTION_DAYS = 180

/** The mailbox receives a pointer only. Read the conversation in the restricted console. */
async function alertTeam(ref: DocumentReference, message?: DocumentReference) {
  const ticket = (await ref.get()).data()
  if (!ticket || ticket.status === 'resolved') return
  if (message) {
    const snapshot = await message.get()
    if (!snapshot.exists || snapshot.get('notifiedAt')) return
  } else if (ticket.disputeEmailedAt) return
  const mail = supportAlert(ref.id)
  await sendTeamEmail(mail.subject, mail.text)
  await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data()
    if (!current || current.status === 'resolved') return
    if (message && !(await tx.get(message)).exists) return
    const now = FieldValue.serverTimestamp()
    if (message) tx.update(message, { notifiedAt: now })
    tx.update(ref, {
      status: 'escalated', escalatedAt: current.escalatedAt ?? now, updatedAt: now,
      ...(message ? { lastMessageAt: now } : { disputeEmailedAt: now }),
    })
  })
}

export const supportReply = onDocumentCreated(
  { document: 'supportTickets/{ticketId}/messages/{messageId}', secrets: [SMTP_USER, SMTP_PASS], retry: true },
  async (event) => {
    if (event.data?.data().sender !== 'customer') return
    await alertTeam(event.data.ref.parent.parent!, event.data.ref)
  },
)

export const supportTicketChanged = onDocumentUpdated(
  { document: 'supportTickets/{ticketId}', secrets: [SMTP_USER, SMTP_PASS], timeoutSeconds: 540, retry: true },
  async (event) => {
    const before = event.data?.before.data()
    const after = event.data?.after.data()
    if (!before || !after) return
    if (before.disputed !== true && after.disputed === true) await alertTeam(event.data!.after.ref)
    // Account deletion happens only after a person on the Window team has verified the
    // request and set deletionApproved = true on the ticket (Firebase console).
    if (after.category === 'account_deletion' && before.deletionApproved !== true && after.deletionApproved === true && !after.deletedAt) {
      await runDeletion(event.data!.after.ref, String(after.uid))
    }
  },
)

async function runDeletion(ref: DocumentReference, uid: string) {
  try {
    const counts = await deleteAccountData(uid, ref)
    const now = FieldValue.serverTimestamp()
    await ref.update({ deletedAt: now, status: 'resolved', resolvedBy: 'team', resolvedAt: now, updatedAt: now, userName: 'Deleted account' })
    await ref.collection('messages').add({ sender: 'system', body: 'Your account and its data have been deleted, as you asked.', createdAt: now })
    await sendTeamEmail(`[Window ${ticketNumber(ref.id)}] Account ${uid} deleted`, `Deleted after verification.
${JSON.stringify(counts, null, 2)}`).catch(() => undefined)
  } catch (e) {
    logger.error('Account deletion failed', { uid, error: e instanceof Error ? e.message : String(e) })
    await ref.update({ deletionError: e instanceof Error ? e.message : String(e) })
  }
}

export const supportSweep = onSchedule(
  { schedule: 'every 30 minutes', secrets: [SMTP_USER, SMTP_PASS], timeoutSeconds: 300 },
  async () => {
    const now = Date.now()
    // Retention (privacy policy): closed tickets are deleted RETENTION_DAYS after closing.
    const old = Timestamp.fromMillis(now - RETENTION_DAYS * 86_400_000)
    const stale = await db.collection('supportTickets').where('status', '==', 'resolved').where('resolvedAt', '<=', old).limit(50).get()
    for (const d of stale.docs) await db.recursiveDelete(d.ref)
    // Reports are kept 1 year; expired guardian links are removed.
    const oldReports = await db.collection('reports').where('createdAt', '<=', Timestamp.fromMillis(now - 365 * 86_400_000)).limit(200).get()
    for (const d of oldReports.docs) await d.ref.delete()
    const expiredTokens = await db.collection('guardianTokens').where('expiresAt', '<=', Timestamp.fromMillis(now)).limit(200).get()
    for (const d of expiredTokens.docs) await d.ref.delete()
    const expiredChallenges = await db.collection('sellerChallenges').where('expiresAt', '<=', Timestamp.fromMillis(now)).limit(200).get()
    for (const d of expiredChallenges.docs) await d.ref.delete({ lastUpdateTime: d.updateTime })
    if (stale.size) logger.info('Support sweep', { deleted: stale.size })
  },
)

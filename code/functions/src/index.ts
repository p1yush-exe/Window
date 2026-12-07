/**
 * Window support backend (Cloud Functions for Firebase, 2nd gen).
 *
 *  - supportReply: when a customer writes in a support ticket, the assistant (Google Gemini,
 *    grounded in src/legal/policy.ts) answers and may mark the ticket resolved.
 *  - supportTicketChanged: when a customer reports that the assistant closed a ticket
 *    wrongly, the ticket is emailed to the Window team at once.
 *  - supportSweep: every 30 minutes, tickets still open after SUPPORT_ESCALATION_HOURS become
 *    issue tickets and are emailed to the team; closed tickets past retention are deleted.
 *
 * Setup and deploy steps: functions/README.md.
 */
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, type DocumentReference } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { GoogleGenAI, Type } from '@google/genai'
import { SUPPORT_ASSISTANT_RULES, SUPPORT_ESCALATION_HOURS, supportKnowledgeBase } from '../../src/legal/policy.js'
import { GEMINI_API_KEY, GEMINI_MODEL, SMTP_PASS, SMTP_USER, db, sendTeamEmail } from './common.js'
import { deleteAccountData } from './accounts.js'
import {
  HISTORY_LIMIT,
  HUMAN_ONLY,
  MAX_CUSTOMER_MESSAGES,
  assistantMayResolve,
  escalationEmail,
  isOverdue,
  parseAssistant,
  ticketContext,
  ticketNumber,
  toGeminiContents,
  type EscalationReason,
  type StoredMessage,
  type TicketInfo,
} from './support.js'

export * from './economy.js'
export { onProfileCreated, resendGuardianEmail, guardianConsent, onReportCreated } from './accounts.js'

const RETENTION_DAYS = 180
const SYSTEM_PROMPT = `${SUPPORT_ASSISTANT_RULES}\n${supportKnowledgeBase()}`

function ticketFrom(data: FirebaseFirestore.DocumentData): TicketInfo {
  const created = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null
  return {
    uid: String(data.uid ?? ''),
    userName: String(data.userName ?? 'Customer'),
    role: String(data.role ?? 'buyer'),
    category: data.category ?? 'other',
    subject: String(data.subject ?? ''),
    relatedLikeId: data.relatedLikeId ?? null,
    relatedProductTitle: data.relatedProductTitle ?? null,
    status: data.status ?? 'open',
    resolvedBy: data.resolvedBy ?? null,
    disputed: data.disputed === true,
    createdAtMs: created,
  }
}

async function addSystemNote(ref: DocumentReference, body: string) {
  await ref.collection('messages').add({ sender: 'system', body, createdAt: FieldValue.serverTimestamp() })
}

/**
 * Turns the ticket into an issue ticket for the team and emails it. Claims the ticket in a
 * transaction first so overlapping runs never send the same email twice.
 */
async function escalate(ref: DocumentReference, reason: EscalationReason) {
  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const d = snap.data()
    if (!d) return null
    // Disputes always go out; otherwise only once per ticket.
    if (reason !== 'dispute' && (d.escalatedAt || d.emailClaimAt)) return null
    if (reason === 'dispute' && d.disputeEmailedAt) return null
    tx.update(ref, { emailClaimAt: FieldValue.serverTimestamp() })
    return ticketFrom(d)
  })
  if (!claimed) return

  try {
    const [user, msgs] = await Promise.all([
      getAuth().getUser(claimed.uid).catch(() => null),
      ref.collection('messages').orderBy('createdAt').limitToLast(60).get(),
    ])
    const transcript = msgs.docs.map((m) => {
      const v = m.data()
      const at = v.createdAt instanceof Timestamp ? v.createdAt.toDate().toISOString() : ''
      return { sender: v.sender, body: String(v.body ?? ''), at } as StoredMessage & { at: string }
    })
    const mail = escalationEmail(ref.id, claimed, reason, user?.email ?? null, transcript, SUPPORT_ESCALATION_HOURS)
    await sendTeamEmail(mail.subject, mail.text, user?.email ?? null)
  } catch (e) {
    logger.error('Escalation email failed', { ticket: ref.id, error: e instanceof Error ? e.message : String(e) })
    await ref.update({ emailClaimAt: FieldValue.delete() })
    return
  }

  const now = FieldValue.serverTimestamp()
  await ref.update({
    status: 'escalated',
    escalatedAt: now,
    escalationReason: reason,
    updatedAt: now,
    ...(reason === 'dispute' ? { disputeEmailedAt: now } : {}),
  })
  const num = ticketNumber(ref.id)
  await addSystemNote(
    ref,
    reason === 'dispute'
      ? `Reported: this is now issue ticket ${num}. The Window team has been emailed and will reply here or by email.`
      : reason === 'timeout'
        ? `Not resolved within ${SUPPORT_ESCALATION_HOURS} hours: this is now issue ticket ${num}. The Window team has been emailed and will reply here or by email.`
        : `Issue ticket ${num} has been sent to the Window team. A person will reply here or by email.`,
  )
}

// ---------- assistant ----------

async function askAssistant(ticket: TicketInfo, history: StoredMessage[]) {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY.value() })
  const res = await ai.models.generateContent({
    model: GEMINI_MODEL.value(),
    contents: toGeminiContents(history),
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\n${ticketContext(ticket, Date.now())}`,
      temperature: 0.3,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING, description: 'Message to the customer' },
          resolved: { type: Type.BOOLEAN, description: 'True only if the customer confirmed the issue is solved' },
        },
        required: ['reply', 'resolved'],
      },
    },
  })
  return parseAssistant(res.text)
}

export const supportReply = onDocumentCreated(
  { document: 'supportTickets/{ticketId}/messages/{messageId}', secrets: [GEMINI_API_KEY, SMTP_USER, SMTP_PASS], timeoutSeconds: 120 },
  async (event) => {
    const msg = event.data?.data()
    if (!msg || msg.sender !== 'customer') return
    const ref = db.doc(`supportTickets/${event.params.ticketId}`)
    const snap = await ref.get()
    if (!snap.exists) return
    const data = snap.data()!
    const ticket = ticketFrom(data)
    if (ticket.status === 'resolved') return

    const count = Number(data.customerMessages ?? 0) + 1
    await ref.update({ customerMessages: FieldValue.increment(1), lastMessageAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() })

    // Data requests and safety reports go to a person straight away.
    if (HUMAN_ONLY.has(ticket.category) && !data.escalatedAt) await escalate(ref, 'human_category')

    if (count > MAX_CUSTOMER_MESSAGES) {
      if (count === MAX_CUSTOMER_MESSAGES + 1) await addSystemNote(ref, 'The assistant has stopped replying in this conversation. The Window team will follow up.')
      return
    }

    await ref.update({ assistantTyping: true })
    try {
      const hist = await ref.collection('messages').orderBy('createdAt').limitToLast(HISTORY_LIMIT).get()
      const history = hist.docs.map((d) => ({ sender: d.data().sender, body: String(d.data().body ?? '') }) as StoredMessage)
      const { reply, resolved } = await askAssistant(ticket, history)
      if (!reply) throw new Error('Empty reply')
      const close = assistantMayResolve(ticket.category, resolved)
      const batch = db.batch()
      batch.set(ref.collection('messages').doc(), { sender: 'assistant', body: reply, createdAt: FieldValue.serverTimestamp() })
      batch.update(ref, {
        assistantTyping: false,
        lastMessageAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        ...(close ? { status: 'resolved', resolvedBy: 'assistant', resolvedAt: FieldValue.serverTimestamp() } : {}),
      })
      await batch.commit()
    } catch (e) {
      logger.error('Assistant reply failed', { ticket: ref.id, error: e instanceof Error ? e.message : String(e) })
      await ref.update({ assistantTyping: false })
      await addSystemNote(ref, `The assistant couldn't answer just now. Your ticket stays open and reaches the Window team within ${SUPPORT_ESCALATION_HOURS} hours if it isn't resolved.`)
    }
  },
)

export const supportTicketChanged = onDocumentUpdated(
  { document: 'supportTickets/{ticketId}', secrets: [SMTP_USER, SMTP_PASS], timeoutSeconds: 540 },
  async (event) => {
    const before = event.data?.before.data()
    const after = event.data?.after.data()
    if (!before || !after) return
    if (before.disputed !== true && after.disputed === true) await escalate(event.data!.after.ref, 'dispute')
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
    const cutoff = Timestamp.fromMillis(now - SUPPORT_ESCALATION_HOURS * 3_600_000)
    const overdue = await db.collection('supportTickets').where('status', '==', 'open').where('createdAt', '<=', cutoff).orderBy('createdAt').limit(50).get()
    for (const d of overdue.docs) {
      if (!isOverdue(ticketFrom(d.data()), now, SUPPORT_ESCALATION_HOURS)) continue
      await escalate(d.ref, 'timeout')
    }

    // Retention (privacy policy): closed tickets are deleted RETENTION_DAYS after closing.
    const old = Timestamp.fromMillis(now - RETENTION_DAYS * 86_400_000)
    const stale = await db.collection('supportTickets').where('status', '==', 'resolved').where('resolvedAt', '<=', old).limit(50).get()
    for (const d of stale.docs) await db.recursiveDelete(d.ref)
    // Reports are kept 1 year; expired guardian links are removed.
    const oldReports = await db.collection('reports').where('createdAt', '<=', Timestamp.fromMillis(now - 365 * 86_400_000)).limit(200).get()
    for (const d of oldReports.docs) await d.ref.delete()
    const expiredTokens = await db.collection('guardianTokens').where('expiresAt', '<=', Timestamp.fromMillis(now)).limit(200).get()
    for (const d of expiredTokens.docs) await d.ref.delete()
    if (overdue.size || stale.size) logger.info('Support sweep', { escalated: overdue.size, deleted: stale.size })
  },
)

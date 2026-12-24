import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { defineSecret, defineString } from 'firebase-functions/params'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { FREE_TOKENS } from '../../src/lib/catalog.js'
import { db, isEmulator, requireUser } from './common.js'

const account = defineString('TWILIO_ACCOUNT_SID', { default: '' })
const service = defineString('TWILIO_VERIFY_SERVICE_SID', { default: '' })
const token = defineSecret('TWILIO_AUTH_TOKEN')
const options = { secrets: [token], timeoutSeconds: 40 }

async function identity(uid: string, raw: unknown) {
  const phone = String(raw ?? '').replace(/[\s-]/g, '').replace(/^(?:\+91|91)?([6-9]\d{9})$/, '+91$1')
  if (!/^\+91[6-9]\d{9}$/.test(phone)) throw new HttpsError('invalid-argument', 'Enter an Indian mobile number.')
  const [user, profile] = await Promise.all([getAuth().getUser(uid), db.collection('users').doc(uid).get()])
  if (user.disabled || !user.email || (!isEmulator() && !user.emailVerified)) {
    throw new HttpsError('failed-precondition', 'Confirm your account email before requesting an SMS.')
  }
  if (profile.data()?.ageGroup !== 'adult' || profile.data()?.guardianStatus !== 'not_needed') {
    throw new HttpsError('permission-denied', 'Shop owners must have an adult profile.')
  }
  return { phone, email: user.email }
}

async function verifyApi(path: 'Verifications' | 'VerificationCheck', fields: Record<string, string>) {
  if (!/^AC[a-f0-9]{32}$/i.test(account.value()) || !/^VA[a-f0-9]{32}$/i.test(service.value()) || !token.value()) {
    throw new HttpsError('unavailable', 'SMS verification is not configured. Contact support.')
  }
  const response = await fetch(`https://verify.twilio.com/v2/Services/${service.value()}/${path}`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(account.value() + ':' + token.value()).toString('base64') },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new HttpsError('unavailable', path === 'Verifications'
    ? 'SMS could not be sent. Try again later.' : 'The code could not be verified. Request a fresh code.')
  return await response.json() as { sid: string; status: string; to: string }
}

export const requestSellerCode = onCall(options, async (req) => {
  const uid = requireUser(req)
  const { phone, email } = await identity(uid, req.data?.phone)
  const ref = db.collection('sellerChallenges').doc(uid)
  const now = Date.now()
  await db.runTransaction(async (tx) => {
    const prior = (await tx.get(ref)).data()
    const sameHour = prior && now - prior.start < 3600000
    if (prior && (now - prior.sentAt < 60000 || (sameHour && prior.count >= 5))) {
      throw new HttpsError('resource-exhausted', 'Wait before requesting another SMS. Limit five per hour.')
    }
    tx.set(ref, { phone, email, sentAt: now, attempts: 0, count: sameHour ? prior.count + 1 : 1,
      start: sameHour ? prior.start : now, expiresAt: Timestamp.fromMillis(now + 3600000), codeExpires: now + 600000 })
  })
  const challenge = isEmulator() ? { sid: 'emulator', status: 'pending', to: phone }
    : await verifyApi('Verifications', { To: phone, Channel: 'sms' })
  if (challenge.status !== 'pending' || !challenge.sid || challenge.to !== phone) {
    throw new HttpsError('unavailable', 'Could not start mobile verification.')
  }
  await ref.update({ sid: challenge.sid })
  return { sent: true }
})

export const verifySeller = onCall(options, async (req) => {
  const uid = requireUser(req)
  const { email, phone } = await identity(uid, req.data?.phone)
  const code = String(req.data?.code ?? '')
  const ownerName = String(req.data?.ownerName ?? '').trim()
  if (!/^\d{4,10}$/.test(code) || ownerName.length < 2 || ownerName.length > 100) {
    throw new HttpsError('invalid-argument', 'Enter your name and the code from the SMS.')
  }
  const ref = db.collection('sellerChallenges').doc(uid)
  const challenge = await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data()
    if (!d?.sid || d.email !== email || d.phone !== phone || !(d.codeExpires > Date.now()) || d.attempts >= 5) {
      throw new HttpsError('failed-precondition', 'Request a fresh verification code.')
    }
    tx.update(ref, { attempts: FieldValue.increment(1) })
    return d
  })
  const ok = isEmulator() ? code === '123456' : await verifyApi('VerificationCheck', {
    VerificationSid: challenge.sid, Code: code,
  }).then((r) => r.status === 'approved' && r.to === phone && r.sid === challenge.sid)
  if (!ok) throw new HttpsError('permission-denied', 'Incorrect code. Try again.')
  const vendor = db.collection('vendors').doc(uid)
  await db.runTransaction(async (tx) => {
    const [current, existing] = await tx.getAll(ref, vendor)
    const d = current.data()
    if (!d || d.sid !== challenge.sid || d.sentAt !== challenge.sentAt || !(d.codeExpires > Date.now())) {
      throw new HttpsError('failed-precondition', 'Request a fresh verification code.')
    }
    const contacts = { ownerPhone: phone, ownerEmail: email, phoneVerified: true, emailVerified: true,
      contactCheck: 'server-v1', contactsVerifiedAt: FieldValue.serverTimestamp() }
    if (existing.exists) tx.update(vendor, contacts)
    else tx.create(vendor, { ...contacts, ownerUid: uid, ownerName, verified: false, tokens: FREE_TOKENS,
      uploadsRemaining: 0, paymentIds: { upi: '', bank: '' }, primaryShopId: null, createdAt: FieldValue.serverTimestamp() })
    // Retain only the rate-limit window. Removing the provider ID consumes the challenge.
    tx.set(ref, { start: d.start, count: d.count, sentAt: d.sentAt, expiresAt: Timestamp.fromMillis(d.start + 3600000) })
  })
  return { verified: true }
})

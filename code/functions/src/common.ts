/** Shared Firebase setup, parameters, secrets and email for every function module. */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { defineSecret, defineString } from 'firebase-functions/params'
import { setGlobalOptions } from 'firebase-functions/v2'
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https'
import nodemailer from 'nodemailer'
import { SUPPORT_EMAIL } from '../../src/legal/policy.js'

initializeApp()
export const db = getFirestore()

export const SMTP_USER = defineSecret('SMTP_USER')
export const SMTP_PASS = defineSecret('SMTP_PASS')
export const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET')
export const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET')

export const SMTP_HOST = defineString('SMTP_HOST', { default: 'smtp.gmail.com' })
export const SUPPORT_INBOX = defineString('SUPPORT_INBOX', { default: SUPPORT_EMAIL, description: 'Where issue tickets and reports are emailed' })
/** Public Razorpay key id (rzp_test_… or rzp_live_…). Not a secret, but kept out of the repo. */
export const RAZORPAY_KEY_ID = defineString('RAZORPAY_KEY_ID', { default: '', description: 'Razorpay key id; leave empty to disable payments' })
/** Public web app URL, for links in emails (privacy policy). */
export const PUBLIC_SITE_URL = defineString('PUBLIC_SITE_URL', { default: '', description: 'e.g. https://window.example.com' })
export const privacyUrl = () => `${PUBLIC_SITE_URL.value().replace(/\/$/, '')}/privacy`
/** Public URL of this project's functions, used in guardian-consent emails. */
export const PUBLIC_FUNCTIONS_URL = defineString('PUBLIC_FUNCTIONS_URL', { default: '', description: 'e.g. https://asia-south1-<project>.cloudfunctions.net' })
// Must match (or sit in) the Firestore database location, or the Firestore triggers will not deploy.
export const REGION = defineString('FUNCTIONS_REGION', { default: 'asia-south1' })

setGlobalOptions({ region: REGION, maxInstances: 10 })

export const isEmulator = () => process.env.FUNCTIONS_EMULATOR === 'true'

/** Secret value, or '' when it is not configured (the emulator without .secret.local). */
export function secretOr(s: { value: () => string }): string {
  try {
    return s.value() ?? ''
  } catch {
    return ''
  }
}

export function isAnonymousToken(token: { firebase?: { sign_in_provider?: string } } | undefined): boolean {
  return token?.firebase?.sign_in_provider === 'anonymous'
}

export function requireUser(req: CallableRequest): string {
  if (!req.auth?.uid) throw new HttpsError('unauthenticated', 'Log in first.')
  // Guest (anonymous) sessions can keep swipes for later, but never spend, buy or post.
  if (isAnonymousToken(req.auth.token)) throw new HttpsError('unauthenticated', 'Log in or sign up first.')
  return req.auth.uid
}

export async function sendEmail(to: string, subject: string, text: string, opts: { replyTo?: string | null; html?: string } = {}) {
  if (isEmulator()) return
  const user = secretOr(SMTP_USER)
  const pass = secretOr(SMTP_PASS)
  if (!user || !pass) {

    throw new Error('SMTP_USER / SMTP_PASS are not configured')
  }
  const transport = nodemailer.createTransport({ host: SMTP_HOST.value(), port: 465, secure: true, auth: { user, pass } })
  await transport.sendMail({
    from: `Window <${user}>`,
    to,
    subject,
    text,
    ...(opts.html ? { html: opts.html } : {}),
    ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
  })
}

export const sendTeamEmail = (subject: string, text: string, replyTo: string | null = null) => sendEmail(SUPPORT_INBOX.value(), subject, text, { replyTo })

/** Calendar day key (YYYY-MM-DD) in the given IANA time zone; falls back to India time. */
export function dayKey(now: Date, timeZone: string | undefined): string {
  const tz = typeof timeZone === 'string' && timeZone.length < 64 ? timeZone : 'Asia/Kolkata'
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  }
}

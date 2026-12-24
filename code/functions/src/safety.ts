/** Pure helpers for payments, guardian consent and reports (no Firebase imports; unit-tested). */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { SUPPORT_EMAIL } from '../../src/legal/policy.js'

/** Distinct people who must report a product before it is hidden pending review. */
export const REPORT_HIDE_THRESHOLD = 3

/** Only the latest request for the current pending guardian can change the account. */
export function currentGuardian(user: Record<string, unknown> | undefined, link: Record<string, unknown> | undefined) {
  return user?.ageGroup === 'teen' && user.guardianStatus === 'pending'
    && typeof link?.requestId === 'string' && link.requestId === user.guardianRequestId
    && typeof link.email === 'string' && link.email === user.guardianEmail
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function guardianEmailText(childName: string, link: string, days: number, privacyUrl: string) {
  return {
    subject: `Please confirm ${childName}'s Window account`,
    text: [
      'Hello,',
      '',
      `${childName} signed up for Window, a local marketplace app where people swipe on products from nearby sellers and chat with them. They said they are between 13 and 17 and gave your email as their parent or guardian.`,
      '',
      'Until you confirm, they can only browse. Once you confirm, they can like products and chat with sellers. Only adults can buy paid features or sell.',
      '',
      `Confirm or decline here (the link works for ${days} days):`,
      link,
      '',
      `What we collect and why: ${privacyUrl}. We use saved preferences and swipe history to order listings.`,
      `If you did not expect this email, you can ignore it, or reply to ${SUPPORT_EMAIL} and we will delete the account.`,
      '',
      'Window',
    ].join('\n'),
  }
}

type PageState =
  | { state: 'ask'; name: string; token: string; privacyUrl: string; error?: string }
  | { state: 'agreed' | 'declined'; name: string }
  | { state: 'invalid' | 'expired' }

/** Self-contained, accessible HTML page for the guardian (Window colours, no external assets). */
export function guardianPage(p: PageState): string {
  const name = 'name' in p ? escapeHtml(p.name) : ''
  let body = ''
  if (p.state === 'ask') {
    body = `
      <h1>Confirm ${name}'s Window account</h1>
      <p>${name} signed up for Window, a local marketplace where people swipe on products from nearby sellers and chat with them. They said they are 13 to 17 years old.</p>
      <p>If you agree, they can like products and chat with sellers. Only adults can buy paid features or sell. Window uses preferences and swipe history to order listings. Read the <a href="${escapeHtml(p.privacyUrl)}">privacy policy</a>.</p>
      ${p.error ? `<p role="alert" class="err">${escapeHtml(p.error)}</p>` : ''}
      <form method="post">
        <input type="hidden" name="token" value="${escapeHtml(p.token)}">
        <p class="check"><input type="checkbox" id="confirm" name="confirm" value="yes"><label for="confirm">I am ${name}'s parent or legal guardian and I agree to them using Window.</label></p>
        <button type="submit" name="decision" value="agree">I agree</button>
        <button type="submit" name="decision" value="decline" class="secondary">I do not agree, delete the account</button>
      </form>`
  } else if (p.state === 'agreed') {
    body = `<h1>Thank you</h1><p>${name}'s account is confirmed. You can withdraw consent at any time by writing to <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`
  } else if (p.state === 'declined') {
    body = `<h1>Understood</h1><p>${name} can't use Window's account features, and we will delete the account and its data.</p>`
  } else {
    body = `<h1>This link has expired or is not valid</h1><p>Ask your child to send a new confirmation email from the Window app, or write to <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Window · Parent or guardian consent</title>
<style>
body{margin:0;background:#f2f3f1;color:#201e1d;font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:560px;margin:32px auto;padding:24px;background:#fff;border:2px solid #bab6b6;border-radius:12px}
h1{color:#00566d;font-size:26px;line-height:1.2;margin:0 0 12px}
a{color:#006786}
.check{display:flex;gap:10px;align-items:flex-start}.check input{width:22px;height:22px;margin-top:3px}
button{display:block;width:100%;min-height:48px;margin-top:12px;border-radius:12px;border:2px solid #00566d;background:#00566d;color:#fff;font:700 16px system-ui;text-transform:uppercase;letter-spacing:.05em;cursor:pointer}
button.secondary{background:#fff;color:#b91c1c;border-color:#7d7979}
:focus-visible{outline:3px solid #0088b0;outline-offset:2px}
.err{border:2px solid #b91c1c;background:#fbe9e9;color:#8f1414;padding:8px 12px;border-radius:12px;font-weight:700}
</style></head><body><main>${body}</main></body></html>`
}

function sameHex(expected: string, given: string) {
  const a = Buffer.from(expected)
  const b = Buffer.from(String(given))
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Razorpay Checkout signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret). */
export function validCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  if (!secret || !signature) return false
  return sameHex(createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'), signature)
}

/** Razorpay webhook signature: HMAC-SHA256(raw body, webhook secret). */
export function validWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!secret || !signature) return false
  return sameHex(createHmac('sha256', secret).update(rawBody).digest('hex'), signature)
}

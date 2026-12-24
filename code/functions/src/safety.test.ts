import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { currentGuardian, escapeHtml, guardianPage, validCheckoutSignature, validWebhookSignature } from './safety.js'

test('checkout signatures must match the order, payment and secret', () => {
  const sig = createHmac('sha256', 'shh').update('order_1|pay_1').digest('hex')
  assert.equal(validCheckoutSignature('order_1', 'pay_1', sig, 'shh'), true)
  assert.equal(validCheckoutSignature('order_2', 'pay_1', sig, 'shh'), false)
  assert.equal(validCheckoutSignature('order_1', 'pay_2', sig, 'shh'), false)
  assert.equal(validCheckoutSignature('order_1', 'pay_1', sig, 'other'), false)
  assert.equal(validCheckoutSignature('order_1', 'pay_1', sig, ''), false)
  assert.equal(validCheckoutSignature('order_1', 'pay_1', 'short', 'shh'), false)
})

test('webhook signatures cover the raw body', () => {
  const body = Buffer.from('{"event":"payment.captured"}')
  const sig = createHmac('sha256', 'hook').update(body).digest('hex')
  assert.equal(validWebhookSignature(body, sig, 'hook'), true)
  assert.equal(validWebhookSignature(Buffer.from('{"event":"payment.captured" }'), sig, 'hook'), false)
  assert.equal(validWebhookSignature(body, sig, ''), false)
})

test('guardian page escapes names and needs a deliberate POST', () => {
  const html = guardianPage({ state: 'ask', name: '<script>x</script>', token: 'a'.repeat(48), privacyUrl: 'https://w.example/privacy' })
  assert.ok(!html.includes('<script>x'))
  assert.ok(html.includes(escapeHtml('<script>x</script>')))
  assert.match(html, /method="post"/)
  assert.match(html, /name="confirm"/)
})

test('guardian links expire on resend, address change, acceptance or refusal', () => {
  const link = { email: 'parent@example.org', requestId: 'one' }
  const user = { ageGroup: 'teen', guardianStatus: 'pending', guardianRequestId: 'one', guardianEmail: link.email }
  assert.equal(currentGuardian(user, link), true)
  assert.equal(currentGuardian(user, undefined), false)
  for (const change of [{ guardianEmail: 'other@example.org' }, { guardianRequestId: 'two' }, { guardianStatus: 'verified' }, { guardianStatus: 'declined' }]) {
    assert.equal(currentGuardian({ ...user, ...change }, link), false)
  }
})

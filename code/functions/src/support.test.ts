import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assistantMayResolve, escalationEmail, isOverdue, parseAssistant, toGeminiContents, type TicketInfo } from './support.js'

const ticket: TicketInfo = {
  uid: 'u1',
  userName: 'Asha',
  role: 'buyer',
  category: 'super_swipe_refund',
  subject: 'Kurta was sold offline',
  relatedLikeId: 'u1_p1',
  relatedProductTitle: 'Kurta',
  status: 'open',
  resolvedBy: null,
  disputed: false,
  createdAtMs: 0,
}

test('history becomes alternating Gemini turns starting with the user', () => {
  const turns = toGeminiContents([
    { sender: 'system', body: 'note' },
    { sender: 'assistant', body: 'stray' },
    { sender: 'customer', body: 'hi' },
    { sender: 'customer', body: 'still there?' },
    { sender: 'assistant', body: 'yes' },
  ])
  assert.deepEqual(turns, [
    { role: 'user', parts: [{ text: 'hi\n\nstill there?' }] },
    { role: 'model', parts: [{ text: 'yes' }] },
  ])
})

test('parses JSON replies and never resolves on malformed output', () => {
  assert.deepEqual(parseAssistant('{"reply":"Done","resolved":true}'), { reply: 'Done', resolved: true })
  assert.deepEqual(parseAssistant('```json\n{"reply":"Ok","resolved":false}\n```'), { reply: 'Ok', resolved: false })
  assert.deepEqual(parseAssistant('not json, resolved: true'), { reply: 'not json, resolved: true', resolved: false })
  assert.deepEqual(parseAssistant('{"reply":"","resolved":true}'), { reply: '', resolved: false })
})

test('the assistant cannot close data requests or reports', () => {
  assert.equal(assistantMayResolve('super_swipe_refund', true), true)
  assert.equal(assistantMayResolve('data_request', true), false)
  assert.equal(assistantMayResolve('report', true), false)
  assert.equal(assistantMayResolve('other', false), false)
})

test('only open tickets older than the window are overdue', () => {
  const h = 3_600_000
  assert.equal(isOverdue({ status: 'open', createdAtMs: 0 }, 12 * h, 12), true)
  assert.equal(isOverdue({ status: 'open', createdAtMs: 0 }, 11 * h, 12), false)
  assert.equal(isOverdue({ status: 'escalated', createdAtMs: 0 }, 20 * h, 12), false)
  assert.equal(isOverdue({ status: 'resolved', createdAtMs: 0 }, 20 * h, 12), false)
  assert.equal(isOverdue({ status: 'open', createdAtMs: null }, 20 * h, 12), false)
})

test('escalation email names the ticket, customer and conversation', () => {
  const mail = escalationEmail('abcdef123', ticket, 'dispute', 'asha@example.com', [{ sender: 'customer', body: 'Not fixed', at: '2026-12-07T10:00:00Z' }], 12)
  assert.match(mail.subject, /^\[Window T-ABCDEF\] Customer says the assistant wrongly marked it resolved/)
  assert.match(mail.text, /Account ID: u1/)
  assert.match(mail.text, /Email: asha@example.com/)
  assert.match(mail.text, /Customer: Not fixed/)
})

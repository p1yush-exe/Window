import { test } from 'node:test'
import assert from 'node:assert/strict'
import { supportAlert, ticketNumber } from './support.js'

test('the mailbox and customer see the same ticket number', () => {
  assert.equal(ticketNumber('abcd345678'), 'T-ABCD34')
  const mail = supportAlert('abcd345678')
  assert.match(mail.subject, /T-ABCD34/)
  assert.match(mail.text, /supportTickets\/abcd345678/)
})

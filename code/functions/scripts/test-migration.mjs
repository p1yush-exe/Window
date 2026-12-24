// Test fixtures belong exclusively in disposable local Firestore.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

if (!['127.0.0.1:8080', 'localhost:8080'].includes(process.env.FIRESTORE_EMULATOR_HOST)) {
  throw new Error('Run inside the local Firestore emulator only.')
}
const projectId = 'window-dev'
const db = getFirestore(initializeApp({ projectId }))
const migrate = fileURLToPath(new URL('../lib/functions/src/migrate.js', import.meta.url))
const run = (...args) => {
  const result = spawnSync(process.execPath, [migrate, '--project', projectId, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr + result.stdout)
}
const item = db.collection('products').doc()
const hidden = db.collection('products').doc()
const like = db.collection('likes').doc('buyer_' + item.id)
try {
  await item.create({ claimedBy: 'buyer', claimedByName: 'Buyer', claimedAt: new Date(), vendorId: 'seller' })
  await hidden.create({ moderation: 'hidden' })
  await like.create({ productId: item.id, buyerUid: 'buyer', vendorId: 'seller', type: 'super', status: 'accepted' })
  run()
  assert.equal((await item.get()).get('claimedBy'), 'buyer')
  run('--apply')
  const data = (await item.get()).data()
  for (const key of ['claimedBy', 'claimedAt', 'claimedByName']) assert.ok(!(key in data))
  assert.equal(data.reserved, true)
  assert.equal(data.moderation, 'review')
  assert.equal((await like.get()).get('reservationActive'), true)
  assert.equal((await hidden.get()).get('moderation'), 'hidden')
  run('--apply')
  assert.deepEqual((await item.get()).data(), data)
  console.log('Legacy listing migration passed')
} finally {
  await Promise.all([item.delete(), hidden.delete(), like.delete()])
  await db.terminate()
}

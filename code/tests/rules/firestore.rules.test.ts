import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore'

const PROJECT = 'window-rules-test'
const BUYER = 'buyer1'
const VENDOR = 'vendor1'
const OTHER = 'other1'
const TEEN = 'teen1'
const SHOP = 'shop1'
const PRODUCT = 'prod1'
const LIKE = `${BUYER}_${PRODUCT}`

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(async () => {
  await env.cleanup()
})

const user = (role: 'buyer' | 'vendor', name: string, hasShop = false) => ({ role, displayName: name, avatarUrl: null, swipes: 5, superSwipes: 2, lastDailyGrant: null, appBonusGranted: false, hasShop, ageGroup: 'adult', guardianStatus: 'not_needed' })
const newUser = (name: string, extra: Record<string, unknown> = {}) => ({ role: 'buyer', displayName: name, avatarUrl: null, swipes: 5, superSwipes: 0, lastDailyGrant: '2026-12-07', appBonusGranted: false, hasShop: false, ageGroup: 'adult', guardianStatus: 'not_needed', guardianEmail: null, ...extra })
const shopData = { ownerUid: VENDOR, name: 'Shop', description: '', tags: ['shoes'], website: null, storefrontUrl: null, logoUrl: null, location: null, autoMessage: '', autoMatchUntil: null, theme: { frame: 'none', badge: null }, decorations: [] as string[] }

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users', BUYER), user('buyer', 'Buyer'))
    await setDoc(doc(db, 'users', VENDOR), user('vendor', 'Vendor', true))
    await setDoc(doc(db, 'users', OTHER), user('buyer', 'Other'))
    await setDoc(doc(db, 'users', TEEN), { ...user('buyer', 'Teen'), ageGroup: 'teen', guardianStatus: 'pending', guardianEmail: 'parent@example.com' })
    await setDoc(doc(db, 'vendors', VENDOR), { ownerUid: VENDOR, ownerName: 'Vendor', ownerPhone: '', ownerEmail: 'v@x', phoneVerified: true, emailVerified: true, verified: false, tokens: 1, uploadsRemaining: 0, paymentIds: { upi: '', bank: '' }, primaryShopId: SHOP })
    await setDoc(doc(db, 'shops', SHOP), shopData)
    await setDoc(doc(db, 'products', PRODUCT), { productCode: 'WN-AAAAAA', vendorId: VENDOR, vendorName: 'Vendor', shopId: SHOP, shopName: 'Shop', title: 'Kurta', description: '', tags: ['kurta'], category: 'kurta', priceMin: 500, priceMax: 900, price: 500, currency: 'INR', imageUrls: [], availability: 'in_stock', paymentModes: ['upi'], superOnly: false, geohash: 'ttq8', vendorTags: ['shoes'] })
  })
})

const as = (uid: string | null) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore())

const likeData = (type: 'swipe' | 'super', status: 'pending' | 'accepted', productId = PRODUCT) => ({
  buyerUid: BUYER, buyerName: 'Buyer', vendorId: VENDOR, shopId: SHOP, productId, productTitle: 'Kurta', productImage: null, type, status, createdAt: serverTimestamp(), decidedAt: null,
})
const matchData = (productId = PRODUCT) => ({
  buyerUid: BUYER, buyerName: 'Buyer', vendorId: VENDOR, vendorName: 'Vendor', shopId: SHOP, shopName: 'Shop', productId, productTitle: 'Kurta', productImage: null, productAvailability: 'in_stock', likeType: 'swipe', autoMessage: null,
  createdAt: serverTimestamp(), swipeClientTs: 1, lastMessageAt: serverTimestamp(), lastMessageText: '', lastMessageSender: null, unread: { [BUYER]: 0, [VENDOR]: 0 },
})

async function seedAccepted() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'likes', LIKE), likeData('swipe', 'accepted'))
    await setDoc(doc(db, 'matches', LIKE), matchData())
  })
}

describe('profiles, balances and age', () => {
  it('a new profile starts with only the free daily swipes', async () => {
    await assertSucceeds(setDoc(doc(as('new1'), 'users', 'new1'), newUser('N')))
    await assertFails(setDoc(doc(as('new2'), 'users', 'new2'), newUser('N', { superSwipes: 5 })))
    await assertFails(setDoc(doc(as('new3'), 'users', 'new3'), newUser('N', { swipes: 500 })))
    await assertFails(setDoc(doc(as('new4'), 'users', 'new4'), newUser('N', { role: 'admin' })))
  })
  it('nobody can set their own balances or grants', async () => {
    await assertFails(updateDoc(doc(as(BUYER), 'users', BUYER), { swipes: 100 }))
    await assertFails(updateDoc(doc(as(BUYER), 'users', BUYER), { superSwipes: 100 }))
    await assertFails(updateDoc(doc(as(BUYER), 'users', BUYER), { lastDailyGrant: '1999-01-01' }))
    await assertFails(updateDoc(doc(as(VENDOR), 'users', BUYER), { superSwipes: 3 }))
    await assertSucceeds(updateDoc(doc(as(BUYER), 'users', BUYER), { displayName: 'B', interests: ['a', 'b'] }))
    await assertFails(updateDoc(doc(as(BUYER), 'users', BUYER), { role: 'vendor' }))
    await assertFails(updateDoc(doc(as(BUYER), 'users', BUYER), { interests: ['a', 'b', 'c', 'd'] }))
  })
  it('13–17s sign up pending a guardian, and cannot confirm themselves', async () => {
    await assertSucceeds(setDoc(doc(as('t1'), 'users', 't1'), newUser('T', { ageGroup: 'teen', guardianStatus: 'pending', guardianEmail: 'mum@example.com' })))
    await assertFails(setDoc(doc(as('t2'), 'users', 't2'), newUser('T', { ageGroup: 'teen', guardianStatus: 'verified', guardianEmail: 'mum@example.com' })))
    await assertFails(setDoc(doc(as('t3'), 'users', 't3'), newUser('T', { ageGroup: 'teen', guardianStatus: 'pending', guardianEmail: 'nope' })))
    await assertFails(setDoc(doc(as('t4'), 'users', 't4'), newUser('T', { ageGroup: 'child' })))
    await assertFails(updateDoc(doc(as(TEEN), 'users', TEEN), { guardianStatus: 'verified' }))
    await assertFails(updateDoc(doc(as(TEEN), 'users', TEEN), { ageGroup: 'adult', guardianStatus: 'not_needed' }))
    await assertSucceeds(updateDoc(doc(as(TEEN), 'users', TEEN), { guardianEmail: 'dad@example.com' }))
  })
  it('a pending teen cannot open a shop or chat', async () => {
    await assertFails(setDoc(doc(as(TEEN), 'vendors', TEEN), { ownerUid: TEEN, ownerName: 'Teen', tokens: 1, uploadsRemaining: 0, verified: false }))
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'matches', `${TEEN}_${PRODUCT}`), { ...matchData(), buyerUid: TEEN })
    })
    await assertFails(setDoc(doc(as(TEEN), 'matches', `${TEEN}_${PRODUCT}`, 'messages', 'm1'), { senderUid: TEEN, body: 'hi', clientTs: 1, createdAt: serverTimestamp() }))
  })
})

describe('privacy of profiles and owner details', () => {
  it('only the owner reads a profile (email, phone and location live there)', async () => {
    await assertSucceeds(getDoc(doc(as(BUYER), 'users', BUYER)))
    await assertFails(getDoc(doc(as(VENDOR), 'users', BUYER)))
    await assertFails(getDoc(doc(as(null), 'users', BUYER)))
  })
  it('only the owner reads seller contact details', async () => {
    await assertSucceeds(getDoc(doc(as(VENDOR), 'vendors', VENDOR)))
    await assertFails(getDoc(doc(as(BUYER), 'vendors', VENDOR)))
    await assertFails(getDoc(doc(as(null), 'vendors', VENDOR)))
  })
})

describe('vendors and shops', () => {
  it('shops are created by their owner, with nothing paid for', async () => {
    await assertSucceeds(setDoc(doc(as(VENDOR), 'shops', 'shop2'), { ...shopData, name: 'Second' }))
    await assertFails(setDoc(doc(as(VENDOR), 'shops', 'shop3'), { ...shopData, ownerUid: OTHER }))
    await assertFails(setDoc(doc(as(BUYER), 'shops', 'shop4'), { ...shopData, ownerUid: BUYER }))
    await assertFails(setDoc(doc(as(VENDOR), 'shops', 'shop5'), { ...shopData, tags: ['a', 'b', 'c', 'd'] }))
    await assertFails(setDoc(doc(as(VENDOR), 'shops', 'shop6'), { ...shopData, decorations: ['frame-lime'] }))
    await assertFails(setDoc(doc(as(VENDOR), 'shops', 'shop7'), { ...shopData, autoMatchUntil: Timestamp.fromMillis(Date.now() + 3600_000) }))
  })
  it('auto-matcher time and decorations are not self-service; themes need an owned decoration', async () => {
    await assertFails(updateDoc(doc(as(VENDOR), 'shops', SHOP), { autoMatchUntil: Timestamp.fromMillis(Date.now() + 3600_000) }))
    await assertFails(updateDoc(doc(as(VENDOR), 'shops', SHOP), { decorations: ['frame-lime'] }))
    await assertFails(updateDoc(doc(as(VENDOR), 'shops', SHOP), { theme: { frame: 'lime', badge: null } }))
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), 'shops', SHOP), { decorations: ['frame-lime', 'badge-studio'] }))
    await assertSucceeds(updateDoc(doc(as(VENDOR), 'shops', SHOP), { theme: { frame: 'lime', badge: 'Studio' } }))
    await assertFails(updateDoc(doc(as(VENDOR), 'shops', SHOP), { theme: { frame: 'bone', badge: null } }))
  })
  it('tokens and uploads only go down; verified cannot be self-set', async () => {
    await assertFails(updateDoc(doc(as(VENDOR), 'vendors', VENDOR), { verified: true }))
    await assertFails(updateDoc(doc(as(VENDOR), 'vendors', VENDOR), { tokens: 5 }))
    await assertFails(updateDoc(doc(as(VENDOR), 'vendors', VENDOR), { uploadsRemaining: 50 }))
    await assertFails(updateDoc(doc(as(VENDOR), 'vendors', VENDOR), { tokens: -1 }))
    await assertSucceeds(updateDoc(doc(as(VENDOR), 'vendors', VENDOR), { ownerName: 'V2' }))
  })
  it('a new seller profile starts with one free token', async () => {
    const v = { ownerUid: OTHER, ownerName: 'O', ownerPhone: '', ownerEmail: 'o@x', phoneVerified: false, emailVerified: false, verified: false, uploadsRemaining: 0, paymentIds: { upi: '', bank: '' }, primaryShopId: null }
    await assertFails(setDoc(doc(as(OTHER), 'vendors', OTHER), { ...v, tokens: 50 }))
    await assertSucceeds(setDoc(doc(as(OTHER), 'vendors', OTHER), { ...v, tokens: 1 }))
  })
})

describe('products', () => {
  const base = { productCode: 'WN-CCCCCC', vendorId: VENDOR, vendorName: 'Vendor', shopId: SHOP, shopName: 'Shop', title: 'Shoes', description: '', tags: ['shoes'], category: 'shoes', priceMin: null, priceMax: null, price: null, currency: 'INR', imageUrls: [], availability: 'in_stock', paymentModes: ['cash'], superOnly: false, geohash: null, vendorTags: ['shoes'] }
  function listing(id: string, data: Record<string, unknown>, spend = true) {
    const db = as(VENDOR)
    const batch = writeBatch(db)
    batch.set(doc(db, 'products', id), data)
    if (spend) batch.update(doc(db, 'vendors', VENDOR), { tokens: 0, uploadsRemaining: 9 })
    return batch.commit()
  }
  it('every listing spends one upload, in the owner\'s own shop', async () => {
    await assertFails(listing('p1', base, false))
    await assertSucceeds(listing('p2', base))
  })
  it('cannot be created hidden-proof, in someone else\'s shop, or by a buyer', async () => {
    await assertFails(listing('p3', { ...base, tags: ['a', 'b', 'c', 'd'] }))
    await assertFails(listing('p4', { ...base, moderation: null, claimedBy: BUYER }))
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'shops', 'foreign'), { ...shopData, ownerUid: OTHER }))
    await assertFails(listing('p5', { ...base, shopId: 'foreign' }))
    await assertFails(setDoc(doc(as(BUYER), 'products', 'p6'), { ...base, vendorId: BUYER }))
  })
  it('anyone can read; only the owner edits; moderation stays with the Window team', async () => {
    await assertSucceeds(getDoc(doc(as(null), 'products', PRODUCT)))
    await assertFails(updateDoc(doc(as(BUYER), 'products', PRODUCT), { title: 'Hacked' }))
    await assertSucceeds(updateDoc(doc(as(VENDOR), 'products', PRODUCT), { availability: 'low' }))
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), 'products', PRODUCT), { moderation: 'hidden' }))
    await assertFails(updateDoc(doc(as(VENDOR), 'products', PRODUCT), { moderation: null }))
  })
  it('buyers cannot claim; the seller can only release a claim', async () => {
    await assertFails(updateDoc(doc(as(BUYER), 'products', PRODUCT), { claimedBy: BUYER }))
    await assertFails(updateDoc(doc(as(VENDOR), 'products', PRODUCT), { claimedBy: OTHER }))
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), 'products', PRODUCT), { claimedBy: BUYER }))
    await assertSucceeds(updateDoc(doc(as(VENDOR), 'products', PRODUCT), { claimedBy: null, claimedByName: null, claimedAt: null }))
  })
})

describe('likes and matches', () => {
  it('clients cannot create likes or super-swipe matches: the swipe function does', async () => {
    await assertFails(setDoc(doc(as(BUYER), 'likes', LIKE), likeData('swipe', 'pending')))
    const db = as(BUYER)
    const batch = writeBatch(db)
    batch.set(doc(db, 'likes', LIKE), likeData('super', 'accepted'))
    batch.set(doc(db, 'matches', LIKE), { ...matchData(), likeType: 'super' })
    batch.update(doc(db, 'products', PRODUCT), { claimedBy: BUYER, claimedByName: 'Buyer', claimedAt: serverTimestamp() })
    await assertFails(batch.commit())
  })
  it('a right swipe record cannot be faked; left swipes are fine', async () => {
    await assertSucceeds(setDoc(doc(as(BUYER), 'users', BUYER, 'swipes', PRODUCT), { direction: 'left', clientTs: 1 }))
    await assertFails(setDoc(doc(as(BUYER), 'users', BUYER, 'swipes', 'x'), { direction: 'right', clientTs: 1 }))
  })
  it('the seller accepts a pending like by creating the match; others cannot', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'likes', LIKE), likeData('swipe', 'pending')))
    await assertFails(updateDoc(doc(as(OTHER), 'likes', LIKE), { status: 'accepted' }))
    await assertFails(updateDoc(doc(as(BUYER), 'likes', LIKE), { type: 'super', status: 'accepted' }))
    await assertFails(updateDoc(doc(as(VENDOR), 'likes', LIKE), { status: 'accepted', refunded: true }))
    const db = as(VENDOR)
    const batch = writeBatch(db)
    batch.update(doc(db, 'likes', LIKE), { status: 'accepted', decidedAt: serverTimestamp() })
    batch.set(doc(db, 'matches', LIKE), matchData())
    await assertSucceeds(batch.commit())
  })
  it('only participants read matches and likes', async () => {
    await seedAccepted()
    await assertSucceeds(getDoc(doc(as(BUYER), 'matches', LIKE)))
    await assertSucceeds(getDoc(doc(as(VENDOR), 'likes', LIKE)))
    await assertFails(getDoc(doc(as(OTHER), 'matches', LIKE)))
    await assertSucceeds(getDocs(query(collection(as(VENDOR), 'likes'), where('vendorId', '==', VENDOR))))
    await assertFails(getDocs(query(collection(as(OTHER), 'likes'), where('vendorId', '==', VENDOR))))
  })
})

describe('messages', () => {
  beforeEach(seedAccepted)
  it('participants chat; outsiders cannot; sender cannot be spoofed', async () => {
    await assertSucceeds(setDoc(doc(as(BUYER), 'matches', LIKE, 'messages', 'm1'), { senderUid: BUYER, body: 'hi', clientTs: 1, createdAt: serverTimestamp() }))
    await assertSucceeds(setDoc(doc(as(VENDOR), 'matches', LIKE, 'messages', 'm2'), { senderUid: VENDOR, body: 'hello', clientTs: 2, createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as(OTHER), 'matches', LIKE, 'messages', 'm3'), { senderUid: OTHER, body: 'spam', clientTs: 3, createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as(BUYER), 'matches', LIKE, 'messages', 'm4'), { senderUid: VENDOR, body: 'x', clientTs: 1, createdAt: serverTimestamp() }))
  })
})

describe('money is server-only', () => {
  it('clients cannot record purchases, orders or refunds', async () => {
    await assertFails(setDoc(doc(as(BUYER), 'purchases', 'x1'), { uid: BUYER, kind: 'swipes', qty: 10, amount: 350, createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as(BUYER), 'orders', 'o1'), { uid: BUYER, status: 'paid' }))
    await seedAccepted()
    await assertFails(setDoc(doc(as(VENDOR), 'refunds', LIKE), { likeId: LIKE, buyerUid: BUYER, vendorId: VENDOR }))
  })
  it('people read only their own orders and purchases', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'orders', 'o2'), { uid: BUYER, status: 'paid' })
      await setDoc(doc(ctx.firestore(), 'purchases', 'o2'), { uid: BUYER, kind: 'swipes' })
    })
    await assertSucceeds(getDoc(doc(as(BUYER), 'orders', 'o2')))
    await assertFails(getDoc(doc(as(OTHER), 'orders', 'o2')))
    await assertFails(getDoc(doc(as(OTHER), 'purchases', 'o2')))
  })
  it('vendors may notify matched buyers of availability; nobody fakes a refund or super-swipe alert', async () => {
    await seedAccepted()
    const payload = { type: 'availability', matchId: LIKE, productId: PRODUCT, title: 'Kurta', body: 'low', read: false, createdAt: serverTimestamp() }
    await assertSucceeds(setDoc(doc(as(VENDOR), 'users', BUYER, 'notifications', 'n1'), payload))
    await assertFails(setDoc(doc(as(VENDOR), 'users', OTHER, 'notifications', 'n2'), payload))
    await assertFails(setDoc(doc(as(OTHER), 'users', BUYER, 'notifications', 'n3'), payload))
    await assertFails(setDoc(doc(as(VENDOR), 'users', BUYER, 'notifications', 'n4'), { ...payload, type: 'refund' }))
  })
})

describe('reports', () => {
  const report = (reporter: string, targetId = PRODUCT, extra: Record<string, unknown> = {}) => ({ reporterUid: reporter, targetType: 'product', targetId, targetLabel: 'Kurta', reason: 'Prohibited item', details: '', status: 'open', createdAt: serverTimestamp(), ...extra })
  it('one report per person per thing, private to the reporter', async () => {
    await assertSucceeds(setDoc(doc(as(BUYER), 'reports', `${BUYER}_product_${PRODUCT}`), report(BUYER)))
    await assertFails(setDoc(doc(as(BUYER), 'reports', `${BUYER}_product_${PRODUCT}`), report(BUYER)))
    await assertFails(setDoc(doc(as(BUYER), 'reports', 'random'), report(BUYER)))
    await assertFails(setDoc(doc(as(BUYER), 'reports', `${OTHER}_product_${PRODUCT}`), report(OTHER)))
    await assertFails(setDoc(doc(as(BUYER), 'reports', `${BUYER}_user_${BUYER}`), report(BUYER, BUYER, { targetType: 'user' })))
    await assertSucceeds(getDoc(doc(as(BUYER), 'reports', `${BUYER}_product_${PRODUCT}`)))
    await assertFails(getDoc(doc(as(VENDOR), 'reports', `${BUYER}_product_${PRODUCT}`)))
  })
})

describe('support tickets', () => {
  const ticket = (uid = BUYER) => ({
    uid, userName: 'Buyer', role: 'buyer', category: 'super_swipe_refund', subject: 'Not refunded', relatedLikeId: LIKE, relatedProductTitle: 'Kurta',
    status: 'open', resolvedBy: null, disputed: false, aiConsent: true, assistantTyping: false, escalatedAt: null,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), lastMessageAt: serverTimestamp(),
  })
  const msg = (sender = 'customer') => ({ sender, body: 'The seller sold it offline', clientTs: 1, createdAt: serverTimestamp() })

  it('a customer opens a ticket with its first message, for themselves only', async () => {
    const db = as(BUYER)
    const batch = writeBatch(db)
    batch.set(doc(db, 'supportTickets', 't1'), ticket())
    batch.set(doc(db, 'supportTickets', 't1', 'messages', 'm1'), msg())
    await assertSucceeds(batch.commit())
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 't2'), ticket(OTHER)))
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 't3'), { ...ticket(), status: 'resolved' }))
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 't4'), { ...ticket(), aiConsent: false }))
  })
  it('only the owner reads it; customers cannot post as the assistant', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'supportTickets', 't1'), ticket()))
    await assertSucceeds(getDoc(doc(as(BUYER), 'supportTickets', 't1')))
    await assertFails(getDoc(doc(as(OTHER), 'supportTickets', 't1')))
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 't1', 'messages', 'm2'), msg('assistant')))
    await assertFails(setDoc(doc(as(OTHER), 'supportTickets', 't1', 'messages', 'm3'), msg()))
  })
  it('the customer can close it, but cannot pretend the assistant did', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'supportTickets', 't1'), ticket()))
    await assertFails(updateDoc(doc(as(BUYER), 'supportTickets', 't1'), { status: 'resolved', resolvedBy: 'assistant' }))
    await assertSucceeds(updateDoc(doc(as(BUYER), 'supportTickets', 't1'), { status: 'resolved', resolvedBy: 'customer', resolvedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 't1', 'messages', 'm4'), msg()))
  })
  it('a wrong AI resolution can be reported, which reopens it for a person', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'supportTickets', 't1'), { ...ticket(), status: 'resolved', resolvedBy: 'assistant' }))
    await assertFails(updateDoc(doc(as(OTHER), 'supportTickets', 't1'), { status: 'escalated', disputed: true }))
    await assertSucceeds(updateDoc(doc(as(BUYER), 'supportTickets', 't1'), { status: 'escalated', disputed: true, disputedAt: serverTimestamp() }))
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'supportTickets', 't2'), { ...ticket(), status: 'resolved', resolvedBy: 'customer' }))
    await assertFails(updateDoc(doc(as(BUYER), 'supportTickets', 't2'), { status: 'escalated', disputed: true }))
  })
})

describe('account deletion is approved by staff only', () => {
  it('customers cannot approve their own deletion', async () => {
    const t = { uid: BUYER, userName: 'Buyer', role: 'buyer', category: 'account_deletion', subject: 'Delete', relatedLikeId: null, relatedProductTitle: null, status: 'open', resolvedBy: null, disputed: false, aiConsent: true, escalatedAt: null, createdAt: serverTimestamp() }
    await assertFails(setDoc(doc(as(BUYER), 'supportTickets', 'd1'), { ...t, deletionApproved: true }))
    await assertSucceeds(setDoc(doc(as(BUYER), 'supportTickets', 'd2'), t))
    await assertFails(updateDoc(doc(as(BUYER), 'supportTickets', 'd2'), { deletionApproved: true }))
  })
})

describe('reviews', () => {
  it('require a match and a valid rating', async () => {
    const base = { buyerUid: BUYER, buyerName: 'Buyer', vendorId: VENDOR, productId: PRODUCT, productTitle: 'Kurta', body: 'nice', createdAt: serverTimestamp() }
    await assertFails(setDoc(doc(as(BUYER), 'reviews', LIKE), { ...base, rating: 5 }))
    await seedAccepted()
    await assertFails(setDoc(doc(as(BUYER), 'reviews', LIKE), { ...base, rating: 6 }))
    await assertSucceeds(setDoc(doc(as(BUYER), 'reviews', LIKE), { ...base, rating: 4 }))
    await assertFails(updateDoc(doc(as(VENDOR), 'reviews', LIKE), { rating: 5 }))
  })
})

/**
 * Seeds demo sellers (owner + shop), products and a demo shopper.
 *   pnpm seed:emu  -> local emulators (.env.emulator)
 * Hosted projects are never seeded.
 * Runs with the web SDK as each seller so security rules are exercised.
 * Safe to re-run: accounts are reused, shops and products are keyed by slug.
 */
import { POLICY_VERSION } from '../src/legal/policy'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { geohashForLocation } from 'geofire-common'

const env = (k: string, fallback = '') => process.env[k] ?? fallback
if (env('VITE_USE_EMULATOR') !== 'true' || env('VITE_FIREBASE_PROJECT_ID') !== 'window-dev') {
  throw new Error('Demo data requires the window-dev emulators.')
}
const app = initializeApp({ apiKey: env('VITE_FIREBASE_API_KEY', 'demo-key'), authDomain: env('VITE_FIREBASE_AUTH_DOMAIN', 'localhost'), projectId: env('VITE_FIREBASE_PROJECT_ID', 'window-dev'), appId: env('VITE_FIREBASE_APP_ID', 'demo') })
const auth = getAuth(app)
const db = getFirestore(app)
const functions = getFunctions(app, env('VITE_FUNCTIONS_REGION', 'asia-south1'))
if (env('VITE_USE_EMULATOR') === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
}

export const DEMO_PASSWORD = 'window123'

type Avail = 'in_stock' | 'low' | 'out_of_stock'
interface SeedProduct { slug: string; title: string; description: string; priceMin: number | null; priceMax: number | null; category: string; tags: string[]; paymentModes: string[]; superOnly: boolean; query: string[]; availability?: Avail }
interface SeedVendor { email: string; owner: string; name: string; description: string; tags: string[]; website: string | null; location: { lat: number; lng: number; address: string }; ownerPhone: string; autoMessage: string; products: SeedProduct[] }

const here = path.dirname(fileURLToPath(import.meta.url))
const { vendors } = JSON.parse(readFileSync(path.join(here, 'catalog.json'), 'utf8')) as { vendors: SeedVendor[] }
const imagesPath = path.join(here, 'seed-images.json')
const images: Record<string, string[]> = existsSync(imagesPath) ? JSON.parse(readFileSync(imagesPath, 'utf8')) : {}
// No third-party placeholder service: products without a photo show the app's text filler.
const imageUrls = (p: SeedProduct) => (images[p.slug]?.length ? images[p.slug]! : [])
const code = (slug: string) => 'WN-' + slug.toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(6, 'X').slice(0, 6)

async function signInOrCreate(email: string) {
  try {
    return (await signInWithEmailAndPassword(auth, email, DEMO_PASSWORD)).user
  } catch {
    return (await createUserWithEmailAndPassword(auth, email, DEMO_PASSWORD)).user
  }
}

async function seedVendor(v: SeedVendor, vendorIndex: number) {
  const user = await signInOrCreate(v.email)
  const uid = user.uid
  const shopId = `shop-${uid.slice(0, 8)}`
  // Everything below goes through the same security rules as the app: new profiles start
  // with the free balances only, and each listing spends one upload.
  if (!(await getDoc(doc(db, 'users', uid))).exists()) {
    await setDoc(doc(db, 'users', uid), { role: 'vendor', displayName: v.owner, username: v.owner.toLowerCase().replace(/[^a-z0-9]/g, ''), email: v.email, avatarUrl: null, location: null, interests: [], swipes: 5, superSwipes: 0, lastDailyGrant: null, appBonusGranted: false, hasShop: true, consent: { termsVersion: POLICY_VERSION, privacyVersion: POLICY_VERSION, agreedAt: Date.now() }, ageGroup: 'adult', guardianStatus: 'not_needed', guardianEmail: null, createdAt: serverTimestamp() })
  }
  if (!(await getDoc(doc(db, 'vendors', uid))).exists()) {
    await httpsCallable(functions, 'requestSellerCode')({ phone: v.ownerPhone })
    await httpsCallable(functions, 'verifySeller')({ phone: v.ownerPhone, ownerName: v.owner, code: '123456' })
    await setDoc(doc(db, 'vendors', uid), { primaryShopId: shopId }, { merge: true })
  }
  const storefront = (images[v.products[0]!.slug] ?? [])[0] ?? null
  const area = v.location.address.split(',')[0]!.trim()
  if (!(await getDoc(doc(db, 'shops', shopId))).exists()) {
    await setDoc(doc(db, 'shops', shopId), {
      ownerUid: uid, name: v.name, description: v.description, tags: v.tags, website: v.website, storefrontUrl: storefront, logoUrl: null,
      location: { ...v.location, area }, autoMessage: v.autoMessage, autoMatchUntil: null, theme: { frame: 'none', badge: null }, decorations: [],
      createdAt: serverTimestamp(),
    })
  }
  let added = 0
  for (const [i, p] of v.products.entries()) {
    const id = `${uid.slice(0, 6)}-${p.slug}`
    if ((await getDoc(doc(db, 'products', id))).exists()) continue
    const vendor = (await getDoc(doc(db, 'vendors', uid))).data()!
    if (vendor.uploadsRemaining + vendor.tokens * 10 <= 0) break // the free token covers 10 listings
    const lat = v.location.lat + Math.sin(i * 1.7) * 0.003
    const lng = v.location.lng + Math.cos(i * 1.3) * 0.003
    const batch = writeBatch(db)
    batch.set(doc(db, 'products', id), {
      moderation: 'published', reserved: false, productCode: code(p.slug), vendorId: uid, vendorName: v.owner, shopId, shopName: v.name,
      title: p.title, description: p.description, tags: p.tags, category: p.tags[0] ?? 'other',
      origin: 'India', saleTerms: 'Pickup only. Returns within seven days. No warranty.', sellerCare: 'Shop, Delhi, care@example.org',
      priceMin: p.priceMin ?? 500, priceMax: p.priceMax ?? p.priceMin ?? 500, price: p.priceMin ?? 500, currency: 'INR', imageUrls: imageUrls(p),
      availability: p.availability ?? 'in_stock', paymentModes: p.paymentModes, superOnly: p.superOnly,
      lat, lng, geohash: geohashForLocation([lat, lng]), area, vendorTags: v.tags,
      createdAt: new Date(Date.now() - (i * 4 + vendorIndex) * 3_600_000), updatedAt: serverTimestamp(),
    })
    batch.update(doc(db, 'vendors', uid), vendor.uploadsRemaining > 0 ? { lastProductId: id, uploadsRemaining: vendor.uploadsRemaining - 1 } : { lastProductId: id, tokens: vendor.tokens - 1, uploadsRemaining: 9 })
    await batch.commit()
    added++
  }
  const left = v.products.length - added
  console.log(`✔ ${v.name} (${v.email}): ${added} new products${left > 0 ? ` (${left} catalogue items not listed: the free token covers 10)` : ''}`)
  await signOut(auth)
}

async function seedBuyer() {
  const user = await signInOrCreate('buyer@window.demo')
  if (!(await getDoc(doc(db, 'users', user.uid))).exists()) {
    await setDoc(doc(db, 'users', user.uid), {
      role: 'buyer', displayName: 'Demo Shopper', username: 'demoshopper', email: 'buyer@window.demo', avatarUrl: null,
      location: { lat: 30.34, lng: 76.39, address: 'Patiala', area: 'Patiala' },
      interests: ['clothing', 'shoes', 'interior'], swipes: 5, superSwipes: 0, lastDailyGrant: null, appBonusGranted: false, hasShop: false,
      consent: { termsVersion: POLICY_VERSION, privacyVersion: POLICY_VERSION, agreedAt: Date.now() }, ageGroup: 'adult', guardianStatus: 'not_needed', guardianEmail: null, createdAt: serverTimestamp(),
    })
  }
  // Balances only change on the server: claim the app bonus (2 super swipes) like the app does.
  try {
    await httpsCallable(functions, 'claimAppBonus')({})
  } catch (e) {
    console.warn('  ! could not claim the app bonus (are the Functions running?):', e instanceof Error ? e.message : e)
  }
  console.log('✔ buyer@window.demo')
  await signOut(auth)
}

async function main() {
  console.log(`Seeding project ${env('VITE_FIREBASE_PROJECT_ID')} ${env('VITE_USE_EMULATOR') === 'true' ? '(emulator)' : '(hosted)'}`)
  for (let i = 0; i < vendors.length; i++) await seedVendor(vendors[i]!, i)
  await seedBuyer()
  console.log(`\nDemo accounts (password: ${DEMO_PASSWORD}):`)
  for (const v of vendors) console.log(`  seller  ${v.email}`)
  console.log('  shopper buyer@window.demo')
  process.exit(0)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})

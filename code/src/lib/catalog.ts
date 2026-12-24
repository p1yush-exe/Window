/**
 * Prices and economy constants: one source of truth for the app and the Cloud Functions.
 * The server charges and credits from this file, never from numbers the client sends.
 * Keep it free of imports so functions/ can compile it too.
 */

export const DAILY_SWIPES = 5
export const APP_BONUS_SUPER = 2
export const UPLOADS_PER_TOKEN = 10
export const FREE_TOKENS = 1

export type FrameStyle = 'none' | 'lime' | 'bone' | 'double' | 'dashed' | 'marigold' | 'indigo' | 'rose'

export interface Bundle {
  qty: number
  price: number
}

export const SWIPE_BUNDLES: Bundle[] = [
  { qty: 10, price: 350 },
  { qty: 15, price: 950 },
  { qty: 25, price: 1200 },
]
export const SUPER_BUNDLES: Bundle[] = [
  { qty: 5, price: 350 },
  { qty: 10, price: 950 },
  { qty: 15, price: 1200 },
]
export const TOKEN_BUNDLES: Bundle[] = [
  { qty: 5, price: 499.99 },
  { qty: 10, price: 999.99 },
  { qty: 15, price: 1499.99 },
  { qty: 20, price: 1999.99 },
]
export const AUTO_MATCH_PRICE_PER_DAY = 99.99

export interface Decoration {
  id: string
  name: string
  blurb: string
  price: number
  frame?: FrameStyle
  badge?: string
}
export const DECORATIONS: Decoration[] = [
  { id: 'frame-lime', name: 'Citrus', blurb: 'Lime hairline around every product card.', price: 149, frame: 'lime' },
  { id: 'frame-bone', name: 'Ivory', blurb: 'Thick bone border, editorial look.', price: 149, frame: 'bone' },
  { id: 'frame-double', name: 'Brass inlay', blurb: 'Two thin rules, like a print catalogue.', price: 199, frame: 'double' },
  { id: 'frame-dashed', name: 'Saddle stitch', blurb: 'Dashed survey-marker outline.', price: 99, frame: 'dashed' },
  { id: 'frame-marigold', name: 'Marigold', blurb: 'Saffron flowers on deep green.', price: 199, frame: 'marigold' },
  { id: 'frame-indigo', name: 'Jaipur blue', blurb: 'Indigo and ivory tiles.', price: 199, frame: 'indigo' },
  { id: 'frame-rose', name: 'Rose silk', blurb: 'Iridescent pink satin.', price: 149, frame: 'rose' },
  { id: 'badge-studio', name: '“Studio” badge', blurb: 'A mono STUDIO tag on your cards.', price: 249, badge: 'Studio' },
  { id: 'badge-original', name: '“Original” badge', blurb: 'Marks hand-made originals.', price: 249, badge: 'Original' },
]


/** Something that can be bought. The server prices it; the client only says what. */
export type PurchaseItem =
  | { kind: 'swipes' | 'superSwipes' | 'tokens'; qty: number }
  | { kind: 'autoMatch'; shopId: string }
  | { kind: 'decoration'; shopId: string; decorationId: string }

export interface PricedItem {
  amount: number
  qty: number
  description: string
}

/** Price for an item, or null if it is not for sale. */
export function priceFor(item: PurchaseItem): PricedItem | null {
  if (item.kind === 'swipes' || item.kind === 'superSwipes' || item.kind === 'tokens') {
    const list = item.kind === 'swipes' ? SWIPE_BUNDLES : item.kind === 'superSwipes' ? SUPER_BUNDLES : TOKEN_BUNDLES
    const b = list.find((x) => x.qty === item.qty)
    if (!b) return null
    const what = item.kind === 'swipes' ? 'swipes' : item.kind === 'superSwipes' ? 'super swipes' : 'upload tokens'
    return { amount: b.price, qty: b.qty, description: `${b.qty} ${what}` }
  }
  if (item.kind === 'autoMatch') return { amount: AUTO_MATCH_PRICE_PER_DAY, qty: 1, description: 'Auto-matcher (24 hours)' }
  if (item.kind === 'decoration') {
    const id = item.decorationId
    const d = DECORATIONS.find((x) => x.id === id)
    return d ? { amount: d.price, qty: 1, description: `Decoration: ${d.name}` } : null
  }
  return null
}

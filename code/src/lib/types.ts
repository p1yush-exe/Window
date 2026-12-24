import type { Timestamp } from 'firebase/firestore'
import type { FrameStyle } from './catalog'

export * from './catalog'

export type Role = 'buyer' | 'vendor'
export type Availability = 'in_stock' | 'low' | 'out_of_stock'

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  in_stock: 'In stock',
  low: 'Few left',
  out_of_stock: 'Out of stock',
}

/**
 * One tag vocabulary for shops, products and shopper interests.
 * Deliberately excludes food, medical devices, drugs and electronics.
 */
export const TAGS = [
  'clothing', 'tshirt', 'shirt', 'jeans', 'pants', 'socks', 'kurta', 'saree', 'ethnic',
  'shoes', 'bags', 'accessories', 'jewellery',
  'interior', 'curtains', 'bedsheet', 'furniture', 'lighting', 'kitchenware', 'decor',
  'art', 'painting', 'pottery', 'hand-made', 'vintage', 'stationery', 'toys', 'kids', 'sports', 'beauty',
] as const
export type Tag = (typeof TAGS)[number]
export const MAX_TAGS = 3

/** Kept for older screens; same vocabulary. */
export const STORE_TAGS = TAGS
export const MAX_STORE_TAGS = MAX_TAGS
export const CATEGORIES = TAGS
export type Category = Tag

export const PAYMENT_MODES = ['upi', 'cash', 'netbanking'] as const
export type PaymentMode = (typeof PAYMENT_MODES)[number]

export interface StoreLocation {
  lat: number
  lng: number
  address: string
  area?: string
}

export interface UserProfile {
  uid: string
  role: Role
  displayName: string
  username?: string
  phone?: string
  email?: string
  avatarUrl: string | null
  location?: StoreLocation | null
  interests?: string[]
  /** Swipe economy */
  swipes: number
  superSwipes: number
  lastDailyGrant: string | null
  appBonusGranted: boolean
  hasShop: boolean
  /** Which terms/privacy version the person agreed to, and when (DPDP Act consent record). */
  consent?: { termsVersion: string; privacyVersion: string; agreedAt: number } | null
  /** 13–17 year olds need a parent or guardian to confirm by email before they can swipe or chat. */
  ageGroup?: AgeGroup
  guardianEmail?: string | null
  guardianStatus?: GuardianStatus
  createdAt: Timestamp | null
}

export type AgeGroup = 'adult' | 'teen'
export type GuardianStatus = 'not_needed' | 'pending' | 'verified' | 'declined'
export const MIN_AGE = 13

/** True when the account may use features that share data with others. Purchases require a separate adult check. */
export const fullAccess = (p: Pick<UserProfile, 'ageGroup' | 'guardianStatus'> | null | undefined) =>
  (p?.ageGroup === 'adult' && p.guardianStatus === 'not_needed') || (p?.ageGroup === 'teen' && p.guardianStatus === 'verified')


/** Owner profile: credentials, verification, tokens and payment ids. Doc id == owner uid. */
export interface Vendor {
  id: string
  ownerUid: string
  ownerName: string
  ownerPhone: string
  ownerEmail: string
  contactCheck?: 'server-v1'
  phoneVerified: boolean
  emailVerified: boolean
  verified: boolean
  tokens: number
  uploadsRemaining: number
  paymentIds: { upi: string; bank: string }
  primaryShopId: string | null
  createdAt: Timestamp | null
}


export interface ShopTheme {
  frame: FrameStyle
  badge: string | null
}

export interface Shop {
  id: string
  ownerUid: string
  name: string
  description: string
  tags: string[]
  website: string | null
  storefrontUrl: string | null
  logoUrl: string | null
  location: StoreLocation | null
  autoMessage: string
  autoMatchUntil: Timestamp | null
  theme: ShopTheme
  decorations: string[]
  createdAt: Timestamp | null
}

export interface Product {
  origin?: string
  saleTerms?: string
  sellerCare?: string
  id: string
  productCode: string
  vendorId: string
  vendorName: string
  shopId: string
  shopName: string
  title: string
  description: string
  tags: string[]
  category: string
  priceMin: number | null
  priceMax: number | null
  /** Legacy single price; prefer priceMin/priceMax. */
  price: number | null
  currency: string
  imageUrls: string[]
  availability: Availability
  paymentModes: PaymentMode[]
  superOnly: boolean
  lat: number | null
  lng: number | null
  geohash: string | null
  area: string | null
  vendorTags: string[]
  /** Buyer identity lives only on the private like and match. */
  reserved?: boolean
  moderation?: 'hidden' | 'published' | 'review'
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

// ---------- reports ----------

export type ReportTarget = 'product' | 'shop' | 'user'
export const REPORT_REASONS = [
  'Inappropriate or offensive',
  'Prohibited item',
  'Scam or fraud',
  'Fake or misleading',
  'Harassment or hate',
  'Someone under 13',
  'Something else',
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]
export const reportIdFor = (reporterUid: string, type: ReportTarget, targetId: string) => `${reporterUid}_${type}_${targetId}`.slice(0, 1400)

export type LikeType = 'swipe' | 'super'
export type LikeStatus = 'pending' | 'accepted' | 'declined'

/** A right swipe. Doc id == buyerUid_productId. */
export interface Like {
  id: string
  buyerUid: string
  buyerName: string
  vendorId: string
  shopId: string
  productId: string
  productTitle: string
  productImage: string | null
  type: LikeType
  status: LikeStatus
  createdAt: Timestamp | null
  decidedAt: Timestamp | null
  /** Set when the seller refunded this super swipe (see /refunds). */
  reservationActive?: boolean
  refunded?: boolean
  refundedAt?: Timestamp | null
}

export interface Match {
  id: string
  buyerUid: string
  buyerName: string
  vendorId: string
  vendorName: string
  shopId: string
  shopName: string
  productId: string
  productTitle: string
  productImage: string | null
  productAvailability: Availability
  likeType: LikeType
  autoMessage: string | null
  createdAt: Timestamp | null
  swipeClientTs: number
  lastMessageAt: Timestamp | null
  lastMessageText: string
  lastMessageSender: string | null
  unread: Record<string, number>
}

export interface Message {
  id: string
  senderUid: string
  body: string
  clientTs: number
  createdAt: Timestamp | null
  pending?: boolean
}

export interface Review {
  id: string
  buyerUid: string
  buyerName: string
  vendorId: string
  productId: string
  productTitle: string
  rating: number
  body: string
  createdAt: Timestamp | null
}

export type NotificationType = 'availability' | 'like' | 'match' | 'superswipe' | 'refund' | 'system'

export interface AppNotification {
  id: string
  type: NotificationType
  matchId: string | null
  productId: string | null
  title: string
  body: string
  read: boolean
  createdAt: Timestamp | null
}

// ---------- support ----------

export type TicketStatus = 'open' | 'escalated' | 'resolved'
export type TicketCategory = 'super_swipe_refund' | 'payment' | 'account' | 'data_request' | 'account_deletion' | 'report' | 'other'

export const TICKET_CATEGORIES: Array<{ value: TicketCategory; label: string }> = [
  { value: 'super_swipe_refund', label: 'Super swipe not refunded' },
  { value: 'payment', label: 'Payment or bundle problem' },
  { value: 'account', label: 'Account or login' },
  { value: 'data_request', label: 'My data: get a copy or correct it' },
  { value: 'account_deletion', label: 'Delete my account' },
  { value: 'report', label: 'Report a seller, shopper or listing' },
  { value: 'other', label: 'Something else' },
]

export interface SupportTicket {
  id: string
  uid: string
  userName: string
  role: Role
  category: TicketCategory
  subject: string
  relatedLikeId: string | null
  relatedProductTitle: string | null
  status: TicketStatus
  resolvedBy: 'customer' | 'assistant' | 'team' | null
  /** Customer said the assistant closed it wrongly. */
  disputed: boolean
  aiConsent: boolean
  assistantTyping?: boolean
  escalatedAt: Timestamp | null
  resolvedAt?: Timestamp | null
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
  lastMessageAt: Timestamp | null
}

export interface SupportMessage {
  id: string
  sender: 'customer' | 'assistant' | 'system'
  body: string
  clientTs?: number
  createdAt: Timestamp | null
  pending?: boolean
}

export const ticketNumber = (id: string) => `T-${id.slice(0, 6).toUpperCase()}`

export type PurchaseKind = 'swipes' | 'superSwipes' | 'tokens' | 'autoMatch' | 'decoration'

export const RADIUS_STEPS_KM = [10, 25, 50] as const
export const FEED_MIN_RESULTS = 20

export const matchIdFor = (buyerUid: string, productId: string) => `${buyerUid}_${productId}`
export const likeIdFor = matchIdFor
export const reviewIdFor = matchIdFor

export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Random product code such as WN-7F3K2Q. */
export function newProductCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  const arr = new Uint8Array(6)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(arr)
  else for (let i = 0; i < 6; i++) arr[i] = Math.floor(Math.random() * 256)
  for (const b of arr) s += alphabet[b % alphabet.length]
  return `WN-${s}`
}

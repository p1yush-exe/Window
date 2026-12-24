/** In-memory shop for the separately packaged, offline Android UI preview. */
import { useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'
import { DECORATIONS, matchIdFor, todayKey, type Product, type Shop, type UserProfile, type Like, type Match, type Message, type Review } from '@/lib/types'
import type { SwipeRow } from '@/lib/db'

const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
function watch<T>(read: () => T, cb: (value: T) => void) {
  const next = () => cb(read())
  next()
  return subscribe(next)
}
function publish() { listeners.forEach((fn) => fn()) }
const location = { lat: 30.34, lng: 76.39, area: 'Patiala', address: 'Patiala' }
const buyer: UserProfile = {
  uid:'buyer', displayName:'Asha', role:'buyer', location, avatarUrl:null, ageGroup:'adult', guardianStatus:'not_needed',
  swipes:20, superSwipes:8, appBonusGranted:true, lastDailyGrant:todayKey(), hasShop:true, interests:['bags'], createdAt:null,
}
const seller = { ...buyer, uid:'seller', role:'vendor' as const, displayName:'Noor' }
let shop: Shop = {
  id:'sun', ownerUid:'seller', name:'Sun Room', description:'A little studio of bags and homewares in Patiala.',
  theme:{frame:'marigold',badge:null}, decorations:DECORATIONS.map((d) => d.id), tags:['decor','bags'],
  location, website:null, storefrontUrl:'/market-tote.svg', logoUrl:null, autoMessage:'', autoMatchUntil:null, createdAt:null,
}
const catalog: [string,string,number,string][] = [
  ['Marigold tote','bags',1250,'Woven cotton with brass rivets.'],
  ['Moonrise print','decor',780,'An archival print on textured paper.'],
  ['Speckled vase','decor',1380,'Hand-thrown stoneware in a satin glaze.'],
  ['Coral table lamp','decor',2150,'A pleated shade on a turned wood base.'],
  ['Sandstone mug','decor',520,'Small-batch ceramics with a generous handle.'],
  ['Daybreak print','decor',880,'Warm colours on heavyweight ivory paper.'],
]
const products = catalog.map(([title,category,price,description],i):Product => ({
  id:'item'+i, title, description, productCode:'WN-SUN0'+i, vendorId:seller.uid, vendorName:seller.displayName, shopId:shop.id,
  shopName:shop.name, tags:[category], category, priceMin:price, priceMax:price, price, currency:'INR',
  imageUrls:[i ? '/sample-'+i+'.svg' : '/market-tote.svg'], availability:'in_stock', paymentModes:['cash','upi'], superOnly:false,
  lat:30.344, lng:76.391, area:location.area, geohash:null, vendorTags:[], createdAt:null, updatedAt:null,
  origin:'India', saleTerms:'Studio pickup. Exchanges within 7 days.', sellerCare:'Sun Room · Sample shop',
}))
const likes: Like[] = [], matches: Match[] = [], reviews: Review[] = []
const rows = new Map<string, SwipeRow>()
const messages = new Map<string, Message[]>()
let revision = 0
function changed() { revision++; publish() }
export function useAuth() {
  const vendor = useLocation().pathname.startsWith('/vendor')
  useSyncExternalStore(subscribe, () => revision)
  return { profile:vendor ? seller : buyer, guestUid:null, claimVersion:0, loading:false, ensureGuest:async () => null }
}
export const useSession = useAuth
export const fetchLocalProducts = async () => products
export const fetchFeedPage = async () => ({products})
export const loadSwipeRows = async () => new Map(rows)
export const grantAppBonus = async () => {}
export const grantDailySwipes = grantAppBonus
export const queueGuestLike = grantAppBonus
export const resendGuardianEmail = grantAppBonus
export const markMatchRead = grantAppBonus
export const listenQueuedLikes = (_:string, cb:(list:never[]) => void) => watch(() => [],cb)
export const listenOwnerShops = (_:string, cb:(items:Shop[])=>void) => watch(()=>[shop],cb)
export const listenShop = (_:string, cb:(item:Shop)=>void) => watch(()=>shop,cb)
export const listenVendor = (_:string, cb:(item:object)=>void) => watch(()=>({id:'seller',ownerName:seller.displayName,tokens:1,uploadsRemaining:0}),cb)
export const listenVendorProducts = (_:string, cb:(items:Product[])=>void) => watch(()=>[...products],cb)
export const listenShopProducts = listenVendorProducts
export const listenProduct = (id:string, cb:(item:Product|null)=>void) => watch(()=>products.find(p=>p.id===id) ?? null,cb)
export const listenBuyerLikes = (_:string, cb:(items:Like[])=>void) => watch(()=>[...likes],cb)
export const listenVendorLikes = listenBuyerLikes
export const listenMatches = (_:string, _role:string, cb:(items:Match[])=>void) => watch(()=>[...matches],cb)
export const listenMatch = (id:string, cb:(item:Match|null)=>void) => watch(()=>matches.find(m=>m.id===id) ?? null,cb)
export const listenMessages = (id:string, cb:(items:Message[])=>void) => watch(()=>[...(messages.get(id) ?? [])],cb)
export const getMatch = async (id:string) => matches.find(m=>m.id===id) ?? null
export const getProduct = async (id:string) => products.find(p=>p.id===id) ?? null
export const updateShop = async (_:string, patch:Partial<Shop>) => { shop={...shop,...patch}; changed() }
export const updateProduct = async (id:string, patch:Partial<Product>) => {
  const p = await getProduct(id)
  if (p) Object.assign(p,patch,{price:patch.priceMin ?? p.price})
  changed()
}
export const deleteProduct = async (id:string) => {
  const i=products.findIndex(p=>p.id===id)
  if (i>=0) products.splice(i,1)
  changed()
}
const template = products[0]
export function addSample(patch:Partial<Product>) {
  const base=template
  if (!base) return
  products.unshift({...base,...patch,id:'local'+Date.now(),reserved:false})
  changed()
}
export const autoMatchActive = () => false
export const uploadsLeft = () => 10
export const setAvailability = async (p:Product, status:Product['availability']) => {p.availability=status; changed(); return 0}
export const recordPass = async (_:string,p:Product) => {rows.set(p.id,{status:'rejected',type:null,at:Date.now()})}
export const undoPass = async (_:string,id:string) => {rows.delete(id)}
let blocked=false
export const watchBlock = (_:string,_peer:string,cb:(b:boolean)=>void) => watch(()=>blocked,cb)
export const changeBlock = async (_:string,_peer:string,b:boolean) => { blocked=b; changed() }

export async function acceptLike(l:Like) {
  if (blocked) throw new Error('Contact blocked.')
  l.status='accepted'
  const product=await getProduct(l.productId)
  if (l.type==='super' && product) {product.reserved=true; l.reservationActive=true}
  if (!matches.some(m=>m.id===l.id)) matches.unshift({...l,vendorName:seller.displayName,shopName:shop.name,productAvailability:product?.availability ?? 'in_stock',
    likeType:l.type,autoMessage:shop.autoMessage,swipeClientTs:Date.now(),lastMessageAt:null,lastMessageText:'',lastMessageSender:null,unread:{}})
  changed()
  return {kind:'matched',matchId:l.id}
}
export async function recordLike(_:UserProfile,p:Product,type:Like['type']) {
  if (blocked) throw new Error('Contact blocked.')
  const id=matchIdFor(buyer.uid,p.id)
  const l:Like={id,buyerUid:buyer.uid,buyerName:buyer.displayName,vendorId:seller.uid,shopId:shop.id,productId:p.id,
    productTitle:p.title,productImage:p.imageUrls[0],type,status:'pending',createdAt:null,decidedAt:null}
  likes.unshift(l)
  rows.set(p.id,{status:'accepted',type,at:Date.now()})
  if (type==='super') {buyer.superSwipes--; return acceptLike(l)}
  buyer.swipes--
  changed()
  return {kind:'pending',likeId:id}
}
export async function upgradeLikeToSuper(_:UserProfile,p:Product) {
  const l=likes.find(v=>v.productId===p.id && v.status==='pending')
  if (!l || blocked) throw new Error('Like unavailable.')
  buyer.swipes++; buyer.superSwipes--; l.type='super'
  return acceptLike(l)
}
export async function declineLike(l:Like) {l.status='declined';changed()}
export async function releaseClaim(id:string) {
  const l=likes.find(v=>v.id===id)
  if (!l) return
  l.reservationActive=false
  const p=await getProduct(l.productId)
  if (p) p.reserved=false
  changed()
}
export async function refundSuperSwipe(l:Like) {
  if (!l.refunded) buyer.superSwipes++
  l.refunded=true
  await releaseClaim(l.id)
}
export async function sendMessage(m:Match, senderUid:string, body:string) {
  if (blocked) throw new Error('Contact blocked.')
  const clientTs=Date.now()
  messages.set(m.id,[...(messages.get(m.id) ?? []),{id:String(clientTs),senderUid,body,createdAt:null,clientTs}])
  m.lastMessageText=body
  changed()
}
export const listenReviews = (target:Partial<Review>,cb:(items:Review[])=>void) => watch(()=>reviews.filter(r=>!target.productId || target.productId===r.productId),cb)
export const ratingSummary = (items:Review[]) => ({avg:items.length ? items.reduce((n,r)=>n+r.rating,0)/items.length : null,count:items.length})
export const getReview = async (_:string,id:string) => reviews.find(r=>r.productId===id) ?? null
export async function upsertReview(_:UserProfile,p:Product,rating:number,body:string) {
  const old=await getReview('',p.id)
  if (old) Object.assign(old,{rating,body})
  else reviews.push({id:p.id,productId:p.id,vendorId:seller.uid,productTitle:p.title,buyerUid:buyer.uid,buyerName:buyer.displayName,rating,body,createdAt:null})
  changed()
}
export async function buy() { throw new Error('Purchases are disabled in the preview.') }
export function LoginSheet() { return null }
export function ReportButton() { return null }

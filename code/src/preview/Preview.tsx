import { useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { MotionConfig } from 'motion/react'
import { ShopperShell } from '@/app/layout/ShopperShell'
import { VendorShell } from '@/app/layout/VendorShell'
import { IntroGate, introPending } from '@/features/intro/IntroGate'
import { FeedPage } from '@/features/feed/FeedPage'
import { ShopPage } from '@/features/shop/ShopPage'
import { ProductPage } from '@/features/products/ProductPage'
import { BagPage } from '@/features/bag/BagPage'
import { ChatPage } from '@/features/chat/ChatPage'
import { VendorHomePage } from '@/features/vendor/VendorHomePage'
import { ShopManagePage } from '@/features/vendor/ShopManagePage'
import { EditProductPage } from '@/features/vendor/EditProductPage'
import { VendorDownloadPage } from '@/features/vendor/VendorDownloadPage'
import { Button, LinkButton } from '@/components/ui'
import { addSample } from './state'

function PreviewMenu() {
  const navigate = useNavigate()
  return <main className="mx-auto max-w-md space-y-4 px-5 pt-[calc(3rem+var(--safe-top))]">
    <h1 className="text-3xl">Window preview</h1>
    <p>One sample shop, two roles. Changes stay on this device until you reload. Payments and live accounts are off.</p>
    <div className="grid gap-3">
      <LinkButton to="/feed">Browse cards</LinkButton>
      <LinkButton to="/vendor/shop">Card studio &amp; shop</LinkButton>
      <LinkButton to="/vendor/home">Seller inbox</LinkButton>
      <LinkButton to="/vendor/download">Explore the seller app</LinkButton>
      <Button variant="secondary" onClick={() => { navigate('/feed', {replace:true}); location.reload() }}>Reset preview</Button>
    </div>
  </main>
}

function NewSample() {
  const navigate = useNavigate()
  const [title,setTitle] = useState('')
  const [price,setPrice] = useState('')
  const [photo,setPhoto] = useState('/market-tote.svg')
  return <form className="space-y-4 p-5" onSubmit={e => {
    e.preventDefault()
    addSample({title,price:Number(price),priceMin:Number(price),priceMax:Number(price),imageUrls:[photo],description:'Sample listing'})
    navigate('/vendor/home')
  }}>
    <h1 className="text-2xl">New sample listing</h1>
    <div className="grid grid-cols-3 gap-2">
      {['/market-tote.svg',...Array.from({length:5},(_,i)=>'/sample-'+(i+1)+'.svg')].map((src,i) => <button key={src} type="button" aria-pressed={src===photo} onClick={() => setPhoto(src)} className={src===photo?'ring-2 ring-teal':''}>
        <img src={src} alt={'Sample '+(i+1)} className="aspect-square w-full object-cover"/></button>)}
    </div>
    <input className="w-full rounded-lg bg-white p-3" aria-label="Title" placeholder="Product name" required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/>
    <input className="w-full rounded-lg bg-white p-3" aria-label="Price" placeholder="Price in rupees" type="number" min="1" required value={price} onChange={e=>setPrice(e.target.value)}/>
    <Button type="submit">Add to sample shop</Button>
  </form>
}

function PreviewLink() {
  const { pathname } = useLocation()
  if (!['/feed', '/bag', '/vendor/shop', '/vendor/home'].includes(pathname)) return null
  return <Link to="/preview" className="preview-label">Preview</Link>
}

export default function Preview() {
  const [intro,setIntro] = useState(introPending)
  return <MotionConfig reducedMotion="user"><BrowserRouter>
    <PreviewLink/>
    <Routes>
      <Route path="/" element={<Navigate to="/feed" replace/>}/>
      <Route element={<ShopperShell/>}>
        <Route path="/feed" element={<FeedPage/>}/>
        <Route path="/bag" element={<BagPage/>}/>
        <Route path="/bag/chat/:matchId" element={<ChatPage/>}/>
        <Route path="/shop/:shopId" element={<ShopPage/>}/>
        <Route path="/product/:productId" element={<ProductPage/>}/>
      </Route>
      <Route element={<VendorShell/>}>
        <Route path="/vendor/home" element={<VendorHomePage/>}/>
        <Route path="/vendor/shop" element={<ShopManagePage/>}/>
        <Route path="/vendor/chat/:matchId" element={<ChatPage/>}/>
        <Route path="/vendor/product/:productId" element={<EditProductPage/>}/>
        <Route path="/vendor/new" element={<NewSample/>}/>
      </Route>
      <Route path="/vendor" element={<Navigate to="/vendor/home" replace/>}/>
      <Route path="/vendor/download" element={<VendorDownloadPage/>}/>
      <Route path="*" element={<PreviewMenu/>}/>
    </Routes>
    {intro && <IntroGate onDone={()=>setIntro(false)}/>}
  </BrowserRouter></MotionConfig>
}

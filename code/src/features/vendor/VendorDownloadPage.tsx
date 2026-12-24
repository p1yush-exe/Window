import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Camera, Check, Download, Heart, MessageCircle, Palette, Plus, Store, ArrowRight } from '@/components/icons'
import { LegalLinks } from '@/features/legal/LegalPage'
import { APK_URL } from '@/lib/platform'
import './seller-showcase.css'

const features = [
  { icon: Camera, title: 'List', caption: 'Photograph a product, set the price and track stock.' },
  { icon: Palette, title: 'Style', caption: 'Give your listings a signature frame and badge.' },
  { icon: MessageCircle, title: 'Chat', caption: 'Accept a like to open a direct chat with a nearby shopper.' },
]
export const PREVIEW_APK = 'https://github.com/p1yush-exe/Window/releases/download/preview-1.1.0/Window-preview-1.1.0.apk'

export function VendorDownloadPage() {
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  return (
    <main className="seller-site">
      <header><Link to="/feed" className="setup-sign">WINDOW</Link><Link to="/feed">Back to shopping <ArrowRight size={17}/></Link></header>
      <div className="sell-hero">
        <section>
          <p className="sell-kicker"><Store size={18}/> Window for sellers</p>
          <h1>Your shop,<br/><em>in their hands.</em></h1>
          <p className="sell-lead">Reach shoppers nearby. Start with 10 free listings, straight from your phone.</p>
          <div className="seller-tabs" role="group" aria-label="Explore the seller app">
            {features.map(({ icon: Icon, title }, i) => <button key={title} aria-pressed={active === i} onClick={() => setActive(i)}><Icon size={19}/> {title}</button>)}
          </div>
          <p className="sell-caption" aria-live="polite">{features[active].caption}</p>
          <div className="download-row">
            {import.meta.env.MODE === 'preview' ? <Link className="get-apk" to="/vendor/home"><Store size={21}/> Open sample shop</Link> : <>
            <a href={APK_URL || PREVIEW_APK} className="get-apk"><Download size={21}/>{APK_URL ? 'Get Android app' : 'Try Android preview'}</a>
            <button onClick={() => { sessionStorage.setItem('window.webVendorOk','1'); navigate('/vendor/home', { replace:true }) }}>Sell in browser <ArrowRight size={16}/></button>
            </>}
          </div>
          {!APK_URL && <p className="sell-note">Preview APK · Sample shop · No real orders</p>}
        </section>
        <div className="handset-stage" aria-hidden="true" onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return
          const el = e.currentTarget
          const box = el.getBoundingClientRect()
          el.style.setProperty('--turn', ((e.clientX - box.left) / box.width - .5) * 19 + 'deg')
          el.style.setProperty('--lift', (.5 - (e.clientY - box.top) / box.height) * 12 + 'deg')
        }} onPointerLeave={(e) => { e.currentTarget.style.removeProperty('--turn'); e.currentTarget.style.removeProperty('--lift') }}>
          <div className="handset">
            <i className="power-key"/><i className="volume-key"/>
            <div className="device-glass">
              <div className="device-status">9:41 <span/> ▴ ▰</div>
              <div className="device-bar"><b>WINDOW</b><Store size={19}/></div>
              <strong>{['My listings','Card studio','Messages'][active]}</strong>
              <div key={active} className="device-product">
                <div className="window-frame" data-frame={active === 1 ? 'marigold' : 'none'}><img src="/market-tote.svg" alt=""/></div>
                <strong>Marigold tote</strong><p>₹1,250 <span>In stock</span></p>
              </div>
              {active === 0 ? <div className="device-cta"><Plus size={17}/> Add a product</div>
                : active === 1 ? <div className="device-cta"><Check size={17}/> Marigold applied</div>
                : <div className="device-chat">Can I pick this up today?</div>}
              <div className="device-home"/>
            </div>
            <span className="floating-like"><Heart size={23} fill="currentColor"/> {active === 2 ? 'Matched' : 'New like'}</span>
          </div>
        </div>
      </div>
      {import.meta.env.MODE !== 'preview' && <LegalLinks className="sell-legal" />}
    </main>
  )
}

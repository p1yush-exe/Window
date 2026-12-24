import { useState } from 'react'
import { Button, ProductImage } from '@/components/ui'
import { Check, Palette } from '@/components/icons'
import { DECORATIONS, type Decoration, type ShopTheme } from '@/lib/types'

const plain: Decoration = { id: 'plain', name: 'Classic', price: 0, frame: 'none', blurb: 'Porcelain white.' }
const options = [plain, ...DECORATIONS.filter((d) => d.frame)]

interface Props {
  theme?: ShopTheme
  owned: string[]
  image: string | null
  busy: string | null
  onBuy: (item: Decoration) => void
  onApply: (theme: ShopTheme) => void
}

export function FrameShop({ theme, owned, image, busy, onBuy, onApply }: Props) {
  const current = theme?.frame ?? 'none'
  const badge = theme?.badge ?? null
  const [picked, choose] = useState(() => options.find((d) => d.frame === current) ?? plain)
  const unlocked = (d: Decoration) => !d.price || owned.includes(d.id)
  const active = current === picked.frame
  return (
    <section className="frame-shop" aria-label="Card decorations">
      <h2><Palette/> Card studio</h2>
      <div className="frame-stage">
        <div className="window-frame" data-frame={picked.frame}>
          <ProductImage src={image || '/market-tote.svg'} alt="Card preview" className="h-full w-full rounded-[5px]"/>
          {badge && <b>{badge}</b>}
        </div>
        <div>
          <h3>{picked.name}</h3>
          <p>{picked.blurb}</p>
          <Button size="sm" disabled={active || Boolean(busy)} onClick={() => unlocked(picked) ? onApply({ frame: picked.frame!, badge }) : onBuy(picked)}>
            {active ? 'Applied' : unlocked(picked) ? 'Apply frame' : 'Buy · ₹' + picked.price}
          </Button>
        </div>
      </div>
      <div className="frame-options" role="group" aria-label="Preview a frame">
        {options.map((d) => <button key={d.id} type="button" onClick={() => choose(d)} aria-pressed={picked.id === d.id}>
          <span className="window-frame" data-frame={d.frame}>{current === d.frame && <Check size={16}/>}</span>
          {d.name}
        </button>)}
      </div>
      <h3>Badges</h3>
      {DECORATIONS.filter((d) => d.badge).map((d) => (
        <div key={d.id} className="flex items-center justify-between gap-2 py-1">
          <span className="studio-badge">{d.badge}</span>
          <Button size="sm" variant="secondary" disabled={!!busy}
            onClick={() => unlocked(d) ? onApply({ frame: current, badge: badge === d.badge ? null : d.badge! }) : onBuy(d)}>
            {badge === d.badge ? 'Remove' : unlocked(d) ? 'Apply' : 'Buy · ₹' + d.price}
          </Button>
        </div>
      ))}
    </section>
  )
}

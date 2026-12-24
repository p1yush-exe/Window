export {
  Plus, Camera, Image, ImagePlus, MapPin, Search, X, Check,
  Layers3, Rotate3d, ArrowUpRight, Compass, ScanLine, Navigation, ArrowRight, Palette, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Bell, MessageCircle, Settings, Tag, Coins, Download, Sun, Moon, Star, Crop, Sparkles, LogOut,
  Pencil, Trash2, Send, Lock, Map, Package, Inbox, Ticket, Gem, Zap, Shield, Globe, Phone, Mail, Info, RefreshCw,
  SlidersHorizontal, Smartphone, CircleAlert, ThumbsDown, BadgeCheck, LifeBuoy, Undo2,
} from 'lucide-react'

/** Shared sizing: 20px stroke icons in the mono UI voice. */
export const ICON = { size: 20, strokeWidth: 1.75, absoluteStrokeWidth: true } as const
export const ICON_SM = { size: 16, strokeWidth: 1.75, absoluteStrokeWidth: true } as const
export const ICON_LG = { size: 28, strokeWidth: 1.75, absoluteStrokeWidth: true } as const

import type { ReactNode, SVGProps } from 'react'

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number
  strokeWidth?: number
  absoluteStrokeWidth?: boolean
}

/** Heart with a plus in its centre: the super-swipe mark. Same props as a Lucide icon. */
export function HeartPlus({ size = 24, strokeWidth = 2, absoluteStrokeWidth, fill = 'none', className, ...rest }: IconProps) {
  const sw = absoluteStrokeWidth ? (strokeWidth * 24) / size : strokeWidth
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...rest}>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      <path d="M12 8v6M9 11h6" stroke={fill !== 'none' ? '#fff' : 'currentColor'} />
    </svg>
  )
}

function glyph(name: string, paths: ReactNode) {
  const Icon = ({ size = 24, strokeWidth = 1.85, absoluteStrokeWidth, ...props }: IconProps) =>
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={absoluteStrokeWidth ? strokeWidth * 24 / size : strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths}</svg>
  Icon.displayName = name
  return Icon
}

export const Heart = glyph('Heart', <><path d="M12 21S2 15.5 2 8.8C2 3.1 8.5 1.3 12 6c3.5-4.7 10-2.9 10 2.8C22 15.5 12 21 12 21Z"/><path d="M5.7 9a2.3 2.3 0 0 1 2-2" stroke="white" strokeWidth="1.4" opacity=".75"/></>)
export const ShoppingBag = glyph('ShoppingBag', <><path d="M4.2 7.6h15.6l1.1 11A2.2 2.2 0 0 1 18.7 21H5.3a2.2 2.2 0 0 1-2.2-2.4Z" fill="currentColor" fillOpacity=".1"/><path d="M8.3 9V6.4a3.7 3.7 0 1 1 7.4 0V9M9 14a3.3 3.3 0 0 0 6 0"/></>)
export const User = glyph('User', <><circle cx="12" cy="7.4" r="4.5" fill="currentColor" fillOpacity=".1"/><path d="M4 20.5v-1c0-3 3.3-5.1 8-5.1s8 2.1 8 5.1v1Z" fill="currentColor" fillOpacity=".12"/></>)
export const Store = glyph('Store', <><path d="M4 11v9.5h16V11M9 20v-5h6v5" fill="currentColor" fillOpacity=".1"/><path d="M2 9 4.6 3.5h14.8L22 9a3.35 3.35 0 0 1-6.7 0 3.3 3.3 0 0 1-6.6 0A3.35 3.35 0 0 1 2 9ZM8.7 9l1-5m5.6 5-1-5"/></>)
export const ArrowLeftRight = glyph('ArrowLeftRight', <path d="M3 8h17l-4-4m5 12H4l4 4"/>)

import React, { forwardRef } from 'react';
import { Store, MapPin, ShoppingBag, Tag } from 'lucide-react';
import { Product } from '@/types';

export interface ProductCardProps {
  product: Product;
  style?: React.CSSProperties;
  className?: string;
  children?: React.ReactNode;
  onMouseDown?: React.MouseEventHandler<HTMLDivElement>;
  onTouchStart?: React.TouchEventHandler<HTMLDivElement>;
}

export const ProductCard = forwardRef<HTMLDivElement, ProductCardProps>(function ProductCard(
  { product, style, className = '', children, onMouseDown, onTouchStart },
  ref
) {
  const sellerName =
    typeof product.seller === 'string'
      ? product.seller
      : product.seller?.display_name || product.seller?.name || 'Unknown Seller';

  const imageUrl = product.image || product.image_url;
  const formattedPrice = product.priceFormatted || `$${product.price.toFixed(2)}`;
  const badgeText = product.badge || 'Featured';
  const badgeColor = product.badgeColor || product.badge_color || 'bg-amber-500 text-black';
  const locationName = product.locationName || product.location_name || 'Local';
  const shopUrl = product.shopUrl || product.shop_url || '#';
  const locationUrl = product.locationUrl || product.location_url || '#';

  return (
    <div
      ref={ref}
      style={{
        transformOrigin: '50% 90%',
        ...style,
      }}
      className={`card absolute inset-0 w-full h-full rounded-[28px] overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.55)] select-none bg-zinc-900 touch-none ${className}`}
      onMouseDown={onMouseDown}
      onTouchStart={onTouchStart}
    >
      {/* Dynamic Overlays (e.g. SwipeOverlay) */}
      {children}

      {/* Product Image */}
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={product.title}
          draggable={false}
          className="w-full h-full object-cover pointer-events-none select-none"
        />
      ) : (
        <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-zinc-600">
          <ShoppingBag className="w-16 h-16" />
        </div>
      )}

      {/* Bottom Gradient Overlay & Product Content */}
      <div className="card-overlay absolute inset-0 flex flex-col justify-between p-5 bg-gradient-to-t from-black/95 via-black/45 to-transparent pointer-events-none">
        {/* Top Badges: Category & Price */}
        <div className="flex items-center justify-between pointer-events-auto">
          <span
            className={`${badgeColor} text-[10px] font-extrabold uppercase px-3 py-1 rounded-full tracking-wider shadow`}
          >
            {badgeText}
          </span>
          <span className="bg-black/85 border border-emerald-500/50 text-emerald-400 text-sm font-extrabold px-3 py-1 rounded-full shadow flex items-center">
            <Tag className="w-3 h-3 text-emerald-400 mr-1.5" />
            {formattedPrice}
          </span>
        </div>

        {/* Bottom Info & Action Links */}
        <div className="space-y-3 pointer-events-auto">
          <div>
            <h3 className="text-xl font-bold tracking-tight text-white leading-snug">
              {product.title}
            </h3>

            <div className="flex items-center justify-between text-zinc-300 text-xs mt-1.5">
              <span className="flex items-center font-medium">
                <Store className="w-3.5 h-3.5 mr-1.5 text-rose-400 shrink-0" />
                <span className="truncate max-w-[170px]">{sellerName}</span>
              </span>
              <span className="text-[11px] text-zinc-400 flex items-center">
                <MapPin className="w-3 h-3 mr-1 text-zinc-500 shrink-0" />
                <span className="truncate max-w-[110px]">{locationName}</span>
              </span>
            </div>
          </div>

          {/* Clean minimal action links */}
          <div className="flex space-x-2.5 pt-1">
            <a
              href={shopUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="clickable flex-1 bg-white hover:bg-zinc-200 active:scale-98 text-black py-2.5 px-3 rounded-xl text-center text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Shop</span>
            </a>
            <a
              href={locationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="clickable bg-white/15 hover:bg-white/25 active:scale-98 text-white px-4 py-2.5 rounded-xl text-center text-xs font-bold transition flex items-center justify-center space-x-1 shadow"
              title="Location on map"
            >
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>Map</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
});

ProductCard.displayName = 'ProductCard';
export default ProductCard;

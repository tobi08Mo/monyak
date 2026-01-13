import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Package } from 'lucide-react';
import { Product } from '@/types/Product';
import { cn } from '@/lib/utils';

interface ProductCardHorizontalProps {
  product: Product;
  sellerRating?: { average: number; total: number };
  sellerUsername?: string;
  onProductClick: (product: Product) => void;
  onViewSeller: (sellerId: string) => void;
  isOwner?: boolean;
  btcPrice?: number;
  ltcPrice?: number;
}

export const ProductCardHorizontal: React.FC<ProductCardHorizontalProps> = ({
  product,
  sellerRating,
  sellerUsername,
  onProductClick,
  onViewSeller,
  isOwner = false,
  btcPrice,
  ltcPrice,
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);

  // Calculate age from creation date
  const ageDays = Math.floor((Date.now() - new Date(product.created_at).getTime()) / (1000 * 60 * 60 * 24));
  const ageDisplay = ageDays > 30 ? `${Math.floor(ageDays / 30)} Months` : `${ageDays} Days`;

  return (
    <div 
      className="relative flex gap-4 p-4 border border-border rounded-lg hover:border-primary/30 transition-all cursor-pointer group overflow-hidden"
      onClick={() => onProductClick(product)}
    >
      {/* Animated diagonal stripes background */}
      <div className="absolute inset-0 opacity-[0.08] pointer-events-none">
        <div 
          className="absolute inset-0"
          style={{
            background: `repeating-linear-gradient(
              -45deg,
              transparent,
              transparent 20px,
              hsl(var(--primary)) 20px,
              hsl(var(--primary)) 22px,
              transparent 22px,
              transparent 42px,
              hsl(var(--foreground)) 42px,
              hsl(var(--foreground)) 44px
            )`,
            backgroundSize: '200% 200%',
            animation: 'diagonal-slide 20s linear infinite',
          }}
        />
      </div>
      {/* Card background */}
      <div className="absolute inset-0 bg-card -z-10" />
      {/* Image */}
      <div className="relative w-32 h-32 shrink-0 rounded-md overflow-hidden bg-muted">
        {product.image_url ? (
          <>
            {!imageLoaded && (
              <div className="absolute inset-0 bg-muted animate-pulse" />
            )}
            <img
              src={product.image_url}
              alt={product.title}
              className={cn(
                "w-full h-full object-cover transition-opacity",
                imageLoaded ? "opacity-100" : "opacity-0"
              )}
              onLoad={() => setImageLoaded(true)}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
            />
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="h-8 w-8 text-muted-foreground/30" />
          </div>
        )}
        
        {/* Escrow Badge */}
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground text-xs font-medium py-1 text-center">
          ESCROW
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Title */}
        <h3 className="text-primary font-medium text-sm mb-1 line-clamp-1 group-hover:underline">
          {product.title}
        </h3>

        {/* Subtitle / Description */}
        <p className="text-muted-foreground text-xs mb-2 line-clamp-2">
          {product.description || product.category}
        </p>

        {/* Seller Info */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onViewSeller(product.seller_id);
              }}
              className="text-primary text-xs hover:underline"
            >
              {sellerUsername || 'Seller'}
            </button>
          </span>
          
          {sellerRating && sellerRating.total > 0 && (
            <Badge variant="secondary" className="text-xs h-5 px-1.5 gap-1">
              ★ {sellerRating.average.toFixed(1)} ({sellerRating.total})
            </Badge>
          )}
          
          <Badge variant="secondary" className="text-xs h-5 px-1.5">
            {product.product_type === 'digital' ? 'Digital' : 'Physical'}
          </Badge>
        </div>

        {/* Real Stats Only */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          <div>
            <span className="text-foreground">Stock:</span> {product.stock} units
          </div>
          <div>
            <span className="text-foreground">Category:</span> {product.category}
          </div>
          <div>
            <span className="text-foreground">Age:</span> {ageDisplay}
          </div>
        </div>
      </div>

      {/* Price Section */}
      <div className="shrink-0 text-right flex flex-col items-end justify-between">
        <div>
          <div className="text-foreground font-medium">
            €{product.price.toFixed(2)}
          </div>
          {btcPrice && (
            <div className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
              <span className="text-orange-500">₿</span>
              {btcPrice.toFixed(6)}
            </div>
          )}
          {ltcPrice && (
            <div className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
              <span className="text-gray-400">Ł</span>
              {ltcPrice.toFixed(4)}
            </div>
          )}
        </div>
        
        {product.stock === 0 && (
          <Badge variant="destructive" className="text-xs">
            Ausverkauft
          </Badge>
        )}
        {product.stock > 0 && product.stock <= 5 && (
          <Badge className="text-xs bg-yellow-500/20 text-yellow-500 border-yellow-500/30">
            Nur noch {product.stock}
          </Badge>
        )}
      </div>
    </div>
  );
};

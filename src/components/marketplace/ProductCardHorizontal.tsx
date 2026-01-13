import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Star, Eye, ShoppingCart, Package } from 'lucide-react';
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

  // Mock data for demo - these would come from real data
  const openOrders = Math.floor(Math.random() * 200);
  const maxOrders = 200;
  const stockGrams = (product.stock * 10).toFixed(1);
  const sales = Math.floor(Math.random() * 100);
  const views = Math.floor(Math.random() * 5000);
  const ageDays = Math.floor((Date.now() - new Date(product.created_at).getTime()) / (1000 * 60 * 60 * 24));
  const ageDisplay = ageDays > 30 ? `${Math.floor(ageDays / 30)} Months` : `${ageDays} Days`;

  return (
    <div 
      className="flex gap-4 p-4 bg-card border border-border rounded-lg hover:border-border/80 transition-all cursor-pointer group"
      onClick={() => onProductClick(product)}
    >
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
        <p className="text-muted-foreground text-xs mb-2 line-clamp-1">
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
          
          {sellerRating && (
            <Badge variant="secondary" className="text-xs h-5 px-1.5 gap-1">
              {sellerRating.average.toFixed(0)}
            </Badge>
          )}
          
          <Badge variant="outline" className="text-xs h-5 px-1.5 text-green-500 border-green-500/30">
            0/20 Disputes
          </Badge>
          
          <Badge variant="secondary" className="text-xs h-5 px-1.5">
            Established Vendor
          </Badge>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          <div>
            <span className="text-foreground">Open Orders:</span> {openOrders}/{maxOrders}
          </div>
          <div>
            <span className="text-foreground">Stock:</span> {product.stock} units
          </div>
          <div>
            <span className="text-foreground">Sales:</span> {sales}
          </div>
          <div>
            <span className="text-foreground">Age:</span> {ageDisplay}
          </div>
          <div className="flex items-center gap-1">
            <Eye className="h-3 w-3" />
            <span>{views}</span>
          </div>
        </div>
      </div>

      {/* Price Section */}
      <div className="shrink-0 text-right flex flex-col items-end justify-between">
        <div>
          <div className="text-foreground font-medium">
            From: €{product.price.toFixed(2)}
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
        
        <div className="text-xs text-muted-foreground mt-2 space-y-0.5">
          <div><span className="text-foreground">Origin:</span> Germany</div>
          <div><span className="text-foreground">Ships To:</span> Worldwide</div>
        </div>
      </div>
    </div>
  );
};

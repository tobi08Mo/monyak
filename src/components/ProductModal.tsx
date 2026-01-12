import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Bitcoin, ShoppingCart, User, Coins, Minus, Plus, MessageCircle, Share2, Star, ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useCryptoPrices } from '@/hooks/useCryptoPrices';
import { TelegramIntegration } from '@/components/TelegramIntegration';
import { useIsMobile } from '@/hooks/use-mobile';
import { ImageCarousel } from '@/components/ui/image-carousel';
import SellerProfileModal from '@/components/SellerProfileModal';
import { ProductVariantSelector } from '@/components/ProductVariantSelector';


interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  subcategory_id?: string | null;
  subcategory_name?: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  seller_id: string;
  stock: number;
  product_type?: string;
}

interface ProductModalProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartChat?: (product: Product) => void;
}

interface SellerRating {
  average_rating: number;
  total_reviews: number;
}

interface Review {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  reviewer_username: string;
}

interface ProductVariant {
  id: string;
  name: string;
  price_eur: number;
  stock: number;
  is_active: boolean;
}

const ProductModal: React.FC<ProductModalProps> = ({ product, open, onOpenChange, onStartChat }) => {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const { btcPrice, ltcPrice } = useCryptoPrices();
  const isMobile = useIsMobile();
  
  const [btcAmount, setBtcAmount] = useState<number | null>(null);
  const [ltcAmount, setLtcAmount] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [sellerUsername, setSellerUsername] = useState<string>('');
  const [sellerProfileOpen, setSellerProfileOpen] = useState(false);
  const [productImages, setProductImages] = useState<string[]>([]);
  const [sellerRating, setSellerRating] = useState<SellerRating | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  useEffect(() => {
    if (product && open) {
      fetchSellerUsername();
      fetchProductImages();
      fetchSellerRating();
      fetchReviews();
      fetchVariants();
      setQuantity(1);
      setReviewsOpen(false);
      setSelectedVariantId(null);
    }
  }, [product, open]);

  const fetchVariants = async () => {
    if (!product) return;
    
    const { data, error } = await supabase
      .from('product_variants')
      .select('id, name, price_eur, stock, is_active')
      .eq('product_id', product.id)
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    
    if (error) {
      console.error('Error fetching variants:', error);
      setVariants([]);
      return;
    }
    
    setVariants(data || []);
    
    // Auto-select first variant if available
    if (data && data.length > 0) {
      const firstAvailable = data.find(v => v.stock > 0);
      if (firstAvailable) {
        setSelectedVariantId(firstAvailable.id);
      }
    }
  };

  const fetchSellerRating = async () => {
    if (!product) return;
    
    try {
      const { data, error } = await supabase
        .from('seller_ratings')
        .select('average_rating, total_reviews')
        .eq('seller_id', product.seller_id)
        .single();
      
      if (error) {
        setSellerRating(null);
      } else {
        setSellerRating(data);
      }
    } catch (error) {
      console.error('Error fetching seller rating:', error);
      setSellerRating(null);
    }
  };

  const fetchReviews = async () => {
    if (!product) return;
    
    try {
      // Fetch reviews specific to this product
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, reviewer_id')
        .eq('product_id', product.id)
        .not('comment', 'is', null)
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (error) {
        console.error('Error fetching reviews:', error);
        setReviews([]);
        return;
      }

      // Fetch reviewer usernames
      const reviewerIds = data.map(r => r.reviewer_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, username')
        .in('user_id', reviewerIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);
      
      setReviews(data.map(r => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment || '',
        created_at: r.created_at,
        reviewer_username: profileMap.get(r.reviewer_id) || 'Unbekannt'
      })));
    } catch (error) {
      console.error('Error fetching reviews:', error);
      setReviews([]);
    }
  };

  const fetchProductImages = async () => {
    if (!product) return;

    const { data: images } = await supabase
      .from('product_images')
      .select('image_url')
      .eq('product_id', product.id)
      .order('display_order');

    if (images && images.length > 0) {
      setProductImages(images.map(img => img.image_url));
    } else if (product.image_url) {
      // Fallback to main image_url if no images in product_images
      setProductImages([product.image_url]);
    } else {
      setProductImages([]);
    }
  };

  // Get current price based on selected variant
  const getCurrentPrice = () => {
    if (variants.length > 0 && selectedVariantId) {
      const variant = variants.find(v => v.id === selectedVariantId);
      return variant?.price_eur || product?.price || 0;
    }
    return product?.price || 0;
  };

  const getCurrentStock = () => {
    if (variants.length > 0 && selectedVariantId) {
      const variant = variants.find(v => v.id === selectedVariantId);
      return variant?.stock || 0;
    }
    return product?.stock || 0;
  };

  // Check if variant selection is required but not made
  const requiresVariantSelection = variants.length > 0 && !selectedVariantId;

  const getSelectedVariantName = () => {
    if (variants.length > 0 && selectedVariantId) {
      const variant = variants.find(v => v.id === selectedVariantId);
      return variant?.name || null;
    }
    return null;
  };

  const currentPrice = getCurrentPrice();
  const currentStock = getCurrentStock();

  useEffect(() => {
    if (product && btcPrice) setBtcAmount(currentPrice / btcPrice);
    if (product && ltcPrice) setLtcAmount(currentPrice / ltcPrice);
  }, [product, btcPrice, ltcPrice, currentPrice, selectedVariantId]);

  const fetchSellerUsername = async () => {
    if (!product) return;
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('user_id', product.seller_id)
        .single();
      
      if (error) {
        console.error('Error fetching seller username:', error);
        setSellerUsername('Unbekannt');
      } else {
        setSellerUsername(data?.username || 'Unbekannt');
      }
    } catch (error) {
      console.error('Error fetching seller username:', error);
      setSellerUsername('Unbekannt');
    }
  };

  const handleShare = () => {
    const productUrl = `https://oracle-market.store/marketplace?product=${product.id}`;
    const text = `🛍️ Schau dir dieses Produkt an: ${product.title} - €${product.price.toFixed(2)}`;
    const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(productUrl)}&text=${encodeURIComponent(text)}`;
    window.open(telegramUrl, '_blank');
  };


  if (!product) return null;

  const productContent = (
    <div className="space-y-3 sm:space-y-6">
      {/* Product Images Carousel */}
      {productImages.length > 0 && (
        <ImageCarousel 
          images={productImages} 
          aspectRatio="video"
          className="w-full"
        />
      )}

      {/* Product Info */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="w-fit">{product.category}</Badge>
            {product.subcategory_name && (
              <Badge variant="outline" className="w-fit text-xs">
                {product.subcategory_name}
              </Badge>
            )}
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1">
            <button 
              onClick={() => setSellerProfileOpen(true)}
              className="flex items-center space-x-1 text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer group"
            >
              <User className="h-3 w-3 sm:h-4 sm:w-4" />
              <span className="group-hover:underline">Verkäufer: @{sellerUsername}</span>
            </button>
            {sellerRating && sellerRating.total_reviews > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <div className="flex items-center">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-3 w-3 ${
                        star <= Math.round(sellerRating.average_rating)
                          ? 'fill-yellow-400 text-yellow-400'
                          : 'text-muted-foreground/30'
                      }`}
                    />
                  ))}
                </div>
                <span className="ml-1">
                  {sellerRating.average_rating.toFixed(1)} ({sellerRating.total_reviews} {sellerRating.total_reviews === 1 ? 'Bewertung' : 'Bewertungen'})
                </span>
              </div>
            )}
            {(!sellerRating || sellerRating.total_reviews === 0) && (
              <span className="text-xs text-muted-foreground">Noch keine Bewertungen</span>
            )}
          </div>
        </div>

        {/* Variant Selector - only show if variants exist */}
        {variants.length > 0 && (
          <ProductVariantSelector
            variants={variants}
            selectedVariantId={selectedVariantId}
            onSelectVariant={setSelectedVariantId}
          />
        )}

        <div className="space-y-1 sm:space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xl sm:text-2xl font-bold text-primary">
              €{currentPrice.toFixed(2)}
            </div>
            <div className={`text-sm font-medium px-2 py-1 rounded ${
              currentStock > 10 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                : currentStock > 0 
                  ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            }`}>
              {currentStock > 0 ? `${currentStock} verfügbar` : 'Ausverkauft'}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-1 sm:gap-4">
            {btcPrice && btcAmount && (
              <div className="flex items-center text-sm sm:text-lg text-orange-500">
                <Bitcoin className="h-4 w-4 sm:h-5 sm:w-5 mr-1 sm:mr-2" />
                <span>₿{btcAmount.toFixed(8)}</span>
              </div>
            )}
            {ltcPrice && ltcAmount && (
              <div className="flex items-center text-sm sm:text-lg text-blue-500">
                <Coins className="h-4 w-4 sm:h-5 sm:w-5 mr-1 sm:mr-2" />
                <span>Ł{ltcAmount.toFixed(8)}</span>
              </div>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-base sm:text-lg font-semibold mb-1 sm:mb-2">Beschreibung</h3>
          <p className="text-muted-foreground text-sm sm:text-base">
            {product.description || 'Keine Beschreibung verfügbar.'}
          </p>
        </div>

        {/* Reviews Collapsible */}
        {sellerRating && sellerRating.total_reviews > 0 && (
          <Collapsible open={reviewsOpen} onOpenChange={setReviewsOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Star className="h-4 w-4" />
                  Bewertungen anzeigen ({sellerRating.total_reviews})
                </span>
                <ChevronDown className={`h-4 w-4 transition-transform ${reviewsOpen ? 'rotate-180' : ''}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-3">
              {reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-2">Lade Bewertungen...</p>
              ) : (
                reviews.map((review) => (
                  <div key={review.id} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">@{review.reviewer_username}</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3 w-3 ${
                              star <= review.rating
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'text-muted-foreground/30'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{review.comment}</p>
                    <p className="text-xs text-muted-foreground/70">
                      {new Date(review.created_at).toLocaleDateString('de-DE')}
                    </p>
                  </div>
                ))
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        <Separator />

        {/* Quantity */}
        <div className="flex items-center gap-2">
          <span className="text-sm">Menge</span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Menge verringern"
            className="h-8 w-8 sm:h-10 sm:w-10"
          >
            <Minus className="h-3 w-3 sm:h-4 sm:w-4" />
          </Button>
          <Input
            type="number"
            min={1}
            max={currentStock || 99}
            value={quantity}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isNaN(val)) return;
              setQuantity(Math.max(1, Math.min(val, currentStock || 99)));
            }}
            className="w-16 sm:w-20 text-center h-8 sm:h-10"
          />
          <Button
            variant="outline"
            size="icon"
            onClick={() => setQuantity((q) => Math.min(currentStock || 99, q + 1))}
            aria-label="Menge erhöhen"
            className="h-8 w-8 sm:h-10 sm:w-10"
          >
            <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
          </Button>
        </div>

        {/* Telegram Integration */}
        <Separator />
        <div>
          <h3 className="text-base sm:text-lg font-semibold mb-1 sm:mb-2">Produkt teilen</h3>
          <TelegramIntegration
            productId={product.id}
            productTitle={product.title}
            productPrice={product.price}
            productImage={product.image_url}
            sellerUsername={sellerUsername}
          />
        </div>

        <Separator />

        {/* Action Buttons */}
        <div className="flex flex-col space-y-2">
          {/* Top Row - Share, Contact */}
          <div className="flex space-x-2">
            <Button 
              variant="outline"
              onClick={handleShare}
              className="flex-1 h-10"
            >
              <Share2 className="h-4 w-4 mr-2" />
              <span className="text-sm">Teilen</span>
            </Button>
            
            {/* Contact Seller Button - only show if not the owner and onStartChat is provided */}
            {user && product.seller_id !== user.id && onStartChat && (
              <Button 
                variant="outline"
                onClick={() => onStartChat(product)}
                className="flex-1 h-10"
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                <span className="text-sm">Kontakt</span>
              </Button>
            )}
          </div>
          
          {/* Bottom Row - Back and Buy */}
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="w-full sm:flex-1 h-10"
            >
              Zurück
            </Button>
            <Button
              className="w-full sm:flex-1 h-10"
              disabled={currentStock === 0 || (variants.length > 0 && !selectedVariantId)}
              onClick={() => {
                // Prevent purchasing own product if logged in
                if (user && product.seller_id === user.id) {
                  toast({
                    title: "Nicht möglich",
                    description: "Du kannst dein eigenes Produkt nicht kaufen.",
                    variant: "destructive"
                  });
                  return;
                }

                // If variants exist but none selected
                if (variants.length > 0 && !selectedVariantId) {
                  toast({
                    title: "Variante auswählen",
                    description: "Bitte wähle eine Variante aus.",
                    variant: "destructive"
                  });
                  return;
                }

                const variantName = getSelectedVariantName();
                const cartTitle = variantName 
                  ? `${product.title} - ${variantName}`
                  : product.title;

                addToCart({
                  id: variants.length > 0 && selectedVariantId 
                    ? `${product.id}_${selectedVariantId}` 
                    : product.id,
                  title: cartTitle,
                  price: currentPrice,
                  category: product.category,
                  image_url: product.image_url,
                  product_type: product.product_type,
                  variant_id: selectedVariantId || undefined,
                  variant_name: variantName || undefined
                }, quantity);
                
                toast({
                  title: "Zum Warenkorb hinzugefügt",
                  description: `${cartTitle} wurde zum Warenkorb hinzugefügt.`
                });
                
                onOpenChange(false);
              }}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              <span className="text-sm">Jetzt kaufen</span>
            </Button>
          </div>
        </div>

        {/* Product Meta */}
        <div className="text-xs text-muted-foreground">
          Hinzugefügt am: {new Date(product.created_at).toLocaleDateString('de-DE')}
        </div>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <>
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent side="bottom" className="h-[85vh] overflow-y-auto">
            <SheetHeader className="pb-2">
              <SheetTitle className="flex items-center space-x-2 text-sm">
                <ShoppingCart className="h-4 w-4" />
                <span className="line-clamp-2">{product.title}</span>
              </SheetTitle>
            </SheetHeader>
            {productContent}
          </SheetContent>
        </Sheet>
        <SellerProfileModal
          open={sellerProfileOpen}
          onOpenChange={setSellerProfileOpen}
          sellerId={product.seller_id}
          sellerUsername={sellerUsername}
        />
      </>
    );
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[95vh] overflow-y-auto sm:max-w-2xl w-[95vw] sm:w-full p-3 sm:p-6">
          <DialogHeader className="pb-2">
            <DialogTitle className="flex items-center space-x-2 text-sm sm:text-base">
              <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="line-clamp-2">{product.title}</span>
            </DialogTitle>
          </DialogHeader>
          {productContent}
        </DialogContent>
      </Dialog>
      <SellerProfileModal
        open={sellerProfileOpen}
        onOpenChange={setSellerProfileOpen}
        sellerId={product.seller_id}
        sellerUsername={sellerUsername}
      />
    </>
  );
};

export default ProductModal;

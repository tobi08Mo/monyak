import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Minus, Plus, ShoppingCart, MessageCircle, Share2, Star, User, Calendar, Package, Loader2 } from 'lucide-react';
import { BitcoinIcon, LitecoinIcon } from '@/components/ui/crypto-icons';
import { supabase } from '@/integrations/supabase/client';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useCryptoPrices } from '@/hooks/useCryptoPrices';
import { ImageCarousel } from '@/components/ui/image-carousel';
import SellerProfileModal from '@/components/SellerProfileModal';
import { ProductVariantSelector } from '@/components/ProductVariantSelector';
import { ChatModal } from '@/components/ChatModal';
import { TelegramIntegration } from '@/components/TelegramIntegration';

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

interface SellerProfile {
  username: string;
  created_at: string;
  profile_picture_url?: string | null;
}

const ProductPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const { btcPrice, ltcPrice } = useCryptoPrices();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [sellerProfileOpen, setSellerProfileOpen] = useState(false);
  const [productImages, setProductImages] = useState<string[]>([]);
  const [sellerRating, setSellerRating] = useState<SellerRating | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [salesCount, setSalesCount] = useState(0);

  useEffect(() => {
    if (productId) {
      fetchProduct();
    }
  }, [productId]);

  const fetchProduct = async () => {
    if (!productId) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select('*, subcategories(name)')
      .eq('id', productId)
      .single();

    if (error || !data) {
      toast({
        title: "Produkt nicht gefunden",
        description: "Das Produkt existiert nicht oder wurde entfernt.",
        variant: "destructive"
      });
      navigate('/marketplace');
      return;
    }

    const productWithSubcategory = {
      ...data,
      subcategory_name: data.subcategories?.name || null
    };

    setProduct(productWithSubcategory);
    fetchSellerProfile(data.seller_id);
    fetchProductImages(data.id, data.image_url);
    fetchSellerRating(data.seller_id);
    fetchReviews(data.id);
    fetchVariants(data.id);
    fetchSalesCount(data.seller_id);
    setLoading(false);
  };

  const fetchSalesCount = async (sellerId: string) => {
    const { count } = await supabase
      .from('order_items')
      .select('id, orders!inner(status)', { count: 'exact', head: true })
      .eq('orders.status', 'completed')
      .in('product_id', 
        (await supabase.from('products').select('id').eq('seller_id', sellerId)).data?.map(p => p.id) || []
      );
    setSalesCount(count || 0);
  };

  const fetchSellerProfile = async (sellerId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('username, created_at, profile_picture_url')
      .eq('user_id', sellerId)
      .single();
    
    setSellerProfile(data || null);
  };

  const fetchProductImages = async (productId: string, fallbackImage: string | null) => {
    const { data: images } = await supabase
      .from('product_images')
      .select('image_url')
      .eq('product_id', productId)
      .order('display_order');

    if (images && images.length > 0) {
      setProductImages(images.map(img => img.image_url));
    } else if (fallbackImage) {
      setProductImages([fallbackImage]);
    } else {
      setProductImages([]);
    }
  };

  const fetchSellerRating = async (sellerId: string) => {
    const { data } = await supabase
      .from('seller_ratings')
      .select('average_rating, total_reviews')
      .eq('seller_id', sellerId)
      .single();
    
    setSellerRating(data || null);
  };

  const fetchReviews = async (productId: string) => {
    const { data } = await supabase
      .from('reviews')
      .select('id, rating, comment, created_at, reviewer_id')
      .eq('product_id', productId)
      .not('comment', 'is', null)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!data) {
      setReviews([]);
      return;
    }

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
  };

  const fetchVariants = async (productId: string) => {
    const { data } = await supabase
      .from('product_variants')
      .select('id, name, price_eur, stock, is_active')
      .eq('product_id', productId)
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    
    setVariants(data || []);
  };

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

  const requiresVariantSelection = variants.length > 0 && !selectedVariantId;
  const currentPrice = getCurrentPrice();
  const currentStock = getCurrentStock();
  const btcAmount = btcPrice ? currentPrice / btcPrice : null;
  const ltcAmount = ltcPrice ? currentPrice / ltcPrice : null;

  const handleAddToCart = () => {
    if (!product || !user) return;

    if (product.seller_id === user.id) {
      toast({
        title: "Nicht möglich",
        description: "Du kannst dein eigenes Produkt nicht kaufen.",
        variant: "destructive"
      });
      return;
    }

    if (currentStock === 0) {
      toast({
        title: "Ausverkauft",
        description: "Dieses Produkt ist derzeit nicht verfügbar.",
        variant: "destructive"
      });
      return;
    }

    if (requiresVariantSelection) {
      toast({
        title: "Variante auswählen",
        description: "Bitte wähle zuerst eine Variante aus.",
        variant: "destructive"
      });
      return;
    }

    const selectedVariant = variants.find(v => v.id === selectedVariantId);

    for (let i = 0; i < quantity; i++) {
      addToCart({
        id: product.id,
        title: product.title,
        price: currentPrice,
        image_url: product.image_url,
        category: product.category,
        product_type: product.product_type,
        variant_id: selectedVariantId || undefined,
        variant_name: selectedVariant?.name || undefined
      });
    }

    toast({
      title: "Zum Warenkorb hinzugefügt",
      description: `${quantity}x ${product.title}${selectedVariant ? ` (${selectedVariant.name})` : ''} wurde hinzugefügt.`
    });
  };

  const handleShare = () => {
    if (!product) return;
    const productUrl = `https://oracle-market.store/product/${product.id}`;
    const text = `🛍️ Schau dir dieses Produkt an: ${product.title} - €${product.price.toFixed(2)}`;
    const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(productUrl)}&text=${encodeURIComponent(text)}`;
    window.open(telegramUrl, '_blank');
  };

  const renderStars = (rating: number) => (
    <div className="flex items-center">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`h-4 w-4 ${
            star <= Math.round(rating)
              ? 'fill-yellow-400 text-yellow-400'
              : 'text-muted-foreground/30'
          }`}
        />
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!product) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="container mx-auto px-4 py-3">
          <Button
            variant="ghost"
            onClick={() => navigate('/marketplace')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Zurück zu Produkten
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6">
        {/* Product Title - Mobile Only */}
        <h1 className="text-2xl font-bold mb-4 lg:hidden">{product.title}</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column - Images */}
          <div className="lg:col-span-4">
            {productImages.length > 0 ? (
              <ImageCarousel 
                images={productImages} 
                aspectRatio="square"
                className="w-full rounded-lg overflow-hidden"
              />
            ) : (
              <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                <Package className="h-16 w-16 text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Middle Column - Product Details */}
          <div className="lg:col-span-5 space-y-4">
            {/* Title - Desktop Only */}
            <h1 className="text-2xl font-bold hidden lg:block">{product.title}</h1>

            {/* Type & Category */}
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{product.product_type === 'digital' ? 'Digital' : 'Physical'}</Badge>
              <Badge variant="outline">{product.category}</Badge>
              {product.subcategory_name && (
                <Badge variant="outline">{product.subcategory_name}</Badge>
              )}
            </div>

            {/* Price & Crypto */}
            <div className="space-y-2">
              <div className="text-3xl font-bold text-primary">
                €{currentPrice.toFixed(2)}
              </div>
              <div className="flex flex-wrap gap-4">
                {btcAmount && (
                  <div className="flex items-center gap-1">
                    <BitcoinIcon size="md" />
                    <span>₿{btcAmount.toFixed(8)}</span>
                  </div>
                )}
                {ltcAmount && (
                  <div className="flex items-center gap-1">
                    <LitecoinIcon size="md" />
                    <span>Ł{ltcAmount.toFixed(8)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Stock */}
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium ${
              currentStock > 10 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                : currentStock > 0 
                  ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            }`}>
              <Package className="h-4 w-4" />
              {currentStock > 0 ? `${currentStock} verfügbar` : 'Ausverkauft'}
            </div>

            {/* Variant Selector */}
            {variants.length > 0 && (
              <div className="pt-2">
                <ProductVariantSelector
                  variants={variants}
                  selectedVariantId={selectedVariantId}
                  onSelectVariant={setSelectedVariantId}
                />
              </div>
            )}

            {/* Quantity & Add to Cart */}
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="h-10 w-10"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  type="number"
                  min={1}
                  max={currentStock || 99}
                  value={quantity}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) {
                      setQuantity(Math.max(1, Math.min(val, currentStock || 99)));
                    }
                  }}
                  className="w-16 text-center h-10"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity((q) => Math.min(currentStock || 99, q + 1))}
                  className="h-10 w-10"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <Button
                onClick={handleAddToCart}
                disabled={currentStock === 0 || requiresVariantSelection}
                className="flex-1 h-10"
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                In den Warenkorb
              </Button>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleShare} className="flex-1">
                <Share2 className="h-4 w-4 mr-2" />
                Teilen
              </Button>
              {user && product.seller_id !== user.id && (
                <Button
                  variant="outline"
                  onClick={() => setChatModalOpen(true)}
                  className="flex-1"
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  Kontakt
                </Button>
              )}
            </div>

            <Separator />

            {/* Tabs for Description & Reviews */}
            <Tabs defaultValue="description" className="w-full">
              <TabsList className="w-full">
                <TabsTrigger value="description" className="flex-1">Beschreibung</TabsTrigger>
                <TabsTrigger value="reviews" className="flex-1">
                  Bewertungen {sellerRating?.total_reviews ? `(${sellerRating.total_reviews})` : ''}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="description" className="mt-4">
                <p className="text-muted-foreground whitespace-pre-wrap">
                  {product.description || 'Keine Beschreibung verfügbar.'}
                </p>
              </TabsContent>
              <TabsContent value="reviews" className="mt-4 space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">Noch keine Bewertungen.</p>
                ) : (
                  reviews.map((review) => (
                    <div key={review.id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">@{review.reviewer_username}</span>
                        {renderStars(review.rating)}
                      </div>
                      <p className="text-sm text-muted-foreground">{review.comment}</p>
                      <p className="text-xs text-muted-foreground/70">
                        {new Date(review.created_at).toLocaleDateString('de-DE')}
                      </p>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Column - Seller Info */}
          <div className="lg:col-span-3">
            <div className="bg-card border border-border rounded-lg p-4 space-y-4 sticky top-20">
              <h3 className="font-semibold text-lg">Verkäufer</h3>
              
              <button
                onClick={() => setSellerProfileOpen(true)}
                className="flex items-center gap-3 w-full text-left hover:bg-accent/50 p-2 rounded-lg transition-colors"
              >
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                  {sellerProfile?.profile_picture_url ? (
                    <img 
                      src={sellerProfile.profile_picture_url} 
                      alt={sellerProfile?.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <div>
                  <p className="font-medium">@{sellerProfile?.username || 'Unbekannt'}</p>
                  <p className="text-xs text-muted-foreground">Profil ansehen</p>
                </div>
              </button>

              <Separator />

              {/* Seller Stats */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Mitglied seit
                  </span>
                  <span className="font-medium">
                    {sellerProfile?.created_at 
                      ? new Date(sellerProfile.created_at).toLocaleDateString('de-DE', { year: 'numeric', month: 'short' })
                      : '-'
                    }
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Verkäufe
                  </span>
                  <span className="font-medium">{salesCount}</span>
                </div>
              </div>

              <Separator />

              {/* Rating Breakdown */}
              {sellerRating && sellerRating.total_reviews > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Bewertung</span>
                    <div className="flex items-center gap-2">
                      {renderStars(sellerRating.average_rating)}
                      <span className="text-sm font-medium">
                        {sellerRating.average_rating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Basierend auf {sellerRating.total_reviews} {sellerRating.total_reviews === 1 ? 'Bewertung' : 'Bewertungen'}
                  </p>
                </div>
              )}

              {(!sellerRating || sellerRating.total_reviews === 0) && (
                <p className="text-sm text-muted-foreground text-center">
                  Noch keine Bewertungen
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Seller Profile Modal */}
      <SellerProfileModal
        open={sellerProfileOpen}
        onOpenChange={setSellerProfileOpen}
        sellerId={product.seller_id}
        sellerUsername={sellerProfile?.username || 'Unbekannt'}
      />

      {/* Chat Modal */}
      <ChatModal
        open={chatModalOpen}
        onOpenChange={setChatModalOpen}
        sellerId={product.seller_id}
        productId={product.id}
        productTitle={product.title}
      />
    </div>
  );
};

export default ProductPage;

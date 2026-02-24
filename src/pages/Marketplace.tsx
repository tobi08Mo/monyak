import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { DoorOpen, WalletCards, Bolt, LayoutDashboard, Menu, ShoppingBag, MessageSquareText, PackageOpen, ArrowDownToLine, Megaphone, MessagesSquare, Loader2, Search } from 'lucide-react';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import ProductModal from '@/components/ProductModal';
import ShoppingCart from '@/components/ShoppingCart';
import SellerProfileModal from '@/components/SellerProfileModal';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCart } from '@/hooks/useCart';
import { useUserPresence } from '@/hooks/useUserPresence';
import { useCryptoPrices } from '@/hooks/useCryptoPrices';
import { ChatModal } from '@/components/ChatModal';
import { OracleLogo } from '@/components/OracleLogo';
import { ForumInline } from '@/components/forum/ForumInline';
import { ConversationsModal } from '@/components/ConversationsModal';
import { useChat } from '@/hooks/useChat';
import { useIsMobile } from '@/hooks/use-mobile';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import { useUserRole } from '@/hooks/useUserRole';
import { MarketplaceSidebar } from '@/components/marketplace/MarketplaceSidebar';
import { ProductCardHorizontal } from '@/components/marketplace/ProductCardHorizontal';
import { MarketplaceFilters } from '@/components/marketplace/MarketplaceFilters';
import { MobileCategorySheet } from '@/components/marketplace/MobileCategorySheet';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Input } from '@/components/ui/input';

import { Product } from '@/types/Product';
import { cn } from '@/lib/utils';
import darkTextureBg from '@/assets/dark-texture-bg.jpg';

const Marketplace = () => {
  const { user, profile, loading, signOut } = useAuth();
  const { t } = useLanguage();
  const { isModeratorOrAdmin } = useUserRole();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<{[key: string]: number}>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [btcPrices, setBtcPrices] = useState<{[key: string]: number}>({});
  const [ltcPrices, setLtcPrices] = useState<{[key: string]: number}>({});
  const { btcPrice: currentBtcPrice, ltcPrice: currentLtcPrice } = useCryptoPrices();
  const [userCount, setUserCount] = useState(0);
  const [sellerProfileOpen, setSellerProfileOpen] = useState(false);
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [selectedSellerUsername, setSelectedSellerUsername] = useState('');
  const [sellerRatings, setSellerRatings] = useState<Record<string, { average: number; total: number }>>({});
  const [sellerUsernames, setSellerUsernames] = useState<Record<string, string>>({});
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');
  const [productTypeTab, setProductTypeTab] = useState<'physical' | 'digital' | 'forum'>('digital');
  const { cartItems, addToCart, updateQuantity, removeItem, clearCart, getCartItemCount } = useCart();
  
  // Loading and infinite scroll state
  const [isLoading, setIsLoading] = useState(true);
  const [displayedProducts, setDisplayedProducts] = useState<Product[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerRef = useRef<HTMLDivElement>(null);
  
  // Mobile detection
  const isMobile = useIsMobile();
  const ITEMS_PER_PAGE = isMobile ? 12 : 20;
  
  // New state for modals
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [selectedChatProduct, setSelectedChatProduct] = useState<Product | null>(null);
  const [conversationsModalOpen, setConversationsModalOpen] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<any>(null);
  const [mobileSearchFocused, setMobileSearchFocused] = useState(false);
  const mobileSearchRef = React.useRef<HTMLInputElement>(null);
  
  // New orders notification for sellers
  const [newOrdersCount, setNewOrdersCount] = useState(0);
  
  // Buyer notifications
  const [orderUpdatesCount, setOrderUpdatesCount] = useState(0);
  const [newReportMessagesCount, setNewReportMessagesCount] = useState(0);
  
  // Chat functionality
  const { conversations, fetchConversations } = useChat();
  
  // Track user presence
  useUserPresence();
  
  // Track visitor with user association
  useVisitorTracking('/marketplace');

  // Fetch new orders count for sellers
  const fetchNewOrdersCount = async () => {
    if (!user || (profile?.role !== 'seller' && profile?.role !== 'admin')) return;
    
    try {
      const { data: sellerProducts } = await supabase
        .from('products')
        .select('id')
        .eq('seller_id', user.id);
      
      if (!sellerProducts || sellerProducts.length === 0) {
        setNewOrdersCount(0);
        return;
      }
      
      const productIds = sellerProducts.map(p => p.id);
      
      const { count, error } = await supabase
        .from('order_items')
        .select('order_id, orders!inner(status, order_status)', { count: 'exact', head: true })
        .in('product_id', productIds)
        .or('order_status.eq.confirmed,order_status.eq.pending', { referencedTable: 'orders' });
      
      if (error) {
        console.error('Error fetching new orders count:', error);
        return;
      }
      
      setNewOrdersCount(count || 0);
    } catch (error) {
      console.error('Error fetching new orders:', error);
    }
  };

  // Fetch order updates count for buyers
  const fetchOrderUpdatesCount = async () => {
    if (!user) return;
    
    try {
      const lastSeenOrdersKey = `lastSeenOrders_${user.id}`;
      const lastSeen = localStorage.getItem(lastSeenOrdersKey);
      const lastSeenDate = lastSeen ? new Date(lastSeen) : new Date(0);
      
      const { count, error } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gt('status_updated_at', lastSeenDate.toISOString())
        .in('order_status', ['processing', 'shipped', 'delivered']);
      
      if (error) {
        console.error('Error fetching order updates:', error);
        return;
      }
      
      setOrderUpdatesCount(count || 0);
    } catch (error) {
      console.error('Error fetching order updates:', error);
    }
  };

  // Fetch new report messages count
  const fetchNewReportMessagesCount = async () => {
    if (!user) return;
    
    try {
      const lastSeenReportsKey = `lastSeenReports_${user.id}`;
      const lastSeen = localStorage.getItem(lastSeenReportsKey);
      const lastSeenDate = lastSeen ? new Date(lastSeen) : new Date(0);
      
      const { data: reports, error: reportsError } = await supabase
        .from('seller_reports')
        .select('id')
        .eq('reporter_id', user.id);
      
      if (reportsError || !reports || reports.length === 0) {
        setNewReportMessagesCount(0);
        return;
      }
      
      const reportIds = reports.map(r => r.id);
      
      const { count, error } = await supabase
        .from('report_messages')
        .select('*', { count: 'exact', head: true })
        .in('report_id', reportIds)
        .eq('is_admin', true)
        .gt('created_at', lastSeenDate.toISOString());
      
      if (error) {
        console.error('Error fetching report messages:', error);
        return;
      }
      
      setNewReportMessagesCount(count || 0);
    } catch (error) {
      console.error('Error fetching report messages:', error);
    }
  };

  useEffect(() => {
    fetchNewOrdersCount();
    fetchOrderUpdatesCount();
    fetchNewReportMessagesCount();
    
    const channel = supabase
      .channel('seller-orders-notification')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'orders' }, 
        () => {
          fetchNewOrdersCount();
          fetchOrderUpdatesCount();
        }
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'order_items' },
        () => {
          fetchNewOrdersCount();
        }
      )
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'report_messages' },
        () => {
          fetchNewReportMessagesCount();
        }
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile]);

  useEffect(() => {
    fetchProducts();
    fetchCategories(); 
    fetchUserCount();
    
    const channel = supabase
      .channel('user-count-changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'profiles' }, 
        () => {
          fetchUserCount();
        }
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile]);

  useEffect(() => {
    const productId = searchParams.get('product');
    if (productId && products.length > 0) {
      const product = products.find(p => p.id === productId);
      if (product) {
        openProductModal(product);
      } else {
        toast({
          title: "Produkt nicht gefunden",
          description: "Das gesuchte Produkt existiert nicht mehr oder wurde entfernt.",
          variant: "destructive",
        });
      }
      
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete('product');
      const newUrl = newSearchParams.toString() 
        ? `${window.location.pathname}?${newSearchParams.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, [products, searchParams, toast]);

  useEffect(() => {
    if (currentBtcPrice && products.length > 0) {
      const prices: {[key: string]: number} = {};
      products.forEach(product => {
        prices[product.id] = product.price / currentBtcPrice;
      });
      setBtcPrices(prices);
    }
  }, [currentBtcPrice, products]);

  useEffect(() => {
    if (currentLtcPrice && products.length > 0) {
      const prices: {[key: string]: number} = {};
      products.forEach(product => {
        prices[product.id] = product.price / currentLtcPrice;
      });
      setLtcPrices(prices);
    }
  }, [currentLtcPrice, products]);

  useEffect(() => {
    filterProducts();
    calculateCategoryCounts();
  }, [products, searchTerm, selectedCategory, sortBy, productTypeTab]);

  // Reset displayed products when filtered products change
  useEffect(() => {
    setDisplayedProducts(filteredProducts.slice(0, ITEMS_PER_PAGE));
    setHasMore(filteredProducts.length > ITEMS_PER_PAGE);
  }, [filteredProducts, ITEMS_PER_PAGE]);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          loadMoreProducts();
        }
      },
      { threshold: 0.1 }
    );

    const currentRef = observerRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [hasMore, loadingMore, displayedProducts.length, filteredProducts]);

  // Load more products function
  const loadMoreProducts = useCallback(() => {
    if (loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    setTimeout(() => {
      const currentLength = displayedProducts.length;
      const nextProducts = filteredProducts.slice(currentLength, currentLength + ITEMS_PER_PAGE);
      
      setDisplayedProducts(prev => [...prev, ...nextProducts]);
      setHasMore(currentLength + nextProducts.length < filteredProducts.length);
      setLoadingMore(false);
    }, 100);
  }, [filteredProducts, displayedProducts.length, ITEMS_PER_PAGE, loadingMore, hasMore]);

  // Reset category when switching product type tab
  useEffect(() => {
    setSelectedCategory('all');
  }, [productTypeTab]);

  const fetchCategories = async () => {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name');
    
    if (error) {
      console.error('Error fetching categories:', error);
      return;
    }

    setCategories(data || []);

    const { data: subData, error: subError } = await supabase
      .from('subcategories')
      .select('*')
      .order('name');
    
    if (subError) {
      console.error('Error fetching subcategories:', subError);
      return;
    }

    setSubcategories(subData || []);
  };

  const fetchUserCount = async () => {
    const { count, error } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true });
    
    if (error) {
      console.error('Error fetching user count:', error);
      return;
    }

    setUserCount(count || 0);
  };

  const fetchSellerRatings = async (sellerIds: string[]) => {
    if (!sellerIds || sellerIds.length === 0) return;
    const { data, error } = await supabase
      .from('seller_ratings')
      .select('seller_id, average_rating, total_reviews')
      .in('seller_id', sellerIds);
    if (error) {
      console.error('Error fetching seller ratings:', error);
      return;
    }
    const map: Record<string, { average: number; total: number }> = {};
    (data || []).forEach((r: any) => {
      map[r.seller_id] = { average: Number(r.average_rating), total: r.total_reviews };
    });
    setSellerRatings(map);
  };

  const fetchSellerUsernames = async (sellerIds: string[]) => {
    if (!sellerIds || sellerIds.length === 0) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, username')
      .in('user_id', sellerIds);
    if (error) {
      console.error('Error fetching seller usernames:', error);
      return;
    }
    const map: Record<string, string> = {};
    (data || []).forEach((p: any) => {
      map[p.user_id] = p.username;
    });
    setSellerUsernames(map);
  };

  const fetchProducts = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*, subcategories(name)')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching products:', error);
      toast({
        title: "Fehler",
        description: "Produkte konnten nicht geladen werden.",
        variant: "destructive"
      });
      setIsLoading(false);
      return;
    }

    const productsWithSubcategory = (data || []).map((p: any) => ({
      ...p,
      subcategory_name: p.subcategories?.name || null
    }));

    setProducts(productsWithSubcategory);
    const sellerIds = Array.from(new Set((productsWithSubcategory || []).map((p: any) => p.seller_id)));
    if (sellerIds.length) {
      fetchSellerRatings(sellerIds);
      fetchSellerUsernames(sellerIds);
    }
    if (currentBtcPrice && productsWithSubcategory) {
      const btcPricesMap: {[key: string]: number} = {};
      productsWithSubcategory.forEach(product => {
        btcPricesMap[product.id] = product.price / currentBtcPrice;
      });
      setBtcPrices(btcPricesMap);
    }
    
    if (currentLtcPrice && productsWithSubcategory) {
      const ltcPricesMap: {[key: string]: number} = {};
      productsWithSubcategory.forEach(product => {
        ltcPricesMap[product.id] = product.price / currentLtcPrice;
      });
      setLtcPrices(ltcPricesMap);
    }
    
    setIsLoading(false);
  };

  const calculateCategoryCounts = () => {
    const filteredByType = products.filter(product => 
      (product.product_type || 'physical') === productTypeTab
    );
    
    const counts: {[key: string]: number} = { all: filteredByType.length };
    
    filteredByType.forEach(product => {
      counts[product.category] = (counts[product.category] || 0) + 1;
    });
    
    setCategoryCounts(counts);
  };

  const filterProducts = () => {
    let filtered = products;

    // Filter by product type
    filtered = filtered.filter(product => 
      (product.product_type || 'physical') === productTypeTab
    );

    if (searchTerm) {
      filtered = filtered.filter(product =>
        product.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by category or subcategory
    if (selectedCategory !== 'all') {
      if (selectedCategory.startsWith('sub:')) {
        const subId = selectedCategory.replace('sub:', '');
        filtered = filtered.filter(product => product.subcategory_id === subId);
      } else if (selectedCategory.startsWith('cat:')) {
        const catName = selectedCategory.replace('cat:', '');
        filtered = filtered.filter(product => product.category === catName);
      } else {
        filtered = filtered.filter(product => product.category === selectedCategory);
      }
    }

    switch (sortBy) {
      case 'price-asc':
        filtered = [...filtered].sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        filtered = [...filtered].sort((a, b) => b.price - a.price);
        break;
      default:
        filtered = [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    setFilteredProducts(filtered);
  };

  const getCategoryDisplayName = () => {
    if (selectedCategory === 'all') return 'All';
    if (selectedCategory.startsWith('cat:')) return selectedCategory.replace('cat:', '');
    if (selectedCategory.startsWith('sub:')) {
      const sub = subcategories.find(s => s.id === selectedCategory.replace('sub:', ''));
      return sub?.name || 'Subcategory';
    }
    return selectedCategory;
  };

  const openProductModal = (product: Product) => {
    // Navigate to product page instead of opening modal
    navigate(`/product/${product.id}`);
  };

  const handleAddToCart = async (product: Product) => {
    if (user && product.seller_id === user.id) {
      toast({
        title: "Nicht möglich",
        description: "Du kannst dein eigenes Produkt nicht kaufen.",
        variant: "destructive"
      });
      return;
    }

    const { data: variants } = await supabase
      .from('product_variants')
      .select('id')
      .eq('product_id', product.id)
      .eq('is_active', true)
      .limit(1);

    if (variants && variants.length > 0) {
      toast({
        title: "Variante auswählen",
        description: "Bitte wähle eine Variante im Produktdetail aus.",
      });
      openProductModal(product);
      return;
    }

    addToCart({
      id: product.id,
      title: product.title,
      price: product.price,
      image_url: product.image_url,
      category: product.category,
      product_type: product.product_type
    });
    
    toast({
      title: "Zum Warenkorb hinzugefügt",
      description: `${product.title} wurde zum Warenkorb hinzugefügt.`
    });
  };

  const handleViewSellerProfile = async (sellerId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('user_id', sellerId)
        .single();
      
      if (error) throw error;
      
      setSelectedSellerId(sellerId);
      setSelectedSellerUsername(data?.username || 'Unbekannt');
      setSellerProfileOpen(true);
    } catch (error) {
      console.error('Error fetching seller info:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">{t('auth.loading')}</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className={cn("min-h-screen bg-background", isMobile && "pb-16")} style={{ backgroundImage: `url(${darkTextureBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <OracleLogo size="sm" className="cursor-pointer" />
            
            <div className="flex items-center gap-2">
              <LanguageToggle variant="icon" />
              
              {/* Cart button - desktop only, mobile uses bottom nav */}
              {!isMobile && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setCartOpen(true)}
                  className="relative shrink-0 h-9 border-border/50"
                >
                  <ShoppingBag className="h-4 w-4 mr-1" />
                  <span>{getCartItemCount()}</span>
                </Button>
              )}
              
              {/* Menu dropdown - desktop only */}
              {!isMobile && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-9 px-2 gap-2">
                      {profile?.profile_picture_url ? (
                        <img 
                          src={profile.profile_picture_url} 
                          alt="" 
                          className="h-6 w-6 rounded-full object-cover ring-1 ring-border/50"
                        />
                      ) : (
                        <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                          {profile?.username?.charAt(0).toUpperCase() || '?'}
                        </div>
                      )}
                      <Menu className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem className="text-xs text-muted-foreground" disabled>
                      {profile?.username}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/settings')}>
                      <Bolt className="h-4 w-4 mr-2" />
                      {t('nav.settings')}
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => {
                        if (user) {
                          localStorage.setItem(`lastSeenReports_${user.id}`, new Date().toISOString());
                          setNewReportMessagesCount(0);
                        }
                        navigate('/reports');
                      }} 
                      className="relative"
                    >
                      <Megaphone className="h-4 w-4 mr-2" />
                      {t('nav.reports')}
                      {newReportMessagesCount > 0 && (
                        <Badge variant="destructive" className="ml-auto h-5 min-w-5 flex items-center justify-center text-xs px-1.5">
                          {newReportMessagesCount}
                        </Badge>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => {
                        if (user) {
                          localStorage.setItem(`lastSeenOrders_${user.id}`, new Date().toISOString());
                          setOrderUpdatesCount(0);
                        }
                        navigate('/orders');
                      }} 
                      className="relative"
                    >
                      <ShoppingBag className="h-4 w-4 mr-2" />
                      {t('nav.orders')}
                      {orderUpdatesCount > 0 && (
                        <Badge variant="destructive" className="ml-auto h-5 min-w-5 flex items-center justify-center text-xs px-1.5">
                          {orderUpdatesCount}
                        </Badge>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/wallet')}>
                      <WalletCards className="h-4 w-4 mr-2" />
                      {t('nav.wallet')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setConversationsModalOpen(true)}>
                      <MessageSquareText className="h-4 w-4 mr-2" />
                      {t('nav.messages')}
                    </DropdownMenuItem>
                    {isModeratorOrAdmin && (
                      <DropdownMenuItem onClick={() => navigate('/admin')}>
                        <Bolt className="h-4 w-4 mr-2" />
                        {profile?.role === 'admin' ? t('nav.admin') : t('nav.moderator')}
                      </DropdownMenuItem>
                    )}
                    {(profile?.role === 'seller' || profile?.role === 'admin') && (
                      <DropdownMenuItem onClick={() => navigate('/seller')} className="relative">
                        <LayoutDashboard className="h-4 w-4 mr-2" />
                        {t('nav.seller')}
                        {newOrdersCount > 0 && (
                          <Badge variant="destructive" className="ml-auto h-5 min-w-5 flex items-center justify-center text-xs px-1.5">
                            {newOrdersCount}
                          </Badge>
                        )}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                      <DoorOpen className="h-4 w-4 mr-2" />
                      {t('nav.logout')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content with Sidebar Layout */}
      <div className="max-w-[1600px] mx-auto px-4 py-6">
        {/* Product Type Tabs */}
        <div className="mb-6">
          <Tabs value={productTypeTab} onValueChange={(v) => setProductTypeTab(v as 'physical' | 'digital' | 'forum')} className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-md h-10 bg-card border border-border/50">
              <TabsTrigger value="physical" className="flex items-center gap-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <PackageOpen className="h-3.5 w-3.5" />
                <span>{t('marketplace.products')}</span>
              </TabsTrigger>
              <TabsTrigger value="digital" className="flex items-center gap-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>{t('marketplace.digital')}</span>
              </TabsTrigger>
              <TabsTrigger value="forum" className="flex items-center gap-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <MessagesSquare className="h-3.5 w-3.5" />
                <span>{t('marketplace.forum')}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Forum View */}
        {productTypeTab === 'forum' ? (
          <ForumInline />
        ) : (
          <div className="flex gap-6">
            {/* Sidebar */}
            <MarketplaceSidebar
              categories={categories}
              subcategories={subcategories}
              categoryCounts={categoryCounts}
              selectedCategory={selectedCategory}
              onCategorySelect={setSelectedCategory}
              productTypeTab={productTypeTab}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
            />

            {/* Main Content */}
            <main className="flex-1 min-w-0">
              {/* Mobile Search & Category Filter */}
              <div className="lg:hidden mb-4 flex gap-2">
                <MobileCategorySheet
                  categories={categories}
                  subcategories={subcategories}
                  categoryCounts={categoryCounts}
                  selectedCategory={selectedCategory}
                  onCategorySelect={setSelectedCategory}
                  productTypeTab={productTypeTab}
                />
                <div className="relative flex-1">
                  <Input
                    ref={mobileSearchRef}
                    type="text"
                    placeholder={t('marketplace.search')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="h-9 bg-card border-border pl-3 pr-10"
                  />
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                </div>
              </div>

              {/* Filters */}
              <MarketplaceFilters
                sortBy={sortBy}
                onSortChange={setSortBy}
                selectedCategory={selectedCategory}
                categoryName={getCategoryDisplayName()}
              />

              {/* Products List */}
              {isLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-36 bg-card border border-border rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {displayedProducts.map((product) => (
                      <ProductCardHorizontal
                        key={product.id}
                        product={product}
                        sellerRating={sellerRatings[product.seller_id]}
                        sellerUsername={sellerUsernames[product.seller_id]}
                        onProductClick={openProductModal}
                        onViewSeller={handleViewSellerProfile}
                        isOwner={user?.id === product.seller_id}
                        btcPrice={btcPrices[product.id]}
                        ltcPrice={ltcPrices[product.id]}
                      />
                    ))}
                  </div>

                  {/* Infinite Scroll Loader */}
                  {hasMore && (
                    <div 
                      ref={observerRef} 
                      className="flex justify-center items-center py-8"
                    >
                      {loadingMore && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-5 w-5 animate-spin" />
                          <span className="text-sm">{t('marketplace.loadingMore')}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {!hasMore && displayedProducts.length > 0 && (
                    <div className="text-center py-6">
                      <p className="text-sm text-muted-foreground">
                        {t('marketplace.productsShown').replace('{shown}', String(displayedProducts.length)).replace('{total}', String(filteredProducts.length))}
                      </p>
                    </div>
                  )}
                </>
              )}

              {!isLoading && filteredProducts.length === 0 && (
                <div className="text-center py-16 space-y-4">
                  <div className="mx-auto w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                    <PackageOpen className="h-8 w-8 text-muted-foreground/40" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-foreground font-medium">{t('marketplace.noProducts')}</p>
                    <p className="text-sm text-muted-foreground/70">{t('marketplace.noProductsHint')}</p>
                  </div>
                </div>
              )}
            </main>
          </div>
        )}
      </div>

      {/* Product Modal */}
      <ProductModal
        product={selectedProduct}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />

      {/* Shopping Cart */}
      <ShoppingCart 
        open={cartOpen} 
        onOpenChange={setCartOpen}
        cartItems={cartItems}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onClearCart={clearCart}
      />

      {/* Seller Profile Modal */}
      <SellerProfileModal
        open={sellerProfileOpen}
        onOpenChange={setSellerProfileOpen}
        sellerId={selectedSellerId}
        sellerUsername={selectedSellerUsername}
      />

      {/* Chat Modal */}
      {selectedChatProduct && (
        <ChatModal
          open={chatModalOpen}
          onOpenChange={setChatModalOpen}
          sellerId={selectedChatProduct.seller_id}
          productId={selectedChatProduct.id}
          productTitle={selectedChatProduct.title}
        />
      )}

      {/* Conversations Modal */}
      <ConversationsModal
        open={conversationsModalOpen}
        onOpenChange={setConversationsModalOpen}
        onSelectConversation={(conv) => setSelectedConversation(conv)}
      />

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        onSearchClick={() => {
          mobileSearchRef.current?.focus();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onMessagesClick={() => setConversationsModalOpen(true)}
        onCartClick={() => setCartOpen(true)}
        unreadMessages={0}
        orderUpdates={orderUpdatesCount}
      />
    </div>
  );
};

export default Marketplace;

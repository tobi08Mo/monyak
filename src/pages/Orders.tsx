import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, PackageSearch, Truck, CircleCheckBig, SquareArrowOutUpRight, ChevronLeft, ArrowDownToLine, FileText, FileIcon, Download } from 'lucide-react';
import ReviewModal from '@/components/ReviewModal';
import SellerProfileModal from '@/components/SellerProfileModal';
import { EscrowStatus } from '@/components/EscrowStatus';

interface Order {
  id: string;
  total_amount_eur: number;
  status: string;
  order_status: string;
  created_at: string;
  tracking_number: string | null;
  tracking_url: string | null;
  shipping_first_name: string | null;
  shipping_last_name: string | null;
  shipping_street: string | null;
  shipping_house_number: string | null;
  shipping_postal_code: string | null;
  shipping_city: string | null;
  shipping_country: string | null;
  escrow_status: string | null;
  auto_release_at: string | null;
  buyer_confirmed_at: string | null;
  payment_currency: string | null;
}

interface OrderWithSellers extends Order {
  sellers: Array<{
    seller_id: string;
    seller_username: string;
    has_review: boolean;
  }>;
  blockchain_tx_hash?: string | null;
  blockchain_tx_status?: string | null;
}

interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  price_eur: number;
  product_title?: string;
  product_type?: string;
  digital_content?: string | null;
  digital_content_delivered_at?: string | null;
  digital_content_images?: string[] | null;
  digital_content_files?: string[] | null;
  seller_id?: string;
  seller_username?: string;
  has_review?: boolean;
}

const Orders: React.FC = () => {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderWithSellers[]>([]);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItem[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [selectedSellerUsername, setSelectedSellerUsername] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProductTitle, setSelectedProductTitle] = useState('');
  const [sellerProfileOpen, setSellerProfileOpen] = useState(false);

  // Track visitor with user association
  useVisitorTracking('/orders');

  const fetchOrderItems = async (orderIds: string[], userId: string) => {
    if (orderIds.length === 0) {
      setItemsByOrder({});
      return;
    }
    
    console.log('Fetching order items for orders:', orderIds);
    
    const { data: itemsData, error: itemsError } = await supabase
      .from('order_items')
      .select(`
        *,
        products (
          title,
          product_type,
          seller_id,
        profiles!products_seller_id_fkey (username)
        )
      `)
      .in('order_id', orderIds);
    
    if (itemsError) {
      console.error('Error fetching order items:', itemsError);
      throw itemsError;
    }
    
    // Fetch existing reviews for these order items
    const productIds = itemsData?.map(it => it.product_id) || [];
    const { data: existingReviews } = await supabase
      .from('reviews')
      .select('product_id, order_id')
      .in('order_id', orderIds)
      .in('product_id', productIds)
      .eq('reviewer_id', userId);
    
    const reviewedProducts = new Set(
      existingReviews?.map(r => `${r.order_id}-${r.product_id}`) || []
    );
    
    console.log('Fetched order items:', itemsData);
    
    const grouped: Record<string, OrderItem[]> = {};
    (itemsData || []).forEach((it: any) => {
      if (!grouped[it.order_id]) grouped[it.order_id] = [];
      grouped[it.order_id].push({
        id: it.id,
        order_id: it.order_id,
        product_id: it.product_id,
        quantity: it.quantity,
        price_eur: Number(it.price_eur),
        product_title: it.products?.title || undefined,
        product_type: it.products?.product_type || undefined,
        digital_content: it.digital_content || null,
        digital_content_delivered_at: it.digital_content_delivered_at || null,
        digital_content_images: it.digital_content_images || null,
        digital_content_files: it.digital_content_files || null,
        seller_id: it.products?.seller_id || undefined,
        seller_username: it.products?.profiles?.username || 'Unbekannt',
        has_review: reviewedProducts.has(`${it.order_id}-${it.product_id}`)
      });
    });
    
    console.log('Grouped items with digital content:', grouped);
    setItemsByOrder(grouped);
  };

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      setIsLoading(true);
      try {
        // Single query: Fetch orders with all related data in one go
        const { data: ordersData, error: ordersError } = await supabase
          .from('orders')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (ordersError) throw ordersError;
        const ordersList = ordersData || [];
        
        if (ordersList.length === 0) {
          setOrders([]);
          setItemsByOrder({});
          setIsLoading(false);
          return;
        }

        const orderIds = ordersList.map((o: any) => o.id);

        // Batch fetch all order items with products and seller info in ONE query
        const { data: allOrderItems } = await supabase
          .from('order_items')
          .select(`
            order_id,
            product_id,
            products!inner(seller_id, profiles!inner(username))
          `)
          .in('order_id', orderIds);

        // Batch fetch all reviews for these orders in ONE query
        const { data: allReviews } = await supabase
          .from('reviews')
          .select('order_id, seller_id')
          .in('order_id', orderIds)
          .eq('reviewer_id', user.id);

        // Batch fetch all escrow data in ONE query
        const { data: allEscrowData } = await supabase
          .from('escrow_holdings')
          .select('order_id, blockchain_tx_hash, blockchain_tx_status')
          .in('order_id', orderIds);

        // Build lookup maps for O(1) access
        const reviewedByOrder = new Map<string, Set<string>>();
        (allReviews || []).forEach((r: any) => {
          if (!reviewedByOrder.has(r.order_id)) {
            reviewedByOrder.set(r.order_id, new Set());
          }
          reviewedByOrder.get(r.order_id)!.add(r.seller_id);
        });

        const escrowByOrder = new Map<string, any>();
        (allEscrowData || []).forEach((e: any) => {
          escrowByOrder.set(e.order_id, e);
        });

        const itemsByOrderId = new Map<string, any[]>();
        (allOrderItems || []).forEach((item: any) => {
          if (!itemsByOrderId.has(item.order_id)) {
            itemsByOrderId.set(item.order_id, []);
          }
          itemsByOrderId.get(item.order_id)!.push(item);
        });

        // Build final orders with sellers
        const ordersWithSellers = ordersList.map((order: any) => {
          const orderItems = itemsByOrderId.get(order.id) || [];
          const reviewedSellers = reviewedByOrder.get(order.id) || new Set();
          const escrowData = escrowByOrder.get(order.id);

          const sellersMap = new Map<string, { seller_id: string; seller_username: string; has_review: boolean }>();
          orderItems.forEach((item: any) => {
            const sellerId = item.products.seller_id;
            if (!sellersMap.has(sellerId)) {
              sellersMap.set(sellerId, {
                seller_id: sellerId,
                seller_username: item.products.profiles.username,
                has_review: reviewedSellers.has(sellerId)
              });
            }
          });

          return {
            ...order,
            sellers: Array.from(sellersMap.values()),
            blockchain_tx_hash: escrowData?.blockchain_tx_hash || null,
            blockchain_tx_status: escrowData?.blockchain_tx_status || null
          };
        });

        setOrders(ordersWithSellers as any);
        await fetchOrderItems(orderIds, user.id);
      } catch (e) {
        console.error('Fehler beim Laden der Bestellungen:', e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [user]);

  // Real-time subscription for order_items updates (when seller delivers digital content)
  useEffect(() => {
    if (!user || orders.length === 0) return;

    const orderIds = orders.map(o => o.id);
    console.log('Setting up realtime subscription for orders:', orderIds);

    const channel = supabase
      .channel('order-items-updates-' + user.id)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'order_items'
        },
        async (payload) => {
          console.log('Received realtime update:', payload);
          const updatedItem = payload.new as any;
          
          // Check if this update is for one of the user's orders
          if (orderIds.includes(updatedItem.order_id)) {
            console.log('Update is for user order, refreshing items...');
            await fetchOrderItems(orderIds, user.id);
          }
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
      });

    return () => {
      console.log('Cleaning up realtime subscription');
      supabase.removeChannel(channel);
    };
  }, [user, orders]);

  const handleReviewProduct = (orderId: string, sellerId: string, sellerUsername: string, productId: string, productTitle: string) => {
    setSelectedOrderId(orderId);
    setSelectedSellerId(sellerId);
    setSelectedSellerUsername(sellerUsername);
    setSelectedProductId(productId);
    setSelectedProductTitle(productTitle);
    setReviewModalOpen(true);
  };

  const handleViewSellerProfile = (sellerId: string, sellerUsername: string) => {
    setSelectedSellerId(sellerId);
    setSelectedSellerUsername(sellerUsername);
    setSellerProfileOpen(true);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processing':
        return <PackageSearch className="h-4 w-4 text-blue-500" />;
      case 'shipped':
        return <Truck className="h-4 w-4 text-orange-500" />;
      case 'delivered':
        return <CircleCheckBig className="h-4 w-4 text-green-500" />;
      default:
        return <CircleCheckBig className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'processing':
        return 'bg-yellow-100 text-yellow-800';
      case 'shipped':
        return 'bg-orange-100 text-orange-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return t('orders.pending');
      case 'confirmed':
        return t('orders.confirmed');
      case 'processing':
        return t('orders.processing');
      case 'shipped':
        return t('orders.shipped');
      case 'delivered':
        return t('orders.delivered');
      case 'cancelled':
        return t('orders.cancelled');
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen bg-background p-3 sm:p-6 overflow-x-hidden">
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h1 className="text-xl sm:text-3xl font-bold font-cinzel">{t('orders.myOrders')}</h1>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => navigate('/marketplace')}
            className="flex items-center gap-2"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{t('nav.backToMarketplace')}</span>
            <span className="sm:hidden">{t('nav.back')}</span>
          </Button>
        </div>

        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-xl">{t('orders.orderHistory')} ({orders.length})</CardTitle>
            <CardDescription className="text-sm">{t('orders.showHistory')}</CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {isLoading ? (
              <p className="text-muted-foreground">{t('orders.loading')}</p>
            ) : orders.length === 0 ? (
              <p className="text-muted-foreground">{t('orders.noOrders')}</p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div key={order.id} className="border rounded-lg p-3 sm:p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm sm:text-base truncate">{t('orders.orderNumber')} #{order.id.slice(0,8)}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">{new Date(order.created_at).toLocaleString('de-DE')}</p>
                      </div>
                      <div className="text-left sm:text-right flex sm:flex-col items-center sm:items-end gap-2">
                        <p className="text-base sm:text-lg font-bold text-primary">€{Number(order.total_amount_eur).toFixed(2)}</p>
                        {/* Only show status for orders with physical products */}
                        {(itemsByOrder[order.id] || []).some(it => it.product_type !== 'digital') && (
                          <div className="flex items-center gap-2">
                            {getStatusIcon(order.order_status)}
                            <Badge className={`${getStatusColor(order.order_status)} text-xs`}>
                              {getStatusLabel(order.order_status)}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>

                    {order.tracking_number && (
                      <div className="mb-3 p-3 bg-muted rounded">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{t('orders.trackingNumber')}: {order.tracking_number}</p>
                            <p className="text-xs text-muted-foreground">{t('orders.trackPackage')}</p>
                          </div>
                          {order.tracking_url && (
                            <Button variant="outline" size="sm" asChild>
                              <a 
                                href={order.tracking_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="flex items-center gap-1"
                              >
                                <SquareArrowOutUpRight className="h-3 w-3" />
                                {t('orders.track')}
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Escrow Status */}
                    <EscrowStatus
                      orderId={order.id}
                      escrowStatus={order.escrow_status}
                      autoReleaseAt={order.auto_release_at}
                      buyerConfirmedAt={order.buyer_confirmed_at}
                      orderCreatedAt={order.created_at}
                      isDigitalProduct={(itemsByOrder[order.id] || []).some(item => item.product_type === 'digital')}
                      blockchainTxHash={order.blockchain_tx_hash}
                      blockchainTxStatus={order.blockchain_tx_status}
                      paymentCurrency={order.payment_currency}
                      onRelease={() => {
                        // Refresh orders to update escrow status
                        if (user) {
                          supabase
                            .from('orders')
                            .select('*')
                            .eq('user_id', user.id)
                            .order('created_at', { ascending: false })
                            .then(({ data }) => {
                              if (data) setOrders(data as any);
                            });
                        }
                      }}
                    />

                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <h4 className="font-medium text-sm">{t('orders.items')}</h4>
                        <ul className="text-xs sm:text-sm text-muted-foreground list-disc pl-5">
                          {(itemsByOrder[order.id] || []).map((it) => (
                            <li key={it.id} className="break-words">
                              {it.quantity}x {it.product_title || `${t('product.product')} ${it.product_id.slice(0,8)}`} (€{it.price_eur.toFixed(2)})
                              {it.product_type === 'digital' && (
                                <Badge variant="secondary" className="ml-2 text-xs">Digital</Badge>
                              )}
                            </li>
                          ))}
                        </ul>

                        {/* Digital Content Section - Show for all orders with digital items */}
                        {(() => {
                            const digitalItems = (itemsByOrder[order.id] || []).filter(
                              it => it.product_type === 'digital'
                            );
                            if (digitalItems.length === 0) return null;
                            
                            // Check if any digital item has content delivered (text, images, or files)
                            const hasDeliveredContent = digitalItems.some(it => 
                              it.digital_content || 
                              (it.digital_content_images && it.digital_content_images.length > 0) || 
                              (it.digital_content_files && it.digital_content_files.length > 0)
                            );
                            const hasWaitingContent = digitalItems.some(it => 
                              !it.digital_content && 
                              (!it.digital_content_images || it.digital_content_images.length === 0) && 
                              (!it.digital_content_files || it.digital_content_files.length === 0)
                            );
                            
                            return (
                              <div className="mt-4 space-y-3">
                                {/* Delivered content */}
                                {hasDeliveredContent && (
                                  <div className="p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
                                    <div className="flex items-center gap-2 mb-2">
                                      <Download className="h-4 w-4 text-green-600" />
                                       <h4 className="font-medium text-sm text-green-800 dark:text-green-200">
                                         {t('orders.digitalContent')}
                                       </h4>
                                    </div>
                                    <div className="space-y-3">
                                      {digitalItems.filter(it => it.digital_content || (it.digital_content_images && it.digital_content_images.length > 0) || (it.digital_content_files && it.digital_content_files.length > 0)).map((item) => (
                                        <div key={item.id} className="bg-white dark:bg-background p-3 rounded border">
                                          <p className="text-xs font-medium text-muted-foreground mb-1">
                                            {item.product_title}:
                                          </p>
                                          {item.digital_content && (
                                            <pre className="text-sm whitespace-pre-wrap break-all bg-muted p-2 rounded font-mono">
                                              {item.digital_content}
                                            </pre>
                                          )}
                                          {item.digital_content_images && item.digital_content_images.length > 0 && (
                                            <div className="mt-2 flex flex-wrap gap-2">
                                              {item.digital_content_images.map((url, idx) => (
                                                <a key={idx} href={url} target="_blank" rel="noopener noreferrer">
                                                  <img
                                                    src={url}
                                                    alt={`${t('orders.image')} ${idx + 1}`}
                                                    className="w-20 h-20 object-cover rounded-lg border hover:opacity-80 transition-opacity"
                                                  />
                                                </a>
                                              ))}
                                            </div>
                                          )}
                                          {item.digital_content_files && item.digital_content_files.length > 0 && (
                                            <div className="mt-2 space-y-1">
                                              <p className="text-xs font-medium text-muted-foreground">{t('orders.files')}:</p>
                                              {item.digital_content_files.map((url, idx) => {
                                                const fileName = (() => {
                                                  try {
                                                    const urlObj = new URL(url);
                                                    const pathParts = urlObj.pathname.split('/');
                                                    const fullName = pathParts[pathParts.length - 1];
                                                    const underscoreIndex = fullName.indexOf('_');
                                                    if (underscoreIndex > 30) {
                                                      return decodeURIComponent(fullName.substring(underscoreIndex + 1));
                                                    }
                                                    return decodeURIComponent(fullName);
                                                  } catch {
                                                    return `${t('orders.file')} ${idx + 1}`;
                                                  }
                                                })();
                                                return (
                                                  <a
                                                    key={idx}
                                                    href={url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-2 p-2 bg-muted rounded hover:bg-muted/80 transition-colors"
                                                  >
                                                    <FileIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                    <span className="text-sm truncate flex-1">{fileName}</span>
                                                    <Download className="h-4 w-4 text-primary flex-shrink-0" />
                                                  </a>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                
                                {/* Waiting for seller */}
                                {hasWaitingContent && (
                                  <div className="p-3 bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                                    <div className="flex items-center gap-2">
                                      <FileText className="h-4 w-4 text-yellow-600" />
                                       <h4 className="font-medium text-sm text-yellow-800 dark:text-yellow-200">
                                         {t('orders.waitingForSeller')}
                                       </h4>
                                     </div>
                                     <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">
                                       {t('orders.sellerPreparing')}
                                     </p>
                                    <ul className="text-xs text-yellow-700 dark:text-yellow-300 mt-1 list-disc pl-4">
                                      {digitalItems.filter(it => !it.digital_content && (!it.digital_content_images || it.digital_content_images.length === 0) && (!it.digital_content_files || it.digital_content_files.length === 0)).map((item) => (
                                        <li key={item.id}>{item.product_title}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                        {/* Product Reviews Section */}
                        {(() => {
                          const orderItems = itemsByOrder[order.id] || [];
                          const hasPhysicalProducts = orderItems.some(it => it.product_type !== 'digital');
                          const physicalDelivered = hasPhysicalProducts && order.order_status === 'delivered';
                          
                          // Filter items that can be reviewed
                          const reviewableItems = orderItems.filter(item => {
                            if (item.product_type === 'digital') {
                              return !!item.digital_content_delivered_at;
                            }
                            return physicalDelivered;
                          });
                          
                          if (reviewableItems.length === 0) return null;
                          
                          return (
                            <div className="mt-3">
                              <h4 className="font-medium text-sm mb-2">{t('orders.rateProducts')}</h4>
                              <div className="space-y-2">
                                {reviewableItems.map((item) => (
                                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-muted rounded">
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium truncate">{item.product_title}</p>
                                      <button
                                        onClick={() => item.seller_id && handleViewSellerProfile(item.seller_id, item.seller_username || t('orders.unknown'))}
                                        className="text-xs text-muted-foreground hover:text-primary hover:underline"
                                      >
                                        @{item.seller_username}
                                      </button>
                                    </div>
                                    <Button
                                      variant={item.has_review ? "outline" : "default"}
                                      size="sm"
                                      onClick={() => handleReviewProduct(
                                        order.id, 
                                        item.seller_id || '', 
                                        item.seller_username || t('orders.unknown'),
                                        item.product_id,
                                        item.product_title || t('product.product')
                                      )}
                                      disabled={item.has_review}
                                      className="flex items-center gap-1 w-full sm:w-auto justify-center"
                                    >
                                      <Star className="h-3 w-3" />
                                      {item.has_review ? t('orders.rated') : t('orders.rate')}
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Only show shipping address if order has physical products */}
                      {(itemsByOrder[order.id] || []).some(it => it.product_type !== 'digital') && (
                        <div>
                          <h4 className="font-medium text-sm">{t('orders.shippingAddress')}</h4>
                          <p className="text-xs sm:text-sm text-muted-foreground break-words">
                            {order.shipping_first_name} {order.shipping_last_name}, {order.shipping_street} {order.shipping_house_number}, {order.shipping_postal_code} {order.shipping_city}, {order.shipping_country}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <ReviewModal
          open={reviewModalOpen}
          onOpenChange={setReviewModalOpen}
          orderId={selectedOrderId}
          sellerId={selectedSellerId}
          sellerUsername={selectedSellerUsername}
          productId={selectedProductId}
          productTitle={selectedProductTitle}
          onReviewSubmitted={() => {
            const fetchData = async () => {
              setIsLoading(true);
              try {
                const { data: ordersData, error: ordersError } = await supabase
                  .from('orders')
                  .select('*')
                  .eq('user_id', user!.id)
                  .order('created_at', { ascending: false });

                if (ordersError) throw ordersError;
                const ordersList = ordersData || [];

                const ordersWithSellers = await Promise.all(
                  ordersList.map(async (order: any) => {
                    const { data: orderItems } = await supabase
                      .from('order_items')
                      .select(`
                        product_id,
                        products!inner(seller_id, profiles!inner(username))
                      `)
                      .eq('order_id', order.id);

                    const sellers = orderItems?.map((item: any) => ({
                      seller_id: item.products.seller_id,
                      seller_username: item.products.profiles.username,
                      has_review: false
                    })) || [];

                    if (sellers.length > 0) {
                      const { data: reviews } = await supabase
                        .from('reviews')
                        .select('seller_id')
                        .eq('order_id', order.id)
                        .eq('reviewer_id', user!.id);

                      const reviewedSellerIds = new Set(reviews?.map(r => r.seller_id) || []);
                      sellers.forEach(seller => {
                        seller.has_review = reviewedSellerIds.has(seller.seller_id);
                      });
                    }

                    return {
                      ...order,
                      sellers: sellers.filter((seller, index, self) => 
                        index === self.findIndex(s => s.seller_id === seller.seller_id)
                      )
                    };
                  })
                );

                setOrders(ordersWithSellers as any);
              } catch (e) {
                console.error('Fehler beim Laden der Bestellungen:', e);
              } finally {
                setIsLoading(false);
              }
            };
            fetchData();
            setReviewModalOpen(false);
          }}
        />

        <SellerProfileModal
          open={sellerProfileOpen}
          onOpenChange={setSellerProfileOpen}
          sellerId={selectedSellerId}
          sellerUsername={selectedSellerUsername}
          onProductClick={(productId) => {
            navigate(`/marketplace?product=${productId}`);
          }}
        />
      </div>
    </div>
  );
};

export default Orders;
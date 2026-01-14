import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Shield, CheckCircle, Clock, RefreshCw, AlertTriangle, Timer, ExternalLink, User } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { DisputeModal } from './DisputeModal';

interface OrderItemInfo {
  id: string;
  product_id: string;
  product_title: string;
  quantity: number;
  price_eur: number;
}

interface EscrowHolding {
  id: string;
  seller_id: string;
  seller_username?: string;
  status: string;
  amount_crypto: number;
  amount_eur: number;
  seller_amount_crypto: number;
  seller_amount_eur: number;
  currency: string;
  auto_release_at: string;
  blockchain_tx_hash?: string | null;
  blockchain_tx_status?: string | null;
  items: OrderItemInfo[];
}

interface EscrowStatusProps {
  orderId: string;
  escrowStatus: string | null;
  autoReleaseAt: string | null;
  buyerConfirmedAt: string | null;
  orderCreatedAt: string;
  isDigitalProduct: boolean;
  onRelease?: () => void;
  blockchainTxHash?: string | null;
  blockchainTxStatus?: string | null;
  paymentCurrency?: string | null;
}

export const EscrowStatus: React.FC<EscrowStatusProps> = ({
  orderId,
  escrowStatus,
  autoReleaseAt,
  buyerConfirmedAt,
  orderCreatedAt,
  isDigitalProduct,
  onRelease,
  blockchainTxHash,
  blockchainTxStatus,
  paymentCurrency
}) => {
  const { toast } = useToast();
  const [releasing, setReleasing] = useState<string | null>(null);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeTarget, setDisputeTarget] = useState<{ sellerId: string; sellerUsername: string; holdingId: string } | null>(null);
  const [holdings, setHoldings] = useState<EscrowHolding[]>([]);
  const [loadingHoldings, setLoadingHoldings] = useState(false);

  // Load escrow holdings with seller info and order items
  useEffect(() => {
    const loadHoldings = async () => {
      if (!orderId || !escrowStatus || escrowStatus === 'none') return;
      
      setLoadingHoldings(true);
      try {
        // Load escrow holdings
        const { data: holdingsData, error: holdingsError } = await supabase
          .from('escrow_holdings')
          .select('*')
          .eq('order_id', orderId);

        if (holdingsError) throw holdingsError;

        // Load order items with product info
        const { data: orderItems, error: itemsError } = await supabase
          .from('order_items')
          .select(`
            id,
            product_id,
            quantity,
            price_eur,
            products (
              title,
              seller_id
            )
          `)
          .eq('order_id', orderId);

        if (itemsError) throw itemsError;

        // Get seller usernames and group items by seller
        const holdingsWithData = await Promise.all(
          (holdingsData || []).map(async (holding) => {
            const { data: profile } = await supabase
              .from('profiles')
              .select('username')
              .eq('user_id', holding.seller_id)
              .maybeSingle();
            
            // Filter items for this seller
            const sellerItems = (orderItems || [])
              .filter((item: any) => item.products?.seller_id === holding.seller_id)
              .map((item: any) => ({
                id: item.id,
                product_id: item.product_id,
                product_title: item.products?.title || 'Unbekanntes Produkt',
                quantity: item.quantity,
                price_eur: Number(item.price_eur)
              }));
            
            return {
              ...holding,
              seller_username: profile?.username || 'Unbekannt',
              items: sellerItems
            };
          })
        );

        setHoldings(holdingsWithData);
      } catch (error) {
        console.error('Error loading escrow holdings:', error);
      } finally {
        setLoadingHoldings(false);
      }
    };

    loadHoldings();
  }, [orderId, escrowStatus]);

  const handleRelease = async (holdingId?: string) => {
    setReleasing(holdingId || 'all');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const { data, error } = await supabase.functions.invoke('release-escrow', {
        body: { 
          orderId, 
          escrowHoldingId: holdingId,
          isAutoRelease: false 
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      toast({
        title: 'Erfolg',
        description: holdingId 
          ? 'Zahlung wurde an den Verkäufer freigegeben'
          : 'Alle Zahlungen wurden freigegeben'
      });

      onRelease?.();
    } catch (error: any) {
      console.error('Error releasing escrow:', error);
      toast({
        title: 'Fehler',
        description: error.message || 'Escrow konnte nicht freigegeben werden',
        variant: 'destructive'
      });
    } finally {
      setReleasing(null);
    }
  };

  // If no escrow status or already released, don't show anything
  if (!escrowStatus || escrowStatus === 'none') {
    return null;
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'held':
        return (
          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            <Shield className="h-3 w-3 mr-1" />
            Im Escrow
          </Badge>
        );
      case 'released':
        return (
          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
            <CheckCircle className="h-3 w-3 mr-1" />
            Freigegeben
          </Badge>
        );
      case 'partial_released':
        return (
          <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            <Clock className="h-3 w-3 mr-1" />
            Teilweise freigegeben
          </Badge>
        );
      case 'refunded':
        return (
          <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
            Erstattet
          </Badge>
        );
      case 'disputed':
        return (
          <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
            Im Streitfall
          </Badge>
        );
      default:
        return null;
    }
  };

  const getRemainingDays = (releaseDate: string) => {
    const now = new Date();
    const release = new Date(releaseDate);
    const diffTime = release.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Calculate time until dispute can be opened
  const getDisputeAvailableAt = () => {
    const orderDate = new Date(orderCreatedAt);
    const requiredDays = isDigitalProduct ? 2 : 5;
    return new Date(orderDate.getTime() + requiredDays * 24 * 60 * 60 * 1000);
  };

  // State for real-time countdown
  const [timeUntilDispute, setTimeUntilDispute] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    canDispute: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, canDispute: false });

  useEffect(() => {
    const calculateTimeRemaining = () => {
      const hasHeldHoldings = holdings.some(h => h.status === 'held');
      if (!hasHeldHoldings) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, canDispute: false };
      }

      const now = new Date();
      const disputeAvailableAt = getDisputeAvailableAt();
      const diffMs = disputeAvailableAt.getTime() - now.getTime();

      if (diffMs <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, canDispute: true };
      }

      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      return { days, hours, minutes, seconds, canDispute: false };
    };

    setTimeUntilDispute(calculateTimeRemaining());
    const interval = setInterval(() => {
      setTimeUntilDispute(calculateTimeRemaining());
    }, 1000);

    return () => clearInterval(interval);
  }, [orderCreatedAt, isDigitalProduct, holdings]);

  const formatTimeRemaining = () => {
    const { days, hours, minutes, seconds } = timeUntilDispute;
    
    if (days > 0) {
      return `${days}T ${hours}h ${minutes}m ${seconds}s`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const disputeEnabled = timeUntilDispute.canDispute;
  const heldHoldings = holdings.filter(h => h.status === 'held');
  const releasedHoldings = holdings.filter(h => h.status === 'released');
  const hasMultipleSellers = holdings.length > 1;

  if (loadingHoldings) {
    return (
      <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span className="text-sm">Lade Escrow-Status...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-sm">Escrow-Status</span>
          </div>
          {getStatusBadge(escrowStatus)}
        </div>

        {/* Show per-seller escrow holdings */}
        {hasMultipleSellers && heldHoldings.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-blue-200 dark:border-blue-700">
            <p className="text-xs text-muted-foreground">
              Diese Bestellung enthält Artikel von {holdings.length} Verkäufern:
            </p>
            
            {heldHoldings.map((holding) => {
              const remainingDays = getRemainingDays(holding.auto_release_at);
              
              return (
                <div 
                  key={holding.id} 
                  className="p-3 bg-background/50 rounded border border-blue-100 dark:border-blue-800"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="text-sm font-medium">{holding.seller_username}</span>
                    </div>
                    {getStatusBadge(holding.status)}
                  </div>

                  {/* Show items from this seller */}
                  {holding.items && holding.items.length > 0 && (
                    <div className="mb-3 p-2 bg-muted/50 rounded text-xs space-y-1">
                      <p className="font-medium text-muted-foreground mb-1">Artikel:</p>
                      {holding.items.map((item) => (
                        <div key={item.id} className="flex justify-between items-center">
                          <span className="truncate flex-1 mr-2">
                            {item.quantity}x {item.product_title}
                          </span>
                          <span className="font-medium whitespace-nowrap">
                            €{item.price_eur.toFixed(2)}
                          </span>
                        </div>
                      ))}
                      <div className="pt-1 mt-1 border-t border-muted flex justify-between font-medium">
                        <span>Gesamt:</span>
                        <span>€{Number(holding.amount_eur).toFixed(2)}</span>
                      </div>
                    </div>
                  )}
                  
                  {remainingDays > 0 && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <Clock className="h-3 w-3" />
                      <span>
                        Auto-Freigabe in {remainingDays} Tag{remainingDays !== 1 ? 'en' : ''}
                      </span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button 
                          size="sm" 
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          disabled={releasing === holding.id}
                        >
                          {releasing === holding.id ? (
                            <>
                              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                              Freigeben...
                            </>
                          ) : (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Erhalt bestätigen
                            </>
                          )}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Erhalt bestätigen für {holding.seller_username}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Durch diese Bestätigung wird die Zahlung von €{Number(holding.seller_amount_eur).toFixed(2)} an <strong>{holding.seller_username}</strong> freigegeben.
                            <br /><br />
                            Stelle sicher, dass du das Produkt/die Dienstleistung von diesem Verkäufer erhalten hast.
                            <br /><br />
                            <strong>Diese Aktion kann nicht rückgängig gemacht werden!</strong>
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                          <AlertDialogAction 
                            onClick={() => handleRelease(holding.id)}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            Ja, Erhalt bestätigen
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    {/* Per-seller dispute button */}
                    <Button 
                      size="sm" 
                      variant="destructive"
                      className="flex-1"
                      disabled={!disputeEnabled}
                      onClick={() => {
                        setDisputeTarget({
                          sellerId: holding.seller_id,
                          sellerUsername: holding.seller_username || 'Unbekannt',
                          holdingId: holding.id
                        });
                        setShowDisputeModal(true);
                      }}
                    >
                      {disputeEnabled ? (
                        <>
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Dispute
                        </>
                      ) : (
                        <>
                          <Timer className="h-3 w-3 mr-1" />
                          <span className="font-mono text-xs">{formatTimeRemaining()}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Single seller - show original UI */}
        {!hasMultipleSellers && heldHoldings.length > 0 && (
          <>
            {autoReleaseAt && getRemainingDays(autoReleaseAt) > 0 && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                <span>
                  Auto-Freigabe in {getRemainingDays(autoReleaseAt)} Tag{getRemainingDays(autoReleaseAt) !== 1 ? 'en' : ''}
                  {autoReleaseAt && ` (${new Date(autoReleaseAt).toLocaleDateString('de-DE')})`}
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="sm" 
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    disabled={releasing !== null}
                  >
                    {releasing ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Wird freigegeben...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Erhalt bestätigen
                      </>
                    )}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Erhalt bestätigen?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Durch diese Bestätigung wird die Zahlung an den Verkäufer freigegeben. 
                      Stelle sicher, dass du das Produkt/die Dienstleistung erhalten hast und 
                      zufrieden bist, bevor du bestätigst.
                      <br /><br />
                      <strong>Diese Aktion kann nicht rückgängig gemacht werden!</strong>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => handleRelease(heldHoldings[0]?.id)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Ja, Erhalt bestätigen
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button 
                size="sm" 
                variant="destructive"
                className="flex-1"
                disabled={!disputeEnabled}
                onClick={() => {
                  const holding = heldHoldings[0];
                  if (holding) {
                    setDisputeTarget({
                      sellerId: holding.seller_id,
                      sellerUsername: holding.seller_username || 'Unbekannt',
                      holdingId: holding.id
                    });
                  }
                  setShowDisputeModal(true);
                }}
              >
                {disputeEnabled ? (
                  <>
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    Dispute öffnen
                  </>
                ) : (
                  <>
                    <Timer className="h-4 w-4 mr-2" />
                    <span className="font-mono">{formatTimeRemaining()}</span>
                  </>
                )}
              </Button>
            </div>

            {!disputeEnabled && (
              <p className="text-xs text-muted-foreground">
                Du kannst einen Dispute öffnen, wenn {isDigitalProduct ? '2' : '5'} Tage vergangen sind.
              </p>
            )}
          </>
        )}

        {/* Info about dispute timer for multi-seller orders */}
        {hasMultipleSellers && heldHoldings.length > 0 && !disputeEnabled && (
          <div className="pt-2 border-t border-blue-200 dark:border-blue-700">
            <p className="text-xs text-muted-foreground">
              Du kannst einen Dispute pro Verkäufer öffnen, wenn {isDigitalProduct ? '2' : '5'} Tage vergangen sind.
            </p>
          </div>
        )}

        {/* Show released holdings info */}
        {releasedHoldings.length > 0 && hasMultipleSellers && (
          <div className="space-y-2 pt-2 border-t border-green-200 dark:border-green-700">
            <p className="text-xs text-muted-foreground">Freigegebene Zahlungen:</p>
            {releasedHoldings.map((holding) => (
              <div 
                key={holding.id}
                className="p-2 bg-green-50 dark:bg-green-950/30 rounded text-xs"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-3 w-3 text-green-600" />
                    <span className="font-medium">{holding.seller_username}</span>
                  </div>
                  {getStatusBadge(holding.status)}
                </div>
                {/* Show items for released holding */}
                {holding.items && holding.items.length > 0 && (
                  <div className="mt-1 pl-5 space-y-0.5 text-muted-foreground">
                    {holding.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span className="truncate">{item.quantity}x {item.product_title}</span>
                        <span>€{item.price_eur.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="font-medium text-green-700 dark:text-green-400 pt-0.5">
                      Gesamt: €{Number(holding.amount_eur).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {escrowStatus === 'released' && !hasMultipleSellers && (
          <div className="space-y-2">
            {buyerConfirmedAt && (
              <p className="text-xs text-green-600">
                Bestätigt am {new Date(buyerConfirmedAt).toLocaleString('de-DE')}
              </p>
            )}
            
            {blockchainTxHash && (
              <div className="flex items-center gap-2 p-2 bg-green-100 dark:bg-green-900/30 rounded text-xs">
                <CheckCircle className="h-3 w-3 text-green-600" />
                <span className="text-green-700 dark:text-green-300">
                  Blockchain TX: 
                </span>
                <a 
                  href={paymentCurrency?.toUpperCase() === 'LTC' 
                    ? `https://live.blockcypher.com/ltc/tx/${blockchainTxHash}/`
                    : `https://live.blockcypher.com/btc/tx/${blockchainTxHash}/`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-blue-600 hover:underline flex items-center gap-1"
                >
                  {blockchainTxHash.slice(0, 12)}...{blockchainTxHash.slice(-8)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      <DisputeModal
        open={showDisputeModal}
        onOpenChange={(open) => {
          setShowDisputeModal(open);
          if (!open) setDisputeTarget(null);
        }}
        orderId={orderId}
        sellerId={disputeTarget?.sellerId}
        sellerUsername={disputeTarget?.sellerUsername}
        escrowHoldingId={disputeTarget?.holdingId}
      />
    </>
  );
};
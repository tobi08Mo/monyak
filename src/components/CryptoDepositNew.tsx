import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { QRCodeSVG } from "qrcode.react";
import { ClipboardCopy, CircleCheck, Timer, CircleAlert, Loader2, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useCryptoPrices } from "@/hooks/useCryptoPrices";
import { BitcoinIcon, LitecoinIcon, CryptoIcon } from "@/components/ui/crypto-icons";

interface DepositAddress {
  id: string;
  currency: string;
  address: string;
  requested_amount_crypto: number;
  received_amount_crypto: number;
  status: 'pending' | 'received' | 'confirmed' | 'completed' | 'expired' | 'cancelled';
  confirmations: number;
  required_confirmations: number;
  expires_at: string;
  tx_hash: string | null;
}

export function CryptoDepositNew() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [selectedCrypto, setSelectedCrypto] = useState<"BTC" | "LTC">("LTC");
  const [cryptoAmount, setCryptoAmount] = useState<string>("0.001");
  const [inputMode, setInputMode] = useState<'crypto' | 'eur'>('eur');
  const [eurAmount, setEurAmount] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [activeDeposit, setActiveDeposit] = useState<DepositAddress | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("");
  
  const { btcPrice, ltcPrice } = useCryptoPrices(false);
  const cryptoPrices = { btc: btcPrice || 90000, ltc: ltcPrice || 100 };

  useEffect(() => {
    if (user) {
      checkExistingDeposit();
    }
  }, [user]);

  useEffect(() => {
    if (!activeDeposit || !user) return;

    const channel = supabase
      .channel('deposit-status-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'deposit_addresses',
          filter: `id=eq.${activeDeposit.id}`
        },
        (payload) => {
          const updated = payload.new as DepositAddress;
          setActiveDeposit(updated);

          if (updated.status === 'completed') {
            toast({
              title: t('deposit.success'),
              description: t('deposit.successDesc').replace('{amount}', updated.received_amount_crypto.toFixed(8)).replace('{currency}', updated.currency),
            });
          } else if (updated.status === 'received') {
            toast({
              title: t('deposit.detected'),
              description: t('deposit.detectedDesc'),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeDeposit?.id, user, toast, t]);

  useEffect(() => {
    if (!activeDeposit || activeDeposit.status === 'completed') return;
    
    const updateCountdown = () => {
      const now = new Date().getTime();
      const expires = new Date(activeDeposit.expires_at).getTime();
      const difference = expires - now;
      
      if (difference > 0) {
        const hours = Math.floor(difference / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(t('deposit.expired'));
        if (activeDeposit.status === 'pending') {
          setActiveDeposit(prev => prev ? { ...prev, status: 'expired' } : null);
        }
      }
    };
    
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [activeDeposit, t]);

  const checkExistingDeposit = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('deposit_addresses')
      .select('*')
      .eq('user_id', user.id)
      .in('status', ['pending', 'received'])
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      setActiveDeposit(data as DepositAddress);
      setSelectedCrypto(data.currency as "BTC" | "LTC");
    } else {
      setActiveDeposit(null);
    }
  };

  const createDeposit = async () => {
    if (!user) {
      toast({
        title: t('deposit.loginRequired'),
        description: t('deposit.loginRequiredDesc'),
        variant: "destructive",
      });
      return;
    }

    const amount = inputMode === 'eur' 
      ? (parseFloat(eurAmount) || 0) / price 
      : parseFloat(cryptoAmount);
    if (!amount || amount <= 0) {
      toast({
        title: t('deposit.invalidAmount'),
        description: t('deposit.invalidAmountDesc'),
        variant: "destructive",
      });
      return;
    }

    const minBtc = 0.00001;
    const minLtc = 0.0001;
    const minAmount = selectedCrypto === 'BTC' ? minBtc : minLtc;

    if (amount < minAmount) {
      toast({
        title: t('deposit.minNotReached'),
        description: `Minimum: ${minAmount} ${selectedCrypto}`,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke('generate-deposit-address', {
        body: { currency: selectedCrypto, amount },
        headers: {
          Authorization: `Bearer ${session?.access_token}`
        }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (response.data?.success && response.data?.deposit) {
        setActiveDeposit(response.data.deposit);
        toast({
          title: t('deposit.addressCreated'),
          description: t('deposit.addressCreatedDesc').replace('{amount}', amount.toFixed(8)).replace('{currency}', selectedCrypto),
        });
      } else {
        throw new Error(response.data?.error || 'Unknown error');
      }
      
    } catch (error) {
      console.error('Error creating deposit:', error);
      toast({
        title: t('action.error'),
        description: t('deposit.errorCreate'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cancelDeposit = async () => {
    if (!activeDeposit) return;
    
    const { error } = await supabase
      .from('deposit_addresses')
      .update({ status: 'cancelled' })
      .eq('id', activeDeposit.id);

    if (error) {
      console.error('Error cancelling deposit:', error);
      toast({
        title: t('action.error'),
        description: t('deposit.cancelError'),
        variant: "destructive",
      });
      return;
    }

    setActiveDeposit(null);
    toast({
      title: t('deposit.cancelled'),
      description: t('deposit.cancelledDesc'),
    });
  };

  const copyToClipboard = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast({
      title: t('deposit.copied'),
      description: t('deposit.copiedDesc').replace('{label}', label),
    });
  };

  const refreshStatus = async () => {
    if (!activeDeposit) return;
    
    setLoading(true);
    try {
      await supabase.functions.invoke('monitor-deposits');
      await checkExistingDeposit();
      toast({
        title: t('deposit.statusRefreshed'),
        description: t('deposit.statusRefreshedDesc'),
      });
    } catch (e) {
      console.error('Error refreshing:', e);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30"><Timer className="h-3 w-3 mr-1" /> {t('deposit.waitingPayment')}</Badge>;
      case 'received':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30"><Loader2 className="h-3 w-3 mr-1 animate-spin" /> {t('deposit.unconfirmed')}</Badge>;
      case 'completed':
        return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30"><CircleCheck className="h-3 w-3 mr-1" /> {t('deposit.confirmed')}</Badge>;
      case 'expired':
        return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30"><CircleAlert className="h-3 w-3 mr-1" /> {t('deposit.expired')}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const price = selectedCrypto === 'BTC' ? cryptoPrices.btc : cryptoPrices.ltc;
  const effectiveCryptoAmount = inputMode === 'eur' 
    ? (parseFloat(eurAmount) || 0) / price 
    : (parseFloat(cryptoAmount) || 0);
  const eurPreview = effectiveCryptoAmount * price;
  const CurrentCryptoIcon = selectedCrypto === 'BTC' ? BitcoinIcon : LitecoinIcon;
  const bgColor = selectedCrypto === 'BTC' ? 'bg-orange-500/10' : 'bg-blue-500/10';

  // Active deposit view
  if (activeDeposit && activeDeposit.status !== 'expired' && activeDeposit.status !== 'cancelled') {
    const ActiveCryptoIcon = activeDeposit.currency === 'BTC' ? BitcoinIcon : LitecoinIcon;
    const activeBgColor = activeDeposit.currency === 'BTC' ? 'bg-orange-500/10' : 'bg-blue-500/10';

    return (
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`p-1.5 ${activeBgColor} rounded-lg`}>
                <ActiveCryptoIcon size="md" />
              </div>
              <span>{t('deposit.activeDeposit')}</span>
            </div>
            {activeDeposit.status === 'pending' && (
              <Button variant="ghost" size="sm" onClick={cancelDeposit} className="text-red-600">
                <X className="h-4 w-4 mr-1" /> {t('deposit.cancel')}
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            {getStatusBadge(activeDeposit.status)}
            <span className="text-sm text-muted-foreground">
              {activeDeposit.status !== 'completed' && timeLeft !== t('deposit.expired') && t('deposit.validFor').replace('{time}', timeLeft)}
            </span>
          </div>

          <div className={`${activeBgColor} border rounded-xl p-4 text-center`}>
            <Label className="text-xs text-muted-foreground">{t('deposit.sendExact')}</Label>
            <div className="flex items-center justify-center gap-2 mt-1">
              <code className="text-xl font-bold font-mono">
                {activeDeposit.requested_amount_crypto.toFixed(8)} {activeDeposit.currency}
              </code>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(activeDeposit.requested_amount_crypto.toFixed(8), t('deposit.amount'))}
              >
                <ClipboardCopy className="h-4 w-4" />
              </Button>
            </div>
            {activeDeposit.status === 'received' && activeDeposit.received_amount_crypto > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                {t('deposit.received')} {activeDeposit.received_amount_crypto.toFixed(8)} {activeDeposit.currency}
              </p>
            )}
          </div>

          <div className="flex justify-center">
            <div className="bg-white p-3 rounded-xl shadow-sm">
              <QRCodeSVG 
                value={`${activeDeposit.currency.toLowerCase()}:${activeDeposit.address}?amount=${activeDeposit.requested_amount_crypto}`}
                size={160}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm text-muted-foreground">
              {activeDeposit.currency === 'BTC' ? 'Bitcoin' : 'Litecoin'}{t('deposit.address')}
            </Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-2.5 bg-muted rounded-lg text-xs break-all font-mono">
                {activeDeposit.address}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(activeDeposit.address, activeDeposit.currency === 'BTC' ? 'Bitcoin' : 'Litecoin')}
                className="h-9 w-9 p-0"
              >
                <ClipboardCopy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {activeDeposit.status === 'received' && (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                <span className="text-sm">
                  {t('deposit.confirmations')} {activeDeposit.confirmations}/{activeDeposit.required_confirmations}
                </span>
              </div>
            </div>
          )}

          {activeDeposit.tx_hash && (
            <div className="text-xs text-muted-foreground">
              <span>TX: </span>
              <code className="break-all">{activeDeposit.tx_hash}</code>
            </div>
          )}

          {activeDeposit.status !== 'completed' && (
            <Button 
              variant="outline" 
              onClick={refreshStatus} 
              disabled={loading}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {t('deposit.refreshStatus')}
            </Button>
          )}

          {activeDeposit.status === 'pending' && (
            <Alert>
              <AlertDescription className="text-xs">
                <ol className="list-decimal list-inside space-y-1">
                  <li>{t('deposit.step1')}</li>
                  <li>{t('deposit.step2').replace('{currency}', activeDeposit.currency)}</li>
                  <li>{t('deposit.step3').replace('{confirmations}', String(activeDeposit.required_confirmations))}</li>
                </ol>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    );
  }

  // Create deposit view
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CurrentCryptoIcon size="md" />
          {t('deposit.depositCrypto')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label className="text-sm">{t('deposit.selectCurrency')}</Label>
          <RadioGroup 
            value={selectedCrypto} 
            onValueChange={(v) => setSelectedCrypto(v as "BTC" | "LTC")}
            className="grid grid-cols-2 gap-3"
          >
            <Label
              htmlFor="btc-new"
              className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                selectedCrypto === "BTC" 
                  ? "border-orange-500 bg-orange-500/5" 
                  : "border-border hover:border-orange-500/50"
              }`}
            >
              <RadioGroupItem value="BTC" id="btc-new" className="sr-only" />
              <div className="p-1.5 bg-orange-500/10 rounded">
                <BitcoinIcon size="sm" />
              </div>
              <span className="font-medium text-sm">Bitcoin</span>
            </Label>
            
            <Label
              htmlFor="ltc-new"
              className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                selectedCrypto === "LTC" 
                  ? "border-blue-500 bg-blue-500/5" 
                  : "border-border hover:border-blue-500/50"
              }`}
            >
              <RadioGroupItem value="LTC" id="ltc-new" className="sr-only" />
              <div className="p-1.5 bg-blue-500/10 rounded">
                <LitecoinIcon size="sm" />
              </div>
              <span className="font-medium text-sm">Litecoin</span>
            </Label>
          </RadioGroup>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="deposit-amount" className="text-sm">
              {inputMode === 'eur' ? t('deposit.amountInEur') : t('deposit.amountIn').replace('{crypto}', selectedCrypto)}
            </Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (inputMode === 'crypto') {
                  const currentCrypto = parseFloat(cryptoAmount) || 0;
                  setEurAmount((currentCrypto * price).toFixed(2));
                  setInputMode('eur');
                } else {
                  const currentEur = parseFloat(eurAmount) || 0;
                  setCryptoAmount((currentEur / price).toFixed(8));
                  setInputMode('crypto');
                }
              }}
              className="text-xs text-primary h-auto py-1 px-2"
            >
              {inputMode === 'eur' ? t('deposit.enterInCrypto').replace('{crypto}', selectedCrypto) : t('deposit.enterInEur')}
            </Button>
          </div>
          <div className="relative">
            {inputMode === 'crypto' ? (
              <>
                <CurrentCryptoIcon size="sm" className="absolute left-3 top-1/2 transform -translate-y-1/2" />
                <Input
                  id="deposit-amount"
                  type="number"
                  value={cryptoAmount}
                  onChange={(e) => setCryptoAmount(e.target.value)}
                  placeholder={selectedCrypto === 'BTC' ? "0.001" : "0.1"}
                  className="pl-9"
                  step="0.00000001"
                  min={selectedCrypto === 'BTC' ? "0.00001" : "0.0001"}
                />
              </>
            ) : (
              <>
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground font-medium">€</span>
                <Input
                  id="deposit-amount"
                  type="number"
                  value={eurAmount}
                  onChange={(e) => setEurAmount(e.target.value)}
                  placeholder="10.00"
                  className="pl-8"
                  step="0.01"
                  min="1"
                />
              </>
            )}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Min: {selectedCrypto === 'BTC' ? '0.00001 BTC' : '0.0001 LTC'}</span>
            {inputMode === 'eur' ? (
              <span>≈ {effectiveCryptoAmount.toFixed(8)} {selectedCrypto}</span>
            ) : (
              <span>≈ €{eurPreview.toFixed(2)}</span>
            )}
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {selectedCrypto === 'BTC' 
            ? [0.0001, 0.0005, 0.001, 0.005, 0.01].map((amount) => (
                <Button
                  key={amount}
                  variant="outline"
                  size="sm"
                  onClick={() => setCryptoAmount(amount.toString())}
                  className={`text-xs ${cryptoAmount === amount.toString() ? 'border-primary bg-primary/5' : ''}`}
                >
                  {amount} BTC
                </Button>
              ))
            : [0.01, 0.05, 0.1, 0.5, 1].map((amount) => (
                <Button
                  key={amount}
                  variant="outline"
                  size="sm"
                  onClick={() => setCryptoAmount(amount.toString())}
                  className={`text-xs ${cryptoAmount === amount.toString() ? 'border-primary bg-primary/5' : ''}`}
                >
                  {amount} LTC
                </Button>
              ))
          }
        </div>

        <Button 
          onClick={createDeposit} 
          disabled={loading}
          className="w-full"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              {t('deposit.generatingAddress')}
            </>
          ) : (
            <>{t('deposit.createAddress')}</>
          )}
        </Button>

        <Alert>
          <AlertDescription className="text-xs text-muted-foreground" dangerouslySetInnerHTML={{ __html: t('deposit.uniqueAddress') }} />
        </Alert>
      </CardContent>
    </Card>
  );
}
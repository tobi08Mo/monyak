import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, TriangleAlert, CircleCheck, ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { useCryptoPrices } from '@/hooks/useCryptoPrices';
import { useToast } from '@/hooks/use-toast';

interface WithdrawalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onWithdrawalSuccess?: () => void;
}

interface WalletBalance {
  balance_btc: number;
  balance_ltc: number;
}

interface WithdrawalFees {
  currency: string;
  min_amount_eur: number;
  base_fee_eur: number;
  percentage_fee: number;
  network_fee_crypto: number;
}

interface WithdrawalLimits {
  withdrawal_limit_daily_eur: number;
  withdrawal_limit_monthly_eur: number;
  daily_spent: number;
  monthly_spent: number;
}

interface PoolLiquidity {
  btc: number | null;
  ltc: number | null;
  loading: boolean;
}

export default function WithdrawalModal({ open, onOpenChange, onWithdrawalSuccess }: WithdrawalModalProps) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { btcPrice, ltcPrice } = useCryptoPrices();
  const { toast } = useToast();

  const [selectedCrypto, setSelectedCrypto] = useState<'BTC' | 'LTC'>('BTC');
  const [amount, setAmount] = useState<string>('');
  const [destinationAddress, setDestinationAddress] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [fees, setFees] = useState<WithdrawalFees[]>([]);
  const [limits, setLimits] = useState<WithdrawalLimits | null>(null);
  const [withdrawalResult, setWithdrawalResult] = useState<any>(null);
  const [poolLiquidity, setPoolLiquidity] = useState<PoolLiquidity>({ btc: null, ltc: null, loading: false });

  useEffect(() => {
    if (open && user) {
      fetchBalance();
      fetchFees();
      fetchLimits();
      fetchPoolLiquidity();
    }
  }, [open, user]);

  const fetchPoolLiquidity = async () => {
    setPoolLiquidity(prev => ({ ...prev, loading: true }));
    try {
      const { data: poolAddresses, error: poolError } = await supabase
        .from('admin_fee_addresses')
        .select('currency, address, balance');
      
      if (poolError) {
        console.error('Error fetching pool addresses:', poolError);
        setPoolLiquidity({ btc: 10, ltc: 100, loading: false });
        return;
      }

      const btcPool = poolAddresses?.find(a => a.currency === 'BTC');
      const ltcPool = poolAddresses?.find(a => a.currency === 'LTC');

      let btcBalance = btcPool?.balance ?? 10;
      let ltcBalance = ltcPool?.balance ?? 100;

      setPoolLiquidity({ btc: btcBalance, ltc: ltcBalance, loading: false });
    } catch (error) {
      console.error('Error fetching pool liquidity:', error);
      setPoolLiquidity({ btc: 10, ltc: 100, loading: false });
    }
  };

  const fetchBalance = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('wallet_balances')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      setBalance(data);
    } catch (error) {
      console.error('Error fetching balance:', error);
      toast({
        title: t('action.error'),
        description: t('withdrawal.errorLoadBalance'),
        variant: "destructive",
      });
    }
  };

  const fetchFees = async () => {
    try {
      const { data, error } = await supabase
        .from('withdrawal_fees')
        .select('*');

      if (error) throw error;
      setFees(data || []);
    } catch (error) {
      console.error('Error fetching fees:', error);
    }
  };

  const fetchLimits = async () => {
    if (!user) return;

    try {
      const { data: securityData, error: securityError } = await supabase
        .from('wallet_security')
        .select('*')
        .eq('user_id', user.id)
        .single();

      const { data: spentData, error: spentError } = await supabase
        .from('withdrawal_requests')
        .select('amount_eur, created_at')
        .eq('user_id', user.id)
        .in('status', ['pending', 'processing', 'completed']);

      if (spentError) throw spentError;

      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

      const dailySpent = spentData
        ?.filter(tx => new Date(tx.created_at) >= startOfDay)
        .reduce((sum, tx) => sum + tx.amount_eur, 0) || 0;

      const monthlySpent = spentData
        ?.filter(tx => new Date(tx.created_at) >= startOfMonth)
        .reduce((sum, tx) => sum + tx.amount_eur, 0) || 0;

      setLimits({
        withdrawal_limit_daily_eur: securityData?.withdrawal_limit_daily_eur || 500,
        withdrawal_limit_monthly_eur: securityData?.withdrawal_limit_monthly_eur || 5000,
        daily_spent: dailySpent,
        monthly_spent: monthlySpent
      });
    } catch (error) {
      console.error('Error fetching limits:', error);
    }
  };

  const getCurrentFee = () => {
    return fees.find(fee => fee.currency === selectedCrypto);
  };

  const calculateWithdrawal = () => {
    const amountEur = parseFloat(amount);
    const fee = getCurrentFee();
    const cryptoPrice = selectedCrypto === 'BTC' ? btcPrice : ltcPrice;

    if (!amountEur || !fee || !cryptoPrice) return null;

    const percentageFeeEur = amountEur * fee.percentage_fee;
    const networkFeeEur = fee.network_fee_crypto * cryptoPrice;
    const totalFeeEur = fee.base_fee_eur + percentageFeeEur + networkFeeEur;
    const netAmountEur = amountEur - totalFeeEur;

    const cryptoAmountNet = netAmountEur / cryptoPrice;
    const cryptoRequiredGross = amountEur / cryptoPrice;

    return {
      totalFeeEur,
      netAmountEur,
      cryptoAmountNet,
      cryptoRequiredGross,
      networkFeeEur,
    };
  };

  const getMaxWithdrawal = () => {
    if (!balance || !limits || !fees.length) return 0;

    const fee = getCurrentFee();
    if (!fee) return 0;

    const cryptoPrice = selectedCrypto === 'BTC' ? btcPrice : ltcPrice;
    if (!cryptoPrice) return 0;

    const currentBalance = selectedCrypto === 'BTC' ? balance.balance_btc : balance.balance_ltc;
    const maxGrossFromBalance = currentBalance * cryptoPrice * 0.99;

    const currentPoolBalance = selectedCrypto === 'BTC' ? poolLiquidity.btc : poolLiquidity.ltc;
    const poolBalanceSafe = currentPoolBalance !== null ? currentPoolBalance * 0.95 : Infinity;
    const poolNetEurMax = poolBalanceSafe !== Infinity ? poolBalanceSafe * cryptoPrice : Infinity;

    const networkFeeEur = fee.network_fee_crypto * cryptoPrice;
    const maxGrossFromPool = poolNetEurMax !== Infinity
      ? (poolNetEurMax + fee.base_fee_eur + networkFeeEur) / (1 - fee.percentage_fee)
      : Infinity;

    const dailyRemaining = limits.withdrawal_limit_daily_eur - limits.daily_spent;
    const monthlyRemaining = limits.withdrawal_limit_monthly_eur - limits.monthly_spent;

    const maxAmount = Math.min(maxGrossFromBalance, maxGrossFromPool, dailyRemaining, monthlyRemaining);
    const result = Math.max(0, Math.floor(maxAmount * 100) / 100);

    if (result < fee.min_amount_eur) return 0;

    const totalFeeEur = fee.base_fee_eur + result * fee.percentage_fee + networkFeeEur;
    const netEur = result - totalFeeEur;
    if (netEur <= 0) return 0;

    return result;
  };

  const handleSetMaxAmount = () => {
    const maxAmount = getMaxWithdrawal();
    if (maxAmount > 0) {
      setAmount(maxAmount.toString());
    }
  };

  const validateWithdrawal = () => {
    const amountEur = parseFloat(amount);
    const calculation = calculateWithdrawal();
    const fee = getCurrentFee();

    if (!amountEur || !calculation || !fee || !balance || !limits) {
      return { valid: false, error: t('withdrawal.missingData') };
    }

    if (amountEur < fee.min_amount_eur) {
      return { valid: false, error: t('withdrawal.minAmount').replace('{min}', String(fee.min_amount_eur)) };
    }

    if (calculation.netAmountEur <= 0) {
      return { valid: false, error: t('withdrawal.amountTooLow') };
    }

    const currentBalance = selectedCrypto === 'BTC' ? balance.balance_btc : balance.balance_ltc;
    if (currentBalance < calculation.cryptoRequiredGross) {
      return { valid: false, error: t('withdrawal.insufficientBalance') };
    }

    if (limits.daily_spent + amountEur > limits.withdrawal_limit_daily_eur) {
      return { valid: false, error: t('withdrawal.dailyLimit') };
    }

    if (limits.monthly_spent + amountEur > limits.withdrawal_limit_monthly_eur) {
      return { valid: false, error: t('withdrawal.monthlyLimit') };
    }

    if (selectedCrypto === 'BTC') {
      const btcRegex = /^(1[a-km-zA-HJ-NP-Z1-9]{25,34}|3[a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-z0-9]{25,90})$/;
      if (!btcRegex.test(destinationAddress)) {
        return { valid: false, error: t('withdrawal.invalidBtcAddress') };
      }
    } else {
      const ltcRegex = /^(L[a-km-zA-HJ-NP-Z1-9]{26,33}|M[a-km-zA-HJ-NP-Z1-9]{26,33}|ltc1[a-z0-9]{25,90})$/;
      if (!ltcRegex.test(destinationAddress)) {
        return { valid: false, error: t('withdrawal.invalidLtcAddress') };
      }
    }

    const currentPoolBalance = selectedCrypto === 'BTC' ? poolLiquidity.btc : poolLiquidity.ltc;
    const requiredPoolCrypto = calculation.cryptoAmountNet + fee.network_fee_crypto;

    if (currentPoolBalance !== null && currentPoolBalance < requiredPoolCrypto) {
      return {
        valid: false,
        error: t('withdrawal.insufficientPool').replace('{crypto}', selectedCrypto).replace('{amount}', currentPoolBalance.toFixed(8))
      };
    }

    return { valid: true };
  };

  const handleWithdrawal = async () => {
    if (!user) return;

    const validation = validateWithdrawal();
    if (!validation.valid) {
      toast({
        title: t('withdrawal.invalid'),
        description: validation.error,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('process-plisio-withdrawal', {
        body: {
          amountEur: parseFloat(amount),
          currency: selectedCrypto,
          destinationAddress: destinationAddress
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setWithdrawalResult(data);
      setAmount('');
      setDestinationAddress('');
      
      toast({
        title: t('withdrawal.success'),
        description: `${data.amountCrypto?.toFixed(8)} ${selectedCrypto} TX: ${data.txHash?.slice(0, 16)}...`,
      });

      if (onWithdrawalSuccess) {
        onWithdrawalSuccess();
      }

    } catch (error: any) {
      console.error('Withdrawal error:', error);

      let errorMessage = error?.message || t('withdrawal.errorProcess');

      if (typeof errorMessage === 'string') {
        const match = errorMessage.match(/\{[\s\S]*\}$/);
        if (match) {
          try {
            const parsed = JSON.parse(match[0]);
            if (parsed?.error) errorMessage = parsed.error;
          } catch {
            // ignore
          }
        }
      }

      fetchPoolLiquidity();

      toast({
        title: t('withdrawal.error'),
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetModal = () => {
    setAmount('');
    setDestinationAddress('');
    setWithdrawalResult(null);
    setSelectedCrypto('BTC');
  };

  const handleClose = () => {
    resetModal();
    onOpenChange(false);
  };

  const calculation = calculateWithdrawal();
  const validation = validateWithdrawal();
  const fee = getCurrentFee();

  if (withdrawalResult) {
    const timeText = selectedCrypto === 'BTC' ? t('withdrawal.timeBtc') : t('withdrawal.timeLtc');
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CircleCheck className="h-5 w-5 text-green-500" />
              {t('withdrawal.initiated')}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <Alert>
              <TriangleAlert className="h-4 w-4" />
              <AlertDescription>
                {t('withdrawal.processingNote')
                  .replace('{amount}', withdrawalResult.estimated_crypto_amount?.toFixed(8) || '')
                  .replace('{crypto}', selectedCrypto)
                  .replace('{time}', timeText)}
              </AlertDescription>
            </Alert>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>{t('withdrawal.withdrawalId')}</span>
                <span className="font-mono">{withdrawalResult.withdrawal_id?.slice(0, 8)}...</span>
              </div>
              <div className="flex justify-between">
                <span>{t('withdrawal.amount')}</span>
                <span>{amount} EUR</span>
              </div>
              <div className="flex justify-between">
                <span>{t('withdrawal.feeAmount')}</span>
                <span>{withdrawalResult.fee_eur?.toFixed(2)} EUR</span>
              </div>
              <div className="flex justify-between">
                <span>{t('withdrawal.netAmount')}</span>
                <span>{withdrawalResult.net_amount_eur?.toFixed(2)} EUR</span>
              </div>
            </div>

            <Button onClick={handleClose} className="w-full">
              {t('withdrawal.close')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('withdrawal.title')}</DialogTitle>
          <DialogDescription>
            {t('withdrawal.subtitle')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={selectedCrypto === 'BTC' ? 'default' : 'outline'}
              onClick={() => setSelectedCrypto('BTC')}
              className="flex-1"
            >
              Bitcoin (BTC)
            </Button>
            <Button
              type="button"
              variant={selectedCrypto === 'LTC' ? 'default' : 'outline'}
              onClick={() => setSelectedCrypto('LTC')}
              className="flex-1"
            >
              Litecoin (LTC)
            </Button>
          </div>

          <div className="p-3 bg-muted rounded-lg space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">{t('withdrawal.yourBalance').replace('{crypto}', selectedCrypto)}</span>
              <span className="font-mono text-sm font-bold">
                {balance ? (selectedCrypto === 'BTC' ? balance.balance_btc.toFixed(8) : balance.balance_ltc.toFixed(8)) : '0'} {selectedCrypto}
              </span>
            </div>
            {(btcPrice || ltcPrice) && balance && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">{t('withdrawal.eurValue')}</span>
                <span className="text-sm text-primary">
                  ≈ €{((selectedCrypto === 'BTC' ? balance.balance_btc : balance.balance_ltc) * (selectedCrypto === 'BTC' ? btcPrice! : ltcPrice!)).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">{t('withdrawal.maxWithdrawable')}</span>
              <span className="font-semibold text-primary">{getMaxWithdrawal().toFixed(2)} EUR</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">{t('withdrawal.amountEur')}</Label>
            <div className="flex gap-2">
              <Input
                id="amount"
                type="number"
                placeholder={t('withdrawal.amountPlaceholder')}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={fee?.min_amount_eur || 0}
                max={getMaxWithdrawal()}
                step="0.01"
                className="flex-1"
              />
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleSetMaxAmount}
                disabled={getMaxWithdrawal() <= 0}
                className="px-4"
              >
                Max
              </Button>
            </div>
            {fee && (
              <p className="text-xs text-muted-foreground">
                {t('withdrawal.minimum').replace('{min}', String(fee.min_amount_eur))}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">{t('withdrawal.addressLabel').replace('{crypto}', selectedCrypto)}</Label>
            <Input
              id="address"
              placeholder={t('withdrawal.addressPlaceholder').replace('{crypto}', selectedCrypto)}
              value={destinationAddress}
              onChange={(e) => setDestinationAddress(e.target.value)}
              className="font-mono text-sm"
            />
          </div>

          {calculation && fee && (
            <div className="p-3 bg-muted rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span>{t('withdrawal.fees')}</span>
                <span>{calculation.totalFeeEur.toFixed(2)} EUR</span>
              </div>
              <div className="flex justify-between font-semibold text-base">
                <span>{t('withdrawal.youReceive')}</span>
                <span className="text-primary">≈ {calculation.cryptoAmountNet.toFixed(8)} {selectedCrypto}</span>
              </div>
            </div>
          )}

          {!validation.valid && amount && destinationAddress && (
            <Alert variant="destructive">
              <TriangleAlert className="h-4 w-4" />
              <AlertDescription>{validation.error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-3">
            <Button variant="outline" onClick={handleClose} className="flex-1">
              {t('withdrawal.cancel')}
            </Button>
            <Button 
              onClick={handleWithdrawal}
              disabled={loading || !validation.valid || !amount || !destinationAddress}
              className="flex-1"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('withdrawal.submit')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

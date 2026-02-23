import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { de as deDateLocale } from "date-fns/locale";
import { useCryptoPrices } from "@/hooks/useCryptoPrices";
import { BitcoinIcon, LitecoinIcon } from "@/components/ui/crypto-icons";

interface Transaction {
  id: string;
  type: string;
  transaction_direction: string | null;
  amount_eur: number;
  amount_btc: number;
  amount_ltc: number | null;
  status: string;
  description: string;
  created_at: string;
  btc_confirmations: number | null;
  from_username: string | null;
  to_username: string | null;
}

export function TransactionHistory() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const { btcPrice, ltcPrice } = useCryptoPrices();

  const fetchTransactions = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();

    if (!user) return;

    const channel = supabase
      .channel(`transactions:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchTransactions();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('tx.history')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <p className="text-muted-foreground">{t('tx.loading')}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3 sm:pb-4 px-3 sm:px-6">
        <CardTitle className="text-base sm:text-lg">{t('tx.recentTx')}</CardTitle>
      </CardHeader>
      <CardContent className="px-3 sm:px-6 pb-4 sm:pb-6">
        {transactions.length === 0 ? (
          <p className="text-muted-foreground text-center py-6 sm:py-8 text-sm">
            {t('tx.noTx')}
          </p>
        ) : (
          <div className="space-y-2 sm:space-y-3 max-h-80 sm:max-h-96 overflow-y-auto pr-1">
            {transactions.map((transaction) => {
              const isIncoming = transaction.transaction_direction === 'incoming' || transaction.type === 'deposit';
              const isOutgoing = transaction.transaction_direction === 'outgoing' || transaction.type === 'purchase';
              
              const isLtcTransaction = (transaction.amount_ltc && Math.abs(transaction.amount_ltc) > 0) ||
                transaction.description?.toLowerCase().includes('ltc') || 
                transaction.description?.toLowerCase().includes('litecoin');
              
              let cryptoAmount = isLtcTransaction 
                ? Math.abs(transaction.amount_ltc || 0) 
                : Math.abs(transaction.amount_btc);
              let cryptoSymbol = isLtcTransaction ? 'LTC' : 'BTC';
              const CryptoIconComponent = isLtcTransaction ? LitecoinIcon : BitcoinIcon;

              const getStatusLabel = (status: string) => {
                switch (status) {
                  case 'completed': return t('tx.completed');
                  case 'pending': return t('tx.pending');
                  case 'cancelled': return t('tx.cancelled');
                  case 'failed': return t('tx.failed');
                  default: return status;
                }
              };

              const isDisputeRefund =
                transaction.type === 'deposit' &&
                (transaction.description?.toLowerCase().includes('dispute-rückerstattung') ||
                 transaction.description?.toLowerCase().includes('dispute-rueckerstattung') ||
                 transaction.description?.toLowerCase().includes('teilweise dispute-rückerstattung') ||
                 transaction.description?.toLowerCase().includes('teilweise dispute-rueckerstattung'));

              const getTypeLabel = (type: string) => {
                if (isDisputeRefund) return t('tx.refund');
                switch (type) {
                  case 'deposit': return t('tx.deposit');
                  case 'purchase': return t('tx.purchase');
                  case 'sale': return t('tx.sale');
                  case 'refund': return t('tx.refund');
                  case 'withdrawal': return t('tx.withdrawal');
                  default: return type;
                }
              };

              return (
                <div 
                  key={transaction.id} 
                  className="border rounded-xl p-2.5 sm:p-3 bg-card/50 hover:bg-card transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                      <div className={`flex-shrink-0 flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full ${
                        isIncoming ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'
                      }`}>
                        {isIncoming ? (
                          <ArrowDownLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                          <span className="font-medium capitalize text-xs sm:text-sm">
                            {getTypeLabel(transaction.type)}
                          </span>
                          <span className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-xs ${
                            transaction.status === 'completed' 
                              ? 'bg-green-500/10 text-green-700 dark:text-green-400' 
                              : transaction.status === 'pending'
                              ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400'
                              : 'bg-muted text-muted-foreground'
                          }`}>
                            {getStatusLabel(transaction.status)}
                          </span>
                        </div>
                        
                        {transaction.description && (
                          <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 line-clamp-1">
                            {transaction.description}
                          </p>
                        )}
                        
                        <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                          {format(new Date(transaction.created_at), 'd. MMM HH:mm', { locale: language === 'de' ? deDateLocale : undefined })}
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right flex-shrink-0">
                      <div className={`text-sm sm:text-base font-bold ${
                        isIncoming ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {isIncoming ? '+' : '-'}€{transaction.amount_eur.toFixed(2)}
                      </div>
                      
                      {cryptoAmount > 0 && (
                        <div className="flex items-center gap-0.5 text-[10px] sm:text-xs justify-end">
                          <CryptoIconComponent size="xs" />
                          <span className="font-mono">
                            {cryptoAmount.toFixed(6)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

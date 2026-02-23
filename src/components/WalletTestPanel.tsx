import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { FlaskConical, Plus, Minus, TriangleAlert } from "lucide-react";

interface WalletTestPanelProps {
  onBalanceChange: () => void;
}

const ADMIN_USER_ID = "0af916bb-1c03-4173-a898-fd4274ae4a2b";

export function WalletTestPanel({ onBalanceChange }: WalletTestPanelProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [currency, setCurrency] = useState<"BTC" | "LTC">("BTC");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);

  if (!user || user.id !== ADMIN_USER_ID) {
    return null;
  }

  const handleTestDeposit = async () => {
    const cryptoAmount = parseFloat(amount);
    if (isNaN(cryptoAmount) || cryptoAmount <= 0) {
      toast({
        title: t('testPanel.invalidAmount'),
        description: t('testPanel.invalidAmountDesc'),
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const balanceField = currency === "BTC" ? "balance_btc" : "balance_ltc";
      const depositedField = currency === "BTC" ? "balance_btc_deposited" : "balance_ltc_deposited";

      const { data: currentBalance, error: fetchError } = await supabase
        .from("wallet_balances")
        .select(`${balanceField}, ${depositedField}`)
        .eq("user_id", user.id)
        .single();

      if (fetchError) throw fetchError;

      const newBalance = (parseFloat(currentBalance[balanceField]) || 0) + cryptoAmount;
      const newDeposited = (parseFloat(currentBalance[depositedField]) || 0) + cryptoAmount;

      const { error: updateError } = await supabase
        .from("wallet_balances")
        .update({
          [balanceField]: newBalance,
          [depositedField]: newDeposited,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      await supabase.from("transactions").insert({
        user_id: user.id,
        type: "deposit",
        amount_eur: 0,
        amount_btc: currency === "BTC" ? cryptoAmount : 0,
        status: "completed",
        description: `[TEST] ${currency} deposit simulated`,
        transaction_direction: "incoming",
      });

      toast({
        title: t('testPanel.depositSuccess'),
        description: t('testPanel.depositSuccessDesc').replace('{amount}', String(cryptoAmount)).replace('{currency}', currency),
      });

      setAmount("");
      onBalanceChange();
    } catch (error) {
      console.error("Test deposit error:", error);
      toast({
        title: t('action.error'),
        description: t('testPanel.depositError'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTestWithdrawal = async () => {
    const cryptoAmount = parseFloat(amount);
    if (isNaN(cryptoAmount) || cryptoAmount <= 0) {
      toast({
        title: t('testPanel.invalidAmount'),
        description: t('testPanel.invalidAmountDesc'),
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const balanceField = currency === "BTC" ? "balance_btc" : "balance_ltc";

      const { data: currentBalance, error: fetchError } = await supabase
        .from("wallet_balances")
        .select(balanceField)
        .eq("user_id", user.id)
        .single();

      if (fetchError) throw fetchError;

      const current = parseFloat(currentBalance[balanceField]) || 0;
      if (cryptoAmount > current) {
        toast({
          title: t('testPanel.insufficientBalance'),
          description: t('testPanel.insufficientBalanceDesc').replace('{amount}', current.toFixed(8)).replace('{currency}', currency),
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const newBalance = current - cryptoAmount;

      const { error: updateError } = await supabase
        .from("wallet_balances")
        .update({
          [balanceField]: newBalance,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      await supabase.from("withdrawal_requests").insert({
        user_id: user.id,
        currency: currency,
        amount_eur: 0,
        amount_crypto: cryptoAmount,
        destination_address: "TEST_SIMULATION_ADDRESS",
        fee_eur: 0,
        status: "completed",
        tx_hash: `TEST_TX_${Date.now()}`,
        notes: "[TEST] Simulated withdrawal",
      });

      await supabase.from("transactions").insert({
        user_id: user.id,
        type: "withdrawal",
        amount_eur: 0,
        amount_btc: currency === "BTC" ? cryptoAmount : 0,
        status: "completed",
        description: `[TEST] ${currency} withdrawal simulated`,
        transaction_direction: "outgoing",
      });

      toast({
        title: t('testPanel.withdrawalSuccess'),
        description: t('testPanel.withdrawalSuccessDesc').replace('{amount}', String(cryptoAmount)).replace('{currency}', currency),
      });

      setAmount("");
      onBalanceChange();
    } catch (error) {
      console.error("Test withdrawal error:", error);
      toast({
        title: t('action.error'),
        description: t('testPanel.withdrawalError'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetBalance = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("wallet_balances")
        .update({
          balance_btc: 0,
          balance_ltc: 0,
          balance_btc_deposited: 0,
          balance_ltc_deposited: 0,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;

      toast({
        title: t('testPanel.resetSuccess'),
        description: t('testPanel.resetSuccessDesc'),
      });

      onBalanceChange();
    } catch (error) {
      console.error("Reset error:", error);
      toast({
        title: t('action.error'),
        description: t('testPanel.resetError'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-yellow-500/50 bg-yellow-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-yellow-600">
          <FlaskConical className="h-5 w-5" />
          {t('testPanel.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-2 p-3 bg-yellow-500/10 rounded-lg text-sm">
          <TriangleAlert className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
          <p className="text-yellow-700 dark:text-yellow-400">
            {t('testPanel.description')}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t('testPanel.currency')}</Label>
            <Select value={currency} onValueChange={(v) => setCurrency(v as "BTC" | "LTC")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BTC">Bitcoin (BTC)</SelectItem>
                <SelectItem value="LTC">Litecoin (LTC)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('testPanel.amount').replace('{currency}', currency)}</Label>
            <Input
              type="number"
              step="0.00000001"
              min="0"
              placeholder="0.001"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={handleTestDeposit}
            disabled={loading || !amount}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
          >
            <Plus className="h-4 w-4" />
            {t('testPanel.deposit')}
          </Button>

          <Button
            onClick={handleTestWithdrawal}
            disabled={loading || !amount}
            variant="outline"
            className="flex items-center gap-2 border-red-500 text-red-500 hover:bg-red-500/10"
          >
            <Minus className="h-4 w-4" />
            {t('testPanel.withdrawal')}
          </Button>

          <Button
            onClick={handleResetBalance}
            disabled={loading}
            variant="ghost"
            className="text-muted-foreground"
          >
            {t('testPanel.resetBalance')}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          <p><strong>{t('testPanel.quickAmounts')}</strong></p>
          <div className="flex gap-2 mt-1">
            {["0.001", "0.01", "0.1"].map((val) => (
              <Button
                key={val}
                variant="outline"
                size="sm"
                className="h-6 text-xs"
                onClick={() => setAmount(val)}
              >
                {val} {currency}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
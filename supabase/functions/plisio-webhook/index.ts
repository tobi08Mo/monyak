import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Get current crypto prices
async function getCryptoPrices(): Promise<{ btc: number; ltc: number }> {
  try {
    const response = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,litecoin&vs_currencies=eur'
    )
    const data = await response.json()
    return {
      btc: data.bitcoin?.eur || 95000,
      ltc: data.litecoin?.eur || 100
    }
  } catch {
    console.log('⚠️ CoinGecko API failed, using fallback prices')
    return { btc: 95000, ltc: 100 }
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  try {
    // Parse callback data from Plisio
    const body = await req.text()
    console.log('📥 Plisio webhook received:', body)

    // Parse as URL-encoded or JSON depending on content type
    let data: Record<string, string>
    const contentType = req.headers.get('content-type') || ''
    
    if (contentType.includes('application/json')) {
      data = JSON.parse(body)
    } else {
      // URL-encoded form data
      data = Object.fromEntries(new URLSearchParams(body))
    }

    console.log('📋 Parsed webhook data:', JSON.stringify(data))

    // Extract fields from Plisio callback
    // Plisio sends: status, amount, currency, txn_id, confirmations, order_number (our deposit_id)
    const {
      status,
      amount,
      currency,
      txn_id,
      confirmations,
      order_number, // This is our internal deposit_addresses.id
      source_currency, // The actual crypto currency code (BTC, LTC)
    } = data

    // Plisio statuses: pending, completed, mismatch, expired, error
    console.log(`🔄 Processing callback for deposit ${order_number}: status=${status}, amount=${amount}, currency=${source_currency || currency}`)

    if (!order_number) {
      console.error('❌ No order_number (deposit ID) in callback')
      return new Response(JSON.stringify({ success: false, error: 'No order_number' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Get the deposit record
    const { data: deposit, error: depositError } = await supabase
      .from('deposit_addresses')
      .select('*')
      .eq('id', order_number)
      .single()

    if (depositError || !deposit) {
      console.error('❌ Deposit not found:', order_number)
      return new Response(JSON.stringify({ success: false, error: 'Deposit not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Update confirmations
    const confirmationCount = parseInt(confirmations || '0', 10)
    
    if (status === 'pending' || status === 'new') {
      // Payment detected but not yet confirmed
      await supabase
        .from('deposit_addresses')
        .update({
          confirmations: confirmationCount,
          received_amount_crypto: parseFloat(amount) || 0,
          tx_hash: txn_id || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', order_number)

      console.log(`📤 Updated deposit ${order_number}: ${confirmationCount} confirmations`)
    } 
    else if (status === 'completed') {
      // Payment fully confirmed - credit user balance
      const receivedAmount = parseFloat(amount) || 0
      const cryptoCurrency = (source_currency || currency || deposit.currency).toUpperCase()

      console.log(`✅ Deposit ${order_number} completed: ${receivedAmount} ${cryptoCurrency}`)

      // Update deposit record
      await supabase
        .from('deposit_addresses')
        .update({
          status: 'confirmed',
          confirmations: confirmationCount,
          received_amount_crypto: receivedAmount,
          tx_hash: txn_id || null,
          confirmed_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', order_number)

      // Get current prices for EUR conversion
      const prices = await getCryptoPrices()
      const cryptoPrice = cryptoCurrency === 'BTC' ? prices.btc : prices.ltc
      const amountEur = receivedAmount * cryptoPrice

      // Credit user's wallet balance
      const balanceField = cryptoCurrency === 'BTC' ? 'balance_btc' : 'balance_ltc'
      const depositedField = cryptoCurrency === 'BTC' ? 'balance_btc_deposited' : 'balance_ltc_deposited'

      const { data: currentBalance } = await supabase
        .from('wallet_balances')
        .select('*')
        .eq('user_id', deposit.user_id)
        .single()

      const newBalance = (currentBalance?.[balanceField as keyof typeof currentBalance] as number || 0) + receivedAmount
      const newDeposited = (currentBalance?.[depositedField as keyof typeof currentBalance] as number || 0) + receivedAmount

      await supabase
        .from('wallet_balances')
        .update({
          [balanceField]: newBalance,
          [depositedField]: newDeposited,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', deposit.user_id)

      // Create transaction record
      await supabase
        .from('transactions')
        .insert({
          user_id: deposit.user_id,
          type: 'deposit',
          amount_eur: amountEur,
          amount_btc: cryptoCurrency === 'BTC' ? receivedAmount : 0,
          amount_ltc: cryptoCurrency === 'LTC' ? receivedAmount : null,
          status: 'completed',
          btc_tx_hash: txn_id || null,
          description: `Deposit via Plisio: ${receivedAmount} ${cryptoCurrency}`
        })

      // Create processed_deposits record
      await supabase
        .from('processed_deposits')
        .insert({
          user_id: deposit.user_id,
          tx_hash: txn_id || `plisio_${order_number}`,
          amount_crypto: receivedAmount,
          amount_eur: amountEur,
          currency: cryptoCurrency
        })

      console.log(`💰 Credited ${receivedAmount} ${cryptoCurrency} (€${amountEur.toFixed(2)}) to user ${deposit.user_id}`)
    }
    else if (status === 'expired' || status === 'error' || status === 'cancelled') {
      // Mark deposit as failed/expired
      await supabase
        .from('deposit_addresses')
        .update({
          status: status === 'expired' ? 'expired' : 'failed',
          updated_at: new Date().toISOString()
        })
        .eq('id', order_number)

      console.log(`❌ Deposit ${order_number} ${status}`)
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('❌ Webhook processing error:', error)
    return new Response(JSON.stringify({ success: false, error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

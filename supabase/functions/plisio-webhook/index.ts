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
    console.log('📥 Plisio webhook received:', body.substring(0, 500))

    // Parse depending on content type - Plisio can send multipart/form-data, JSON, or URL-encoded
    let data: Record<string, string> = {}
    const contentType = req.headers.get('content-type') || ''
    
    if (contentType.includes('application/json')) {
      data = JSON.parse(body)
    } else if (contentType.includes('multipart/form-data')) {
      // Parse multipart form data manually
      // Extract boundary from content-type
      const boundaryMatch = contentType.match(/boundary=(.+)/)
      if (boundaryMatch) {
        const boundary = boundaryMatch[1]
        const parts = body.split(`--${boundary}`)
        
        for (const part of parts) {
          // Look for Content-Disposition header and extract name and value
          const nameMatch = part.match(/name="([^"]+)"/)
          if (nameMatch) {
            const fieldName = nameMatch[1]
            // Value is after the double newline
            const valueMatch = part.split('\r\n\r\n')[1]
            if (valueMatch) {
              const value = valueMatch.replace(/\r\n--$/, '').trim()
              data[fieldName] = value
            }
          }
        }
      }
    } else {
      // URL-encoded form data
      data = Object.fromEntries(new URLSearchParams(body))
    }

    console.log('📋 Parsed webhook data:', JSON.stringify(data))

    // Extract fields from Plisio callback
    // Plisio sends different field names - map them correctly
    const status = data.status || data.ipn_type // ipn_type can be 'pay_in' for incoming
    const amount = data.amount || data.invoice_total_sum
    const currency = data.psys_cid || data.currency // psys_cid is the crypto currency
    const txn_id = data.txn_id || data.tx_hash
    const confirmations = data.confirmations || '0'
    // Plisio uses 'deposit_uid' or 'order' for our deposit ID
    const order_number = data.deposit_uid || data.order_number || data.order
    const source_currency = data.source_currency || currency

    // Plisio statuses: pending, completed, mismatch, expired, error
    // ipn_type: pay_in = incoming payment
    console.log(`🔄 Processing callback for deposit ${order_number}: status=${status}, amount=${amount}, currency=${source_currency}`)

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
    
    // Plisio sends ipn_type='pay_in' for incoming payments, 'completed' when confirmed
    // Check if this is a confirmed payment (ipn_type=pay_in with confirmations, or status=completed)
    const isConfirmed = status === 'completed' || 
                        (status === 'pay_in' && confirmationCount >= (deposit.required_confirmations || 1))
    const isPending = status === 'pending' || status === 'new' || 
                      (status === 'pay_in' && confirmationCount < (deposit.required_confirmations || 1))

    if (isPending && !isConfirmed) {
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
    else if (isConfirmed) {
      // Payment fully confirmed - credit user balance
      const receivedAmount = parseFloat(amount) || 0
      const cryptoCurrency = (source_currency || currency || deposit.currency).toUpperCase()

      console.log(`✅ Deposit ${order_number} completed: ${receivedAmount} ${cryptoCurrency}`)

      // Apply 10% deposit fee
      const FEE_PERCENT = 0.10
      const feeAmount = receivedAmount * FEE_PERCENT
      const netAmount = receivedAmount - feeAmount

      console.log(`📊 Deposit breakdown: gross=${receivedAmount}, fee=${feeAmount} (10%), net=${netAmount}`)

      // Update deposit record with actual received amount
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
      const grossAmountEur = receivedAmount * cryptoPrice
      const feeAmountEur = feeAmount * cryptoPrice
      const netAmountEur = netAmount * cryptoPrice

      // Credit user's wallet balance (NET amount after fee)
      const balanceField = cryptoCurrency === 'BTC' ? 'balance_btc' : 'balance_ltc'
      const depositedField = cryptoCurrency === 'BTC' ? 'balance_btc_deposited' : 'balance_ltc_deposited'

      const { data: currentBalance } = await supabase
        .from('wallet_balances')
        .select('*')
        .eq('user_id', deposit.user_id)
        .single()

      const newBalance = (currentBalance?.[balanceField as keyof typeof currentBalance] as number || 0) + netAmount
      const newDeposited = (currentBalance?.[depositedField as keyof typeof currentBalance] as number || 0) + netAmount

      await supabase
        .from('wallet_balances')
        .update({
          [balanceField]: newBalance,
          [depositedField]: newDeposited,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', deposit.user_id)

      // Create transaction record for GROSS deposit
      await supabase
        .from('transactions')
        .insert({
          user_id: deposit.user_id,
          type: 'deposit',
          amount_eur: grossAmountEur,
          amount_btc: cryptoCurrency === 'BTC' ? receivedAmount : 0,
          amount_ltc: cryptoCurrency === 'LTC' ? receivedAmount : null,
          status: 'completed',
          btc_tx_hash: txn_id || null,
          description: `Einzahlung via Plisio: ${receivedAmount} ${cryptoCurrency}`
        })

      // Create transaction record for FEE deduction (negative entry)
      await supabase
        .from('transactions')
        .insert({
          user_id: deposit.user_id,
          type: 'fee',
          amount_eur: -feeAmountEur,
          amount_btc: cryptoCurrency === 'BTC' ? -feeAmount : 0,
          amount_ltc: cryptoCurrency === 'LTC' ? -feeAmount : null,
          status: 'completed',
          btc_tx_hash: txn_id || null,
          description: `Einzahlungsgebühr (10%): -${feeAmount.toFixed(8)} ${cryptoCurrency}`
        })

      // Create processed_deposits record
      await supabase
        .from('processed_deposits')
        .insert({
          user_id: deposit.user_id,
          tx_hash: txn_id || `plisio_${order_number}`,
          amount_crypto: netAmount, // Store NET amount
          amount_eur: netAmountEur,
          currency: cryptoCurrency
        })

      // Update admin fee balance (the 10% fee goes to platform)
      const { data: adminFeeAddress } = await supabase
        .from('admin_fee_addresses')
        .select('balance')
        .eq('currency', cryptoCurrency)
        .single()

      if (adminFeeAddress) {
        await supabase
          .from('admin_fee_addresses')
          .update({
            balance: (adminFeeAddress.balance || 0) + feeAmount,
            updated_at: new Date().toISOString()
          })
          .eq('currency', cryptoCurrency)

        console.log(`💸 Added ${feeAmount} ${cryptoCurrency} fee to admin pool`)
      }

      console.log(`💰 Credited ${netAmount} ${cryptoCurrency} (€${netAmountEur.toFixed(2)}) to user ${deposit.user_id} (after 10% fee)`)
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

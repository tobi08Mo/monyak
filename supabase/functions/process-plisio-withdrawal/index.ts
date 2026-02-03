import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_USER_ID = '0af916bb-1c03-4173-a898-fd4274ae4a2b'

// Validate Bitcoin address
function validateBitcoinAddress(address: string): boolean {
  const btcRegex = /^(1[a-km-zA-HJ-NP-Z1-9]{25,34}|3[a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-zA-HJ-NP-Z0-9]{25,90})$/
  return btcRegex.test(address)
}

// Validate Litecoin address
function validateLitecoinAddress(address: string): boolean {
  const ltcRegex = /^(L[a-km-zA-HJ-NP-Z1-9]{26,33}|M[a-km-zA-HJ-NP-Z1-9]{26,33}|ltc1[a-zA-HJ-NP-Z0-9]{25,90})$/
  return ltcRegex.test(address)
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

// Get Plisio wallet balance
async function getPlisioBalance(currency: string, apiKey: string): Promise<number> {
  try {
    const response = await fetch(`https://plisio.net/api/v1/balances/${currency}?api_key=${apiKey}`)
    const data = await response.json()
    
    if (data.status === 'success' && data.data?.balance) {
      return parseFloat(data.data.balance)
    }
    return 0
  } catch (error) {
    console.error(`Error fetching Plisio ${currency} balance:`, error)
    return 0
  }
}

// Send withdrawal via Plisio
async function sendPlisioWithdrawal(
  currency: string,
  toAddress: string,
  amount: number,
  apiKey: string
): Promise<{ txId: string }> {
  const params = new URLSearchParams({
    api_key: apiKey,
    psys_cid: currency,
    to: toAddress,
    amount: amount.toFixed(8),
    type: 'cash_out'
  })

  const url = `https://plisio.net/api/v1/operations/withdraw?${params.toString()}`
  console.log(`📤 Sending Plisio withdrawal: ${amount} ${currency} to ${toAddress}`)

  const response = await fetch(url)
  const data = await response.json()

  console.log('📋 Plisio withdrawal response:', JSON.stringify(data))

  if (data.status === 'success' && data.data) {
    // Plisio returns tx_id or txn_id depending on the response
    const txId = data.data.txn_id || data.data.tx_id || data.data.id
    if (txId) {
      console.log(`✅ ${currency} withdrawal sent:`, txId)
      return { txId }
    }
  }

  if (data.status === 'error') {
    throw new Error(data.data?.message || data.message || 'Plisio withdrawal failed')
  }

  throw new Error('Unexpected Plisio response format')
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {
    // Authenticate user
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('No authorization header')
    }
    
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      throw new Error('Unauthorized')
    }

    const { currency, amountEur, destinationAddress } = await req.json()
    
    console.log(`🚀 Processing ${currency} withdrawal for user ${user.id}`)
    console.log(`   Amount: €${amountEur}, Destination: ${destinationAddress}`)

    const plisioApiKey = Deno.env.get('PLISIO_API_KEY')
    if (!plisioApiKey) {
      throw new Error('Plisio API key not configured')
    }

    // Validate currency
    if (!['BTC', 'LTC'].includes(currency)) {
      throw new Error('Invalid currency. Only BTC and LTC are supported.')
    }

    // Validate destination address
    if (currency === 'BTC' && !validateBitcoinAddress(destinationAddress)) {
      throw new Error('Invalid Bitcoin address format')
    }
    if (currency === 'LTC' && !validateLitecoinAddress(destinationAddress)) {
      throw new Error('Invalid Litecoin address format')
    }

    // Get withdrawal fees
    const { data: feeData } = await supabase
      .from('withdrawal_fees')
      .select('*')
      .eq('currency', currency)
      .single()

    const minWithdrawal = feeData?.min_amount_eur || (currency === 'BTC' ? 20 : 5)
    const baseFeeEur = feeData?.base_fee_eur || (currency === 'BTC' ? 2 : 1)
    const percentFeeRate = feeData?.percentage_fee || 0.01
    const networkFeeCrypto = feeData?.network_fee_crypto || (currency === 'BTC' ? 0.00005 : 0.001)

    if (amountEur < minWithdrawal) {
      throw new Error(`Minimum withdrawal is €${minWithdrawal}`)
    }

    // Get crypto prices
    const prices = await getCryptoPrices()
    const cryptoPrice = currency === 'BTC' ? prices.btc : prices.ltc

    // Calculate fees
    const percentFeeEur = amountEur * percentFeeRate
    const networkFeeEur = networkFeeCrypto * cryptoPrice
    const totalFeeEur = baseFeeEur + percentFeeEur + networkFeeEur
    const netAmountEur = amountEur - totalFeeEur

    if (netAmountEur <= 0) {
      throw new Error('Amount too low after fees')
    }

    const cryptoAmount = netAmountEur / cryptoPrice

    console.log(`   Fees: €${totalFeeEur.toFixed(2)} (base €${baseFeeEur.toFixed(2)} + ${(percentFeeRate * 100).toFixed(2)}% + network)`)
    console.log(`   Net: €${netAmountEur.toFixed(2)}, Crypto: ${cryptoAmount.toFixed(8)} ${currency}`)

    // Check user's internal balance
    const { data: walletData } = await supabase
      .from('wallet_balances')
      .select('balance_btc, balance_ltc')
      .eq('user_id', user.id)
      .single()

    const balanceField = currency === 'BTC' ? 'balance_btc' : 'balance_ltc'
    const userBalance = Number(walletData?.[balanceField as keyof typeof walletData] || 0)
    
    const requiredCrypto = amountEur / cryptoPrice

    if (userBalance < requiredCrypto) {
      throw new Error(`Insufficient ${currency} balance. You have ${userBalance.toFixed(8)} ${currency}, need ${requiredCrypto.toFixed(8)} ${currency}`)
    }

    // Check withdrawal limits
    const { data: limitsOk, error: limitsError } = await supabase
      .rpc('check_withdrawal_limits', { user_uuid: user.id, amount_eur: amountEur })

    if (limitsError || !limitsOk) {
      throw new Error('Withdrawal limit exceeded')
    }

    // Check Plisio balance
    const plisioBalance = await getPlisioBalance(currency, plisioApiKey)
    console.log(`   Plisio balance: ${plisioBalance} ${currency}`)

    if (plisioBalance < cryptoAmount) {
      // Log low liquidity alert
      await supabase.from('admin_alerts').insert({
        alert_type: 'low_liquidity',
        severity: 'high',
        message: `${currency} Plisio wallet has insufficient liquidity. Requested: ${cryptoAmount} ${currency}, Available: ${plisioBalance} ${currency}`,
        metadata: { currency, requested: cryptoAmount, available: plisioBalance }
      }).catch(() => {})
      
      throw new Error(`Insufficient pool liquidity. Please try a smaller amount or wait for pool to be refilled.`)
    }

    // Create withdrawal request
    const { data: withdrawalRequest, error: requestError } = await supabase
      .from('withdrawal_requests')
      .insert({
        user_id: user.id,
        currency,
        amount_eur: amountEur,
        amount_crypto: cryptoAmount,
        destination_address: destinationAddress,
        fee_eur: totalFeeEur,
        status: 'processing'
      })
      .select()
      .single()

    if (requestError) {
      console.error('Error creating withdrawal request:', requestError)
      throw new Error('Failed to create withdrawal request')
    }

    // Deduct from user's internal balance immediately
    const newUserBalance = userBalance - requiredCrypto
    const updateField = currency === 'BTC' ? 'balance_btc' : 'balance_ltc'
    
    await supabase
      .from('wallet_balances')
      .update({ [updateField]: newUserBalance })
      .eq('user_id', user.id)

    // Create pending transaction record
    await supabase.from('transactions').insert({
      user_id: user.id,
      type: 'withdrawal',
      amount_eur: -amountEur,
      amount_btc: currency === 'BTC' ? -requiredCrypto : 0,
      amount_ltc: currency === 'LTC' ? -requiredCrypto : null,
      status: 'pending',
      description: `Withdrawal to ${destinationAddress.substring(0, 10)}...`
    })

    // Send via Plisio
    let txHash: string
    try {
      const result = await sendPlisioWithdrawal(
        currency,
        destinationAddress,
        cryptoAmount,
        plisioApiKey
      )
      txHash = result.txId
    } catch (txError) {
      console.error('❌ Transaction failed:', txError)
      
      // Refund user's balance
      await supabase
        .from('wallet_balances')
        .update({ [updateField]: userBalance })
        .eq('user_id', user.id)

      // Update withdrawal request as failed
      await supabase
        .from('withdrawal_requests')
        .update({ 
          status: 'failed', 
          error_message: (txError as Error).message 
        })
        .eq('id', withdrawalRequest.id)

      throw new Error(`Transaction failed: ${(txError as Error).message}`)
    }

    // Update withdrawal as completed
    await supabase
      .from('withdrawal_requests')
      .update({ 
        status: 'completed', 
        tx_hash: txHash,
        completed_at: new Date().toISOString()
      })
      .eq('id', withdrawalRequest.id)

    // Update transaction record
    await supabase
      .from('transactions')
      .update({ status: 'completed', btc_tx_hash: txHash })
      .eq('user_id', user.id)
      .eq('type', 'withdrawal')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)

    console.log(`🎉 Withdrawal completed! TxHash: ${txHash}`)

    return new Response(
      JSON.stringify({
        success: true,
        txHash,
        amountCrypto: cryptoAmount,
        amountEur: netAmountEur,
        feeEur: totalFeeEur,
        currency,
        destinationAddress
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('❌ Withdrawal error:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: (error as Error).message 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})

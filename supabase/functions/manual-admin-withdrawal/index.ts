import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_USER_ID = '0af916bb-1c03-4173-a898-fd4274ae4a2b'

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
  console.log(`📤 Sending Plisio admin withdrawal: ${amount} ${currency} to ${toAddress}`)

  const response = await fetch(url)
  const data = await response.json()

  console.log('📋 Plisio withdrawal response:', JSON.stringify(data))

  if (data.status === 'success' && data.data) {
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

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const plisioApiKey = Deno.env.get('PLISIO_API_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Verify caller is admin via JWT
    const authHeader = req.headers.get('Authorization')
    const token = authHeader?.replace('Bearer ', '')
    if (!token) {
      return new Response(JSON.stringify({ success: false, error: 'Authentication required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    const { data: userData } = await supabase.auth.getUser(token)
    if (!userData.user || userData.user.id !== ADMIN_USER_ID) {
      // Also check user_roles table
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userData.user?.id ?? '')
        .eq('role', 'admin')
        .maybeSingle()
      
      if (!roleData) {
        return new Response(JSON.stringify({ success: false, error: 'Admin authorization required' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
    }

    // Parse request body
    const { currency, amount, destinationAddress } = await req.json()

    console.log(`🔄 Manual admin withdrawal: ${amount} ${currency} to ${destinationAddress}`)

    // Validate inputs
    if (!currency || !['BTC', 'LTC'].includes(currency)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid currency. Use BTC or LTC.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid amount' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check Plisio balance
    const plisioBalance = await getPlisioBalance(currency, plisioApiKey)
    console.log(`Plisio balance: ${plisioBalance} ${currency}`)

    if (plisioBalance < amount) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient Plisio balance. Available: ${plisioBalance} ${currency}` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Send transaction via Plisio
    let txHash: string
    try {
      const result = await sendPlisioWithdrawal(
        currency,
        destinationAddress,
        amount,
        plisioApiKey
      )
      txHash = result.txId
    } catch (txError: unknown) {
      const errorMessage = txError instanceof Error ? txError.message : 'Unknown error'
      console.error('Transaction failed:', txError)
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Transaction failed: ${errorMessage}` 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Log the transaction
    await supabase
      .from('admin_fee_transactions')
      .insert({
        order_id: '00000000-0000-0000-0000-000000000000',
        amount_eur: 0,
        amount_crypto: amount,
        currency: currency,
        transaction_type: 'withdrawal',
        status: 'completed',
        tx_hash: txHash,
        destination_address: destinationAddress
      })

    console.log(`✅ Manual admin withdrawal completed: ${txHash}`)

    return new Response(JSON.stringify({ 
      success: true, 
      txHash,
      amount,
      currency,
      destinationAddress,
      plisioBalanceAfter: plisioBalance - amount
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('Unexpected error:', error)
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

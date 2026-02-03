import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Map currency to Plisio psys_cid
function getPlisioCurrency(currency: string): string {
  const map: Record<string, string> = {
    'BTC': 'BTC',
    'LTC': 'LTC'
  }
  return map[currency] || currency
}

// Generate deposit address via Plisio White-Label API
async function generatePlisioAddress(
  apiKey: string,
  currency: string,
  userId: string,
  depositId: string,
  callbackUrl: string
): Promise<{ address: string } | null> {
  try {
    const plisioCurrency = getPlisioCurrency(currency)
    
    // Plisio White-Label deposit endpoint
    const params = new URLSearchParams({
      api_key: apiKey,
      psys_cid: plisioCurrency,
      order_number: depositId, // Our internal deposit ID for callback tracking
      order_name: `Deposit ${depositId}`,
      callback_url: callbackUrl
    })

    const url = `https://plisio.net/api/v1/invoices/white_label?${params.toString()}`
    console.log(`🔗 Calling Plisio: ${url.replace(apiKey, 'API_KEY_HIDDEN')}`)

    const response = await fetch(url)
    const data = await response.json()

    console.log('📋 Plisio response:', JSON.stringify(data))

    if (data.status === 'success' && data.data?.wallet_hash) {
      return {
        address: data.data.wallet_hash
      }
    }

    if (data.status === 'error') {
      console.error('❌ Plisio API error:', data.data?.message || data.message)
      return null
    }

    console.error('❌ Unexpected Plisio response format')
    return null
  } catch (e) {
    console.error('❌ Plisio address generation error:', e)
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const plisioApiKey = Deno.env.get('PLISIO_API_KEY')!
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Get user from JWT
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    )

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { currency, amount } = await req.json()

    if (!currency || !['BTC', 'LTC'].includes(currency)) {
      return new Response(JSON.stringify({ error: 'Invalid currency. Use BTC or LTC.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ error: 'Invalid amount' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log(`🔑 Generating ${currency} address for user ${user.id}, amount: ${amount}`)

    // Check for existing pending deposit for this user
    const { data: existingDeposit } = await supabase
      .from('deposit_addresses')
      .select('*')
      .eq('user_id', user.id)
      .eq('currency', currency)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .maybeSingle()

    if (existingDeposit) {
      console.log('📋 User already has pending deposit for this currency')
      return new Response(JSON.stringify({
        success: true,
        deposit: {
          id: existingDeposit.id,
          address: existingDeposit.address,
          currency: existingDeposit.currency,
          requested_amount_crypto: existingDeposit.requested_amount_crypto,
          status: existingDeposit.status,
          expires_at: existingDeposit.expires_at
        },
        message: 'Existing pending deposit found'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Create deposit record first to get the ID for callback
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours

    const { data: deposit, error: insertError } = await supabase
      .from('deposit_addresses')
      .insert({
        user_id: user.id,
        currency,
        address: 'pending', // Placeholder, will update after Plisio call
        requested_amount_crypto: amount,
        expires_at: expiresAt.toISOString(),
        required_confirmations: currency === 'BTC' ? 1 : 3
      })
      .select()
      .single()

    if (insertError || !deposit) {
      console.error('Error inserting deposit:', insertError)
      return new Response(JSON.stringify({ error: 'Failed to create deposit record' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Build callback URL for Plisio webhooks
    const callbackUrl = `${supabaseUrl}/functions/v1/plisio-webhook`

    // Generate address via Plisio
    const addressData = await generatePlisioAddress(
      plisioApiKey,
      currency,
      user.id,
      deposit.id,
      callbackUrl
    )

    if (!addressData) {
      // Delete the pending deposit record
      await supabase.from('deposit_addresses').delete().eq('id', deposit.id)
      
      return new Response(JSON.stringify({ error: 'Failed to generate address from Plisio' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log(`✅ Generated ${currency} address: ${addressData.address}`)

    // Update deposit with real address
    const { error: updateError } = await supabase
      .from('deposit_addresses')
      .update({
        address: addressData.address,
        updated_at: new Date().toISOString()
      })
      .eq('id', deposit.id)

    if (updateError) {
      console.error('Error updating deposit address:', updateError)
    }

    console.log(`✅ Created deposit request: ${deposit.id}`)

    return new Response(JSON.stringify({
      success: true,
      deposit: {
        id: deposit.id,
        address: addressData.address,
        currency: deposit.currency,
        requested_amount_crypto: deposit.requested_amount_crypto,
        status: deposit.status,
        expires_at: deposit.expires_at
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('❌ Error:', error)
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_USER_ID = '0af916bb-1c03-4173-a898-fd4274ae4a2b'

// Decryption utility
async function decryptPrivateKey(encryptedKey: string, encryptionKey: string): Promise<string> {
  const decoder = new TextDecoder()
  const keyData = new TextEncoder().encode(encryptionKey.slice(0, 32).padEnd(32, '0'))
  
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  )
  
  const encryptedBytes = Uint8Array.from(atob(encryptedKey), c => c.charCodeAt(0))
  const iv = encryptedBytes.slice(0, 12)
  const data = encryptedBytes.slice(12)
  
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    data
  )
  
  return decoder.decode(decrypted)
}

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

// Send transaction via Tatum
async function sendTatumTransaction(
  currency: string,
  fromAddress: string,
  toAddress: string,
  amount: number,
  privateKeyWIF: string,
  tatumApiKey: string
): Promise<{ txId: string }> {
  const chain = currency === 'BTC' ? 'bitcoin' : 'litecoin'

  // Round to 8 decimal places
  const amountRounded = Math.floor(amount * 1e8) / 1e8

  // Use a reasonable network fee
  const feeStr = currency === 'BTC' ? '0.00005000' : '0.00010000'

  console.log(`📤 Sending ${amountRounded} ${currency} from ${fromAddress} to ${toAddress} (fee=${feeStr})`)

  const response = await fetch(`https://api.tatum.io/v3/${chain}/transaction`, {
    method: 'POST',
    headers: {
      'x-api-key': tatumApiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fromAddress: [{
        address: fromAddress,
        privateKey: privateKeyWIF
      }],
      to: [{
        address: toAddress,
        value: amountRounded
      }],
      fee: feeStr,
      changeAddress: fromAddress
    })
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ message: response.statusText }))
    console.error(`Tatum ${currency} transaction error:`, errorData)
    throw new Error((errorData as any)?.message || `Tatum transaction failed: ${response.statusText}`)
  }

  const result = await response.json()
  console.log(`✅ ${currency} transaction sent:`, result.txId)
  return { txId: result.txId }
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const tatumApiKey = Deno.env.get('TATUM_API_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Get authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Verify the user is admin
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)
    
    if (userError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid authentication' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      return new Response(JSON.stringify({ success: false, error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Parse request body
    const { currency, amount, destinationAddress } = await req.json()

    console.log(`🔄 Admin fee withdrawal: ${amount} ${currency} to ${destinationAddress}`)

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

    // Validate destination address
    if (currency === 'BTC' && !validateBitcoinAddress(destinationAddress)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid Bitcoin address' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (currency === 'LTC' && !validateLitecoinAddress(destinationAddress)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid Litecoin address' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Get admin fee address
    const { data: feeAddress, error: feeError } = await supabase
      .from('admin_fee_addresses')
      .select('*')
      .eq('currency', currency)
      .single()

    if (feeError || !feeAddress) {
      console.error('Fee address not found:', feeError)
      return new Response(JSON.stringify({ success: false, error: 'Fee address not found for this currency' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check balance with tolerance for floating point precision
    // Allow up to 0.0000001 tolerance for precision errors
    const tolerance = 0.0000001
    const effectiveBalance = Math.floor(feeAddress.balance * 1e8) / 1e8
    const effectiveAmount = Math.floor(amount * 1e8) / 1e8
    
    if (effectiveBalance + tolerance < effectiveAmount) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient balance. Available: ${effectiveBalance} ${currency}` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    
    // If requesting full balance, use the actual available balance
    const actualAmount = effectiveAmount > effectiveBalance ? effectiveBalance : effectiveAmount

    // Decrypt private key
    if (!feeAddress.private_key_encrypted) {
      return new Response(JSON.stringify({ success: false, error: 'Private key not available' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    let privateKeyWIF: string
    try {
      privateKeyWIF = await decryptPrivateKey(feeAddress.private_key_encrypted, supabaseServiceKey)
      console.log('✅ Private key decrypted successfully')
    } catch (decryptError) {
      console.error('Failed to decrypt private key:', decryptError)
      return new Response(JSON.stringify({ success: false, error: 'Failed to decrypt private key' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Send transaction via Tatum using actualAmount (adjusted for precision)
    let txHash: string
    try {
      const result = await sendTatumTransaction(
        currency,
        feeAddress.address,
        destinationAddress,
        actualAmount,
        privateKeyWIF,
        tatumApiKey
      )
      txHash = result.txId
    } catch (txError: any) {
      console.error('Transaction failed:', txError)
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Transaction failed: ${txError.message}` 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Update admin fee address balance
    const newBalance = Math.max(0, effectiveBalance - actualAmount)
    await supabase
      .from('admin_fee_addresses')
      .update({ 
        balance: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq('id', feeAddress.id)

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

    console.log(`✅ Admin fee withdrawal completed: ${txHash}`)

    return new Response(JSON.stringify({ 
      success: true, 
      txHash,
      amount,
      currency,
      destinationAddress,
      newBalance
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error: any) {
    console.error('Unexpected error:', error)
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message || 'Unexpected error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

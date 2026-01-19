import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Secret key for this one-time operation
const SECRET_KEY = 'MANUAL_ADMIN_WITHDRAW_2026'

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

  // Network fee - leave some for fees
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

    // Parse request body
    const { currency, amount, destinationAddress, secretKey } = await req.json()

    // Verify secret key
    if (secretKey !== SECRET_KEY) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid secret key' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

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

    console.log(`Pool balance: ${feeAddress.balance} ${currency}`)

    // Check balance
    if (feeAddress.balance < amount) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient balance. Available: ${feeAddress.balance} ${currency}` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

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

    // Send transaction via Tatum
    let txHash: string
    try {
      const result = await sendTatumTransaction(
        currency,
        feeAddress.address,
        destinationAddress,
        amount,
        privateKeyWIF,
        tatumApiKey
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

    // Update admin fee address balance
    const newBalance = feeAddress.balance - amount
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

    console.log(`✅ Manual admin withdrawal completed: ${txHash}`)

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

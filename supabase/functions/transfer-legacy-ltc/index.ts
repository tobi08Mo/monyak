import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_USER_ID = '0af916bb-1c03-4173-a898-fd4274ae4a2b'
const SOURCE_ADDRESS = 'LNGFaJK4zCjCv3xR52ZePFfaLdLSanCMxm'
const DESTINATION_ADDRESS = 'MFV6DFBRzo8R2bvxan8Azoj4yVP39Ex6bk'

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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const tatumApiKey = Deno.env.get('TATUM_API_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Verify admin
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'No authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user } } = await supabase.auth.getUser(token)
    
    if (!user || user.id !== ADMIN_USER_ID) {
      return new Response(JSON.stringify({ success: false, error: 'Admin only' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Get the LTC fee address
    const { data: feeAddress, error: feeError } = await supabase
      .from('admin_fee_addresses')
      .select('*')
      .eq('currency', 'LTC')
      .eq('address', SOURCE_ADDRESS)
      .single()

    if (feeError || !feeAddress) {
      return new Response(JSON.stringify({ success: false, error: 'LTC address not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log(`📤 Transferring ${feeAddress.balance} LTC from ${SOURCE_ADDRESS} to ${DESTINATION_ADDRESS}`)

    // Check actual blockchain balance via Tatum
    const balanceResponse = await fetch(
      `https://api.tatum.io/v3/litecoin/address/balance/${SOURCE_ADDRESS}`,
      { headers: { 'x-api-key': tatumApiKey } }
    )
    
    if (!balanceResponse.ok) {
      throw new Error('Failed to check balance')
    }

    const balanceData = await balanceResponse.json()
    const actualBalance = parseFloat(balanceData.incoming) - parseFloat(balanceData.outgoing)
    
    console.log(`💰 Actual blockchain balance: ${actualBalance} LTC`)

    if (actualBalance <= 0.0001) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient balance: ${actualBalance} LTC` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Decrypt private key
    const privateKeyWIF = await decryptPrivateKey(feeAddress.private_key_encrypted, supabaseServiceKey)
    console.log('✅ Private key decrypted')

    // Calculate amount to send (leave some for fee)
    const networkFee = 0.0001 // LTC network fee
    const amountToSend = Math.floor((actualBalance - networkFee) * 1e8) / 1e8

    console.log(`📤 Sending ${amountToSend} LTC (keeping ${networkFee} for fee)`)

    // Send via Tatum
    const txResponse = await fetch('https://api.tatum.io/v3/litecoin/transaction', {
      method: 'POST',
      headers: {
        'x-api-key': tatumApiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fromAddress: [{
          address: SOURCE_ADDRESS,
          privateKey: privateKeyWIF
        }],
        to: [{
          address: DESTINATION_ADDRESS,
          value: amountToSend
        }],
        fee: networkFee.toString(),
        changeAddress: DESTINATION_ADDRESS // Send any dust to destination too
      })
    })

    if (!txResponse.ok) {
      const errorData = await txResponse.json()
      console.error('Tatum error:', errorData)
      throw new Error(errorData?.message || 'Transaction failed')
    }

    const txResult = await txResponse.json()
    console.log(`✅ Transaction sent: ${txResult.txId}`)

    // Update database
    await supabase
      .from('admin_fee_addresses')
      .update({ 
        balance: 0,
        updated_at: new Date().toISOString()
      })
      .eq('id', feeAddress.id)

    // Log transaction
    await supabase
      .from('admin_fee_transactions')
      .insert({
        order_id: '00000000-0000-0000-0000-000000000000',
        amount_eur: 0,
        amount_crypto: amountToSend,
        currency: 'LTC',
        transaction_type: 'legacy_transfer',
        status: 'completed',
        tx_hash: txResult.txId,
        destination_address: DESTINATION_ADDRESS
      })

    return new Response(JSON.stringify({ 
      success: true, 
      txHash: txResult.txId,
      amount: amountToSend,
      from: SOURCE_ADDRESS,
      to: DESTINATION_ADDRESS
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error: any) {
    console.error('Error:', error)
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_USER_ID = '0af916bb-1c03-4173-a898-fd4274ae4a2b'
const SOURCE_ADDRESS = 'LNGFaJK4zCjCv3xR52ZePFfaLdLSanCMxm'
const DESTINATION_ADDRESS = 'MMWfGXHZWAL7jPmzsmBGekHfyMKDJxJZg9'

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
    const blockcypherToken = Deno.env.get('BLOCKCYPHER_TOKEN')!

    if (!blockcypherToken) {
      throw new Error('BLOCKCYPHER_TOKEN not configured')
    }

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

    console.log(`📤 Transferring LTC from ${SOURCE_ADDRESS} to ${DESTINATION_ADDRESS}`)

    // Check actual blockchain balance via BlockCypher
    const balanceResponse = await fetch(
      `https://api.blockcypher.com/v1/ltc/main/addrs/${SOURCE_ADDRESS}/balance?token=${blockcypherToken}`
    )
    
    if (!balanceResponse.ok) {
      const errText = await balanceResponse.text()
      console.error('BlockCypher balance error:', errText)
      throw new Error('Failed to check balance')
    }

    const balanceData = await balanceResponse.json()
    const actualBalanceSatoshi = balanceData.balance || 0
    const actualBalance = actualBalanceSatoshi / 1e8
    
    console.log(`💰 Actual blockchain balance: ${actualBalance} LTC (${actualBalanceSatoshi} satoshi)`)

    if (actualBalanceSatoshi < 10000) { // Less than 0.0001 LTC
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient balance: ${actualBalance} LTC` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Decrypt private key (WIF format from BlockCypher)
    const privateKeyWIF = await decryptPrivateKey(feeAddress.private_key_encrypted, supabaseServiceKey)
    console.log('✅ Private key decrypted, length:', privateKeyWIF.length)

    // Calculate amount to send (in satoshi) - leave 20000 satoshi (0.0002 LTC) for fee
    const networkFeeSatoshi = 20000
    const amountToSendSatoshi = actualBalanceSatoshi - networkFeeSatoshi
    const amountToSend = amountToSendSatoshi / 1e8

    console.log(`📤 Sending ${amountToSend} LTC (${amountToSendSatoshi} satoshi), keeping ${networkFeeSatoshi} satoshi for fee`)

    // Use BlockCypher's combined create+sign+send flow
    // When private_keys is included in /txs/new, BlockCypher signs and broadcasts automatically
    const txResponse = await fetch(
      `https://api.blockcypher.com/v1/ltc/main/txs/new?token=${blockcypherToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: [{ 
            addresses: [SOURCE_ADDRESS],
            private_keys: [privateKeyWIF]
          }],
          outputs: [{ 
            addresses: [DESTINATION_ADDRESS], 
            value: amountToSendSatoshi 
          }]
        })
      }
    )

    const txResult = await txResponse.json()
    
    if (!txResponse.ok || txResult.error) {
      console.error('BlockCypher tx error:', txResult)
      throw new Error(txResult?.error || txResult?.errors?.[0]?.error || 'Transaction failed')
    }

    // When private_keys is provided, the response contains the broadcasted tx
    const txHash = txResult.tx?.hash
    console.log(`✅ Transaction result:`, JSON.stringify(txResult.tx ? { hash: txResult.tx.hash, confirmed: txResult.tx.confirmed } : txResult))

    if (!txHash) {
      // If no hash, the transaction wasn't broadcast - log full response
      console.error('No tx hash in response:', JSON.stringify(txResult))
      throw new Error('Transaction was not broadcast - check logs for details')
    }

    console.log(`✅ Transaction sent: ${txHash}`)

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
        tx_hash: txHash,
        destination_address: DESTINATION_ADDRESS
      })

    return new Response(JSON.stringify({ 
      success: true, 
      txHash: txHash,
      amount: amountToSend,
      from: SOURCE_ADDRESS,
      to: DESTINATION_ADDRESS,
      explorerUrl: `https://live.blockcypher.com/ltc/tx/${txHash}/`
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('Error:', errorMessage)
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

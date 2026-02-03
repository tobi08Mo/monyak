import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import * as secp256k1 from "https://esm.sh/@noble/secp256k1@2.0.0"
import { sha256 } from "https://esm.sh/@noble/hashes@1.3.2/sha256"
import { hmac } from "https://esm.sh/@noble/hashes@1.3.2/hmac"

// Configure secp256k1 to use noble/hashes for HMAC
secp256k1.etc.hmacSha256Sync = (k: Uint8Array, ...m: Uint8Array[]) => {
  const h = hmac.create(sha256, k)
  m.forEach(v => h.update(v))
  return h.digest()
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SOURCE_ADDRESS = 'LNGFaJK4zCjCv3xR52ZePFfaLdLSanCMxm'
const DESTINATION_ADDRESS = 'MAXAxmt25C92eCKLkVqQkJuroTMppjWN2R'

// Base58 decode for WIF
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

function base58Decode(str: string): Uint8Array {
  let num = 0n
  for (const c of str) {
    const idx = BASE58_ALPHABET.indexOf(c)
    if (idx === -1) throw new Error('Invalid base58 character: ' + c)
    num = num * 58n + BigInt(idx)
  }
  
  // Convert to bytes
  const bytes: number[] = []
  while (num > 0n) {
    bytes.unshift(Number(num % 256n))
    num = num / 256n
  }
  
  // Add leading zeros
  for (const c of str) {
    if (c === '1') bytes.unshift(0)
    else break
  }
  
  return new Uint8Array(bytes)
}

function wifToPrivateKey(wif: string): Uint8Array {
  const decoded = base58Decode(wif)
  console.log('WIF decoded length:', decoded.length, 'bytes')
  
  // WIF format: version(1) + privateKey(32) + [compressed(1)] + checksum(4)
  // Compressed WIF (starts with T/L for Litecoin mainnet): 38 bytes
  // Uncompressed WIF: 37 bytes
  if (decoded.length === 38) {
    // Compressed WIF: version(1) + key(32) + compressed_flag(1) + checksum(4)
    return decoded.slice(1, 33)
  } else if (decoded.length === 37) {
    // Uncompressed WIF: version(1) + key(32) + checksum(4)
    return decoded.slice(1, 33)
  }
  throw new Error(`Invalid WIF length: ${decoded.length}, expected 37 or 38`)
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16)
  }
  return bytes
}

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

    console.log('🔐 Executing one-time legacy LTC transfer')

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

    if (actualBalanceSatoshi < 10000) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient balance: ${actualBalance} LTC` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Decrypt private key (WIF format)
    const privateKeyWIF = await decryptPrivateKey(feeAddress.private_key_encrypted, supabaseServiceKey)
    console.log('✅ Private key decrypted, WIF length:', privateKeyWIF.length)

    // Extract raw private key from WIF
    const privateKeyBytes = wifToPrivateKey(privateKeyWIF)
    console.log('✅ Private key extracted, bytes length:', privateKeyBytes.length)

    // Get public key from private key
    const publicKeyBytes = secp256k1.getPublicKey(privateKeyBytes, true) // compressed
    const publicKeyHex = bytesToHex(publicKeyBytes)
    console.log('✅ Public key derived:', publicKeyHex.slice(0, 20) + '...')

    // Calculate amount to send (in satoshi)
    const networkFeeSatoshi = 20000
    const amountToSendSatoshi = actualBalanceSatoshi - networkFeeSatoshi
    const amountToSend = amountToSendSatoshi / 1e8

    console.log(`📤 Sending ${amountToSend} LTC (${amountToSendSatoshi} satoshi)`)

    // Step 1: Create unsigned transaction skeleton
    console.log('📝 Step 1: Creating transaction skeleton...')
    const newTxResponse = await fetch(
      `https://api.blockcypher.com/v1/ltc/main/txs/new?token=${blockcypherToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: [{ addresses: [SOURCE_ADDRESS] }],
          outputs: [{ addresses: [DESTINATION_ADDRESS], value: amountToSendSatoshi }]
        })
      }
    )

    if (!newTxResponse.ok) {
      const errorData = await newTxResponse.json()
      console.error('BlockCypher new tx error:', errorData)
      throw new Error(errorData?.error || errorData?.errors?.[0]?.error || 'Failed to create transaction')
    }

    const txSkeleton = await newTxResponse.json()
    console.log('📝 Transaction skeleton created, tosign count:', txSkeleton.tosign?.length)

    if (!txSkeleton.tosign || txSkeleton.tosign.length === 0) {
      console.error('No tosign in skeleton:', JSON.stringify(txSkeleton))
      throw new Error('No data to sign in transaction skeleton')
    }

    // Step 2: Sign each tosign hash
    console.log('📝 Step 2: Signing transaction hashes...')
    const signatures: string[] = []
    const pubkeys: string[] = []

    for (let i = 0; i < txSkeleton.tosign.length; i++) {
      const tosignHex = txSkeleton.tosign[i]
      const tosignBytes = hexToBytes(tosignHex)
      
      // Sign using secp256k1 - returns Signature object with r and s
      const signature = secp256k1.sign(tosignBytes, privateKeyBytes)
      
      // Convert to DER format manually
      // DER format: 0x30 [total-length] 0x02 [r-length] [r] 0x02 [s-length] [s]
      const r = signature.r
      const s = signature.s
      
      function bigintToBytes(n: bigint): number[] {
        const hex = n.toString(16).padStart(64, '0')
        const bytes: number[] = []
        for (let i = 0; i < hex.length; i += 2) {
          bytes.push(parseInt(hex.substr(i, 2), 16))
        }
        // Remove leading zeros
        while (bytes.length > 1 && bytes[0] === 0 && bytes[1] < 0x80) {
          bytes.shift()
        }
        // Add leading zero if high bit is set
        if (bytes[0] >= 0x80) {
          bytes.unshift(0)
        }
        return bytes
      }
      
      const rBytes = bigintToBytes(r)
      const sBytes = bigintToBytes(s)
      
      const derBytes = [
        0x30,
        2 + rBytes.length + 2 + sBytes.length,
        0x02,
        rBytes.length,
        ...rBytes,
        0x02,
        sBytes.length,
        ...sBytes
      ]
      
      const signatureHex = derBytes.map(b => b.toString(16).padStart(2, '0')).join('')
      
      signatures.push(signatureHex)
      pubkeys.push(publicKeyHex)
      
      console.log(`✅ Signed input ${i + 1}/${txSkeleton.tosign.length}`)
    }

    // Step 3: Send signed transaction
    console.log('📝 Step 3: Broadcasting transaction...')
    txSkeleton.signatures = signatures
    txSkeleton.pubkeys = pubkeys

    const sendResponse = await fetch(
      `https://api.blockcypher.com/v1/ltc/main/txs/send?token=${blockcypherToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txSkeleton)
      }
    )

    const txResult = await sendResponse.json()
    
    if (!sendResponse.ok || txResult.error || txResult.errors) {
      console.error('BlockCypher send error:', JSON.stringify(txResult))
      throw new Error(txResult?.error || txResult?.errors?.[0]?.error || 'Failed to send transaction')
    }

    const txHash = txResult.tx?.hash
    console.log(`✅ Transaction result:`, JSON.stringify(txResult.tx ? { hash: txResult.tx.hash } : txResult))

    if (!txHash) {
      console.error('No tx hash in response:', JSON.stringify(txResult))
      throw new Error('Transaction was not broadcast - no hash returned')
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

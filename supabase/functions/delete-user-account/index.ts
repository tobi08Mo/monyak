import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { 
      status: 405,
      headers: corsHeaders 
    })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      console.error('Missing authorization header')
      return new Response('Missing authorization header', { 
        status: 401,
        headers: corsHeaders 
      })
    }

    // Create admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get user from token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(
      authHeader.replace('Bearer ', '')
    )

    if (userError || !user) {
      console.error('Invalid user:', userError)
      return new Response('Invalid user', { 
        status: 401,
        headers: corsHeaders 
      })
    }

    console.log('Deleting account for user:', user.id)

    // Delete in correct order to avoid foreign key constraints
    // 1. Deactivate crypto addresses (don't delete - keep for transaction history)
    await supabaseAdmin.from('bitcoin_addresses').update({ is_active: false }).eq('user_id', user.id)
    await supabaseAdmin.from('user_addresses').update({ is_active: false }).eq('user_id', user.id)
    
    // 2. Delete user-specific data that references user_id
    await supabaseAdmin.from('user_roles').delete().eq('user_id', user.id)
    await supabaseAdmin.from('wallet_balances').delete().eq('user_id', user.id)
    await supabaseAdmin.from('wallet_security').delete().eq('user_id', user.id)
    await supabaseAdmin.from('user_presence').delete().eq('user_id', user.id)
    await supabaseAdmin.from('referral_codes').delete().eq('user_id', user.id)
    await supabaseAdmin.from('deposit_memos').delete().eq('user_id', user.id)
    await supabaseAdmin.from('deposit_requests').delete().eq('user_id', user.id)
    
    // 3. Delete forum-related data
    await supabaseAdmin.from('forum_post_votes').delete().eq('user_id', user.id)
    await supabaseAdmin.from('forum_comment_votes').delete().eq('user_id', user.id)
    await supabaseAdmin.from('forum_comments').delete().eq('user_id', user.id)
    await supabaseAdmin.from('forum_posts').delete().eq('user_id', user.id)
    
    // 4. Delete chat messages and conversations
    await supabaseAdmin.from('chat_messages').delete().eq('sender_id', user.id)
    await supabaseAdmin.from('conversations').delete().eq('buyer_id', user.id)
    await supabaseAdmin.from('conversations').delete().eq('seller_id', user.id)
    
    // 5. Delete reviews
    await supabaseAdmin.from('reviews').delete().eq('user_id', user.id)
    
    // 6. Delete cart items
    await supabaseAdmin.from('cart_items').delete().eq('user_id', user.id)
    
    // 7. Delete notifications
    await supabaseAdmin.from('notifications').delete().eq('user_id', user.id)
    
    // 8. Delete login attempts
    await supabaseAdmin.from('login_attempts').delete().eq('user_id', user.id)
    
    // 9. Finally delete the profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('user_id', user.id)

    if (profileError) {
      console.error('Error deleting profile:', profileError)
      // Continue anyway - try to delete auth user
    }

    // 10. Delete the auth user (this is the final step)
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(user.id)

    if (authError) {
      console.error('Error deleting auth user:', authError)
      return new Response(JSON.stringify({ 
        error: 'Error deleting auth user: ' + authError.message,
        success: false 
      }), { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log('Successfully deleted account for user:', user.id)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200
    })

  } catch (error) {
    console.error('Error in delete-user-account function:', error)
    return new Response('Internal server error', { 
      status: 500,
      headers: corsHeaders 
    })
  }
})
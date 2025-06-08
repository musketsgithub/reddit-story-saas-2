import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const state = searchParams.get('state') // This is the userId
    const error = searchParams.get('error')

    // Handle OAuth error
    if (error) {
      console.error('OAuth error:', error)
      return new Response(
        `<html><body><script>window.close();</script><p>Authorization failed. You can close this window.</p></body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    if (!code || !state) {
      return new Response(
        `<html><body><script>window.close();</script><p>Missing authorization code or user ID. You can close this window.</p></body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    const userId = state

    // Exchange authorization code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    })

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text()
      console.error('Token exchange failed:', errorData)
      return new Response(
        `<html><body><script>window.close();</script><p>Token exchange failed. You can close this window.</p></body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    const tokens = await tokenResponse.json()

    if (!tokens.access_token || !tokens.refresh_token) {
      console.error('Missing tokens in response:', tokens)
      return new Response(
        `<html><body><script>window.close();</script><p>Failed to obtain tokens. You can close this window.</p></body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    // Store tokens in user profile
    const supabase = createServerClient()
    
    // Check if user_profiles table exists
    const { data: tableCheck, error: tableError } = await supabase
      .from('user_profiles')
      .select('id')
      .limit(1)
    
    console.log('Table check:', { tableError, hasData: !!tableCheck })
    
    console.log(`Attempting to store tokens for user: ${userId}`)
    console.log('Tokens received:', { 
      hasAccessToken: !!tokens.access_token, 
      hasRefreshToken: !!tokens.refresh_token 
    })

    // First, try to update existing profile
    const { data: updateData, error: updateError } = await supabase
      .from('user_profiles')
      .update({
        google_drive_access_token: tokens.access_token,
        google_drive_refresh_token: tokens.refresh_token,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()

    console.log('Update result:', { updateData, updateError })

    // If update failed OR no rows were updated (profile doesn't exist), create new profile
    if (updateError || !updateData || updateData.length === 0) {
      console.log('Update failed or no rows updated, trying insert...')
      const { data: insertData, error: insertError } = await supabase
        .from('user_profiles')
        .insert({
          user_id: userId,
          google_drive_access_token: tokens.access_token,
          google_drive_refresh_token: tokens.refresh_token,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()

      console.log('Insert result:', { insertData, insertError })

      if (insertError) {
        console.error('Failed to store Google Drive tokens:', insertError)
        return new Response(
          `<html><body><script>window.close();</script><p>Failed to save tokens: ${insertError.message}. You can close this window.</p></body></html>`,
          { headers: { 'Content-Type': 'text/html' } }
        )
      }
    } else {
      console.log('Update successful, profile updated')
    }

    console.log(`Successfully stored Google Drive tokens for user ${userId}`)

    // Return success page that closes the popup
    return new Response(
      `<html>
        <body>
          <script>
            // Notify parent window and close popup
            if (window.opener) {
              window.opener.postMessage({ type: 'GOOGLE_OAUTH_SUCCESS' }, '*');
            }
            window.close();
          </script>
          <div style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h2>✅ Google Drive Connected!</h2>
            <p>You can close this window.</p>
          </div>
        </body>
      </html>`,
      { headers: { 'Content-Type': 'text/html' } }
    )

  } catch (error) {
    console.error('Error in OAuth callback:', error)
    return new Response(
      `<html><body><script>window.close();</script><p>An error occurred. You can close this window.</p></body></html>`,
      { headers: { 'Content-Type': 'text/html' } }
    )
  }
} 
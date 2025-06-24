import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { getBaseUrl } from '@/lib/utils'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const error = searchParams.get('error')

    // Handle OAuth error
    if (error) {
      console.error('OAuth error:', error)
      return new Response(
        `<html><body>
          <script>
            if (window.opener) {
              // Desktop popup - notify parent and close
              window.opener.postMessage({ type: 'GOOGLE_OAUTH_ERROR', error: '${error}' }, '*');
              window.close();
            } else {
              // Mobile redirect - show error message
              document.body.innerHTML = '<p>Authorization failed. Please try again.</p>';
            }
          </script>
          <p>Authorization failed. You can close this window.</p>
        </body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    if (!code || !state) {
      return NextResponse.json({ error: 'Missing authorization code or state' }, { status: 400 })
    }

    // Parse state to get userId and redirect URL
    let userId: string
    let redirectUrl = '/dashboard' // default fallback
    try {
      const parsedState = JSON.parse(state)
      userId = parsedState.userId
      if (parsedState.redirect) {
        redirectUrl = parsedState.redirect
      }
    } catch (error) {
      // Fallback for old state format (just userId string)
      userId = state
    }

    if (!userId) {
      return NextResponse.json({ error: 'Invalid state parameter' }, { status: 400 })
    }

    // Convert relative URL to absolute URL
    const baseUrl = new URL(request.url).origin
    const absoluteRedirectUrl = redirectUrl.startsWith('http') 
      ? redirectUrl 
      : `${baseUrl}${redirectUrl.startsWith('/') ? redirectUrl : '/' + redirectUrl}`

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
        redirect_uri: `${getBaseUrl()}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    })

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text()
      console.error('Token exchange failed:', errorData)
      return new Response(
        `<html><body>
          <script>
            if (window.opener) {
              // Desktop popup - notify parent and close
              window.opener.postMessage({ type: 'GOOGLE_OAUTH_ERROR', error: 'Token exchange failed' }, '*');
              window.close();
            } else {
              // Mobile redirect - show error message
              document.body.innerHTML = '<p>Token exchange failed. Please try again.</p>';
            }
          </script>
          <p>Token exchange failed. You can close this window.</p>
        </body></html>`,
        { headers: { 'Content-Type': 'text/html' } }
      )
    }

    const tokens = await tokenResponse.json()

    if (!tokens.access_token || !tokens.refresh_token) {
      console.error('Missing tokens in response:', tokens)
      return new Response(
        `<html><body>
          <script>
            if (window.opener) {
              // Desktop popup - notify parent and close
              window.opener.postMessage({ type: 'GOOGLE_OAUTH_ERROR', error: 'Failed to obtain tokens' }, '*');
              window.close();
            } else {
              // Mobile redirect - show error message
              document.body.innerHTML = '<p>Failed to obtain tokens. Please try again.</p>';
            }
          </script>
          <p>Failed to obtain tokens. You can close this window.</p>
        </body></html>`,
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
          `<html><body>
            <script>
              if (window.opener) {
                // Desktop popup - notify parent and close
                window.opener.postMessage({ type: 'GOOGLE_OAUTH_ERROR', error: 'Failed to save tokens: ${insertError.message}' }, '*');
                window.close();
              } else {
                // Mobile redirect - show error message
                document.body.innerHTML = '<p>Failed to save tokens: ${insertError.message}. Please try again.</p>';
              }
            </script>
            <p>Failed to save tokens: ${insertError.message}. You can close this window.</p>
          </body></html>`,
          { headers: { 'Content-Type': 'text/html' } }
        )
      }
    } else {
      console.log('Update successful, profile updated')
    }

    console.log(`Successfully stored Google Drive tokens for user ${userId}`)

    // SUCCESS: Handle desktop popup vs mobile redirect differently
    return new Response(
      `<html><body>
        <script>
          if (window.opener) {
            // Desktop popup - notify parent window and close popup
            console.log('OAuth success in popup, notifying parent window');
            window.opener.postMessage({ type: 'GOOGLE_OAUTH_SUCCESS' }, '*');
            window.close();
          } else {
            // Mobile redirect - redirect the whole page back to the app
            console.log('OAuth success in redirect, redirecting to: ${absoluteRedirectUrl}');
            window.location.href = '${absoluteRedirectUrl}';
          }
        </script>
        <p>Google Drive connected successfully! This window should close automatically.</p>
      </body></html>`,
      { headers: { 'Content-Type': 'text/html' } }
    )

  } catch (error) {
    console.error('Error in Google OAuth callback:', error)
    return NextResponse.json({ error: 'OAuth callback failed' }, { status: 500 })
  }
} 
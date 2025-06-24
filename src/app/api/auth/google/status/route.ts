import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    let userId = searchParams.get('userId')

    const supabase = createServerClient()

    // If no userId provided, try to get it from the current session
    if (!userId) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        userId = user.id
      } else {
        return NextResponse.json({ connected: false, error: 'User not authenticated' })
      }
    }

    // Check if user has Google Drive credentials - DATABASE ONLY, NO GOOGLE API CALLS
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('google_drive_access_token, google_drive_refresh_token')
      .eq('user_id', userId)
      .maybeSingle() // Use maybeSingle() instead of single() to handle 0 results

    if (error) {
      console.error('Error checking Google Drive status:', error)
      return NextResponse.json({ connected: false })
    }

    // If no profile exists, user is not connected
    if (!profile) {
      return NextResponse.json({ connected: false })
    }

    // Simply check if both tokens exist - no Google API calls for speed
    const connected = !!(profile.google_drive_access_token && profile.google_drive_refresh_token)

    // Return connection status and tokens if connected
    const response: any = { connected }
    if (connected) {
      response.tokens = {
        access_token: profile.google_drive_access_token,
        refresh_token: profile.google_drive_refresh_token
      }
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Error in Google Drive status check:', error)
    return NextResponse.json({ connected: false })
  }
} 
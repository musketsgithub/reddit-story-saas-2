import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')
    
    if (!email) {
      return NextResponse.json({ authorized: false, error: 'No email provided' })
    }
    
    const supabase = createServerClient()
    const { data, error } = await supabase
      .rpc('is_email_authorized', { check_email: email })
    
    if (error) {
      console.error('Error checking email authorization:', error)
      return NextResponse.json({ authorized: false, error: 'Database error' })
    }
    
    return NextResponse.json({ authorized: data === true })
  } catch (error) {
    console.error('Error in check-email API:', error)
    return NextResponse.json({ authorized: false, error: 'Internal server error' })
  }
} 
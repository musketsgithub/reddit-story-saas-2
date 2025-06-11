import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient()
    
    // Check if user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const { email } = await request.json()
    
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }
    
    // Use the Supabase function to remove the email
    const { data, error } = await supabase
      .rpc('remove_authorized_email', { target_email: email.toLowerCase() })
    
    if (error) {
      console.error('Error removing authorized email:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    
    return NextResponse.json({ 
      success: true, 
      message: data ? 'Email removed successfully' : 'Email not found'
    })
  } catch (error) {
    console.error('Error in remove-email API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
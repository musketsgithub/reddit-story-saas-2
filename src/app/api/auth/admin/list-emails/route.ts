import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient()
    
    // Check if user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    // Check if current user is authorized (admin)
    const { data: isAuthorized } = await supabase
      .rpc('is_email_authorized', { check_email: user.email })
    
    if (!isAuthorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    
    // Get all authorized emails
    const { data, error } = await supabase
      .from('authorized_emails')
      .select('id, email, added_at, notes')
      .eq('is_active', true)
      .order('added_at', { ascending: false })
    
    if (error) {
      console.error('Error fetching authorized emails:', error)
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }
    
    return NextResponse.json({ emails: data || [] })
  } catch (error) {
    console.error('Error in list-emails API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
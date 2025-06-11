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
    
    const { email, notes } = await request.json()
    
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }
    
    // Use the Supabase function to add the email
    const { data, error } = await supabase
      .rpc('add_authorized_email', { 
        new_email: email.toLowerCase(), 
        admin_notes: notes || null 
      })
    
    if (error) {
      console.error('Error adding authorized email:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Email added successfully',
      id: data 
    })
  } catch (error) {
    console.error('Error in add-email API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    
    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Get user's credit balance and stats
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('credit_balance, total_credits_purchased, total_credits_spent')
      .eq('user_id', userId)
      .single()

    if (profileError && profileError.code !== 'PGRST116') { // PGRST116 = no rows found
      console.error('Error fetching user profile:', profileError)
      return NextResponse.json({ error: 'Failed to fetch credit balance' }, { status: 500 })
    }

    // If no profile exists, create one with zero balance
    if (!profile) {
      const { data: newProfile, error: createError } = await supabase
        .from('user_profiles')
        .insert({
          user_id: userId,
          credit_balance: 0,
          total_credits_purchased: 0,
          total_credits_spent: 0
        })
        .select('credit_balance, total_credits_purchased, total_credits_spent')
        .single()

      if (createError) {
        console.error('Error creating user profile:', createError)
        return NextResponse.json({ error: 'Failed to initialize user profile' }, { status: 500 })
      }

      return NextResponse.json({
        balance: newProfile.credit_balance || 0,
        totalPurchased: newProfile.total_credits_purchased || 0,
        totalSpent: newProfile.total_credits_spent || 0
      })
    }

    return NextResponse.json({
      balance: profile.credit_balance || 0,
      totalPurchased: profile.total_credits_purchased || 0,
      totalSpent: profile.total_credits_spent || 0
    })

  } catch (error) {
    console.error('Error in credits/balance:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
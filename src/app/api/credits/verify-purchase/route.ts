import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-05-28.basil',
})

export async function POST(request: NextRequest) {
  try {
    const { sessionId, userId } = await request.json()

    if (!sessionId || !userId) {
      return NextResponse.json(
        { error: 'Session ID and user ID are required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Verify the session belongs to the user
    const session = await stripe.checkout.sessions.retrieve(sessionId)

    if (session.metadata?.userId !== userId) {
      return NextResponse.json(
        { error: 'Session does not belong to user' },
        { status: 403 }
      )
    }

    if (session.payment_status !== 'paid') {
      return NextResponse.json(
        { error: 'Payment not completed' },
        { status: 400 }
      )
    }

    // Get payment record from database
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .select('*')
      .eq('stripe_session_id', sessionId)
      .eq('user_id', userId)
      .single()

    if (paymentError) {
      console.error('Error fetching payment record:', paymentError)
      return NextResponse.json(
        { error: 'Payment record not found' },
        { status: 404 }
      )
    }

    // Return purchase details
    return NextResponse.json({
      sessionId: session.id,
      credits: payment.credits_purchased,
      amount: payment.amount,
      packageName: payment.metadata?.package_name || 'Credit Package',
      purchaseDate: payment.created_at,
      status: payment.status
    })

  } catch (error) {
    console.error('Error verifying purchase:', error)
    return NextResponse.json(
      { error: 'Failed to verify purchase' },
      { status: 500 }
    )
  }
} 
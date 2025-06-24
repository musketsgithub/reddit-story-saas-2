import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-05-28.basil',
})

export async function POST(request: NextRequest) {
  try {
    const { sessionId, userId } = await request.json()

    console.log('Processing payment success:', { sessionId, userId })

    if (!sessionId || !userId) {
      console.error('Missing required fields:', { sessionId: !!sessionId, userId: !!userId })
      return NextResponse.json(
        { error: 'Session ID and user ID are required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Verify the session with Stripe
    console.log('Retrieving Stripe session:', sessionId)
    const session = await stripe.checkout.sessions.retrieve(sessionId)
    console.log('Stripe session retrieved:', {
      id: session.id,
      payment_status: session.payment_status,
      metadata: session.metadata
    })

    if (session.metadata?.userId !== userId) {
      console.error('User ID mismatch:', { 
        sessionUserId: session.metadata?.userId, 
        requestUserId: userId 
      })
      return NextResponse.json(
        { error: 'Session does not belong to user' },
        { status: 403 }
      )
    }

    if (session.payment_status !== 'paid') {
      console.error('Payment not completed:', { 
        payment_status: session.payment_status 
      })
      return NextResponse.json(
        { error: 'Payment not completed' },
        { status: 400 }
      )
    }

    // Check if we've already processed this payment
    const { data: existingPayment, error: existingError } = await supabase
      .from('payments')
      .select('id, credits_purchased, amount')
      .eq('stripe_session_id', sessionId)
      .eq('user_id', userId)
      .maybeSingle()

    console.log('Existing payment check:', { existingPayment, existingError })

    if (existingPayment) {
      // Already processed, just return the details
      return NextResponse.json({
        sessionId: session.id,
        credits: parseInt(session.metadata?.credits || '0') + parseInt(session.metadata?.bonusCredits || '0'),
        amount: session.amount_total ? session.amount_total / 100 : 0,
        packageName: session.metadata?.packageName || 'Credit Package',
        alreadyProcessed: true
      })
    }

    // Process the payment and add credits
    const credits = parseInt(session.metadata?.credits || '0')
    const bonusCredits = parseInt(session.metadata?.bonusCredits || '0')
    const totalCredits = credits + bonusCredits
    const packageName = session.metadata?.packageName || 'Credit Package'

    // Add credits to user account
    const { error: creditError } = await supabase
      .rpc('update_user_credits', {
        p_user_id: userId,
        p_amount: totalCredits,
        p_transaction_type: 'purchase',
        p_description: `Stripe purchase: ${packageName}`,
        p_reference_id: session.id,
        p_metadata: {
          stripe_session_id: session.id,
          package_id: session.metadata?.packageId,
          base_credits: credits,
          bonus_credits: bonusCredits,
          total_credits: totalCredits,
          amount_paid: session.amount_total ? session.amount_total / 100 : 0
        }
      })

    if (creditError) {
      console.error('Error adding credits:', creditError)
      return NextResponse.json(
        { error: 'Failed to add credits to account' },
        { status: 500 }
      )
    }

    // Record the payment in the payments table
    const { error: paymentError } = await supabase
      .from('payments')
      .insert({
        user_id: userId,
        stripe_session_id: session.id,
        stripe_payment_intent_id: session.payment_intent as string,
        amount: session.amount_total ? session.amount_total / 100 : 0,
        amount_cents: session.amount_total || 0,
        currency: session.currency || 'usd',
        status: 'completed',
        credits_purchased: totalCredits,
        package_id: session.metadata?.packageId,
        metadata: {
          package_name: packageName,
          base_credits: credits,
          bonus_credits: bonusCredits,
          processed_via: 'frontend_success'
        }
      })

    if (paymentError) {
      console.error('Error recording payment:', paymentError)
      // Don't fail the request - credits were already added
    }

    console.log(`Successfully processed payment and added ${totalCredits} credits to user ${userId}`)

    // Return purchase details
    return NextResponse.json({
      sessionId: session.id,
      credits: totalCredits,
      amount: session.amount_total ? session.amount_total / 100 : 0,
      packageName: packageName,
      alreadyProcessed: false
    })

  } catch (error) {
    console.error('Error processing payment success:', error)
    return NextResponse.json(
      { error: 'Failed to process payment' },
      { status: 500 }
    )
  }
} 
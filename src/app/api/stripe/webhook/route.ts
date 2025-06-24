import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-05-28.basil',
})

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = request.headers.get('stripe-signature')!

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object as Stripe.Checkout.Session

        console.log('Payment successful:', {
          sessionId: session.id,
          userId: session.metadata?.userId,
          packageId: session.metadata?.packageId,
          credits: session.metadata?.credits,
          bonusCredits: session.metadata?.bonusCredits,
        })

        if (session.metadata?.userId && session.metadata?.credits) {
          const userId = session.metadata.userId
          const credits = parseInt(session.metadata.credits)
          const bonusCredits = parseInt(session.metadata.bonusCredits || '0')
          const totalCredits = credits + bonusCredits
          const packageName = session.metadata.packageName || 'Credit Package'

          // Add credits to user account
          const { data: result, error: creditError } = await supabase
            .rpc('update_user_credits', {
              p_user_id: userId,
              p_amount: totalCredits,
              p_transaction_type: 'purchase',
              p_description: `Stripe purchase: ${packageName}`,
              p_reference_id: session.id,
              p_metadata: {
                stripe_session_id: session.id,
                package_id: session.metadata.packageId,
                base_credits: credits,
                bonus_credits: bonusCredits,
                total_credits: totalCredits,
                amount_paid: session.amount_total ? session.amount_total / 100 : 0
              }
            })

          if (creditError) {
            console.error('Error adding credits:', creditError)
            // Don't return error - webhook should still succeed
          } else {
            console.log(`Successfully added ${totalCredits} credits to user ${userId}`)
          }

          // Record the payment in the payments table
          const { error: paymentError } = await supabase
            .from('payments')
            .insert({
              user_id: userId,
              stripe_session_id: session.id,
              stripe_payment_intent_id: session.payment_intent as string,
              amount: session.amount_total ? session.amount_total / 100 : 0,
              currency: session.currency || 'usd',
              status: 'completed',
              credits_purchased: totalCredits,
              package_id: session.metadata.packageId,
              metadata: {
                package_name: packageName,
                base_credits: credits,
                bonus_credits: bonusCredits
              }
            })

          if (paymentError) {
            console.error('Error recording payment:', paymentError)
            // Don't return error - webhook should still succeed
          }
        }
        break

      case 'payment_intent.payment_failed':
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.log('Payment failed:', paymentIntent.id)
        
        // Optionally handle failed payments
        if (paymentIntent.metadata?.userId) {
          // Could send notification or log failure
          console.log(`Payment failed for user: ${paymentIntent.metadata.userId}`)
        }
        break

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })

  } catch (error) {
    console.error('Webhook error:', error)
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    )
  }
} 
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { getBaseUrl } from '@/lib/utils'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-05-28.basil',
})

export async function POST(request: NextRequest) {
  try {
    const { packageId, userId } = await request.json()

    if (!packageId || !userId) {
      return NextResponse.json(
        { error: 'Package ID and user ID are required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Get the credit package details
    const { data: packages, error: packagesError } = await supabase
      .from('credit_packages')
      .select('*')
      .eq('id', packageId)
      .single()

    if (packagesError || !packages) {
      return NextResponse.json(
        { error: 'Invalid package ID' },
        { status: 400 }
      )
    }

    // Get user info for the checkout session (only fetch email since full_name may not exist)
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('email')
      .eq('user_id', userId)
      .single()

    if (profileError) {
      console.error('Error fetching user profile:', profileError)
      // Don't fail the checkout if we can't get profile info
    }

    // Create Stripe checkout session
    const sessionConfig: any = {
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${packages.name} - ${packages.credits + (packages.bonus_credits || 0)} Credits`,
              description: packages.description,
              metadata: {
                packageId: packages.id,
                credits: packages.credits.toString(),
                bonusCredits: (packages.bonus_credits || 0).toString(),
              },
            },
            unit_amount: Math.round(packages.price * 100), // Stripe expects cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${getBaseUrl()}/credits/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${getBaseUrl()}/credits?canceled=true`,
      metadata: {
        userId,
        packageId: packages.id,
        credits: packages.credits.toString(),
        bonusCredits: (packages.bonus_credits || 0).toString(),
        packageName: packages.name,
      },
    }

    // Only add customer_email if we have a valid email
    if (profile?.email && profile.email.trim() && profile.email.includes('@')) {
      sessionConfig.customer_email = profile.email
    }

    const session = await stripe.checkout.sessions.create(sessionConfig)

    return NextResponse.json({ 
      sessionId: session.id,
      url: session.url 
    })

  } catch (error) {
    console.error('Error creating Stripe session:', error)
    return NextResponse.json(
      { error: 'Failed to create payment session' },
      { status: 500 }
    )
  }
} 
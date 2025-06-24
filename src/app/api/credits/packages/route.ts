import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient()

    // Get all active credit packages, ordered by display_order
    const { data: packages, error } = await supabase
      .from('credit_packages')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })

    if (error) {
      console.error('Error fetching credit packages:', error)
      return NextResponse.json({ error: 'Failed to fetch credit packages' }, { status: 500 })
    }

    // Format packages for frontend
    const formattedPackages = packages.map(pkg => ({
      id: pkg.id,
      name: pkg.name,
      description: pkg.description,
      credits: pkg.credits,
      bonusCredits: pkg.bonus_credits,
      totalCredits: pkg.credits + (pkg.bonus_credits || 0),
      priceCents: pkg.price_cents,
      priceDisplay: `$${(pkg.price_cents / 100).toFixed(2)}`,
      currency: pkg.currency,
      creditsPerDollar: Math.round((pkg.credits + (pkg.bonus_credits || 0)) / (pkg.price_cents / 100)),
      savings: pkg.bonus_credits > 0 ? `+${pkg.bonus_credits} bonus credits` : null,
      isPopular: pkg.name.toLowerCase().includes('creator'), // Mark Creator Pack as popular
      estimatedVideos: Math.floor((pkg.credits + (pkg.bonus_credits || 0)) / 25) // Assuming avg 25 credits per video
    }))

    return NextResponse.json({
      packages: formattedPackages,
      pricing: {
        baseRate: 25, // credits per 1000 characters
        dollarsPerCredit: 0.01,
        approximateVideosPerPack: formattedPackages.map(pkg => ({
          name: pkg.name,
          estimatedVideos: pkg.estimatedVideos
        }))
      }
    })

  } catch (error) {
    console.error('Error in credits/packages:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
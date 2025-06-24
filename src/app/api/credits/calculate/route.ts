import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, content } = body

    if (!title && !content) {
      return NextResponse.json({ error: 'Title or content is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Use the database function to calculate credits
    const { data, error } = await supabase
      .rpc('calculate_video_credits', {
        p_title_text: title || '',
        p_story_text: content || ''
      })

    if (error) {
      console.error('Error calculating credits:', error)
      return NextResponse.json({ error: 'Failed to calculate credits' }, { status: 500 })
    }

    const creditCost = data || 1
    const totalChars = (title || '').length + (content || '').length
    
    return NextResponse.json({
      creditCost,
      totalCharacters: totalChars,
      breakdown: {
        title: {
          characters: (title || '').length,
          text: title || ''
        },
        content: {
          characters: (content || '').length,
          text: (content || '').substring(0, 100) + ((content || '').length > 100 ? '...' : '')
        }
      },
      pricing: {
        ratePerThousandChars: 25, // 25 credits per 1000 characters
        dollarsPerCredit: 0.01,
        estimatedCostDollars: (creditCost * 0.01).toFixed(2)
      }
    })

  } catch (error) {
    console.error('Error in credits/calculate:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 
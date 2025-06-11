import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    let redditApiUrl = 'https://www.reddit.com/subreddits/popular.json'
    if (query) {
      redditApiUrl = `https://www.reddit.com/subreddits/search.json?q=${encodeURIComponent(query)}`
    }

    // Simulate Vercel environment conditions
    const simulateVercel = searchParams.get('simulate') === 'true'
    
    if (simulateVercel) {
      console.log('🔥 SIMULATING VERCEL ENVIRONMENT')
      
      // Use headers that might be different on Vercel
      const response = await fetch(redditApiUrl, {
        headers: {
          'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
          'Accept': 'application/json',
          'Accept-Language': 'en-US,en;q=0.9',
          // Add Vercel-like headers
          'X-Forwarded-For': '76.76.21.21', // Simulate Vercel IP
          'X-Real-IP': '76.76.21.21',
          'X-Vercel-Id': 'test-deployment-id',
          // Remove local development indicators
          'Cache-Control': 'no-cache',
          'Connection': 'close' // Don't keep connection alive like Vercel
        }
      })

      console.log('📊 Vercel simulation response:', {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('💥 Vercel simulation error:', errorText)
        throw new Error(`Vercel simulation failed: ${response.status} - ${errorText}`)
      }

      const data = await response.json()
      const subreddits = data.data.children.map((child: any) => child.data)
      
      return NextResponse.json({ 
        success: true, 
        simulationMode: true,
        subreddits,
        debug: {
          status: response.status,
          headers: Object.fromEntries(response.headers.entries())
        }
      })
    } else {
      // Normal local request
      console.log('📱 NORMAL LOCAL REQUEST')
      
      const response = await fetch(redditApiUrl, {
        headers: {
          'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
          'Accept': 'application/json'
        }
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Normal request failed: ${response.status} - ${errorText}`)
      }

      const data = await response.json()
      const subreddits = data.data.children.map((child: any) => child.data)
      
      return NextResponse.json({ 
        success: true, 
        simulationMode: false,
        subreddits 
      })
    }
  } catch (error: any) {
    console.error('🚨 Error in test endpoint:', error)
    return NextResponse.json({ 
      error: error.message,
      details: error.toString()
    }, { status: 500 })
  }
} 
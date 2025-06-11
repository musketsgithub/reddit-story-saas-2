import { NextResponse } from 'next/server'

const testUserAgents = [
  'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)', // Current
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', // Browser-like
  'reddit-story-saas/1.0', // Simple
  'Vercel/1.0', // Vercel-like
  'Node.js/18.0', // Node-like (what Vercel might use)
  'reddit-story-saas-production/2.0 (hosted)', // Production-like
]

export async function GET(request: Request) {
  const results = []

  for (const userAgent of testUserAgents) {
    try {
      console.log(`🧪 Testing User-Agent: ${userAgent}`)
      
      const response = await fetch('https://www.reddit.com/subreddits/popular.json?limit=5', {
        headers: {
          'User-Agent': userAgent,
          'Accept': 'application/json'
        }
      })

      results.push({
        userAgent,
        status: response.status,
        success: response.ok,
        statusText: response.statusText
      })

      console.log(`✅ ${userAgent}: ${response.status}`)
      
    } catch (error: any) {
      results.push({
        userAgent,
        status: 'ERROR',
        success: false,
        error: error.message
      })
      console.log(`❌ ${userAgent}: ${error.message}`)
    }

    // Add delay between requests
    await new Promise(resolve => setTimeout(resolve, 500))
  }

  return NextResponse.json({
    message: 'User-Agent testing complete',
    results,
    summary: {
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    }
  })
} 
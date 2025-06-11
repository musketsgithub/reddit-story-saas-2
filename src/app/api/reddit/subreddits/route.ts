import { NextResponse } from 'next/server'
import { makeAuthenticatedRedditRequest } from '@/lib/reddit-auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    let redditApiUrl = 'https://oauth.reddit.com/subreddits/popular'
    if (query) {
      // Use the search endpoint if a query is provided
      redditApiUrl = `https://oauth.reddit.com/subreddits/search?q=${encodeURIComponent(query)}`
    }

    const response = await makeAuthenticatedRedditRequest(redditApiUrl)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Reddit API error:', {
        status: response.status,
        statusText: response.statusText,
        url: redditApiUrl,
        error: errorText
      })
      // If the Reddit API returned an error, throw an error with the status
      throw new Error(`Failed to fetch subreddits: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    
    // Extract relevant subreddit data
    const subreddits = data.data.children.map((child: any) => child.data)

    return NextResponse.json(subreddits)
  } catch (error: any) {
    console.error('Error fetching subreddits:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
} 
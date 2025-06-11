import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    let redditApiUrl = 'https://www.reddit.com/subreddits/popular.json'
    if (query) {
      // Use the search endpoint if a query is provided
      redditApiUrl = `https://www.reddit.com/subreddits/search.json?q=${encodeURIComponent(query)}`
    }

    const response = await fetch(redditApiUrl, {
      headers: {
        'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
        'Accept': 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    })

    if (!response.ok) {
      // If the Reddit API returned an error, throw an error with the status
      throw new Error(`Failed to fetch subreddits: ${response.status}`)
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
import { NextResponse } from 'next/server'
import { makeAuthenticatedRedditRequest } from '@/lib/reddit-auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const subreddit = searchParams.get('subreddit')
    const sort = searchParams.get('sort') || 'hot'
    const timeframe = searchParams.get('timeframe') || 'week'
    const limit = searchParams.get('limit') || '10'

    if (!subreddit) {
      return NextResponse.json({ error: 'Subreddit parameter is missing' }, { status: 400 })
    }

    // Build Reddit API URL with all parameters
    let redditApiUrl = `https://oauth.reddit.com/r/${subreddit}/${sort}?limit=${limit}`
    if (sort === 'top') {
      redditApiUrl += `&t=${timeframe}`
    }

    console.log('Fetching stories from Reddit API:', redditApiUrl)
    const response = await makeAuthenticatedRedditRequest(redditApiUrl)

    if (!response.ok) {
      throw new Error(`Failed to fetch stories for r/${subreddit}: ${response.status}`)
    }

    const data = await response.json()
    console.log('Reddit API response:', data)

    // Extract relevant story data
    const stories = data.data.children.map((child: any) => child.data)
    console.log(`Found ${stories.length} stories from Reddit API`)

    return NextResponse.json(stories)
  } catch (error: any) {
    console.error('Error fetching stories:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
} 
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const subreddit = searchParams.get('subreddit')

    if (!subreddit) {
      return NextResponse.json({ error: 'Subreddit parameter is missing' }, { status: 400 })
    }

    // Fetch stories for the specified subreddit from Reddit API
    const response = await fetch(`https://www.reddit.com/r/${subreddit}/hot.json?limit=10`, {
      headers: {
        'User-Agent': 'reddit-story-saas/1.0' // Replace with your app's user agent
      }
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch stories for r/${subreddit}: ${response.status}`)
    }

    const data = await response.json()

    // Extract relevant story data
    const stories = data.data.children.map((child: any) => child.data)

    return NextResponse.json(stories)
  } catch (error: any) {
    console.error('Error fetching stories:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
} 
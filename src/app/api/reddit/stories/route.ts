import { NextResponse } from 'next/server'
import { makeAuthenticatedRedditRequest } from '@/lib/reddit-auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const subreddit = searchParams.get('subreddit')

    if (!subreddit) {
      return NextResponse.json({ error: 'Subreddit parameter is missing' }, { status: 400 })
    }

    // Fetch stories for the specified subreddit from Reddit API using OAuth endpoint
    const redditApiUrl = `https://oauth.reddit.com/r/${subreddit}/hot?limit=10`
    const response = await makeAuthenticatedRedditRequest(redditApiUrl)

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
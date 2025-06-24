import { NextResponse } from 'next/server'
import { makeAuthenticatedRedditRequest } from '@/lib/reddit-auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const storyId = searchParams.get('storyId')
    const subreddit = searchParams.get('subreddit')

    if (!storyId || !subreddit) {
      return NextResponse.json({ error: 'Missing storyId or subreddit parameter' }, { status: 400 })
    }

    // Use authenticated Reddit API to fetch the specific story
    // OAuth API endpoint for fetching a single post
    const response = await makeAuthenticatedRedditRequest(`https://oauth.reddit.com/r/${subreddit}/comments/${storyId}`)

    if (!response.ok) {
      throw new Error(`Failed to fetch story ${storyId} from r/${subreddit}: ${response.status}`)
    }

    const data = await response.json()

    // The response for a single post is an array with two items: [subreddit_info, post_info]
    // We want the post info, which is the first item in the data.data.children of the second array item
    const storyData = data[0]?.data?.children[0]?.data;

    if (!storyData) {
         return NextResponse.json({ error: 'Story not found' }, { status: 404 });
    }

    // Extract relevant story data
     const story = {
        id: storyData.id,
        title: storyData.title,
        content: storyData.selftext,
        author: storyData.author,
        score: storyData.score,
        created_utc: storyData.created_utc,
    };

    return NextResponse.json(story)
  } catch (error: any) {
    console.error('Error fetching story:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
} 
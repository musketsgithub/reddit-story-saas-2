// lib/reddit.ts
import { Subreddit } from '@/types/reddit'

// Get popular subreddits from Reddit API
export async function getPopularSubreddits(): Promise<Subreddit[]> {
  try {
    const response = await fetch('https://www.reddit.com/subreddits/popular.json?limit=25', {
      headers: {
        'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
        'Accept': 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    })

    if (!response.ok) {
      throw new Error('Failed to fetch subreddits')
    }

    const data = await response.json()

    return data.data.children.map((child: any) => ({
      id: child.data.id,
      name: child.data.display_name,
      display_name: child.data.display_name,
      description: child.data.description || '',
      public_description: child.data.public_description || child.data.description || '',
      subscribers: child.data.subscribers || 0,
      icon_img: child.data.icon_img || '',
      banner_img: child.data.banner_img || '',
      over18: child.data.over18 || false
    }))
  } catch (error) {
    console.error('Error fetching subreddits:', error)
    // Return fallback data if API fails
    return getFallbackSubreddits()
  }
}

// Search subreddits
export async function searchSubreddits(query: string): Promise<Subreddit[]> {
  try {
    const response = await fetch(`https://www.reddit.com/subreddits/search.json?q=${encodeURIComponent(query)}&limit=15`, {
      headers: {
        'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
        'Accept': 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    })

    if (!response.ok) {
      throw new Error('Failed to search subreddits')
    }

    const data = await response.json()

    return data.data.children.map((child: any) => ({
      id: child.data.id,
      name: child.data.display_name,
      display_name: child.data.display_name,
      description: child.data.description || '',
      public_description: child.data.public_description || child.data.description || '',
      subscribers: child.data.subscribers || 0,
      icon_img: child.data.icon_img || '',
      banner_img: child.data.banner_img || '',
      over18: child.data.over18 || false
    }))
  } catch (error) {
    console.error('Error searching subreddits:', error)
    return []
  }
}

// Fallback subreddits if API fails
function getFallbackSubreddits(): Subreddit[] {
  return [
    {
      id: 'askreddit',
      name: 'AskReddit',
      display_name: 'AskReddit',
      description: 'Ask and answer thought-provoking questions',
      public_description: 'Ask and answer thought-provoking questions',
      subscribers: 44000000,
      over18: false
    },
    {
      id: 'tifu',
      name: 'tifu',
      display_name: 'tifu',
      description: 'Today I Fucked Up',
      public_description: 'Today I Fucked Up - Share your biggest mistakes',
      subscribers: 18000000,
      over18: false
    },
    {
      id: 'relationships',
      name: 'relationships',
      display_name: 'relationships',
      description: 'Need relationship advice?',
      public_description: 'Get relationship advice and support',
      subscribers: 3200000,
      over18: false
    }
  ]
}
// Utility functions for tracking used Reddit posts
import { createServerClient, createClient } from './supabase'

export interface UsedPost {
  id: string
  reddit_post_id: string
  reddit_post_url: string
  subreddit: string
  post_title: string
  post_author?: string
  post_score?: number
  virality_score?: number
  used_by_user_id?: string
  video_job_id?: string
  used_at: string
  source: 'manual' | 'automated'
  created_at: string
}

export interface RedditPostInfo {
  id: string
  title: string
  url?: string
  permalink?: string
  author?: string
  score?: number
  virality_score?: number
  subreddit: string
}

// Check if a Reddit post has been used before by a specific user
export async function isPostUsedByUser(postId: string, userId: string): Promise<boolean> {
  try {
    const supabase = createServerClient()
    
    const { data, error } = await supabase
      .rpc('is_reddit_post_used_by_user', { 
        post_id: postId, 
        user_id: userId 
      })

    if (error) {
      console.error('Error checking if post is used by user:', error)
      return false // Default to allowing the post if check fails
    }

    return data || false
  } catch (error) {
    console.error('Error in isPostUsedByUser:', error)
    return false
  }
}

// Mark a Reddit post as used
export async function markPostAsUsed(
  postInfo: RedditPostInfo,
  userId: string,
  videoJobId?: string,
  source: 'manual' | 'automated' = 'manual'
): Promise<string | null> {
  try {
    const supabase = createServerClient()

    // Build the full Reddit URL if not provided
    const postUrl = postInfo.url || `https://www.reddit.com${postInfo.permalink}` || 
                   `https://www.reddit.com/r/${postInfo.subreddit}/comments/${postInfo.id}/`

    const { data, error } = await supabase
      .rpc('mark_reddit_post_used', {
        post_id: postInfo.id,
        post_url: postUrl,
        subreddit_name: postInfo.subreddit,
        title: postInfo.title,
        author_name: postInfo.author,
        score: postInfo.score,
        virality: postInfo.virality_score,
        user_id: userId,
        job_id: videoJobId,
        post_source: source
      })

    if (error) {
      console.error('Error marking post as used:', error)
      return null
    }

    console.log(`Marked Reddit post ${postInfo.id} as used by ${source} generation`)
    return data
  } catch (error) {
    console.error('Error in markPostAsUsed:', error)
    return null
  }
}

// Filter out already used posts from a list for a specific user
export async function filterUnusedPostsForUser(posts: RedditPostInfo[], userId: string): Promise<RedditPostInfo[]> {
  try {
    // Use client-side Supabase client since this can be called from browser
    const supabase = createClient()
    
    // Get all used post IDs for the posts we're checking for this specific user
    const postIds = posts.map(post => post.id)
    
    const { data: usedPosts, error } = await supabase
      .from('used_posts')
      .select('reddit_post_id')
      .in('reddit_post_id', postIds)
      .eq('used_by_user_id', userId)

    if (error) {
      console.error('Error fetching user used posts:', error)
      return posts // Return all posts if check fails
    }

    const usedPostIds = new Set(usedPosts.map(up => up.reddit_post_id))
    const unusedPosts = posts.filter(post => !usedPostIds.has(post.id))

    console.log(`Filtered ${posts.length} posts for user ${userId}: ${unusedPosts.length} unused, ${usedPostIds.size} already used by this user`)
    
    return unusedPosts
  } catch (error) {
    console.error('Error in filterUnusedPostsForUser:', error)
    return posts
  }
}

// Server-side version of filterUnusedPostsForUser for automated jobs
export async function filterUnusedPostsForUserServer(posts: RedditPostInfo[], userId: string): Promise<RedditPostInfo[]> {
  try {
    // Use server-side Supabase client for server-side contexts
    const supabase = createServerClient()
    
    // Get all used post IDs for the posts we're checking for this specific user
    const postIds = posts.map(post => post.id)
    
    const { data: usedPosts, error } = await supabase
      .from('used_posts')
      .select('reddit_post_id')
      .in('reddit_post_id', postIds)
      .eq('used_by_user_id', userId)

    if (error) {
      console.error('Error fetching user used posts (server):', error)
      return posts // Return all posts if check fails
    }

    const usedPostIds = new Set(usedPosts.map(up => up.reddit_post_id))
    const unusedPosts = posts.filter(post => !usedPostIds.has(post.id))

    console.log(`Server: Filtered ${posts.length} posts for user ${userId}: ${unusedPosts.length} unused, ${usedPostIds.size} already used by this user`)
    
    return unusedPosts
  } catch (error) {
    console.error('Error in filterUnusedPostsForUserServer:', error)
    return posts
  }
}

// Get usage statistics for a subreddit
export async function getSubredditUsageStats(subreddit: string) {
  try {
    const supabase = createServerClient()
    
    const { data, error } = await supabase
      .from('used_posts_stats')
      .select('*')
      .eq('subreddit', subreddit)
      .single()

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
      console.error('Error fetching subreddit stats:', error)
      return null
    }

    return data
  } catch (error) {
    console.error('Error in getSubredditUsageStats:', error)
    return null
  }
}

// Get all used posts for a user (for dashboard/analytics)
export async function getUserUsedPosts(userId: string, limit: number = 50): Promise<UsedPost[]> {
  try {
    const supabase = createServerClient()
    
    const { data, error } = await supabase
      .from('used_posts')
      .select('*')
      .eq('used_by_user_id', userId)
      .order('used_at', { ascending: false })
      .limit(limit)

    if (error) {
      console.error('Error fetching user used posts:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('Error in getUserUsedPosts:', error)
    return []
  }
}

// Remove used post entry when video is deleted
export async function removeUsedPost(videoJobId: string): Promise<boolean> {
  try {
    const supabase = createServerClient()
    
    const { error } = await supabase
      .from('used_posts')
      .delete()
      .eq('video_job_id', videoJobId)

    if (error) {
      console.error('Error removing used post:', error)
      return false
    }

    console.log(`Removed used post entry for video job ${videoJobId}`)
    return true
  } catch (error) {
    console.error('Error in removeUsedPost:', error)
    return false
  }
}

 
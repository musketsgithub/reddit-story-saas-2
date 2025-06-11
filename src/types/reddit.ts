// types/reddit.ts
export interface Subreddit {
  id?: string
  name?: string
  display_name: string
  title?: string
  description: string
  public_description: string
  subscribers: number | null | undefined
  icon_img?: string
  banner_img?: string
  over18: boolean
}

export interface RedditPost {
  id: string
  title: string
  selftext: string
  author: string
  created_utc: number
  score: number
  num_comments: number
  upvote_ratio: number
  url: string
  permalink: string
  subreddit: string
  virality_score?: number
}

export interface RedditComment {
  id: string
  body: string
  author: string
  score: number
  created_utc: number
  replies?: RedditComment[]
}

export interface RedditStory {
  post: RedditPost
  comments: RedditComment[]
}
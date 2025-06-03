// types/reddit.ts
export interface Subreddit {
  id: string
  name: string
  display_name: string
  description: string
  subscribers: number
  icon_img?: string
  banner_img?: string
  public_description: string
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

// components/reddit/SubredditCard.tsx.tsx
'use client'

import { Subreddit } from '@/types/reddit'
import { Users, MessageCircle } from 'lucide-react'

interface SubredditCardProps {
  subreddit: Subreddit
  onSelect: (subreddit: Subreddit) => void
  isSelected: boolean
}

export function SubredditCard({ subreddit, onSelect, isSelected }: SubredditCardProps) {
  const formatSubscribers = (count: number) => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`
    }
    return count.toString()
  }

  return (
    <div
      onClick={() => onSelect(subreddit)}
      className={`
        relative cursor-pointer rounded-lg border-2 p-4 transition-all hover:shadow-md
        ${isSelected 
          ? 'border-blue-500 bg-blue-50 shadow-md' 
          : 'border-gray-200 bg-white hover:border-gray-300'
        }
      `}
    >
      <div className="flex items-start space-x-3">
        {subreddit.icon_img ? (
          <img
            src={subreddit.icon_img}
            alt={`r/${subreddit.display_name}`}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="h-10 w-10 rounded-full bg-orange-500 flex items-center justify-center">
            <span className="text-white font-bold text-sm">
              {subreddit.display_name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 truncate">
            r/{subreddit.display_name}
          </h3>
          <p className="text-sm text-gray-600 line-clamp-2">
            {subreddit.public_description || subreddit.description}
          </p>

          <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
            <div className="flex items-center">
              <Users className="h-4 w-4 mr-1" />
              {formatSubscribers(subreddit.subscribers)}
            </div>
            {subreddit.over18 && (
              <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded-full">
                NSFW
              </span>
            )}
          </div>
        </div>
      </div>

      {isSelected && (
        <div className="absolute top-2 right-2">
          <div className="h-6 w-6 bg-blue-500 rounded-full flex items-center justify-center">
            <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
        </div>
      )}
    </div>
  )
}

// components/reddit/SubredditSelector.tsx
'use client'

import { useState, useEffect } from 'react'
import { Search, TrendingUp, Filter } from 'lucide-react'
import { Subreddit } from '@/types/reddit'
import { SubredditCard } from './SubredditCard.tsx'

interface SubredditSelectorProps {
  onSubredditSelect: (subreddit: Subreddit) => void
  selectedSubreddit: Subreddit | null
}

export function SubredditSelector({ onSubredditSelect, selectedSubreddit }: SubredditSelectorProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [subreddits, setSubreddits] = useState<Subreddit[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<'popular' | 'trending' | 'search'>('popular')

  // Popular subreddits for video content
  const popularSubreddits: Subreddit[] = [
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
    },
    {
      id: 'aita',
      name: 'AmItheAsshole',
      display_name: 'AmItheAsshole',
      description: 'A catharsis for the frustrated moral philosopher in all of us',
      public_description: 'Share your dilemma and get honest judgments',
      subscribers: 4100000,
      over18: false
    },
    {
      id: 'nosleep',
      name: 'nosleep',
      display_name: 'nosleep',
      description: 'Horror stories',
      public_description: 'Original horror stories and creepypasta',
      subscribers: 16000000,
      over18: false
    },
    {
      id: 'confession',
      name: 'confession',
      display_name: 'confession',
      description: 'Get that off your chest',
      public_description: 'Share your deepest confessions',
      subscribers: 1800000,
      over18: false
    }
  ]

  useEffect(() => {
    // Simulate loading popular subreddits
    setLoading(true)
    setTimeout(() => {
      setSubreddits(popularSubreddits)
      setLoading(false)
    }, 500)
  }, [category])

  const filteredSubreddits = subreddits.filter(subreddit =>
    subreddit.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    subreddit.description.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Choose a Subreddit
        </h2>
        <p className="text-gray-600">
          Select a subreddit to find engaging stories for your video
        </p>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
          <input
            type="text"
            placeholder="Search subreddits..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setCategory('popular')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              category === 'popular'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Filter className="h-4 w-4 mr-2 inline" />
            Popular
          </button>
          <button
            onClick={() => setCategory('trending')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              category === 'trending'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <TrendingUp className="h-4 w-4 mr-2 inline" />
            Trending
          </button>
        </div>
      </div>

      {/* Subreddit Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSubreddits.map((subreddit) => (
          <SubredditCard
            key={subreddit.id}
            subreddit={subreddit}
            onSelect={onSubredditSelect}
            isSelected={selectedSubreddit?.id === subreddit.id}
          />
        ))}
      </div>

      {filteredSubreddits.length === 0 && searchTerm && (
        <div className="text-center py-12">
          <p className="text-gray-500">No subreddits found matching "{searchTerm}"</p>
        </div>
      )}

      {/* Continue Button */}
      {selectedSubreddit && (
        <div className="flex justify-center pt-6">
          <button
            onClick={() => {/* Navigate to story selection */}}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
          >
            Continue to Story Selection
          </button>
        </div>
      )}
    </div>
  )
}
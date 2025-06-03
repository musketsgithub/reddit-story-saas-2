'use client'

import { useState } from 'react'
import { Play, Pause, Users } from 'lucide-react'

interface Subreddit {
  display_name: string
  title: string
  description: string
  public_description: string
  subscribers: number | null | undefined
  icon_img: string
  over18: boolean
}

interface Story {
  id: string
  title: string
  content: string
  author: string
  score: number
  created_utc: number
}

interface SubredditCardProps {
  subreddit?: Subreddit
  story?: Story
  isSelected: boolean
  onSelect: () => void
}

export function SubredditCard({ subreddit, story, isSelected, onSelect }: SubredditCardProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [audio] = useState(new Audio())

  const handlePlayPause = () => {
    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    } else if (story) {
      audio.src = `/api/tts/preview?text=${encodeURIComponent(story.content)}`
      audio.play()
      setIsPlaying(true)
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString()
  }

  const formatSubscribers = (count: number | null | undefined) => {
    if (count == null || typeof count !== 'number') {
      return 'N/A'
    }
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`
    }
    return count.toString()
  }

  if (subreddit) {
    return (
      <div
        className={`relative cursor-pointer rounded-lg border-2 p-4 transition-all hover:shadow-md ${
          isSelected 
            ? 'border-blue-500 bg-blue-50 shadow-md' 
            : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        onClick={onSelect}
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
            <p className="text-sm text-gray-600">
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

  if (story) {
    return (
      <div
        className={`bg-white rounded-lg shadow-md overflow-hidden cursor-pointer transition-all ${
          isSelected ? 'ring-2 ring-blue-500' : 'hover:shadow-lg'
        }`}
        onClick={onSelect}
      >
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
            {story.title}
          </h3>
          <p className="text-gray-600 text-sm mb-4 line-clamp-3">{story.content}</p>
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>Posted by u/{story.author}</span>
            <span>{formatDate(story.created_utc)}</span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-500">Score: {story.score}</span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                handlePlayPause()
              }}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 text-gray-600" />
              ) : (
                <Play className="h-5 w-5 text-gray-600" />
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
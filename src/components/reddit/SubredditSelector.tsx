'use client'

import { useState, useEffect } from 'react'
import { Search, TrendingUp, Filter } from 'lucide-react'
import { Subreddit } from '@/types/reddit'
import { SubredditCard } from './SubredditCard'
import { getPopularSubreddits, searchSubreddits } from '@/lib/reddit'

type SubredditSelectorProps = {
  onSubredditSelect: (subreddit: Subreddit) => void
  selectedSubreddit: Subreddit | null
}

export function SubredditSelector({ onSubredditSelect, selectedSubreddit }: SubredditSelectorProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [subreddits, setSubreddits] = useState<Subreddit[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<'popular' | 'search'>('popular')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Load popular subreddits on mount
  useEffect(() => {
    if (!mounted) return

    async function loadPopularSubreddits() {
      setLoading(true)
      try {
        const popularSubs = await getPopularSubreddits()
        setSubreddits(popularSubs)
      } catch (error) {
        console.error('Failed to load subreddits:', error)
      } finally {
        setLoading(false)
      }
    }

    if (category === 'popular') {
      loadPopularSubreddits()
    }
  }, [category, mounted])

  // Search subreddits when search term changes
  useEffect(() => {
    if (!mounted || !searchTerm.trim()) return

    const timeoutId = setTimeout(async () => {
      setLoading(true)
      try {
        const searchResults = await searchSubreddits(searchTerm)
        setSubreddits(searchResults)
        setCategory('search')
      } catch (error) {
        console.error('Failed to search subreddits:', error)
      } finally {
        setLoading(false)
      }
    }, 500) // Debounce search

    return () => clearTimeout(timeoutId)
  }, [searchTerm, mounted])

  // Reset to popular when search is cleared
  useEffect(() => {
    if (!searchTerm.trim() && category === 'search') {
      setCategory('popular')
    }
  }, [searchTerm, category])

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Choose a Subreddit
        </h2>
        <p className="text-gray-600">
          Select a subreddit to find engaging stories for your video
        </p>
      </div>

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
            onClick={() => {
              setCategory('popular')
              setSearchTerm('')
            }}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              category === 'popular'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Filter className="h-4 w-4 mr-2 inline" />
            Popular
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subreddits.map((subreddit) => (
              <SubredditCard
                key={subreddit.id}
                subreddit={subreddit}
                onSelect={onSubredditSelect}
                isSelected={selectedSubreddit?.id === subreddit.id}
              />
            ))}
          </div>

          {subreddits.length === 0 && searchTerm && (
            <div className="text-center py-12">
              <p className="text-gray-500">No subreddits found matching "{searchTerm}"</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
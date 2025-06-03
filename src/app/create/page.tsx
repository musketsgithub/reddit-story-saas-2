// app/create/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { SubredditCard } from '@/components/reddit/SubredditCard'
import { ArrowLeft, Search } from 'lucide-react'

interface Subreddit {
  display_name: string
  title: string
  description: string
  public_description: string
  subscribers: number | null | undefined
  icon_img: string
  over18: boolean
}

export default function CreatePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [subreddits, setSubreddits] = useState<Subreddit[]>([])
  const [selectedSubreddit, setSelectedSubreddit] = useState<Subreddit | null>(null)
  const [isLoadingInitial, setIsLoadingInitial] = useState(true) // Loading for initial popular subreddits
  const [isSearching, setIsSearching] = useState(false) // Loading specifically for search
  const [searchTerm, setSearchTerm] = useState('')

  // Load saved subreddit selection from localStorage
  useEffect(() => {
    const savedSubreddit = localStorage.getItem('selectedSubreddit')
    if (savedSubreddit) {
      setSelectedSubreddit(JSON.parse(savedSubreddit))
    }
  }, [])

  // Save subreddit selection to localStorage when it changes
  useEffect(() => {
    if (selectedSubreddit) {
      localStorage.setItem('selectedSubreddit', JSON.stringify(selectedSubreddit))
    } else {
      localStorage.removeItem('selectedSubreddit')
    }
  }, [selectedSubreddit])

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  // Fetch popular subreddits on initial load
  useEffect(() => {
    const fetchPopularSubreddits = async () => {
      try {
        setIsLoadingInitial(true)
        const response = await fetch('/api/reddit/subreddits')
        if (!response.ok) throw new Error('Failed to fetch popular subreddits')
        const data = await response.json()
        setSubreddits(data)
      } catch (error) {
        console.error('Error fetching popular subreddits:', error)
        setSubreddits([]) // Clear subreddits on error
      } finally {
        setIsLoadingInitial(false)
      }
    }

    if (searchTerm === '') {
      fetchPopularSubreddits()
    }
  }, [searchTerm]) // Depend on searchTerm to refetch popular if search term is cleared

  // Fetch subreddits based on search term
  useEffect(() => {
    if (searchTerm === '') return // Don't search if term is empty (handled by popular fetch)

    const searchSubreddits = async () => {
      try {
        setIsSearching(true)
        const response = await fetch(`/api/reddit/subreddits?q=${encodeURIComponent(searchTerm)}`)
        if (!response.ok) throw new Error(`Failed to search subreddits for '${searchTerm}'`) // Specific error message
        const data = await response.json()
        setSubreddits(data)
      } catch (error) {
        console.error('Error searching subreddits:', error)
        setSubreddits([]) // Clear subreddits on error
      } finally {
        setIsSearching(false)
      }
    }

    const handler = setTimeout(() => {
      searchSubreddits()
    }, 300); // Debounce the search

    return () => {
      clearTimeout(handler);
    };

  }, [searchTerm]) // Dependency on searchTerm


  if (loading || isLoadingInitial) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const handleSubredditSelect = (subreddit: Subreddit) => {
    setSelectedSubreddit(subreddit)
  }

  const handleContinue = () => {
    if (selectedSubreddit) {
      router.push(`/create/stories?subreddit=${selectedSubreddit.display_name}`)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <button
                onClick={() => router.push('/')}
                className="mr-4 p-2 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-xl font-semibold text-gray-900">
                Choose a Subreddit
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                Step 1 of 4: Choose Subreddit
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Progress Bar */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4">
            <div className="flex items-center">
              {/* Step 1: Choose Subreddit */}
              <div className="flex items-center text-sm">
                <span className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full">
                  1
                </span>
                <span className="ml-2 font-medium text-blue-600">Choose Subreddit</span>
              </div>

              {/* Connector 1-2 */}
              <div className="flex-1 mx-4">
                <div className="h-1 bg-gray-200 rounded"></div>
              </div>

              {/* Step 2: Select Story */}
              <div className="flex items-center text-sm text-gray-500">
                <span className="flex items-center justify-center w-8 h-8 bg-gray-200 text-gray-500 rounded-full">
                  2
                </span>
                <span className="ml-2">Select Story</span>
              </div>

              {/* Connector 2-3 */}
              <div className="flex-1 mx-4">
                <div className="h-1 bg-gray-200 rounded"></div>
              </div>

              {/* Step 3: Customize */}
              <div className="flex items-center text-sm text-gray-500">
                <span className="flex items-center justify-center w-8 h-8 bg-gray-200 text-gray-500 rounded-full">
                  3
                </span>
                <span className="ml-2">Customize</span>
              </div>

              {/* Connector 3-4 */}
              <div className="flex-1 mx-4">
                <div className="h-1 bg-gray-200 rounded"></div>
              </div>

              {/* Step 4: Generate Video */}
              <div className="flex items-center text-sm text-gray-500">
                <span className="flex items-center justify-center w-8 h-8 bg-gray-200 text-gray-500 rounded-full">
                  4
                </span>
                <span className="ml-2">Generate Video</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Search Bar */}
        <div className="mb-6 relative">
          <input
            type="text"
            placeholder="Search subreddits..."
            className="w-full pl-10 pr-4 py-2 rounded-md border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {isSearching && (
             <div className="absolute right-3 top-1/2 transform -translate-y-1/2 animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {subreddits.map((subreddit) => (
            <SubredditCard
              key={subreddit.display_name}
              subreddit={subreddit}
              isSelected={selectedSubreddit?.display_name === subreddit.display_name}
              onSelect={() => handleSubredditSelect(subreddit)}
            />
          ))}
        </div>
      </main>

      {/* Fixed Continue Button Container */}
      {selectedSubreddit && (
        <div className="fixed bottom-0 left-0 right-0 w-full p-4 bg-white shadow-lg z-50 flex justify-center">
          <button
            onClick={handleContinue}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center"
          >
            Continue to Stories
            <ArrowLeft className="ml-2 h-5 w-5 rotate-180" />
          </button>
        </div>
      )}
    </div>
  )
}
'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { StorySelector } from '@/components/reddit/StorySelector'
import { ArrowLeft } from 'lucide-react'
import { RedditPost } from '@/types/reddit'

export default function StoriesPageContent() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const subreddit = searchParams.get('subreddit')

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    // If no subreddit in URL, redirect back to create page
    if (!subreddit) {
      router.push('/create')
    }
  }, [subreddit, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user || !subreddit) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <button
                onClick={() => router.push('/create')}
                className="mr-4 p-2 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-xl font-semibold text-gray-900">
                Select Story from r/{subreddit}
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                Step 2 of 4: Select Story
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
              <div className="flex items-center text-sm text-gray-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">
                  ✓
                </span>
                <span className="ml-2">Choose Subreddit</span>
              </div>

              <div className="flex-1 mx-4">
                <div className="h-1 bg-green-500 rounded"></div>
              </div>

              <div className="flex items-center text-sm">
                <span className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full">
                  2
                </span>
                <span className="ml-2 font-medium text-blue-600">Select Story</span>
              </div>

              <div className="flex-1 mx-4">
                <div className="h-1 bg-gray-200 rounded">
                  <div className="h-1 bg-blue-500 rounded" style={{ width: '50%' }}></div>
                </div>
              </div>

              <div className="flex items-center text-sm text-gray-500">
                <span className="flex items-center justify-center w-8 h-8 bg-gray-200 text-gray-600 rounded-full">
                  3
                </span>
                <span className="ml-2">Customize</span>
              </div>

              <div className="flex-1 mx-4">
                <div className="h-1 bg-gray-200 rounded"></div>
              </div>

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
        <StorySelector
          defaultSubreddit={subreddit}
          onStorySelect={(story: RedditPost) => {
            // Navigate to customize page with selected story
            router.push(`/create/customize?story=${story.id}&subreddit=${subreddit}`)
          }}
        />
      </main>
    </div>
  )
} 
// src/app/create/generate/page.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { ArrowLeft, CheckCircle, Clock, AlertCircle } from 'lucide-react'

interface VideoGenerationData {
  story: {
    id: string;
    title: string;
    content: string;
    author?: string;
    subreddit: string;
  };
  voice: {
    voice_id: string;
    name: string;
    speed: number;
  };
  backgroundMusic: {
    id: string;
    name: string;
    url: string;
    volume: number;
  };
  video: {
    background: string;
    format: string;
    quality: string;
    duration: number;
  };
  textStyling: any;
  titleCard: any;
  userId: string;
  createdAt: string;
}

export default function GeneratePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const storyId = searchParams.get('story')
  const subreddit = searchParams.get('subreddit')

  const [generationData, setGenerationData] = useState<VideoGenerationData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationStatus, setGenerationStatus] = useState<'preparing' | 'generating' | 'success' | 'error'>('preparing')
  const [jobId, setJobId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [estimatedTime, setEstimatedTime] = useState(120) // 2 minutes default
  const [elapsedTime, setElapsedTime] = useState(0)

  // Use ref to prevent duplicate generation calls
  const hasStartedGeneration = useRef(false)

  // Current step is always 4 for this page
  const currentStep = 4

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
      return
    }
  }, [user, loading, router])

  useEffect(() => {
    // Only run this effect when we have a user and the component is mounted
    if (loading || !user) return

    if (!storyId || !subreddit) {
      console.log('Missing storyId or subreddit, redirecting to /create')
      router.push('/create')
      return
    }

    // Get generation data from localStorage
    const savedGenerationData = localStorage.getItem('videoGenerationData')
    console.log('Saved generation data:', savedGenerationData ? 'Found' : 'Not found')
    
    // If no generation data AND we haven't started generation yet, redirect back
    if (!savedGenerationData && !hasStartedGeneration.current) {
      console.log('No generation data found, redirecting to customize page')
      router.push(`/create/customize?story=${storyId}&subreddit=${subreddit}`)
      return
    }

    // If we already started generation, don't process again
    if (hasStartedGeneration.current) {
      console.log('Generation already started, skipping...')
      return
    }

    // If we have data and haven't started yet, process it
    if (savedGenerationData) {
      try {
        const parsedData: VideoGenerationData = JSON.parse(savedGenerationData)
        console.log('Successfully parsed generation data:', parsedData.story?.title)
        setGenerationData(parsedData)

        // Start generation automatically when page loads
        if (!isGenerating && generationStatus === 'preparing') {
          console.log('Starting video generation...')
          hasStartedGeneration.current = true
          startVideoGeneration(parsedData)
        }
      } catch (error) {
        console.error('Error parsing generation data:', error)
        router.push(`/create/customize?story=${storyId}&subreddit=${subreddit}`)
      }
    }
  }, [storyId, subreddit, router, user, loading]) // Removed isGenerating and generationStatus from deps

  // Timer effect for elapsed time
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isGenerating) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1)
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [isGenerating])

  const startVideoGeneration = async (data: VideoGenerationData) => {
    setIsGenerating(true)
    setGenerationStatus('generating')
    setElapsedTime(0)

    try {
      console.log('Starting video generation with data:', data)

      const response = await fetch('/api/video/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      console.log('Video generation started:', result)

      if (result.jobId) {
        setJobId(result.jobId)
        console.log(`🎉 Video job created successfully: ${result.jobId}`)
        
        // Simulate generation progress (in real app, you'd poll for status)
        await simulateGenerationProgress(result.jobId)
      } else {
        setGenerationStatus('success')
        setIsGenerating(false)
        // Clean up localStorage only after completion
        localStorage.removeItem('videoGenerationData')
      }

    } catch (error) {
      console.error('Error generating video:', error)
      setErrorMessage('Failed to start video generation. Please try again.')
      setGenerationStatus('error')
      setIsGenerating(false)
      // Clean up localStorage on error too
      localStorage.removeItem('videoGenerationData')
    }
  }

  const simulateGenerationProgress = async (jobId: string) => {
    // Simulate a 2-3 minute generation process
    const totalTime = Math.random() * 60 + 120 // 2-3 minutes
    setEstimatedTime(Math.floor(totalTime))

    // In a real app, you would poll your API for job status
    // For demo purposes, we'll just wait and then mark as complete
    setTimeout(() => {
      setGenerationStatus('success')
      setIsGenerating(false)
      // Clean up localStorage only after generation is complete
      localStorage.removeItem('videoGenerationData')
    }, totalTime * 1000)
  }

  const handleBack = () => {
    if (isGenerating) {
      const confirmLeave = confirm('Video generation is in progress. Are you sure you want to leave?')
      if (!confirmLeave) return
    }
    router.push(`/create/customize?story=${storyId}&subreddit=${subreddit}`)
  }

  const handleGoToVideos = () => {
    router.push('/videos')
  }

  const handleTryAgain = () => {
    // Reset the generation flag to allow retry
    hasStartedGeneration.current = false
    router.push(`/create/customize?story=${storyId}&subreddit=${subreddit}`)
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user || !generationData) {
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
                onClick={handleBack}
                disabled={isGenerating}
                className={`mr-4 p-2 rounded-md transition-colors ${
                  isGenerating 
                    ? 'text-gray-300 cursor-not-allowed bg-gray-100' 
                    : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                }`}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-xl font-semibold text-gray-900">
                Generate Video
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                Step 4 of 4: Generate Video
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
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">
                  ✓
                </span>
                <span className="ml-2">Choose Subreddit</span>
              </div>

              {/* Connector 1-2 */}
              <div className="flex-1 mx-4 bg-green-500 h-1 rounded"></div>

              {/* Step 2: Select Story */}
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">
                  ✓
                </span>
                <span className="ml-2">Select Story</span>
              </div>

              {/* Connector 2-3 */}
              <div className="flex-1 mx-4 bg-green-500 h-1 rounded"></div>

              {/* Step 3: Customize */}
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">
                  ✓
                </span>
                <span className="ml-2">Customize</span>
              </div>

              {/* Connector 3-4 */}
              <div className="flex-1 mx-4 bg-blue-500 h-1 rounded"></div>

              {/* Step 4: Generate Video */}
              <div className="flex items-center text-sm text-blue-600">
                <span className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full">
                  {generationStatus === 'success' ? '✓' : '4'}
                </span>
                <span className="ml-2 font-medium text-blue-600">Generate Video</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          {/* Status Icon */}
          <div className="mx-auto mb-8">
            {generationStatus === 'preparing' && (
              <div className="w-24 h-24 mx-auto bg-gray-100 rounded-full flex items-center justify-center">
                <Clock className="w-12 h-12 text-gray-400" />
              </div>
            )}

            {generationStatus === 'generating' && (
              <div className="w-24 h-24 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
            )}

            {generationStatus === 'success' && (
              <div className="w-24 h-24 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            )}

            {generationStatus === 'error' && (
              <div className="w-24 h-24 mx-auto bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
            )}
          </div>

          {/* Status Text */}
          {generationStatus === 'preparing' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Preparing Your Video
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                Setting up video generation for "{generationData.story.title}"
              </p>
            </div>
          )}

          {generationStatus === 'generating' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Generating Your Video
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                Creating "{generationData.story.title}" with your custom settings
              </p>

              {/* Progress Info */}
              <div className="bg-white rounded-lg p-6 shadow-sm border max-w-md mx-auto">
                <div className="space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Elapsed Time:</span>
                    <span className="font-medium">{formatTime(elapsedTime)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Estimated Total:</span>
                    <span className="font-medium">{formatTime(estimatedTime)}</span>
                  </div>
                  {jobId && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Job ID:</span>
                      <span className="font-mono text-xs">{jobId}</span>
                    </div>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="mt-6">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-1000"
                      style={{ width: `${Math.min((elapsedTime / estimatedTime) * 100, 95)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {generationStatus === 'success' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Video Generated Successfully!
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                Your video "{generationData.story.title}" has been created and is ready to view.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={handleGoToVideos}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  View My Videos
                </button>
                <button
                  onClick={() => router.push('/create')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Create Another Video
                </button>
              </div>
            </div>
          )}

          {generationStatus === 'error' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Generation Failed
              </h2>
              <p className="text-lg text-gray-600 mb-4">
                We encountered an error while generating your video.
              </p>
              {errorMessage && (
                <p className="text-red-600 mb-8">{errorMessage}</p>
              )}

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={handleTryAgain}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Try Again
                </button>
                <button
                  onClick={() => router.push('/create')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Start Over
                </button>
              </div>
            </div>
          )}

          {/* Generation Details Card */}
          {(generationStatus === 'generating' || generationStatus === 'success') && (
            <div className="mt-12 bg-white rounded-lg p-6 shadow-sm border max-w-2xl mx-auto">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Generation Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Story:</span>
                  <span className="font-medium truncate ml-2">{generationData.story.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Voice:</span>
                  <span className="font-medium">{generationData.voice.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Background:</span>
                  <span className="font-medium">{generationData.backgroundMusic.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Quality:</span>
                  <span className="font-medium">{generationData.video.quality}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
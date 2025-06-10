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
  googleDriveTokens?: {
    access_token: string;
    refresh_token: string;
  };
  uploadSettings?: {
    isAutomated: boolean;
    jobName?: string;
  };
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
      console.log('Title card image data present:', !!data.titleCard?.imageData)

      // Create a new FormData instance to send both JSON and binary data
      const formData = new FormData();
      
      // Convert the video generation data to a blob and append it
      const dataBlob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      formData.append('data', dataBlob);

      // Add upload settings as separate form fields for Python backend compatibility
      formData.append('isAutomated', data.uploadSettings?.isAutomated ? 'true' : 'false')
      if (data.uploadSettings?.jobName) {
        formData.append('jobName', data.uploadSettings.jobName)
      }

      // If we have a title card image, append it
      if (data.titleCard?.imageData) {
        // Convert base64 to blob
        const response = await fetch(data.titleCard.imageData);
        const blob = await response.blob();
        formData.append('titleCardImage', blob, 'title-card.png');
        
        // Remove the image data from the JSON to avoid duplicate sending
        delete data.titleCard.imageData;
      }

      const response = await fetch('/api/video/generate', {
        method: 'POST',
        body: formData
      })

      const result = await response.json()

      if (!response.ok) {
        if (response.status === 409) {
          // Active generation exists
          setErrorMessage(result.details || 'You already have a video being generated. Please wait for it to complete before starting a new one.')
          setGenerationStatus('error')
          setIsGenerating(false)
          localStorage.removeItem('videoGenerationData')
          return
        }
        throw new Error(result.error || 'Failed to start video generation')
      }

      console.log('Video generation started:', result)

      if (result.jobId) {
        setJobId(result.jobId)
        console.log(`🎉 Video job created successfully: ${result.jobId}`)
        
        // Start polling for job status
        await pollJobStatus(result.jobId)
      } else {
        throw new Error('No job ID returned from server')
      }

    } catch (error: any) {
      console.error('Error during video generation:', error)
      setErrorMessage(error.message || 'Failed to generate video')
      setGenerationStatus('error')
      setIsGenerating(false)
      // Clean up localStorage on error too
      localStorage.removeItem('videoGenerationData')
    }
  }

  const pollJobStatus = async (jobId: string) => {
    const pollInterval = 3000 // Poll every 3 seconds
    let timeoutId: NodeJS.Timeout | undefined = undefined

    try {
      while (true) {
        const response = await fetch(`/api/video/status/${jobId}`)
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.details || `Failed to get job status: ${response.status}`)
        }

        // Update progress and status
        if (result.progress !== undefined) {
          setElapsedTime(Math.floor(result.progress))
        }

        // Check job status
        switch (result.status) {
          case 'completed':
            setGenerationStatus('success')
            setIsGenerating(false)
            localStorage.removeItem('videoGenerationData')
            return
          case 'failed':
            throw new Error(result.error || 'Video generation failed')
          case 'queued':
          case 'processing':
          case 'rendering':
            // Continue polling
            await new Promise(resolve => {
              timeoutId = setTimeout(resolve, pollInterval)
            })
            break
          default:
            throw new Error(`Unknown job status: ${result.status}`)
        }
      }
    } catch (error) {
      console.error('Error polling job status:', error)
      setErrorMessage(error instanceof Error ? error.message : 'Failed to get video generation status')
      setGenerationStatus('error')
      setIsGenerating(false)
      localStorage.removeItem('videoGenerationData')
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    }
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
                Video Generation Error
              </h2>
              <p className="text-lg text-red-600 mb-8">
                {errorMessage}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={handleTryAgain}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Try Again
                </button>
                <button
                  onClick={handleGoToVideos}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  View My Videos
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
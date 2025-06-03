// src/app/video/status/[jobId]/page.tsx
'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import {
  CheckCircle,
  Clock,
  AlertCircle,
  Download,
  ArrowLeft,
  RefreshCw,
  Play,
  Share
} from 'lucide-react'

interface VideoJob {
  jobId: string;
  status: 'queued' | 'processing' | 'rendering' | 'completed' | 'failed';
  progress: number;
  createdAt: string;
  updatedAt: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
  estimatedCompletionTime?: string;
  metadata: {
    duration: number;
    format: string;
    quality: string;
    fileSize?: string;
  };
}

export default function VideoStatusPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = use(params); // Unwrap the Promise using React.use()
  const { user, loading } = useAuth()
  const router = useRouter()

  const [job, setJob] = useState<VideoJob | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const fetchJobStatus = async () => {
    if (!jobId) return;

    try {
      setIsRefreshing(true)
      const response = await fetch(`/api/video/status/${jobId}`)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to fetch job status`)
      }

      const data = await response.json()
      setJob(data.job)
      setError(null)
    } catch (err) {
      console.error('Error fetching job status:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch status')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
      return
    }

    if (!jobId) {
      router.push('/create')
      return
    }

    fetchJobStatus()
  }, [jobId, user, loading, router])

  // Auto-refresh every 3 seconds if not completed
  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed') {
      return
    }

    const interval = setInterval(fetchJobStatus, 3000)
    return () => clearInterval(interval)
  }, [job])

  const getStatusIcon = () => {
    if (!job) return <Clock className="w-6 h-6 text-gray-400" />

    switch (job.status) {
      case 'completed':
        return <CheckCircle className="w-6 h-6 text-green-500" />
      case 'failed':
        return <AlertCircle className="w-6 h-6 text-red-500" />
      default:
        return <Clock className="w-6 h-6 text-blue-500" />
    }
  }

  const getStatusColor = () => {
    if (!job) return 'bg-gray-200'

    switch (job.status) {
      case 'completed':
        return 'bg-green-500'
      case 'failed':
        return 'bg-red-500'
      case 'processing':
      case 'rendering':
        return 'bg-blue-500'
      default:
        return 'bg-yellow-500'
    }
  }

  const getStatusMessage = () => {
    if (!job) return 'Loading...'

    switch (job.status) {
      case 'queued':
        return 'Your video is queued for processing'
      case 'processing':
        return 'Processing your story and audio...'
      case 'rendering':
        return 'Rendering your video...'
      case 'completed':
        return 'Your video is ready!'
      case 'failed':
        return 'Video generation failed'
      default:
        return 'Processing...'
    }
  }

  const formatTimeRemaining = () => {
    if (!job?.estimatedCompletionTime) return null

    const now = new Date().getTime()
    const completion = new Date(job.estimatedCompletionTime).getTime()
    const remaining = Math.max(0, completion - now)

    if (remaining <= 0) return null

    const minutes = Math.floor(remaining / (1000 * 60))
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000)

    if (minutes <= 0 && seconds <= 0) return null

    return `${minutes}:${seconds.toString().padStart(2, '0')} remaining`
  }

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading video status...</p>
          <p className="text-gray-400 text-sm mt-2">Job ID: {jobId}</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Error Loading Status</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-gray-400 text-sm mb-6">Job ID: {jobId}</p>
          <div className="space-x-4">
            <button
              onClick={fetchJobStatus}
              disabled={isRefreshing}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg"
            >
              {isRefreshing ? 'Retrying...' : 'Try Again'}
            </button>
            <button
              onClick={() => router.push('/create')}
              className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg"
            >
              Back to Create
            </button>
          </div>
        </div>
      </div>
    )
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
                Video Generation Status
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-500 font-mono">{jobId}</span>
              <button
                onClick={fetchJobStatus}
                disabled={isRefreshing}
                className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-md disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          {/* Header */}
          <div className="px-6 py-8 border-b border-gray-200">
            <div className="flex items-center">
              {getStatusIcon()}
              <div className="ml-4">
                <h2 className="text-2xl font-bold text-gray-900">
                  {getStatusMessage()}
                </h2>
                <p className="text-gray-600 mt-1">
                  Job created: {job ? new Date(job.createdAt).toLocaleString() : 'Loading...'}
                </p>
              </div>
            </div>
          </div>

          {/* Progress Section */}
          {job && (
            <div className="px-6 py-6">
              {/* Progress Bar */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">Progress</span>
                  <span className="text-sm text-gray-500">{job.progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className={`h-3 rounded-full transition-all duration-500 ${getStatusColor()}`}
                    style={{ width: `${job.progress}%` }}
                  ></div>
                </div>
                {formatTimeRemaining() && (
                  <p className="text-xs text-gray-500 mt-1">{formatTimeRemaining()}</p>
                )}
              </div>

              {/* Video Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">{job.metadata.duration}s</div>
                  <div className="text-sm text-gray-600">Duration</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">{job.metadata.quality}</div>
                  <div className="text-sm text-gray-600">Quality</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900 capitalize">{job.metadata.format}</div>
                  <div className="text-sm text-gray-600">Format</div>
                </div>
              </div>

              {/* Completed Video Actions */}
              {job.status === 'completed' && job.videoUrl && (
                <div className="border-t border-gray-200 pt-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">🎉 Your Video is Ready!</h3>

                  {/* Video Preview */}
                  <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-lg p-8 mb-6">
                    <div className="flex items-center justify-center">
                      <div className="text-center">
                        <div className="bg-white/10 rounded-full p-4 mb-4 inline-block">
                          <Play className="w-12 h-12 text-white" />
                        </div>
                        <p className="text-white text-lg font-medium">Video Preview</p>
                        <p className="text-gray-300 text-sm">{job.metadata.fileSize || '15.2 MB'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => window.open(job.videoUrl, '_blank')}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <Download className="w-5 h-5" />
                      Download Video
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(job.videoUrl || '')
                        alert('Video link copied to clipboard!')
                      }}
                      className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <Share className="w-5 h-5" />
                      Share Link
                    </button>
                    <button
                      onClick={() => router.push('/create')}
                      className="flex-1 bg-green-100 hover:bg-green-200 text-green-700 font-medium py-3 px-4 rounded-lg transition-colors"
                    >
                      Create Another
                    </button>
                  </div>
                </div>
              )}

              {/* Failed State */}
              {job.status === 'failed' && (
                <div className="border-t border-gray-200 pt-6">
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-red-800 mb-2">❌ Generation Failed</h3>
                    <p className="text-red-600 mb-4">{job.error || 'An error occurred during video generation.'}</p>
                    <div className="flex gap-3">
                      <button
                        onClick={() => router.push('/create')}
                        className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                      >
                        Try Again
                      </button>
                      <button
                        onClick={fetchJobStatus}
                        className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                      >
                        Refresh Status
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Processing Info */}
              {(job.status === 'queued' || job.status === 'processing' || job.status === 'rendering') && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-center text-blue-800">
                    <div className="flex items-center justify-center mb-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                      <span className="font-medium">Processing your video...</span>
                    </div>
                    <p className="text-sm">This page will automatically update as your video progresses.</p>
                    <p className="text-xs mt-1 text-blue-600">You can safely navigate away and return with this URL.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
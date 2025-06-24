// app/dashboard/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import RouteGuard from '@/components/auth/RouteGuard'
import { Clock, CheckCircle, AlertCircle, Trash2 } from 'lucide-react'
import CreditBalance from '@/components/credits/CreditBalance'

interface VideoJob {
  jobId: string;
  storyTitle: string;
  status: string; // 'queued', 'processing', 'rendering', 'completed', 'failed'
  createdAt: string;
  progress?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  errorMessage?: string;
  metadata?: {
    duration: number;
    format: string;
    quality: string;
    fileSize?: string;
  };
  automatedJobId?: string;
}

export default function DashboardPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [videoJobs, setVideoJobs] = useState<VideoJob[]>([])
  const [isLoadingVideos, setIsLoadingVideos] = useState(true)
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    // Fetch videos from API when user is available
    if (user?.id) {
      fetchUserVideos()
    }
  }, [user?.id])

  const fetchUserVideos = async () => {
    if (!user?.id) return

    try {
      setIsLoadingVideos(true)
      const response = await fetch(`/api/videos?userId=${user.id}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch videos')
      }

      const data = await response.json()
      setVideoJobs(data.videos || [])
    } catch (error) {
      console.error('Error fetching videos:', error)
      // Fallback to localStorage for now
      const storedJobs = localStorage.getItem('videoJobs')
      if (storedJobs) {
        setVideoJobs(JSON.parse(storedJobs))
      }
    } finally {
      setIsLoadingVideos(false)
    }
  }

  const handleDeleteVideo = async (jobId: string) => {
    const confirmDelete = confirm('Are you sure you want to delete this video? This will also make the Reddit post available for reuse.')
    if (confirmDelete && user?.id) {
      try {
        const response = await fetch(`/api/videos?userId=${user.id}&jobId=${jobId}`, {
          method: 'DELETE'
        })

        if (response.ok) {
          // Remove the video from local state
          setVideoJobs(prevJobs => prevJobs.filter(job => job.jobId !== jobId))
        } else {
          alert('Failed to delete video. Please try again.')
        }
      } catch (error) {
        console.error('Error deleting video:', error)
        alert('Failed to delete video. Please try again.')
      }
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'queued':
      case 'processing':
      case 'rendering':
        return <Clock className="w-5 h-5 text-blue-500" />
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-500" />
      default:
        return <Clock className="w-5 h-5 text-gray-500" />
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'queued':
        return 'Queued'
      case 'processing':
        return 'Processing...'
      case 'rendering':
        return 'Rendering...'
      case 'completed':
        return 'Completed'
      case 'failed':
        return 'Failed'
      default:
        return status
    }
  }

  const generatingJobs = videoJobs.filter(job => 
    ['queued', 'processing', 'rendering'].includes(job.status)
  )
  const completedJobs = videoJobs.filter(job => 
    !['queued', 'processing', 'rendering'].includes(job.status)
  )

  const retryJob = async (automatedJobId: string) => {
    setRetryingJobId(automatedJobId)
    await fetch('/api/automated-jobs/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId: automatedJobId, manualTrigger: true })
    })
    setRetryingJobId(null)
    fetchUserVideos()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user) {
    return null // Will redirect in useEffect
  }

  return (
    <RouteGuard>
      <div className="min-h-screen bg-gray-50">
        <nav className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <h1 className="text-xl font-semibold text-gray-900">
                Reddit Video Creator
              </h1>

              <div className="flex items-center space-x-4">
                <CreditBalance 
                  onBuyCredits={() => router.push('/credits')}
                />
                <img
                  className="h-8 w-8 rounded-full"
                  src={user.user_metadata?.avatar_url || '/default-avatar.png'}
                  alt="Profile"
                />
                <span className="text-sm text-gray-700">
                  {user.user_metadata?.full_name || user.email}
                </span>
                <button
                  onClick={() => {
                    console.log('Sign out button clicked')
                    signOut()
                  }}
                  className="text-sm text-gray-500 hover:text-gray-700 font-medium"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </nav>

      <main className="max-w-6xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {/* Welcome Section */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Welcome to your Dashboard!
          </h2>
          <p className="text-gray-600 mb-8">
            Ready to create amazing videos from Reddit stories?
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => router.push('/create')}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors"
            >
              Create New Video
            </button>
            
            <button
              onClick={() => router.push('/dashboard/automated-jobs')}
              className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-6 rounded-lg transition-colors"
            >
              Automated Jobs
            </button>
          </div>
        </div>

        {isLoadingVideos ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading your videos...</p>
          </div>
        ) : (
          <>
            {/* Videos in Progress Section */}
            {generatingJobs.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                  <Clock className="w-5 h-5 mr-2 text-blue-500" />
                  Videos in Progress ({generatingJobs.length})
                </h2>
                <div className="grid gap-4">
                  {generatingJobs.map((job) => (
                    <div key={job.jobId} className="bg-white shadow rounded-lg p-6 border-l-4 border-blue-500">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center mb-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500 mr-2"></div>
                            <h3 className="text-lg font-semibold text-gray-800">{job.storyTitle}</h3>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">Job ID: {job.jobId}</p>
                          <p className="text-sm text-blue-600 font-medium">{getStatusText(job.status)}</p>
                          {job.progress !== undefined && (
                            <p className="text-sm text-gray-500">Progress: {job.progress}%</p>
                          )}
                          <p className="text-sm text-gray-500">Started: {new Date(job.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="flex items-center">
                          <button
                            onClick={() => handleDeleteVideo(job.jobId)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Video"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Videos Section */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-4">
                Recent Videos ({completedJobs.length})
              </h2>
              
              {completedJobs.length === 0 && generatingJobs.length === 0 ? (
                <div className="bg-white shadow rounded-lg p-8 text-center">
                  <p className="text-gray-600 mb-4">No videos yet. Create your first video to get started!</p>
                </div>
              ) : completedJobs.length === 0 ? (
                <div className="bg-white shadow rounded-lg p-6 text-center">
                  <p className="text-gray-600">No completed videos yet.</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {completedJobs.slice(0, 3).map((job) => (
                    <div key={job.jobId} className="bg-white shadow rounded-lg p-6">
                      <div className="flex justify-between items-center">
                        <div className="flex-1">
                          <div className="flex items-center mb-2">
                            {getStatusIcon(job.status)}
                            <h3 className="text-lg font-semibold text-gray-800 ml-2">{job.storyTitle}</h3>
                          </div>
                          <p className="text-sm text-gray-600 mb-1">Job ID: {job.jobId}</p>
                          <p className="text-sm text-gray-600 mb-1">Status: {getStatusText(job.status)}</p>
                          <p className="text-sm text-gray-500">Completed: {new Date(job.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="flex space-x-2">
                          {job.status === 'completed' && (
                            <>
                              <button 
                                onClick={() => window.open(job.videoUrl, '_blank')}
                                className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                              >
                                Download
                              </button>
                              <button className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                                Share
                              </button>
                            </>
                          )}
                          {job.status === 'failed' && (
                            <button
                              onClick={() => job.automatedJobId ? retryJob(job.automatedJobId) : null}
                              className={`bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors ${!job.automatedJobId ? 'opacity-50 cursor-not-allowed' : ''}`}
                              disabled={!job.automatedJobId || retryingJobId === job.automatedJobId}
                              title={!job.automatedJobId ? 'Retry only available for automated jobs' : ''}
                            >
                              {retryingJobId === job.automatedJobId ? 'Retrying...' : 'Retry'}
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteVideo(job.jobId)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Video"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {completedJobs.length > 3 && (
                    <div className="text-center">
                      <button
                        onClick={() => router.push('/videos')}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        View All Videos ({completedJobs.length})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </main>
      </div>
    </RouteGuard>
  )
}
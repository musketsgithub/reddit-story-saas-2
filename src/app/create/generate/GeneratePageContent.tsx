'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { ArrowLeft, CheckCircle, Clock, AlertCircle } from 'lucide-react'
import { realtimeVideoJobManager } from '@/lib/realtimeVideoJobManager'

interface VideoGenerationData {
  story: {
    id: string;
    title: string;
    content: string;
    author?: string;
    subreddit: string;
    story_subreddit: string;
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

interface VideoJob {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  current_stage: string;
  story_title: string;
  video_url?: string;
  error_message?: string;
}

export default function GeneratePageContent() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const jobId = searchParams.get('jobId')

  const [job, setJob] = useState<VideoJob | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (!jobId || !user) {
      if (!jobId && !authLoading) router.push('/create')
      return;
    }
  
    let pollInterval: NodeJS.Timeout;
  
    const setupTracking = async () => {
      // Initial fetch
      try {
        const response = await fetch(`/api/video/status/${jobId}`);
        if (response.ok) {
          const jobData = await response.json();
          setJob({
            job_id: jobData.jobId,
            status: jobData.status,
            progress: jobData.progress || 0,
            current_stage: jobData.current_stage || 'Processing',
            story_title: jobData.story?.title || 'Your video',
            video_url: jobData.video_url,
            error_message: jobData.error_message
          });
          setIsLoading(false);
  
          // Start polling if job is still processing
          if (jobData.status === 'queued' || jobData.status === 'processing') {
            pollInterval = setInterval(async () => {
              try {
                const pollResponse = await fetch(`/api/video/status/${jobId}`);
                if (pollResponse.ok) {
                  const pollData = await pollResponse.json();
                  console.log('🔄 Poll update:', pollData.progress + '%', pollData.current_stage);
                  setJob({
                    job_id: pollData.jobId,
                    status: pollData.status,
                    progress: pollData.progress || 0,
                    current_stage: pollData.current_stage || 'Processing',
                    story_title: pollData.story?.title || 'Your video',
                    video_url: pollData.video_url,
                    error_message: pollData.error_message
                  });
  
                  // Stop polling when complete/failed
                  if (pollData.status === 'completed' || pollData.status === 'failed') {
                    clearInterval(pollInterval);
                  }
                }
              } catch (pollError) {
                console.error('Poll error:', pollError);
              }
            }, 1000); // Poll every 1 second
          }
        }
      } catch (error) {
        setError('Job not found');
        setIsLoading(false);
      }
    };
  
    setupTracking();
  
    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [jobId, user, authLoading, router]);

  // Event handlers
  const handleBack = () => {
    // Prevent going back to customize once generation has started
    if (job?.status && job.status !== 'failed') {
      alert('Cannot go back during video generation. Please wait for completion or view your other videos.');
      return;
    }
    router.push('/create/customize')
  }

  const handleGoToVideos = () => {
    router.push('/videos')
  }

  const handleTryAgain = () => {
    router.push('/create/customize')
  }
  
  // Derived state from the job object
  const generationStatus = job?.status || 'queued'; // 'queued', 'processing', 'completed', 'failed'
  const progress = job?.progress || 0;
  const currentStage = job?.current_stage || (isLoading ? 'Initializing...' : 'Waiting for job to start...');
  const errorMessage = job?.error_message || error;
  const storyTitle = job?.story_title || 'your video';

  // Loading state for auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  // Initial loading state for the job
  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-center p-4">
        <div className="animate-spin rounded-full h-24 w-24 border-b-4 border-blue-500 mb-8"></div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Finding Your Video Job...</h2>
        <p className="text-lg text-gray-600">
          This should only take a moment.
        </p>
        <p className="text-sm text-gray-400 mt-2">
          Job ID: {jobId}
        </p>
      </div>
    );
  }

  // Error state
  if (errorMessage) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 text-center p-4">
        <AlertCircle className="w-24 h-24 text-red-500 mb-8" />
        <h2 className="text-3xl font-bold text-red-900 mb-4">An Error Occurred</h2>
        <p className="text-lg text-red-700 mb-8 max-w-md">
          {errorMessage}
        </p>
        <div className="flex gap-4">
          <button onClick={handleTryAgain} className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
            Create a New Video
          </button>
          <button onClick={handleGoToVideos} className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
            View My Videos
          </button>
        </div>
      </div>
    );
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
                disabled={job?.status && job.status !== 'failed'}
                className={`mr-4 p-2 rounded-md transition-colors ${
                  job?.status && job.status !== 'failed'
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

      {/* Progress Steps */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4">
            <div className="flex items-center">
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">✓</span>
                <span className="ml-2">Choose Subreddit</span>
              </div>
              <div className="flex-1 mx-4 bg-green-500 h-1 rounded"></div>
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">✓</span>
                <span className="ml-2">Select Story</span>
              </div>
              <div className="flex-1 mx-4 bg-green-500 h-1 rounded"></div>
              <div className="flex items-center text-sm text-green-500">
                <span className="flex items-center justify-center w-8 h-8 bg-green-500 text-white rounded-full">✓</span>
                <span className="ml-2">Customize</span>
              </div>
              <div className="flex-1 mx-4 bg-blue-500 h-1 rounded"></div>
              <div className="flex items-center text-sm text-blue-600">
                <span className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full">
                  {generationStatus === 'completed' ? '✓' : '4'}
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
            {(generationStatus === 'queued' || generationStatus === 'processing' && progress < 100) && (
              <div className="w-24 h-24 mx-auto bg-blue-100 rounded-full flex items-center justify-center animate-pulse">
                <Clock className="w-12 h-12 text-blue-400" />
              </div>
            )}
            {generationStatus === 'completed' && (
              <div className="w-24 h-24 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            )}
            {generationStatus === 'failed' && (
              <div className="w-24 h-24 mx-auto bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
            )}
          </div>

          {/* Status Content */}
          {generationStatus === 'completed' ? (
             <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Video Generation Complete!</h2>
              <p className="text-lg text-gray-600 mb-8">
                Your video for &quot;{storyTitle}&quot; is ready.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <a href={job?.video_url || '#'} target="_blank" rel="noopener noreferrer" className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-8 rounded-lg transition-colors inline-block">
                  View Video
                </a>
                <button onClick={handleGoToVideos} className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
                  My Videos
                </button>
              </div>
            </div>
          ) : generationStatus === 'failed' ? (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Video Generation Failed</h2>
              <p className="text-lg text-gray-600 mb-8 max-w-md mx-auto">
                Unfortunately, there was a problem creating your video: {errorMessage}
              </p>
               <div className="flex gap-4 justify-center">
                <button onClick={handleTryAgain} className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
                  Try Again
                </button>
              </div>
            </div>
          ) : (
             <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                {progress === 100 ? 'Finalizing...' : 'Generating Your Video...'}
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                &quot;{storyTitle}&quot; is being processed. You can safely leave this page and come back later.
              </p>

              {/* Progress Bar */}
              <div className="max-w-2xl mx-auto bg-gray-200 rounded-full h-4 overflow-hidden">
                <div 
                  className="bg-blue-500 h-4 rounded-full transition-all duration-500" 
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-sm text-gray-500 mt-3 font-medium">{currentStage} ({progress}%)</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
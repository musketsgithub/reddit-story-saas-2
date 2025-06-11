'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import { Suspense } from 'react';

interface VideoJob {
  jobId: string;
  storyTitle: string;
  status: string;
  createdAt: string;
}

function ResumeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get('jobId');
  
  const [job, setJob] = useState<VideoJob | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  useEffect(() => {
    if (!jobId) {
      router.push('/videos');
      return;
    }

    // Find the job in localStorage
    const storedJobs = localStorage.getItem('videoJobs');
    if (storedJobs) {
      const jobs: VideoJob[] = JSON.parse(storedJobs);
      const foundJob = jobs.find(j => j.jobId === jobId);
      
      if (foundJob) {
        setJob(foundJob);
        if (foundJob.status === 'generating') {
          setIsGenerating(true);
          // Calculate elapsed time since job started
          const startTime = new Date(foundJob.createdAt).getTime();
          const currentTime = new Date().getTime();
          setElapsedTime(Math.floor((currentTime - startTime) / 1000));
        }
      } else {
        router.push('/videos');
      }
    } else {
      router.push('/videos');
    }
  }, [jobId, router]);

  // Timer effect for elapsed time
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGenerating) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleBack = () => {
    router.push('/videos');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!job) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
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
                className="mr-4 p-2 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-xl font-semibold text-gray-900">
                Video Generation Status
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                Job ID: {job.jobId}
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
                  {job.status === 'completed' ? '✓' : '4'}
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
            {job.status === 'generating' && (
              <div className="w-24 h-24 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
            )}

            {job.status === 'completed' && (
              <div className="w-24 h-24 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            )}

            {job.status === 'failed' && (
              <div className="w-24 h-24 mx-auto bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
            )}
          </div>

          {/* Status Content */}
          {job.status === 'generating' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Video Still Generating
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                &quot;{job.storyTitle}&quot; is still being processed
              </p>

              <div className="bg-white rounded-lg p-6 shadow-sm border max-w-md mx-auto">
                <div className="space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Running Time:</span>
                    <span className="font-medium">{formatTime(elapsedTime)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Started:</span>
                    <span className="font-medium">{new Date(job.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-500 h-2 rounded-full animate-pulse" style={{ width: '75%' }}></div>
                  </div>
                  <p className="text-sm text-gray-500 mt-2">Processing... This may take several minutes</p>
                </div>
              </div>
            </div>
          )}

          {job.status === 'completed' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Video Completed!
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                &quot;{job.storyTitle}&quot; has been successfully generated
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
                  Download Video
                </button>
                <button className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
                  Share Video
                </button>
                <button
                  onClick={() => router.push('/create')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Create Another
                </button>
              </div>
            </div>
          )}

          {job.status === 'failed' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Generation Failed
              </h2>
              <p className="text-lg text-gray-600 mb-8">
                &quot;{job.storyTitle}&quot; could not be generated
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors">
                  Try Again
                </button>
                <button
                  onClick={() => router.push('/videos')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-8 rounded-lg transition-colors"
                >
                  Back to Videos
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ResumeGenerationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    }>
      <ResumeContent />
    </Suspense>
  );
} 
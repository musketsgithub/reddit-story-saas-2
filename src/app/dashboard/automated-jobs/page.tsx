'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { 
  Plus, 
  Play, 
  Pause, 
  Trash2, 
  Clock, 
  CheckCircle, 
  XCircle,
  Calendar,
  ArrowRight,
  Coins,
  AlertCircle
} from 'lucide-react'
import CreditBalance from '@/components/credits/CreditBalance'

interface FrequencyDaily {
  type: 'daily'
  dailyTimes: string[]
  timezone?: string
}

interface FrequencyWeekly {
  type: 'weekly'
  weeklyDays: string[]
  weeklyTime: string
  timezone?: string
}

type Frequency = FrequencyDaily | FrequencyWeekly | string

interface AutomatedJob {
  id: string
  name: string
  subreddit: string
  frequency: Frequency
  enabled: boolean
  last_run_at: string | null
  next_run_at: string
  created_at: string
  voice_settings: any
  video_settings: any
  title_card_settings: any
  text_styling_settings: any
  min_upvotes: number
  min_comments: number
  exclude_nsfw: boolean
  story_length_min: number
  story_length_max: number
  job_executions: JobExecution[]
}

interface JobExecution {
  id: string
  status: string
  started_at: string
  completed_at: string | null
  error_message: string | null
  reddit_story_title: string | null
}

export default function AutomatedJobsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [jobs, setJobs] = useState<AutomatedJob[]>([])
  const [loadingJobs, setLoadingJobs] = useState(true)
  const [runningJobs, setRunningJobs] = useState<Set<string>>(new Set())
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null)
  const [userBalance, setUserBalance] = useState<number>(0)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user) {
      fetchJobs()
      fetchUserBalance()
    }
  }, [user])

  const fetchUserBalance = async () => {
    if (!user?.id) return
    
    try {
      const response = await fetch(`/api/credits/balance?userId=${user.id}`)
      if (response.ok) {
        const data = await response.json()
        setUserBalance(data.balance || 0)
      }
    } catch (error) {
      console.error('Error fetching user balance:', error)
    }
  }

  const fetchJobs = async () => {
    if (!user?.id) return
    
    try {
      const response = await fetch(`/api/automated-jobs?userId=${user.id}`)
      if (response.ok) {
        const data = await response.json()
        setJobs(data.jobs || [])
      } else {
        console.error('Failed to fetch jobs:', response.status, response.statusText)
        setJobs([])
      }
    } catch (error) {
      console.error('Error fetching jobs:', error)
      setJobs([])
    } finally {
      setLoadingJobs(false)
    }
  }

  const toggleJobEnabled = async (jobId: string, enabled: boolean) => {
    if (!user?.id) {
      alert('User not authenticated')
      return
    }

    try {
      const response = await fetch(`/api/automated-jobs/${jobId}?userId=${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      })

      if (response.ok) {
        fetchJobs() // Refresh the list
      } else {
        const error = await response.json()
        alert(`Error toggling job: ${error.error}`)
      }
    } catch (error) {
      console.error('Error toggling job:', error)
      alert('Failed to toggle job')
    }
  }

  const deleteJob = async (jobId: string) => {
    if (!confirm('Are you sure you want to delete this automated job?')) {
      return
    }

    if (!user?.id) {
      alert('User not authenticated')
      return
    }

    try {
      const response = await fetch(`/api/automated-jobs/${jobId}?userId=${user.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        alert('Job deleted successfully!')
        fetchJobs() // Refresh the list
      } else {
        const error = await response.json()
        alert(`Error deleting job: ${error.error}`)
      }
    } catch (error) {
      console.error('Error deleting job:', error)
      alert('Failed to delete job')
    }
  }

  const runJobNow = async (jobId: string) => {
    if (!user?.id) {
      alert('User not authenticated')
      return
    }

    // Add job to running set
    setRunningJobs(prev => new Set(prev).add(jobId))

    try {
      const response = await fetch('/api/automated-jobs/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_CRON_SECRET || 'manual-trigger'}`
        },
        body: JSON.stringify({
          jobId: jobId,
          manualTrigger: true
        })
      })

      if (response.ok) {
        const result = await response.json()
        alert(`Job execution started! ${result.message || ''}`)
        fetchJobs() // Refresh to show updated execution status
      } else {
        const error = await response.json()
        alert(`Error running job: ${error.error}`)
      }
    } catch (error) {
      console.error('Error running job:', error)
      alert('Failed to run job')
    } finally {
      // Remove job from running set
      setRunningJobs(prev => {
        const newSet = new Set(prev)
        newSet.delete(jobId)
        return newSet
      })
    }
  }

  const retryJob = async (jobId: string) => {
    setRetryingJobId(jobId)
    await fetch('/api/automated-jobs/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, manualTrigger: true }),
    })
    setRetryingJobId(null)
    fetchJobs()
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-100'
      case 'failed': return 'text-red-600 bg-red-100'
      case 'running': return 'text-blue-600 bg-blue-100'
      case 'skipped': return 'text-yellow-600 bg-yellow-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />
      case 'failed': return <XCircle className="w-4 h-4" />
      case 'running': return <Clock className="w-4 h-4 animate-spin" />
      case 'skipped': return <AlertCircle className="w-4 h-4" />
      default: return <Clock className="w-4 h-4" />
    }
  }

  const formatDate = (dateString: string) => {
    const utcDate = new Date(dateString)
    
    return utcDate.toLocaleString('en-US', { 
      timeZone: 'America/New_York',
      year: 'numeric',
      month: 'numeric', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }
  
  const formatFrequency = (frequency: Frequency): string => {
    if (typeof frequency === 'string') {
      return frequency // Legacy format
    }
    
    if (frequency.type === 'daily') {
      const times = frequency.dailyTimes
        .map(time => {
          const [hour, minute] = time.split(':').map(Number)
          return new Date(0, 0, 0, hour, minute).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })
        })
        .join(', ')
      return `Daily at ${times}`
    }
    
    if (frequency.type === 'weekly') {
      const days = frequency.weeklyDays
        .map(day => day.charAt(0).toUpperCase() + day.slice(1))
        .join(', ')
      
      const [hour, minute] = frequency.weeklyTime.split(':').map(Number)
      const time = new Date(0, 0, 0, hour, minute).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
      
      return `Weekly on ${days} at ${time}`
    }
    
    return 'Custom schedule'
  }

  if (loading || loadingJobs) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Automated Jobs
              </h1>
              <p className="text-gray-600 mt-2">
                Set up automatic video generation from your favorite subreddits
              </p>
            </div>
            <div className="flex items-center gap-4">
              <CreditBalance 
                onBuyCredits={() => router.push('/credits')}
                showDetails={true}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => router.push('/dashboard')}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
                >
                  Back to Dashboard
                </button>
                <button
                  onClick={() => router.push('/dashboard/automated-jobs/create')}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  New Job
                </button>
              </div>
            </div>
          </div>

          {/* Credit Warning for Low Balance */}
          {userBalance < 100 && jobs.some(job => job.enabled) && (
            <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                <div className="text-sm">
                  <h3 className="font-medium text-yellow-900 mb-1">Low Credit Balance</h3>
                  <p className="text-yellow-800">
                    You have {userBalance} credits remaining. Active automated jobs may fail to run when your balance drops below 25 credits.
                    <br />
                    <button 
                      onClick={() => router.push('/credits')}
                      className="text-yellow-900 underline hover:no-underline font-medium"
                    >
                      Buy more credits
                    </button> to keep your jobs running.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Jobs List */}
        {jobs.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Automated Jobs Yet
            </h3>
            <p className="text-gray-600 mb-6">
              Create your first automated job to start generating videos automatically
            </p>
            <button
              onClick={() => router.push('/dashboard/automated-jobs/create')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Create Your First Job
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {jobs.map((job) => (
              <div key={job.id} className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {job.name}
                      </h3>
                      <p className="text-gray-600">
                        r/{job.subreddit} • {formatFrequency(job.frequency)}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      job.enabled 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {job.enabled ? 'Active' : 'Inactive'}
                    </span>
                    
                    {/* Credit Status Badge */}
                    {job.enabled && (
                      <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${
                        userBalance >= 25 
                          ? 'bg-green-100 text-green-700' 
                          : userBalance >= 10
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        <Coins className="w-3 h-3" />
                        {userBalance >= 25 
                          ? 'Credits OK' 
                          : userBalance >= 10
                          ? 'Credits Low'
                          : 'Credits Critical'
                        }
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleJobEnabled(job.id, !job.enabled)}
                      className={`p-2 rounded-lg transition-colors ${
                        job.enabled 
                          ? 'text-orange-600 hover:bg-orange-50' 
                          : 'text-green-600 hover:bg-green-50'
                      }`}
                      title={job.enabled ? 'Pause Job' : 'Resume Job'}
                    >
                      {job.enabled ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                    </button>
                    
                    <button
                      onClick={() => runJobNow(job.id)}
                      disabled={runningJobs.has(job.id)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Run Now"
                    >
                      {runningJobs.has(job.id) ? (
                        <Clock className="w-5 h-5 animate-spin" />
                      ) : (
                        <Play className="w-5 h-5" />
                      )}
                    </button>
                    
                    <button
                      onClick={() => deleteJob(job.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete Job"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Job Details */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 text-sm">
                  <div>
                    <p className="text-gray-500">Last Run</p>
                    <p className="font-medium">
                      {job.last_run_at ? formatDate(job.last_run_at) : 'Never'}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">Next Run</p>
                    <p className="font-medium">
                      {formatDate(job.next_run_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total Executions</p>
                    <p className="font-medium">
                      {job.job_executions.length}
                    </p>
                  </div>
                </div>

                {/* Recent Executions */}
                {job.job_executions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">
                      Recent Executions
                    </h4>
                    <div className="space-y-2">
                      {job.job_executions.slice().reverse().slice(0, 3).map((execution) => (
                        <div key={execution.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${getStatusColor(execution.status)}`}>
                              {getStatusIcon(execution.status)}
                              {execution.status}
                            </span>
                            <span className="text-sm text-gray-600">
                              {execution.reddit_story_title || 'No story title'}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {formatDate(execution.started_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    {job.job_executions.length > 3 && (
                      <button
                        onClick={() => router.push(`/dashboard/automated-jobs/${job.id}`)}
                        className="mt-2 text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
                      >
                        View all executions
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}


      </div>
    </div>
  )
} 
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { VoiceSelector } from '@/components/voice/VoiceSelector'
import { ArrowLeft, ArrowRight, Save, Search, CheckCircle, Music, Video, Mic, Play, Pause, AlertCircle } from 'lucide-react'
import { SubredditCard } from '@/components/reddit/SubredditCard'
import RedditTitleCardCustomizer from '@/components/reddit/RedditTitleCard'
import { AVAILABLE_AUDIO_OPTIONS, AVAILABLE_VIDEO_OPTIONS, AudioOption, VideoOption } from '@/constants/videoOptions'
import CreditBalance from '@/components/credits/CreditBalance'
import InsufficientCreditsModal from '@/components/credits/InsufficientCreditsModal'

interface Voice {
  voice_id: string
  name: string
  category: string
  description: string
  preview_url: string
  provider?: string
}

interface Subreddit {
  display_name: string
  title: string
  description: string
  public_description: string
  subscribers: number | null | undefined
  icon_img: string
  over18: boolean
}



export default function CreateAutomatedJobPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  
  // Form state
  const [currentStep, setCurrentStep] = useState(1)
  const [jobName, setJobName] = useState('')
  // const [subreddit, setSubreddit] = useState('')
  
  // Frequency settings
  const [frequencyType, setFrequencyType] = useState<'daily' | 'weekly'>('daily')
  const [timesPerDay, setTimesPerDay] = useState(1)
  const [dailyTimes, setDailyTimes] = useState(['09:00'])
  const [daysPerWeek, setDaysPerWeek] = useState(3)
  const [selectedWeeklyDays, setSelectedWeeklyDays] = useState<string[]>([])
  const [weeklyTime, setWeeklyTime] = useState('14:00')
  const [timezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  
  const [selectedVoice, setSelectedVoice] = useState<Voice | null>(null)
  
  // Subreddit selection state
  const [searchTerm, setSearchTerm] = useState('')
  const [subreddits, setSubreddits] = useState<Subreddit[]>([])
  const [selectedSubreddit, setSelectedSubreddit] = useState<Subreddit | null>(null)
  const [isLoadingSubreddits, setIsLoadingSubreddits] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  
  // Customization state
  const [selectedAudio, setSelectedAudio] = useState<AudioOption | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<VideoOption | null>(null)
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null)
  const [isPlayingAudioId, setIsPlayingAudioId] = useState<string | null>(null)

  const [musicVolume, setMusicVolume] = useState(30)
  const [activeCustomizeTab, setActiveCustomizeTab] = useState('voice')
  
  // Title card settings
  const [titleCardUsername, setTitleCardUsername] = useState('[Dynamic Author]')
  const [titleCardPostTitle, setTitleCardPostTitle] = useState('[Dynamic Title]')
  const [titleCardUpvotes, setTitleCardUpvotes] = useState('1.2k')
  const [titleCardComments, setTitleCardComments] = useState('234')
  const [titleCardSelectedAwards, setTitleCardSelectedAwards] = useState<number[]>([0, 1, 2])
  const [titleCardCardWidth, setTitleCardCardWidth] = useState(800)
  const [titleCardShowProfilePic, setTitleCardShowProfilePic] = useState(true)
  const [titleCardProfileColor, setTitleCardProfileColor] = useState('#FF4500')
  const [titleCardShowTrophies, setTitleCardShowTrophies] = useState(true)
  
  // Filtering options
  const [minUpvotes, setMinUpvotes] = useState(100)
  const [minComments, setMinComments] = useState(10)
  const [excludeNsfw, setExcludeNsfw] = useState(true)
  const [storyLengthMin, setStoryLengthMin] = useState(100)
  const [storyLengthMax, setStoryLengthMax] = useState(5000)
  
  // Title card settings (basic defaults)
  const [titleCardSettings, setTitleCardSettings] = useState({
    username: '[Dynamic Author]',
    postTitle: '[Dynamic Title]',
    upvotes: '1.2k',
    comments: '234',
    selectedAwards: [0, 1, 2],
    cardWidth: 800,
    showProfilePic: true,
    profileColor: '#FF4500',
    showTrophies: true
  })

  const [creating, setCreating] = useState(false)
  
  // Google Drive integration
  const [googleDriveConnected, setGoogleDriveConnected] = useState(false)
  const [googleDriveConnecting, setGoogleDriveConnecting] = useState(false)

  // Credit system state
  const [showInsufficientCreditsModal, setShowInsufficientCreditsModal] = useState(false)
  const [creditError, setCreditError] = useState<{
    required: number
    current: number
    shortfall: number
  } | null>(null)

  // Load currentStep from localStorage on mount
  useEffect(() => {
    const savedStep = localStorage.getItem('createJobCurrentStep')
    if (savedStep) {
      setCurrentStep(parseInt(savedStep))
    }
  }, [])

  // Save currentStep to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('createJobCurrentStep', currentStep.toString())
  }, [currentStep])

  // Clear localStorage when job is successfully created
  const clearSavedProgress = () => {
    localStorage.removeItem('createJobCurrentStep')
  }

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  // Check Google Drive connection status
  useEffect(() => {
    const checkGoogleDriveStatus = async () => {
      if (!user?.id) return
      
      try {
        const response = await fetch(`/api/auth/google/status?userId=${user.id}`)
        if (response.ok) {
          const data = await response.json()
          setGoogleDriveConnected(data.connected)
        }
      } catch (error) {
        console.error('Error checking Google Drive status:', error)
      }
    }

    checkGoogleDriveStatus()
  }, [user?.id])

  const handleConnectGoogleDrive = async () => {
    if (!user?.id) return
    
    setGoogleDriveConnecting(true)
    try {
      const response = await fetch(`/api/auth/google/connect?userId=${user.id}&redirect=${encodeURIComponent(window.location.href)}`)
      if (response.ok) {
        const data = await response.json()
        // Detect mobile device
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
        if (isMobile) {
          // Redirect the whole page on mobile
          window.location.href = data.authUrl
          return
        }
        // Open OAuth popup on desktop
        const popup = window.open(data.authUrl, 'googleOAuth', 'width=500,height=600')
        // Listen for postMessage from popup
        const handleMessage = (event: MessageEvent) => {
          console.log('Received message from popup:', event.data)
          if (event.data?.type === 'GOOGLE_OAUTH_SUCCESS') {
            console.log('OAuth success message received')
            popup?.close()
            setGoogleDriveConnecting(false)
            // Add a small delay to ensure the database is updated
            setTimeout(() => {
              checkGoogleDriveStatus()
            }, 1000)
            window.removeEventListener('message', handleMessage)
          } else if (event.data?.type === 'GOOGLE_OAUTH_ERROR') {
            console.log('OAuth error message received:', event.data.error)
            popup?.close()
            setGoogleDriveConnecting(false)
            alert(`Failed to connect Google Drive: ${event.data.error}`)
            window.removeEventListener('message', handleMessage)
          }
        }
        window.addEventListener('message', handleMessage)
        // Fallback: Listen for popup closure
        const checkClosed = setInterval(() => {
          if (popup?.closed) {
            console.log('Popup closed, checking status')
            clearInterval(checkClosed)
            setGoogleDriveConnecting(false)
            // Add a small delay to ensure the database is updated
            setTimeout(() => {
              checkGoogleDriveStatus()
            }, 1000)
            window.removeEventListener('message', handleMessage)
          }
        }, 1000)
      } else {
        const errorData = await response.json()
        alert(`Failed to connect Google Drive: ${errorData.error}`)
        setGoogleDriveConnecting(false)
      }
    } catch (error) {
      console.error('Error connecting Google Drive:', error)
      alert('Failed to connect Google Drive. Please try again.')
      setGoogleDriveConnecting(false)
    }
  }

  const checkGoogleDriveStatus = async () => {
    if (!user?.id) return
    
    try {
      console.log('Checking Google Drive status for user:', user.id)
      const response = await fetch(`/api/auth/google/status?userId=${user.id}`)
      if (response.ok) {
        const data = await response.json()
        console.log('Google Drive status response:', data)
        setGoogleDriveConnected(data.connected)
      } else {
        console.error('Status check failed:', response.status, response.statusText)
      }
    } catch (error) {
      console.error('Error checking Google Drive status:', error)
    }
  }

  // Fetch popular subreddits on initial load
  useEffect(() => {
    const fetchPopularSubreddits = async () => {
      try {
        setIsLoadingSubreddits(true)
        const response = await fetch('/api/reddit/subreddits')
        if (!response.ok) throw new Error('Failed to fetch popular subreddits')
        const data = await response.json()
        setSubreddits(data)
      } catch (error) {
        console.error('Error fetching popular subreddits:', error)
        setSubreddits([])
      } finally {
        setIsLoadingSubreddits(false)
      }
    }

    if (searchTerm === '') {
      fetchPopularSubreddits()
    }
  }, [searchTerm])

  // Fetch subreddits based on search term
  useEffect(() => {
    if (searchTerm === '') return

    const searchSubreddits = async () => {
      try {
        setIsSearching(true)
        const response = await fetch(`/api/reddit/subreddits?q=${encodeURIComponent(searchTerm)}`)
        if (!response.ok) throw new Error(`Failed to search subreddits for '${searchTerm}'`)
        const data = await response.json()
        setSubreddits(data)
      } catch (error) {
        console.error('Error searching subreddits:', error)
        setSubreddits([])
      } finally {
        setIsSearching(false)
      }
    }

    const handler = setTimeout(() => {
      searchSubreddits()
    }, 300)

    return () => {
      clearTimeout(handler)
    }
  }, [searchTerm])

  const handleAudioSelect = (audioOption: AudioOption) => {
    setSelectedAudio(audioOption)
  }

  const handlePlayAudioPreview = (audioOption: AudioOption) => {
    // Handle silence option (no URL)
    if (!audioOption.url || audioOption.url === '') {
      alert('No audio preview available for silence option.');
      return;
    }

    if (currentAudio) {
      currentAudio.pause()
    }

    if (isPlayingAudioId === audioOption.id) {
      setIsPlayingAudioId(null)
      setCurrentAudio(null)
      return
    }

    const audio = new Audio(audioOption.url)
    audio.addEventListener('ended', () => {
      setIsPlayingAudioId(null)
      setCurrentAudio(null)
    })

    audio.play()
    setIsPlayingAudioId(audioOption.id)
    setCurrentAudio(audio)
  }

  const handleVideoSelect = (videoOption: VideoOption) => {
    setSelectedVideo(videoOption)
  }

  const handleTitleCardSave = async (titleCardData: any, imageData?: string) => {
    console.log('Saving title card data:', titleCardData)
    if (imageData) {
      console.log('Title card image captured for automated job')
    }
    
    setTitleCardSettings({
      ...titleCardData,
      username: titleCardUsername,
      postTitle: titleCardPostTitle,
      upvotes: titleCardUpvotes,
      comments: titleCardComments,
      selectedAwards: titleCardSelectedAwards,
      cardWidth: titleCardCardWidth,
      showProfilePic: titleCardShowProfilePic,
      profileColor: titleCardProfileColor,
      showTrophies: titleCardShowTrophies
    })
  }

  const handleSubmit = async () => {
    if (!jobName || !selectedSubreddit || !selectedVoice) {
      alert('Please fill in all required fields')
      return
    }

    if (!googleDriveConnected) {
      alert('Google Drive connection is required. Please connect your Google Drive in the Content Filters section.')
      return
    }

    setCreating(true)
    
    try {
      const response = await fetch('/api/automated-jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include', // Include cookies for authentication
        body: JSON.stringify({
          name: jobName,
          subreddit: selectedSubreddit.display_name,
          frequency: {
            type: frequencyType,
            timezone,
            ...(frequencyType === 'daily' 
              ? { timesPerDay, dailyTimes }
              : { daysPerWeek, weeklyDays: selectedWeeklyDays, weeklyTime }
            )
          },
          userId: user?.id,
          voiceSettings: {
            ...selectedVoice,
            speed: 1.0
          },
          videoSettings: {
            backgroundMusic: selectedAudio,
            musicVolume,
            videoBackground: selectedVideo,
            format: 'mp4',
            quality: 'high'
          },
          titleCardSettings: {
            username: titleCardUsername,
            postTitle: titleCardPostTitle,
            upvotes: titleCardUpvotes,
            comments: titleCardComments,
            selectedAwards: titleCardSelectedAwards,
            cardWidth: titleCardCardWidth,
            showProfilePic: titleCardShowProfilePic,
            profileColor: titleCardProfileColor,
            showTrophies: titleCardShowTrophies
          },
          textStylingSettings: {},
          minUpvotes,
          minComments,
          excludeNsfw,
          storyLengthMin,
          storyLengthMax
        })
      })

      if (response.ok) {
        clearSavedProgress() // Clear saved step progress
        router.push('/dashboard/automated-jobs')
      } else {
        const error = await response.json()
        
        if (response.status === 402 && error.error?.includes('Insufficient credits')) {
          // Handle insufficient credits error
          const details = error.details || {}
          setCreditError({
            required: details.required || 100,
            current: details.current || 0,
            shortfall: details.shortfall || 100
          })
          setShowInsufficientCreditsModal(true)
        } else {
          alert(`Error creating job: ${error.error}`)
        }
      }
    } catch (error) {
      console.error('Error creating job:', error)
      alert('Failed to create job')
    } finally {
      setCreating(false)
    }
  }

  const steps = [
    { id: 1, title: 'Basic Settings', description: 'Job name, subreddit, and frequency' },
    { id: 2, title: 'Content Filters', description: 'Story selection criteria' },
    { id: 3, title: 'Customize', description: 'Voice, audio, video, and title card' },
    { id: 4, title: 'Review & Create', description: 'Confirm your settings' }
  ]

  // Calculate completion status for customization tabs
  const customizeTabsCompletion = {
    voice: selectedVoice !== null,
    audio: selectedAudio !== null,
    video: selectedVideo !== null,
    titleCard: titleCardUsername.trim().length > 0
  }

  // Calculate overall completion status
  const frequencyComplete = frequencyType === 'daily' ? 
    (dailyTimes.length > 0 && dailyTimes.every(time => time.length > 0)) :
    (selectedWeeklyDays.length === daysPerWeek && weeklyTime.length > 0)
  const basicComplete = jobName.trim().length > 0 && selectedSubreddit !== null && frequencyComplete
  const customizeComplete = Object.values(customizeTabsCompletion).every(status => status)
  
  const stepCompletion = {
    basic: basicComplete,
    filters: true, // Filters are optional, so always considered complete
    customize: customizeComplete,
    review: basicComplete && customizeComplete // Can only be complete if basic and customize are done
  }

  // Get incomplete customization tabs for error messaging
  const incompleteCustomizeTabs = Object.entries(customizeTabsCompletion)
    .filter(([_, isComplete]) => !isComplete)
    .map(([tab, _]) => {
      switch(tab) {
        case 'voice': return 'Voice';
        case 'audio': return 'Background Music';
        case 'video': return 'Video Background';
        case 'titleCard': return 'Title Card';
        default: return tab;
      }
    })

  // Using shared constants with normal video creation
  const availableAudioOptions = AVAILABLE_AUDIO_OPTIONS
  const availableVideoOptions = AVAILABLE_VIDEO_OPTIONS

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Create Automated Job
              </h1>
              <p className="text-gray-600 mt-2">
                Set up automatic video generation from Reddit stories
              </p>
            </div>
            <CreditBalance 
              onBuyCredits={() => router.push('/credits')}
              showDetails={true}
            />
          </div>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                  currentStep >= step.id 
                    ? 'bg-blue-600 border-blue-600 text-white' 
                    : 'border-gray-300 text-gray-500'
                }`}>
                  {step.id}
                </div>
                <div className="ml-3 hidden sm:block">
                  <p className={`text-sm font-medium ${
                    currentStep >= step.id ? 'text-blue-600' : 'text-gray-500'
                  }`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-gray-500">{step.description}</p>
                </div>
                {index < steps.length - 1 && (
                  <div className={`hidden sm:block w-16 h-0.5 ml-4 ${
                    currentStep > step.id ? 'bg-blue-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <div className="bg-white rounded-lg shadow-sm border p-6">
          {currentStep === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Basic Settings</h2>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Job Name
                </label>
                <input
                  type="text"
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  placeholder="e.g., Daily AskReddit Stories"
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Subreddit
                </label>
                
                {/* Search Bar */}
                <div className="mb-4 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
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

                {/* Selected Subreddit Display */}
                {selectedSubreddit && (
                  <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-sm font-medium text-blue-900">
                      Selected: r/{selectedSubreddit.display_name}
                    </p>
                    <p className="text-xs text-blue-700 mt-1">
                      {selectedSubreddit.public_description || selectedSubreddit.description}
                    </p>
                  </div>
                )}

                {/* Subreddit Grid */}
                {isLoadingSubreddits ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                    <p className="text-gray-600 mt-2 text-sm">Loading subreddits...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                    {subreddits.map((sub) => (
                      <SubredditCard
                        key={sub.display_name}
                        subreddit={sub}
                        isSelected={selectedSubreddit?.display_name === sub.display_name}
                        onSelect={() => setSelectedSubreddit(sub)}
                      />
                    ))}
                  </div>
                )}

                {subreddits.length === 0 && !isLoadingSubreddits && (
                  <div className="text-center py-8 text-gray-500">
                    <p>No subreddits found. Try a different search term.</p>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Posting Schedule
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setFrequencyType('daily')}
                      className={`p-4 border-2 rounded-lg text-left ${
                        frequencyType === 'daily' 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="font-medium">Daily</div>
                      <div className="text-sm text-gray-500">Post every day</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFrequencyType('weekly')}
                      className={`p-4 border-2 rounded-lg text-left ${
                        frequencyType === 'weekly' 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="font-medium">Weekly</div>
                      <div className="text-sm text-gray-500">Post on specific days</div>
                    </button>
                  </div>
                </div>

                {/* Daily Settings */}
                {frequencyType === 'daily' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Times per day: {timesPerDay}
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="5"
                        value={timesPerDay}
                        onChange={(e) => {
                          const newCount = parseInt(e.target.value)
                          setTimesPerDay(newCount)
                          // Adjust times array
                          const newTimes = ['09:00', '12:00', '15:00', '18:00', '21:00'].slice(0, newCount)
                          setDailyTimes(newTimes)
                        }}
                        className="w-full h-2 bg-gray-200 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>1 time</span>
                        <span>3 times</span>
                        <span>5 times</span>
                      </div>
                    </div>

                    {/* Time Pickers */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Posting Times
                      </label>
                      <div className="grid gap-2">
                        {dailyTimes.map((time, index) => (
                          <input
                            key={index}
                            type="time"
                            value={time}
                            onChange={(e) => {
                              const newTimes = [...dailyTimes]
                              newTimes[index] = e.target.value
                              setDailyTimes(newTimes)
                            }}
                            className="w-full p-2 border border-gray-300 rounded-lg"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Weekly Settings */}
                {frequencyType === 'weekly' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Days per week: {daysPerWeek}
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="7"
                        value={daysPerWeek}
                        onChange={(e) => {
                          const newCount = parseInt(e.target.value)
                          setDaysPerWeek(newCount)
                          // Reset selected days if count changed
                          if (selectedWeeklyDays.length > newCount) {
                            setSelectedWeeklyDays(selectedWeeklyDays.slice(0, newCount))
                          }
                        }}
                        className="w-full h-2 bg-gray-200 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>1 day</span>
                        <span>7 days</span>
                      </div>
                    </div>

                    {/* Day Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select {daysPerWeek} day{daysPerWeek > 1 ? 's' : ''}
                      </label>
                      <div className="grid grid-cols-7 gap-2">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => {
                          const dayValue = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'][index]
                          const isSelected = selectedWeeklyDays.includes(dayValue)
                          
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedWeeklyDays(selectedWeeklyDays.filter(d => d !== dayValue))
                                } else if (selectedWeeklyDays.length < daysPerWeek) {
                                  setSelectedWeeklyDays([...selectedWeeklyDays, dayValue])
                                }
                              }}
                              disabled={!isSelected && selectedWeeklyDays.length >= daysPerWeek}
                              className={`p-2 text-sm rounded-lg border-2 ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                                  : selectedWeeklyDays.length >= daysPerWeek
                                  ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                            >
                              {day}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Time Picker */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Posting Time
                      </label>
                      <input
                        type="time"
                        value={weeklyTime}
                        onChange={(e) => setWeeklyTime(e.target.value)}
                        className="w-full p-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {/* Timezone Display */}
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Timezone:</span> {timezone}
                </div>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Content Filters</h2>
              <p className="text-gray-600">
                Set criteria for which stories should be selected for video generation
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Minimum Upvotes
                  </label>
                  <input
                    type="number"
                    value={minUpvotes}
                    onChange={(e) => setMinUpvotes(parseInt(e.target.value) || 0)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Minimum Comments
                  </label>
                  <input
                    type="number"
                    value={minComments}
                    onChange={(e) => setMinComments(parseInt(e.target.value) || 0)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Min Story Length (characters)
                  </label>
                  <input
                    type="number"
                    value={storyLengthMin}
                    onChange={(e) => setStoryLengthMin(parseInt(e.target.value) || 0)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Story Length (characters)
                  </label>
                  <input
                    type="number"
                    value={storyLengthMax}
                    onChange={(e) => setStoryLengthMax(parseInt(e.target.value) || 0)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={excludeNsfw}
                    onChange={(e) => setExcludeNsfw(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    Exclude NSFW content
                  </span>
                </label>
              </div>
              
              {/* Google Drive Integration */}
              <div className="col-span-2 border-t pt-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Google Drive Storage (Required)</h3>
                <p className="text-sm text-gray-600 mb-4">
                  <strong>Videos are stored in your Google Drive.</strong> Connect your Google Drive account to continue.
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                  <p className="text-sm text-blue-800">
                    💡 <strong>Benefits:</strong> Your storage, unlimited videos, easy sharing, zero bandwidth costs
                  </p>
                </div>
                
                {googleDriveConnected ? (
                  <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="font-medium text-green-900">Google Drive Connected</p>
                      <p className="text-sm text-green-700">Your videos will be stored in your Google Drive</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      onClick={handleConnectGoogleDrive}
                      disabled={googleDriveConnecting}
                      className="flex items-center gap-3 w-full p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors disabled:opacity-50"
                    >
                      {googleDriveConnecting ? (
                        <>
                          <div className="w-5 h-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                          <span className="font-medium">Connecting to Google Drive...</span>
                        </>
                      ) : (
                        <>
                          <div className="w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center">
                            <span className="text-sm">📁</span>
                          </div>
                          <div className="text-left">
                            <p className="font-medium text-gray-900">Connect Google Drive</p>
                            <p className="text-sm text-gray-600">Allow access to store your videos</p>
                          </div>
                        </>
                      )}
                    </button>
                    <p className="text-xs text-gray-500">
                      You'll be redirected to Google to grant permission. We only request access to create and manage files.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Customize Your Videos</h2>
              <p className="text-gray-600">
                Set up the voice, music, video background, and title card for your automated videos
              </p>

              {/* Customization Tabs */}
              <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                  <button
                    onClick={() => setActiveCustomizeTab('voice')}
                    className={`${activeCustomizeTab === 'voice'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                  >
                    <Mic className="w-4 h-4" />
                    Voice
                    {customizeTabsCompletion.voice ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
                    )}
                  </button>
                  <button
                    onClick={() => setActiveCustomizeTab('audio')}
                    className={`${activeCustomizeTab === 'audio'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                  >
                    <Music className="w-4 h-4" />
                    Background Music
                    {customizeTabsCompletion.audio ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
                    )}
                  </button>
                  <button
                    onClick={() => setActiveCustomizeTab('video')}
                    className={`${activeCustomizeTab === 'video'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                  >
                    <Video className="w-4 h-4" />
                    Video Background
                    {customizeTabsCompletion.video ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
                    )}
                  </button>
                  <button
                    onClick={() => setActiveCustomizeTab('titleCard')}
                    className={`${activeCustomizeTab === 'titleCard'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                  >
                    Title Card
                    {customizeTabsCompletion.titleCard ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
                    )}
                  </button>
                </nav>
              </div>

              {/* Tab Content */}
              <div className="mt-6">
                {activeCustomizeTab === 'voice' && (
                  <div className="space-y-6">
                    <VoiceSelector
                      onVoiceSelect={setSelectedVoice}
                      selectedVoice={selectedVoice}
                    />
                    

                  </div>
                )}

                {activeCustomizeTab === 'audio' && (
                  <div className="space-y-6">
                    <h3 className="text-lg font-medium">Background Music</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {availableAudioOptions.map((audio) => (
                        <div
                          key={audio.id}
                          className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                            selectedAudio?.id === audio.id
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          onClick={() => handleAudioSelect(audio)}
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium">{audio.name}</h4>
                            {audio.url === '' ? (
                              <span className="text-gray-400 text-sm">🔇</span>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handlePlayAudioPreview(audio)
                                }}
                                className="p-2 rounded-full hover:bg-gray-100"
                              >
                                {isPlayingAudioId === audio.id ? (
                                  <Pause className="h-5 w-5" />
                                ) : (
                                  <Play className="h-5 w-5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {selectedAudio && (
                      <div className="border-t pt-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Music Volume: {musicVolume}%
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={musicVolume}
                          onChange={(e) => setMusicVolume(parseInt(e.target.value))}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeCustomizeTab === 'video' && (
                  <div className="space-y-6">
                    <h3 className="text-lg font-medium">Video Background</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {availableVideoOptions.map((video) => (
                        <div
                          key={video.id}
                          className={`border-2 rounded-lg overflow-hidden cursor-pointer transition-all ${
                            selectedVideo?.id === video.id
                              ? 'border-blue-500 ring-2 ring-blue-200'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          onClick={() => handleVideoSelect(video)}
                        >
                          <div className="aspect-video bg-gray-100 flex items-center justify-center">
                            <span className="text-gray-500">{video.name}</span>
                          </div>
                          <div className="p-4">
                            <h4 className="font-medium">{video.name}</h4>
                            <p className="text-sm text-gray-500">{video.dimensions} • {video.aspectRatio}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeCustomizeTab === 'titleCard' && (
                  <RedditTitleCardCustomizer
                    username={titleCardUsername}
                    setUsername={setTitleCardUsername}
                    postTitle={titleCardPostTitle}
                    setPostTitle={setTitleCardPostTitle}
                    upvotes={titleCardUpvotes}
                    setUpvotes={setTitleCardUpvotes}
                    comments={titleCardComments}
                    setComments={setTitleCardComments}
                    cardWidth={titleCardCardWidth}
                    setCardWidth={setTitleCardCardWidth}
                    showProfilePic={titleCardShowProfilePic}
                    setShowProfilePic={setTitleCardShowProfilePic}
                    profileColor={titleCardProfileColor}
                    setProfileColor={setTitleCardProfileColor}
                    showTrophies={titleCardShowTrophies}
                    setShowTrophies={setTitleCardShowTrophies}
                    onSave={handleTitleCardSave}
                    onImageCapture={(imageData) => handleTitleCardSave(
                      {
                        username: titleCardUsername,
                        postTitle: titleCardPostTitle,
                        upvotes: titleCardUpvotes,
                        comments: titleCardComments,
                        cardWidth: titleCardCardWidth,
                        showProfilePic: titleCardShowProfilePic,
                        profileColor: titleCardProfileColor,
                        showTrophies: titleCardShowTrophies
                      },
                      imageData
                    )}
                  />
                )}
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Review & Create</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-medium text-gray-900">Job Settings</h3>
                    <p className="text-sm text-gray-600">Name: {jobName}</p>
                    <p className="text-sm text-gray-600">Subreddit: r/{selectedSubreddit?.display_name}</p>
                    <p className="text-sm text-gray-600">
                      Frequency: {frequencyType === 'daily' 
                        ? `${timesPerDay} time${timesPerDay > 1 ? 's' : ''} per day`
                        : `${daysPerWeek} day${daysPerWeek > 1 ? 's' : ''} per week`
                      }
                    </p>
                  </div>

                  <div>
                    <h3 className="font-medium text-gray-900">Content Filters</h3>
                    <p className="text-sm text-gray-600">Min Upvotes: {minUpvotes}</p>
                    <p className="text-sm text-gray-600">Min Comments: {minComments}</p>
                    <p className="text-sm text-gray-600">
                      Story Length: {storyLengthMin}-{storyLengthMax} characters
                    </p>
                    <p className="text-sm text-gray-600">
                      Exclude NSFW: {excludeNsfw ? 'Yes' : 'No'}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Selected Voice</h3>
                  {selectedVoice ? (
                    <div className="p-3 border rounded-lg">
                      <p className="font-medium">{selectedVoice.name}</p>
                      <p className="text-sm text-gray-600">{selectedVoice.description}</p>
                      <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${
                        selectedVoice.provider === 'openai'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}>
                        {selectedVoice.provider === 'openai' ? 'OpenAI' : 'ElevenLabs'}
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">No voice selected</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            <button
              onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>

            {currentStep < 4 ? (
              <div className="flex flex-col items-end">
                {/* Show warning if current step is incomplete */}
                {((currentStep === 1 && !stepCompletion.basic) || 
                  (currentStep === 3 && !stepCompletion.customize)) && (
                  <p className="text-sm text-red-600 mb-2">
                    ⚠️ Complete this step to continue
                    {currentStep === 3 && incompleteCustomizeTabs.length > 0 && (
                      <span className="block text-xs text-gray-500">
                        Missing: {incompleteCustomizeTabs.join(', ')}
                      </span>
                    )}
                  </p>
                )}
                
                <button
                  onClick={() => {
                    // Check if current step is complete before proceeding
                    if (currentStep === 1 && !stepCompletion.basic) {
                      alert('Please complete all required fields:\n\n• Job Name\n• Subreddit Selection\n• Frequency');
                      return;
                    }
                    if (currentStep === 3 && !stepCompletion.customize) {
                      alert(`Please complete all customization sections:\n\n${incompleteCustomizeTabs.join('\n')}`);
                      return;
                    }
                    setCurrentStep(Math.min(4, currentStep + 1));
                  }}
                  disabled={(currentStep === 1 && !stepCompletion.basic) || 
                           (currentStep === 3 && !stepCompletion.customize)}
                  className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors ${
                    (currentStep === 1 && !stepCompletion.basic) || 
                    (currentStep === 3 && !stepCompletion.customize)
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {((currentStep === 1 && !stepCompletion.basic) || 
                    (currentStep === 3 && !stepCompletion.customize)) 
                    ? 'Complete This Step' 
                    : 'Next'
                  }
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={creating || !stepCompletion.basic || !stepCompletion.customize}
                className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title={(!stepCompletion.basic || !stepCompletion.customize) ? 'Complete all required steps to create job' : ''}
              >
                {creating ? (
                  <>
                    <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Create Job
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Credit Requirements Info */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="text-sm">
              <h3 className="font-medium text-blue-900 mb-1">Credit Requirements</h3>
              <p className="text-blue-800">
                Automated jobs require a minimum of <strong>100 credits</strong> to start. 
                Each video costs approximately <strong>20-30 credits</strong> depending on story length.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Insufficient Credits Modal */}
      {creditError && (
        <InsufficientCreditsModal
          isOpen={showInsufficientCreditsModal}
          onClose={() => {
            setShowInsufficientCreditsModal(false);
            setCreditError(null);
          }}
          required={creditError.required}
          current={creditError.current}
          shortfall={creditError.shortfall}
        />
      )}
    </div>
  )
} 
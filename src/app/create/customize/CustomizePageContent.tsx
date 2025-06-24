'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { VoiceSelector } from '@/components/voice/VoiceSelector'
import { ArrowLeft, Play, Pause, CheckCircle, Coins, AlertCircle } from 'lucide-react'
import RedditTitleCardCustomizer from '@/components/reddit/RedditTitleCard'
import { AVAILABLE_AUDIO_OPTIONS, AVAILABLE_VIDEO_OPTIONS } from '@/constants/videoOptions'
import { realtimeVideoJobManager } from '@/lib/realtimeVideoJobManager'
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

interface Story {
  id: string
  title: string
  content: string
  author?: string;
  score?: number;
  created_utc?: number;
}

interface AudioOption {
  id: string;
  name: string;
  url: string;
}

interface VideoOption {
  id: string;
  name: string;
  image: string;
  aspectRatio: string;
  dimensions: string;
}

export default function CustomizePageContent() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const storyId = searchParams.get('story')
  const subreddit = searchParams.get('subreddit')
  const [selectedVoice, setSelectedVoice] = useState<Voice | null>(null)
  const [selectedStory, setSelectedStory] = useState<Story | null>(null)
  const [editedStoryTitle, setEditedStoryTitle] = useState('')
  const [editedStoryContent, setEditedStoryContent] = useState('')
  const [activeTab, setActiveTab] = useState('storyEditor')
  const [isStoryLoading, setIsStoryLoading] = useState(true);
  const [selectedAudio, setSelectedAudio] = useState<AudioOption | null>(null);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlayingAudioId, setIsPlayingAudioId] = useState<string | null>(null);

  // Add state for current step in progress bar
  const [currentStep] = useState(3);

  // Title Card state
  const [titleCardUsername, setTitleCardUsername] = useState('Set Account Name');
  const [titleCardPostTitle, setTitleCardPostTitle] = useState('');
  const [titleCardUpvotes, setTitleCardUpvotes] = useState('249');
  const [titleCardComments, setTitleCardComments] = useState('57');
  const [titleCardCardWidth, setTitleCardCardWidth] = useState(800);
  const [titleCardShowProfilePic, setTitleCardShowProfilePic] = useState(true);
  const [titleCardProfileColor, setTitleCardProfileColor] = useState('#FF4500');
  const [titleCardShowTrophies, setTitleCardShowTrophies] = useState(true);

  // Video state
  const [selectedVideo, setSelectedVideo] = useState<VideoOption | null>(null);

  // New state variables for video generation and component settings
  const [musicVolume] = useState(30);
  const [estimatedDuration] = useState(60);

  // Google Drive integration
  const [googleDriveConnected, setGoogleDriveConnected] = useState(false)
  const [googleDriveConnecting, setGoogleDriveConnecting] = useState(false)
  const [googleDriveTokens, setGoogleDriveTokens] = useState<any>(null)
  const [isDriveLoading, setIsDriveLoading] = useState(true)
  const [jobAlreadyExists, setJobAlreadyExists] = useState(false)
  const [existingJobId, setExistingJobId] = useState<string | null>(null)
  
  // Credit system state
  const [creditCost, setCreditCost] = useState<number>(0)
  const [creditCalculating, setCreditCalculating] = useState(false)
  const [showInsufficientCreditsModal, setShowInsufficientCreditsModal] = useState(false)
  const [creditError, setCreditError] = useState<{
    required: number
    current: number
    shortfall: number
  } | null>(null)

  // Calculate completion status for each tab
  const completionStatus = {
    storyEditor: editedStoryTitle.trim().length > 0 && editedStoryContent.trim().length > 0,
    voiceSelection: selectedVoice !== null,
    audioSelection: selectedAudio !== null,
    videoSelection: selectedVideo !== null,
    titleCard: titleCardUsername.trim().length > 0 && titleCardPostTitle.trim().length > 0,
    googleDrive: googleDriveConnected, // Google Drive is now REQUIRED
  };

  // Check if all required tabs are complete
  const allTabsComplete = Object.values(completionStatus).every(status => status);

  // Get incomplete tabs for error messaging
  const incompleteTabs = Object.entries(completionStatus)
    .filter(([, isComplete]) => !isComplete)
    .map(([tab]) => {
      switch(tab) {
        case 'storyEditor': return 'Story Editor';
        case 'voiceSelection': return 'Voice Selection';
        case 'audioSelection': return 'Background Music';
        case 'videoSelection': return 'Video Background';
        case 'titleCard': return 'Title Card';
        case 'googleDrive': return 'Google Drive';
        default: return tab;
      }
    });

  const checkGoogleDriveStatus = useCallback(async () => {
    if (!user?.id) return; // Don't run if user is not loaded
    try {
      const response = await fetch(`/api/auth/google/status?userId=${user.id}`);
      const data = await response.json();
      setGoogleDriveConnected(data.connected);
      if (data.connected) {
          setGoogleDriveTokens(data.tokens);
      }
    } catch (error) {
      console.error('Error checking Google Drive status:', error);
      setGoogleDriveConnected(false);
    }
  }, [user?.id, setGoogleDriveConnected, setGoogleDriveTokens]);

  // Function to check if a job already exists for this story
  const checkExistingJob = useCallback(async () => {
    if (!user || !storyId) return;
    
    try {
      const response = await fetch(`/api/videos/check-existing?storyId=${storyId}&userId=${user.id}`);
      if (response.ok) {
        const result = await response.json();
        if (result.hasExistingJob) {
          setJobAlreadyExists(true);
          setExistingJobId(result.jobId);
        }
      }
    } catch (error) {
      console.log('Error checking existing job:', error);
      // Fail silently to avoid blocking users
    }
  }, [user, storyId]);

  // Calculate credit cost when story content changes
  const calculateCreditCost = useCallback(async () => {
    if (!editedStoryTitle.trim() && !editedStoryContent.trim()) {
      setCreditCost(0);
      return;
    }

    setCreditCalculating(true);
    try {
      const response = await fetch('/api/credits/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editedStoryTitle,
          content: editedStoryContent
        })
      });

      if (response.ok) {
        const data = await response.json();
        setCreditCost(data.creditCost);
      }
    } catch (error) {
      console.error('Error calculating credit cost:', error);
    } finally {
      setCreditCalculating(false);
    }
  }, [editedStoryTitle, editedStoryContent]);

  // Recalculate cost when story content changes
  useEffect(() => {
    const timeoutId = setTimeout(calculateCreditCost, 500); // Debounce
    return () => clearTimeout(timeoutId);
  }, [calculateCreditCost]);

  // Load saved voice selection from localStorage
  useEffect(() => {
    const savedVoice = localStorage.getItem('selectedVoice')
    if (savedVoice) {
      setSelectedVoice(JSON.parse(savedVoice))
    }
  }, [])

  // Save voice selection to localStorage when it changes
  useEffect(() => {
    if (selectedVoice) {
      localStorage.setItem('selectedVoice', JSON.stringify(selectedVoice))
    } else {
      localStorage.removeItem('selectedVoice')
    }
  }, [selectedVoice])

  // Load saved audio selection from localStorage
  useEffect(() => {
    const savedAudio = localStorage.getItem('selectedAudio')
    if (savedAudio) {
      setSelectedAudio(JSON.parse(savedAudio))
    }
  }, [])

  // Save audio selection to localStorage when it changes
  useEffect(() => {
    if (selectedAudio) {
      localStorage.setItem('selectedAudio', JSON.stringify(selectedAudio))
    } else {
      localStorage.removeItem('selectedAudio')
    }
  }, [selectedAudio])

  // Load and set selected story from localStorage or fetch from API
  useEffect(() => {
    const fetchStory = async (id: string, subredditName: string) => {
        setIsStoryLoading(true);
        try {
            const response = await fetch(`/api/reddit/story?storyId=${id}&subreddit=${subredditName}`);
            if (!response.ok) throw new Error('Failed to fetch story details');
            const storyData: Story = await response.json();
            setSelectedStory(storyData);
            setEditedStoryTitle(storyData.title);
            setEditedStoryContent(storyData.content);
            setTitleCardPostTitle(storyData.title);
            localStorage.setItem('selectedStory', JSON.stringify({ ...storyData, subreddit: subredditName }));
        } catch (error) {
            console.error('Error fetching story details:', error);
            router.push('/create');
        } finally {
            setIsStoryLoading(false);
        }
    };

    if (!storyId || !subreddit) {
      router.push('/create');
      return;
    }

    const savedStory = localStorage.getItem('selectedStory')
    if (savedStory) {
      const parsedStory: Story = JSON.parse(savedStory)
      if (parsedStory.id === storyId) {
        setSelectedStory(parsedStory);
        setEditedStoryTitle(parsedStory.title);
        setEditedStoryContent(parsedStory.content);
        setTitleCardPostTitle(parsedStory.title);
        setIsStoryLoading(false);
      } else {
        localStorage.removeItem('selectedStory');
        fetchStory(storyId, subreddit);
      }
    } else {
       fetchStory(storyId, subreddit);
    }

  }, [storyId, subreddit, router])

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    } else if (user) {
      // Once user is available, check their drive status and existing jobs
      checkGoogleDriveStatus();
      checkExistingJob();
    }
  }, [user, loading, router, checkGoogleDriveStatus, checkExistingJob])

  // Automatically switch to the title card tab when other sections are complete
  useEffect(() => {
    const mainSettingsDone = 
      completionStatus.storyEditor &&
      completionStatus.voiceSelection &&
      completionStatus.audioSelection &&
      completionStatus.videoSelection;

    // If the main settings are complete and we aren't already on the title card tab,
    // and the title card itself isn't finished, switch to it automatically.
    if (mainSettingsDone && activeTab !== 'titleCard' && !completionStatus.titleCard) {
      setActiveTab('titleCard');
    }
  }, [
    completionStatus.storyEditor,
    completionStatus.voiceSelection,
    completionStatus.audioSelection,
    completionStatus.videoSelection,
    completionStatus.titleCard,
    activeTab
  ]);

  const handleConnectGoogleDrive = async () => {
    if (!user?.id) {
      alert("You must be logged in to connect to Google Drive.");
      return;
    }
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

  // Stop audio when component unmounts or when a new audio is played
  useEffect(() => {
    return () => {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.remove();
      }
    };
  }, [currentAudio]);

  if (loading || isStoryLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user || !storyId || !subreddit || !selectedStory) {
      return null;
  }

  // If a job already exists for this story, redirect to that job's page
  if (jobAlreadyExists && existingJobId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg p-6 text-center">
          <div className="mb-4">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
              <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.962-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Video Already Generated
          </h3>
          <p className="text-sm text-gray-500 mb-4">
            A video has already been created for this story. You can view its status or start with a different story.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => router.push(`/create/generate?jobId=${existingJobId}`)}
              className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              View Video Status
            </button>
            <button
              onClick={() => router.push(`/create/stories?subreddit=${subreddit}`)}
              className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Choose Different Story
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleVoiceSelect = (voice: Voice) => {
    setSelectedVoice(voice)
  }

  const handleAudioSelect = (audioOption: AudioOption) => {
      setSelectedAudio(audioOption);
      if (currentAudio) {
          currentAudio.pause();
          setCurrentAudio(null);
          setIsPlayingAudioId(null);
      }
  };

  const handlePlayAudioPreview = (audioOption: AudioOption) => {
      // Handle silence option (no URL)
      if (!audioOption.url || audioOption.url === '') {
          alert('No audio preview available for silence option.');
          return;
      }

      if (currentAudio && isPlayingAudioId === audioOption.id) {
          currentAudio.pause();
          setIsPlayingAudioId(null);
      } else {
          if (currentAudio) {
              currentAudio.pause();
              currentAudio.remove();
          }
          const audio = new Audio(audioOption.url);
          audio.play();
          setCurrentAudio(audio);
          setIsPlayingAudioId(audioOption.id);

          audio.onended = () => {
              setIsPlayingAudioId(null);
              setCurrentAudio(null);
          };
           audio.onerror = () => {
               setIsPlayingAudioId(null);
               setCurrentAudio(null);
               alert('Error playing audio preview.');
           };
      }
  };

  const handleVideoSelect = (videoOption: VideoOption) => {
    setSelectedVideo(videoOption);
  };

  const handleTitleCardSave = async (titleCardData: any, imageData?: string) => {
    const finalTitleCardData = {
      ...titleCardData,
      imageData // Include the image data if provided
    };
    console.log('Title card settings saved:', finalTitleCardData);
  };

  const handleGenerate = async () => {
    if (!allTabsComplete) {
      const incompleteList = incompleteTabs.join(', ');
      alert(`Please complete the following sections before generating your video:\n\n${incompleteList}\n\nEach section must be fully configured to proceed.`);
      return;
    }

    if (!selectedVoice || !selectedStory || !selectedAudio || !selectedVideo) {
       alert('Missing required settings. Please ensure all tabs are complete.');
       return;
    }

    setIsStoryLoading(true);

    try {
      // Construct the complete video generation data object
      const videoGenerationData = {
        story: {
          id: selectedStory.id,
          title: editedStoryTitle,
          content: editedStoryContent,
          author: selectedStory.author,
          story_subreddit: subreddit,
          score: selectedStory.score,
          created_utc: selectedStory.created_utc
        },
        voice: {
          voice_id: selectedVoice.voice_id,
          name: selectedVoice.name,
          speed: 1.0,
        },
        backgroundMusic: {
          id: selectedAudio.id,
          name: selectedAudio.name,
          url: selectedAudio.url,
          volume: musicVolume,
        },
        video: {
          background: selectedVideo.id,
          format: 'vertical',
          quality: '1080p',
          duration: estimatedDuration,
        },
        titleCard: {
          username: titleCardUsername,
          postTitle: titleCardPostTitle,
          upvotes: titleCardUpvotes,
          comments: titleCardComments,
          cardWidth: titleCardCardWidth,
          showProfilePic: titleCardShowProfilePic,
          profileColor: titleCardProfileColor,
          showTrophies: titleCardShowTrophies,
        },
        userId: user?.id,
        createdAt: new Date().toISOString(),
        googleDriveTokens: googleDriveTokens,
        uploadSettings: {
          isAutomated: false,
          jobName: undefined
        }
      };

      // Use the realtime manager to submit the job
      const result = await realtimeVideoJobManager.submitJob(videoGenerationData);

      if (result.success && result.jobId) {
        console.log(`✅ Job submitted successfully via manager. Job ID: ${result.jobId}`);
        // Redirect to the new real-time generate page
        router.push(`/create/generate?jobId=${result.jobId}`);
      } else {
        // Check if it's an insufficient credits error
        if (result.error?.includes('Insufficient credits')) {
          const creditMatch = result.error.match(/required:\s*(\d+).*current:\s*(\d+).*shortfall:\s*(\d+)/);
          if (creditMatch) {
            const required = parseInt(creditMatch[1]);
            const current = parseInt(creditMatch[2]);
            const shortfall = parseInt(creditMatch[3]);
            setCreditError({ required, current, shortfall });
            setShowInsufficientCreditsModal(true);
          } else {
            // Fallback if we can't parse the error
            setCreditError({ 
              required: creditCost || 0, 
              current: 0, 
              shortfall: creditCost || 0 
            });
            setShowInsufficientCreditsModal(true);
          }
        } else {
          throw new Error(result.error || 'Failed to submit job via the real-time manager.');
        }
      }
    } catch (error) {
      console.error('Error preparing or submitting video generation:', error);
      alert(`Failed to start video generation: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsStoryLoading(false);
    }
  };

  const handleBack = () => {
    router.push(`/create/stories?subreddit=${subreddit}`)
  }

  const handleResetStory = () => {
      if (selectedStory) {
          setEditedStoryTitle(selectedStory.title);
          setEditedStoryContent(selectedStory.content);
      }
  };

  const handleConfirmChanges = () => {
      if (selectedStory) {
          console.log('Story changes confirmed:', {
              id: selectedStory.id,
              title: editedStoryTitle,
              content: editedStoryContent,
          });
      }
  };

  const availableAudioOptions = AVAILABLE_AUDIO_OPTIONS;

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
                Customize Your Video
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                Step {currentStep} of 4: Customize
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
              <div className={`flex items-center text-sm ${currentStep > 1 ? 'text-green-500' : 'text-gray-500'}`}>
                <span className={`flex items-center justify-center w-8 h-8 ${currentStep > 1 ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'} rounded-full`}>
                  {currentStep > 1 ? '✓' : '1'}
                </span>
                <span className="ml-2">Choose Subreddit</span>
              </div>

              {/* Connector 1-2 */}
              <div className={`flex-1 mx-4 ${currentStep > 1 ? 'bg-green-500' : 'bg-gray-200'} h-1 rounded`}></div>

              {/* Step 2: Select Story */}
              <div className={`flex items-center text-sm ${currentStep > 2 ? 'text-green-500' : 'text-gray-500'}`}>
                <span className={`flex items-center justify-center w-8 h-8 ${currentStep > 2 ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'} rounded-full`}>
                  {currentStep > 2 ? '✓' : '2'}
                </span>
                <span className="ml-2">Select Story</span>
              </div>

              {/* Connector 2-3 */}
              <div className={`flex-1 mx-4 ${currentStep > 2 ? 'bg-green-500' : 'bg-gray-200'} h-1 rounded`}></div>

              {/* Step 3: Customize */}
              <div className={`flex items-center text-sm ${currentStep >= 3 ? 'text-blue-600' : 'text-gray-500'}`}>
                <span className={`flex items-center justify-center w-8 h-8 ${currentStep >= 3 ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'} rounded-full`}>
                  {currentStep > 3 ? '✓' : '3'}
                </span>
                <span className={`ml-2 ${currentStep >= 3 ? 'font-medium text-blue-600' : ''}`}>Customize</span>
              </div>

              {/* Connector 3-4 */}
              <div className={`flex-1 mx-4 ${currentStep >= 4 ? 'bg-blue-500' : 'bg-gray-200'} h-1 rounded`}></div>

              {/* Step 4: Generate Video */}
              <div className={`flex items-center text-sm ${currentStep >= 4 ? 'text-blue-600' : 'text-gray-500'}`}>
                <span className={`flex items-center justify-center w-8 h-8 ${currentStep >= 4 ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'} rounded-full`}>
                  4
                </span>
                <span className={`ml-2 ${currentStep >= 4 ? 'font-medium text-blue-600' : ''}`}>Generate Video</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('storyEditor')}
              className={`${activeTab === 'storyEditor'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Story Editor
              {completionStatus.storyEditor ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('voiceSelection')}
              className={`${activeTab === 'voiceSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Voice Selection
              {completionStatus.voiceSelection ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('audioSelection')}
              className={`${activeTab === 'audioSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Audio Selection
              {completionStatus.audioSelection ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('videoSelection')}
              className={`${activeTab === 'videoSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Video Options
              {completionStatus.videoSelection ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('titleCard')}
              className={`${activeTab === 'titleCard'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Title Card
              {completionStatus.titleCard ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('googleDrive')}
              className={`${activeTab === 'googleDrive'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              📁 Google Drive (Required)
              {completionStatus.googleDrive ? (
                <CheckCircle className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" title="Required - Incomplete" />
              )}
            </button>
          </nav>
        </div>

        {/* Tab Content */}
        <div>
          {activeTab === 'storyEditor' && selectedStory && (
            <div className="space-y-6">
              <div>
                <label htmlFor="story-title" className="block text-sm font-medium text-gray-700">
                  Story Title
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    id="story-title"
                    className="shadow-sm focus:ring-blue-500 focus:border-blue-500 block w-full sm:text-sm border-gray-700 text-gray-900 rounded-md"
                    value={editedStoryTitle}
                    onChange={(e) => setEditedStoryTitle(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="story-content" className="block text-sm font-medium text-gray-700">
                  Story Content
                </label>
                <div className="mt-1">
                  <textarea
                    id="story-content"
                    rows={10}
                    className="shadow-sm focus:ring-blue-500 focus:border-blue-500 block w-full sm:text-sm border-gray-700 text-gray-900 rounded-md"
                    value={editedStoryContent}
                    onChange={(e) => setEditedStoryContent(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-4 mt-4">
                 <button
                    onClick={handleResetStory}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                 >
                    Reset
                 </button>
                 <button
                    onClick={handleConfirmChanges}
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                 >
                    Confirm Changes
                 </button>
              </div>
            </div>
          )}

          {activeTab === 'voiceSelection' && (
            <VoiceSelector
              onVoiceSelect={handleVoiceSelect}
              selectedVoice={selectedVoice}
            />
          )}

          {activeTab === 'audioSelection' && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900">Choose Background Audio</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {availableAudioOptions.map(audioOption => (
                    <div
                        key={audioOption.id}
                        className={`p-4 border rounded-md cursor-pointer ${selectedAudio?.id === audioOption.id ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-300 hover:border-gray-400'}`}
                        onClick={() => handleAudioSelect(audioOption)}
                    >
                        <div className="flex items-center justify-between">
                           <span className="font-medium text-gray-800">{audioOption.name}</span>
                           {audioOption.url === '' ? (
                                <span className="text-gray-400 text-sm">🔇</span>
                           ) : (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handlePlayAudioPreview(audioOption);
                                    }}
                                    className="p-1 rounded-full hover:bg-gray-200"
                                >
                                    {isPlayingAudioId === audioOption.id ? (
                                        <Pause className="h-5 w-5 text-gray-600" />
                                    ) : (
                                        <Play className="h-5 w-5 text-gray-600" />
                                    )}
                                </button>
                           )}
                        </div>
                    </div>
                ))}
              </div>
               <div className="mt-8 text-center text-gray-500 italic">
                More audio options coming soon!
              </div>
            </div>
          )}

          {activeTab === 'videoSelection' && selectedStory && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-900">Choose Video Background</h3>

              <div className="flex">
                {AVAILABLE_VIDEO_OPTIONS.map((video) => (
                  <div
                    key={video.id}
                    className={`relative w-[300px] h-[533px] bg-gray-800 rounded-xl overflow-hidden cursor-pointer border-2 ${selectedVideo?.id === video.id ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-300 hover:border-gray-400'}`}
                    onClick={() => handleVideoSelect(video)}
                  >
                    <img
                      src={video.image}
                      alt={`${video.name} Gameplay`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <div className="text-white text-center">
                        <p className="text-lg font-semibold">{video.name}</p>
                        <p className="text-sm text-gray-200">{video.dimensions}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 text-center text-gray-500 italic">
                More video options coming soon!
              </div>
            </div>
          )}

          {activeTab === 'titleCard' && selectedStory && (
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

          {activeTab === 'googleDrive' && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-900">Google Drive Storage (Required)</h3>
              <p className="text-sm text-gray-600">
                <strong>Videos are stored in your Google Drive.</strong> Connect your Google Drive account to continue.
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-blue-900 mb-1">💡 Why Google Drive?</h4>
                <p className="text-sm text-blue-800">
                  • Your videos, your storage - no limits<br/>
                  • Zero bandwidth costs for downloads<br/>
                  • Easy sharing with Google Drive&apos;s built-in features<br/>
                  • Automatic organization in folders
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
                    You&apos;ll be redirected to Google to grant permission. We only request access to create and manage files.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {selectedStory && (
        <div className="fixed bottom-0 left-0 right-0 w-full p-4 bg-white shadow-lg z-50">
          <div className="flex flex-col items-center">
            {/* Credit balance and cost display */}
            <div className="mb-3 flex items-center gap-6">
              <CreditBalance 
                onBuyCredits={() => router.push('/credits')}
                showDetails={true}
              />
              
              {creditCost > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Coins className="w-4 h-4 text-green-600" />
                  <span className="text-gray-600">Cost:</span>
                  {creditCalculating ? (
                    <div className="w-4 h-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                  ) : (
                    <span className="font-medium text-green-600">
                      {creditCost} credits (${(creditCost * 0.01).toFixed(2)})
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Warning message for incomplete sections */}
            {!allTabsComplete && (
              <div className="mb-3 text-center">
                <p className="text-sm text-red-600 font-medium">
                  ⚠️ Complete all sections to generate your video
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Missing: {incompleteTabs.join(', ')}
                </p>
              </div>
            )}
            
            {/* Generate button */}
            <button
              onClick={handleGenerate}
              disabled={!allTabsComplete}
              className={`${
                !allTabsComplete 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-blue-600 hover:bg-blue-700'
              } text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed`}
              title={!allTabsComplete ? `Please complete: ${incompleteTabs.join(', ')}` : 'Generate your video'}
            >
              {!allTabsComplete ? 'Complete All Sections' : 'Generate Video'}
              <ArrowLeft className="ml-2 h-5 w-5 rotate-180" />
            </button>
          </div>
        </div>
      )}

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
// src/app/create/customize/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { VoiceSelector } from '@/components/voice/VoiceSelector'
import { ArrowLeft, Play, Pause, CheckCircle } from 'lucide-react'
import RedditTitleCardCustomizer from '@/components/reddit/RedditTitleCard'
import TextStylingCustomizer from '@/components/reddit/TextStylingCustomizer'

interface Voice {
  voice_id: string
  name: string
  category: string
  description: string
  preview_url: string
}

interface VideoSettings {
  storyText: string;
  voice: Voice;
  backgroundMusic: AudioOption | null;
  musicVolume: number;
  voiceSpeed: number;
  titleCardSettings: {
    username: string;
    postTitle: string;
    upvotes: string;
    comments: string;
    selectedAwards: number[];
    cardWidth: number;
    showProfilePic: boolean;
    profileColor: string;
  };
  videoBackground: VideoOption;
  textStyling: any;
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

export default function CustomizePage() {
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
  const [currentStep, setCurrentStep] = useState(3);

  // Title Card state
  const [titleCardUsername, setTitleCardUsername] = useState('Set Account Name');
  const [titleCardPostTitle, setTitleCardPostTitle] = useState('');
  const [titleCardUpvotes, setTitleCardUpvotes] = useState('249');
  const [titleCardComments, setTitleCardComments] = useState('57');
  const [titleCardSelectedAwards, setTitleCardSelectedAwards] = useState<number[]>([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const [titleCardCardWidth, setTitleCardCardWidth] = useState(400);
  const [titleCardShowProfilePic, setTitleCardShowProfilePic] = useState(true);
  const [titleCardProfileColor, setTitleCardProfileColor] = useState('#FF4500');

  // Video state
  const [selectedVideo, setSelectedVideo] = useState<VideoOption | null>(null);

  // New state variables for video generation and component settings
  const [voiceSpeed, setVoiceSpeed] = useState(1.0);
  const [musicVolume, setMusicVolume] = useState(30);
  const [estimatedDuration, setEstimatedDuration] = useState(60);

  // State to hold settings from child components
  const [titleCardSettings, setTitleCardSettings] = useState<any>(null);
  const [textStylingSettings, setTextStylingSettings] = useState<any>(null);

  // Calculate completion status for each tab
  const completionStatus = {
    storyEditor: editedStoryTitle.trim().length > 0 && editedStoryContent.trim().length > 0,
    voiceSelection: selectedVoice !== null,
    audioSelection: selectedAudio !== null,
    videoSelection: selectedVideo !== null,
    titleCard: titleCardUsername.trim().length > 0 && titleCardPostTitle.trim().length > 0,
    textStyling: true,
  };

  // Check if all required tabs are complete
  const allTabsComplete = Object.values(completionStatus).every(status => status);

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
            localStorage.setItem('selectedStory', JSON.stringify(storyData));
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
    }
  }, [user, loading, router])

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
           audio.onerror = (error) => {
               console.error('Audio playback error:', error);
               setIsPlayingAudioId(null);
               setCurrentAudio(null);
               alert('Error playing audio preview.');
           };
      }
  };

  const handleVideoSelect = (videoOption: VideoOption) => {
    setSelectedVideo(videoOption);
  };

  const handleTitleCardSave = (titleCardData: any) => {
    setTitleCardSettings(titleCardData);
    console.log('Title card settings saved:', titleCardData);
  };

  const handleTextStylingSave = (textStylingData: any) => {
    setTextStylingSettings(textStylingData);
    console.log('Text styling settings saved:', textStylingData);
  };

  const handleGenerate = async () => {
    if (!allTabsComplete) {
      alert('Please complete all sections before generating your video.');
      return;
    }

    if (!selectedVoice || !selectedStory || !selectedAudio || !selectedVideo) {
       alert('Missing required settings. Please ensure all tabs are complete.');
       return;
    }

    // Create fallback settings if child components haven't saved yet
    const finalTitleCardSettings = titleCardSettings || {
      username: titleCardUsername,
      postTitle: titleCardPostTitle,
      upvotes: titleCardUpvotes,
      comments: titleCardComments,
      selectedAwards: titleCardSelectedAwards,
      cardWidth: titleCardCardWidth,
      showProfilePic: titleCardShowProfilePic,
      profileColor: titleCardProfileColor
    };

    const finalTextStylingSettings = textStylingSettings || {
      textColor: '#FFFFFF',
      fontFamily: 'Inter',
      fontSize: 24,
      fontWeight: '600',
      textAlign: 'center',
      hasBackground: true,
      backgroundColor: '#000000',
      backgroundOpacity: 80,
      hasShadow: true
    };

    const videoGenerationData = {
      story: {
        id: selectedStory.id,
        title: editedStoryTitle,
        content: editedStoryContent,
        author: selectedStory.author,
        subreddit: subreddit
      },

      voice: {
        voice_id: selectedVoice.voice_id,
        name: selectedVoice.name,
        speed: voiceSpeed,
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

      textStyling: finalTextStylingSettings,
      titleCard: finalTitleCardSettings,

      userId: user?.id,
      createdAt: new Date().toISOString()
    };

    try {
      console.log('Preparing video generation with data:', videoGenerationData);

      // Store generation data in localStorage for the generate page
      localStorage.setItem('videoGenerationData', JSON.stringify(videoGenerationData));
      console.log('Saved generation data to localStorage');

      // Add a small delay to ensure localStorage write is complete
      await new Promise(resolve => setTimeout(resolve, 100));

      // Redirect to the generate page
      router.push(`/create/generate?story=${storyId}&subreddit=${subreddit}`);

    } catch (error) {
      console.error('Error preparing video generation:', error);
      alert('Failed to prepare video generation. Please try again.');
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

  const availableAudioOptions: AudioOption[] = [
      { id: 'fallen_down', name: 'Fallen Down', url: '/fallen_down.mp3' },
  ];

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
              {completionStatus.storyEditor && <CheckCircle className="w-4 h-4 text-green-500" />}
            </button>
            <button
              onClick={() => setActiveTab('voiceSelection')}
              className={`${activeTab === 'voiceSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Voice Selection
              {completionStatus.voiceSelection && <CheckCircle className="w-4 h-4 text-green-500" />}
            </button>
            <button
              onClick={() => setActiveTab('audioSelection')}
              className={`${activeTab === 'audioSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Audio Selection
              {completionStatus.audioSelection && <CheckCircle className="w-4 h-4 text-green-500" />}
            </button>
            <button
              onClick={() => setActiveTab('videoSelection')}
              className={`${activeTab === 'videoSelection'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Video Options
              {completionStatus.videoSelection && <CheckCircle className="w-4 h-4 text-green-500" />}
            </button>

            <button
              onClick={() => setActiveTab('titleCard')}
              className={`${activeTab === 'titleCard'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Title Card
              {completionStatus.titleCard && <CheckCircle className="w-4 h-4 text-green-500" />}
            </button>

            <button
              onClick={() => setActiveTab('textStyling')}
              className={`${activeTab === 'textStyling'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
            >
              Text Styling
              {completionStatus.textStyling && <CheckCircle className="w-4 h-4 text-green-500" />}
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
                <div
                  className={`relative w-[300px] h-[533px] bg-gray-800 rounded-xl overflow-hidden cursor-pointer border-2 ${selectedVideo?.id === 'minecraft' ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-300 hover:border-gray-400'}`}
                  onClick={() => handleVideoSelect({ id: 'minecraft', name: 'Minecraft Parkour', image: '/minecraft.png', aspectRatio: '9/16', dimensions: '1080x1920' })}
                >
                  <img
                    src="/minecraft.png"
                    alt="Minecraft Parkour Gameplay"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <div className="text-white text-center">
                      <p className="text-lg font-semibold">Minecraft Parkour</p>
                      <p className="text-sm text-gray-200">1080x1920</p>
                    </div>
                  </div>
                </div>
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
              selectedAwards={titleCardSelectedAwards}
              setSelectedAwards={setTitleCardSelectedAwards}
              cardWidth={titleCardCardWidth}
              setCardWidth={setTitleCardCardWidth}
              showProfilePic={titleCardShowProfilePic}
              setShowProfilePic={setTitleCardShowProfilePic}
              profileColor={titleCardProfileColor}
              setProfileColor={setTitleCardProfileColor}
              onSave={handleTitleCardSave}
            />
          )}

          {activeTab === 'textStyling' && (
            <TextStylingCustomizer onSave={handleTextStylingSave} />
          )}
        </div>
      </main>

      {selectedStory && (
        <div className="fixed bottom-0 left-0 right-0 w-full p-4 bg-white shadow-lg z-50 flex justify-center">
          <button
            onClick={handleGenerate}
            disabled={!allTabsComplete}
            className={`${
              !allTabsComplete 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700'
            } text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            Generate Video
            <ArrowLeft className="ml-2 h-5 w-5 rotate-180" />
          </button>
        </div>
      )}
    </div>
  )
}
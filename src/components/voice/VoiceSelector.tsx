'use client'

import { useState, useEffect } from 'react'
import { Play, Pause, Volume2, Loader2 } from 'lucide-react'

interface Voice {
  voice_id: string
  name: string
  category: string
  description: string
  preview_url: string
  provider?: string
}

interface VoiceSelectorProps {
  onVoiceSelect: (voice: Voice) => void
  selectedVoice: Voice | null
}

export function VoiceSelector({ onVoiceSelect, selectedVoice }: VoiceSelectorProps) {
  const [voices, setVoices] = useState<Voice[]>([])
  const [filteredVoices, setFilteredVoices] = useState<Voice[]>([])
  const [loading, setLoading] = useState(true)
  const [playingVoice, setPlayingVoice] = useState<string | null>(null)
  const [loadingPreview, setLoadingPreview] = useState<string | null>(null)
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)
  const [selectedProvider, setSelectedProvider] = useState<string>('all')
  const [openaiConfigured, setOpenaiConfigured] = useState<boolean>(true)

  useEffect(() => {
    fetchVoices()
    checkOpenAIStatus()
  }, [])

  const checkOpenAIStatus = async () => {
    try {
      const response = await fetch('/api/openai/status')
      const data = await response.json()
      setOpenaiConfigured(data.configured)
    } catch (error) {
      console.error('Error checking OpenAI status:', error)
      setOpenaiConfigured(false)
    }
  }

  const fetchVoices = async () => {
    try {
      // Fetch both ElevenLabs and OpenAI voices in parallel
      const [elevenlabsResponse, openaiResponse] = await Promise.allSettled([
        fetch('/api/elevenlabs/voices'),
        fetch('/api/openai/voices')
      ])

      const allVoices: Voice[] = []

      // Process ElevenLabs voices
      if (elevenlabsResponse.status === 'fulfilled' && elevenlabsResponse.value.ok) {
        const elevenlabsData = await elevenlabsResponse.value.json()
        const elevenlabsVoices = elevenlabsData.voices.map((voice: any) => ({
          ...voice,
          provider: 'elevenlabs'
        }))
        allVoices.push(...elevenlabsVoices)
      }

      // Process OpenAI voices
      if (openaiResponse.status === 'fulfilled' && openaiResponse.value.ok) {
        const openaiData = await openaiResponse.value.json()
        const openaiVoices = openaiData.voices.map((voice: any) => ({
          ...voice,
          provider: 'openai'
        }))
        allVoices.push(...openaiVoices)
      }

      setVoices(allVoices)
      setFilteredVoices(allVoices)
    } catch (error) {
      console.error('Error fetching voices:', error)
    } finally {
      setLoading(false)
    }
  }

  // Filter voices based on selected provider
  useEffect(() => {
    if (selectedProvider === 'all') {
      setFilteredVoices(voices)
    } else {
      setFilteredVoices(voices.filter(voice => voice.provider === selectedProvider))
    }
  }, [voices, selectedProvider])

  const handlePlayPreview = async (voice: Voice) => {
    if (playingVoice === voice.voice_id) {
      audio?.pause()
      setPlayingVoice(null)
      return
    }

    if (audio) {
      audio.pause()
    }

    try {
      let previewUrl = voice.preview_url

      // For OpenAI voices, we need to generate the preview dynamically
      if (voice.provider === 'openai' && !previewUrl) {
        setLoadingPreview(voice.voice_id)
        const response = await fetch('/api/openai/preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            voice: voice.voice_id,
            text: "Hello! This is a preview of the voice. How does it sound?"
          }),
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
          console.error('Preview generation failed:', response.status, errorData)
          throw new Error(`Failed to generate preview: ${errorData.error || response.statusText}`)
        }

        const data = await response.json()
        previewUrl = data.preview_url
        setLoadingPreview(null)
      }

      const newAudio = new Audio(previewUrl)
      await newAudio.play()
      setAudio(newAudio)
      setPlayingVoice(voice.voice_id)

      newAudio.onended = () => {
        setPlayingVoice(null)
      }

      newAudio.onerror = () => {
        setPlayingVoice(null)
        setLoadingPreview(null)
        console.error('Error playing audio preview')
      }
    } catch (error) {
      console.error('Error playing preview:', error)
      setLoadingPreview(null)
      setPlayingVoice(null)
      
      // Show user-friendly error message
      if (voice.provider === 'openai') {
        alert('OpenAI preview unavailable. Please check that your OpenAI API key is configured.')
      } else {
        alert('Unable to play voice preview. Please try again.')
      }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Choose a Voice
        </h2>
        <p className="text-gray-600">
          Select a voice to narrate your video
        </p>
        {!openaiConfigured && (
          <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <p className="text-sm text-yellow-800">
              <strong>Note:</strong> OpenAI voices require an API key to be configured. 
              ElevenLabs voices are available for preview and use.
            </p>
          </div>
        )}
      </div>

      {/* Provider Filter */}
      <div className="flex justify-center">
        <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setSelectedProvider('all')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              selectedProvider === 'all'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            All Voices
          </button>
          <button
            onClick={() => setSelectedProvider('elevenlabs')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              selectedProvider === 'elevenlabs'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
              ElevenLabs
            </span>
          </button>
          <button
            onClick={() => setSelectedProvider('openai')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              selectedProvider === 'openai'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              OpenAI
            </span>
          </button>
        </div>
      </div>

      {/* Voice Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredVoices.map((voice) => (
          <div
            key={voice.voice_id}
            onClick={() => onVoiceSelect(voice)}
            className={`
              relative cursor-pointer rounded-lg border-2 p-4 transition-all hover:shadow-md
              ${selectedVoice?.voice_id === voice.voice_id 
                ? 'border-blue-500 bg-blue-50 shadow-md' 
                : 'border-gray-200 bg-white hover:border-gray-300'
              }
            `}
          >
            <div className="flex items-start space-x-3">
              <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                voice.provider === 'openai' 
                  ? 'bg-green-500' 
                  : 'bg-purple-500'
              }`}>
                <Volume2 className="h-6 w-6 text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {voice.name}
                  </h3>
                  <span className={`px-2 py-1 text-xs rounded-full font-medium ${
                    voice.provider === 'openai'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-purple-100 text-purple-800'
                  }`}>
                    {voice.provider === 'openai' ? 'OpenAI' : 'ElevenLabs'}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  {voice.description}
                </p>

                <div className="mt-2 flex items-center space-x-2 text-sm text-gray-500">
                  <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                    {voice.category}
                  </span>
                  {voice.provider === 'openai' && !openaiConfigured && (
                    <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                      API Key Required
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Play/Pause Button */}
            <button
              onClick={(e) => {
                e.stopPropagation()
                if (voice.provider === 'openai' && !openaiConfigured) {
                  alert('OpenAI API key is required to preview this voice. Please configure your OpenAI API key in the environment variables.')
                  return
                }
                handlePlayPreview(voice)
              }}
              disabled={loadingPreview === voice.voice_id || (voice.provider === 'openai' && !openaiConfigured)}
              className="absolute top-2 right-2 p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              {loadingPreview === voice.voice_id ? (
                <Loader2 className="h-4 w-4 text-gray-600 animate-spin" />
              ) : playingVoice === voice.voice_id ? (
                <Pause className="h-4 w-4 text-gray-600" />
              ) : (
                <Play className="h-4 w-4 text-gray-600" />
              )}
            </button>

            {selectedVoice?.voice_id === voice.voice_id && (
              <div className="absolute top-2 right-12">
                <div className="h-6 w-6 bg-blue-500 rounded-full flex items-center justify-center">
                  <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
} 
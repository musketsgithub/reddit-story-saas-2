'use client'

import { useState, useEffect } from 'react'
import { Play, Pause, Volume2 } from 'lucide-react'

interface Voice {
  voice_id: string
  name: string
  category: string
  description: string
  preview_url: string
}

interface VoiceSelectorProps {
  onVoiceSelect: (voice: Voice) => void
  selectedVoice: Voice | null
}

export function VoiceSelector({ onVoiceSelect, selectedVoice }: VoiceSelectorProps) {
  const [voices, setVoices] = useState<Voice[]>([])
  const [loading, setLoading] = useState(true)
  const [playingVoice, setPlayingVoice] = useState<string | null>(null)
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)

  useEffect(() => {
    fetchVoices()
  }, [])

  const fetchVoices = async () => {
    try {
      const response = await fetch('/api/elevenlabs/voices')
      const data = await response.json()
      setVoices(data.voices)
    } catch (error) {
      console.error('Error fetching voices:', error)
    } finally {
      setLoading(false)
    }
  }

  const handlePlayPreview = (voice: Voice) => {
    if (playingVoice === voice.voice_id) {
      audio?.pause()
      setPlayingVoice(null)
      return
    }

    if (audio) {
      audio.pause()
    }

    const newAudio = new Audio(voice.preview_url)
    newAudio.play()
    setAudio(newAudio)
    setPlayingVoice(voice.voice_id)

    newAudio.onended = () => {
      setPlayingVoice(null)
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
      </div>

      {/* Voice Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {voices.map((voice) => (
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
              <div className="h-10 w-10 rounded-full bg-purple-500 flex items-center justify-center">
                <Volume2 className="h-6 w-6 text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-gray-900 truncate">
                  {voice.name}
                </h3>
                <p className="text-sm text-gray-600">
                  {voice.description}
                </p>

                <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
                  <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                    {voice.category}
                  </span>
                </div>
              </div>
            </div>

            {/* Play/Pause Button */}
            <button
              onClick={(e) => {
                e.stopPropagation()
                handlePlayPreview(voice)
              }}
              className="absolute top-2 right-2 p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              {playingVoice === voice.voice_id ? (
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
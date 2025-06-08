import { NextResponse } from 'next/server'

// OpenAI TTS voices as per their API documentation
const OPENAI_VOICES = [
  {
    voice_id: 'alloy',
    name: 'Alloy',
    category: 'OpenAI',
    description: 'A balanced, versatile voice suitable for various content',
    preview_url: '', // OpenAI doesn't provide preview URLs, we'll handle this differently
    provider: 'openai'
  },
  {
    voice_id: 'echo',
    name: 'Echo',
    category: 'OpenAI', 
    description: 'A clear, articulate voice with good projection',
    preview_url: '',
    provider: 'openai'
  },
  {
    voice_id: 'fable',
    name: 'Fable',
    category: 'OpenAI',
    description: 'A warm, storytelling voice perfect for narratives',
    preview_url: '',
    provider: 'openai'
  },
  {
    voice_id: 'onyx',
    name: 'Onyx',
    category: 'OpenAI',
    description: 'A deep, authoritative voice with rich tones',
    preview_url: '',
    provider: 'openai'
  },
  {
    voice_id: 'nova',
    name: 'Nova',
    category: 'OpenAI',
    description: 'A bright, energetic voice with modern appeal',
    preview_url: '',
    provider: 'openai'
  },
  {
    voice_id: 'shimmer',
    name: 'Shimmer',
    category: 'OpenAI',
    description: 'A gentle, soothing voice with subtle warmth',
    preview_url: '',
    provider: 'openai'
  }
]

export async function GET() {
  try {
    return NextResponse.json({ 
      voices: OPENAI_VOICES,
      count: OPENAI_VOICES.length
    })
  } catch (error) {
    console.error('Error fetching OpenAI voices:', error)
    return NextResponse.json(
      { error: 'Failed to fetch OpenAI voices' },
      { status: 500 }
    )
  }
} 
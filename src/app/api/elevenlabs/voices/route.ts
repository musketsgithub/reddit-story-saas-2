import { NextResponse } from 'next/server'

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY
const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1'

export async function GET() {
  if (!ELEVENLABS_API_KEY) {
    return NextResponse.json(
      { error: 'ElevenLabs API key not configured' },
      { status: 500 }
    )
  }

  try {
    const response = await fetch(`${ELEVENLABS_API_URL}/voices`, {
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
      },
    })

    if (!response.ok) {
      throw new Error('Failed to fetch voices from ElevenLabs')
    }

    const data = await response.json()
    
    // Add provider field to each voice
    const voicesWithProvider = data.voices?.map((voice: any) => ({
      ...voice,
      provider: 'elevenlabs'
    })) || []

    return NextResponse.json({
      ...data,
      voices: voicesWithProvider
    })
  } catch (error) {
    console.error('Error fetching voices:', error)
    return NextResponse.json(
      { error: 'Failed to fetch voices' },
      { status: 500 }
    )
  }
} 
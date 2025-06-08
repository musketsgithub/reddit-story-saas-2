import { NextRequest, NextResponse } from 'next/server'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY
const OPENAI_TTS_URL = 'https://api.openai.com/v1/audio/speech'

export async function POST(request: NextRequest) {
  if (!OPENAI_API_KEY) {
    return NextResponse.json(
      { error: 'OpenAI API key not configured' },
      { status: 500 }
    )
  }

  try {
    const { voice, text = "Hello! This is a preview of the voice. How does it sound?" } = await request.json()

    if (!voice) {
      return NextResponse.json(
        { error: 'Voice parameter is required' },
        { status: 400 }
      )
    }

    const response = await fetch(OPENAI_TTS_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'tts-1',
        input: text,
        voice: voice,
        response_format: 'mp3'
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('OpenAI API error:', response.status, errorText)
      throw new Error(`OpenAI API error: ${response.status} - ${errorText}`)
    }

    // Get the audio data as an array buffer
    const audioBuffer = await response.arrayBuffer()
    
    // Convert to base64 for embedding in data URL
    const base64Audio = Buffer.from(audioBuffer).toString('base64')
    const dataUrl = `data:audio/mp3;base64,${base64Audio}`

    return NextResponse.json({ 
      preview_url: dataUrl 
    })

  } catch (error) {
    console.error('Error generating OpenAI voice preview:', error)
    return NextResponse.json(
      { error: 'Failed to generate voice preview' },
      { status: 500 }
    )
  }
} 
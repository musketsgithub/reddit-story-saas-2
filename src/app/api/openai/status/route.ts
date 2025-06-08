import { NextResponse } from 'next/server'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY

export async function GET() {
  return NextResponse.json({
    configured: !!OPENAI_API_KEY,
    available: !!OPENAI_API_KEY
  })
} 
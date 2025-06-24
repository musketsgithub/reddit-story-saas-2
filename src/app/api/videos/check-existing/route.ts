import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const storyId = searchParams.get('storyId')
    const userId = searchParams.get('userId')

    if (!storyId || !userId) {
      return NextResponse.json({
        hasExistingJob: false,
        error: 'Missing storyId or userId'
      }, { status: 400 })
    }

    const supabase = createServerClient()

    // Check if there's already a job for this story and user
    const { data: existingJob, error } = await supabase
      .from('videos')
      .select('job_id, status, created_at')
      .eq('story_id', storyId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('Error checking existing job:', error)
      return NextResponse.json({
        hasExistingJob: false,
        error: 'Database error'
      }, { status: 500 })
    }

    if (existingJob) {
      // A job already exists for this story
      return NextResponse.json({
        hasExistingJob: true,
        jobId: existingJob.job_id,
        status: existingJob.status,
        createdAt: existingJob.created_at
      })
    }

    // No existing job found
    return NextResponse.json({
      hasExistingJob: false
    })

  } catch (error) {
    console.error('Error in check-existing endpoint:', error)
    return NextResponse.json({
      hasExistingJob: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
} 
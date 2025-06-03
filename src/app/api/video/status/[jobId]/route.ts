// src/app/api/video/status/[jobId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, videoOperations } from '@/lib/supabase'

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()
    const { data: video, error } = await videoOperations.getVideoByJobId(supabase, jobId)

    if (error) {
      console.error('Error fetching video:', error)
      return NextResponse.json(
        { error: 'Database error', details: error.message },
        { status: 500 }
      )
    }

    if (!video) {
      return NextResponse.json(
        { error: 'Video not found' },
        { status: 404 }
      )
    }

    // Transform the database record to match the expected API response
    const response = {
      jobId: video.job_id,
      status: video.status,
      progress: video.progress,
      createdAt: video.created_at,
      updatedAt: video.updated_at,
      videoUrl: video.video_url,
      thumbnailUrl: video.thumbnail_url,
      error: video.error_message,
      estimatedCompletionTime: video.estimated_completion_time,
      metadata: {
        duration: video.video_duration,
        format: video.video_format,
        quality: video.video_quality,
        fileSize: video.file_size_bytes ? `${(video.file_size_bytes / 1024 / 1024).toFixed(1)} MB` : undefined
      },
      story: {
        id: video.story_id,
        title: video.story_title,
        content: video.story_content,
        author: video.story_author,
        subreddit: video.story_subreddit
      },
      settings: {
        voice: video.voice_name,
        audio: video.background_music_name,
        background: video.video_background,
        format: video.video_format,
        quality: video.video_quality
      }
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Error in video status API:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to fetch video status',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, videoOperations } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()
    const { data: videos, error } = await videoOperations.getUserVideos(supabase, userId)

    if (error) {
      console.error('Error fetching user videos:', error)
      return NextResponse.json(
        { error: 'Database error', details: error.message },
        { status: 500 }
      )
    }

    // Transform the database records to match the expected frontend interface
    const transformedVideos = videos?.map(video => ({
      jobId: video.job_id,
      storyTitle: video.story_title,
      status: video.status,
      createdAt: video.created_at,
      progress: video.progress,
      videoUrl: video.video_url,
      thumbnailUrl: video.thumbnail_url,
      errorMessage: video.error_message,
      metadata: {
        duration: video.video_duration,
        format: video.video_format,
        quality: video.video_quality,
        fileSize: video.file_size_bytes ? `${(video.file_size_bytes / 1024 / 1024).toFixed(1)} MB` : undefined
      }
    })) || []

    return NextResponse.json({ videos: transformedVideos })

  } catch (error) {
    console.error('Error in videos API:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to fetch videos',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    const jobId = url.searchParams.get('jobId')

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    if (jobId) {
      // Delete specific video
      const { error } = await videoOperations.deleteVideo(supabase, jobId)
      
      if (error) {
        console.error('Error deleting video:', error)
        return NextResponse.json(
          { error: 'Database error', details: error.message },
          { status: 500 }
        )
      }

      return NextResponse.json({ message: 'Video deleted successfully' })
    } else {
      // Clear all videos for user
      const { error } = await videoOperations.clearUserVideos(supabase, userId)
      
      if (error) {
        console.error('Error clearing user videos:', error)
        return NextResponse.json(
          { error: 'Database error', details: error.message },
          { status: 500 }
        )
      }

      return NextResponse.json({ message: 'All videos cleared successfully' })
    }

  } catch (error) {
    console.error('Error in videos DELETE API:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to delete videos',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
} 
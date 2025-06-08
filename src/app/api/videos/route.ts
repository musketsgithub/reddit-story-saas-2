import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, videoOperations } from '@/lib/supabase'
import { removeUsedPost } from '@/lib/usedPosts'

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

    console.log('DELETE video request:', { userId, jobId })

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    console.log('Attempting to delete video with jobId:', jobId)
    
    // First, delete any job_executions that reference this video
    console.log('Deleting related job_executions records...')
    const { error: execDeleteError } = await supabase
      .from('job_executions')
      .delete()
      .eq('video_id', jobId)
    
    if (execDeleteError) {
      console.error('Error deleting job_executions:', execDeleteError)
      // Continue anyway, maybe there were no job_executions
    } else {
      console.log('Job_executions records deleted successfully')
    }
    
    // Now delete the video
    const { error } = await videoOperations.deleteVideo(supabase, jobId)
    
    if (error) {
      console.error('Error deleting video from database:', error)
      return NextResponse.json(
        { error: 'Database error', details: error.message },
        { status: 500 }
      )
    }

    console.log('Video deleted from database successfully, now removing used post...')

    // Also remove the used post entry so the post can be used again
    try {
      await removeUsedPost(jobId)
      console.log('Used post removed successfully')
    } catch (usedPostError) {
      console.error('Error removing used post (non-critical):', usedPostError)
      // Don't fail the whole operation if this fails
    }

    return NextResponse.json({ message: 'Video deleted successfully' })

  } catch (error) {
    console.error('Error in videos DELETE API:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to delete video',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
} 
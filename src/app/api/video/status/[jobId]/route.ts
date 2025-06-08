// src/app/api/video/status/[jobId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, videoOperations } from '@/lib/supabase'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params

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

// PUT endpoint for your backend service to update video status when processing is complete
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      )
    }

    const body = await request.json()
    
    // Validate required fields
    if (!body.status) {
      return NextResponse.json(
        { error: 'Status is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Prepare update data
    const updateData: any = {
      status: body.status,
      progress: body.progress || (body.status === 'completed' ? 100 : undefined),
      updated_at: new Date().toISOString()
    }

    // Add completion-specific fields
    if (body.status === 'completed') {
      updateData.completed_at = new Date().toISOString()
      updateData.progress = 100
      
      if (body.videoUrl) updateData.video_url = body.videoUrl
      if (body.thumbnailUrl) updateData.thumbnail_url = body.thumbnailUrl
      if (body.fileSize) updateData.file_size_bytes = body.fileSize
      
      // Google Drive specific fields
      if (body.googleDrive) {
        updateData.google_drive_file_id = body.googleDrive.fileId
        updateData.google_drive_sharing_url = body.googleDrive.webViewLink
        updateData.google_drive_folder_id = body.googleDrive.folderId
        updateData.google_drive_file_name = body.googleDrive.fileName
      }
    }

    // Add failure-specific fields
    if (body.status === 'failed') {
      updateData.completed_at = new Date().toISOString()
      if (body.error) updateData.error_message = body.error
    }

    // Update the video record
    const { data: video, error } = await videoOperations.updateVideoStatus(
      supabase,
      jobId,
      updateData
    )

    if (error) {
      console.error('Error updating video status:', error)
      return NextResponse.json(
        { error: 'Database error', details: error.message },
        { status: 500 }
      )
    }

    console.log(`Video ${jobId} status updated to: ${body.status}`)

    return NextResponse.json({ 
      message: 'Video status updated successfully',
      jobId,
      status: body.status
    })

  } catch (error) {
    console.error('Error in video status update API:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to update video status',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
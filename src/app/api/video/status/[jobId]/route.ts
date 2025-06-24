// src/app/api/video/status/[jobId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, videoOperations } from '@/lib/supabase'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params
    const supabase = createServerClient()

    // Simple status check
    const { data: videos, error } = await supabase
      .from('videos')
      .select('*')
      .eq('job_id', jobId)
      .limit(1)

    if (error) {
      console.error(`❌ Error fetching job ${jobId}:`, error.message)
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    if (!videos || videos.length === 0) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 })
    }

    const video = videos[0]
    
    return NextResponse.json({
      jobId: video.job_id,
      status: video.status,
      progress: video.progress,
      current_stage: video.current_stage || video.status,
      error_message: video.error_message,
      video_url: video.video_url,
      thumbnail_url: video.thumbnail_url,
      created_at: video.created_at,
      updated_at: video.updated_at
    })

  } catch (error) {
    console.error('❌ Video status API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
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
      updated_at: new Date().toISOString(),
      last_progress_update: new Date().toISOString()
    }

    // Add progress tracking fields
    if (body.current_stage) {
      updateData.current_stage = body.current_stage
    }
    if (body.progress_details) {
      updateData.progress_details = body.progress_details
    }

    // Add completion-specific fields
    if (body.status === 'completed') {
      updateData.completed_at = new Date().toISOString()
      updateData.progress = 100
      
      // Set video_url to Google Drive link if available, otherwise use provided videoUrl
      if (body.googleDrive?.webViewLink) {
        updateData.video_url = body.googleDrive.webViewLink
      } else if (body.videoUrl) {
        updateData.video_url = body.videoUrl
      }
      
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
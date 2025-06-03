// src/app/api/video/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, videoOperations, VideoGenerationData } from '@/lib/supabase';

// Simulate video generation job statuses
const JOB_STATUSES = ['queued', 'processing', 'rendering', 'completed', 'failed'] as const;
type JobStatus = typeof JOB_STATUSES[number];

interface VideoGenerationRequest {
  story: {
    id: string;
    title: string;
    content: string;
    author?: string;
    subreddit: string;
  };
  voice: {
    voice_id: string;
    name: string;
    speed: number;
  };
  backgroundMusic: {
    id: string;
    name: string;
    url: string;
    volume: number;
  };
  video: {
    background: string;
    format: string;
    quality: string;
    duration: number;
  };
  textStyling: {
    textColor: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: string;
    textAlign: string;
    hasBackground: boolean;
    backgroundColor?: string;
    backgroundOpacity?: number;
    hasShadow: boolean;
  };
  titleCard: {
    username: string;
    postTitle: string;
    upvotes: string;
    comments: string;
    selectedAwards?: number[];
    cardWidth?: number;
    showProfilePic?: boolean;
    profileColor?: string;
  };
  userId?: string;
  createdAt: string;
}

interface VideoGenerationJob {
  jobId: string;
  status: JobStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
  estimatedCompletionTime?: string;
  metadata: {
    duration: number;
    format: string;
    quality: string;
    fileSize?: string;
  };
}

function generateJobId(): string {
  return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function estimateCompletionTime(duration: number): string {
  // Estimate based on video duration (roughly 2x video length for processing)
  const estimatedMinutes = Math.max(2, Math.ceil(duration / 30));
  const completionTime = new Date(Date.now() + estimatedMinutes * 60 * 1000);
  return completionTime.toISOString();
}

export async function POST(request: NextRequest) {
  try {
    const body: VideoGenerationData = await request.json();

    // Validate required fields
    if (!body.story?.id || !body.voice?.voice_id || !body.video?.background) {
      return NextResponse.json(
        { error: 'Missing required fields', details: 'story.id, voice.voice_id, and video.background are required' },
        { status: 400 }
      );
    }

    if (!body.userId) {
      return NextResponse.json(
        { error: 'Authentication required', details: 'userId is required' },
        { status: 401 }
      );
    }

    // Generate unique job ID
    const jobId = generateJobId();
    
    // Create Supabase server client (bypasses RLS)
    const supabase = createServerClient();

    // Create video record in database
    const { data: video, error } = await videoOperations.createVideo(supabase, body, jobId);

    if (error) {
      console.error('Error creating video record:', error);
      return NextResponse.json(
        { error: 'Database error', details: error.message },
        { status: 500 }
      );
    }

    // Log the received data for debugging
    console.log('🎬 Video Generation Request Received:');
    console.log('Job ID:', jobId);
    console.log('User ID:', body.userId);
    console.log('Story:', body.story.title);
    console.log('Voice:', body.voice.name);
    console.log('Audio:', body.backgroundMusic.name);
    console.log('Video Background:', body.video.background);

    // Start async video processing (in real implementation, this would be queued)
    simulateVideoProcessing(jobId);

    // Return job details
    return NextResponse.json({
      success: true,
      jobId: jobId,
      status: 'queued',
      message: 'Video generation job created successfully',
      estimatedCompletionTime: estimateCompletionTime(body.video.duration || 60),
      statusUrl: `/api/video/status/${jobId}`,
      data: {
        story: body.story,
        settings: {
          voice: body.voice.name,
          audio: body.backgroundMusic.name,
          background: body.video.background,
          format: body.video.format,
          quality: body.video.quality
        }
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Error processing video generation request:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to process video generation request',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Simulate video processing with status updates using Supabase
async function simulateVideoProcessing(jobId: string) {
  const supabase = createServerClient();
  
  try {
    // Simulate processing stages
    const stages = [
      { status: 'processing', progress: 10, delay: 2000 },
      { status: 'processing', progress: 30, delay: 5000 },
      { status: 'rendering', progress: 60, delay: 8000 },
      { status: 'rendering', progress: 85, delay: 10000 },
      { status: 'completed', progress: 100, delay: 3000 }
    ] as const;

    for (const stage of stages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      
      const updates: any = {
        status: stage.status,
        progress: stage.progress
      };

      // Add completion data for final stage
      if (stage.status === 'completed') {
        updates.video_url = `https://example.com/videos/${jobId}.mp4`;
        updates.thumbnail_url = `https://example.com/thumbnails/${jobId}.jpg`;
        updates.file_size_bytes = Math.floor(Math.random() * 50000000) + 10000000; // 10-60MB
        updates.completed_at = new Date().toISOString();
      }

      const { error } = await videoOperations.updateVideoStatus(supabase, jobId, updates);
      
      if (error) {
        console.error(`Error updating video ${jobId} to ${stage.status}:`, error);
        // Try to mark as failed
        await videoOperations.updateVideoStatus(supabase, jobId, {
          status: 'failed',
          error_message: error.message
        });
        break;
      }

      console.log(`📹 Video ${jobId} updated: ${stage.status} (${stage.progress}%)`);
    }
  } catch (error) {
    console.error(`Error in video processing simulation for ${jobId}:`, error);
    await videoOperations.updateVideoStatus(supabase, jobId, {
      status: 'failed',
      error_message: error instanceof Error ? error.message : 'Unknown processing error'
    });
  }
}
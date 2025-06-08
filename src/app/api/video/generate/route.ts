// src/app/api/video/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, videoOperations, VideoGenerationData } from '@/lib/supabase';
import { markPostAsUsed } from '@/lib/usedPosts';
import { uploadVideoWithFolderStructure } from '@/lib/googleDrive';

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
    // Get the form data
    const formData = await request.formData();
    
    // Get the JSON data
    const dataBlob = formData.get('data') as Blob;
    if (!dataBlob) {
      return NextResponse.json(
        { error: 'Missing data', details: 'No video generation data provided' },
        { status: 400 }
      );
    }
    
    const body: VideoGenerationData = JSON.parse(await dataBlob.text());

    // Debug: Log the received data structure
    console.log('Received video generation data:', JSON.stringify(body, null, 2));
    console.log('Story data:', body.story);
    console.log('Voice data:', body.voice);
    console.log('Video data:', body.video);
    console.log('Google Drive tokens provided:', !!body.googleDriveTokens);

    // Get the title card image if it exists
    const titleCardImage = formData.get('titleCardImage') as Blob;
    
    // Validate required fields
    if (!body.story?.id || !body.voice?.voice_id || !body.video?.background) {
      console.log('Validation failed:');
      console.log('- story.id:', body.story?.id);
      console.log('- voice.voice_id:', body.voice?.voice_id);
      console.log('- video.background:', body.video?.background);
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

    // Create Supabase server client (bypasses RLS)
    const supabase = createServerClient();

    // Check if user has any active video generations
    const { hasActive, error: checkError } = await videoOperations.hasActiveGenerations(supabase, body.userId);
    
    if (checkError) {
      console.error('Error checking active generations:', checkError);
      return NextResponse.json(
        { error: 'Database error', details: 'Failed to check active generations' },
        { status: 500 }
      );
    }

    if (hasActive) {
      return NextResponse.json(
        { error: 'Active generation exists', details: 'You already have a video being generated. Please wait for it to complete before starting a new one.' },
        { status: 409 }
      );
    }

    // Generate a unique job ID
    const jobId = crypto.randomUUID();

    // Create the video generation job
    const { data: video, error } = await videoOperations.createVideo(supabase, body, jobId);

    if (error) {
      console.error('Error creating video:', error);
      return NextResponse.json(
        { error: 'Database error', details: 'Failed to create video generation job' },
        { status: 500 }
      );
    }

    // Mark the Reddit post as used for manual video generation
    try {
      await markPostAsUsed(
        {
          id: body.story.id,
          title: body.story.title,
          author: body.story.author,
          subreddit: body.story.subreddit
        },
        body.userId,
        jobId,
        'manual'
      );
      console.log(`Marked Reddit post ${body.story.id} as used for manual video generation`);
    } catch (trackingError) {
      console.error('Error tracking used post (non-critical):', trackingError);
      // Don't fail the video generation if tracking fails
    }

    // If we have a title card image, store it in Supabase storage
    if (titleCardImage) {
      console.log('Uploading title card image to Supabase storage...');
      try {
        // Convert Blob to ArrayBuffer for Supabase storage
        const imageArrayBuffer = await titleCardImage.arrayBuffer();
        const { error: uploadError } = await supabase
          .storage
          .from('title-cards')
          .upload(`${jobId}/title-card.png`, imageArrayBuffer, {
            contentType: 'image/png'
          });

        if (uploadError) {
          console.error('Error uploading title card:', uploadError);
          // Don't fail the whole request if title card upload fails
          // Just log it and continue
        } else {
          console.log('Successfully uploaded title card image');
        }
      } catch (imageError) {
        console.error('Error processing title card image:', imageError);
      }
    } else {
      console.log('No title card image provided');
    }

    // Note: Video processing will be handled by separate backend service
    // that polls the database for queued jobs
    console.log(`Video generation job ${jobId} created and queued for processing by backend service`);

    // Return job details immediately
    return NextResponse.json({
      jobId: video.job_id,
      status: video.status,
      message: 'Video generation job created successfully'
    });

  } catch (error: any) {
    console.error('Error in video generation endpoint:', error);
    return NextResponse.json(
      { error: 'Server error', details: error.message || 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}

// Background video processing function - DISABLED
// Video processing is now handled by separate backend service
// async function processVideoInBackground(body: VideoGenerationData, jobId: string, titleCardImage?: Blob) {
//   // This function has been disabled because video processing
//   // is handled by a separate backend service that polls the database
// }
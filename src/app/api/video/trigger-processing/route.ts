import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase';

const CLOUD_RUN_URL = process.env.CLOUD_RUN_VIDEO_PROCESSOR_URL;

export async function POST(request: NextRequest) {
  try {
    const { jobId } = await request.json();

    if (!jobId) {
      return NextResponse.json(
        { error: 'Missing jobId' },
        { status: 400 }
      );
    }

    if (!CLOUD_RUN_URL) {
      return NextResponse.json(
        { error: 'Cloud Run URL not configured' },
        { status: 500 }
      );
    }

    const supabase = createServerClient();

    // Get the video job details
    const { data: video, error: fetchError } = await supabase
      .from('videos')
      .select('*')
      .eq('job_id', jobId)
      .single();

    if (fetchError || !video) {
      return NextResponse.json(
        { error: 'Video job not found' },
        { status: 404 }
      );
    }

    // Update status to indicate we're triggering processing
    const { error: updateError } = await supabase
      .from('videos')
      .update({ 
        status: 'processing',
        current_stage: 'Triggering video processor',
        last_progress_update: new Date().toISOString()
      })
      .eq('job_id', jobId);

    if (updateError) {
      console.error('Error updating video status:', updateError);
    }

    // Trigger the Cloud Run service
    console.log(`🚀 Triggering video processing for job ${jobId}`);
    
    const triggerResponse = await fetch(`${CLOUD_RUN_URL}/process-job`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.CLOUD_RUN_AUTH_TOKEN || ''}`
      },
      body: JSON.stringify({
        job_id: jobId,
        trigger_source: 'frontend',
        timestamp: new Date().toISOString()
      })
    });

    if (!triggerResponse.ok) {
      const errorText = await triggerResponse.text();
      console.error(`❌ Failed to trigger processing: ${triggerResponse.status} - ${errorText}`);
      
      // Update status back to queued on failure
      await supabase
        .from('videos')
        .update({ 
          status: 'queued',
          current_stage: 'Failed to start processing',
          last_progress_update: new Date().toISOString()
        })
        .eq('job_id', jobId);
      
      return NextResponse.json(
        { error: 'Failed to trigger video processing' },
        { status: 500 }
      );
    }

    const result = await triggerResponse.json();
    console.log(`✅ Successfully triggered processing for job ${jobId}:`, result);

    return NextResponse.json({
      success: true,
      message: 'Video processing triggered successfully',
      jobId: jobId,
      processingStatus: result
    });

  } catch (error: any) {
    console.error('Error triggering video processing:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
} 
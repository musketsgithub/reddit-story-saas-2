// src/app/api/video/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, videoOperations } from '@/lib/supabase';
import { captureTitleCard } from '@/lib/captureTitleCard';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

export async function POST(request: NextRequest) {
  console.log('🚀 Starting video generation API call...');
  
  try {
    const supabase = createServerClient();
    console.log('✅ Supabase client created');
    
    // Test Supabase connection
    console.log('🔍 Testing Supabase connection...');
    try {
      const { data: testData, error: testError } = await supabase
        .from('videos')
        .select('count')
        .limit(1);
      
      if (testError) {
        console.error('❌ Supabase connection test failed:', testError);
        return NextResponse.json({ 
          error: 'Database connection failed',
          details: testError.message 
        }, { status: 500 });
      }
      
      console.log('✅ Supabase connection test successful');
    } catch (connError) {
      console.error('❌ Supabase connection error:', connError);
      return NextResponse.json({ 
        error: 'Database connection error',
        details: connError instanceof Error ? connError.message : 'Unknown connection error'
      }, { status: 500 });
    }
    
    const formData = await request.formData();
    console.log('✅ Form data received');
    
    const dataField = formData.get('data');
    
    if (!dataField) {
      console.error('❌ No data field found in form');
      return NextResponse.json({ error: 'Missing job data' }, { status: 400 });
    }
    
    console.log('✅ Data field found, type:', typeof dataField);
    console.log('📊 Data field constructor:', dataField.constructor.name);
    
    let jsonData: string;
    
    // Handle both string and Blob/File cases
    if (typeof dataField === 'string') {
      jsonData = dataField;
    } else if (dataField && typeof (dataField as any).text === 'function') {
      // This covers both Blob and File objects
      console.log('📄 Extracting text from Blob/File...');
      jsonData = await (dataField as Blob).text();
    } else {
      console.error('❌ Unexpected data field type:', typeof dataField);
      return NextResponse.json({ error: 'Invalid data field type' }, { status: 400 });
    }
    
    console.log('✅ JSON string extracted, length:', jsonData.length);
    console.log('📄 First 100 chars:', jsonData.substring(0, 100));
    
    let videoData;
    try {
      videoData = JSON.parse(jsonData);
      console.log('✅ JSON data parsed successfully');
      console.log('📊 Video data keys:', Object.keys(videoData));
    } catch (parseError) {
      console.error('❌ Failed to parse JSON data:', parseError);
      console.error('❌ JSON string that failed:', jsonData.substring(0, 500));
      return NextResponse.json({ error: 'Invalid JSON data' }, { status: 400 });
    }
    
    // Destructure the video data
    const {
      story,
      voice,
      backgroundMusic,
      video,
      titleCard,
      userId, 
      uploadSettings = {}
    } = videoData;

    console.log('✅ Data destructured');
    console.log('📊 User ID:', userId);
    console.log('📊 Story title:', story?.title);
    console.log('📊 Title card settings:', titleCard);

    if (!userId) {
      console.error('❌ No user ID provided');
      return NextResponse.json({ error: 'User ID is required' }, { status: 401 });
    }

    // Calculate credit cost for this video
    console.log('💰 Calculating credit cost...');
    const { data: creditCost, error: creditError } = await supabase
      .rpc('calculate_video_credits', {
        p_title_text: story.title || '',
        p_story_text: story.content || ''
      });

    if (creditError) {
      console.error('❌ Error calculating credit cost:', creditError);
      return NextResponse.json({ error: 'Failed to calculate credit cost' }, { status: 500 });
    }

    console.log(`💰 Credit cost calculated: ${creditCost} credits`);

    // Check user's credit balance
    const { data: userProfile, error: balanceError } = await supabase
      .from('user_profiles')
      .select('credit_balance')
      .eq('user_id', userId)
      .single();

    if (balanceError && balanceError.code !== 'PGRST116') {
      console.error('❌ Error checking credit balance:', balanceError);
      return NextResponse.json({ error: 'Failed to check credit balance' }, { status: 500 });
    }

    const currentBalance = userProfile?.credit_balance || 0;
    console.log(`💰 Current balance: ${currentBalance} credits, Required: ${creditCost} credits`);

    if (currentBalance < creditCost) {
      console.error(`❌ Insufficient credits: ${currentBalance} < ${creditCost}`);
      return NextResponse.json({ 
        error: 'Insufficient credits',
        details: {
          required: creditCost,
          current: currentBalance,
          shortfall: creditCost - currentBalance
        }
      }, { status: 402 }); // 402 Payment Required
    }

    // Create Job ID first (needed for title card upload)
    const jobId = uuidv4();
    console.log('🆔 Generated job ID:', jobId);

    // Generate title card image on the backend
    let titleCardImageBuffer: Buffer | null = null;
    console.log('🎨 Starting title card generation...');
    
    try {
      const tempDir = path.join(os.tmpdir(), `reddit-story-saas-${Date.now()}`);
      console.log('📁 Creating temp directory:', tempDir);
      await fs.mkdir(tempDir, { recursive: true });
      
      const imagePath = path.join(tempDir, 'title-card.png');
      console.log('📁 Image path:', imagePath);

      // Generate the title card using the settings from the frontend
      console.log('🎨 Calling captureTitleCard with settings...');
      titleCardImageBuffer = await captureTitleCard({
        username: titleCard.username || 'Reddit User',
        postTitle: story.title,
        upvotes: titleCard.upvotes || '100',
        comments: titleCard.comments || '25',
        cardWidth: titleCard.cardWidth || 800,
        showProfilePic: titleCard.showProfilePic !== false,
        profileColor: titleCard.profileColor || '#FF4500',
        showTrophies: titleCard.showTrophies !== false,
        outputPath: imagePath,
      });
      
      console.log('✅ Title card image generated successfully');
      console.log('📊 Image buffer size:', titleCardImageBuffer?.length || 0, 'bytes');

      // Upload title card to Supabase storage
      if (titleCardImageBuffer) {
        console.log('📤 Uploading title card to Supabase storage...');
        try {
          // Upload with the path structure that video processor expects: {jobId}/title-card.png
          const uploadPath = `${jobId}/title-card.png`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('title-cards')
            .upload(uploadPath, titleCardImageBuffer, {
              contentType: 'image/png',
              upsert: true
            });

          if (uploadError) {
            console.error('❌ Failed to upload title card:', uploadError);
            return NextResponse.json({ 
              error: 'Failed to upload title card image',
              details: uploadError.message 
            }, { status: 500 });
          }

          console.log('✅ Title card uploaded successfully:', uploadData.path);
        } catch (uploadError) {
          console.error('❌ Error uploading title card:', uploadError);
          return NextResponse.json({ 
            error: 'Failed to upload title card image',
            details: uploadError instanceof Error ? uploadError.message : 'Unknown upload error'
          }, { status: 500 });
        }
      }

      // Clean up temp file 
      try {
        await fs.unlink(imagePath);
        console.log('✅ Temp file cleaned up');
      } catch (cleanupError) {
        console.warn('⚠️ Could not clean up temp file:', cleanupError);
      }

    } catch (error) {
      console.error('❌ Error generating title card:', error);
      console.error('❌ Title card error stack:', error instanceof Error ? error.stack : 'No stack trace');
      return NextResponse.json({ 
        error: 'Failed to generate title card image',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, { status: 500 });
    }

    // Insert Video Record into Supabase
    console.log('💾 Creating video record in database...');
    console.log('📊 Data being sent to createVideo:');
    console.log('📊 Job ID:', jobId);
    console.log('📊 User ID:', userId);
    console.log('📊 Story:', JSON.stringify(story, null, 2));
    console.log('📊 Voice:', JSON.stringify(voice, null, 2));
    console.log('📊 Background Music:', JSON.stringify(backgroundMusic, null, 2));
    console.log('📊 Video:', JSON.stringify(video, null, 2));
    console.log('📊 Title Card:', JSON.stringify(titleCard, null, 2));
    
    try {
      const { data: videoRecord, error: dbError } = await videoOperations.createVideo(
        supabase,
        videoData,
        jobId
      );

      console.log('📊 Database operation completed');
      console.log('📊 Video record result:', videoRecord);
      console.log('📊 Database error:', dbError);

      if (dbError) {
        console.error('❌ Database error details:');
        console.error('❌ Error code:', dbError.code);
        console.error('❌ Error message:', dbError.message);
        console.error('❌ Error details:', dbError.details);
        console.error('❌ Error hint:', dbError.hint);
        return NextResponse.json({ 
          error: 'Failed to create video job',
          details: dbError.message,
          code: dbError.code
        }, { status: 500 });
      }

      if (!videoRecord) {
        console.error('❌ No video record returned from database');
        return NextResponse.json({ 
          error: 'Failed to create video job',
          details: 'No record returned from database'
        }, { status: 500 });
      }

      // Verify the record was created by querying it back
      console.log('🔍 Verifying video record was created...');
      const { data: verifyRecord, error: verifyError } = await supabase
        .from('videos')
        .select('*')
        .eq('job_id', jobId)
        .single();
      
      if (verifyError) {
        console.error('❌ Failed to verify video record:', verifyError);
      } else {
        console.log('✅ Video record verified in database:');
        console.log('📊 Job ID:', verifyRecord.job_id);
        console.log('📊 Status:', verifyRecord.status);
        console.log('📊 User ID:', verifyRecord.user_id);
        console.log('📊 Story Title:', verifyRecord.story_title);
      }

      // Deduct credits from user's balance
      console.log('💰 Deducting credits from user balance...');
      const { data: creditResult, error: deductError } = await supabase
        .rpc('update_user_credits', {
          p_user_id: userId,
          p_amount: -creditCost, // Negative for deduction
          p_transaction_type: 'spend',
          p_description: `Video generation: "${story.title}"`,
          p_reference_id: jobId,
          p_metadata: {
            story_id: story.id,
            story_title: story.title,
            character_count: (story.title || '').length + (story.content || '').length,
            credit_cost: creditCost
          }
        });

      if (deductError) {
        console.error('❌ Error deducting credits:', deductError);
        // Don't fail the video generation, but log the error
        console.warn('⚠️ Video created but credit deduction failed. Manual intervention may be required.');
      } else {
        console.log(`✅ Credits deducted successfully. New balance: ${creditResult[0]?.new_balance || 0}`);
      }

      // Mark Reddit post as used
      console.log('🔖 Marking Reddit post as used...');
      try {
        await supabase.rpc('mark_reddit_post_used', {
          p_user_id: userId,
          p_post_id: story.id,
          p_story_subreddit: story.story_subreddit
        });
        console.log('✅ Reddit post marked as used');
      } catch (rpcError) {
        console.error('⚠️ Error marking post as used (non-fatal):', rpcError);
        // Non-fatal, continue
      }

      // Return success immediately so frontend can redirect to generate page
      console.log('✅ API call completed successfully - returning success');
      const response = NextResponse.json({
        success: true,
        jobId: jobId,
        message: 'Video generation job created successfully'
      });

      // Trigger video processor asynchronously (don't wait for it)
      console.log('🚀 Starting async video processor trigger...');
      triggerVideoProcessorAsync(jobId, supabase);

      return response;

    } catch (dbError) {
      console.error('❌ Database operation failed:', dbError);
      console.error('❌ Database error stack:', dbError instanceof Error ? dbError.stack : 'No stack trace');
      return NextResponse.json({ 
        error: 'Database operation failed',
        details: dbError instanceof Error ? dbError.message : 'Unknown database error'
      }, { status: 500 });
    }

  } catch (error) {
    console.error('❌ Unexpected error in video generation endpoint:', error);
    console.error('❌ Error type:', typeof error);
    console.error('❌ Error constructor:', error?.constructor?.name);
    console.error('❌ Error message:', error instanceof Error ? error.message : String(error));
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    // Log additional context
    console.error('❌ Request URL:', request.url);
    console.error('❌ Request method:', request.method);
    
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      type: error?.constructor?.name || 'Unknown'
    }, { status: 500 });
  }
}

// Async function to trigger video processor without blocking the API response
async function triggerVideoProcessorAsync(jobId: string, supabase: any) {
  try {
    const CLOUD_RUN_URL = process.env.CLOUD_RUN_VIDEO_PROCESSOR_URL;
    
    if (!CLOUD_RUN_URL) {
      console.error('❌ Cloud Run URL not configured for async trigger');
      return;
    }

    // Update status to processing
    await supabase
      .from('videos')
      .update({ 
        status: 'processing'
      })
      .eq('job_id', jobId);

    // Trigger the video processor
    const requestUrl = `${CLOUD_RUN_URL}/process-job/${jobId}`;
    const requestBody = JSON.stringify({
      trigger_source: 'frontend',
      timestamp: new Date().toISOString()
    });
    
    console.log('🌐 About to make async request to video processor:');
    console.log('📍 URL:', requestUrl);
    console.log('📋 Method: POST');
    console.log('📄 Headers:', {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.CLOUD_RUN_AUTH_TOKEN ? '[REDACTED]' : '[NOT SET]'}`
    });
    console.log('📦 Body:', requestBody);
    
    const triggerResponse = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.CLOUD_RUN_AUTH_TOKEN || ''}`
      },
      body: requestBody
    });

    if (!triggerResponse.ok) {
      const errorText = await triggerResponse.text();
      console.error(`❌ Async trigger failed: ${triggerResponse.status} - ${errorText}`);
      
      // Update status back to queued on failure
      await supabase
        .from('videos')
        .update({ 
          status: 'queued',
          error_message: `Failed to trigger processor: ${errorText}`
        })
        .eq('job_id', jobId);
    } else {
      const result = await triggerResponse.json();
      console.log(`✅ Successfully triggered async processing for job ${jobId}:`, result);
    }

  } catch (error) {
    console.error('❌ Error in async video processor trigger:', error);
    
    // Update status back to queued on failure
    try {
      await supabase
        .from('videos')
        .update({ 
          status: 'queued',
          error_message: `Async trigger error: ${error instanceof Error ? error.message : 'Unknown error'}`
        })
        .eq('job_id', jobId);
    } catch (updateError) {
      console.error('❌ Failed to update status after async trigger error:', updateError);
    }
  }
}

// Background video processing function - DISABLED
// Video processing is now handled by separate backend service
// async function processVideoInBackground(body: VideoGenerationData, jobId: string, titleCardImage?: Blob) {
//   // This function has been disabled because video processing
//   // is handled by a separate backend service that polls the database
// }
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { filterUnusedPostsForUser, filterUnusedPostsForUserServer, markPostAsUsed, type RedditPostInfo } from '@/lib/usedPosts'
import { uploadVideoWithFolderStructure } from '@/lib/googleDrive'
import { fromZonedTime, toZonedTime, format } from 'date-fns-tz'
import { captureTitleCard } from '@/lib/captureTitleCard'
import { getBaseUrl } from '@/lib/utils'
import path from 'path'
import fs from 'fs/promises'
import { makeAuthenticatedRedditRequest } from '@/lib/reddit-auth'

// GET method for testing in browser
export async function GET(request: NextRequest) {
  // Call the POST handler logic for GET requests (for Vercel cron compatibility)
  return POST(request);
}

export async function POST(request: NextRequest) {
  try {
    // Check for CRON_SECRET for security
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.slice(7) !== cronSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createServerClient()
    
    // Check if this is a manual trigger for a specific job
    const body = await request.json().catch(() => ({}))
    const { jobId, manualTrigger } = body

    if (manualTrigger && jobId) {
      // Manual execution of a specific job
      console.log(`Manual execution triggered for job: ${jobId}`)
      
      // Fetch the specific job
      const { data: job, error: jobError } = await supabase
        .from('automated_jobs')
        .select('*')
        .eq('id', jobId)
        .single()

      if (jobError || !job) {
        console.error('Job not found:', jobError)
        return NextResponse.json({ error: 'Job not found' }, { status: 404 })
      }

      if (!job.enabled) {
        return NextResponse.json({ error: 'Job is disabled' }, { status: 400 })
      }

      // Execute the single job
      await executeJob(job, supabase)
      
      return NextResponse.json({ 
        message: `Job "${job.name}" executed successfully`,
        jobId: job.id 
      })
    }

    // Original cron execution logic for all jobs
    console.log('Cron execution: Fetching jobs due for execution...')
    
    // Fetch jobs that are due for execution
    const now = new Date().toISOString()
    const { data: jobs, error } = await supabase
      .from('automated_jobs')
      .select('*')
      .eq('enabled', true)
      .lte('next_run_at', now)

    if (error) {
      console.error('Error fetching jobs:', error)
      return NextResponse.json({ error: 'Failed to fetch jobs' }, { status: 500 })
    }

    console.log(`Found ${jobs?.length || 0} jobs due for execution`)

    if (!jobs || jobs.length === 0) {
      return NextResponse.json({ message: 'No jobs due for execution' })
    }

    // Execute each job
    for (const job of jobs) {
      await executeJob(job, supabase)
    }

    return NextResponse.json({ 
      message: `Executed ${jobs.length} job(s)`,
      executedJobs: jobs.length 
    })

  } catch (error) {
    console.error('Error in automated jobs execution:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function executeJob(job: any, supabase: any) {
  console.log(`Processing job: ${job.name} for subreddit: ${job.subreddit}`)
  
  // Check user's credit balance before execution
  console.log(`Checking credit balance for user ${job.user_id}`)
  const { data: userProfile, error: balanceError } = await supabase
    .from('user_profiles')
    .select('credit_balance')
    .eq('user_id', job.user_id)
    .single()

  if (balanceError && balanceError.code !== 'PGRST116') {
    console.error('Error checking credit balance:', balanceError)
    // Don't execute the job if we can't check balance
    await logJobExecutionSkipped(supabase, job, 'Failed to check credit balance')
    return
  }

  const currentBalance = userProfile?.credit_balance || 0
  console.log(`User ${job.user_id} has ${currentBalance} credits`)

  // Estimate minimum credits needed (we'll use 25 as a safe estimate)
  const estimatedCreditsNeeded = 25
  
  if (currentBalance < estimatedCreditsNeeded) {
    console.log(`Skipping job execution: insufficient credits (${currentBalance} < ${estimatedCreditsNeeded})`)
    await logJobExecutionSkipped(supabase, job, `Insufficient credits: ${currentBalance} available, ${estimatedCreditsNeeded} estimated needed`)
    return
  }
  
  // Create job execution record
  const { data: execution, error: execError } = await supabase
    .from('job_executions')
    .insert({
      job_id: job.id,
      status: 'running'
    })
    .select()
    .single()

  if (execError) {
    console.error('Error creating job execution:', execError)
    return
  }

  // Fetch top story from Reddit
  const story = await fetchTopStoryFromSubreddit(job)
  
  if (!story) {
    await supabase
      .from('job_executions')
      .update({
        status: 'failed',
        error_message: 'No suitable story found',
        completed_at: new Date().toISOString()
      })
      .eq('id', execution.id)

    // Update next run time
    await updateJobNextRunTime(supabase, job)
    return
  }

  // Generate video with the story
  const videoResult = await generateVideoForStory(story, job)
  
  if (videoResult.success) {
    await supabase
      .from('job_executions')
      .update({
        status: 'completed',
        reddit_story_id: story.id,
        reddit_story_title: story.title,
        video_id: videoResult.videoId,
        completed_at: new Date().toISOString()
      })
      .eq('id', execution.id)

    // Mark the Reddit post as used
    await markPostAsUsed(
      {
        id: story.id,
        title: story.title,
        permalink: (story as any).permalink,
        author: story.author,
        score: story.score,
        virality_score: (story as any).virality_score,
        subreddit: story.subreddit
      },
      job.user_id,
      videoResult.videoId,
      'automated'
    )

  } else {
    await supabase
      .from('job_executions')
      .update({
        status: 'failed',
        error_message: videoResult.error,
        reddit_story_id: story.id,
        reddit_story_title: story.title,
        completed_at: new Date().toISOString()
      })
      .eq('id', execution.id)
  }

  // Update job's last run and next run time
  await updateJobNextRunTime(supabase, job)
}

async function logJobExecutionSkipped(supabase: any, job: any, reason: string) {
  console.log(`Skipping job execution for "${job.name}": ${reason}`)
  
  // Create a skipped execution record
  await supabase
    .from('job_executions')
    .insert({
      job_id: job.id,
      status: 'skipped',
      error_message: reason,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString()
    })

  // Still update next run time so the job doesn't get stuck
  await updateJobNextRunTime(supabase, job)
}

async function fetchTopStoryFromSubreddit(job: any) {
  try {
    // Use OAuth Reddit API instead of public API
    const response = await makeAuthenticatedRedditRequest(`https://oauth.reddit.com/r/${job.subreddit}/hot?limit=25`)

    if (!response.ok) {
      throw new Error(`Reddit API error: ${response.status}`)
    }

    const data = await response.json()
    const posts = data.data.children

    // Convert to our format for used posts tracking
    const formattedPosts: RedditPostInfo[] = posts.map((post: any) => ({
      id: post.data.id,
      title: post.data.title,
      permalink: post.data.permalink,
      author: post.data.author,
      score: post.data.ups,
      subreddit: job.subreddit
    }))

    // Filter out already used posts for this user (using server-side version)
    const unusedPosts = await filterUnusedPostsForUserServer(formattedPosts, job.user_id)
    console.log(`Execute endpoint: Found ${posts.length} posts, ${unusedPosts.length} are unused for user ${job.user_id}`)

    // Filter unused posts based on job criteria with detailed logging
    console.log(`\n=== FILTERING CRITERIA DEBUG ===`)
    console.log(`Job criteria:`, {
      min_upvotes: job.min_upvotes,
      min_comments: job.min_comments,
      exclude_nsfw: job.exclude_nsfw,
      story_length_min: job.story_length_min,
      story_length_max: job.story_length_max
    })
    
    const suitablePosts = unusedPosts.filter((post: any) => {
      const originalPost = posts.find((p: any) => p.data.id === post.id)?.data
      if (!originalPost) {
        console.log(`❌ Post ${post.id}: Original post not found`)
        return false
      }
      
      const checks = {
        upvotes: originalPost.ups >= job.min_upvotes,
        comments: originalPost.num_comments >= job.min_comments,
        nsfw: !job.exclude_nsfw || !originalPost.over_18,
        hasContent: !!originalPost.selftext,
        lengthMin: originalPost.selftext?.length >= job.story_length_min,
        lengthMax: originalPost.selftext?.length <= job.story_length_max,
        notStickied: !originalPost.stickied,
        notDistinguished: !originalPost.distinguished
      }
      
      const passed = Object.values(checks).every(check => check)
      
      console.log(`${passed ? '✅' : '❌'} Post "${originalPost.title.slice(0, 50)}..." (${originalPost.ups} ups, ${originalPost.num_comments} comments, ${originalPost.selftext?.length || 0} chars)`)
      console.log(`   Checks:`, checks)
      
      return passed
    })

    console.log(`\n=== FILTERING RESULTS ===`)
    console.log(`Total posts from Reddit: ${posts.length}`)
    console.log(`Unused posts: ${unusedPosts.length}`)
    console.log(`Suitable posts after filtering: ${suitablePosts.length}`)

    if (suitablePosts.length === 0) {
      console.log('❌ No unused suitable posts found in execute endpoint')
      return null
    }

    // Return the top suitable unused post
    const selectedPostInfo = suitablePosts[0]
    const selectedPost = posts.find((p: any) => p.data.id === selectedPostInfo.id)?.data
    return {
      id: selectedPost.id,
      title: selectedPost.title,
      content: selectedPost.selftext,
      author: selectedPost.author,
      score: selectedPost.ups,
      num_comments: selectedPost.num_comments,
      created_utc: selectedPost.created_utc,
      subreddit: job.subreddit,
      permalink: selectedPost.permalink
    }

  } catch (error) {
    console.error('Error fetching from Reddit:', error)
    return null
  }
}

async function generateVideoForStory(story: any, job: any) {
  try {
    const supabase = createServerClient()
    
    // Get user's Google Drive tokens
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('google_drive_access_token, google_drive_refresh_token')
      .eq('user_id', job.user_id)
      .single()

    if (profileError || !profile?.google_drive_access_token || !profile?.google_drive_refresh_token) {
      throw new Error('Google Drive tokens not found for user')
    }
    
    const formData = new FormData()
    
    // --- Prepare Title Card Data ---
    const titleCardSettings = job.title_card_settings || {};
    const finalTitleCardData = {
      username: titleCardSettings.username === '[Dynamic Author]'
        ? story.author
        : titleCardSettings.username || story.author,
      postTitle: titleCardSettings.postTitle === '[Dynamic Title]'
        ? story.title
        : titleCardSettings.postTitle || story.title,
      upvotes: titleCardSettings.upvotes !== undefined
        ? titleCardSettings.upvotes.toString()
        : story.score?.toString() || '0',
      comments: titleCardSettings.comments !== undefined
        ? titleCardSettings.comments.toString()
        : story.num_comments?.toString() || '0',
      profileColor: titleCardSettings.profileColor || '#FF4500',
      showProfilePic: titleCardSettings.showProfilePic !== false,
      cardWidth: titleCardSettings.cardWidth || 800,
      showTrophies: titleCardSettings.showTrophies !== false
    };
    // -----------------------------

    const videoData = {
      story: {
        id: story.id,
        title: story.title,
        content: story.content,
        author: story.author,
        subreddit: story.subreddit
      },
      voice: {
        voice_id: job.voice_settings.voice_id || 'default',
        name: job.voice_settings.name || 'Default Voice'
      },
      backgroundMusic: job.video_settings.backgroundMusic ? {
        id: job.video_settings.backgroundMusic.id || 'fallen_down',
        name: job.video_settings.backgroundMusic.name || 'Default Music',
        url: job.video_settings.backgroundMusic.url || '/fallen_down.mp3',
        volume: job.video_settings.musicVolume || 30
      } : {
        id: 'fallen_down',
        name: 'Fallen Down',
        url: '/fallen_down.mp3',
        volume: 30
      },
      video: {
        background: job.video_settings.videoBackground.id,
        format: job.video_settings.format || 'mp4',
        quality: job.video_settings.quality || '1080p',
        duration: job.video_settings.duration || 60
      },
      textStyling: job.text_styling_settings || {
        textColor: '#ffffff',
        fontFamily: 'Arial',
        fontSize: 24,
        fontWeight: 'normal',
        textAlign: 'center',
        hasBackground: true,
        backgroundColor: '#000000',
        backgroundOpacity: 0.7,
        hasShadow: true
      },
      titleCard: finalTitleCardData,
      userId: job.user_id,
      createdAt: new Date().toISOString(),
      googleDriveTokens: {
        access_token: profile.google_drive_access_token,
        refresh_token: profile.google_drive_refresh_token
      },
      uploadSettings: {
        isAutomated: true,
        jobName: job.name  // Use job name for automated job folders
      }
    }

    // Add the data as a blob (matching the expected format)
    formData.append('data', new Blob([JSON.stringify(videoData)], { type: 'application/json' }))
    
    // Add upload settings as separate form fields for Python backend compatibility
    formData.append('isAutomated', 'true')
    formData.append('jobName', job.name)
    
    // For automated jobs, generate a title card image using Puppeteer
    const tempPath = path.join('/tmp', `title-card-${Date.now()}.png`);
    const baseUrl = getBaseUrl();
    
    await captureTitleCard({
      ...finalTitleCardData,
      outputPath: tempPath,
      baseUrl
    });
    const titleCardImageData = await fs.readFile(tempPath);
    formData.append('titleCardImage', new Blob([titleCardImageData]), 'title-card.png');
    await fs.unlink(tempPath);
    
    // Call the existing video generation API to actually CREATE the job
    console.log(`🚀 Calling video generation API for automated job...`);
    const response = await fetch(`${getBaseUrl()}/api/video/generate`, {
      method: 'POST',
      body: formData
    })

    console.log(`📡 Video generation API response: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`❌ Video generation API failed: ${response.status} - ${errorText}`);
      throw new Error(`Video generation failed: ${response.status} - ${errorText}`)
    }

    const result = await response.json()
    console.log(`✅ Video job created successfully:`, result);
    console.log(`🎬 Job ID: ${result.jobId}`);
    console.log(`💰 Credits should have been deducted by the video generation API`)

    // Trigger video processing explicitly for automated jobs
    try {
      console.log(`🔄 Triggering video processing for automated job...`);
      const triggerResponse = await fetch(`${getBaseUrl()}/api/video/trigger-processing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobId: result.jobId,
          source: 'automated_job'
        })
      });

      if (triggerResponse.ok) {
        const triggerResult = await triggerResponse.json();
        console.log(`✅ Video processing triggered successfully:`, triggerResult);
      } else {
        const triggerError = await triggerResponse.text();
        console.warn(`⚠️ Failed to trigger video processing: ${triggerResponse.status} - ${triggerError}`);
        // Don't fail the whole job, processing might start automatically
      }
    } catch (triggerError) {
      console.warn(`⚠️ Error triggering video processing (non-fatal):`, triggerError);
      // Don't fail the whole job
    }

    // Mark the Reddit post as used after successful video job creation
    try {
      const postInfo = {
        id: story.id,
        title: story.title,
        permalink: story.permalink,
        author: story.author,
        score: story.score,
        virality_score: story.virality_score,
        subreddit: story.subreddit
      }
      
      console.log(`Marking post as used after video job creation:`, postInfo)
      
      const markResult = await markPostAsUsed(
        postInfo,
        job.user_id,
        result.jobId,
        'automated'
      )
      
      if (markResult) {
        console.log(`Successfully marked Reddit post ${story.id} as used for automated video generation`)
      } else {
        console.warn(`markPostAsUsed returned null for post ${story.id}`)
      }
    } catch (trackingError) {
      console.error('Error tracking used post (non-critical):', trackingError)
      // Don't fail the video generation if tracking fails
    }

    return {
      success: true,
      videoId: result.jobId
    }

  } catch (error) {
    console.error('Error creating queued video job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create video job'
    }
  }
}

async function updateJobNextRunTime(supabase: any, job: any) {
  try {
    console.log(`Updating next run time for job ${job.id} (${job.name})`);
    console.log(`Current frequency settings:`, JSON.stringify(job.frequency));
    
    const nextRunAt = calculateNextRunTime(job.frequency);
    console.log(`Calculated next run time: ${nextRunAt}`);
    
    const currentTime = new Date().toISOString();
    console.log(`Setting last_run_at to: ${currentTime}`);
    
    await supabase
      .from('automated_jobs')
      .update({
        last_run_at: currentTime,
        next_run_at: nextRunAt
      })
      .eq('id', job.id);
      
    console.log(`Job ${job.id} updated with next_run_at: ${nextRunAt}`);
  } catch (error) {
    console.error('Error in updateJobNextRunTime:', error)
  }
}

function calculateNextRunTime(frequency: any): string {
  //=============== PARSE INCOMING DATA ===============
  // The frequency object can sometimes be passed as a string from the DB.
  // We must parse it into a JSON object before we can use it.
  let freqObject;
  if (typeof frequency === 'string') {
    try {
      freqObject = JSON.parse(frequency);
    } catch (e) {
      console.error('[SCHEDULER] CRITICAL ERROR: Could not parse frequency string!', frequency);
      return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    }
  } else {
    freqObject = frequency; // It's already an object
  }
  //=====================================================

  console.log(`\n[SCHEDULER START] ===============================================`);
  console.log(`[SCHEDULER] Received frequency object:`, JSON.stringify(freqObject, null, 2));

  const timeZone = 'America/New_York';

  if (freqObject.type === 'daily' && freqObject.dailyTimes?.length > 0) {
    const now = new Date(); // Current time in UTC
    const nowInTargetTz = toZonedTime(now, timeZone);
    console.log(`[SCHEDULER] Current time is ${now.toISOString()} UTC`);

    // 1. Sort the times to ensure we check them in chronological order
    const sortedTimes = freqObject.dailyTimes.sort((a: string, b: string) => {
      const [aHour, aMinute] = a.split(':').map(Number);
      const [bHour, bMinute] = b.split(':').map(Number);
      return (aHour * 60 + aMinute) - (bHour * 60 + bMinute);
    });
    console.log(`[SCHEDULER] Sorted daily times for checking: ${JSON.stringify(sortedTimes)}`);

    // 2. Loop through today's times to find the next valid slot
    for (const time of sortedTimes) {
      const [hour, minute] = time.split(':').map(Number);
      
      const todayCandidateStr = `${nowInTargetTz.getFullYear()}-${String(nowInTargetTz.getMonth() + 1).padStart(2, '0')}-${String(nowInTargetTz.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
      const candidateUTC = fromZonedTime(todayCandidateStr, timeZone);
      
      console.log(`[SCHEDULER] --- Checking candidate: ${time} today ---`);
      console.log(`[SCHEDULER] Comparing candidate ${candidateUTC.toISOString()} > ${now.toISOString()}`);

      // 3. The crucial check: is this candidate time in the future?
      if (candidateUTC > now) {
        console.log(`[SCHEDULER] SUCCESS: Found next run time.`);
        console.log(`[SCHEDULER END] Returning: ${candidateUTC.toISOString()}`);
        console.log(`===========================================================\n`);
        return candidateUTC.toISOString();
      } else {
        console.log(`[SCHEDULER] INFO: Candidate has passed.`);
      }
    }

    // 4. If we get here, all times for today have passed.
    console.log(`[SCHEDULER] All times for today have passed. Scheduling for tomorrow.`);
    const firstTimeTomorrow = sortedTimes[0];
    const [hour, minute] = firstTimeTomorrow.split(':').map(Number);
    
    const tomorrowInTargetTz = new Date(nowInTargetTz);
    tomorrowInTargetTz.setDate(tomorrowInTargetTz.getDate() + 1);
    
    const tomorrowCandidateStr = `${tomorrowInTargetTz.getFullYear()}-${String(tomorrowInTargetTz.getMonth() + 1).padStart(2, '0')}-${String(tomorrowInTargetTz.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
    const tomorrowUTC = fromZonedTime(tomorrowCandidateStr, timeZone);
    
    console.log(`[SCHEDULER] SUCCESS: Scheduling for first time tomorrow: ${firstTimeTomorrow}`);
    console.log(`[SCHEDULER END] Returning: ${tomorrowUTC.toISOString()}`);
    console.log(`===========================================================\n`);
    return tomorrowUTC.toISOString();
  }

  // Fallback for weekly or other types
  if (freqObject.type === 'weekly') {
    const nowInTargetTz = toZonedTime(new Date(), timeZone)
    const [targetHour, targetMinute] = freqObject.weeklyTime!.split(':').map(Number)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const weeklyNextRuns: Date[] = []
    
    freqObject.weeklyDays?.forEach((dayName: string) => {
      const targetDay = dayNames.indexOf(dayName.toLowerCase())
      const currentDay = nowInTargetTz.getDay()
      
      let daysUntilTarget = targetDay - currentDay
      if (daysUntilTarget < 0) { daysUntilTarget += 7 }
      
      const targetDate = new Date(nowInTargetTz)
      targetDate.setDate(targetDate.getDate() + daysUntilTarget)
      const targetDateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}T${String(targetHour).padStart(2, '0')}:${String(targetMinute).padStart(2, '0')}:00.000`
      let targetInTz = fromZonedTime(targetDateStr, timeZone)
      
      if (daysUntilTarget === 0 && targetInTz < new Date()) {
          targetDate.setDate(targetDate.getDate() + 7)
          const nextWeekDateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}T${String(targetHour).padStart(2, '0')}:${String(targetMinute).padStart(2, '0')}:00.000`
          targetInTz = fromZonedTime(nextWeekDateStr, timeZone)
      }
      weeklyNextRuns.push(targetInTz)
    })
    
    weeklyNextRuns.sort((a, b) => a.getTime() - b.getTime())
    if (weeklyNextRuns.length > 0) return weeklyNextRuns[0].toISOString()
  }

  // Absolute fallback
  console.error('[SCHEDULER] ERROR: Could not determine next run time from frequency object. Falling back to 24 hours.', freqObject);
  console.log(`[SCHEDULER END] Returning fallback time.`);
  console.log(`===========================================================\n`);
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

async function generateTitleCardImage(titleCardSettings: any, story: any) {
  try {
    // Generate HTML that exactly matches the React component structure
    const cardHtml = generateExactTitleCardHTML(titleCardSettings, story)
    
    // Call the render-html endpoint to convert HTML to image
    const response = await fetch(`${getBaseUrl()}/api/render-html`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        html: cardHtml,
        width: titleCardSettings.cardWidth || 800,
        height: 500, // Give more height for the container
        wait_time: 1000
      })
    })

    if (!response.ok) {
      console.error('Failed to render title card:', response.status, response.statusText)
      return null
    }

    // Return the image blob
    const imageBlob = await response.blob()
    return imageBlob

  } catch (error) {
    console.error('Error generating title card image:', error)
    return null
  }
}

function generateExactTitleCardHTML(titleCardSettings: any, story: any) {
  const username = titleCardSettings.username;
  const postTitle = titleCardSettings.postTitle;
  const upvotes = titleCardSettings.upvotes;
  const comments = titleCardSettings.comments;
  const profileColor = titleCardSettings.profileColor || '#ff4500';
  const showProfilePic = titleCardSettings.showProfilePic !== false;
  const cardWidth = titleCardSettings.cardWidth || 800;
  const showTrophies = titleCardSettings.showTrophies !== false;
  
  // Base64 encoded images (to avoid broken links)
  const redditAvatarBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAACXBIWXMAAAsTAAALEwEAmpwYAAADaklEQVR4nO2Yz2tTQRTFa2q1trXWVm1t1dZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1trbtfEh9Q+QD/PgwWQy7817985Mki4uhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBC/FeSDUjbIK1HLKNdyJqRdSCqEesrZG3Iepb1CbINZhvWZtZR7E0pJSSJdZu1LusbZKvWb9g/QLaFbIvZBrUN6zjrKPamlBKSxLrNWpf1DbJV6zfsHyDbQrbFbIPajnWcdRR7U0oJSWLdZq3L+gbZqvUb9g+QbSHbYrZBbcc6zjqKvSmlhCSxbrPWZX2DbNX6DfsHyLaQbTHboLZjHWcdxd6UUkKSWLdZ67K+QbZq/Yb9A2RbyLaYbVDbsY6zjmJvSikhSazbrHVZ3yBbtX7D/gGyLWRbzDao7VjHWUexN6WUkCTWbda6rG+QrVq/Yf8A2RayLWYb1Has46yj2JtSSleSDUjbkLUjakelFFXlAZnIv+L2R/7f8JVCPsSdlA0omlC+QZxpVU5mS9aWzDZYb8jvKPeglC1Zi7KFpkHmGsQ7lPUMZb/Q1ibZzqWWEpLE8g21hfx29w8Ct1q/KGUryy6y+/w+7/f5fd7P83q9nu93tGwt0w/lBCexPFu/q1K8nQ9C9xuy/VBKNXKmbY/Zt7NveJ/Q3mBrN8x+0D1QjusSdyEtK+QkKxYgOVtAz+gBHiQcW2wQK6Wtj6u3Ie3pxM1Ie0LrVtNXsw/kQjmcJJYvdTqb5Q2w/QFMK7IaZaOSbLI1RW6W2jN8B4qKlONT6yxE/kcpZ6rGXch6EhVrQNpNmfO9dJQ6+9Q6O2+b85R1BXuz9vSBL3+lT7jYBpbYN9oWi7EJFttLr3Pds15t9ZFGKUdc3IMSJhLJcGzxU9xm31+T7Kdwb9a+Q8ELfzOe8T6hv7fbX8Y3kN9h/d+S71EucRcJSb0kvT3WTEoaJ6+3m6z7lG1KQeLeHq93V7/fv+4L9KZZdyDVFiK7y7oH2afUOst6W6lj1rvgJ8QQJ3ehlDIlaY/ZwJvJKjv31LJLKb/qQfTnfY+6GaGUQwlZOH6H4lOJW5Cb5dg6+95PJoQQQgghhBBCCCGEEEIIIYQQQgih/+R0IvTc4+AzaHgtAAAAAElFTkSuQmCC';
  
  const redditTrophiesBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJYAAAAkCAYAAABnR7VxAAAACXBIWXMAAAsTAAALEwEAmpwYAAAGBUlEQVR4nO2ce2hTVxzHf/fFJi9N0zbNY13X2s7OdVu7tbPbdOs26xRhKCqoA1EQxSqgA58I8xR8oA4ZKmLQyccUBxNf6FgR5+xU6K2N4w3lKiGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBC/KeSDUjbIK1HLKNdyJqRdSCqEesrZG3Iepb1CbINZhvWZtZR7E0pJSSJdZu1LusbZKvWb9g/QLaFbIvZBrUN6zjrKPamlBKSxLrNWpf1DbJV6zfsHyDbQrbFbIPajnWcdRR7U0oJSWLdZq3L+gbZqvUb9g+QbSHbYrZBbcc6zjqKvSmlhCSxbrPWZX2DbNX6DfsHyLaQbTHboLZjHWcdxd6UUkKSWLdZ67K+QbZq/Yb9A2RbyLaYbVDbsY6zjmJvSikhSazbrHVZ3yBbtX7D/gGyLWRbzDao7VjHWUexN6WUkCTWbda6rG+QrVq/Yf8A2RayLWYb1Has46yj2JtSSleSDUjbkLUjakelFFXlAZnIv+L2R/7f8JVCPsSdlA0omlC+QZxpVU5mS9aWzDZYb8jvKPeglC1Zi7KFpkHmGsQ7lPUMZb/Q1ibZzqWWEpLE8g21hfx29w8Ct1q/KGUryy6y+/w+7/f5fd7P83q9nu93tGwt0w/lBCexPFu/q1K8nQ9C9xuy/VBKNXKmbY/Zt7NveJ/Q3mBrN8x+0D1QjusSdyEtK+QkKxYgOVtAz+gBHiQcW2wQK6Wtj6u3Ie3pxM1Ie0LrVtNXsw/kQjmcJJYvdTqb5Q2w/QFMK7IaZaOSbLI1RW6W2jN8B4qKlONT6yxE/kcpZ6rGXch6EhVrQNpNmfO9dJQ6+9Q6O2+b85R1BXuz9vSBL3+lT7jYBpbYN9oWi7EJFttLr3Pds15t9ZFGKUdc3IMSJhLJcGzxU9xm31+T7Kdwb9a+Q8ELfzOe8T6hv7fbX8Y3kN9h/d+S71EucRcJSb0kvT3WTEoaJ6+3m6z7lG1KQeLeHq93V7/fv+4L9KZZdyDVFiK7y7oH2afUOst6W6lj1rvgJ8QQJ3ehlDIlaY/ZwJvJKjv31LJLKb/qQfTnfY+6GaGUQwlZOH6H4lOJW5Cb5dg6+95PJoQQQgghhBBCCCGEEEIIIYQQQgih/+R0IvTc4+AzaHgtAAAAAElFTkSuQmCC';

  // This HTML exactly matches what the React component renders
  const cardHTML = `
    <div class="flex items-center justify-center bg-gray-50 rounded-lg p-12">
      <div class="relative">
        <div
          data-title-card
          class="bg-white rounded-3xl shadow-lg p-8 flex flex-col justify-between"
          style="width: ${cardWidth}px; height: 300px; background-color: rgb(255, 255, 255);"
        >
          <div class="flex items-center gap-4 mb-4">
            ${showProfilePic ? `
              <div
                class="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
                style="background-color: ${profileColor};"
              >
                <img 
                  src="${redditAvatarBase64}" 
                  alt="Profile Avatar"
                  class="w-full h-full object-cover"
                />
              </div>
            ` : ''}
            <div class="flex-1 min-w-0">
              <div class="text-xl font-semibold text-gray-900 truncate">${username}</div>
              ${showTrophies ? `
                <div class="flex items-center gap-2 mt-1">
                  <img 
                    src="${redditTrophiesBase64}" 
                    alt="Reddit Trophies" 
                    class="h-6 object-contain"
                  />
                </div>
              ` : ''}
            </div>
          </div>
          
          <div class="flex-1 flex items-center">
            <h2 class="text-3xl font-bold text-gray-900 leading-tight line-clamp-4">
              ${postTitle}
            </h2>
          </div>
          
          <div class="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100">
            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 11l5-5m0 0l5 5m-5-5v12"></path>
              </svg>
              <span class="text-lg font-medium">${upvotes}</span>
            </div>

            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
              </svg>
              <span class="text-lg font-medium">${comments}</span>
            </div>

            <div class="flex items-center gap-2 ml-auto">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path>
              </svg>
              <span class="text-lg font-medium">Share</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Include complete CSS with Inter font (same as most modern React apps)
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          /* Override font to match React app */
          * {
            font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
          }
          /* Line clamp utility */
          .line-clamp-4 {
            overflow: hidden;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 4;
          }
          /* Ensure proper rendering */
          body {
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            background: white;
          }
        </style>
      </head>
      <body>
        ${cardHTML}
      </body>
    </html>
  `;
} 
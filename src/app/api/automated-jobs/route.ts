import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { filterUnusedPostsForUser, filterUnusedPostsForUserServer, markPostAsUsed, type RedditPostInfo } from '@/lib/usedPosts'
import { fromZonedTime, toZonedTime, format } from 'date-fns-tz'
import { captureTitleCard } from '@/lib/captureTitleCard'
import { getBaseUrl } from '@/lib/utils'
import path from 'path'
import fs from 'fs/promises'
import os from 'os'
import { readFile, unlink } from 'fs/promises'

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

    // Fetch user's automated jobs
    const { data: jobs, error } = await supabase
      .from('automated_jobs')
      .select(`
        *,
        job_executions (
          id,
          status,
          started_at,
          completed_at,
          error_message,
          reddit_story_title
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching automated jobs:', error)
      return NextResponse.json({ error: 'Failed to fetch jobs' }, { status: 500 })
    }

    return NextResponse.json({ jobs })
  } catch (error) {
    console.error('Error in automated jobs API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient()
    
    const body = await request.json()
    console.log('Creating automated job with data:', {
      ...body,
      // Don't log sensitive voice/video settings, just indicate they exist
      voiceSettings: body.voiceSettings ? 'present' : 'missing',
      videoSettings: body.videoSettings ? 'present' : 'missing'
    })
    
    const {
      name,
      subreddit,
      frequency,
      voiceSettings,
      videoSettings,
      titleCardSettings,
      textStylingSettings,
      minUpvotes = 100,
      minComments = 10,
      excludeNsfw = true,
      storyLengthMin = 100,
      storyLengthMax = 5000,
      userId // Get userId from the request body
    } = body

    // Validate required fields
    if (!name || !subreddit || !frequency || !userId) {
      console.error('Missing required fields:', { name: !!name, subreddit: !!subreddit, frequency: !!frequency, userId: !!userId })
      return NextResponse.json(
        { error: 'Name, subreddit, frequency, and userId are required' },
        { status: 400 }
      )
    }

    // Check if user has connected Google Drive
    console.log('Checking Google Drive connection for user:', userId)
    const { data: profile, error: profileFirstError } = await supabase
      .from('user_profiles')
      .select('google_drive_access_token, google_drive_refresh_token')
      .eq('user_id', userId)
      .single()

    if (profileFirstError) {
      console.error('Error checking user profile:', profileFirstError)
      return NextResponse.json(
        { error: 'Google Drive connection is required. Please connect your Google Drive account.' },
        { status: 400 }
      )
    }

    console.log('Profile found:', { 
      hasAccessToken: !!profile?.google_drive_access_token, 
      hasRefreshToken: !!profile?.google_drive_refresh_token 
    })

    if (!profile?.google_drive_access_token || !profile?.google_drive_refresh_token) {
      console.error('Missing Google Drive tokens:', { 
        hasAccessToken: !!profile?.google_drive_access_token, 
        hasRefreshToken: !!profile?.google_drive_refresh_token 
      })
      return NextResponse.json(
        { error: 'Google Drive connection is required. Please connect your Google Drive account.' },
        { status: 400 }
      )
    }

    // Calculate next run time based on frequency
    const nextRunAt = calculateNextRunTime(frequency)
    
    // Check timestamp length
    console.log('Timestamp check:', {
      next_run_at: { value: nextRunAt, length: nextRunAt?.length }
    })
    
    // Check frequency object properties
    console.log('Frequency check:', {
      timezone: { value: frequency.timezone, length: frequency.timezone?.length },
      type: { value: frequency.type, length: frequency.type?.length }
    })

    // Log field lengths to identify the problematic field
    const cleanSubreddit = subreddit.replace(/^r\//, '')
    console.log('Field lengths check:', {
      name: { value: name, length: name?.length },
      subreddit: { value: cleanSubreddit, length: cleanSubreddit?.length },
      userId: { value: userId, length: userId?.length }
    })

    // Check voice settings for long strings
    if (voiceSettings) {
      console.log('Voice settings check:', {
        voice_id: { value: voiceSettings.voice_id, length: voiceSettings.voice_id?.length },
        name: { value: voiceSettings.name, length: voiceSettings.name?.length },
        description: { value: voiceSettings.description, length: voiceSettings.description?.length },
        category: { value: voiceSettings.category, length: voiceSettings.category?.length },
        provider: { value: voiceSettings.provider, length: voiceSettings.provider?.length }
      })
    }

    // Check video settings for long strings
    if (videoSettings?.backgroundMusic) {
      console.log('Background music check:', {
        name: { value: videoSettings.backgroundMusic.name, length: videoSettings.backgroundMusic.name?.length },
        id: { value: videoSettings.backgroundMusic.id, length: videoSettings.backgroundMusic.id?.length }
      })
    }

    if (videoSettings?.videoBackground) {
      console.log('Video background check:', {
        name: { value: videoSettings.videoBackground.name, length: videoSettings.videoBackground.name?.length },
        id: { value: videoSettings.videoBackground.id, length: videoSettings.videoBackground.id?.length }
      })
    }

    // Create the job
    console.log('About to insert job into database...')
    const { data: job, error } = await supabase
      .from('automated_jobs')
      .insert({
        user_id: userId,
        name,
        subreddit: cleanSubreddit,
        frequency,
        next_run_at: nextRunAt,
        voice_settings: voiceSettings || {},
        video_settings: videoSettings || {},
        title_card_settings: titleCardSettings || {},
        text_styling_settings: textStylingSettings || {},
        min_upvotes: minUpvotes,
        min_comments: minComments,
        exclude_nsfw: excludeNsfw,
        story_length_min: storyLengthMin,
        story_length_max: storyLengthMax
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating automated job:', error)
      console.error('Full error details:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      })
      
      if (error.code === '23505') { // Unique constraint violation
        return NextResponse.json(
          { error: 'A job with this name already exists' },
          { status: 409 }
        )
      }
      
      return NextResponse.json({ 
        error: `Failed to create job: ${error.message || 'Unknown database error'}` 
      }, { status: 500 })
    }

    console.log('Job created successfully:', job)

    // Skip automatic first video generation to prevent hanging
    // The job will start generating videos on its scheduled time
    console.log(`Job created successfully: ${job.name}. First video will be generated on schedule.`)

    return NextResponse.json({ job }, { status: 201 })
  } catch (error) {
    console.error('Error in create automated job API:', error)
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    return NextResponse.json({ 
      error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 })
  }
}

function calculateNextRunTime(frequency: any): string {
  //=============== PARSE INCOMING DATA ===============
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

async function generateFirstVideo(job: any) {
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
      throw new Error('Failed to create job execution record')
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

      throw new Error('No suitable story found')
    }

    // Generate video with the story
    const videoResult = await generateVideoForStory(story, job, profile)
    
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

      // Update job's last run time
      await supabase
        .from('automated_jobs')
        .update({
          last_run_at: new Date().toISOString()
        })
        .eq('id', job.id)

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

      console.log(`Successfully generated first video for job ${job.name}: ${videoResult.videoId}`)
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

      throw new Error(videoResult.error)
    }
  } catch (error) {
    console.error('Error in generateFirstVideo:', error)
    throw error
  }
}

async function fetchTopStoryFromSubreddit(job: any) {
  try {
    // Use the same render backend API that manual story selection uses
    const API_BASE_URL = getBaseUrl();
    
    const params = new URLSearchParams({
      subreddit: job.subreddit,
      sort: 'hot', // Use 'hot' for best virality
      timeframe: 'day',
      limit: '25'
    })

    const response = await fetch(`${API_BASE_URL}/api/stories?${params}`, {
      headers: {
        'User-Agent': 'VideoGenerator/1.0'
      }
    })

    if (!response.ok) {
      throw new Error(`Render backend API error: ${response.status}`)
    }

    const stories = await response.json()

    // Convert stories to RedditPostInfo format for used posts tracking
    const formattedStories: RedditPostInfo[] = stories.map((story: any) => ({
      id: story.id,
      title: story.title,
      permalink: story.permalink,
      author: story.author,
      score: story.score,
      virality_score: story.virality_score,
      subreddit: job.subreddit
    }))

    // Filter out already used posts first for this user (using server-side version)
    const unusedStories = await filterUnusedPostsForUserServer(formattedStories, job.user_id)
    console.log(`Found ${stories.length} stories, ${unusedStories.length} are unused for user ${job.user_id}`)

    // Filter unused stories based on job criteria
    const suitableStories = unusedStories.filter((story: RedditPostInfo) => {
      const originalStory = stories.find((s: any) => s.id === story.id)
      return (
        (story.score || 0) >= job.min_upvotes &&
        originalStory.num_comments >= job.min_comments &&
        (!job.exclude_nsfw || !originalStory.over_18) &&
        originalStory.selftext &&
        originalStory.selftext.length >= job.story_length_min &&
        originalStory.selftext.length <= job.story_length_max &&
        story.virality_score // Only include stories with virality scores
      )
    })

    if (suitableStories.length === 0) {
      console.log('No unused suitable stories found')
      return null
    }

    // Sort by virality score (highest first) and take the top one
    const topStory = suitableStories.sort((a: RedditPostInfo, b: RedditPostInfo) => 
      (b.virality_score || 0) - (a.virality_score || 0)
    )[0]

    // Get the full story data for the selected post
    const fullStoryData = stories.find((s: any) => s.id === topStory.id)

    console.log(`Selected unused story with virality score: ${topStory.virality_score}/100`)

    return {
      id: topStory.id,
      title: topStory.title,
      content: fullStoryData.selftext,
      author: topStory.author,
      score: topStory.score,
      num_comments: fullStoryData.num_comments,
      created_utc: fullStoryData.created_utc,
      subreddit: job.subreddit,
      virality_score: topStory.virality_score,
      permalink: topStory.permalink
    }

  } catch (error) {
    console.error('Error fetching from render backend:', error)
    
    // Fallback to direct Reddit API if render backend fails
    console.log('Falling back to direct Reddit API...')
    return await fetchFromRedditDirectly(job)
  }
}

async function fetchFromRedditDirectly(job: any) {
  try {
    const response = await fetch(`https://www.reddit.com/r/${job.subreddit}/top.json?limit=25&t=day`, {
      headers: {
        'User-Agent': 'VideoGenerator/1.0'
      }
    })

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
    console.log(`Fallback Reddit API: Found ${posts.length} posts, ${unusedPosts.length} are unused for user ${job.user_id}`)

    const suitablePosts = unusedPosts.filter((post: any) => {
      const originalPost = posts.find((p: any) => p.data.id === post.id)?.data
      if (!originalPost) return false
      
      return (
        originalPost.ups >= job.min_upvotes &&
        originalPost.num_comments >= job.min_comments &&
        (!job.exclude_nsfw || !originalPost.over_18) &&
        originalPost.selftext &&
        originalPost.selftext.length >= job.story_length_min &&
        originalPost.selftext.length <= job.story_length_max &&
        !originalPost.stickied &&
        !originalPost.distinguished
      )
    })

    if (suitablePosts.length === 0) {
      console.log('No unused suitable posts found in fallback')
      return null
    }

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
    console.error('Error with fallback Reddit API:', error)
    return null
  }
}

async function generateVideoForStory(story: any, job: any, profile: any = null) {
  try {
    // Get user's Google Drive tokens if not provided
    if (!profile) {
      const supabase = createServerClient()
      const { data: userProfile, error: profileError } = await supabase
        .from('user_profiles')
        .select('google_drive_access_token, google_drive_refresh_token')
        .eq('user_id', job.user_id)
        .single()

      if (profileError || !userProfile?.google_drive_access_token || !userProfile?.google_drive_refresh_token) {
        throw new Error('Google Drive tokens not found for user')
      }
      profile = userProfile
    }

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

    // Prepare form data to match the video generation API requirements
    const formData = new FormData()
    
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
        background: job.video_settings.videoBackground?.id || job.video_settings.background || 'minecraft',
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
    
    console.log('Debug - Raw job video_settings:', JSON.stringify(job.video_settings, null, 2))
    console.log('Debug - videoBackground check:', job.video_settings.videoBackground)
    console.log('Debug - backgroundVideo check:', job.video_settings.backgroundVideo)
    console.log('Generated video data:', JSON.stringify(videoData, null, 2))
    
    // Add the data as a blob (matching the expected format)
    formData.append('data', new Blob([JSON.stringify(videoData)], { type: 'application/json' }))
    
    // Add upload settings as separate form fields for Python backend compatibility
    formData.append('isAutomated', 'true')
    formData.append('jobName', job.name)
    
    // For automated jobs, generate a title card image using Puppeteer
    const tempDir = os.tmpdir()
    const outputPath = path.join(tempDir, `title-card-${Date.now()}.png`)

    // Generate the title card image
    await captureTitleCard({
      username: story.author,
      postTitle: story.title,
      upvotes: story.score.toString(),
      comments: story.num_comments.toString(),
      cardWidth: 800,
      showProfilePic: true,
      profileColor: '#FF4500',
      showTrophies: true,
      outputPath
    })

    // Read the generated image
    const imageBuffer = await readFile(outputPath)

    // Clean up the temporary file
    await unlink(outputPath)

    // Upload to Google Drive
    const imageBlob = new Blob([imageBuffer], { type: 'image/png' })
    const driveFormData = new FormData()
    driveFormData.append('file', imageBlob, 'title-card.png')
    driveFormData.append('userId', job.user_id)

    const uploadResponse = await fetch(`${getBaseUrl()}/api/drive/upload`, {
      method: 'POST',
      body: driveFormData
    })

    if (!uploadResponse.ok) {
      throw new Error('Failed to upload title card to Google Drive')
    }

    const { fileId } = await uploadResponse.json()

    // Call the existing video generation API
    const response = await fetch(`${getBaseUrl()}/api/video/generate`, {
      method: 'POST',
      body: formData
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Video generation failed: ${response.status} - ${errorText}`)
    }

    const result = await response.json()
    return {
      success: true,
      videoId: result.jobId
    }

  } catch (error) {
    console.error('Error generating video:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Video generation failed'
    }
  }
}

async function generateTitleCardImage(titleCardSettings: any, story: any) {
  try {
    // Generate HTML that exactly matches the React component structure
    const cardHtml = generateExactTitleCardHTML(titleCardSettings, story)
    
    // Call the render-html endpoint to convert HTML to image
    const response = await fetch(`${getBaseUrl()}/api/title-card/render`, {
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
  const profileColor = titleCardSettings.profileColor || '#FF4500';
  const showProfilePic = titleCardSettings.showProfilePic !== false;
  const cardWidth = titleCardSettings.cardWidth || 800;
  const showTrophies = titleCardSettings.showTrophies !== false;
  
  // Base64 encoded images (to avoid broken links)
  const redditAvatarBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAACXBIWXMAAAsTAAALEwEAmpwYAAADaklEQVR4nO2Yz2tTQRTFa2q1trXWVm1t1dZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1tZaW2uttbXW1trbtfEh9Q+QD/PgwWQy7817985Mki4uhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBC/FeSDUjbIK1HLKNdyJqRdSCqEesrZG3Iepb1CbINZhvWZtZR7E0pJSSJdZu1LusbZKvWb9g/QLaFbIvZBrUN6zjrKPamlBKSxLrNWpf1DbJV6zfsHyDbQrbFbIPajnWcdRR7U0oJSWLdZq3L+gbZqvUb9g+QbSHbYrZBbcc6zjqKvSmlhCSxbrPWZX2DbNX6DfsHyLaQbTHboLZjHWcdxd6UUkKSWLdZ67K+QbZq/Yb9A2RbyLaYbVDbsY6zjmJvSikhSazbrHVZ3yBbtX7D/gGyLWRbzDao7VjHWUexN6WUkCTWbda6rG+QrVq/Yf8A2RayLWYb1Has46yj2JtSSpeSDUjbkLUjakelFFXlAZnIv+L2R/7f8JVCPsSdlA0omlC+QZxpVU5mS9aWzDZYb8jvKPeglC1Zi7KFpkHmGsQ7lPUMZb/Q1ibZzqWWEpLE8g21hfx29w8Ct1q/KGUryy6y+/w+7/f5fd7P83q9nu93tGwt0w/lBCexPFu/q1K8nQ9C9xuy/VBKNXKmbY/Zt7NveJ/Q3mBrN8x+0D1QjusSdyEtK+QkKxYgOVtAz+gBHiQcW2wQK6Wtj6u3Ie3pxM1Ie0LrVtNXsw/kQjmcJJYvdTqb5Q2w/QFMK7IaZaOSbLI1RW6W2jN8B4qKlONT6yxE/kcpZ6rGXch6EhVrQNpNmfO9dJQ6+9Q6O2+b85R1BXuz9vSBL3+lT7jYBpbYN9oWi7EJFttLr3Pds15t9ZFGKUdc3IMSJhLJcGzxU9xm31+T7Kdwb9a+Q8ELfzOe8T6hv7fbX8Y3kN9h/d+S71EucRcJSb0kvT3WTEoaJ6+3m6z7lG1KQeLeHq93V7/fv+4L9KZZdyDVFiK7y7oH2afUOst6W6lj1rvgJ8QQJ3ehlDIlaY/ZwJvJKjv31LJLKb/qQfTnfY+6GaGUQwlZOH6H4lOJW5Cb5dg6+95PJoQQQgghhBBCCCGEEEIIIYQQQgih/+R0IvTc4+AzaHgtAAAAAElFTkSuQmCC';
  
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
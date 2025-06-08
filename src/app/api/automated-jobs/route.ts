import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { filterUnusedPostsForUser, filterUnusedPostsForUserServer, markPostAsUsed, type RedditPostInfo } from '@/lib/usedPosts'
import { fromZonedTime, toZonedTime, format } from 'date-fns-tz'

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
  const timeZone = 'America/New_York';

  // Handle legacy string format
  if (typeof frequency === 'string') {
    const now = new Date()
    switch (frequency) {
      case 'hourly':
        now.setHours(now.getHours() + 1)
        break
      case 'daily':
        now.setDate(now.getDate() + 1)
        break
      case 'weekly':
        now.setDate(now.getDate() + 7)
        break
      default:
        now.setDate(now.getDate() + 1) // Default to daily
    }
    return now.toISOString()
  }
  
  // Handle daily frequency based on user's clear logic
  if (frequency.type === 'daily' && frequency.dailyTimes?.length > 0) {
    const now = new Date();
    const nowInTargetTz = toZonedTime(now, timeZone);

    // 1. Sort the scheduled times chronologically
    const sortedTimes = frequency.dailyTimes.sort((a: string, b: string) => {
      const [aHour, aMinute] = a.split(':').map(Number);
      const [bHour, bMinute] = b.split(':').map(Number);
      return aHour * 60 + aMinute - (bHour * 60 + bMinute);
    });

    // 2. Find the next scheduled time for today
    const currentHour = nowInTargetTz.getHours();
    const currentMinute = nowInTargetTz.getMinutes();
    const currentTimeMinutes = currentHour * 60 + currentMinute;
    
    console.log(`Current time in ${timeZone}: ${currentHour}:${currentMinute} (${currentTimeMinutes} minutes)`);
    console.log(`Available time slots: ${JSON.stringify(sortedTimes)}`);
    
    // Find the next time slot that hasn't passed yet
    for (const time of sortedTimes) {
      const [hour, minute] = time.split(':').map(Number);
      const timeSlotMinutes = hour * 60 + minute;
      
      console.log(`Checking time slot ${hour}:${minute} (${timeSlotMinutes} minutes)`);
      
      // Skip times that have already passed or are currently running
      // Add a small buffer (30 seconds) to avoid skipping the next time if it's very close
      const isRunningOrPassed = timeSlotMinutes < currentTimeMinutes || 
                               (timeSlotMinutes === currentTimeMinutes && nowInTargetTz.getSeconds() > 30);
      
      if (isRunningOrPassed) {
        console.log(`  Skipping ${hour}:${minute} - already passed or currently running`);
        continue;
      }
      
      // Found next time slot today
      console.log(`  Found next time slot today: ${hour}:${minute}`);
      const todayCandidateStr = `${nowInTargetTz.getFullYear()}-${String(nowInTargetTz.getMonth() + 1).padStart(2, '0')}-${String(nowInTargetTz.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
      const todayUTC = fromZonedTime(todayCandidateStr, timeZone);
      
      console.log(`Found next run time for today: ${todayUTC.toISOString()}`);
      return todayUTC.toISOString();
    }

    // If all of today's times have passed -> pick the first time tomorrow
    const firstTimeTomorrow = sortedTimes[0];
    const [hour, minute] = firstTimeTomorrow.split(':').map(Number);
    const tomorrowInTargetTz = new Date(nowInTargetTz);
    tomorrowInTargetTz.setDate(tomorrowInTargetTz.getDate() + 1);
    
    const tomorrowCandidateStr = `${tomorrowInTargetTz.getFullYear()}-${String(tomorrowInTargetTz.getMonth() + 1).padStart(2, '0')}-${String(tomorrowInTargetTz.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
    const tomorrowUTC = fromZonedTime(tomorrowCandidateStr, timeZone);
    
    console.log(`All times passed for today. Scheduling for tomorrow: ${tomorrowUTC.toISOString()}`);
    return tomorrowUTC.toISOString();
  }

  // Fallback for weekly or other types (re-using previous weekly logic for now)
  if (frequency.type === 'weekly') {
    const nowInTargetTz = toZonedTime(new Date(), timeZone)
    const [targetHour, targetMinute] = frequency.weeklyTime!.split(':').map(Number)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const weeklyNextRuns: Date[] = []
    
    frequency.weeklyDays?.forEach((dayName: string) => {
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
    const API_BASE_URL = 'https://reddit-saas-backend.onrender.com'
    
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
        background: job.video_settings.videoBackground?.image || job.video_settings.videoBackground?.id || job.video_settings.background || 'minecraft',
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
      titleCard: job.title_card_settings || {
        username: story.author,
        postTitle: story.title,
        upvotes: story.score.toString(),
        comments: '0'
      },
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
    
    // For automated jobs, generate a title card image using the same render-html endpoint
    const titleCardImageData = await generateTitleCardImage(videoData.titleCard, story)
    if (titleCardImageData) {
      formData.append('titleCardImage', titleCardImageData, 'title-card.png')
    }
    
    // Call the existing video generation API
    const response = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/video/generate`, {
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
    // Generate HTML for the title card (similar to what RedditTitleCard component does)
    const cardHtml = generateTitleCardHTML(titleCardSettings, story)
    
    // Call the render-html endpoint to convert HTML to image
    const response = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/render-html`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        html: cardHtml,
        width: titleCardSettings.cardWidth || 800,
        height: 400, // Estimated height for title cards
        wait_time: 500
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

function generateTitleCardHTML(titleCardSettings: any, story: any) {
  // Generate HTML that matches the RedditTitleCard component structure
  const username = titleCardSettings.username || story.author
  const postTitle = story.title
  const upvotes = titleCardSettings.upvotes || story.score?.toString() || '0'
  const comments = titleCardSettings.comments || '0'
  const profileColor = titleCardSettings.profileColor || '#FF4500'
  const showProfilePic = titleCardSettings.showProfilePic !== false
  const cardWidth = titleCardSettings.cardWidth || 800
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: transparent;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
          }
          .reddit-card {
            background: white;
            border-radius: 8px;
            padding: 16px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            width: ${cardWidth}px;
            border: 1px solid #e5e5e5;
          }
          .card-header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
          }
          .profile-pic {
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background: ${profileColor};
          }
          .username {
            font-size: 12px;
            color: #666;
            font-weight: 500;
          }
          .post-title {
            font-size: 16px;
            font-weight: 500;
            color: #1a1a1b;
            line-height: 1.3;
            margin-bottom: 12px;
          }
          .card-footer {
            display: flex;
            align-items: center;
            gap: 16px;
            font-size: 12px;
            color: #787c82;
          }
          .vote-section {
            display: flex;
            align-items: center;
            gap: 4px;
          }
          .arrow-up {
            width: 16px;
            height: 16px;
            color: #ff4500;
          }
          .comments-section {
            display: flex;
            align-items: center;
            gap: 4px;
          }
        </style>
      </head>
      <body>
        <div class="reddit-card" data-title-card>
          <div class="card-header">
            ${showProfilePic ? `<div class="profile-pic"></div>` : ''}
            <span class="username">u/${username}</span>
          </div>
          <div class="post-title">${postTitle}</div>
          <div class="card-footer">
            <div class="vote-section">
              <svg class="arrow-up" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 4l8 8h-6v8h-4v-8H4l8-8z"/>
              </svg>
              <span>${upvotes}</span>
            </div>
            <div class="comments-section">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
              </svg>
              <span>${comments} comments</span>
            </div>
          </div>
        </div>
      </body>
    </html>
  `
} 
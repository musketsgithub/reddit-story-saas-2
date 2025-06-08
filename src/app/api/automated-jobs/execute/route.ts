import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { filterUnusedPostsForUser, filterUnusedPostsForUserServer, markPostAsUsed, type RedditPostInfo } from '@/lib/usedPosts'
import { uploadVideoWithFolderStructure } from '@/lib/googleDrive'
import { fromZonedTime, toZonedTime, format } from 'date-fns-tz'

// GET method for testing in browser
export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Automated Jobs Execute Endpoint',
    info: 'This endpoint processes due automated jobs. Use POST method to execute jobs.',
    usage: 'POST with Authorization: Bearer <CRON_SECRET> header'
  })
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient()
    
    // This endpoint should be called by a cron job or scheduled task
    // For security, you might want to add an API key check here
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Find jobs that are due to run
    const now = new Date().toISOString()
    const { data: dueJobs, error: fetchError } = await supabase
      .from('automated_jobs')
      .select('*')
      .eq('enabled', true)
      .lte('next_run_at', now)
      .limit(10) // Limit to prevent overload

    if (fetchError) {
      console.error('Error fetching due jobs:', fetchError)
      return NextResponse.json({ error: 'Failed to fetch due jobs' }, { status: 500 })
    }

    const results = []

    for (const job of dueJobs) {
      try {
        console.log(`Processing job: ${job.name} for subreddit: ${job.subreddit}`)
        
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
          continue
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
          continue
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

          results.push({
            jobId: job.id,
            jobName: job.name,
            status: 'completed',
            storyTitle: story.title,
            videoId: videoResult.videoId
          })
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

          results.push({
            jobId: job.id,
            jobName: job.name,
            status: 'failed',
            error: videoResult.error
          })
        }

        // Update job's last run and next run time
        await updateJobNextRunTime(supabase, job)

      } catch (error) {
        console.error(`Error processing job ${job.id}:`, error)
        results.push({
          jobId: job.id,
          jobName: job.name,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }

    return NextResponse.json({
      message: `Processed ${dueJobs.length} jobs`,
      results
    })

  } catch (error) {
    console.error('Error in job execution:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function fetchTopStoryFromSubreddit(job: any) {
  try {
    // Fetch top posts from Reddit (using the existing Reddit API logic)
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
    console.log(`Execute endpoint: Found ${posts.length} posts, ${unusedPosts.length} are unused for user ${job.user_id}`)

    // Filter unused posts based on job criteria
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
      console.log('No unused suitable posts found in execute endpoint')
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
    const jobId = crypto.randomUUID() // Use standard UUID format
    
    console.log(`Creating queued video job for automated job ${job.name}, story: ${story.title}`)

    // Generate title card image first
    const titleCardData = {
      ...job.title_card_settings,
      postTitle: story.title,
      username: story.author
    }
    
    const titleCardImage = await generateTitleCardImage(titleCardData, story)
    
    // Create video record in QUEUED status for your backend to process
    const { data: video, error: createError } = await supabase
      .from('videos')
      .insert({
        job_id: jobId,
        user_id: job.user_id,
        story_id: story.id,
        story_title: story.title,
        story_content: story.content,
        story_author: story.author,
        story_subreddit: story.subreddit,
        voice_id: job.voice_settings.voice_id,
        voice_name: job.voice_settings.name,
        background_music_id: job.video_settings.backgroundMusic?.id || '',
        background_music_name: job.video_settings.backgroundMusic?.name || '',
        background_music_url: job.video_settings.backgroundMusic?.url || '',
        background_music_volume: job.video_settings.backgroundMusic?.volume || 0,
        video_background: job.video_settings.videoBackground?.id || job.video_settings.background,
        video_format: 'mp4',
        video_quality: 'high',
        video_duration: 60,
        title_card: titleCardData,
        text_styling: job.text_styling_settings,
        automated_job_id: job.id, // Mark this as an automated job
        automated_job_name: job.name, // Include job name for reference
        status: 'queued', // QUEUED for your backend to process
        progress: 0
      })
      .select()
      .single()

    if (createError) {
      throw new Error(`Failed to create video record: ${createError.message}`)
    }

    // Upload title card image to Supabase storage if generated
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
        } else {
          console.log('Successfully uploaded title card image');
        }
      } catch (imageError) {
        console.error('Error processing title card image:', imageError);
      }
    } else {
      console.log('No title card image generated');
    }

    // Mark the Reddit post as used immediately for automated jobs
    try {
      const postInfo = {
        id: story.id,
        title: story.title,
        permalink: story.permalink,
        author: story.author,
        score: story.score,
        virality_score: story.virality_score, // Include virality score
        subreddit: story.subreddit
      }
      
      console.log(`Attempting to mark post as used:`, postInfo)
      
      const markResult = await markPostAsUsed(
        postInfo,
        job.user_id,
        jobId,
        'automated' // Mark as automated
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

    console.log(`Video job ${jobId} created in queued status for backend processing`)

    return {
      success: true,
      videoId: jobId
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
  const timeZone = 'America/New_York';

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
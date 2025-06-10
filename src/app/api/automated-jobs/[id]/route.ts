import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { fromZonedTime, toZonedTime, format } from 'date-fns-tz'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = createServerClient()
    
    // Get user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: job, error } = await supabase
      .from('automated_jobs')
      .select(`
        *,
        job_executions (
          id,
          status,
          started_at,
          completed_at,
          error_message,
          reddit_story_id,
          reddit_story_title,
          video_id
        )
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .single()

    if (error) {
      console.error('Error fetching job:', error)
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 })
      }
      return NextResponse.json({ error: 'Failed to fetch job' }, { status: 500 })
    }

    return NextResponse.json({ job })
  } catch (error) {
    console.error('Error in get job API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()
    const body = await request.json()
    const {
      name,
      subreddit,
      frequency,
      enabled,
      voiceSettings,
      videoSettings,
      titleCardSettings,
      textStylingSettings,
      minUpvotes,
      minComments,
      excludeNsfw,
      storyLengthMin,
      storyLengthMax
    } = body

    // Calculate new next run time if frequency changed
    let nextRunAt
    if (frequency) {
      nextRunAt = calculateNextRunTime(frequency)
    }

    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (subreddit !== undefined) updateData.subreddit = subreddit.replace(/^r\//, '')
    if (frequency !== undefined) updateData.frequency = frequency
    if (enabled !== undefined) updateData.enabled = enabled
    if (voiceSettings !== undefined) updateData.voice_settings = voiceSettings
    if (videoSettings !== undefined) updateData.video_settings = videoSettings
    if (titleCardSettings !== undefined) updateData.title_card_settings = titleCardSettings
    if (textStylingSettings !== undefined) updateData.text_styling_settings = textStylingSettings
    if (minUpvotes !== undefined) updateData.min_upvotes = minUpvotes
    if (minComments !== undefined) updateData.min_comments = minComments
    if (excludeNsfw !== undefined) updateData.exclude_nsfw = excludeNsfw
    if (storyLengthMin !== undefined) updateData.story_length_min = storyLengthMin
    if (storyLengthMax !== undefined) updateData.story_length_max = storyLengthMax
    if (nextRunAt) updateData.next_run_at = nextRunAt

    const { data: job, error } = await supabase
      .from('automated_jobs')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single()

    if (error) {
      console.error('Error updating job:', error)
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 })
      }
      return NextResponse.json({ error: 'Failed to update job' }, { status: 500 })
    }

    return NextResponse.json({ job })
  } catch (error) {
    console.error('Error in update job API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    const { error } = await supabase
      .from('automated_jobs')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)

    if (error) {
      console.error('Error deleting job:', error)
      return NextResponse.json({ error: 'Failed to delete job' }, { status: 500 })
    }

    return NextResponse.json({ message: 'Job deleted successfully' })
  } catch (error) {
    console.error('Error in delete job API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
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
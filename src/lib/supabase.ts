// lib/supabase.ts
import { createBrowserClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export const createClient = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

// Server-side client with service role key (bypasses RLS)
export const createServerClient = () =>
  createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )

// Video-related database types
export interface VideoRecord {
  id: string
  job_id: string
  user_id: string
  story_id: string
  story_title: string
  story_content: string
  story_author?: string
  story_subreddit: string
  voice_id: string
  voice_name: string
  background_music_id: string
  background_music_name: string
  background_music_url: string
  background_music_volume: number
  video_background: string
  video_format: string
  video_quality: string
  video_duration: number
  text_styling: any
  title_card: any
  is_automated: boolean
  automated_job_name?: string
  status: 'queued' | 'processing' | 'rendering' | 'completed' | 'failed'
  progress: number
  video_url?: string
  thumbnail_url?: string
  error_message?: string
  file_size_bytes?: number
  estimated_completion_time?: string
  created_at: string
  updated_at: string
  completed_at?: string
}

export interface VideoGenerationData {
  story: {
    id: string
    title: string
    content: string
    author?: string
    subreddit: string
    story_subreddit?: string
  }
  voice: {
    voice_id: string
    name: string
  }
  backgroundMusic: {
    id: string
    name: string
    url: string
    volume: number
  }
  video: {
    background: string
    format: string
    quality: string
    duration: number
  }
  textStyling: any
  titleCard: any
  userId: string
  createdAt: string
  googleDriveTokens?: {
    access_token: string
    refresh_token: string
  }
  uploadSettings?: {
    isAutomated: boolean
    jobName?: string  // For automated jobs to create job-specific folders
  }
}

// Video database operations
export const videoOperations = {
  // Create a new video generation job
  async createVideo(supabase: ReturnType<typeof createClient>, data: VideoGenerationData, jobId: string) {
    // Try creating with all fields first
    const { data: video, error } = await supabase
      .from('videos')
      .insert({
        job_id: jobId,
        user_id: data.userId,
        story_id: data.story.id,
        story_title: data.story.title,
        story_content: data.story.content,
        story_author: data.story.author,
        story_subreddit: data.story.story_subreddit || data.story.subreddit,
        voice_id: data.voice.voice_id,
        voice_name: data.voice.name,
        background_music_id: data.backgroundMusic.id,
        background_music_name: data.backgroundMusic.name,
        background_music_url: data.backgroundMusic.url,
        background_music_volume: data.backgroundMusic.volume,
        video_background: data.video.background,
        video_format: data.video.format,
        video_quality: data.video.quality,
        video_duration: data.video.duration,
        text_styling: data.textStyling,
        title_card: data.titleCard,
        is_automated: data.uploadSettings?.isAutomated || false,
        automated_job_name: data.uploadSettings?.jobName,
        status: 'queued',
        progress: 0
      })
      .select()
      .single()

    // If that fails due to missing columns, try without text_styling and title_card
    if (error && (error.message?.includes('text_styling') || error.message?.includes('title_card'))) {
      console.log('Falling back to basic video creation without text_styling/title_card columns')
      const { data: fallbackVideo, error: fallbackError } = await supabase
        .from('videos')
        .insert({
          job_id: jobId,
          user_id: data.userId,
          story_id: data.story.id,
          story_title: data.story.title,
          story_content: data.story.content,
          story_author: data.story.author,
          story_subreddit: data.story.story_subreddit || data.story.subreddit,
          voice_id: data.voice.voice_id,
          voice_name: data.voice.name,
          background_music_id: data.backgroundMusic.id,
          background_music_name: data.backgroundMusic.name,
          background_music_url: data.backgroundMusic.url,
          background_music_volume: data.backgroundMusic.volume,
          video_background: data.video.background,
          video_format: data.video.format,
          video_quality: data.video.quality,
          video_duration: data.video.duration,
          is_automated: data.uploadSettings?.isAutomated || false,
          automated_job_name: data.uploadSettings?.jobName,
          google_drive_tokens: data.googleDriveTokens,
          status: 'queued',
          progress: 0
        })
        .select()
        .single()
      
      return { data: fallbackVideo, error: fallbackError }
    }

    return { data: video, error }
  },

  // Get all videos for a user
  async getUserVideos(supabase: ReturnType<typeof createClient>, userId: string) {
    const { data: videos, error } = await supabase
      .from('videos')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    return { data: videos, error }
  },

  // Get a specific video by job ID
  async getVideoByJobId(supabase: ReturnType<typeof createClient>, jobId: string) {
    const { data: video, error } = await supabase
      .from('videos')
      .select('*')
      .eq('job_id', jobId)
      .single()

    return { data: video, error }
  },

  // Update video status and progress
  async updateVideoStatus(
    supabase: ReturnType<typeof createClient>, 
    jobId: string, 
    updates: {
      status?: VideoRecord['status']
      progress?: number
      video_url?: string
      thumbnail_url?: string
      error_message?: string
      file_size_bytes?: number
      completed_at?: string
      updated_at?: string
      google_drive_file_id?: string
      google_drive_sharing_url?: string
      google_drive_folder_id?: string
      google_drive_file_name?: string
    }
  ) {
    const { data: video, error } = await supabase
      .from('videos')
      .update(updates)
      .eq('job_id', jobId)
      .select()
      .single()

    return { data: video, error }
  },

  // Delete a video
  async deleteVideo(supabase: ReturnType<typeof createClient>, jobId: string) {
    const { error } = await supabase
      .from('videos')
      .delete()
      .eq('job_id', jobId)

    return { error }
  },

  // Check if user has any active video generations
  async hasActiveGenerations(supabase: ReturnType<typeof createClient>, userId: string) {
    const { data: videos, error } = await supabase
      .from('videos')
      .select('id')
      .eq('user_id', userId)
      .in('status', ['queued', 'processing', 'rendering'])
      .limit(1)

    if (error) {
      console.error('Error checking active generations:', error)
      return { hasActive: false, error }
    }

    return { hasActive: videos && videos.length > 0, error: null }
  }
}
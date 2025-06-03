// lib/supabase.ts
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export const createClient = () =>
  createSupabaseClient(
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
  voice_speed: number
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
  }
  voice: {
    voice_id: string
    name: string
    speed: number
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
}

// Video database operations
export const videoOperations = {
  // Create a new video generation job
  async createVideo(supabase: ReturnType<typeof createClient>, data: VideoGenerationData, jobId: string) {
    const { data: video, error } = await supabase
      .from('videos')
      .insert({
        job_id: jobId,
        user_id: data.userId,
        story_id: data.story.id,
        story_title: data.story.title,
        story_content: data.story.content,
        story_author: data.story.author,
        story_subreddit: data.story.subreddit,
        voice_id: data.voice.voice_id,
        voice_name: data.voice.name,
        voice_speed: data.voice.speed,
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
        status: 'queued',
        progress: 0
      })
      .select()
      .single()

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

  // Clear all videos for a user
  async clearUserVideos(supabase: ReturnType<typeof createClient>, userId: string) {
    const { error } = await supabase
      .from('videos')
      .delete()
      .eq('user_id', userId)

    return { error }
  }
}
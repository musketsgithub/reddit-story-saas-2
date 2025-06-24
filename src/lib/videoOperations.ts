import { SupabaseClient, PostgrestError } from '@supabase/supabase-js'

// Define the shape of the video generation data
interface VideoGenerationData {
  story: {
    id: string;
    title: string;
    content: string;
    author?: string;
    story_subreddit: string;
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
  titleCard: any;
  userId: string;
}

export const videoOperations = {
  /**
   * Creates a new video record in the database.
   */
  async createVideo(supabase: SupabaseClient, data: VideoGenerationData, jobId: string) {
    const { story, voice, backgroundMusic, video, titleCard, userId } = data;
    
    const { data: videoRecord, error } = await supabase
      .from('videos')
      .insert({
        job_id: jobId,
        user_id: userId,
        status: 'queued',
        story_id: story.id,
        story_title: story.title,
        story_content: story.content,
        story_author: story.author,
        story_subreddit: story.story_subreddit,
        voice_id: voice.voice_id,
        voice_name: voice.name,
        background_music_id: backgroundMusic.id,
        background_music_name: backgroundMusic.name,
        background_music_url: backgroundMusic.url,
        background_music_volume: backgroundMusic.volume,
        video_format: video.format,
        video_quality: video.quality,
        video_background: video.background,
        video_duration: video.duration,
        title_card: titleCard,
        progress: 0,
      })
      .select()
      .single();

    return { data: videoRecord, error };
  },

  /**
   * Updates an existing video record.
   */
  async updateVideo(supabase: SupabaseClient, jobId: string, updates: Record<string, any>): Promise<{ data: any; error: PostgrestError | null }> {
    const { data, error } = await supabase
      .from('videos')
      .update(updates)
      .eq('job_id', jobId)
      .select()
      .single();

    if (error) {
      console.error(`Error updating video record for job ${jobId}:`, error);
    }

    return { data, error };
  },

  async getActiveGenerations(supabase: SupabaseClient, userId: string) {
    const { data, error } = await supabase
      .from('videos')
      .select()
      .eq('user_id', userId)
      .eq('status', 'active');

    if (error) {
      console.error(`Error getting active generations for user ${userId}:`, error);
    }

    return { data, error };
  },

  /**
   * Checks if a user has any active video generations.
   */
  async hasActiveGenerations(supabase: SupabaseClient, userId: string) {
    const { data, error, count } = await supabase
      .from('videos')
      .select('*', { count: 'exact', head: true })
      .in('status', ['queued', 'processing']);

    if (error) {
      console.error('Error checking for active generations:', error);
      return false;
    }

    return (count ?? 0) > 0;
  }
} 
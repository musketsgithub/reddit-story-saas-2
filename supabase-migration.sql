-- Create videos table for Reddit Video Creator SaaS
-- Run this in your Supabase SQL Editor

-- Enable RLS (Row Level Security)
CREATE TABLE IF NOT EXISTS public.videos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    job_id TEXT UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Story information
    story_id TEXT NOT NULL,
    story_title TEXT NOT NULL,
    story_content TEXT NOT NULL,
    story_author TEXT,
    story_subreddit TEXT NOT NULL,
    
    -- Generation settings
    voice_id TEXT NOT NULL,
    voice_name TEXT NOT NULL,
    voice_speed REAL DEFAULT 1.0,
    
    background_music_id TEXT NOT NULL,
    background_music_name TEXT NOT NULL,
    background_music_url TEXT NOT NULL,
    background_music_volume REAL DEFAULT 0.5,
    
    video_background TEXT NOT NULL,
    video_format TEXT NOT NULL,
    video_quality TEXT NOT NULL,
    video_duration INTEGER NOT NULL,
    
    -- Text styling (JSON)
    text_styling JSONB NOT NULL,
    
    -- Title card settings (JSON)
    title_card JSONB NOT NULL,
    
    -- Generation status
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'rendering', 'completed', 'failed')),
    progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
    
    -- URLs for completed videos
    video_url TEXT,
    thumbnail_url TEXT,
    
    -- Error information
    error_message TEXT,
    
    -- Metadata
    file_size_bytes BIGINT,
    estimated_completion_time TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_videos_user_id ON public.videos(user_id);
CREATE INDEX IF NOT EXISTS idx_videos_job_id ON public.videos(job_id);
CREATE INDEX IF NOT EXISTS idx_videos_status ON public.videos(status);
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON public.videos(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Users can only see their own videos
CREATE POLICY "Users can view their own videos" 
    ON public.videos FOR SELECT 
    USING (auth.uid() = user_id);

-- Users can only insert their own videos
CREATE POLICY "Users can insert their own videos" 
    ON public.videos FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

-- Users can only update their own videos
CREATE POLICY "Users can update their own videos" 
    ON public.videos FOR UPDATE 
    USING (auth.uid() = user_id);

-- Users can only delete their own videos
CREATE POLICY "Users can delete their own videos" 
    ON public.videos FOR DELETE 
    USING (auth.uid() = user_id);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_videos_updated_at 
    BEFORE UPDATE ON public.videos 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column(); 
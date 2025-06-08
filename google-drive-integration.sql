-- Google Drive Integration Migration
-- Adds Google Drive folder structure and file tracking

-- Create user_profiles table for Google Drive integration
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  google_drive_access_token TEXT,
  google_drive_refresh_token TEXT,
  google_drive_connected BOOLEAN DEFAULT FALSE,
  reddit_stories_folder_id TEXT,
  manual_jobs_folder_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add Google Drive columns to videos table
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS google_drive_file_id TEXT;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS google_drive_sharing_url TEXT;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS google_drive_folder_id TEXT;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS google_drive_file_name TEXT;

-- Add Google Drive folder to automated jobs table
ALTER TABLE public.automated_jobs ADD COLUMN IF NOT EXISTS google_drive_folder_id TEXT;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_videos_google_drive_file_id ON public.videos(google_drive_file_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON public.user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_google_drive_connected ON public.user_profiles(google_drive_connected);
CREATE INDEX IF NOT EXISTS idx_automated_jobs_google_drive_folder ON public.automated_jobs(google_drive_folder_id);

-- Create a table to track Google Drive operations (optional - for debugging)
CREATE TABLE IF NOT EXISTS public.google_drive_operations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_type VARCHAR(50) NOT NULL, -- 'upload', 'create_folder', 'delete'
  file_id TEXT,
  folder_id TEXT,
  file_name TEXT,
  operation_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'success', 'failed'
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Enable RLS on new tables
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_drive_operations ENABLE ROW LEVEL SECURITY;

-- User profiles policies
CREATE POLICY "Users can view own profile" ON public.user_profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile" ON public.user_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE USING (auth.uid() = user_id);

-- Google Drive operations policies
CREATE POLICY "Users can view own Google Drive operations" ON public.google_drive_operations
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own Google Drive operations" ON public.google_drive_operations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Updated updated_at trigger for user_profiles
CREATE OR REPLACE FUNCTION update_user_profiles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON public.user_profiles 
    FOR EACH ROW 
    EXECUTE FUNCTION update_user_profiles_updated_at();

-- Index for the operations table
CREATE INDEX IF NOT EXISTS idx_google_drive_operations_user_id ON public.google_drive_operations(user_id);
CREATE INDEX IF NOT EXISTS idx_google_drive_operations_status ON public.google_drive_operations(operation_status); 
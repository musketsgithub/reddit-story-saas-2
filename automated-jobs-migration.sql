-- Automated Jobs Migration
-- This adds support for scheduled Reddit story fetching and video generation

-- Create automated_jobs table
CREATE TABLE IF NOT EXISTS automated_jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  subreddit VARCHAR(100) NOT NULL,
  frequency VARCHAR(50) NOT NULL, -- 'daily', 'weekly', 'hourly'
  enabled BOOLEAN DEFAULT true,
  last_run_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Job settings (stored as JSON)
  voice_settings JSONB NOT NULL DEFAULT '{}',
  video_settings JSONB NOT NULL DEFAULT '{}',
  title_card_settings JSONB NOT NULL DEFAULT '{}',
  text_styling_settings JSONB NOT NULL DEFAULT '{}',
  
  -- Filtering options
  min_upvotes INTEGER DEFAULT 100,
  min_comments INTEGER DEFAULT 10,
  exclude_nsfw BOOLEAN DEFAULT true,
  story_length_min INTEGER DEFAULT 100, -- minimum character count
  story_length_max INTEGER DEFAULT 5000, -- maximum character count
  
  UNIQUE(user_id, name)
);

-- Create job_executions table to track job runs
CREATE TABLE IF NOT EXISTS job_executions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID REFERENCES automated_jobs(id) ON DELETE CASCADE,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'running', 'completed', 'failed'
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  
  -- Generated content info
  reddit_story_id VARCHAR(50),
  reddit_story_title TEXT,
  video_id TEXT REFERENCES videos(job_id),
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_automated_jobs_user_id ON automated_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_automated_jobs_enabled ON automated_jobs(enabled);
CREATE INDEX IF NOT EXISTS idx_automated_jobs_next_run ON automated_jobs(next_run_at) WHERE enabled = true;
CREATE INDEX IF NOT EXISTS idx_job_executions_job_id ON job_executions(job_id);
CREATE INDEX IF NOT EXISTS idx_job_executions_status ON job_executions(status);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_automated_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_automated_jobs_updated_at
  BEFORE UPDATE ON automated_jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_automated_jobs_updated_at();

-- RLS (Row Level Security) policies
ALTER TABLE automated_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_executions ENABLE ROW LEVEL SECURITY;

-- Users can only see their own jobs
CREATE POLICY "Users can view own automated jobs" ON automated_jobs
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own automated jobs" ON automated_jobs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own automated jobs" ON automated_jobs
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own automated jobs" ON automated_jobs
  FOR DELETE USING (auth.uid() = user_id);

-- Users can see executions for their jobs
CREATE POLICY "Users can view own job executions" ON job_executions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM automated_jobs 
      WHERE automated_jobs.id = job_executions.job_id 
      AND automated_jobs.user_id = auth.uid()
    )
  ); 
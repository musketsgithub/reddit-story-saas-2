-- Add progress tracking columns to videos table
ALTER TABLE videos ADD COLUMN IF NOT EXISTS current_stage TEXT DEFAULT 'queued';
ALTER TABLE videos ADD COLUMN IF NOT EXISTS progress_details JSONB DEFAULT '{}';
ALTER TABLE videos ADD COLUMN IF NOT EXISTS last_progress_update TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_videos_status_progress ON videos(status, progress);
CREATE INDEX IF NOT EXISTS idx_videos_user_status ON videos(user_id, status);

-- Update existing records to have the new fields
UPDATE videos 
SET current_stage = CASE 
  WHEN status = 'queued' THEN 'Waiting to start'
  WHEN status = 'processing' THEN 'Processing video'
  WHEN status = 'completed' THEN 'Video ready'
  WHEN status = 'failed' THEN 'Processing failed'
  ELSE 'Unknown'
END
WHERE current_stage IS NULL;

-- Add RLS policies for the new columns (if RLS is enabled)
-- These columns should be readable by the video owner
-- No additional policies needed since they use the same access pattern as the videos table 
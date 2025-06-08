-- Fix Used Posts Schema - Allow same post to be used by different users
-- This migration fixes the issue where posts used by one user cannot be used by other users

-- First, drop the existing unique constraint on reddit_post_id
ALTER TABLE used_posts DROP CONSTRAINT IF EXISTS used_posts_reddit_post_id_key;

-- Add a composite unique constraint to prevent the same user from using the same post twice
-- but allow different users to use the same post
ALTER TABLE used_posts ADD CONSTRAINT used_posts_user_post_unique 
  UNIQUE (reddit_post_id, used_by_user_id);

-- Update the mark_reddit_post_used function to handle the new constraint
CREATE OR REPLACE FUNCTION mark_reddit_post_used(
  post_id TEXT,
  post_url TEXT,
  subreddit_name TEXT,
  title TEXT,
  author_name TEXT DEFAULT NULL,
  score INTEGER DEFAULT NULL,
  virality INTEGER DEFAULT NULL,
  user_id UUID DEFAULT NULL,
  job_id TEXT DEFAULT NULL,
  post_source TEXT DEFAULT 'manual'
)
RETURNS UUID AS $$
DECLARE
  result_id UUID;
BEGIN
  INSERT INTO used_posts (
    reddit_post_id,
    reddit_post_url,
    subreddit,
    post_title,
    post_author,
    post_score,
    virality_score,
    used_by_user_id,
    video_job_id,
    source
  ) VALUES (
    post_id,
    post_url,
    subreddit_name,
    title,
    author_name,
    score,
    virality,
    COALESCE(user_id, auth.uid()),
    job_id,
    post_source
  )
  ON CONFLICT (reddit_post_id, used_by_user_id) DO NOTHING
  RETURNING id INTO result_id;
  
  RETURN result_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update the view to better reflect per-user usage stats
-- Drop and recreate the view to change the column structure
DROP VIEW IF EXISTS used_posts_stats;

CREATE VIEW used_posts_stats AS
SELECT 
  subreddit,
  COUNT(*) as total_used,
  COUNT(CASE WHEN source = 'manual' THEN 1 END) as manual_count,
  COUNT(CASE WHEN source = 'automated' THEN 1 END) as automated_count,
  COUNT(DISTINCT used_by_user_id) as unique_users,
  MAX(used_at) as last_used,
  AVG(virality_score) as avg_virality_score
FROM used_posts 
GROUP BY subreddit
ORDER BY total_used DESC; 
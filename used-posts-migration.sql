-- Used Posts Migration
-- This tracks all Reddit posts that have been used for video generation
-- to prevent duplicate content in both manual and automated workflows

-- Create used_posts table
CREATE TABLE IF NOT EXISTS used_posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reddit_post_id VARCHAR(50) NOT NULL UNIQUE, -- Reddit post ID (unique across all users)
  reddit_post_url VARCHAR(255) NOT NULL, -- Full Reddit URL 
  subreddit VARCHAR(100) NOT NULL,
  post_title TEXT NOT NULL,
  post_author VARCHAR(50),
  post_score INTEGER,
  virality_score INTEGER,
  used_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  video_job_id TEXT, -- Reference to the video that used this post
  used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  source VARCHAR(20) DEFAULT 'manual' CHECK (source IN ('manual', 'automated')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_used_posts_reddit_id ON used_posts(reddit_post_id);
CREATE INDEX IF NOT EXISTS idx_used_posts_subreddit ON used_posts(subreddit);
CREATE INDEX IF NOT EXISTS idx_used_posts_used_at ON used_posts(used_at DESC);
CREATE INDEX IF NOT EXISTS idx_used_posts_user_id ON used_posts(used_by_user_id);
CREATE INDEX IF NOT EXISTS idx_used_posts_source ON used_posts(source);

-- Enable Row Level Security (though we'll mainly use this for global tracking)
ALTER TABLE used_posts ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Users can only see their own used posts
CREATE POLICY "Users can view their own used posts" ON used_posts
  FOR SELECT USING (auth.uid() = used_by_user_id);

CREATE POLICY "Users can insert used posts" ON used_posts
  FOR INSERT WITH CHECK (auth.uid() = used_by_user_id);

CREATE POLICY "Users can update their own used posts" ON used_posts
  FOR UPDATE USING (auth.uid() = used_by_user_id);

-- Function to check if a Reddit post has been used before by a specific user
CREATE OR REPLACE FUNCTION is_reddit_post_used_by_user(post_id TEXT, user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM used_posts 
    WHERE reddit_post_id = post_id 
    AND used_by_user_id = user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark a Reddit post as used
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
  ON CONFLICT (reddit_post_id) DO NOTHING
  RETURNING id INTO result_id;
  
  RETURN result_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- View to get usage statistics
CREATE OR REPLACE VIEW used_posts_stats AS
SELECT 
  subreddit,
  COUNT(*) as total_used,
  COUNT(CASE WHEN source = 'manual' THEN 1 END) as manual_count,
  COUNT(CASE WHEN source = 'automated' THEN 1 END) as automated_count,
  MAX(used_at) as last_used,
  AVG(virality_score) as avg_virality_score
FROM used_posts 
GROUP BY subreddit
ORDER BY total_used DESC; 
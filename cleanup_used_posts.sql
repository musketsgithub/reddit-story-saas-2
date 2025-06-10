-- Clean up used_posts entries for deleted videos
-- Run this in Supabase SQL Editor

-- First, let's see what we're dealing with
SELECT 
    up.id,
    up.reddit_post_id,
    up.post_title,
    up.video_job_id,
    up.subreddit,
    CASE 
        WHEN v.job_id IS NULL THEN 'ORPHANED (video deleted)'
        ELSE 'OK (video exists)'
    END as status
FROM used_posts up
LEFT JOIN videos v ON up.video_job_id = v.job_id
ORDER BY up.used_at DESC;

-- Delete orphaned used_posts (where video no longer exists)
DELETE FROM used_posts 
WHERE video_job_id NOT IN (
    SELECT job_id FROM videos WHERE job_id IS NOT NULL
);

-- Verify cleanup
SELECT COUNT(*) as remaining_used_posts FROM used_posts; 
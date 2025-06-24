-- Automated Jobs Credit Integration
-- Updates the automated jobs system to handle credit checking and skipped executions

-- Add 'skipped' status to job_executions table
ALTER TABLE public.job_executions 
DROP CONSTRAINT IF EXISTS job_executions_status_check;

ALTER TABLE public.job_executions 
ADD CONSTRAINT job_executions_status_check 
CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped'));

-- Add credit-related columns to automated_jobs table for better tracking
ALTER TABLE public.automated_jobs ADD COLUMN IF NOT EXISTS minimum_credits_required INTEGER DEFAULT 25;
ALTER TABLE public.automated_jobs ADD COLUMN IF NOT EXISTS last_credit_check TIMESTAMPTZ;
ALTER TABLE public.automated_jobs ADD COLUMN IF NOT EXISTS credit_warnings_sent INTEGER DEFAULT 0;

-- Create index for credit-related queries
CREATE INDEX IF NOT EXISTS idx_automated_jobs_credit_check ON public.automated_jobs(user_id, minimum_credits_required);

-- Function to check if user has sufficient credits for automated job
CREATE OR REPLACE FUNCTION check_automated_job_credits(
  p_user_id UUID,
  p_minimum_required INTEGER DEFAULT 25
) RETURNS TABLE(
  has_sufficient_credits BOOLEAN,
  current_balance INTEGER,
  shortfall INTEGER
) AS $$
DECLARE
  user_balance INTEGER;
BEGIN
  -- Get current balance
  SELECT COALESCE(credit_balance, 0) INTO user_balance
  FROM public.user_profiles 
  WHERE user_id = p_user_id;
  
  -- If no profile exists, treat as 0 balance
  IF user_balance IS NULL THEN
    user_balance := 0;
  END IF;
  
  -- Return results
  RETURN QUERY SELECT 
    user_balance >= p_minimum_required,
    user_balance,
    GREATEST(0, p_minimum_required - user_balance);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get automated jobs that need credit warnings
CREATE OR REPLACE FUNCTION get_jobs_needing_credit_warnings()
RETURNS TABLE(
  job_id UUID,
  job_name VARCHAR,
  user_id UUID,
  current_balance INTEGER,
  shortfall INTEGER,
  next_run_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    aj.id,
    aj.name,
    aj.user_id,
    COALESCE(up.credit_balance, 0) as current_balance,
    GREATEST(0, aj.minimum_credits_required - COALESCE(up.credit_balance, 0)) as shortfall,
    aj.next_run_at
  FROM public.automated_jobs aj
  LEFT JOIN public.user_profiles up ON aj.user_id = up.user_id
  WHERE aj.enabled = true
    AND aj.next_run_at <= NOW() + INTERVAL '24 hours' -- Jobs running in next 24 hours
    AND COALESCE(up.credit_balance, 0) < aj.minimum_credits_required
    AND (aj.credit_warnings_sent < 3 OR aj.last_credit_check < NOW() - INTERVAL '24 hours'); -- Limit warning frequency
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update RLS policies for new columns
-- (No additional policies needed as the existing ones cover the new columns)

-- Create a view for job execution summary with credit context
CREATE OR REPLACE VIEW automated_job_summary AS
SELECT 
  aj.id,
  aj.name,
  aj.user_id,
  aj.subreddit,
  aj.enabled,
  aj.next_run_at,
  aj.minimum_credits_required,
  aj.credit_warnings_sent,
  aj.last_credit_check,
  COALESCE(up.credit_balance, 0) as current_balance,
  CASE 
    WHEN COALESCE(up.credit_balance, 0) >= aj.minimum_credits_required THEN 'sufficient'
    WHEN COALESCE(up.credit_balance, 0) >= (aj.minimum_credits_required * 0.5) THEN 'low'
    ELSE 'insufficient'
  END as credit_status,
  -- Recent execution stats
  (SELECT COUNT(*) FROM job_executions je WHERE je.job_id = aj.id AND je.status = 'completed' AND je.started_at > NOW() - INTERVAL '7 days') as completed_last_7_days,
  (SELECT COUNT(*) FROM job_executions je WHERE je.job_id = aj.id AND je.status = 'failed' AND je.started_at > NOW() - INTERVAL '7 days') as failed_last_7_days,
  (SELECT COUNT(*) FROM job_executions je WHERE je.job_id = aj.id AND je.status = 'skipped' AND je.started_at > NOW() - INTERVAL '7 days') as skipped_last_7_days,
  -- Last execution info
  (SELECT je.status FROM job_executions je WHERE je.job_id = aj.id ORDER BY je.started_at DESC LIMIT 1) as last_execution_status,
  (SELECT je.started_at FROM job_executions je WHERE je.job_id = aj.id ORDER BY je.started_at DESC LIMIT 1) as last_execution_time
FROM automated_jobs aj
LEFT JOIN user_profiles up ON aj.user_id = up.user_id;

-- Note: Views cannot have RLS policies directly. 
-- The view will inherit permissions from the underlying tables (automated_jobs and user_profiles)
-- which already have proper RLS policies in place. 
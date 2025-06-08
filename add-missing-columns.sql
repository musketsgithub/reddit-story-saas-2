-- Add missing columns to existing videos table
-- Run this in your Supabase SQL Editor

-- Add text_styling column if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='videos' AND column_name='text_styling') THEN
        ALTER TABLE public.videos ADD COLUMN text_styling JSONB NOT NULL DEFAULT '{}';
    END IF;
END $$;

-- Add title_card column if it doesn't exist  
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='videos' AND column_name='title_card') THEN
        ALTER TABLE public.videos ADD COLUMN title_card JSONB NOT NULL DEFAULT '{}';
    END IF;
END $$;

-- Verify the columns were added
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'videos' 
AND column_name IN ('text_styling', 'title_card')
ORDER BY column_name; 
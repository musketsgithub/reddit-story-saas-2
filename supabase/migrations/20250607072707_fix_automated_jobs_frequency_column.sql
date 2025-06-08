-- Fix automated_jobs frequency column to allow longer JSON objects
-- Current issue: frequency JSON can be ~85+ characters but column is limited to VARCHAR(50)

ALTER TABLE automated_jobs 
ALTER COLUMN frequency TYPE TEXT;

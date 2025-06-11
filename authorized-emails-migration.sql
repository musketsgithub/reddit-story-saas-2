-- Authorized Emails Migration
-- This creates a table to manage authorized email addresses dynamically

-- Create authorized_emails table
CREATE TABLE IF NOT EXISTS public.authorized_emails (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true,
  notes TEXT -- Optional field for admin notes
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_authorized_emails_email ON public.authorized_emails(email);
CREATE INDEX IF NOT EXISTS idx_authorized_emails_active ON public.authorized_emails(is_active);

-- Enable Row Level Security
ALTER TABLE public.authorized_emails ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Only authenticated users can read (for checking authorization)
-- In practice, we'll bypass RLS in server-side functions for authorization checks
CREATE POLICY "Anyone can check email authorization" ON public.authorized_emails
  FOR SELECT USING (true);

-- Only specific admin users can manage the list (we'll handle this in the app logic)
CREATE POLICY "Admin can manage authorized emails" ON public.authorized_emails
  FOR ALL USING (
    auth.jwt() ->> 'email' = 'isaiahhoussou2@gmail.com' -- Replace with your admin email
  );

-- Insert initial authorized email(s)
INSERT INTO public.authorized_emails (email, notes) 
VALUES 
  ('isaiahhoussou2@gmail.com', 'Initial admin user')
ON CONFLICT (email) DO NOTHING;

-- Function to check if an email is authorized (can be called from server-side)
CREATE OR REPLACE FUNCTION public.is_email_authorized(check_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER -- This allows the function to bypass RLS
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM public.authorized_emails 
    WHERE LOWER(email) = LOWER(check_email) 
    AND is_active = true
  );
END;
$$;

-- Function to add authorized email (for admin use)
CREATE OR REPLACE FUNCTION public.add_authorized_email(
  new_email TEXT,
  admin_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result_id UUID;
BEGIN
  -- Check if caller is authorized (you can modify this logic)
  IF NOT public.is_email_authorized(auth.jwt() ->> 'email') THEN
    RAISE EXCEPTION 'Unauthorized to add emails';
  END IF;
  
  INSERT INTO public.authorized_emails (email, added_by, notes)
  VALUES (LOWER(new_email), auth.uid(), admin_notes)
  RETURNING id INTO result_id;
  
  RETURN result_id;
END;
$$;

-- Function to remove authorized email
CREATE OR REPLACE FUNCTION public.remove_authorized_email(target_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if caller is authorized
  IF NOT public.is_email_authorized(auth.jwt() ->> 'email') THEN
    RAISE EXCEPTION 'Unauthorized to remove emails';
  END IF;
  
  UPDATE public.authorized_emails 
  SET is_active = false 
  WHERE LOWER(email) = LOWER(target_email);
  
  RETURN FOUND;
END;
$$; 
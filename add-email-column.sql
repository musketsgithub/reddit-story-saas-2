-- Add missing columns to user_profiles
DO $$ 
BEGIN
    -- Add email column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'email') THEN
        ALTER TABLE user_profiles ADD COLUMN email TEXT;
    END IF;
    
    -- Add full_name column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'full_name') THEN
        ALTER TABLE user_profiles ADD COLUMN full_name TEXT;
    END IF;
END $$;

-- Update existing records with data from auth.users if possible
UPDATE user_profiles 
SET 
    email = COALESCE(user_profiles.email, auth_users.email),
    full_name = COALESCE(user_profiles.full_name, auth_users.raw_user_meta_data->>'full_name')
FROM auth.users as auth_users 
WHERE user_profiles.user_id = auth_users.id;

SELECT 'Missing columns added successfully!' as result; 
-- Fix credit packages data with all required columns

-- First, let's see what columns exist
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'credit_packages' 
ORDER BY ordinal_position;

-- Add any missing columns
DO $$ 
BEGIN
    -- Add price_cents column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'price_cents') THEN
        ALTER TABLE credit_packages ADD COLUMN price_cents INTEGER;
    END IF;
END $$;

-- Update existing records to have price_cents values
UPDATE credit_packages 
SET price_cents = ROUND(price * 100)
WHERE price_cents IS NULL AND price IS NOT NULL;

-- Delete any existing packages to start fresh
DELETE FROM credit_packages;

-- Insert the correct packages with all required fields
INSERT INTO credit_packages (
    name, 
    description, 
    credits, 
    bonus_credits, 
    price, 
    price_cents,
    currency,
    is_popular, 
    is_active,
    sort_order
) VALUES
('Starter', 'Perfect for trying out the platform', 500, 0, 5.00, 500, 'usd', FALSE, TRUE, 1),
('Creator', 'Great for regular content creation', 1500, 100, 15.00, 1500, 'usd', TRUE, TRUE, 2),
('Pro', 'Ideal for serious content creators', 3000, 300, 30.00, 3000, 'usd', FALSE, TRUE, 3),
('Enterprise', 'For high-volume video generation', 10000, 1500, 100.00, 10000, 'usd', FALSE, TRUE, 4);

-- Verify the data is correct
SELECT 
  id,
  name,
  description,
  credits,
  bonus_credits,
  (credits + COALESCE(bonus_credits, 0)) as total_credits,
  price,
  price_cents,
  '$' || price::text as price_display,
  currency,
  is_popular,
  is_active,
  sort_order
FROM credit_packages 
ORDER BY sort_order;

SELECT 'Credit packages updated successfully with all columns!' as result; 
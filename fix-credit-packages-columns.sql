-- Fix missing columns in credit_packages table

-- Add missing columns if they don't exist
DO $$ 
BEGIN
    -- Add price column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'price') THEN
        ALTER TABLE credit_packages ADD COLUMN price DECIMAL(10,2) NOT NULL DEFAULT 0.00;
    END IF;
    
    -- Add currency column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'currency') THEN
        ALTER TABLE credit_packages ADD COLUMN currency VARCHAR(3) DEFAULT 'usd';
    END IF;
    
    -- Add is_popular column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'is_popular') THEN
        ALTER TABLE credit_packages ADD COLUMN is_popular BOOLEAN DEFAULT FALSE;
    END IF;
    
    -- Add is_active column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'is_active') THEN
        ALTER TABLE credit_packages ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
    
    -- Add sort_order column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'sort_order') THEN
        ALTER TABLE credit_packages ADD COLUMN sort_order INTEGER DEFAULT 0;
    END IF;
    
    -- Add created_at column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'created_at') THEN
        ALTER TABLE credit_packages ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    
    -- Add bonus_credits column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'credit_packages' AND column_name = 'bonus_credits') THEN
        ALTER TABLE credit_packages ADD COLUMN bonus_credits INTEGER DEFAULT 0;
    END IF;
END $$;

-- Now insert the default packages (only if table is empty)
INSERT INTO credit_packages (name, description, credits, bonus_credits, price, is_popular, sort_order)
SELECT * FROM (VALUES
    ('Starter', 'Perfect for trying out the platform', 500, 0, 5.00, FALSE, 1),
    ('Creator', 'Great for regular content creation', 1500, 100, 15.00, TRUE, 2),
    ('Pro', 'Ideal for serious content creators', 3000, 300, 30.00, FALSE, 3),
    ('Enterprise', 'For high-volume video generation', 10000, 1500, 100.00, FALSE, 4)
) AS v(name, description, credits, bonus_credits, price, is_popular, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM credit_packages);

-- Update any existing records that might have NULL prices
UPDATE credit_packages 
SET price = 5.00 
WHERE price IS NULL OR price = 0;

SELECT 'Credit packages table fixed successfully!' as result; 
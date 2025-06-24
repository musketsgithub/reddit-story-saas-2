-- Safe Credit Payment System Migration
-- This version checks if objects exist before creating them

-- Create credit_transactions table if it doesn't exist
CREATE TABLE IF NOT EXISTS credit_transactions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('purchase', 'spend', 'bonus')),
    amount INTEGER NOT NULL, -- Positive for additions, negative for deductions
    balance_after INTEGER NOT NULL,
    description TEXT,
    reference_id TEXT, -- For linking to payments, video generations, etc.
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create payments table if it doesn't exist
CREATE TABLE IF NOT EXISTS payments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    stripe_session_id TEXT UNIQUE,
    stripe_payment_intent_id TEXT,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'usd',
    credits_purchased INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    payment_method_type VARCHAR(20), -- 'card', 'apple_pay', etc.
    metadata JSONB DEFAULT '{}',
    package_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create credit_packages table if it doesn't exist
CREATE TABLE IF NOT EXISTS credit_packages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    credits INTEGER NOT NULL,
    bonus_credits INTEGER DEFAULT 0,
    price DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'usd',
    is_popular BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add new columns to user_profiles if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'credit_balance') THEN
        ALTER TABLE user_profiles ADD COLUMN credit_balance INTEGER DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'total_credits_purchased') THEN
        ALTER TABLE user_profiles ADD COLUMN total_credits_purchased INTEGER DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'total_credits_spent') THEN
        ALTER TABLE user_profiles ADD COLUMN total_credits_spent INTEGER DEFAULT 0;
    END IF;
END $$;

-- Create or replace the update_user_credits function
CREATE OR REPLACE FUNCTION update_user_credits(
    p_user_id UUID,
    p_amount INTEGER,
    p_transaction_type VARCHAR(20),
    p_description TEXT DEFAULT NULL,
    p_reference_id TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'
)
RETURNS TABLE(new_balance INTEGER, transaction_id UUID) AS $$
DECLARE
    current_balance INTEGER;
    new_bal INTEGER;
    trans_id UUID;
BEGIN
    -- Get current balance with row lock
    SELECT credit_balance INTO current_balance 
    FROM user_profiles 
    WHERE user_id = p_user_id 
    FOR UPDATE;
    
    IF current_balance IS NULL THEN
        RAISE EXCEPTION 'User profile not found for user_id: %', p_user_id;
    END IF;
    
    -- Calculate new balance
    new_bal := current_balance + p_amount;
    
    -- Prevent negative balance for spend transactions
    IF p_transaction_type = 'spend' AND new_bal < 0 THEN
        RAISE EXCEPTION 'Insufficient credits. Current: %, Required: %', current_balance, ABS(p_amount);
    END IF;
    
    -- Update user balance
    UPDATE user_profiles 
    SET 
        credit_balance = new_bal,
        total_credits_purchased = CASE 
            WHEN p_transaction_type IN ('purchase', 'bonus') 
            THEN total_credits_purchased + p_amount 
            ELSE total_credits_purchased 
        END,
        total_credits_spent = CASE 
            WHEN p_transaction_type = 'spend' 
            THEN total_credits_spent + ABS(p_amount) 
            ELSE total_credits_spent 
        END,
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    -- Insert transaction record
    INSERT INTO credit_transactions (
        user_id, 
        transaction_type, 
        amount, 
        balance_after, 
        description, 
        reference_id, 
        metadata
    ) VALUES (
        p_user_id, 
        p_transaction_type, 
        p_amount, 
        new_bal, 
        p_description, 
        p_reference_id, 
        p_metadata
    ) RETURNING id INTO trans_id;
    
    RETURN QUERY SELECT new_bal, trans_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create or replace the calculate_video_credits function
CREATE OR REPLACE FUNCTION calculate_video_credits(
    p_title_text TEXT,
    p_story_text TEXT
)
RETURNS INTEGER AS $$
DECLARE
    total_chars INTEGER;
    credit_cost INTEGER;
BEGIN
    -- Calculate total character count
    total_chars := LENGTH(COALESCE(p_title_text, '')) + LENGTH(COALESCE(p_story_text, ''));
    
    -- Calculate credits needed (25 credits per 1000 characters, minimum 1 credit)
    credit_cost := GREATEST(1, CEIL(total_chars / 1000.0) * 25);
    
    RETURN credit_cost;
END;
$$ LANGUAGE plpgsql;

-- Insert default credit packages (only if table is empty)
INSERT INTO credit_packages (name, description, credits, bonus_credits, price, is_popular, sort_order)
SELECT * FROM (VALUES
    ('Starter', 'Perfect for trying out the platform', 500, 0, 5.00, FALSE, 1),
    ('Creator', 'Great for regular content creation', 1500, 100, 15.00, TRUE, 2),
    ('Pro', 'Ideal for serious content creators', 3000, 300, 30.00, FALSE, 3),
    ('Enterprise', 'For high-volume video generation', 10000, 1500, 100.00, FALSE, 4)
) AS v(name, description, credits, bonus_credits, price, is_popular, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM credit_packages);

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_type ON credit_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at ON credit_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_session_id ON payments(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- Enable RLS on tables
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_packages ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (with conflict handling)
DO $$ 
BEGIN
    -- Credit transactions policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'credit_transactions' AND policyname = 'Users can view own credit transactions') THEN
        CREATE POLICY "Users can view own credit transactions" ON credit_transactions
            FOR SELECT USING (auth.uid() = user_id);
    END IF;
    
    -- Payments policies  
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payments' AND policyname = 'Users can view own payments') THEN
        CREATE POLICY "Users can view own payments" ON payments
            FOR SELECT USING (auth.uid() = user_id);
    END IF;
    
    -- Credit packages policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'credit_packages' AND policyname = 'Anyone can view active packages') THEN
        CREATE POLICY "Anyone can view active packages" ON credit_packages
            FOR SELECT USING (is_active = TRUE);
    END IF;
END $$; 
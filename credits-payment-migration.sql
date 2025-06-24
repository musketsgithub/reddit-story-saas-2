-- Credits and Payment System Migration
-- Adds credit balance, transactions, and payment tracking

-- Add credit columns to user_profiles table
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS credit_balance INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS total_credits_purchased INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS total_credits_spent INTEGER DEFAULT 0;

-- Create credit_transactions table to track all credit movements
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
      transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('purchase', 'spend', 'bonus')),
  amount INTEGER NOT NULL, -- Positive for additions, negative for deductions
  balance_after INTEGER NOT NULL,
  description TEXT NOT NULL,
  reference_id TEXT, -- video job_id, payment_id, etc.
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create payments table to track Stripe payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  stripe_payment_intent_id TEXT UNIQUE NOT NULL,
  stripe_customer_id TEXT,
  amount_cents INTEGER NOT NULL, -- Amount in cents
  currency VARCHAR(3) DEFAULT 'usd',
  credits_purchased INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  payment_method_type VARCHAR(20), -- 'card', 'apple_pay', etc.
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  failure_reason TEXT
);

-- Create credit_packages table for predefined credit packages
CREATE TABLE IF NOT EXISTS public.credit_packages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  credits INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,
  currency VARCHAR(3) DEFAULT 'usd',
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  bonus_credits INTEGER DEFAULT 0, -- Extra credits for bulk purchases
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default credit packages
INSERT INTO public.credit_packages (name, description, credits, price_cents, display_order, bonus_credits) VALUES
('Starter Pack', 'Perfect for trying out our service', 500, 500, 1, 0), -- $5 for 500 credits
('Creator Pack', 'Great for regular content creators', 1500, 1500, 2, 100), -- $15 for 1500 + 100 bonus = 1600 credits
('Pro Pack', 'Best value for power users', 3000, 3000, 3, 300), -- $30 for 3000 + 300 bonus = 3300 credits
('Enterprise', 'For heavy usage and teams', 10000, 10000, 4, 1500); -- $100 for 10000 + 1500 bonus = 11500 credits

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON public.credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_type ON public.credit_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at ON public.credit_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_payment_intent_id ON public.payments(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

-- Enable RLS on new tables
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_packages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credit_transactions
CREATE POLICY "Users can view own credit transactions" ON public.credit_transactions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service can insert credit transactions" ON public.credit_transactions
  FOR INSERT WITH CHECK (true); -- Allow service to insert transactions

-- RLS Policies for payments
CREATE POLICY "Users can view own payments" ON public.payments
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service can manage payments" ON public.payments
  FOR ALL WITH CHECK (true); -- Allow service to manage payments

-- RLS Policies for credit_packages (read-only for users)
CREATE POLICY "Everyone can view active credit packages" ON public.credit_packages
  FOR SELECT USING (is_active = true);

-- Function to safely update user credit balance
CREATE OR REPLACE FUNCTION update_user_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_transaction_type VARCHAR(20),
  p_description TEXT,
  p_reference_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
) RETURNS TABLE(new_balance INTEGER, transaction_id UUID) AS $$
DECLARE
  current_balance INTEGER;
  new_balance_val INTEGER;
  transaction_id_val UUID;
BEGIN
  -- Get current balance with row lock to prevent race conditions
  SELECT credit_balance INTO current_balance
  FROM public.user_profiles 
  WHERE user_id = p_user_id
  FOR UPDATE;
  
  -- Handle case where user profile doesn't exist
  IF current_balance IS NULL THEN
    -- Create user profile with initial balance
    INSERT INTO public.user_profiles (user_id, credit_balance)
    VALUES (p_user_id, GREATEST(0, p_amount))
    ON CONFLICT (user_id) DO UPDATE SET
      credit_balance = GREATEST(0, user_profiles.credit_balance + p_amount);
    
    current_balance := GREATEST(0, p_amount);
  ELSE
    -- Calculate new balance
    new_balance_val := GREATEST(0, current_balance + p_amount);
    
    -- Update user balance
    UPDATE public.user_profiles 
    SET 
      credit_balance = new_balance_val,
      total_credits_purchased = CASE 
        WHEN p_transaction_type = 'purchase' THEN total_credits_purchased + p_amount
        ELSE total_credits_purchased
      END,
      total_credits_spent = CASE 
        WHEN p_transaction_type = 'spend' THEN total_credits_spent + ABS(p_amount)
        ELSE total_credits_spent
      END
    WHERE user_id = p_user_id;
    
    current_balance := new_balance_val;
  END IF;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (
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
    current_balance, 
    p_description, 
    p_reference_id, 
    p_metadata
  ) RETURNING id INTO transaction_id_val;
  
  -- Return results
  RETURN QUERY SELECT current_balance, transaction_id_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate credit cost for video generation
CREATE OR REPLACE FUNCTION calculate_video_credits(
  p_title_text TEXT,
  p_story_text TEXT
) RETURNS INTEGER AS $$
DECLARE
  total_chars INTEGER;
  credit_cost INTEGER;
BEGIN
  -- Calculate total character count (title + story)
  total_chars := COALESCE(LENGTH(p_title_text), 0) + COALESCE(LENGTH(p_story_text), 0);
  
  -- Calculate cost: $0.25 per 1000 characters
  -- 1 credit = $0.01, so 25 credits per 1000 characters
  credit_cost := CEILING(total_chars::DECIMAL / 1000 * 25);
  
  -- Minimum charge of 1 credit
  RETURN GREATEST(1, credit_cost);
END;
$$ LANGUAGE plpgsql;

-- Add updated_at trigger for credit_packages
CREATE OR REPLACE FUNCTION update_credit_packages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_credit_packages_updated_at
  BEFORE UPDATE ON public.credit_packages
  FOR EACH ROW
  EXECUTE FUNCTION update_credit_packages_updated_at(); 
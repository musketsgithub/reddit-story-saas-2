-- Fix credit packages data with correct pricing and credits

-- First, delete any existing packages to start fresh
DELETE FROM credit_packages;

-- Insert the correct packages
INSERT INTO credit_packages (name, description, credits, bonus_credits, price, is_popular, sort_order) VALUES
('Starter', 'Perfect for trying out the platform', 500, 0, 5.00, FALSE, 1),
('Creator', 'Great for regular content creation', 1500, 100, 15.00, TRUE, 2),
('Pro', 'Ideal for serious content creators', 3000, 300, 30.00, FALSE, 3),
('Enterprise', 'For high-volume video generation', 10000, 1500, 100.00, FALSE, 4);

-- Verify the data is correct
SELECT 
  id,
  name,
  description,
  credits,
  bonus_credits,
  (credits + COALESCE(bonus_credits, 0)) as total_credits,
  price,
  '$' || price::text as price_display,
  currency,
  is_popular,
  is_active,
  sort_order
FROM credit_packages 
ORDER BY sort_order;

SELECT 'Credit packages updated successfully!' as result; 
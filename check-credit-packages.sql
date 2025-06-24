-- Check current credit packages data
SELECT 
  id,
  name,
  description,
  credits,
  bonus_credits,
  (credits + COALESCE(bonus_credits, 0)) as total_credits,
  price,
  currency,
  is_popular,
  is_active,
  sort_order
FROM credit_packages 
ORDER BY sort_order;

-- Also check if the packages match what we expect
SELECT 
  'Expected vs Actual' as check_type,
  CASE 
    WHEN EXISTS(SELECT 1 FROM credit_packages WHERE name = 'Starter' AND credits = 500 AND price = 5.00) 
    THEN '✅ Starter package correct'
    ELSE '❌ Starter package incorrect'
  END as starter_check,
  CASE 
    WHEN EXISTS(SELECT 1 FROM credit_packages WHERE name = 'Creator' AND credits = 1500 AND bonus_credits = 100 AND price = 15.00) 
    THEN '✅ Creator package correct'
    ELSE '❌ Creator package incorrect'
  END as creator_check,
  CASE 
    WHEN EXISTS(SELECT 1 FROM credit_packages WHERE name = 'Pro' AND credits = 3000 AND bonus_credits = 300 AND price = 30.00) 
    THEN '✅ Pro package correct'
    ELSE '❌ Pro package incorrect'
  END as pro_check,
  CASE 
    WHEN EXISTS(SELECT 1 FROM credit_packages WHERE name = 'Enterprise' AND credits = 10000 AND bonus_credits = 1500 AND price = 100.00) 
    THEN '✅ Enterprise package correct'
    ELSE '❌ Enterprise package incorrect'
  END as enterprise_check; 
# Production Stripe Setup Guide

## 🚀 Going Live with Stripe Payments

### **Step 1: Activate Stripe Account**
1. Complete business verification in Stripe dashboard
2. Provide required tax/business information
3. Activate your account for live payments

### **Step 2: Switch to Live Mode**
1. In Stripe dashboard, toggle **"View test data"** to **OFF**
2. You're now in **Live Mode** (real money!)

### **Step 3: Get Live API Keys**
1. Go to **Developers** → **API Keys**
2. Copy your **Live Secret Key** (starts with `sk_live_`)
3. **Never commit these to Git!**

### **Step 4: Set Up Production Webhooks**
1. Go to **Developers** → **Webhooks**
2. Click **Add endpoint**
3. URL: `https://yourdomain.com/api/stripe/webhook`
4. Events to select:
   - `checkout.session.completed`
   - `payment_intent.payment_failed`
5. Copy the **webhook signing secret**

### **Step 5: Update Environment Variables**
```bash
# Production .env (Vercel/Railway/etc)
STRIPE_SECRET_KEY=sk_live_your_actual_live_key
STRIPE_WEBHOOK_SECRET=whsec_your_actual_webhook_secret

# Remove test variables
# STRIPE_SECRET_KEY=sk_test_... ❌ Remove this
```

### **Step 6: Enable Webhook Processing**
Since you now have a real domain, you can switch back to webhook-based processing for maximum reliability.

Update your success page to use webhooks AND frontend processing:

```typescript
// In production, webhooks will handle most payments
// Frontend processing is backup for edge cases
```

### **Step 7: Test with Real Cards**
- Use your own real credit card for testing
- Make small test purchases ($0.50) to verify everything works
- Check that credits are added correctly
- Verify webhook events appear in Stripe dashboard

### **Step 8: Monitor Production**
1. **Stripe Dashboard** → **Payments** (monitor transactions)
2. **Stripe Dashboard** → **Webhooks** (check for failures)
3. **Your app logs** (check for errors)
4. **Supabase logs** (verify database operations)

### **Step 9: Set Up Alerts**
- **Stripe email notifications** for failed payments
- **Webhook failure notifications**
- **Application monitoring** (Sentry, LogRocket, etc.)

### **Security Checklist**
- ✅ All secrets in environment variables (not code)
- ✅ HTTPS enabled on production domain
- ✅ Webhook signature verification enabled
- ✅ Database RLS policies active
- ✅ No test data mixed with production

### **Common Production Issues**
1. **Webhook timeouts** - Ensure your API responds within 10 seconds
2. **CORS errors** - Configure proper domain whitelist
3. **Rate limiting** - Handle Stripe API rate limits
4. **Failed webhooks** - Monitor webhook delivery in dashboard

### **Rollback Plan**
If something goes wrong:
1. **Disable webhook endpoint** in Stripe dashboard
2. **Revert to frontend-only processing** temporarily
3. **Fix issues** then re-enable webhooks
4. **Process any missed payments** manually if needed

### **Success Metrics to Monitor**
- **Payment success rate** (should be >95%)
- **Webhook delivery rate** (should be >99%)
- **Credit addition accuracy** (should be 100%)
- **User complaints** (should be minimal)

---

**Remember: In production, real money is involved! Test thoroughly before going live.** 💰 
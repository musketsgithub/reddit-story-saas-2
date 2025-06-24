# Stripe Setup Guide

This guide will help you set up Stripe payments for the credit system.

## 1. Create a Stripe Account

1. Go to [https://stripe.com](https://stripe.com) and create an account
2. Complete the account verification process
3. Navigate to the dashboard

## 2. Get API Keys

1. In your Stripe dashboard, go to **Developers** → **API keys**
2. Copy the following keys:
   - **Publishable key** (starts with `pk_test_` for test mode)
   - **Secret key** (starts with `sk_test_` for test mode)

## 3. Skip Webhooks for Now (Localhost Testing)

**For local development**, we'll skip webhooks since Stripe can't reach localhost. Instead, we process payments when users return to the success page.

**Note**: You can add webhooks later when you deploy to production for extra reliability.

## 4. Environment Variables

Add these to your `.env.local` file:

```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
```

## 5. Test the Integration

1. Start your development server: `npm run dev`
2. Go to `/credits` page
3. Try purchasing a credit package
4. Use Stripe's test card numbers:
   - **Success**: `4242 4242 4242 4242`
   - **Decline**: `4000 0000 0000 0002`
   - Use any future expiry date, any CVC, and any postal code

## 6. Database Migration

Make sure you've run the credit system migration:

```sql
-- Run this in your Supabase SQL editor
-- The migration file is: credits-payment-migration.sql
```

## 7. Production Setup

When ready for production:

1. **Activate your Stripe account** (complete business verification)
2. **Switch to live mode** in Stripe dashboard
3. **Get live API keys** (start with `pk_live_` and `sk_live_`)
4. **Update webhook endpoint** to your production URL
5. **Update environment variables** with live keys

## Important Security Notes

- ⚠️ **Never expose secret keys** in client-side code
- ⚠️ **Always validate webhook signatures** (already implemented)
- ⚠️ **Use HTTPS in production** for webhook endpoints
- ⚠️ **Store sensitive data** only in server-side environment variables

## Troubleshooting

### Common Issues:

1. **Webhook not working**:
   - Check the endpoint URL in Stripe dashboard
   - Verify webhook secret in environment variables
   - Check server logs for webhook errors

2. **Payment not adding credits**:
   - Check webhook events are being received
   - Verify database functions are working
   - Check Supabase logs for RPC errors

3. **Checkout session fails**:
   - Verify API keys are correct
   - Check if test mode keys match test/live environment
   - Ensure user is authenticated

### Testing Webhooks Locally:

Use Stripe CLI to forward webhooks to localhost:

```bash
# Install Stripe CLI
# Then forward events to your local server
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Support

For issues with this implementation, check:
1. Server logs for detailed error messages
2. Stripe dashboard for payment/webhook logs
3. Supabase logs for database errors

For Stripe-specific issues, see [Stripe Documentation](https://stripe.com/docs). 
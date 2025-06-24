# Reddit Video SaaS

A SaaS platform for automatically generating videos from Reddit stories with AI-powered voiceover and title cards.

## Features

- 🎬 **Video Generation**: Convert Reddit stories into engaging videos
- 🗣️ **AI Voiceover**: Multiple voice options via OpenAI and ElevenLabs
- 🎨 **Custom Title Cards**: Beautiful, customizable title cards
- 🤖 **Automated Jobs**: Schedule automatic video generation
- 💳 **Credit System**: Pay-per-use pricing with Stripe integration
- 📊 **Dashboard**: Manage videos, jobs, and account settings
- 📁 **Google Drive**: Automatic video uploads to Google Drive

## Getting Started

### Prerequisites

- Node.js 18+
- Supabase account
- Stripe account (for payments)
- OpenAI API key
- Google Drive API credentials

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Set up environment variables (see `.env.example`)
4. Run database migrations in Supabase
5. Configure Stripe (see `STRIPE_SETUP.md`)
6. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Configuration

### Database Setup

1. Create a Supabase project
2. Run the migration files in this order:
   - `credits-payment-migration.sql`
   - `automated-jobs-credit-integration.sql`
   - Other migration files as needed

### Stripe Payment Setup

See `STRIPE_SETUP.md` for detailed Stripe configuration instructions.

### Environment Variables

Required environment variables:

```bash
# Database
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Stripe
STRIPE_SECRET_KEY=sk_test_your_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# OpenAI
OPENAI_API_KEY=your_openai_api_key

# And more...
```

## Usage

1. **Sign up/Login** with Google OAuth
2. **Purchase credits** via Stripe checkout
3. **Select a subreddit** and story
4. **Customize** video settings and voiceover
5. **Generate video** (costs credits)
6. **Download** or access via Google Drive

## API Endpoints

- `/api/credits/*` - Credit management and Stripe integration
- `/api/video/*` - Video generation and status
- `/api/reddit/*` - Reddit API integration
- `/api/automated-jobs/*` - Scheduled video generation

## Credit System

- **Pricing**: $0.25 per 1,000 characters (≈$0.20 per minute)
- **Credit Packages**: Bulk discounts available
- **Usage**: 20-30 credits per typical video
- **Real-time**: Cost preview before generation

## Deploy on Vercel

1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy

For detailed deployment setup, see Vercel's [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying).

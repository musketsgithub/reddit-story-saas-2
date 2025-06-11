// Simple Reddit OAuth for app-only authentication
// This avoids the low rate limits for anonymous requests

let cachedToken: string | null = null
let tokenExpiry: number = 0

export async function getRedditAccessToken(): Promise<string | null> {
  // Return cached token if still valid
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken
  }

  try {
    const clientId = process.env.REDDIT_CLIENT_ID
    const clientSecret = process.env.REDDIT_CLIENT_SECRET
    
    if (!clientId || !clientSecret) {
      console.warn('Reddit client credentials not configured, using anonymous requests')
      console.log('Missing env vars:', { 
        hasClientId: !!clientId, 
        hasClientSecret: !!clientSecret 
      })
      return null
    }

    // Reddit OAuth2 client credentials flow
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    
    const response = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Failed to get Reddit access token:', {
        status: response.status,
        statusText: response.statusText,
        error: errorText
      })
      return null
    }

    const data = await response.json()
    
    cachedToken = data.access_token
    // Reddit tokens typically expire in 1 hour, cache for 55 minutes to be safe
    tokenExpiry = Date.now() + (55 * 60 * 1000)
    
    console.log('Successfully obtained Reddit access token')
    return cachedToken
    
  } catch (error) {
    console.error('Error getting Reddit access token:', error)
    return null
  }
}

export async function makeAuthenticatedRedditRequest(url: string): Promise<Response> {
  const token = await getRedditAccessToken()
  
  const headers: Record<string, string> = {
    'User-Agent': 'web:reddit-story-saas:v2.0.0 (by /u/reddit-story-saas)',
    'Accept': 'application/json',
    'Accept-Language': 'en-US,en;q=0.9'
  }
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
    console.log('Making authenticated Reddit API request')
  } else {
    console.log('Making anonymous Reddit API request (may be rate limited)')
  }
  
  return fetch(url, { headers })
} 
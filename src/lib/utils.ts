/**
 * Get the base URL for internal API calls
 * Works in both development and production (Vercel)
 */
export function getBaseUrl(): string {
  // In production on Vercel
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  
  // Custom NEXTAUTH_URL (for production or custom domains)
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL;
  }
  
  // Development fallback
  return 'http://localhost:3000';
} 
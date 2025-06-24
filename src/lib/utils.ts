/**
 * Get the base URL for internal API calls
 * Works in both development and production (Vercel)
 */
export function getBaseUrl(): string {
  // In production on Vercel, use the production domain
  if (process.env.VERCEL_ENV === 'production') {
    return 'https://reddit-story-saas-2.vercel.app';
  }

  // Custom NEXTAUTH_URL (for production or custom domains)
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL;
  }

  // For preview deployments, use VERCEL_URL
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  // Development fallback
  return 'http://localhost:3000';
}

export function generateUniqueVideoFilename(title: string): string {
  // Sanitize the title to remove characters that are invalid in filenames
  const sanitizedTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with a single one
    .substring(0, 50); // Truncate to a reasonable length

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  return `${sanitizedTitle}-${timestamp}.mp4`;
}



import { createServerClient } from '@/lib/supabase'

export async function getGoogleDriveTokensForUser(userId: string): Promise<{ access_token: string; refresh_token: string } | null> {
  const supabase = createServerClient();
  
  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('google_drive_access_token, google_drive_refresh_token')
    .eq('user_id', userId)
    .single();

  if (error) {
    console.error(`Error fetching Google Drive tokens for user ${userId}:`, error);
    return null;
  }

  if (profile && profile.google_drive_access_token && profile.google_drive_refresh_token) {
    return {
      access_token: profile.google_drive_access_token,
      refresh_token: profile.google_drive_refresh_token,
    };
  }

  return null;
} 
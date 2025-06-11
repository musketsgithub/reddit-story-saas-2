// lib/auth.ts
import { User as AuthUser } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase'

export interface AuthContextType extends AuthState {
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  isAuthorized: boolean
}

export interface AuthState {
  user: AuthUser | null
  loading: boolean
}

// Server-side function to check if email is authorized (bypasses RLS)
export const isEmailAuthorizedServer = async (email: string | undefined): Promise<boolean> => {
  if (!email) return false
  
  try {
    const supabase = createServerClient()
    const { data, error } = await supabase
      .rpc('is_email_authorized', { check_email: email })
    
    if (error) {
      console.error('Error checking email authorization:', error)
      return false
    }
    
    return data === true
  } catch (error) {
    console.error('Error in isEmailAuthorizedServer:', error)
    return false
  }
}

// Client-side function to check if email is authorized
export const isEmailAuthorized = async (email: string | undefined): Promise<boolean> => {
  if (!email) return false
  
  try {
    // For client-side, we'll create a simple API endpoint
    const response = await fetch(`/api/auth/check-email?email=${encodeURIComponent(email)}`)
    const result = await response.json()
    return result.authorized === true
  } catch (error) {
    console.error('Error checking email authorization:', error)
    return false
  }
}

// Helper function to check if current user is authorized (async version)
export const isUserAuthorized = async (user: AuthUser | null): Promise<boolean> => {
  return user ? await isEmailAuthorized(user.email) : false
}

// Helper function to get user display name
export const getUserDisplayName = (user: AuthUser | null): string => {
  if (!user) return ''

  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email ||
    'User'
  )
}

// Admin function to add authorized email
export const addAuthorizedEmail = async (email: string, notes?: string): Promise<boolean> => {
  try {
    const response = await fetch('/api/auth/admin/add-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, notes })
    })
    
    return response.ok
  } catch (error) {
    console.error('Error adding authorized email:', error)
    return false
  }
}

// Admin function to remove authorized email
export const removeAuthorizedEmail = async (email: string): Promise<boolean> => {
  try {
    const response = await fetch('/api/auth/admin/remove-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    })
    
    return response.ok
  } catch (error) {
    console.error('Error removing authorized email:', error)
    return false
  }
}

// Function to get all authorized emails (admin only)
export const getAuthorizedEmails = async (): Promise<Array<{id: string, email: string, added_at: string, notes?: string}>> => {
  try {
    const response = await fetch('/api/auth/admin/list-emails')
    const result = await response.json()
    return result.emails || []
  } catch (error) {
    console.error('Error fetching authorized emails:', error)
    return []
  }
}

// Helper function to get user avatar
export const getUserAvatar = (user: AuthUser | null): string => {
  if (!user) return '/default-avatar.png'

  return user.user_metadata?.avatar_url || '/default-avatar.png'
}
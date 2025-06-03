// lib/auth.ts
import { User } from '@supabase/supabase-js'

export interface AuthUser extends User {
  // Add any additional user properties you want to use
}

export interface AuthState {
  user: AuthUser | null
  loading: boolean
}

export interface AuthContextType extends AuthState {
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

// Helper function to check if user is authenticated
export const isAuthenticated = (user: AuthUser | null): boolean => {
  return !!user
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

// Helper function to get user avatar
export const getUserAvatar = (user: AuthUser | null): string => {
  if (!user) return '/default-avatar.png'

  return user.user_metadata?.avatar_url || '/default-avatar.png'
}
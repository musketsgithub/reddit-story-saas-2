// lib/auth.ts
import { User as AuthUser } from '@supabase/supabase-js'

// Centralized list of authorized email addresses
export const ALLOWED_EMAILS = ['isaiahhoussou2@gmail.com']

export interface AuthState {
  user: AuthUser | null
  loading: boolean
}

export interface AuthContextType extends AuthState {
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  isAuthorized: boolean
}

// Helper function to check if user email is authorized
export const isEmailAuthorized = (email: string | undefined): boolean => {
  if (!email) return false
  return ALLOWED_EMAILS.includes(email.toLowerCase())
}

// Helper function to check if current user is authorized
export const isUserAuthorized = (user: AuthUser | null): boolean => {
  return user ? isEmailAuthorized(user.email) : false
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

// Helper function to add new authorized email (for easy management)
export const addAuthorizedEmail = (email: string): void => {
  console.warn('To add new authorized email, update ALLOWED_EMAILS in src/lib/auth.ts')
  console.log('Email to add:', email.toLowerCase())
}

// Log current authorized emails (for debugging)
export const getAuthorizedEmails = (): string[] => {
  return [...ALLOWED_EMAILS]
}

// Helper function to get user avatar
export const getUserAvatar = (user: AuthUser | null): string => {
  if (!user) return '/default-avatar.png'

  return user.user_metadata?.avatar_url || '/default-avatar.png'
}
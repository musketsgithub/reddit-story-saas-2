'use client'

import { createContext, useContext, useEffect, useState, useMemo } from 'react'
import { User, AuthChangeEvent } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase'

type AuthContextType = {
  user: User | null
  loading: boolean
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  isAuthorized: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  
  // Memoize the Supabase client to prevent multiple instances
  const supabase = useMemo(() => createClient(), [])

  // Function to check authorization with fallback
  const checkAuthorization = async (currentUser: User | null) => {
    if (!currentUser?.email) {
      setIsAuthorized(false)
      return false
    }

    try {
      const response = await fetch(`/api/auth/check-email?email=${encodeURIComponent(currentUser.email)}`)
      
      if (!response.ok) {
        console.warn('Authorization check failed, assuming unauthorized for security')
        setIsAuthorized(false)
        return false
      }
      
      const result = await response.json()
      const authorized = result.authorized === true
      setIsAuthorized(authorized)
      return authorized
    } catch (error) {
      console.error('Error checking authorization:', error)
      // On error, we'll assume unauthorized for security
      // But in development, we might want to be more lenient
      const isDevelopment = process.env.NODE_ENV === 'development'
      if (isDevelopment) {
        console.warn('Development mode: Authorization check failed, allowing access')
        setIsAuthorized(true)
        return true
      } else {
        console.warn('Production mode: Authorization check failed, denying access')
        setIsAuthorized(false)
        return false
      }
    }
  }

  useEffect(() => {
    const getSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        
        if (error) {
          console.error('Error getting session:', error)
          setUser(null)
          setIsAuthorized(false)
          setLoading(false)
          return
        }
        
        const currentUser = session?.user ?? null
        setUser(currentUser)
        
        // Check authorization only once on initial load
        if (currentUser) {
          await checkAuthorization(currentUser)
        } else {
          setIsAuthorized(false)
        }
        setLoading(false)
      } catch (error) {
        console.error('Error in getSession:', error)
        setUser(null)
        setIsAuthorized(false)
        setLoading(false)
      }
    }

    getSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event)
        try {
          const currentUser = session?.user ?? null
          setUser(currentUser)
          
          if (event === 'SIGNED_OUT') {
            setIsAuthorized(false)
            setLoading(false)
            return
          }
          
          if (event === 'SIGNED_IN' && currentUser) {
            // Only check authorization on actual sign in, not on every auth change
            const authorized = await checkAuthorization(currentUser)
            
            // If not authorized, sign out (works in both dev and production)
            if (!authorized) {
              console.log('Unauthorized user, signing out:', currentUser.email)
              alert('Access denied. This application is restricted to authorized users only.')
              await supabase.auth.signOut()
              return
            }
          } else if (currentUser) {
            // For token refresh and other events, don't re-check authorization
            // Just keep the current authorization status
            console.log('Token refresh or other event, keeping current auth status')
          }
          
          setLoading(false)
        } catch (error) {
          console.error('Error in auth state change:', error)
          setUser(null)
          setIsAuthorized(false)
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [supabase])

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    })
  }

  const signOut = async () => {
    console.log('SignOut function called')
    try {
      console.log('Calling supabase.auth.signOut()')
      await supabase.auth.signOut()
      console.log('Supabase signOut successful')
      setUser(null)
      setIsAuthorized(false)
      
      // Redirect to login page after sign out
      console.log('Redirecting to /login')
      window.location.href = '/login'
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const value = {
    user,
    loading,
    signInWithGoogle,
    signOut,
    isAuthorized,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
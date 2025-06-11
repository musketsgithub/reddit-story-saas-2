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

  // Function to check authorization
  const checkAuthorization = async (currentUser: User | null) => {
    if (!currentUser?.email) {
      setIsAuthorized(false)
      return false
    }

    try {
      const response = await fetch(`/api/auth/check-email?email=${encodeURIComponent(currentUser.email)}`)
      const result = await response.json()
      const authorized = result.authorized === true
      setIsAuthorized(authorized)
      return authorized
    } catch (error) {
      console.error('Error checking authorization:', error)
      setIsAuthorized(false)
      return false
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
        
        // Check authorization
        await checkAuthorization(currentUser)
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
        try {
          const currentUser = session?.user ?? null
          setUser(currentUser)
          
          // Check authorization
          const authorized = await checkAuthorization(currentUser)
          
          // If user is signed in but not authorized, show message and sign out
          if (currentUser && !authorized) {
            console.log('Unauthorized user detected:', currentUser.email)
            alert('Access denied. This application is restricted to authorized users only.')
            await supabase.auth.signOut()
            return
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
'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'

export function useRouteProtection() {
  const { user, loading, isAuthorized } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return // Still loading, don't redirect yet

    if (!user) {
      // No user, redirect to login
      router.push('/login')
      return
    }

    if (!isAuthorized) {
      // User exists but not authorized, redirect to unauthorized
      router.push('/unauthorized')
      return
    }
  }, [user, loading, isAuthorized, router])

  return {
    isLoading: loading,
    isProtected: user && isAuthorized,
  }
} 
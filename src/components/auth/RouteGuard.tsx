'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from './AuthProvider'

interface RouteGuardProps {
  children: React.ReactNode
  requireAuth?: boolean
}

export default function RouteGuard({ children, requireAuth = true }: RouteGuardProps) {
  const { user, loading, isAuthorized } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && requireAuth) {
      if (!user) {
        // No user logged in, redirect to login
        router.push('/login')
      } else if (!isAuthorized) {
        // User logged in but not authorized, redirect to unauthorized page
        router.push('/unauthorized')
      }
    }
  }, [user, loading, isAuthorized, requireAuth, router])

  // Show loading while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  // If auth is required but user is not authenticated/authorized, don't render content
  if (requireAuth && (!user || !isAuthorized)) {
    return null // Will redirect via useEffect
  }

  return <>{children}</>
} 
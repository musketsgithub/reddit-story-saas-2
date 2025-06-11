'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { AlertCircle, ArrowLeft } from 'lucide-react'

export default function UnauthorizedPage() {
  const { user, signOut } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // If no user, redirect to login
    if (!user) {
      router.push('/login')
    }
  }, [user, router])

  const handleSignOut = async () => {
    await signOut()
  }

  const handleGoBack = () => {
    router.back()
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <div className="text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
            <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
              Access Denied
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              You don't have permission to access this application.
            </p>
            
            {user?.email && (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Current account:</span> {user.email}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  This email address is not authorized to use this application.
                </p>
              </div>
            )}
            
            <div className="mt-6 space-y-3">
              <button
                onClick={handleGoBack}
                className="w-full flex justify-center items-center gap-2 py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <ArrowLeft className="h-4 w-4" />
                Go Back
              </button>
              
              <button
                onClick={handleSignOut}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                Sign Out
              </button>
            </div>
            
            <div className="mt-6 text-xs text-gray-500">
              <p>
                Contact your administrator if you believe you should have access.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 
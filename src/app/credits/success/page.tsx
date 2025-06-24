'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { CheckCircle, ArrowRight, Coins } from 'lucide-react'

interface PurchaseDetails {
  sessionId: string
  credits: number
  amount: number
  packageName: string
}

function CreditsSuccessContent() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get('session_id')

  const [purchaseDetails, setPurchaseDetails] = useState<PurchaseDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
      return
    }

    if (!sessionId) {
      setError('No session ID found')
      setIsLoading(false)
      return
    }

    // Only fetch purchase details when user is loaded
    if (user?.id && !loading) {
      fetchPurchaseDetails()
    }
  }, [user, loading, sessionId, router])

  const fetchPurchaseDetails = async () => {
    try {
      const response = await fetch('/api/credits/process-success', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          userId: user?.id
        })
      })

      if (response.ok) {
        const data = await response.json()
        setPurchaseDetails(data)
      } else {
        setError('Failed to verify purchase')
      }
    } catch (error) {
      console.error('Error fetching purchase details:', error)
      setError('Failed to load purchase details')
    } finally {
      setIsLoading(false)
    }
  }

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-sm border p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Error
          </h1>
          <p className="text-gray-600 mb-6">
            {error}
          </p>
          <button
            onClick={() => router.push('/credits')}
            className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Credits
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm border p-8 text-center">
        {/* Success Icon */}
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>

        {/* Success Message */}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Payment Successful!
        </h1>
        <p className="text-gray-600 mb-6">
          Your credits have been added to your account.
        </p>

        {/* Purchase Details */}
        {purchaseDetails && (
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-center mb-2">
              <Coins className="w-5 h-5 text-blue-600 mr-2" />
              <span className="font-semibold text-lg text-gray-900">
                {purchaseDetails.credits} Credits
              </span>
            </div>
            <p className="text-sm text-gray-600 mb-1">
              Package: {purchaseDetails.packageName}
            </p>
            <p className="text-sm text-gray-600">
              Amount: ${purchaseDetails.amount.toFixed(2)}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={() => router.push('/create')}
            className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            Start Creating Videos
            <ArrowRight className="w-4 h-4" />
          </button>
          
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Go to Dashboard
          </button>
        </div>

        {/* Session ID for reference */}
        {purchaseDetails && (
          <p className="text-xs text-gray-400 mt-4">
            Reference: {purchaseDetails.sessionId}
          </p>
        )}
      </div>
    </div>
  )
}

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
    </div>
  )
}

export default function CreditsSuccessPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <CreditsSuccessContent />
    </Suspense>
  )
} 
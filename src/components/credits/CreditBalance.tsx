'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { Coins, Plus, TrendingUp } from 'lucide-react'

interface CreditBalance {
  balance: number
  totalPurchased: number
  totalSpent: number
}

interface CreditBalanceProps {
  className?: string
  showDetails?: boolean
  onBuyCredits?: () => void
}

export default function CreditBalance({ 
  className = '', 
  showDetails = false,
  onBuyCredits 
}: CreditBalanceProps) {
  const { user } = useAuth()
  const [credits, setCredits] = useState<CreditBalance | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCreditBalance = async () => {
    if (!user?.id) return

    try {
      setLoading(true)
      const response = await fetch(`/api/credits/balance?userId=${user.id}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch credit balance')
      }

      const data = await response.json()
      setCredits(data)
      setError(null)
    } catch (err) {
      console.error('Error fetching credit balance:', err)
      setError(err instanceof Error ? err.message : 'Failed to load credits')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCreditBalance()
  }, [user?.id])

  // Refresh balance when component becomes visible (useful after payment)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchCreditBalance()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  if (!user) return null

  if (loading) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="w-5 h-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
        <span className="text-sm text-gray-600">Loading credits...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`flex items-center gap-2 text-red-600 ${className}`}>
        <Coins className="w-5 h-5" />
        <span className="text-sm">Error loading credits</span>
      </div>
    )
  }

  const balance = credits?.balance || 0
  const isLowBalance = balance < 25 // Less than ~1 video worth

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex items-center gap-2">
        <Coins className={`w-5 h-5 ${isLowBalance ? 'text-orange-500' : 'text-blue-500'}`} />
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className={`font-medium ${isLowBalance ? 'text-orange-700' : 'text-gray-900'}`}>
              {balance.toLocaleString()} credits
            </span>
            {isLowBalance && (
              <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full">
                Low balance
              </span>
            )}
          </div>
          
          {showDetails && credits && (
            <div className="text-xs text-gray-500 flex items-center gap-3">
              <span>Purchased: {credits.totalPurchased.toLocaleString()}</span>
              <span>Spent: {credits.totalSpent.toLocaleString()}</span>
            </div>
          )}
        </div>
      </div>

      {onBuyCredits && (
        <button
          onClick={onBuyCredits}
          className={`flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
            isLowBalance 
              ? 'bg-orange-500 hover:bg-orange-600 text-white' 
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
        >
          <Plus className="w-4 h-4" />
          Buy Credits
        </button>
      )}

      {showDetails && balance > 0 && (
        <div className="text-xs text-gray-500 flex items-center gap-1">
          <TrendingUp className="w-3 h-3" />
          ≈ {Math.floor(balance / 25)} videos
        </div>
      )}
    </div>
  )
}

// Hook for programmatic access to credit balance
export function useCreditBalance() {
  const { user } = useAuth()
  const [credits, setCredits] = useState<CreditBalance | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshBalance = async () => {
    if (!user?.id) return

    try {
      const response = await fetch(`/api/credits/balance?userId=${user.id}`)
      if (response.ok) {
        const data = await response.json()
        setCredits(data)
      }
    } catch (error) {
      console.error('Error refreshing credit balance:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshBalance()
  }, [user?.id])

  return {
    credits,
    loading,
    refreshBalance
  }
} 
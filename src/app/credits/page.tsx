'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import RouteGuard from '@/components/auth/RouteGuard'
import CreditBalance from '@/components/credits/CreditBalance'
import { ArrowLeft, Check, Star, Zap } from 'lucide-react'

interface CreditPackage {
  id: string
  name: string
  description: string
  credits: number
  bonusCredits: number
  totalCredits: number
  priceCents: number
  priceDisplay: string
  currency: string
  creditsPerDollar: number
  savings: string | null
  isPopular: boolean
  estimatedVideos: number
}

export default function CreditsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [packages, setPackages] = useState<CreditPackage[]>([])
  const [loadingPackages, setLoadingPackages] = useState(true)
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    fetchCreditPackages()
  }, [])

  const fetchCreditPackages = async () => {
    try {
      const response = await fetch('/api/credits/packages')
      if (response.ok) {
        const data = await response.json()
        setPackages(data.packages || [])
      }
    } catch (error) {
      console.error('Error fetching credit packages:', error)
    } finally {
      setLoadingPackages(false)
    }
  }

  const handlePurchase = async (packageId: string) => {
    if (!user?.id) {
      alert('Please log in to purchase credits')
      return
    }

    setSelectedPackage(packageId)
    
    try {
      const response = await fetch('/api/credits/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          packageId,
          userId: user.id
        })
      })

      if (response.ok) {
        const { url } = await response.json()
        // Redirect to Stripe Checkout
        window.location.href = url
      } else {
        const error = await response.json()
        alert(`Error: ${error.error || 'Failed to create checkout session'}`)
        setSelectedPackage(null)
      }
    } catch (error) {
      console.error('Error creating checkout session:', error)
      alert('Failed to start checkout process')
      setSelectedPackage(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <RouteGuard>
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <button
                  onClick={() => router.back()}
                  className="mr-4 p-2 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="text-xl font-semibold text-gray-900">
                  Buy Credits
                </h1>
              </div>

              <div className="flex items-center space-x-4">
                <CreditBalance showDetails={true} />
                <span className="text-sm text-gray-700">
                  {user.user_metadata?.full_name || user.email}
                </span>
              </div>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Choose Your Credit Package
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Credits are used to generate videos. Larger packages include bonus credits to save you money!
            </p>
          </div>

          {/* Pricing Info */}
          <div className="bg-blue-50 rounded-lg p-4 mb-8">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-blue-900 mb-2">How Credits Work</h3>
              <div className="grid md:grid-cols-3 gap-4 text-sm text-blue-800">
                <div>
                  <div className="font-medium">💰 Pricing</div>
                  <div>$0.25 per 1,000 characters</div>
                </div>
                <div>
                  <div className="font-medium">📹 Videos</div>
                  <div>≈ 20-30 credits per video</div>
                </div>
                <div>
                  <div className="font-medium">💳 Credits</div>
                  <div>1 credit = $0.01</div>
                </div>
              </div>
            </div>
          </div>

          {/* Credit Packages */}
          {loadingPackages ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
              <p className="text-gray-600 mt-4">Loading credit packages...</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`relative bg-white rounded-lg border-2 p-6 ${
                    pkg.isPopular 
                      ? 'border-blue-500 ring-2 ring-blue-200' 
                      : 'border-gray-200 hover:border-gray-300'
                  } transition-all cursor-pointer`}
                  onClick={() => setSelectedPackage(pkg.id)}
                >
                  {/* Popular badge */}
                  {pkg.isPopular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <div className="bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                        <Star className="w-3 h-3" />
                        Most Popular
                      </div>
                    </div>
                  )}

                  {/* Package content */}
                  <div className="text-center">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {pkg.name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      {pkg.description}
                    </p>

                    {/* Price */}
                    <div className="mb-4">
                      <div className="text-3xl font-bold text-gray-900">
                        {pkg.priceDisplay}
                      </div>
                      <div className="text-sm text-gray-500">
                        {pkg.creditsPerDollar} credits per dollar
                      </div>
                    </div>

                    {/* Credits breakdown */}
                    <div className="text-left space-y-2 mb-6">
                      <div className="flex justify-between text-sm">
                        <span>Base credits:</span>
                        <span className="font-medium">{pkg.credits.toLocaleString()}</span>
                      </div>
                      {pkg.bonusCredits > 0 && (
                        <div className="flex justify-between text-sm text-green-600">
                          <span>Bonus credits:</span>
                          <span className="font-medium">+{pkg.bonusCredits.toLocaleString()}</span>
                        </div>
                      )}
                      <hr />
                      <div className="flex justify-between font-medium">
                        <span>Total credits:</span>
                        <span>{pkg.totalCredits.toLocaleString()}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        ≈ {pkg.estimatedVideos} videos
                      </div>
                    </div>

                    {/* Purchase button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handlePurchase(pkg.id)
                      }}
                      disabled={selectedPackage === pkg.id}
                      className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                        pkg.isPopular
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-gray-800 hover:bg-gray-900 text-white'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {selectedPackage === pkg.id ? (
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Processing...
                        </div>
                      ) : (
                        `Purchase ${pkg.name}`
                      )}
                    </button>

                    {/* Savings indicator */}
                    {pkg.savings && (
                      <div className="mt-2 text-xs text-green-600 font-medium">
                        {pkg.savings}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* FAQ Section */}
          <div className="bg-white rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Frequently Asked Questions
            </h3>
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="font-medium text-gray-900">How do credits work?</h4>
                <p className="text-gray-600">
                  Credits are consumed based on the length of your story content. 
                  We charge $0.25 per 1,000 characters, which equals 25 credits.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">Do credits expire?</h4>
                <p className="text-gray-600">
                  No! Your credits never expire and can be used whenever you're ready to create videos.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">What happens to unused credits?</h4>
                <p className="text-gray-600">
                  Credits never expire and remain in your account until used.
                  All sales are final.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">What payment methods do you accept?</h4>
                <p className="text-gray-600">
                  We accept all major credit cards, debit cards, and digital wallets through Stripe.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </RouteGuard>
  )
} 
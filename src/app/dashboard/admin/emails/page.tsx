'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Mail, Calendar, FileText } from 'lucide-react'

interface AuthorizedEmail {
  id: string
  email: string
  added_at: string
  notes?: string
}

export default function AdminEmailsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [emails, setEmails] = useState<AuthorizedEmail[]>([])
  const [loadingEmails, setLoadingEmails] = useState(true)
  const [newEmail, setNewEmail] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user) {
      fetchEmails()
    }
  }, [user])

  const fetchEmails = async () => {
    try {
      const response = await fetch('/api/auth/admin/list-emails')
      if (response.ok) {
        const data = await response.json()
        setEmails(data.emails || [])
      } else {
        console.error('Failed to fetch emails:', response.status)
      }
    } catch (error) {
      console.error('Error fetching emails:', error)
    } finally {
      setLoadingEmails(false)
    }
  }

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newEmail.trim()) return

    setIsAdding(true)
    try {
      const response = await fetch('/api/auth/admin/add-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: newEmail.trim(), 
          notes: newNotes.trim() || null 
        })
      })

      if (response.ok) {
        setNewEmail('')
        setNewNotes('')
        fetchEmails() // Refresh the list
        alert('Email added successfully!')
      } else {
        const error = await response.json()
        alert(`Error: ${error.error}`)
      }
    } catch (error) {
      console.error('Error adding email:', error)
      alert('Failed to add email')
    } finally {
      setIsAdding(false)
    }
  }

  const handleRemoveEmail = async (email: string) => {
    if (!confirm(`Are you sure you want to remove ${email}?`)) return

    try {
      const response = await fetch('/api/auth/admin/remove-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      if (response.ok) {
        fetchEmails() // Refresh the list
        alert('Email removed successfully!')
      } else {
        const error = await response.json()
        alert(`Error: ${error.error}`)
      }
    } catch (error) {
      console.error('Error removing email:', error)
      alert('Failed to remove email')
    }
  }

  if (loading || loadingEmails) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">
                Manage Authorized Emails
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/dashboard')}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Add New Email Form */}
        <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Add New Authorized Email
          </h2>
          
          <form onSubmit={handleAddEmail} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@example.com"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="e.g., Team member, client access, etc."
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            
            <button
              type="submit"
              disabled={isAdding || !newEmail.trim()}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isAdding ? (
                <>
                  <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add Email
                </>
              )}
            </button>
          </form>
        </div>

        {/* Authorized Emails List */}
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="p-6 border-b">
            <h2 className="text-lg font-medium text-gray-900 flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Authorized Emails ({emails.length})
            </h2>
          </div>
          
          <div className="divide-y">
            {emails.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No authorized emails found.
              </div>
            ) : (
              emails.map((emailObj) => (
                <div key={emailObj.id} className="p-6 flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <span className="font-medium text-gray-900">{emailObj.email}</span>
                    </div>
                    
                    <div className="mt-2 flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Added {new Date(emailObj.added_at).toLocaleDateString()}
                      </div>
                      
                      {emailObj.notes && (
                        <div className="flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          {emailObj.notes}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleRemoveEmail(emailObj.email)}
                    className="text-red-600 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 transition-colors"
                    title="Remove email"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">ℹ️ How it works:</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700">
              <li>Only emails in this list can access the application</li>
              <li>Changes take effect immediately - no restart required</li>
              <li>Users must sign in with Google OAuth using an authorized email</li>
              <li>Removing an email will deny access on their next request</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
} 
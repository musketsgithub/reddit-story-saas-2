// src/app/create/generate/page.tsx
'use client'

import { Suspense } from 'react'
import GeneratePageContent from './GeneratePageContent'

export default function GeneratePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    }>
      <GeneratePageContent />
    </Suspense>
  )
}
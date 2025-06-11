// src/app/create/customize/page.tsx
'use client'

import { Suspense } from 'react'
import CustomizePageContent from './CustomizePageContent'

export default function CustomizePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    }>
      <CustomizePageContent />
    </Suspense>
  )
}
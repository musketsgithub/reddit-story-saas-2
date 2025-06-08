import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ALLOWED_EMAILS } from '@/lib/auth'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: any) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  // Check if route needs protection
  const isProtectedRoute = request.nextUrl.pathname.startsWith('/dashboard') ||
                          request.nextUrl.pathname.startsWith('/create') ||
                          request.nextUrl.pathname.startsWith('/videos') ||
                          request.nextUrl.pathname.startsWith('/api/video') ||
                          request.nextUrl.pathname.startsWith('/api/automated-jobs')

  if (isProtectedRoute) {
    const { data: { user } } = await supabase.auth.getUser()
    
    // If no user, redirect to login
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    
    // Check if user email is authorized
    const isAuthorized = user.email && ALLOWED_EMAILS.includes(user.email.toLowerCase())
    
    if (!isAuthorized) {
      console.log('Unauthorized access attempt from:', user.email)
      
      // For API routes, return 403
      if (request.nextUrl.pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Access denied. Unauthorized email address.' },
          { status: 403 }
        )
      }
      
      // For pages, redirect to unauthorized page
      return NextResponse.redirect(new URL('/unauthorized', request.url))
    }
  }

  return response
}

export const config = {
  matcher: [
    // Temporarily disable middleware
  ],
} 
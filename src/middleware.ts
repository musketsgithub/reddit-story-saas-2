import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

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
    
    // Check if user email is authorized using database function
    const { data: isAuthorized, error } = await supabase
      .rpc('is_email_authorized', { check_email: user.email })
    
    if (error) {
      console.error('Error checking email authorization in middleware:', error)
      // On error, deny access for security
      if (request.nextUrl.pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Authorization check failed' },
          { status: 500 }
        )
      }
      return NextResponse.redirect(new URL('/unauthorized', request.url))
    }
    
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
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

  // Define protected routes that need authentication and authorization
  const isProtectedRoute = request.nextUrl.pathname.startsWith('/dashboard') ||
                          request.nextUrl.pathname.startsWith('/create') ||
                          request.nextUrl.pathname.startsWith('/videos') ||
                          request.nextUrl.pathname.startsWith('/api/video') ||
                          request.nextUrl.pathname.startsWith('/api/automated-jobs') ||
                          request.nextUrl.pathname.startsWith('/api/auth/admin')

  // Define public API routes that don't need authentication
  const isPublicApiRoute = request.nextUrl.pathname.startsWith('/api/reddit') ||
                          request.nextUrl.pathname.startsWith('/api/auth/check-email') ||
                          request.nextUrl.pathname.startsWith('/api/auth/google') ||
                          request.nextUrl.pathname.startsWith('/api/render-html') ||
                          request.nextUrl.pathname.startsWith('/api/title-card')

  // Allow public API routes to pass through without checks
  if (isPublicApiRoute) {
    return response
  }

  if (isProtectedRoute) {
    const { data: { user } } = await supabase.auth.getUser()
    
    // If no user, redirect to login
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    
    // Check if user email is authorized using database function
    try {
      const { data: isAuthorized, error } = await supabase
        .rpc('is_email_authorized', { check_email: user.email })
      
      if (error) {
        console.error('Error checking email authorization in middleware:', error)
        // On database error, we'll allow access but log the issue
        // This prevents the app from breaking if there are temporary DB issues
        console.warn('Database authorization check failed, allowing access with warning')
        return response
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
    } catch (error) {
      console.error('Critical error in authorization check:', error)
      // On critical error, we'll still allow access but log extensively
      console.warn('Critical authorization error, allowing access with warning')
      return response
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/reddit (public Reddit API routes)
     * - api/auth/check-email (public auth check)
     * - api/auth/google (Google OAuth routes)
     * - api/render-html (public rendering)
     * - api/title-card (public title card)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api/reddit|api/auth/check-email|api/auth/google|api/render-html|api/title-card|_next/static|_next/image|favicon.ico).*)',
  ],
} 
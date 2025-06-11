import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  
  // Define public routes that should never be protected
  const publicRoutes = [
    '/',
    '/login',
    '/signup', 
    '/unauthorized'
  ]
  
  const publicApiRoutes = [
    '/api/reddit',
    '/api/auth/check-email',
    '/api/auth/google',
    '/api/render-html',
    '/api/title-card'
  ]
  
  // Check if this is a public route
  if (publicRoutes.includes(pathname)) {
    return NextResponse.next()
  }
  
  // Check if this is a public API route
  if (publicApiRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.next()
  }
  
  // Define protected routes
  const protectedRoutes = [
    '/dashboard',
    '/create',
    '/videos'
  ]
  
  const protectedApiRoutes = [
    '/api/video',
    '/api/automated-jobs',
    '/api/auth/admin'
  ]
  
  // Check if this route needs protection
  const needsProtection = protectedRoutes.some(route => pathname.startsWith(route)) ||
                         protectedApiRoutes.some(route => pathname.startsWith(route))
  
  if (!needsProtection) {
    return NextResponse.next()
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          // Don't manipulate cookies in middleware
        },
        remove(name: string, options: any) {
          // Don't manipulate cookies in middleware
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  
  // If no user, redirect to login
  if (!user) {
    if (protectedApiRoutes.some(route => pathname.startsWith(route))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }
  
  // Check authorization
  try {
    const { data: isAuthorized } = await supabase
      .rpc('is_email_authorized', { check_email: user.email })
    
    if (!isAuthorized) {
      console.log('Unauthorized access attempt from:', user.email)
      
      if (protectedApiRoutes.some(route => pathname.startsWith(route))) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 })
      }
      
      return NextResponse.redirect(new URL('/unauthorized', request.url))
    }
  } catch (error) {
    console.error('Auth check failed:', error)
    
    if (protectedApiRoutes.some(route => pathname.startsWith(route))) {
      return NextResponse.json({ error: 'Authorization failed' }, { status: 500 })
    }
    return NextResponse.redirect(new URL('/unauthorized', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/reddit (Reddit API routes - public)
     * - api/auth/check-email (Email check - public)  
     * - api/auth/google (Google OAuth - public)
     * - api/render-html (Rendering utility - public)
     * - api/title-card (Title card utility - public)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api/reddit|api/auth/check-email|api/auth/google|api/render-html|api/title-card|_next/static|_next/image|favicon.ico).*)',
  ],
} 
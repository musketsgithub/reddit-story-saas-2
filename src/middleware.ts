import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  // Exclude specific endpoints from auth/session checks
  const excludedPaths = [
    '/api/automated-jobs/execute',
    '/api/title-card/page',
    '/api/test-title-card',
    '/title-card/preview'
  ];
  
  if (excludedPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Since the matcher only includes protected routes, we know this needs protection
  const pathname = request.nextUrl.pathname
  console.log('Middleware running on:', pathname)
  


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
        set(name: string, value: string, options) {
          response.cookies.set({ name, value, ...options })
        },
        remove(name: string, options) {
          response.cookies.set({ name, value: '', ...options })
        },
      },
    }
  )

  // Debug: Check for Supabase cookies
  const supabaseCookies = request.cookies.getAll().filter(c => c.name.includes('supabase') || c.name.includes('sb-'))
  console.log('Supabase cookies found:', supabaseCookies.length)
  
  const { data: { session }, error } = await supabase.auth.getSession()
  
  // If no session or user, redirect to login
  if (error || !session?.user) {
    console.log('Session error or no user:', error?.message || 'No session')
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }
    console.log('No user, redirecting to login')
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }
  
  const user = session.user
  
  // Check authorization
  try {
    const { data: isAuthorized } = await supabase
      .rpc('is_email_authorized', { check_email: user.email })
    
    if (!isAuthorized) {
      console.log('Unauthorized access attempt from:', user.email)
      
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 })
      }
      
      const unauthorizedUrl = new URL('/unauthorized', request.url)
      return NextResponse.redirect(unauthorizedUrl)
    }
    
    console.log('User authorized:', user.email)
  } catch (error) {
    console.error('Auth check failed:', error)
    
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authorization failed' }, { status: 500 })
    }
    const unauthorizedUrl = new URL('/unauthorized', request.url)
    return NextResponse.redirect(unauthorizedUrl)
  }

  return response
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/automated-jobs/:path*',
    '/api/reddit/:path*',
    '/api/jobs/:path*'
  ]
} 
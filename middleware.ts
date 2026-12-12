import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getSupabasePublicKey } from '@/lib/supabase/env';

type CookieSetOptions = {
  name: string;
  value: string;
  options: Record<string, unknown>;
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isStaticAsset =
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/auth/') &&
    /\.(?:avif|bmp|css|eot|gif|ico|jpe?g|js|mjs|map|mp4|pdf|png|svg|ttf|webp|woff2?)$/i.test(pathname);

  // Files in `public/` are served from the URL root; they never pass through
  // an authentication gate. In particular, storefront logos must load for guests.
  if (isStaticAsset) return NextResponse.next();

  // Public documents and crawler endpoints should never depend on a Supabase session.
  if (
    pathname === '/' ||
    pathname === '/privacy' ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    pathname === '/llms.txt' ||
    pathname === '/.well-known/ard.json'
  ) {
    return NextResponse.next();
  }

  // This read-only catalog endpoint is intentionally public and is referenced
  // by the ARD manifest for agents. It does not need a Supabase session.
  if (pathname === '/api/shop/catalog' && request.method === 'GET') {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    getSupabasePublicKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieSetOptions[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicPath =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname === '/auth/callback' ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/icons') ||
    pathname.startsWith('/screenshots') ||
    pathname === '/about' ||
    pathname.startsWith('/categories') ||
    pathname.startsWith('/category/') ||
    pathname === '/services' ||
    pathname === '/offers' ||
    pathname === '/welcome' ||
    pathname.startsWith('/product') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/notifications') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/returns') ||
    pathname.startsWith('/contact') ||
    pathname === '/sw.js' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/manifest.json' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/icon-192.png' ||
    pathname === '/icon-512.png' ||
    pathname === '/maskable-icon.png' ||
    pathname === '/apple-icon.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/badge-72.png' ||
    pathname === '/logo-mark.png' ||
    pathname === '/icon' ||
    pathname === '/apple-icon' ||
    pathname.startsWith('/icon.') ||
    pathname.startsWith('/apple-icon.');

  const isPublicApi =
    pathname === '/api/auth/login' ||
    pathname === '/api/auth/me' ||
    pathname === '/api/auth/logout' ||
    pathname.startsWith('/api/setup') ||
    pathname.startsWith('/api/shop');

  if (isPublicPath || isPublicApi) {
    // Let the login page resolve the database role before routing. Supabase
    // Auth users include both customers and staff, so middleware cannot send
    // every authenticated user to the dashboard.
    return supabaseResponse;
  }

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|public/).*)'],
};

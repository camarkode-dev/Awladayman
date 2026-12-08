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
    /\.(?:avif|bmp|css|eot|gif|ico|jpe?g|js|map|mp4|pdf|png|svg|ttf|webp|woff2?)$/i.test(pathname);

  // Files in `public/` are served from the URL root; they never pass through
  // an authentication gate. In particular, storefront logos must load for guests.
  if (isStaticAsset) return NextResponse.next();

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
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/setup') ||
    pathname.startsWith('/api/shop');

  if (isPublicPath || isPublicApi) {
    // Authenticated user trying to go to /login → send to dashboard
    // BUT: /register is always accessible regardless of auth state
    // because the user may be authenticated (Supabase) but not yet provisioned (Prisma)
    if (user && pathname.startsWith('/login')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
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

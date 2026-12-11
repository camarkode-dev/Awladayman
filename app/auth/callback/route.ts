import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getSupabasePublicKey } from '@/lib/supabase/env';
import { logger } from '@/lib/logger';

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/login';
  return value;
}

export async function GET(req: NextRequest) {
  const requestUrl = new URL(req.url);
  const nextPath = safeNextPath(requestUrl.searchParams.get('next'));
  const providerError = requestUrl.searchParams.has('error') || requestUrl.searchParams.has('error_description');
  const code = requestUrl.searchParams.get('code');

  if (code && !providerError) {
    try {
      const response = NextResponse.redirect(new URL(nextPath, requestUrl.origin));
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        getSupabasePublicKey(),
        {
          cookies: {
            getAll: () => req.cookies.getAll(),
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value, options }) => {
                response.cookies.set(name, value, options);
              });
            },
          },
        },
      );
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
      return response;
    } catch (error) {
      logger.error('[auth/callback] Failed to exchange OAuth code', error);
    }
  }

  const isLoginPath = nextPath === '/login' || nextPath.startsWith('/login?');
  const failedPath = nextPath.startsWith('/register') || nextPath === '/' ? '/register' : nextPath.startsWith('/dashboard') ? '/login' : nextPath;
  const failureUrl = new URL(failedPath, requestUrl.origin);
  failureUrl.searchParams.delete('oauth');
  failureUrl.searchParams.set('error', isLoginPath || nextPath.startsWith('/dashboard') ? 'google' : 'confirmation');
  return NextResponse.redirect(failureUrl);
}

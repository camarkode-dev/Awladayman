import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
    } catch {
      // Return the user to the page that started OAuth with a generic error.
    }
  }

  const failedPath = nextPath.startsWith('/register') ? '/register' : nextPath.startsWith('/dashboard') || nextPath === '/' ? '/login' : nextPath;
  const failureUrl = new URL(failedPath, requestUrl.origin);
  failureUrl.searchParams.delete('oauth');
  failureUrl.searchParams.set('error', 'google');
  return NextResponse.redirect(failureUrl);
}

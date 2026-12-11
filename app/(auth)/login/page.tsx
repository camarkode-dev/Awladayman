'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore } from '@/stores/settings.store';
import { Logo } from '@/components/common/Logo';
import { GoogleMark } from '@/components/common/GoogleMark';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Home, LogIn, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, initialize, isInitialized, isLoading, user } = useAuthStore();
  const { isOnline } = useSettingsStore();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isInitialized || !user) return;
    const params = new URLSearchParams(window.location.search);
    const destination = params.get('redirectTo');
    const safeDestination = destination && destination.startsWith('/') && !destination.startsWith('//') && !destination.includes('\\')
      ? destination
      : null;
    const roleHome = user.role === 'CUSTOMER' ? '/' : '/dashboard';
    const returnPath = safeDestination && safeDestination !== '/login' && safeDestination !== '/register'
      ? safeDestination
      : roleHome;
    const destinationAllowedForRole = user.role !== 'CUSTOMER' || (!returnPath.startsWith('/dashboard') && !returnPath.startsWith('/pos'));
    router.replace(destinationAllowedForRole ? returnPath : '/');
  }, [isInitialized, router, user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === 'google') {
      toast.error('تعذر إكمال تسجيل الدخول عبر Google. حاول مرة أخرى.');
      window.history.replaceState({}, '', '/login');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      toast.error('يرجى ملء جميع الحقول');
      return;
    }
    try {
      await login(form.email.trim(), form.password);
      toast.success('تم تسجيل الدخول بنجاح');
      const signedInUser = useAuthStore.getState().user;
      const params = new URLSearchParams(window.location.search);
      const destination = params.get('redirectTo');
      const safeDestination = destination && destination.startsWith('/') && !destination.startsWith('//') && !destination.includes('\\')
        ? destination
        : null;
      const roleHome = signedInUser?.role === 'CUSTOMER' ? '/' : '/dashboard';
      const returnPath = safeDestination && safeDestination !== '/login' && safeDestination !== '/register'
        ? safeDestination
        : roleHome;
      router.replace(signedInUser?.role === 'CUSTOMER' && (returnPath.startsWith('/dashboard') || returnPath.startsWith('/pos')) ? '/' : returnPath);
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تسجيل الدخول. تحقق من بياناتك وحاول مجددًا.');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      const requestedDestination = new URLSearchParams(window.location.search).get('redirectTo');
      const safeDestination = requestedDestination && requestedDestination.startsWith('/') && !requestedDestination.startsWith('//') && !requestedDestination.includes('\\')
        ? requestedDestination
        : null;
      const loginUrl = new URL('/login', window.location.origin);
      if (safeDestination && safeDestination !== '/login' && safeDestination !== '/register') {
        loginUrl.searchParams.set('redirectTo', safeDestination);
      }
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      callbackUrl.searchParams.set('next', `${loginUrl.pathname}${loginUrl.search}`);

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });
      if (error) throw error;
    } catch (error: any) {
      setGoogleLoading(false);
      toast.error(error?.message || 'تعذر تسجيل الدخول عبر Google');
    }
  };

  return (
    <main className="min-h-dvh overflow-y-auto bg-gray-50 p-4 text-gray-900 dark:bg-gray-950 dark:text-white" dir="rtl">
      <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-6xl items-start justify-center py-3 lg:items-center">
        <div className="grid w-full overflow-hidden rounded-[24px] border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 lg:grid-cols-[0.95fr_1.05fr]">
          <section className="hidden bg-gray-950 p-8 text-white lg:flex lg:flex-col lg:justify-between">
            <Logo size="lg" variant="full" />
            <div>
              <p className="mb-3 inline-flex rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold text-brand-200">نظام بيع وإدارة مخزون</p>
              <h1 className="text-3xl font-black leading-tight">أولاد أيمن للأدوات المنزلية</h1>
              <p className="mt-4 text-sm leading-7 text-gray-300">دخول آمن للوحة التحكم، المبيعات، المخزون، الطلبات، والتقارير من مكان واحد.</p>
            </div>
            <Link href="/" className="inline-flex w-fit items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold hover:bg-white/15">
              <Home size={17} />
              العودة للمتجر
            </Link>
          </section>

          <section className="p-6 sm:p-8">
            <div className="mb-8 flex items-center justify-between gap-3 lg:hidden">
              <Logo size="md" variant="horizontal" />
              <Link href="/" className="rounded-xl border border-gray-200 p-2 text-gray-500 dark:border-gray-800">
                <Home size={18} />
              </Link>
            </div>

            {!isOnline && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                <WifiOff size={16} />
                <span>أنت غير متصل بالإنترنت. بعض الميزات قد تكون محدودة.</span>
              </div>
            )}

            <div className="mb-6">
              <h2 className="text-2xl font-black">تسجيل الدخول</h2>
              <p className="mt-2 text-sm text-gray-500">ادخل بحسابك أو تابع باستخدام Google إذا كان حسابك مفعلا داخل النظام.</p>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || isLoading}
              className="mb-4 flex w-full items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-black text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <GoogleMark size={21} />
              {googleLoading ? 'جارٍ التحويل إلى Google...' : 'الدخول باستخدام Google'}
            </button>

            <div className="mb-4 flex items-center gap-3 text-xs text-gray-400">
              <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
              أو بالبريد الإلكتروني
              <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">البريد الإلكتروني</label>
                <input
                  type="email"
                  className="input"
                  placeholder="example@store.com"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  autoComplete="email"
                  autoCapitalize="none"
                  required
                  dir="ltr"
                />
              </div>

              <div>
                <label className="label">كلمة المرور</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="input pe-12"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    autoComplete="current-password"
                    required
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    aria-pressed={showPass}
                    className="absolute inset-y-0 end-3 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || googleLoading}
                className="btn-brand flex w-full items-center justify-center gap-2 py-3 text-base disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LogIn size={20} />}
                تسجيل الدخول
              </button>
            </form>

            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800/60">
              <ShieldCheck size={16} className="mt-0.5 flex-shrink-0 text-gray-400" />
              <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                الدخول إلى لوحة التحكم متاح فقط للحسابات التي أضافها المدير ومنحها صلاحية داخل النظام.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-gray-400">
              {isOnline ? <Wifi size={12} className="text-green-500" /> : <WifiOff size={12} className="text-red-500" />}
              {isOnline ? 'متصل' : 'غير متصل'}
            </div>

            <div className="mt-5 text-center text-sm text-gray-500">
              ليس لديك حساب؟{' '}
              <Link href="/register" className="font-bold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-300">
                إنشاء حساب جديد
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

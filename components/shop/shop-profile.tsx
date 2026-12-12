'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Bell, Building2, ClipboardList, LayoutDashboard, LoaderCircle, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/auth.store';

const roleLabels: Record<string, string> = {
  CUSTOMER: 'عميل',
  OWNER: 'مالك المتجر',
  ADMIN: 'مدير',
  CASHIER: 'موظف مبيعات',
};

export function ShopProfile() {
  const router = useRouter();
  const { user, initialize, isInitialized, isLoading, authIssue, logout } = useAuthStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (isInitialized && !user && authIssue !== 'unavailable') {
      router.replace('/login?redirectTo=%2Fprofile');
    }
  }, [authIssue, isInitialized, router, user]);

  const displayName = useMemo(() => {
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
    return name || user?.email || 'حسابي';
  }, [user?.email, user?.firstName, user?.lastName]);
  const initials = useMemo(() => {
    const parts = displayName.split(/[\s@.]+/).filter(Boolean);
    return `${parts[0]?.[0] || 'م'}${parts[1]?.[0] || ''}`.toUpperCase();
  }, [displayName]);
  const canAccessDashboard = !!user?.isActive && user.isStaff !== false && ['OWNER', 'ADMIN', 'CASHIER'].includes(user.role);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('تم تسجيل الخروج بأمان');
      router.replace('/');
    } catch {
      toast.error('تعذر تسجيل الخروج. حاول مرة أخرى.');
    }
  };

  if (!user) {
    return (
      <main dir="rtl" className="min-h-[65dvh] bg-gray-50 px-4 py-8 text-gray-900 dark:bg-gray-950 dark:text-white sm:py-12">
        <div className="mx-auto flex min-h-72 max-w-xl flex-col items-center justify-center rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
          {authIssue === 'unavailable' ? <ShieldCheck size={35} className="mb-3 text-amber-500" /> : <LoaderCircle size={35} className="mb-3 animate-spin text-brand-600" />}
          <h1 className="text-xl font-black">{authIssue === 'unavailable' ? 'تعذر التحقق من الجلسة' : 'جارٍ تحميل ملفك الشخصي'}</h1>
          {authIssue === 'unavailable' ? <button type="button" onClick={() => void initialize(true)} className="btn-brand mt-5 min-h-11">إعادة المحاولة</button> : null}
          {isInitialized && !user && authIssue !== 'unavailable' ? <Link href="/login?redirectTo=%2Fprofile" className="btn-brand mt-5 inline-flex min-h-11 items-center">تسجيل الدخول</Link> : null}
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-[75dvh] bg-[radial-gradient(circle_at_top,_rgba(249,115,22,0.08),_transparent_34%),linear-gradient(to_bottom,_#f8fafc,_#f1f5f9)] px-4 py-6 text-gray-900 dark:bg-[radial-gradient(circle_at_top,_rgba(249,115,22,0.12),_transparent_34%),linear-gradient(to_bottom,_#111827,_#030712)] dark:text-white sm:py-10">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="px-1">
          <p className="text-xs font-black tracking-wide text-brand-600 dark:text-brand-300">حساب المتجر</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">الملف الشخصي</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">بيانات حسابك وروابطك المهمة في مكان واحد.</p>
        </header>

        <section className="overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="h-24 bg-gradient-to-l from-brand-700 via-brand-600 to-amber-400 sm:h-32" />
          <div className="px-5 pb-6 sm:px-8">
            <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
              <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-[26px] border-4 border-white bg-gray-900 text-2xl font-black text-white shadow-lg dark:border-gray-900 sm:h-28 sm:w-28 sm:text-3xl">
                {user.avatarUrl ? <div role="img" aria-label={`الصورة الشخصية لـ ${displayName}`} className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${user.avatarUrl.replace(/["\\]/g, '')}")` }} /> : initials}
              </div>
              <span className={user.isActive ? 'mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'mb-1 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-black text-red-700 dark:bg-red-950/50 dark:text-red-300'}><BadgeCheck size={15} />{user.isActive ? 'حساب نشط' : 'حساب غير نشط'}</span>
            </div>

            <div className="mt-4">
              <h2 className="break-words text-xl font-black sm:text-2xl">{displayName}</h2>
              <p className="mt-1 inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"><Mail size={15} /> <span dir="ltr" className="break-all">{user.email}</span></p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400">نوع الحساب</p>
                <p className="mt-1 inline-flex items-center gap-2 font-black"><UserRound size={16} className="text-brand-600" />{roleLabels[user.role] || 'مستخدم'}</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400">المتجر / الفرع</p>
                <p className="mt-1 inline-flex items-center gap-2 font-black"><Building2 size={16} className="text-brand-600" />{user.branch?.nameAr || user.branch?.name || user.tenant?.nameAr || user.tenant?.name || 'أولاد أيمن للأدوات المنزلية'}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <Link href="/orders" className="group flex min-h-20 items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><ClipboardList size={21} /></span>
            <span className="min-w-0 flex-1"><span className="block font-black">طلباتي</span><span className="mt-1 block text-xs text-gray-500">متابعة حالة الطلبات السابقة</span></span>
            <span className="text-xl text-gray-300 transition group-hover:text-brand-500">←</span>
          </Link>
          <Link href="/notifications" className="group flex min-h-20 items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Bell size={21} /></span>
            <span className="min-w-0 flex-1"><span className="block font-black">الإشعارات</span><span className="mt-1 block text-xs text-gray-500">آخر تنبيهات وتحديثات المتجر</span></span>
            <span className="text-xl text-gray-300 transition group-hover:text-brand-500">←</span>
          </Link>
          {canAccessDashboard ? <Link href="/dashboard" className="group flex min-h-20 items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"><LayoutDashboard size={21} /></span>
            <span className="min-w-0 flex-1"><span className="block font-black">لوحة التحكم</span><span className="mt-1 block text-xs text-gray-500">الانتقال إلى أدوات إدارة المتجر</span></span>
            <span className="text-xl text-gray-300 transition group-hover:text-brand-500">←</span>
          </Link> : null}
        </section>

        <button type="button" onClick={handleLogout} disabled={isLoading} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm font-black text-red-600 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60 dark:border-red-900/70 dark:bg-gray-900 dark:text-red-300 dark:hover:bg-red-950/40">
          {isLoading ? <LoaderCircle size={17} className="animate-spin" /> : <LogOut size={17} />}
          تسجيل الخروج
        </button>
      </div>
    </main>
  );
}

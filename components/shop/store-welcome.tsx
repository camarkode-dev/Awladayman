'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect } from 'react';
import { ArrowLeft, BadgePercent, CookingPot, Home, Phone, ShoppingBag } from 'lucide-react';
import { StoreSocialLinks } from '@/components/common/StoreSocialLinks';
import { useAuthStore } from '@/stores/auth.store';

type StoreWelcomeProps = {
  storeName?: string | null;
  phone?: string | null;
  offerName?: string | null;
  offerPercent?: number | null;
  isAuthenticated?: boolean;
  onShop?: () => void;
  onAccount?: () => void;
  onLogin?: () => void;
  showDismiss?: boolean;
};

const benefits = [
  { icon: Home, title: 'احتياجات المنزل', text: 'منتجات عملية للاستخدام اليومي.' },
  { icon: CookingPot, title: 'المطبخ والتقديم', text: 'أدوات تساعدك في تجهيز البيت.' },
  { icon: BadgePercent, title: 'عروض حقيقية', text: 'خصومات مرتبطة بمنتجات المتجر.' },
  { icon: ShoppingBag, title: 'تسوق مريح', text: 'تصفح وأضف احتياجاتك إلى السلة.' },
];

export function StoreWelcome({ storeName, phone, offerName, offerPercent, isAuthenticated = false, onShop, onAccount, onLogin, showDismiss = true }: StoreWelcomeProps) {
  const authenticatedUser = useAuthStore((state) => state.user);
  const initializeAuth = useAuthStore((state) => state.initialize);
  const signedIn = isAuthenticated || Boolean(authenticatedUser);
  const name = storeName?.trim() || 'أولاد أيمن';
  const phoneHref = phone?.replace(/[^\d+]/g, '');

  useEffect(() => { void initializeAuth(); }, [initializeAuth]);
  const shopNow = () => {
    if (onShop) return onShop();
    window.localStorage.setItem('awlad-ayman-welcome-seen-v1', '1');
    window.location.assign('/#shop-catalog');
  };

  return (
    <section className="overflow-hidden rounded-[28px] border border-orange-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900" aria-labelledby="welcome-heading" dir="rtl">
      <div className="relative isolate overflow-hidden bg-[#202329] px-5 py-7 text-white sm:px-9 sm:py-10 lg:px-12">
        <div className="absolute -left-14 -top-24 -z-10 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="max-w-2xl">
            <div className="mb-5 flex items-center gap-3">
              <Image src="/logo-primary-new.png" alt="شعار متجر أولاد أيمن" width={64} height={60} priority className="h-14 w-14 rounded-2xl bg-[#160700] object-contain ring-1 ring-white/15 sm:h-16 sm:w-16" />
              <div>
                <p className="text-xs font-semibold text-orange-300">مرحبًا بك في</p>
                <p className="text-lg font-black sm:text-xl">{name}</p>
              </div>
            </div>
            <p className="mb-3 inline-flex rounded-full border border-orange-400/30 bg-orange-400/10 px-3 py-1 text-xs font-bold text-orange-200">متجر الأدوات المنزلية</p>
            <h1 id="welcome-heading" className="max-w-xl text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">كل ما يجعل بيتك أريح، في مكان واحد</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-gray-300 sm:text-base">اكتشف منتجات المطبخ والمنزل، قارن التفاصيل والأسعار، وأضف ما تحتاجه إلى سلتك بسهولة.</p>
            {offerName ? (
              <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm">
                <BadgePercent size={17} className="shrink-0 text-orange-300" />
                <span className="truncate">عرض متاح: {offerName}{offerPercent ? ` — خصم ${offerPercent}%` : ''}</span>
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={shopNow} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-black text-white transition hover:bg-orange-600">
                تسوق المنتجات <ArrowLeft size={17} />
              </button>
              <Link href={signedIn ? '/orders' : '/register'} onClick={onAccount ? (event) => { event.preventDefault(); onAccount(); } : undefined} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/10">{signedIn ? 'متابعة طلباتي' : 'إنشاء حساب'}</Link>
              {!signedIn ? <Link href="/login" onClick={onLogin ? (event) => { event.preventDefault(); onLogin(); } : undefined} className="inline-flex min-h-11 items-center justify-center px-3 py-2.5 text-sm font-semibold text-gray-300 hover:text-white">تسجيل الدخول</Link> : null}
            </div>
          </div>
          <div className="hidden justify-center lg:flex">
            <div className="relative flex h-64 w-64 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
              <div className="absolute inset-5 rounded-full border border-dashed border-orange-300/30" />
              <Image src="/logo-primary-new.png" alt="أولاد أيمن للأدوات المنزلية" width={190} height={178} priority className="relative h-44 w-44 rounded-[2rem] bg-[#160700] object-contain shadow-2xl" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-4">
        {benefits.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-2xl border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-950/50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300"><Icon size={19} /></span>
            <div><h2 className="text-sm font-black text-gray-900 dark:text-white">{title}</h2><p className="mt-1 text-xs leading-5 text-gray-500">{text}</p></div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 border-t border-gray-100 px-5 py-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {phoneHref ? <a href={`tel:${phoneHref}`} className="inline-flex items-center gap-2 font-bold text-gray-700 hover:text-orange-600 dark:text-gray-200"><Phone size={16} className="text-orange-500" />اتصل بالمتجر: <span dir="ltr">{phone}</span></a> : <Link href="/contact" className="font-bold text-gray-700 hover:text-orange-600 dark:text-gray-200">بيانات التواصل</Link>}
          <Link href="/offers" className="font-bold text-gray-700 hover:text-orange-600 dark:text-gray-200">استكشف العروض</Link>
          <Link href="/welcome" className="font-bold text-gray-700 hover:text-orange-600 dark:text-gray-200">عن المتجر</Link>
        </div>
        <StoreSocialLinks compact />
      </div>
      {showDismiss ? <div className="px-5 pb-5 text-center sm:hidden"><button type="button" onClick={shopNow} className="text-xs font-bold text-gray-500 underline underline-offset-4">إخفاء الترحيب ومتابعة التسوق</button></div> : null}
    </section>
  );
}

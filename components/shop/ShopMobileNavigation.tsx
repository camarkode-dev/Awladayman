'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Home, LayoutGrid, ShoppingCart, UserRound } from 'lucide-react';
import { useShopStore } from '@/stores/shop.store';
import { cn } from '@/lib/utils';

function isShopPath(pathname: string) {
  return pathname === '/'
    || pathname === '/categories'
    || pathname === '/offers'
    || pathname === '/orders'
    || pathname === '/notifications'
    || pathname === '/profile'
    || pathname === '/welcome'
    || pathname === '/privacy'
    || pathname === '/terms'
    || pathname === '/returns'
    || pathname === '/contact'
    || pathname === '/about'
    || pathname === '/services'
    || pathname.startsWith('/category/')
    || pathname.startsWith('/product/');
}

function isStorefrontCartPath(pathname: string) {
  return pathname === '/' || pathname.startsWith('/category/') || pathname.startsWith('/product/');
}

export function ShopMobileNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const cart = useShopStore((state) => state.cart);
  const [mounted, setMounted] = useState(false);
  const visible = isShopPath(pathname);
  const cartCount = useMemo(() => cart.reduce((count, item) => count + item.quantity, 0), [cart]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const openCart = () => {
    if (isStorefrontCartPath(pathname)) {
      window.dispatchEvent(new Event('awlad:shop-open-cart'));
      return;
    }
    router.push('/?openCart=1');
  };

  const active = (item: 'home' | 'categories' | 'orders' | 'profile') => {
    if (item === 'home') return pathname === '/' || pathname.startsWith('/product/');
    if (item === 'categories') return pathname === '/categories' || pathname.startsWith('/category/');
    if (item === 'orders') return pathname === '/orders';
    return pathname === '/profile' || pathname === '/login';
  };

  return (
    <>
      <div className={cn(visible && pathname !== '/' && !pathname.startsWith('/category/') && !pathname.startsWith('/product/') && 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0')}>
        {children}
      </div>
      {visible ? (
        <nav aria-label="التنقل في المتجر" dir="rtl" className="fixed inset-x-0 bottom-0 z-[70] border-t border-gray-200/80 bg-white/95 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-[0_-8px_28px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-gray-800/90 dark:bg-gray-950/95 md:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
            <Link href="/" aria-current={active('home') ? 'page' : undefined} className={cn('flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold transition-colors', active('home') ? 'text-brand-700 dark:text-brand-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-900')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-colors', active('home') && 'bg-brand-50 dark:bg-brand-950')}><Home size={19} strokeWidth={active('home') ? 2.5 : 2} /></span>
              <span>الرئيسية</span>
            </Link>
            <Link href="/categories" aria-current={active('categories') ? 'page' : undefined} className={cn('flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold transition-colors', active('categories') ? 'text-brand-700 dark:text-brand-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-900')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-colors', active('categories') && 'bg-brand-50 dark:bg-brand-950')}><LayoutGrid size={19} strokeWidth={active('categories') ? 2.5 : 2} /></span>
              <span>الأقسام</span>
            </Link>
            <button type="button" onClick={openCart} aria-label={`فتح السلة${mounted && cartCount ? `، ${cartCount} منتج` : ''}`} className="relative -mt-5 flex min-h-[4.25rem] flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold text-white">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 shadow-lg shadow-brand-600/25 ring-4 ring-white transition-transform active:scale-95 dark:ring-gray-950"><ShoppingCart size={21} /></span>
              {mounted && cartCount > 0 ? <span className="absolute end-[calc(50%-1.75rem)] top-0 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-black text-white dark:border-gray-950">{cartCount > 99 ? '99+' : cartCount}</span> : null}
              <span className="text-gray-600 dark:text-gray-300">السلة</span>
            </button>
            <Link href="/orders" aria-current={active('orders') ? 'page' : undefined} className={cn('flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold transition-colors', active('orders') ? 'text-brand-700 dark:text-brand-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-900')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-colors', active('orders') && 'bg-brand-50 dark:bg-brand-950')}><ClipboardList size={19} strokeWidth={active('orders') ? 2.5 : 2} /></span>
              <span>طلباتي</span>
            </Link>
            <Link href="/profile" aria-current={active('profile') ? 'page' : undefined} className={cn('flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold transition-colors', active('profile') ? 'text-brand-700 dark:text-brand-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-900')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-colors', active('profile') && 'bg-brand-50 dark:bg-brand-950')}><UserRound size={19} strokeWidth={active('profile') ? 2.5 : 2} /></span>
              <span>حسابي</span>
            </Link>
          </div>
        </nav>
      ) : null}
    </>
  );
}

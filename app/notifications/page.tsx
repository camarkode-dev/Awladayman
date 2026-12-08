import Link from 'next/link';
import { Home } from 'lucide-react';
import { NotificationsInbox } from '@/components/shop/notifications-inbox';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'الإشعارات',
  description: 'صفحة خاصة بإشعارات العميل.',
  path: '/notifications',
  noIndex: true,
});

export default function ShopNotificationsPage() {
  return (
    <main className="min-h-dvh bg-gray-50 px-4 py-6 text-gray-900 dark:bg-gray-950 dark:text-white" dir="rtl">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.12em] text-brand-500">صندوق إشعارات المتجر</p>
            <h1 className="mt-1 text-2xl font-black">إشعارات المتجر</h1>
          </div>
          <Link href="/" className="btn-brand inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold">
            <Home size={16} />
            الصفحة الرئيسية
          </Link>
        </div>
        <NotificationsInbox />
      </div>
    </main>
  );
}

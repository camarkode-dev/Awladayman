import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/common/BrandMark';
import { StoreSocialLinks } from '@/components/common/StoreSocialLinks';

type StoreInfoPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  children: React.ReactNode;
};

export function StoreInfoPage({ eyebrow, title, description, icon: Icon, children }: StoreInfoPageProps) {
  return (
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-orange-50 via-gray-50 to-gray-100 px-4 py-6 text-gray-900 dark:from-orange-950/20 dark:via-gray-950 dark:to-black dark:text-white sm:py-10" dir="rtl">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white/90 px-4 py-2.5 text-sm font-bold text-gray-600 shadow-sm transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
            <ArrowRight size={16} />
            المتجر
          </Link>
          <BrandMark size={44} title="أولاد أيمن للأدوات المنزلية" />
        </div>

        <header className="overflow-hidden rounded-[28px] bg-gray-950 p-6 text-white shadow-xl sm:p-10">
          <div className="flex items-start gap-4 sm:gap-6">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-300 sm:h-16 sm:w-16">
              <Icon size={28} strokeWidth={1.8} />
            </div>
            <div className="max-w-3xl">
              <p className="text-xs font-bold tracking-[0.16em] text-brand-300">{eyebrow}</p>
              <h1 className="mt-2 text-2xl font-black sm:text-4xl">{title}</h1>
              <p className="mt-3 text-sm leading-7 text-gray-300 sm:text-base">{description}</p>
            </div>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="space-y-4 rounded-[24px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-8">
            {children}
          </article>
          <aside className="h-fit space-y-4 rounded-[24px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div>
              <h2 className="font-black">هل تحتاج إلى مساعدة؟</h2>
              <p className="mt-2 text-sm leading-6 text-gray-500">يسعدنا الرد على استفساراتك ومساعدتك في طلبك.</p>
            </div>
            <Link href="/contact" className="btn-brand flex w-full items-center justify-center gap-2 py-3 text-sm">
              تواصل معنا
              <ArrowRight size={16} />
            </Link>
            <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
              <p className="mb-3 text-xs font-bold text-gray-400">تابع حساباتنا</p>
              <StoreSocialLinks compact />
            </div>
          </aside>
        </div>

        <footer className="flex flex-col gap-2 px-1 text-xs text-gray-400 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} أولاد أيمن للأدوات المنزلية</span>
          <nav aria-label="صفحات المتجر" className="flex flex-wrap gap-4">
            <Link href="/terms" className="hover:text-brand-600">الشروط</Link>
            <Link href="/privacy" className="hover:text-brand-600">الخصوصية</Link>
            <Link href="/returns" className="hover:text-brand-600">الاستبدال والاسترجاع</Link>
          </nav>
        </footer>
      </div>
    </main>
  );
}

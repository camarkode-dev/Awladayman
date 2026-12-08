import Link from 'next/link';
import { Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import { StoreSocialLinks } from '@/components/common/StoreSocialLinks';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'تواصل معنا',
  description: 'تواصل مع متجر أولاد أيمن للاستفسار عن المنتجات والطلبات وخدمة الاستبدال والاسترجاع.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <StoreInfoPage
      eyebrow="نحن هنا لمساعدتك"
      title="تواصل معنا"
      description="للاستفسار عن منتج أو متابعة طلب أو معرفة تفاصيل الاستبدال، اختر وسيلة التواصل الأنسب لك."
      icon={MessageCircle}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="tel:+201090886364" className="group flex items-center gap-4 rounded-2xl border border-gray-100 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/50 dark:border-gray-800 dark:hover:border-brand-900 dark:hover:bg-brand-950/30">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Phone size={21} /></span>
          <span>
            <span className="block text-xs text-gray-400">اتصل بنا</span>
            <span className="mt-1 block font-bold text-gray-900 dark:text-white" dir="ltr">01090886364</span>
          </span>
        </a>
        <a href="mailto:ca.markode@gmail.com" className="group flex items-center gap-4 rounded-2xl border border-gray-100 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/50 dark:border-gray-800 dark:hover:border-brand-900 dark:hover:bg-brand-950/30">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Mail size={21} /></span>
          <span className="min-w-0">
            <span className="block text-xs text-gray-400">البريد الإلكتروني</span>
            <span className="mt-1 block break-all font-bold text-gray-900 dark:text-white" dir="ltr">ca.markode@gmail.com</span>
          </span>
        </a>
      </div>

      <section className="rounded-2xl border border-gray-100 p-5 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Send size={18} /></span>
          <div>
            <h2 className="font-black">تابع صفحاتنا الرسمية</h2>
            <p className="mt-1 text-sm text-gray-500">تجدون أخبار المتجر والمنتجات الجديدة عبر حساباتنا التالية.</p>
          </div>
        </div>
        <div className="mt-5"><StoreSocialLinks /></div>
      </section>

      <div className="rounded-2xl bg-gray-50 p-5 text-sm leading-7 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        <h2 className="font-black text-gray-900 dark:text-white">لخدمة أسرع</h2>
        <p className="mt-2">عند متابعة طلب، أرسل رقم الطلب ورقم الهاتف المستخدم عند الشراء حتى نتمكن من مساعدتك.</p>
      </div>
      <Link href="/" className="btn-brand inline-flex w-fit items-center gap-2 py-3 text-sm">العودة إلى المتجر</Link>
    </StoreInfoPage>
  );
}

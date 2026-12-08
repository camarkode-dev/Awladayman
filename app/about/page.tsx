import type { Metadata } from 'next';
import Link from 'next/link';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import { Store } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'من نحن',
  description: 'تعرف على متجر أولاد أيمن للأدوات المنزلية ومنتجاته وخدمات التسوق الإلكتروني للعملاء في مصر.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <StoreInfoPage
      eyebrow="أولاد أيمن للأدوات المنزلية"
      title="من نحن"
      description="متجر متخصص في الأدوات والمستلزمات المنزلية، يجمع احتياجات المطبخ والتنظيف والتنظيم ضمن تجربة تصفح وشراء سهلة."
      icon={Store}
    >
      <section className="space-y-3 leading-8 text-gray-600 dark:text-gray-300">
        <h2 className="text-xl font-black text-gray-900 dark:text-white">أدوات عملية للاستخدام اليومي</h2>
        <p>
          يقدم متجر أولاد أيمن مجموعة من الأدوات المنزلية ومنتجات المطبخ والتقديم والتنظيف والتنظيم، ويمكن للعميل تصفح الأقسام ومشاهدة صور المنتجات وأوصافها وأسعارها قبل إتمام الطلب.
        </p>
        <p>
          تساعد صفحة المتجر في اكتشاف المنتجات الجديدة والعروض المتاحة، مع إمكان إضافة المنتجات إلى السلة ومتابعة تفاصيل الشراء وطلب الاستفسار من فريق المتجر.
        </p>
      </section>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="btn-brand inline-flex items-center gap-2 px-5 py-3 text-sm">تسوق المنتجات</Link>
        <Link href="/categories" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold dark:border-gray-800">استعرض الأقسام</Link>
        <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold dark:border-gray-800">تواصل معنا</Link>
      </div>
    </StoreInfoPage>
  );
}
